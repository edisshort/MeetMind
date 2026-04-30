// MeetMind AI — models/Todo.js
import mongoose from 'mongoose';

const todoSchema = new mongoose.Schema({
  meetingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Meeting', required: true, index: true },
  task: { type: String, required: true },
  assigneeId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  assigneeName: String,
  deadline: Date,
  deadlineText: String,
  status: { type: String, enum: ['open', 'done', 'cancelled'], default: 'open' },
  sourceQuote: String,
  createdByAI: { type: Boolean, default: false },
  editedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  calendarEventId: String,
  confidence: { type: String, enum: ['high', 'medium', 'low'], default: 'medium' }
}, { timestamps: true });

export default mongoose.model('Todo', todoSchema);
