// MeetMind AI — models/Summary.js
import mongoose from 'mongoose';

const actionItemSchema = new mongoose.Schema({
  task: String,
  assigneeName: String,
  deadlineText: String,
  deadline: Date,
  confidence: { type: String, enum: ['high', 'medium', 'low'] },
  sourceQuote: String
}, { _id: false });

const contradictionSchema = new mongoose.Schema({
  topic: String,
  earlierStatement: String,
  laterStatement: String,
  earlyTimestamp: Number,
  lateTimestamp: Number
}, { _id: false });

const summarySchema = new mongoose.Schema({
  meetingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Meeting', required: true, unique: true },
  summaryText: String,
  keyDecisions: [String],
  topics: [String],
  riskFlags: [String],
  actionItems: [actionItemSchema],
  contradictions: [contradictionSchema],
  sentimentTimeline: [{
    speakerName: String,
    startTime: Number,
    score: Number
  }],
  recurringDiff: {
    revisited: [String],
    forgotten: [String],
    contradicted: [String]
  },
  editedByOrganiser: { type: Boolean, default: false },
  publishedAt: Date
}, { timestamps: true });

export default mongoose.model('Summary', summarySchema);
