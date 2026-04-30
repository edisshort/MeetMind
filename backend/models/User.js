// MeetMind AI — models/User.js
import mongoose from 'mongoose';

const userSchema = new mongoose.Schema({
  googleId: { type: String, sparse: true },
  name: { type: String, required: true },
  email: { type: String, required: true },
  avatar: String,
  createdAt: { type: Date, default: Date.now }
});

userSchema.index({ email: 1 }, { unique: true });
export default mongoose.model('User', userSchema);
