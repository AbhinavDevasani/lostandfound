import ItemReport from '../models/ItemReport.js';
import Match from '../models/Match.js';
import Verification from '../models/Verification.js';
import AgentLog from '../models/AgentLog.js';
import User from '../models/User.js';
import { NotificationAgent } from '../agents/notificationAgent.js';
import { logAgentActivity } from '../agents/agentLogger.js';

export const getAdminDashboard = async (req, res, next) => {
  try {
    const [
      totalLost,
      totalFound,
      potentialMatches,
      successfulRecoveries,
      pendingVerifications,
      adminReviewCount,
      totalUsers,
      categoryStats,
      statusStats,
      recentMatches,
    ] = await Promise.all([
      ItemReport.countDocuments({ reportType: 'lost' }),
      ItemReport.countDocuments({ reportType: 'found' }),
      Match.countDocuments({}),
      Match.countDocuments({ status: 'Recovered' }),
      Verification.countDocuments({ status: 'Pending' }),
      Match.countDocuments({ status: 'Admin Review' }),
      User.countDocuments({}),
      ItemReport.aggregate([
        { $group: { _id: '$category', lost: { $sum: { $cond: [{ $eq: ['$reportType', 'lost'] }, 1, 0] } }, found: { $sum: { $cond: [{ $eq: ['$reportType', 'found'] }, 1, 0] } } } },
        { $sort: { lost: -1 } },
      ]),
      Match.aggregate([
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      Match.find({})
        .populate('lostItemId', 'itemName category colour location status userId')
        .populate('foundItemId', 'itemName category colour location status userId')
        .sort({ createdAt: -1 })
        .limit(12),
    ]);

    res.json({
      metrics: {
        totalLost,
        totalFound,
        potentialMatches,
        successfulRecoveries,
        pendingVerifications,
        adminReviewCount,
        totalUsers,
      },
      categoryStats: categoryStats.map((c) => ({
        category: c._id,
        lost: c.lost,
        found: c.found,
      })),
      statusStats: statusStats.map((s) => ({
        status: s._id,
        count: s.count,
      })),
      recentMatches,
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminReports = async (req, res, next) => {
  try {
    const { reportType, status, category } = req.query;
    const filter = {};
    if (reportType && reportType !== 'all') filter.reportType = reportType;
    if (status && status !== 'all') filter.status = status;
    if (category && category !== 'all') filter.category = category;

    const reports = await ItemReport.find(filter)
      .populate('userId', 'name email role')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ reports });
  } catch (error) {
    next(error);
  }
};

export const getAdminAgentLogs = async (req, res, next) => {
  try {
    const { agentName, status, limit = 60 } = req.query;
    const filter = {};
    if (agentName && agentName !== 'all') filter.agentName = agentName;
    if (status && status !== 'all') filter.status = status;

    const logs = await AgentLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 60, 200));

    res.json({ logs });
  } catch (error) {
    next(error);
  }
};

export const updateMatchStatusAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, adminNotes, approveHandover } = req.body;

    const match = await Match.findById(id)
      .populate('lostItemId')
      .populate('foundItemId');
    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    if (status) {
      match.status = status;
      if (status === 'Verification Passed') {
        match.verificationStatus = 'Passed';
      } else if (status === 'Rejected') {
        match.verificationStatus = 'Failed';
      } else if (status === 'Admin Review') {
        match.verificationStatus = 'Admin Review';
      } else if (status === 'Recovered') {
        match.verificationStatus = 'Passed';
        match.handover.adminApproved = true;
        match.handover.completedAt = new Date();
      }
    }

    if (approveHandover) {
      match.handover.adminApproved = true;
    }
    if (adminNotes !== undefined) {
      match.handover.adminNotes = adminNotes;
    }

    await match.save();

    if (status) {
      await ItemReport.updateMany(
        { _id: { $in: [match.lostItemId._id, match.foundItemId._id] } },
        { $set: { status } }
      );
      await Verification.findOneAndUpdate(
        { matchId: match._id },
        {
          $set: {
            status:
              status === 'Verification Passed' || status === 'Handover Scheduled' || status === 'Recovered'
                ? 'Passed'
                : status === 'Rejected'
                ? 'Failed'
                : 'Admin Review',
          },
        }
      );
    }

    await logAgentActivity({
      agentName: 'Recovery Coordination Agent',
      task: 'Administrator review & match status override',
      inputReference: `Match:${match._id}`,
      outputSummary: `Admin updated match status to "${match.status}" (Handover Approved: ${match.handover.adminApproved}).`,
      status: 'success',
    });

    await NotificationAgent.dispatch([
      {
        userId: match.lostItemId.userId,
        title: `Case Update: ${match.status}`,
        message: `An administrator updated the status of "${match.lostItemId.itemName}" to ${match.status}.${adminNotes ? ` Note: ${adminNotes}` : ''}`,
        type: 'recovery_update',
        relatedMatchId: match._id,
      },
      {
        userId: match.foundItemId.userId,
        title: `Case Update: ${match.status}`,
        message: `An administrator updated the status of "${match.foundItemId.itemName}" to ${match.status}.`,
        type: 'recovery_update',
        relatedMatchId: match._id,
      },
    ]);

    res.json({ match });
  } catch (error) {
    next(error);
  }
};
