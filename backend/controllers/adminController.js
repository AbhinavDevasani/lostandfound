import ItemReport from '../models/ItemReport.js';
import Match from '../models/Match.js';
import Verification from '../models/Verification.js';
import AgentLog from '../models/AgentLog.js';
import AdminLog from '../models/AdminLog.js';
import Dispute from '../models/Dispute.js';
import User from '../models/User.js';
import { NotificationAgent } from '../agents/notificationAgent.js';
import { logAgentActivity } from '../agents/agentLogger.js';

async function recordAdminAction({
  adminId,
  action,
  targetType,
  targetId,
  targetSummary,
  reason = '',
  details = null,
}) {
  return AdminLog.create({
    adminId,
    action,
    targetType,
    targetId: String(targetId),
    targetSummary,
    reason,
    details,
  });
}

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
      visionAnalyzedCount,
      visionFallbackCount,
      noImageCount,
      agentFailuresCount,
      flaggedReportsCount,
      openDisputesCount,
      suspendedUsersCount,
    ] = await Promise.all([
      ItemReport.countDocuments({ reportType: 'lost', isRemoved: { $ne: true } }),
      ItemReport.countDocuments({ reportType: 'found', isRemoved: { $ne: true } }),
      Match.countDocuments({}),
      Match.countDocuments({ status: 'Recovered' }),
      Verification.countDocuments({ status: 'Pending' }),
      Match.countDocuments({ status: 'Admin Review' }),
      User.countDocuments({}),
      ItemReport.aggregate([
        { $match: { isRemoved: { $ne: true } } },
        {
          $group: {
            _id: '$category',
            lost: { $sum: { $cond: [{ $eq: ['$reportType', 'lost'] }, 1, 0] } },
            found: { $sum: { $cond: [{ $eq: ['$reportType', 'found'] }, 1, 0] } },
          },
        },
        { $sort: { lost: -1 } },
      ]),
      Match.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Match.find({})
        .populate('lostItemId', 'itemName category colour location status userId')
        .populate('foundItemId', 'itemName category colour location status userId')
        .sort({ createdAt: -1 })
        .limit(12),
      ItemReport.countDocuments({ 'aiAnalysis.source': { $in: ['gemini-vision', 'seed-verified'] } }),
      ItemReport.countDocuments({ 'aiAnalysis.source': 'fallback', 'images.0': { $exists: true } }),
      ItemReport.countDocuments({ 'images.0': { $exists: false } }),
      AgentLog.countDocuments({ status: 'failed' }),
      ItemReport.countDocuments({ isFlagged: true, isRemoved: { $ne: true } }),
      Dispute.countDocuments({ status: { $in: ['Open', 'Under Review'] } }),
      User.countDocuments({ isSuspended: true }),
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
        visionAnalyzedCount,
        visionFallbackCount,
        noImageCount,
        agentFailuresCount,
        flaggedReportsCount,
        openDisputesCount,
        suspendedUsersCount,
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

export const getAdminAttention = async (req, res, next) => {
  try {
    const [flaggedReports, unresolvedDisputes, failedImageReports, failedAgentLogs] = await Promise.all([
      ItemReport.find({ isFlagged: true, isRemoved: { $ne: true } })
        .populate('userId', 'name email isSuspended')
        .populate('flags.userId', 'name email')
        .sort({ flagCount: -1, createdAt: -1 }),
      Dispute.find({ status: { $in: ['Open', 'Under Review'] } })
        .populate('foundItemId', 'itemName category location status')
        .populate('matchId', 'overallScore status verificationStatus')
        .populate('reportedBy', 'name email')
        .populate('claimantIds', 'name email')
        .populate('evidence.userId', 'name email')
        .sort({ createdAt: -1 }),
      ItemReport.find({
        isRemoved: { $ne: true },
        'images.0': { $exists: true },
        'aiAnalysis.source': 'fallback',
      })
        .populate('userId', 'name email')
        .sort({ createdAt: -1 })
        .limit(30),
      AgentLog.find({ status: 'failed' }).sort({ createdAt: -1 }).limit(30),
    ]);

    res.json({
      flaggedReports,
      unresolvedDisputes,
      aiIssues: {
        incorrectMatches: unresolvedDisputes.filter((d) => d.type === 'incorrect_match'),
        failedImageReports,
        failedAgentLogs,
      },
      summary: {
        flaggedCount: flaggedReports.length,
        disputesCount: unresolvedDisputes.filter((d) => d.type !== 'incorrect_match').length,
        aiIssuesCount:
          unresolvedDisputes.filter((d) => d.type === 'incorrect_match').length +
          failedImageReports.length +
          failedAgentLogs.length,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getAdminReports = async (req, res, next) => {
  try {
    const { reportType, status, category, flagged, includeRemoved } = req.query;
    const filter = {};
    if (includeRemoved !== 'true') filter.isRemoved = { $ne: true };
    if (reportType && reportType !== 'all') filter.reportType = reportType;
    if (status && status !== 'all') filter.status = status;
    if (category && category !== 'all') filter.category = category;
    if (flagged === 'true') filter.isFlagged = true;

    const reports = await ItemReport.find(filter)
      .populate('userId', 'name email role isSuspended')
      .populate('flags.userId', 'name email')
      .sort({ createdAt: -1 })
      .limit(100);

    res.json({ reports });
  } catch (error) {
    next(error);
  }
};

export const removeReportAdmin = async (req, res, next) => {
  try {
    const reason = (req.body?.reason || '').trim();
    if (reason.length < 5) {
      return res.status(400).json({ message: 'Please provide a reason (at least 5 characters) for removing this report.' });
    }

    const report = await ItemReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    report.isRemoved = true;
    report.removalReason = reason;
    report.removedAt = new Date();
    report.removedBy = req.user._id;
    report.status = 'Rejected';
    await report.save();

    await Match.updateMany(
      { $or: [{ lostItemId: report._id }, { foundItemId: report._id }], status: { $ne: 'Recovered' } },
      { $set: { status: 'Rejected', verificationStatus: 'Failed' } }
    );

    await recordAdminAction({
      adminId: req.user._id,
      action: 'Removed Report',
      targetType: 'report',
      targetId: report._id,
      targetSummary: `${report.reportType.toUpperCase()}: ${report.itemName}`,
      reason,
    });

    await NotificationAgent.dispatch([
      {
        userId: report.userId,
        title: 'Report Removed by Administrator',
        message: `Your ${report.reportType} report "${report.itemName}" was removed by an administrator. Reason: ${reason}`,
        type: 'admin_alert',
        relatedItemId: report._id,
      },
    ]);

    res.json({ report, message: 'Report removed successfully.' });
  } catch (error) {
    next(error);
  }
};

export const dismissReportFlagAdmin = async (req, res, next) => {
  try {
    const reason = (req.body?.reason || 'Report reviewed and verified valid').trim();
    const report = await ItemReport.findById(req.params.id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    report.isFlagged = false;
    await report.save();

    await recordAdminAction({
      adminId: req.user._id,
      action: 'Dismissed Report Flag',
      targetType: 'report',
      targetId: report._id,
      targetSummary: `${report.reportType.toUpperCase()}: ${report.itemName}`,
      reason,
    });

    res.json({ report, message: 'Flag dismissed.' });
  } catch (error) {
    next(error);
  }
};

export const getAdminUsers = async (req, res, next) => {
  try {
    const users = await User.find({}).sort({ createdAt: -1 }).lean();
    const reportStats = await ItemReport.aggregate([
      {
        $group: {
          _id: '$userId',
          totalReports: { $sum: 1 },
          flaggedReports: { $sum: { $cond: ['$isFlagged', 1, 0] } },
          removedReports: { $sum: { $cond: ['$isRemoved', 1, 0] } },
        },
      },
    ]);

    const statMap = new Map(reportStats.map((s) => [String(s._id), s]));
    const enriched = users.map((u) => {
      const stats = statMap.get(String(u._id)) || { totalReports: 0, flaggedReports: 0, removedReports: 0 };
      return {
        ...u,
        totalReports: stats.totalReports,
        flaggedReports: stats.flaggedReports,
        removedReports: stats.removedReports,
        suspicious: stats.flaggedReports > 0 || stats.removedReports > 0 || u.isSuspended,
      };
    });

    res.json({ users: enriched });
  } catch (error) {
    next(error);
  }
};

export const suspendUserAdmin = async (req, res, next) => {
  try {
    const reason = (req.body?.reason || '').trim();
    if (reason.length < 5) {
      return res.status(400).json({ message: 'Please provide a suspension reason (at least 5 characters).' });
    }

    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (target.role === 'admin') {
      return res.status(400).json({ message: 'Administrator accounts cannot be suspended.' });
    }

    target.isSuspended = true;
    target.suspensionReason = reason;
    target.suspendedAt = new Date();
    await target.save();

    await recordAdminAction({
      adminId: req.user._id,
      action: 'Suspended User',
      targetType: 'user',
      targetId: target._id,
      targetSummary: `${target.name} (${target.email})`,
      reason,
    });

    res.json({ user: target, message: `User ${target.name} suspended.` });
  } catch (error) {
    next(error);
  }
};

export const reactivateUserAdmin = async (req, res, next) => {
  try {
    const reason = (req.body?.reason || 'Account reinstated after review').trim();
    const target = await User.findById(req.params.id);
    if (!target) {
      return res.status(404).json({ message: 'User not found' });
    }

    target.isSuspended = false;
    target.suspensionReason = '';
    target.suspendedAt = undefined;
    await target.save();

    await recordAdminAction({
      adminId: req.user._id,
      action: 'Reactivated User',
      targetType: 'user',
      targetId: target._id,
      targetSummary: `${target.name} (${target.email})`,
      reason,
    });

    res.json({ user: target, message: `User ${target.name} reactivated.` });
  } catch (error) {
    next(error);
  }
};

export const getAdminDisputes = async (req, res, next) => {
  try {
    const { status, type } = req.query;
    const filter = {};
    if (status && status !== 'all') filter.status = status;
    if (type && type !== 'all') filter.type = type;

    const disputes = await Dispute.find(filter)
      .populate('foundItemId', 'itemName category location status')
      .populate('matchId', 'overallScore status verificationStatus')
      .populate('reportedBy', 'name email')
      .populate('claimantIds', 'name email')
      .populate('evidence.userId', 'name email')
      .populate('resolvedBy', 'name email')
      .sort({ createdAt: -1 });

    res.json({ disputes });
  } catch (error) {
    next(error);
  }
};

export const resolveDisputeAdmin = async (req, res, next) => {
  try {
    const { status = 'Resolved', adminDecision = '', decisionReason = '', matchStatus } = req.body || {};
    if (!['Resolved', 'Dismissed', 'Under Review'].includes(status)) {
      return res.status(400).json({ message: 'Invalid dispute resolution status' });
    }
    if ((status === 'Resolved' || status === 'Dismissed') && decisionReason.trim().length < 5) {
      return res.status(400).json({ message: 'Please provide a decision reason (at least 5 characters).' });
    }

    const dispute = await Dispute.findById(req.params.id).populate('foundItemId');
    if (!dispute) {
      return res.status(404).json({ message: 'Dispute or issue record not found' });
    }

    dispute.status = status;
    dispute.adminDecision = adminDecision.trim() || status;
    dispute.decisionReason = decisionReason.trim();
    if (status === 'Resolved' || status === 'Dismissed') {
      dispute.resolvedBy = req.user._id;
      dispute.resolvedAt = new Date();
    }
    await dispute.save();

    if (dispute.matchId && matchStatus) {
      const match = await Match.findById(dispute.matchId);
      if (match) {
        match.status = matchStatus;
        if (matchStatus === 'Verification Passed') match.verificationStatus = 'Passed';
        if (matchStatus === 'Rejected') match.verificationStatus = 'Failed';
        if (matchStatus === 'Recovered') {
          match.verificationStatus = 'Passed';
          match.handover.adminApproved = true;
          match.handover.completedAt = new Date();
        }
        await match.save();
        await ItemReport.updateMany(
          { _id: { $in: [match.lostItemId, match.foundItemId] } },
          { $set: { status: matchStatus } }
        );
      }
    }

    await recordAdminAction({
      adminId: req.user._id,
      action: dispute.type === 'incorrect_match' ? 'Resolved AI Matching Issue' : 'Resolved Ownership Dispute',
      targetType: dispute.type === 'incorrect_match' ? 'ai_issue' : 'dispute',
      targetId: dispute._id,
      targetSummary: `${dispute.type} (${dispute.foundItemId?.itemName || 'Item'})`,
      reason: `${dispute.adminDecision}: ${dispute.decisionReason}`,
    });

    const recipientIds = Array.from(
      new Set([dispute.reportedBy?.toString(), ...(dispute.claimantIds || []).map((id) => id.toString())].filter(Boolean))
    );
    await NotificationAgent.dispatch(
      recipientIds.map((uid) => ({
        userId: uid,
        title: `Admin Decision: ${dispute.adminDecision}`,
        message: `Your ${dispute.type.replace('_', ' ')} case was updated to ${dispute.status}. Reason: ${dispute.decisionReason}`,
        type: 'admin_alert',
        relatedMatchId: dispute.matchId || undefined,
      }))
    );

    res.json({ dispute, message: 'Dispute updated successfully.' });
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

export const getAdminActivityLogs = async (req, res, next) => {
  try {
    const logs = await AdminLog.find({})
      .populate('adminId', 'name email')
      .sort({ createdAt: -1 })
      .limit(100);
    res.json({ logs });
  } catch (error) {
    next(error);
  }
};

export const updateMatchStatusAdmin = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, adminNotes, approveHandover } = req.body;

    const match = await Match.findById(id).populate('lostItemId').populate('foundItemId');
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

    await recordAdminAction({
      adminId: req.user._id,
      action: 'Updated Match Status',
      targetType: 'match',
      targetId: match._id,
      targetSummary: `${match.lostItemId?.itemName} ↔ ${match.foundItemId?.itemName}`,
      reason: adminNotes || `Status set to ${match.status}`,
    });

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
