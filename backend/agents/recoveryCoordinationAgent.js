import ItemReport from '../models/ItemReport.js';
import Match from '../models/Match.js';
import { suggestSafeHandoverLocation } from '../config/campusLocations.js';
import { runWithAgentLogging } from './agentLogger.js';

export const RecoveryCoordinationAgent = {
  name: 'Recovery Coordination Agent',

  async scheduleHandover({ matchId, userId, userRole, scheduledLocation, scheduledTime, notes }) {
    return runWithAgentLogging({
      agentName: this.name,
      task: 'Coordinate safe handover location and schedule',
      inputReference: `Match:${matchId}`,
      fn: async () => {
        const match = await Match.findById(matchId)
          .populate('lostItemId')
          .populate('foundItemId');
        if (!match) throw new Error('Match not found');

        const isClaimant = match.lostItemId.userId.toString() === userId.toString();
        const isFinder = match.foundItemId.userId.toString() === userId.toString();
        const isAdmin = userRole === 'admin';

        if (!isClaimant && !isFinder && !isAdmin) {
          throw new Error('Unauthorized to schedule handover for this match');
        }

        if (match.verificationStatus !== 'Passed' && !isAdmin && !match.handover?.adminApproved) {
          throw new Error('Ownership verification must pass (or be approved by an admin) before scheduling handover');
        }

        const defaultLocation =
          match.handover?.suggestedLocation ||
          suggestSafeHandoverLocation(match.lostItemId.location, match.foundItemId.location);

        match.handover = {
          ...(match.handover?.toObject ? match.handover.toObject() : match.handover),
          suggestedLocation: defaultLocation,
          scheduledLocation: scheduledLocation || defaultLocation,
          scheduledTime: scheduledTime ? new Date(scheduledTime) : new Date(Date.now() + 24 * 60 * 60 * 1000),
          ...(isClaimant && notes ? { claimantNotes: notes } : {}),
          ...(isFinder && notes ? { finderNotes: notes } : {}),
          ...(isAdmin ? { adminApproved: true, adminNotes: notes || 'Approved by admin' } : {}),
        };

        match.status = 'Handover Scheduled';
        await match.save();

        await ItemReport.updateMany(
          { _id: { $in: [match.lostItemId._id, match.foundItemId._id] } },
          { $set: { status: 'Handover Scheduled' } }
        );

        return {
          success: true,
          match,
          summary: `Handover scheduled at "${match.handover.scheduledLocation}". Admin approval: ${match.handover.adminApproved ? 'Granted' : 'Pending'}.`,
          logPayload: {
            matchId,
            location: match.handover.scheduledLocation,
            adminApproved: match.handover.adminApproved,
          },
        };
      },
    });
  },

  async confirmHandover({ matchId, userId, userRole, adminApproveOnly = false, adminNotes = '' }) {
    return runWithAgentLogging({
      agentName: this.name,
      task: 'Confirm handover completion and update recovery state',
      inputReference: `Match:${matchId}`,
      fn: async () => {
        const match = await Match.findById(matchId)
          .populate('lostItemId')
          .populate('foundItemId');
        if (!match) throw new Error('Match not found');

        const isClaimant = match.lostItemId.userId.toString() === userId.toString();
        const isFinder = match.foundItemId.userId.toString() === userId.toString();
        const isAdmin = userRole === 'admin';

        if (!isClaimant && !isFinder && !isAdmin) {
          throw new Error('Unauthorized to confirm recovery for this match');
        }

        if (isClaimant) match.handover.claimantConfirmed = true;
        if (isFinder) match.handover.finderConfirmed = true;
        if (isAdmin) {
          match.handover.adminApproved = true;
          if (adminNotes) match.handover.adminNotes = adminNotes;
        }

        // Recovery requires admin approval (or direct admin confirmation) + claimant/finder confirmation
        const readyToRecover =
          isAdmin && !adminApproveOnly
            ? true
            : match.handover.adminApproved && match.handover.claimantConfirmed;

        if (readyToRecover) {
          match.status = 'Recovered';
          match.handover.completedAt = new Date();
          await ItemReport.updateMany(
            { _id: { $in: [match.lostItemId._id, match.foundItemId._id] } },
            { $set: { status: 'Recovered' } }
          );
        } else if (match.status !== 'Handover Scheduled') {
          match.status = 'Handover Scheduled';
        }

        await match.save();

        return {
          success: true,
          match,
          recovered: match.status === 'Recovered',
          summary:
            match.status === 'Recovered'
              ? `Item recovery confirmed and closed for "${match.lostItemId.itemName}".`
              : `Confirmation recorded (Admin Approved: ${match.handover.adminApproved}, Claimant Confirmed: ${match.handover.claimantConfirmed}).`,
          logPayload: {
            matchId,
            status: match.status,
            adminApproved: match.handover.adminApproved,
            claimantConfirmed: match.handover.claimantConfirmed,
            finderConfirmed: match.handover.finderConfirmed,
          },
        };
      },
    });
  },
};
