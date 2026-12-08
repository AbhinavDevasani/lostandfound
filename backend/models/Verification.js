import mongoose from 'mongoose';

const questionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true },
    question: { type: String, required: true },
    focusArea: { type: String, default: 'identifying_detail' },
  },
  { _id: false }
);

const answerSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    answer: { type: String, required: true },
  },
  { _id: false }
);

const questionFeedbackSchema = new mongoose.Schema(
  {
    questionId: { type: String, required: true },
    matched: { type: Boolean, required: true },
    reasoning: { type: String, required: true },
  },
  { _id: false }
);

const verificationSchema = new mongoose.Schema(
  {
    matchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Match',
      required: true,
      unique: true,
      index: true,
    },
    claimantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    questions: {
      type: [questionSchema],
      default: [],
    },
    answers: {
      type: [answerSchema],
      default: [],
    },
    evaluation: {
      score: { type: Number, default: 0 },
      passed: { type: Boolean, default: false },
      needsAdminReview: { type: Boolean, default: false },
      confidenceLevel: { type: String, default: 'Pending' },
      summary: { type: String, default: '' },
      questionFeedback: { type: [questionFeedbackSchema], default: [] },
    },
    attempts: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['Pending', 'Passed', 'Failed', 'Admin Review'],
      default: 'Pending',
    },
  },
  { timestamps: true }
);

export default mongoose.model('Verification', verificationSchema);
