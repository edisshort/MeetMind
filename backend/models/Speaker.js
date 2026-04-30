// MeetMind AI — models/Speaker.js
import mongoose from 'mongoose';

const speakerSchema = new mongoose.Schema({
  meetingId: { type: mongoose.Schema.Types.ObjectId, ref: 'Meeting', required: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: { type: String, required: true },
  embedding: { type: [Number], required: true }, // 256-dim vector
  sampleCount: { type: Number, default: 1 },
  enrolledAt: { type: Date, default: Date.now }
});

speakerSchema.index({ meetingId: 1, userId: 1 });
export default mongoose.model('Speaker', speakerSchema);
