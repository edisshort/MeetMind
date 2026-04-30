// MeetMind AI — routes/transcripts.js
import express from 'express';
import { authenticate } from '../middleware/auth.js';
import Segment from '../models/Segment.js';
import Meeting from '../models/Meeting.js';

const router = express.Router();

// GET /api/transcripts/:meetingId
router.get('/:meetingId', authenticate, async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ meetId: req.params.meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    const segments = await Segment.find({ meetingId: meeting._id })
      .sort({ startTime: 1 })
      .lean();

    res.json(segments);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/transcripts/segment/:segmentId — organiser can reassign speaker
router.patch('/segment/:segmentId', authenticate, async (req, res) => {
  try {
    const { speakerName, speakerId } = req.body;
    const segment = await Segment.findByIdAndUpdate(
      req.params.segmentId,
      { $set: { speakerName, speakerId, manuallyAssigned: true } },
      { new: true }
    );
    if (!segment) return res.status(404).json({ error: 'Segment not found' });
    res.json(segment);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
