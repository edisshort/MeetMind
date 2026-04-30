// MeetMind AI — routes/audio.js
import express from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roleCheck.js';
import { audioQueue } from '../queue/audioQueue.js';
import Meeting from '../models/Meeting.js';

const router = express.Router();
const AUDIO_TMP = path.resolve('./audio-tmp');
if (!fs.existsSync(AUDIO_TMP)) fs.mkdirSync(AUDIO_TMP, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(AUDIO_TMP, req.body.meetingId || 'unknown');
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    cb(null, `chunk_${req.body.chunkIndex || Date.now()}.webm`);
  }
});
const upload = multer({ storage, limits: { fileSize: 50 * 1024 * 1024 } });

// POST /api/audio/chunk
router.post('/chunk', authenticate, upload.single('audio'), async (req, res) => {
  try {
    const { meetingId, chunkIndex, timestamp } = req.body;
    if (!req.file) return res.status(400).json({ error: 'No audio file uploaded' });

    const meeting = await Meeting.findOne({ meetId: meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    // Add to BullMQ queue
    await audioQueue.add('process-chunk', {
      chunkPath: req.file.path,
      meetingId: meeting._id.toString(),
      meetId: meetingId,
      chunkIndex: parseInt(chunkIndex) || 0,
      timestamp: parseInt(timestamp) || Date.now()
    }, { attempts: 3, backoff: { type: 'exponential', delay: 2000 } });

    res.json({ success: true, chunkIndex, queued: true });
  } catch (err) {
    console.error('[Audio] Chunk error:', err);
    res.status(500).json({ error: err.message });
  }
});

// POST /api/audio/finalise
router.post('/finalise', authenticate, async (req, res) => {
  try {
    const { meetingId } = req.body;
    const meeting = await Meeting.findOne({ meetId: meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    meeting.status = 'processing';
    meeting.endedAt = new Date();
    await meeting.save();

    // Queue finalise job (delayed to allow last chunks to process first)
    await audioQueue.add('finalise', {
      meetingId: meeting._id.toString(),
      meetId: meetingId
    }, { delay: 10000, attempts: 3 });

    res.json({ success: true, status: 'processing' });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
