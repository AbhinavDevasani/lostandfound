import Match from '../models/Match.js';
import ItemReport from '../models/ItemReport.js';
import Verification from '../models/Verification.js';
import { OwnershipVerificationAgent } from '../agents/ownershipVerificationAgent.js';
import { AgentOrchestrator } from '../orchestrator/agentOrchestrator.js';

export const getMatches = async (req, res, next) => {
  try {
    let query = {};
    if (req.user.role !== 'admin') {
      const userItems = await ItemReport.find({ userId: req.user._id }).select('_id');
      const itemIds = userItems.map((i) => i._id);
      query = {
        $or: [{ lostItemId: { $in: itemIds } }, { foundItemId: { $in: itemIds } }],
      };
    }

    const matches = await Match.find(query)
      .populate({
        path: 'lostItemId',
        populate: { path: 'userId', select: 'name email' },
      })
      .populate({
        path: 'foundItemId',
        populate: { path: 'userId', select: 'name email' },
      })
      .sort({ overallScore: -1, createdAt: -1 });

    // Only expose counterparty email if handover is approved & scheduled/recovered or admin
    const sanitized = matches.map((m) => sanitizeMatchForUser(m, req.user));
    res.json({ matches: sanitized });
  } catch (error) {
    next(error);
  }
};

export const getMatchById = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id)
      .populate({
        path: 'lostItemId',
        populate: { path: 'userId', select: 'name email' },
      })
      .populate({
        path: 'foundItemId',
        populate: { path: 'userId', select: 'name email' },
      });

    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    const verification = await Verification.findOne({ matchId: match._id });
    res.json({
      match: sanitizeMatchForUser(match, req.user),
      verification,
    });
  } catch (error) {
    next(error);
  }
};

export const initiateVerification = async (req, res, next) => {
  try {
    const match = await Match.findById(req.params.id).populate('lostItemId').populate('foundItemId');
    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    const isClaimant = match.lostItemId.userId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isClaimant && !isAdmin) {
      return res.status(403).json({ message: 'Only the lost-item reporter (claimant) or an admin can initiate verification' });
    }

    const result = await OwnershipVerificationAgent.prepareVerification({ matchId: match._id });
    res.json({ verification: result.verification });
  } catch (error) {
    next(error);
  }
};

export const getVerificationByMatch = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const match = await Match.findById(matchId).populate('lostItemId').populate('foundItemId');
    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    const isParticipant =
      match.lostItemId.userId.toString() === req.user._id.toString() ||
      match.foundItemId.userId.toString() === req.user._id.toString() ||
      req.user.role === 'admin';

    if (!isParticipant) {
      return res.status(403).json({ message: 'Access denied to this verification session' });
    }

    let verification = await Verification.findOne({ matchId });
    if (!verification) {
      const prepared = await OwnershipVerificationAgent.prepareVerification({ matchId });
      verification = prepared.verification;
    }

    res.json({ verification, match: sanitizeMatchForUser(match, req.user) });
  } catch (error) {
    next(error);
  }
};

export const submitVerificationAnswers = async (req, res, next) => {
  try {
    const { matchId } = req.params;
    const { answers } = req.body;

    if (!Array.isArray(answers) || answers.length === 0) {
      return res.status(400).json({ message: 'Answers array is required' });
    }

    const match = await Match.findById(matchId).populate('lostItemId');
    if (!match) {
      return res.status(404).json({ message: 'Match not found' });
    }

    const isClaimant = match.lostItemId.userId.toString() === req.user._id.toString();
    const isAdmin = req.user.role === 'admin';
    if (!isClaimant && !isAdmin) {
      return res.status(403).json({ message: 'Only the claimant can submit verification answers' });
    }

    const result = await AgentOrchestrator.processVerificationSubmission({
      matchId,
      claimantId: req.user._id,
      answers,
    });

    res.json({
      verification: result.verification,
      match: result.match,
      evaluation: result.evalResult,
    });
  } catch (error) {
    next(error);
  }
};

function sanitizeMatchForUser(matchDoc, user) {
  const obj = matchDoc.toObject ? matchDoc.toObject() : { ...matchDoc };
  const allowContact =
    user.role === 'admin' ||
    (['Handover Scheduled', 'Recovered'].includes(obj.status) && obj.handover?.adminApproved);

  if (!allowContact) {
    if (obj.lostItemId?.userId && typeof obj.lostItemId.userId === 'object') {
      delete obj.lostItemId.userId.email;
    }
    if (obj.foundItemId?.userId && typeof obj.foundItemId.userId === 'object') {
      delete obj.foundItemId.userId.email;
    }
  }
  return obj;
}
