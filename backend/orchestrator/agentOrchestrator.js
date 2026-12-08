import { ImageIntelligenceAgent } from '../agents/imageIntelligenceAgent.js';
import { IntelligentMatchingAgent } from '../agents/intelligentMatchingAgent.js';
import { OwnershipVerificationAgent } from '../agents/ownershipVerificationAgent.js';
import { NotificationAgent } from '../agents/notificationAgent.js';
import { RecoveryCoordinationAgent } from '../agents/recoveryCoordinationAgent.js';
import { logAgentActivity } from '../agents/agentLogger.js';

export const AgentOrchestrator = {
  /**
   * End-to-end autonomous pipeline triggered when a lost or found report is created.
   */
  async processNewReport(itemId) {
    const start = Date.now();
    await logAgentActivity({
      agentName: 'Agent Orchestrator',
      task: 'Initiate multi-agent processing pipeline for new item report',
      inputReference: `ItemReport:${itemId}`,
      outputSummary: 'Pipeline started: Image Intelligence -> Matching -> Verification -> Notifications',
      status: 'started',
    });

    const summary = {
      itemId,
      analyzed: false,
      imageProcessingFailed: false,
      matchesFound: 0,
      verificationsPrepared: 0,
      notificationsSent: 0,
    };

    // Step 1: Image Intelligence Agent (isolated failure boundary)
    try {
      const imgRes = await ImageIntelligenceAgent.execute({ itemId });
      summary.analyzed = true;
      summary.imageProcessingFailed = Boolean(imgRes?.imageProcessingFailed);
    } catch (err) {
      summary.imageProcessingFailed = true;
      console.error('[Orchestrator] ImageIntelligenceAgent error:', err.message);
    }

    // Step 2: Intelligent Matching Agent
    let matchResults = [];
    try {
      const matchRes = await IntelligentMatchingAgent.execute({ itemId });
      matchResults = matchRes.matchesCreated || [];
      summary.matchesFound = matchResults.length;
    } catch (err) {
      console.error('[Orchestrator] IntelligentMatchingAgent error:', err.message);
    }

    // Step 3 & 4: Ownership Verification preparation + Notification dispatch
    const notifications = [];
    for (const { match, lostItem, foundItem } of matchResults) {
      if (match.overallScore >= 55) {
        try {
          await OwnershipVerificationAgent.prepareVerification({ matchId: match._id });
          summary.verificationsPrepared++;
        } catch (err) {
          console.error('[Orchestrator] Verification preparation error:', err.message);
        }

        const sameUser = lostItem.userId.toString() === foundItem.userId.toString();

        notifications.push({
          userId: lostItem.userId,
          title: 'Potential Match Found',
          message: `A potentially matching found item was reported near ${foundItem.location}. Complete ownership verification to confirm whether it belongs to you.`,
          type: 'match_alert',
          relatedMatchId: match._id,
          relatedItemId: lostItem._id,
        });

        if (!sameUser) {
          notifications.push({
            userId: foundItem.userId,
            title: 'Potential Match for Found Item',
            message: `A newly submitted lost-item report may match the item you found near ${foundItem.location}. Verification is underway.`,
            type: 'match_alert',
            relatedMatchId: match._id,
            relatedItemId: foundItem._id,
          });
        }
      }
    }

    if (notifications.length > 0) {
      try {
        const notifRes = await NotificationAgent.dispatch(notifications);
        summary.notificationsSent = notifRes.notifications?.length || 0;
      } catch (err) {
        console.error('[Orchestrator] NotificationAgent error:', err.message);
      }
    }

    await logAgentActivity({
      agentName: 'Agent Orchestrator',
      task: 'Complete multi-agent report pipeline',
      inputReference: `ItemReport:${itemId}`,
      outputSummary: `Pipeline finished: ${summary.matchesFound} match(es), ${summary.verificationsPrepared} verification(s) prepared, ${summary.notificationsSent} alert(s) sent.`,
      payload: summary,
      status: 'success',
      executionTime: Date.now() - start,
    });

    return summary;
  },

  async processVerificationSubmission({ matchId, claimantId, answers }) {
    const result = await OwnershipVerificationAgent.evaluateSubmission({
      matchId,
      claimantId,
      answers,
    });

    const { match, evalResult } = result;
    await match.populate(['lostItemId', 'foundItemId']);

    const notifications = [
      {
        userId: match.lostItemId.userId,
        title:
          evalResult.status === 'Passed'
            ? 'Ownership Verified!'
            : evalResult.status === 'Admin Review'
            ? 'Verification Sent for Admin Review'
            : 'Ownership Verification Failed',
        message:
          evalResult.status === 'Passed'
            ? `Your ownership verification for "${match.lostItemId.itemName}" passed (${evalResult.score}%). Suggested handover hub: ${match.handover?.suggestedLocation}.`
            : evalResult.status === 'Admin Review'
            ? `Your verification answers for "${match.lostItemId.itemName}" scored ${evalResult.score}% and require campus admin review.`
            : `Your verification attempt for "${match.lostItemId.itemName}" did not match confidential records (${evalResult.score}%).`,
        type: 'verification_result',
        relatedMatchId: match._id,
      },
    ];

    if (evalResult.status === 'Passed' && match.foundItemId.userId.toString() !== match.lostItemId.userId.toString()) {
      notifications.push({
        userId: match.foundItemId.userId,
        title: 'Claimant Verified — Handover Ready',
        message: `The claimant for "${match.foundItemId.itemName}" passed ownership verification. You can now coordinate handover at ${match.handover?.suggestedLocation}.`,
        type: 'recovery_update',
        relatedMatchId: match._id,
      });
    }

    await NotificationAgent.dispatch(notifications);
    return result;
  },

  async processHandoverSchedule({ matchId, userId, userRole, scheduledLocation, scheduledTime, notes }) {
    const res = await RecoveryCoordinationAgent.scheduleHandover({
      matchId,
      userId,
      userRole,
      scheduledLocation,
      scheduledTime,
      notes,
    });

    const { match } = res;
    const sameUser = match.lostItemId.userId.toString() === match.foundItemId.userId.toString();
    const notifications = [
      {
        userId: match.lostItemId.userId,
        title: 'Handover Scheduled',
        message: `Handover for "${match.lostItemId.itemName}" is scheduled at ${match.handover.scheduledLocation}.`,
        type: 'recovery_update',
        relatedMatchId: match._id,
      },
    ];
    if (!sameUser) {
      notifications.push({
        userId: match.foundItemId.userId,
        title: 'Handover Scheduled',
        message: `Handover for "${match.foundItemId.itemName}" is scheduled at ${match.handover.scheduledLocation}.`,
        type: 'recovery_update',
        relatedMatchId: match._id,
      });
    }
    await NotificationAgent.dispatch(notifications);
    return res;
  },

  async processHandoverConfirmation({ matchId, userId, userRole, adminApproveOnly, adminNotes }) {
    const res = await RecoveryCoordinationAgent.confirmHandover({
      matchId,
      userId,
      userRole,
      adminApproveOnly,
      adminNotes,
    });

    const { match, recovered } = res;
    const sameUser = match.lostItemId.userId.toString() === match.foundItemId.userId.toString();
    const msg = recovered
      ? `Recovery complete! "${match.lostItemId.itemName}" has been marked as Recovered.`
      : `Handover update for "${match.lostItemId.itemName}": Admin approval=${match.handover.adminApproved ? 'Yes' : 'Pending'}, Claimant confirmed=${match.handover.claimantConfirmed ? 'Yes' : 'No'}.`;

    const notifications = [
      {
        userId: match.lostItemId.userId,
        title: recovered ? 'Item Recovered!' : 'Recovery Status Updated',
        message: msg,
        type: 'recovery_update',
        relatedMatchId: match._id,
      },
    ];
    if (!sameUser) {
      notifications.push({
        userId: match.foundItemId.userId,
        title: recovered ? 'Item Returned Successfully!' : 'Recovery Status Updated',
        message: msg,
        type: 'recovery_update',
        relatedMatchId: match._id,
      });
    }

    await NotificationAgent.dispatch(notifications);

    return res;
  },
};
