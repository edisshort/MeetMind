// MeetMind AI — routes/speakers.js
import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { authenticate } from '../middleware/auth.js';
import Speaker from '../models/Speaker.js';
import Meeting from '../models/Meeting.js';
import { getEmbedding } from '../services/voiceService.js';

const router = express.Router();
const AUDIO_TMP = path.resolve('./audio-tmp');
const upload = multer({ dest: path.join(AUDIO_TMP, 'enrollments') });

// POST /api/speakers/enroll
router.post('/enroll', authenticate, upload.single('voiceBlob'), async (req, res) => {
  try {
    const { name, meetingId: meetId } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No audio file' });
    if (!name || !meetId) return res.status(400).json({ error: 'name and meetingId required' });

    const meeting = await Meeting.findOne({ meetId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    // Get voice embedding from Python sidecar
    const { embedding } = await getEmbedding(req.file.path);

    // Find or update speaker
    let speaker = await Speaker.findOne({ meetingId: meeting._id, userId: req.user.userId });
    if (speaker) {
      speaker.embedding = embedding;
      speaker.sampleCount = (speaker.sampleCount || 1) + 1;
      speaker.name = name;
      await speaker.save();
    } else {
      speaker = await Speaker.create({
        meetingId: meeting._id,
        userId: req.user.userId,
        name,
        embedding,
        sampleCount: 1,
        enrolledAt: new Date()
      });
    }

    // Clean up temp file
    fs.unlink(req.file.path, () => {});

    res.json({ speakerId: speaker._id, name, enrolled: true });
  } catch (err) {
    console.error('[Speakers] Enroll error:', err);
    res.status(500).json({ error: err.message });
  }
});

// GET /api/speakers/:meetingId
router.get('/:meetingId', authenticate, async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ meetId: req.params.meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    const speakers = await Speaker.find({ meetingId: meeting._id }, '-embedding').lean();
    res.json(speakers);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
