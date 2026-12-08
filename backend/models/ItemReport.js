import mongoose from 'mongoose';

export const ITEM_CATEGORIES = [
  'wallet',
  'electronics',
  'id_card',
  'books',
  'bag',
  'keys',
  'personal_accessory',
  'other',
];

export const ITEM_STATUSES = [
  'Reported',
  'Potential Match',
  'Verification Pending',
  'Verification Passed',
  'Admin Review',
  'Handover Scheduled',
  'Recovered',
  'Rejected',
];

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true },
    publicId: { type: String, default: '' },
    localPath: { type: String, default: '', select: false },
    mimeType: { type: String, default: 'image/jpeg' },
  },
  { _id: false }
);

const aiAnalysisSchema = new mongoose.Schema(
  {
    object: { type: String, default: '' },
    category: { type: String, default: '' },
    color: { type: String, default: '' },
    material: { type: String, default: '' },
    brand: { type: String, default: '' },
    features: { type: [String], default: [] },
    uniqueVisualFeatures: { type: [String], default: [] },
    confidence: { type: Number, default: 0 },
    summary: { type: String, default: '' },
    source: { type: String, default: 'pending' },
    processingStatus: {
      type: String,
      enum: ['pending', 'analyzed', 'failed', 'no_image'],
      default: 'pending',
    },
    errorMessage: { type: String, default: '' },
    analyzedAt: { type: Date },
  },
  { _id: false }
);

const itemReportSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    reportType: {
      type: String,
      enum: ['lost', 'found'],
      required: true,
      index: true,
    },
    itemName: {
      type: String,
      required: [true, 'Item name is required'],
      trim: true,
      maxlength: 120,
    },
    category: {
      type: String,
      enum: ITEM_CATEGORIES,
      required: true,
      index: true,
    },
    description: {
      type: String,
      required: [true, 'Description is required'],
      trim: true,
      maxlength: 2000,
    },
    colour: {
      type: String,
      required: [true, 'Colour is required'],
      trim: true,
      maxlength: 60,
    },
    brand: {
      type: String,
      trim: true,
      default: '',
      maxlength: 80,
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      index: true,
      maxlength: 150,
    },
    timestamp: {
      type: Date,
      required: true,
      index: true,
    },
    images: {
      type: [imageSchema],
      default: [],
    },
    additionalCharacteristics: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1000,
    },
    aiAnalysis: {
      type: aiAnalysisSchema,
      default: () => ({}),
    },
    embedding: {
      type: [Number],
      default: undefined,
      select: false,
    },
    privateIdentifyingDetails: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1500,
      select: false, // Never returned in public queries
    },
    status: {
      type: String,
      enum: ITEM_STATUSES,
      default: 'Reported',
      index: true,
    },
    isFlagged: {
      type: Boolean,
      default: false,
      index: true,
    },
    flagCount: {
      type: Number,
      default: 0,
    },
    flags: {
      type: [
        new mongoose.Schema(
          {
            userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
            reason: { type: String, required: true, maxlength: 500 },
            createdAt: { type: Date, default: Date.now },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    isRemoved: {
      type: Boolean,
      default: false,
      index: true,
    },
    removalReason: {
      type: String,
      default: '',
    },
    removedAt: {
      type: Date,
    },
    removedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  { timestamps: true }
);

itemReportSchema.index({ reportType: 1, category: 1, status: 1 });
itemReportSchema.index({ createdAt: -1 });

export default mongoose.model('ItemReport', itemReportSchema);
