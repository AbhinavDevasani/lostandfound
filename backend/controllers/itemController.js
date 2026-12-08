import { z } from 'zod';
import ItemReport, { ITEM_CATEGORIES } from '../models/ItemReport.js';
import Match from '../models/Match.js';
import { cleanupTempCloudinaryFiles, processUploadedFiles } from '../utils/imageStorage.js';
import { AgentOrchestrator } from '../orchestrator/agentOrchestrator.js';

const baseReportSchema = z.object({
  itemName: z.string().trim().min(2, 'Item name is required').max(120),
  category: z.enum(ITEM_CATEGORIES),
  description: z.string().trim().min(5, 'Description must be at least 5 characters').max(2000),
  colour: z.string().trim().min(2, 'Colour is required').max(60),
  brand: z.string().trim().max(80).optional().default(''),
  location: z.string().trim().min(2, 'Location is required').max(150),
  timestamp: z.string().optional(),
  additionalCharacteristics: z.string().trim().max(1000).optional().default(''),
  privateIdentifyingDetails: z.string().trim().max(1500).optional().default(''),
});

function sanitizeItemForRole(itemDoc, user) {
  const obj = itemDoc?.toObject ? itemDoc.toObject() : { ...itemDoc };
  if (user?.role !== 'admin') {
    delete obj.aiAnalysis;
    delete obj.privateIdentifyingDetails;
    delete obj.embedding;
  }
  return obj;
}

function buildUserFeedback({ reportType, matchesCount, imageProcessingFailed, hasImages }) {
  const isLost = reportType === 'lost';
  const submissionMessage = isLost
    ? 'Your lost item report has been submitted successfully.'
    : 'Your found item report has been submitted successfully.';

  const imageWarning =
    hasImages && imageProcessingFailed
      ? isLost
        ? "We couldn't analyze your image. Please try uploading another clear image."
        : "We couldn't analyze your image. Please try uploading a clearer image."
      : null;

  const matchMessage = isLost
    ? matchesCount > 0
      ? 'Good news! We found some potentially matching items. Please review the results below to see if any belong to you.'
      : "We couldn't find any matching items right now. Don't worry! Your report has been saved, and we'll notify you if a potential match is found."
    : matchesCount > 0
    ? 'We found some potentially matching lost-item reports. You can review the results below.'
    : 'No matching lost-item reports were found at the moment. Your found-item report has been saved.';

  return {
    reportType,
    submissionMessage,
    imageWarning,
    matchMessage,
    matchesCount,
    imageProcessingFailed: Boolean(hasImages && imageProcessingFailed),
  };
}

async function findMatchesForItem(itemId, includeUserIds = false) {
  const itemFields = 'itemName category colour location images status timestamp';
  const fields = includeUserIds ? `${itemFields} userId` : itemFields;
  return Match.find({
    $or: [{ lostItemId: itemId }, { foundItemId: itemId }],
  })
    .populate('lostItemId', fields)
    .populate('foundItemId', fields)
    .sort({ overallScore: -1 });
}

async function findEditableOwnedReport(req, res) {
  const report = await ItemReport.findOne({
    _id: req.params.id,
    userId: req.user._id,
    isRemoved: { $ne: true },
  }).select('+privateIdentifyingDetails');

  if (!report) {
    res.status(404).json({ message: 'Report not found' });
    return null;
  }

  if (report.status !== 'Reported') {
    res.status(409).json({ message: 'Reports can only be edited or removed before matching begins.' });
    return null;
  }

  const match = await Match.exists({
    $or: [{ lostItemId: report._id }, { foundItemId: report._id }],
  });
  if (match) {
    res.status(409).json({ message: 'Reports with potential matches cannot be edited or removed.' });
    return null;
  }

  return report;
}

async function createReport(req, res, next, reportType) {
  try {
    const parsed = baseReportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Please check the required report fields.' });
    }

    const data = parsed.data;
    if (reportType === 'found' && (!data.privateIdentifyingDetails || data.privateIdentifyingDetails.length < 5)) {
      return res.status(400).json({
        message: 'Found item reports require private identifying details (at least 5 characters) for ownership verification.',
      });
    }

    // Prevent accidental duplicate submissions within 2 minutes
    const twoMinutesAgo = new Date(Date.now() - 2 * 60 * 1000);
    const duplicate = await ItemReport.findOne({
      userId: req.user._id,
      reportType,
      isRemoved: { $ne: true },
      category: data.category,
      itemName: { $regex: `^${escapeRegex(data.itemName)}$`, $options: 'i' },
      location: { $regex: `^${escapeRegex(data.location)}$`, $options: 'i' },
      createdAt: { $gte: twoMinutesAgo },
    });
    if (duplicate) {
      return res.status(409).json({
        message: `You already submitted a ${reportType} report for this item recently. Please check My Reports.`,
      });
    }

    const uploadedImages = await processUploadedFiles(req.files || []);
    const parsedDate = data.timestamp ? new Date(data.timestamp) : new Date();
    const safeTimestamp = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;

    const item = await ItemReport.create({
      userId: req.user._id,
      reportType,
      itemName: data.itemName,
      category: data.category,
      description: data.description,
      colour: data.colour,
      brand: data.brand,
      location: data.location,
      timestamp: safeTimestamp,
      images: uploadedImages,
      additionalCharacteristics: data.additionalCharacteristics,
      privateIdentifyingDetails: reportType === 'found' ? data.privateIdentifyingDetails : '',
      status: 'Reported',
    });

    const orchestrationSummary = await AgentOrchestrator.processNewReport(item._id);
    cleanupTempCloudinaryFiles(uploadedImages);
    const updatedItem = await ItemReport.findById(item._id).populate('userId', 'name role');

    const matches = await findMatchesForItem(item._id);

    const userFeedback = buildUserFeedback({
      reportType,
      matchesCount: matches.length,
      imageProcessingFailed: orchestrationSummary.imageProcessingFailed,
      hasImages: uploadedImages.length > 0,
    });

    const responsePayload = {
      item: sanitizeItemForRole(updatedItem, req.user),
      matches,
      userFeedback,
    };

    if (req.user?.role === 'admin') {
      responsePayload.orchestration = orchestrationSummary;
    }

    res.status(201).json(responsePayload);
  } catch (error) {
    next(error);
  }
}

function escapeRegex(str = '') {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const createLostReport = (req, res, next) => createReport(req, res, next, 'lost');
export const createFoundReport = (req, res, next) => createReport(req, res, next, 'found');

export const getItems = async (req, res, next) => {
  try {
    const { q, reportType, category, location, status, limit = 30 } = req.query;
    const filter = { isRemoved: { $ne: true } };

    if (reportType && ['lost', 'found'].includes(reportType)) {
      filter.reportType = reportType;
    }
    if (category && category !== 'all') {
      filter.category = category;
    }
    if (status && status !== 'all') {
      filter.status = status;
    }
    if (location && location.trim()) {
      filter.location = { $regex: location.trim(), $options: 'i' };
    }
    if (q && q.trim()) {
      const regex = new RegExp(q.trim(), 'i');
      filter.$or = [
        { itemName: regex },
        { description: regex },
        { colour: regex },
        { brand: regex },
        { location: regex },
        { additionalCharacteristics: regex },
      ];
    }

    const items = await ItemReport.find(filter)
      .populate('userId', 'name')
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit) || 30, 100));

    res.json({ items: items.map((doc) => sanitizeItemForRole(doc, req.user)) });
  } catch (error) {
    next(error);
  }
};

export const getMyReports = async (req, res, next) => {
  try {
    const items = await ItemReport.find({ userId: req.user._id, isRemoved: { $ne: true } }).sort({ createdAt: -1 });
    res.json({ items: items.map((doc) => sanitizeItemForRole(doc, req.user)) });
  } catch (error) {
    next(error);
  }
};

export const getMyReportForEdit = async (req, res, next) => {
  try {
    const report = await findEditableOwnedReport(req, res);
    if (!report) return;

    const item = report.toObject();
    delete item.aiAnalysis;
    delete item.embedding;
    res.json({ item });
  } catch (error) {
    next(error);
  }
};

export const updateMyReport = async (req, res, next) => {
  try {
    const parsed = baseReportSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: parsed.error.errors[0]?.message || 'Please check the required report fields.' });
    }

    const report = await findEditableOwnedReport(req, res);
    if (!report) return;

    const data = parsed.data;
    if (report.reportType === 'found' && data.privateIdentifyingDetails.length < 5) {
      return res.status(400).json({
        message: 'Found item reports require private identifying details (at least 5 characters) for ownership verification.',
      });
    }

    const duplicate = await ItemReport.findOne({
      _id: { $ne: report._id },
      userId: req.user._id,
      reportType: report.reportType,
      isRemoved: { $ne: true },
      category: data.category,
      itemName: { $regex: `^${escapeRegex(data.itemName)}$`, $options: 'i' },
      location: { $regex: `^${escapeRegex(data.location)}$`, $options: 'i' },
      createdAt: { $gte: new Date(Date.now() - 2 * 60 * 1000) },
    });
    if (duplicate) {
      return res.status(409).json({
        message: `You already submitted a ${report.reportType} report for this item recently.`,
      });
    }

    const parsedDate = data.timestamp ? new Date(data.timestamp) : report.timestamp;
    report.itemName = data.itemName;
    report.category = data.category;
    report.description = data.description;
    report.colour = data.colour;
    report.brand = data.brand;
    report.location = data.location;
    report.timestamp = Number.isNaN(parsedDate.getTime()) ? report.timestamp : parsedDate;
    report.additionalCharacteristics = data.additionalCharacteristics;
    if (report.reportType === 'found') {
      report.privateIdentifyingDetails = data.privateIdentifyingDetails;
    }
    await report.save();

    const orchestrationSummary = await AgentOrchestrator.processNewReport(report._id);
    const updatedReport = await ItemReport.findById(report._id).populate('userId', 'name role');
    const matches = await findMatchesForItem(report._id);
    const userFeedback = buildUserFeedback({
      reportType: report.reportType,
      matchesCount: matches.length,
      imageProcessingFailed: orchestrationSummary.imageProcessingFailed,
      hasImages: updatedReport.images.length > 0,
    });

    res.json({
      item: sanitizeItemForRole(updatedReport, req.user),
      matches,
      userFeedback,
    });
  } catch (error) {
    next(error);
  }
};

export const removeMyReport = async (req, res, next) => {
  try {
    const report = await findEditableOwnedReport(req, res);
    if (!report) return;

    report.isRemoved = true;
    report.removalReason = 'Removed by report owner';
    report.removedAt = new Date();
    report.removedBy = req.user._id;
    await report.save();

    res.json({ message: 'Report removed successfully.' });
  } catch (error) {
    next(error);
  }
};

export const flagItemReport = async (req, res, next) => {
  try {
    const reason = (req.body?.reason || '').trim();
    if (reason.length < 5) {
      return res.status(400).json({ message: 'Please provide a brief reason (at least 5 characters) for flagging this report.' });
    }

    const item = await ItemReport.findById(req.params.id);
    if (!item || item.isRemoved) {
      return res.status(404).json({ message: 'Item report not found' });
    }

    const alreadyFlagged = item.flags.some((f) => f.userId?.toString() === req.user._id.toString());
    if (alreadyFlagged) {
      return res.status(409).json({ message: 'You have already flagged this report for admin review.' });
    }

    item.flags.push({ userId: req.user._id, reason });
    item.flagCount = item.flags.length;
    item.isFlagged = true;
    await item.save();

    res.json({
      message: 'Report flagged for administrator review.',
      flagCount: item.flagCount,
    });
  } catch (error) {
    next(error);
  }
};

export const getItemById = async (req, res, next) => {
  try {
    const item = await ItemReport.findOne({
      _id: req.params.id,
      isRemoved: { $ne: true },
    }).populate('userId', 'name role');
    if (!item) {
      return res.status(404).json({ message: 'Item report not found' });
    }

    const matches = await findMatchesForItem(item._id, true);

    res.json({
      item: sanitizeItemForRole(item, req.user),
      matches,
    });
  } catch (error) {
    next(error);
  }
};

export const getPublicStats = async (req, res, next) => {
  try {
    const [totalLost, totalFound, potentialMatches, recoveredCount] = await Promise.all([
      ItemReport.countDocuments({ reportType: 'lost', isRemoved: { $ne: true } }),
      ItemReport.countDocuments({ reportType: 'found', isRemoved: { $ne: true } }),
      Match.countDocuments({}),
      Match.countDocuments({ status: 'Recovered' }),
    ]);

    res.json({
      totalLost,
      totalFound,
      potentialMatches,
      recoveredCount,
      activeAgents: 5,
    });
  } catch (error) {
    next(error);
  }
};
