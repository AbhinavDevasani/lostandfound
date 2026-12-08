import mongoose from 'mongoose';

const adminLogSchema = new mongoose.Schema(
  {
    adminId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    action: {
      type: String,
      required: true,
      trim: true,
    },
    targetType: {
      type: String,
      enum: ['report', 'user', 'dispute', 'match', 'ai_issue'],
      required: true,
    },
    targetId: {
      type: String,
      required: true,
    },
    targetSummary: {
      type: String,
      default: '',
    },
    reason: {
      type: String,
      default: '',
      maxlength: 1000,
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
    },
  },
  { timestamps: true }
);

adminLogSchema.index({ createdAt: -1 });

export default mongoose.model('AdminLog', adminLogSchema);
