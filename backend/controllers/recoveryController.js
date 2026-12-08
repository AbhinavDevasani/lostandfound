import { AgentOrchestrator } from '../orchestrator/agentOrchestrator.js';

export const scheduleRecoveryHandover = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { scheduledLocation, scheduledTime, notes } = req.body;

    const result = await AgentOrchestrator.processHandoverSchedule({
      matchId,
      userId: req.user._id,
      userRole: req.user.role,
      scheduledLocation,
      scheduledTime,
      notes,
    });

    res.json({ match: result.match });
  } catch (error) {
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ message: error.message });
    }
    if (error.message.includes('must pass')) {
      return res.status(400).json({ message: error.message });
    }
    next(error);
  }
};

export const confirmRecoveryHandover = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { adminApproveOnly, adminNotes } = req.body || {};

    const result = await AgentOrchestrator.processHandoverConfirmation({
      matchId,
      userId: req.user._id,
      userRole: req.user.role,
      adminApproveOnly: Boolean(adminApproveOnly),
      adminNotes: adminNotes || '',
    });

    res.json({
      match: result.match,
      recovered: result.recovered,
    });
  } catch (error) {
    if (error.message.includes('Unauthorized')) {
      return res.status(403).json({ message: error.message });
    }
    next(error);
  }
};
