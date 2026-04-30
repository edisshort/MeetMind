// MeetMind AI — routes/summaries.js
import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roleCheck.js';
import Summary from '../models/Summary.js';
import Meeting from '../models/Meeting.js';

const router = express.Router();

// GET /api/summaries/:meetingId
router.get('/:meetingId', authenticate, async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ meetId: req.params.meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    const summary = await Summary.findOne({ meetingId: meeting._id }).lean();
    if (!summary) return res.status(404).json({ error: 'Summary not yet available' });

    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/summaries/:meetingId — organiser edits
router.patch('/:meetingId', authenticate, requireRole('organiser'), async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ meetId: req.params.meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    const { summaryText, keyDecisions, riskFlags } = req.body;
    const summary = await Summary.findOneAndUpdate(
      { meetingId: meeting._id },
      { $set: { summaryText, keyDecisions, riskFlags, editedByOrganiser: true } },
      { new: true, upsert: false }
    );
    if (!summary) return res.status(404).json({ error: 'Summary not found' });
    res.json(summary);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/summaries/:meetingId/publish
router.post('/:meetingId/publish', authenticate, requireRole('organiser'), async (req, res) => {
  try {
    const meeting = await Meeting.findOneAndUpdate(
      { meetId: req.params.meetingId },
      { status: 'published' },
      { new: true }
    );
    await Summary.findOneAndUpdate(
      { meetingId: meeting._id },
      { publishedAt: new Date() }
    );
    res.json({ success: true, status: 'published' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
