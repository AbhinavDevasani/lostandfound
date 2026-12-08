import mongoose from 'mongoose';
import { ITEM_STATUSES } from './ItemReport.js';

const handoverSchema = new mongoose.Schema(
  {
    suggestedLocation: { type: String, default: '' },
    scheduledLocation: { type: String, default: '' },
    scheduledTime: { type: Date },
    claimantNotes: { type: String, default: '' },
    finderNotes: { type: String, default: '' },
    adminApproved: { type: Boolean, default: false },
    adminNotes: { type: String, default: '' },
    claimantConfirmed: { type: Boolean, default: false },
    finderConfirmed: { type: Boolean, default: false },
    completedAt: { type: Date },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    lostItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ItemReport',
      required: true,
      index: true,
    },
    foundItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ItemReport',
      required: true,
      index: true,
    },
    overallScore: { type: Number, required: true, min: 0, max: 100 },
    imageScore: { type: Number, required: true, min: 0, max: 100 },
    descriptionScore: { type: Number, required: true, min: 0, max: 100 },
    characteristicScore: { type: Number, required: true, min: 0, max: 100 },
    locationScore: { type: Number, required: true, min: 0, max: 100 },
    timeScore: { type: Number, required: true, min: 0, max: 100 },
    matchExplanation: { type: String, required: true },
    keyMatchingFactors: { type: [String], default: [] },
    verificationStatus: {
      type: String,
      enum: ['Not Started', 'Pending', 'Passed', 'Failed', 'Admin Review'],
      default: 'Not Started',
    },
    status: {
      type: String,
      enum: ITEM_STATUSES,
      default: 'Potential Match',
      index: true,
    },
    handover: {
      type: handoverSchema,
      default: () => ({}),
    },
  },
  { timestamps: true }
);

matchSchema.index({ lostItemId: 1, foundItemId: 1 }, { unique: true });
matchSchema.index({ overallScore: -1 });

export default mongoose.model('Match', matchSchema);
