// MeetMind AI — models/Segment.js
import mongoose from 'mongoose';

const segmentSchema = new mongoose.Schema({
  meetingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Meeting', required: true, index: true },
  speakerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Speaker' },
  speakerName: { type: String, default: 'Unknown Speaker' },
  text: { type: String, required: true },
  startTime: { type: Number, default: 0 }, // seconds from meeting start
  endTime: { type: Number, default: 0 },
  sentiment: { type: Number, min: -1, max: 1, default: 0 }, // -1 to 1
  chunkIndex: { type: Number, default: 0 },
  isUnknown: { type: Boolean, default: false },
  manuallyAssigned: { type: Boolean, default: false },
  similarity: Number
}, { timestamps: true });

segmentSchema.index({ meetingId: 1, startTime: 1 });
export default mongoose.model('Segment', segmentSchema);
