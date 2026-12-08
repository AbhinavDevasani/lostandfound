import ItemReport from '../models/ItemReport.js';
import Match from '../models/Match.js';
import Verification from '../models/Verification.js';
import {
  evaluateOwnershipAnswers,
  generateOwnershipQuestions,
} from '../services/verificationService.js';
import { runWithAgentLogging } from './agentLogger.js';

export const OwnershipVerificationAgent = {
  name: 'Ownership Verification Agent',

  async prepareVerification({ matchId }) {
    return runWithAgentLogging({
      agentName: this.name,
      task: 'Generate confidential ownership verification questions',
      inputReference: `Match:${matchId}`,
      fn: async () => {
        const match = await Match.findById(matchId);
        if (!match) throw new Error(`Match ${matchId} not found`);

        const existing = await Verification.findOne({ matchId });
        if (existing && existing.questions?.length > 0) {
          return {
            success: true,
            verification: existing,
            usedFallback: false,
            summary: `Reused ${existing.questions.length} existing verification questions for match ${matchId}.`,
          };
        }

        const lostItem = await ItemReport.findById(match.lostItemId);
        // Explicitly select privateIdentifyingDetails ONLY inside backend agent
        const foundItem = await ItemReport.findById(match.foundItemId).select('+privateIdentifyingDetails');
        if (!lostItem || !foundItem) {
          throw new Error('Associated lost or found report missing');
        }

        const { questions, usedFallback } = await generateOwnershipQuestions({
          lostItem,
          foundItem,
          privateDetails: foundItem.privateIdentifyingDetails,
        });

        const verification = await Verification.findOneAndUpdate(
          { matchId },
          {
            $set: {
              claimantId: lostItem.userId,
              questions,
              status: 'Pending',
            },
          },
          { upsert: true, new: true }
        );

        match.verificationStatus = 'Pending';
        if (match.status === 'Potential Match') {
          match.status = 'Verification Pending';
        }
        await match.save();

        await ItemReport.updateMany(
          { _id: { $in: [lostItem._id, foundItem._id] }, status: { $in: ['Reported', 'Potential Match'] } },
          { $set: { status: 'Verification Pending' } }
        );

        return {
          success: true,
          verification,
          usedFallback,
          summary: `Generated ${questions.length} ownership verification questions without exposing private details.`,
          logPayload: { matchId, questionCount: questions.length },
        };
      },
    });
  },

  async evaluateSubmission({ matchId, claimantId, answers }) {
    return runWithAgentLogging({
      agentName: this.name,
      task: 'Evaluate claimant verification answers against confidential finder details',
      inputReference: `Match:${matchId}`,
      fn: async () => {
        const match = await Match.findById(matchId);
        if (!match) throw new Error(`Match ${matchId} not found`);

        const verification = await Verification.findOne({ matchId });
        if (!verification) {
          throw new Error('Verification challenge has not been initialized for this match');
        }

        const foundItem = await ItemReport.findById(match.foundItemId).select('+privateIdentifyingDetails');
        if (!foundItem) throw new Error('Found item report not found');

        const evalResult = await evaluateOwnershipAnswers({
          foundItem,
          privateDetails: foundItem.privateIdentifyingDetails,
          questions: verification.questions,
          answers,
        });

        verification.answers = answers;
        verification.attempts += 1;
        verification.evaluation = {
          score: evalResult.score,
          passed: evalResult.passed,
          needsAdminReview: evalResult.needsAdminReview,
          confidenceLevel: evalResult.confidenceLevel,
          summary: evalResult.summary,
          questionFeedback: evalResult.questionFeedback,
        };
        verification.status = evalResult.status;
        await verification.save();

        match.verificationStatus = evalResult.status;
        if (evalResult.status === 'Passed') {
          match.status = 'Verification Passed';
        } else if (evalResult.status === 'Admin Review') {
          match.status = 'Admin Review';
        } else {
          match.status = 'Rejected';
        }
        await match.save();

        await ItemReport.updateMany(
          { _id: { $in: [match.lostItemId, match.foundItemId] } },
          { $set: { status: match.status } }
        );

        return {
          success: true,
          verification,
          match,
          evalResult,
          usedFallback: evalResult.usedFallback,
          summary: `Verification evaluated: ${evalResult.status} (Score: ${evalResult.score}%, Confidence: ${evalResult.confidenceLevel}).`,
          logPayload: {
            matchId,
            claimantId: String(claimantId),
            score: evalResult.score,
            status: evalResult.status,
          },
        };
      },
    });
  },
};
