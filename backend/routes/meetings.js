// MeetMind AI — routes/meetings.js
import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roleCheck.js';
import Meeting from '../models/Meeting.js';
import Speaker from '../models/Speaker.js';

const router = express.Router();

// GET /api/meetings/:meetingId
router.get('/:meetingId', authenticate, async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ meetId: req.params.meetingId }).lean();
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    const speakers = await Speaker.find({ meetingId: meeting._id }, 'name userId sampleCount enrolledAt').lean();
    res.json({ ...meeting, speakers });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/meetings (list user's meetings)
router.get('/', authenticate, async (req, res) => {
  try {
    const meetings = await Meeting.find({
      'participants.userId': req.user.userId
    }).sort({ startedAt: -1 }).limit(50).lean();
    res.json(meetings);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/meetings/:meetingId/participants
router.patch('/:meetingId/participants', authenticate, async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ meetId: req.params.meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });
    // Merge participant names from DOM scrape
    const { participants } = req.body;
    if (Array.isArray(participants)) {
      participants.forEach(name => {
        const exists = meeting.participants.some(p => p.name === name);
        if (!exists && name) meeting.participants.push({ name, role: 'participant' });
      });
      await meeting.save();
    }
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/meetings/:meetingId (update title, status)
router.patch('/:meetingId', authenticate, requireRole('organiser'), async (req, res) => {
  try {
    const meeting = await Meeting.findOneAndUpdate(
      { meetId: req.params.meetingId },
      { $set: req.body },
      { new: true }
    );
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });
    res.json(meeting);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
