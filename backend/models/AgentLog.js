import mongoose from 'mongoose';

const agentLogSchema = new mongoose.Schema(
  {
    agentName: {
      type: String,
      enum: [
        'Image Intelligence Agent',
        'Intelligent Matching Agent',
        'Ownership Verification Agent',
        'Notification Agent',
        'Recovery Coordination Agent',
        'Agent Orchestrator',
      ],
      required: true,
      index: true,
    },
    task: {
      type: String,
      required: true,
    },
    inputReference: {
      type: String,
      default: '',
    },
    outputSummary: {
      type: String,
      default: '',
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
    },
    status: {
      type: String,
      enum: ['started', 'success', 'fallback', 'failed'],
      required: true,
      index: true,
    },
    executionTime: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

agentLogSchema.index({ createdAt: -1 });

export default mongoose.model('AgentLog', agentLogSchema);
