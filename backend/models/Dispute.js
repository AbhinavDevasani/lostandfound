import mongoose from 'mongoose';

const evidenceSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    note: { type: String, required: true, trim: true, maxlength: 1500 },
    submittedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const disputeSchema = new mongoose.Schema(
  {
    foundItemId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ItemReport',
      index: true,
    },
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      index: true,
    },
    type: {
      type: String,
      enum: ['multiple_claims', 'ownership_dispute', 'incorrect_match'],
      required: true,
      index: true,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    claimantIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1500,
    },
    evidence: {
      type: [evidenceSchema],
      default: [],
    },
    status: {
      type: String,
      enum: ['Open', 'Under Review', 'Resolved', 'Dismissed'],
      default: 'Open',
      index: true,
    },
    adminDecision: {
      type: String,
      default: '',
      maxlength: 500,
    },
    decisionReason: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    resolvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    resolvedAt: {
      type: Date,
    },
  },
  { timestamps: true }
);

disputeSchema.index({ status: 1, createdAt: -1 });

export default mongoose.model('Dispute', disputeSchema);
