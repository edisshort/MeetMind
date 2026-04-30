// MeetMind AI — routes/auth.js
import express from 'express';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Meeting from '../models/Meeting.js';

const router = express.Router();

// POST /api/auth/session
router.post('/session', async (req, res) => {
  try {
    const { meetId, displayName } = req.body;
    if (!meetId || !displayName) {
      return res.status(400).json({ error: 'meetId and displayName are required' });
    }

    // Find or create user (anonymous user keyed by name for simplicity)
    let user = await User.findOne({ name: displayName });
    if (!user) {
      user = await User.create({ name: displayName, email: `${displayName.replace(/\s+/g, '').toLowerCase()}@meetmind.local` });
    }

    // Find or create meeting
    let meeting = await Meeting.findOne({ meetId });
    const isOrganiser = !meeting;

    if (!meeting) {
      meeting = await Meeting.create({
        meetId,
        organiserId: user._id,
        title: `Meeting ${meetId}`,
        participants: [{ userId: user._id, name: displayName, role: 'organiser' }],
        startedAt: new Date(),
        status: 'recording'
      });
    } else {
      // Add participant if not already there
      const alreadyIn = meeting.participants.some(p => p.userId?.toString() === user._id.toString());
      if (!alreadyIn) {
        meeting.participants.push({ userId: user._id, name: displayName, role: 'participant' });
        await meeting.save();
      }
    }

    const role = meeting.organiserId.toString() === user._id.toString() ? 'organiser' : 'participant';

    const token = jwt.sign(
      { userId: user._id, meetingId: meeting._id, meetId, role },
      process.env.JWT_SECRET,
      { expiresIn: process.env.JWT_EXPIRY || '7d' }
    );

    res.json({ token, role, userId: user._id, meetingId: meeting._id, meetId });
  } catch (err) {
    console.error('[Auth] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/auth/verify
router.post('/verify', (req, res) => {
  const auth = req.headers.authorization;
  if (!auth?.startsWith('Bearer ')) return res.status(401).json({ valid: false });
  try {
    const payload = jwt.verify(auth.slice(7), process.env.JWT_SECRET);
    res.json({ valid: true, payload });
  } catch {
    res.json({ valid: false });
  }
});

export default router;
