import ItemReport from '../models/ItemReport.js';
import Match from '../models/Match.js';
import Dispute from '../models/Dispute.js';
import { evaluateCandidateMatch } from '../services/semanticMatchingService.js';
import { generateMatchExplanation } from '../services/explanationService.js';
import { suggestSafeHandoverLocation } from '../config/campusLocations.js';
import { runWithAgentLogging } from './agentLogger.js';

const MATCH_CREATION_THRESHOLD = 45; // 45-100 saved as matches (45-64 weak, 65-79 moderate, 80+ strong)
const AUTO_STATUS_THRESHOLD = 55;

export const IntelligentMatchingAgent = {
  name: 'Intelligent Matching Agent',

  async execute({ itemId }) {
    return runWithAgentLogging({
      agentName: this.name,
      task: 'Search category-filtered candidates and compute weighted match confidence',
      inputReference: `ItemReport:${itemId}`,
      fn: async () => {
        const sourceItem = await ItemReport.findById(itemId).select('+embedding');
        if (!sourceItem) {
          throw new Error(`ItemReport ${itemId} not found`);
        }

        const targetType = sourceItem.reportType === 'lost' ? 'found' : 'lost';

        // Filter by category first to avoid O(N^2) unnecessary comparisons
        const candidates = await ItemReport.find({
          _id: { $ne: sourceItem._id },
          reportType: targetType,
          category: sourceItem.category,
          status: { $nin: ['Recovered', 'Rejected'] },
          isRemoved: { $ne: true },
        })
          .select('+embedding')
          .sort({ createdAt: -1 })
          .limit(20);

        const matchesCreated = [];
        let usedFallbackAny = false;

        for (const candidate of candidates) {
          const lostItem = sourceItem.reportType === 'lost' ? sourceItem : candidate;
          const foundItem = sourceItem.reportType === 'found' ? sourceItem : candidate;

          const scores = await evaluateCandidateMatch(lostItem, foundItem);
          if (scores.usedFallback) usedFallbackAny = true;

          if (scores.overallScore < MATCH_CREATION_THRESHOLD) {
            continue;
          }

          const explanationResult = await generateMatchExplanation({
            lostItem,
            foundItem,
            scores,
            rawReasoning: scores.reasoning,
            rawFactors: scores.matchingFactors,
          });
          if (explanationResult.usedFallback) usedFallbackAny = true;

          const suggestedLocation = suggestSafeHandoverLocation(lostItem.location, foundItem.location);

          const matchDoc = await Match.findOneAndUpdate(
            { lostItemId: lostItem._id, foundItemId: foundItem._id },
            {
              $set: {
                overallScore: scores.overallScore,
                imageScore: scores.imageScore,
                descriptionScore: scores.descriptionScore,
                characteristicScore: scores.characteristicScore,
                locationScore: scores.locationScore,
                timeScore: scores.timeScore,
                matchExplanation: explanationResult.explanation,
                keyMatchingFactors: explanationResult.highlights,
                'handover.suggestedLocation': suggestedLocation,
              },
              $setOnInsert: {
                verificationStatus: 'Not Started',
                status: 'Potential Match',
              },
            },
            { upsert: true, new: true }
          );

          if (scores.overallScore >= AUTO_STATUS_THRESHOLD) {
            if (lostItem.status === 'Reported') {
              await ItemReport.findByIdAndUpdate(lostItem._id, { status: 'Potential Match' });
            }
            if (foundItem.status === 'Reported') {
              await ItemReport.findByIdAndUpdate(foundItem._id, { status: 'Potential Match' });
            }
          }

          matchesCreated.push({
            match: matchDoc,
            lostItem,
            foundItem,
          });

          // Automatically flag multi-claim disputes when distinct claimants match the same found item
          const activeMatchesForFound = await Match.find({
            foundItemId: foundItem._id,
            status: { $nin: ['Rejected', 'Recovered'] },
          }).populate('lostItemId', 'userId');

          const uniqueClaimants = Array.from(
            new Set(
              activeMatchesForFound
                .map((m) => m.lostItemId?.userId?.toString())
                .filter(Boolean)
            )
          );

          if (uniqueClaimants.length > 1) {
            await Dispute.findOneAndUpdate(
              { foundItemId: foundItem._id, type: 'multiple_claims', status: { $in: ['Open', 'Under Review'] } },
              {
                $set: {
                  claimantIds: uniqueClaimants,
                  description: `Multiple users (${uniqueClaimants.length} claimants) have matching lost reports claiming "${foundItem.itemName}".`,
                },
                $setOnInsert: {
                  matchId: matchDoc._id,
                  reportedBy: lostItem.userId,
                  status: 'Open',
                },
              },
              { upsert: true }
            );
          }
        }

        matchesCreated.sort((a, b) => b.match.overallScore - a.match.overallScore);
        const topScore = matchesCreated[0]?.match.overallScore || 0;

        return {
          success: true,
          candidateCount: candidates.length,
          matchesCreated,
          topScore,
          usedFallback: usedFallbackAny,
          summary: `Evaluated ${candidates.length} ${targetType} candidates in '${sourceItem.category}'. Found ${matchesCreated.length} potential match(es) (top score: ${topScore}%).`,
          logPayload: {
            category: sourceItem.category,
            candidatesChecked: candidates.length,
            matchesFound: matchesCreated.length,
            topScore,
          },
        };
      },
    });
  },
};
