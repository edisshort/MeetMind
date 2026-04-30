// MeetMind AI — models/Meeting.js
import mongoose from 'mongoose';

const participantSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: String,
  role: { type: String, enum: ['organiser', 'participant'], default: 'participant' }
}, { _id: false });

const meetingSchema = new mongoose.Schema({
  meetId: { type: String, required: true, unique: true, index: true },
  organiserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  title: { type: String, default: 'Untitled Meeting' },
  participants: [participantSchema],
  startedAt: { type: Date, default: Date.now },
  endedAt: Date,
  status: {
    type: String,
    enum: ['recording', 'processing', 'pending_review', 'published'],
    default: 'recording'
  },
  recurringGroupId: { type: mongoose.Schema.Types.ObjectId, ref: 'Meeting' }
});

export default mongoose.model('Meeting', meetingSchema);
