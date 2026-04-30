// MeetMind AI — routes/analytics.js
import express from 'express';
import { authenticate } from '../middleware/auth.js';
import Segment from '../models/Segment.js';
import Todo from '../models/Todo.js';
import Meeting from '../models/Meeting.js';

const router = express.Router();

// GET /api/analytics/:meetingId
router.get('/:meetingId', authenticate, async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ meetId: req.params.meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    const segments = await Segment.find({ meetingId: meeting._id }).sort({ startTime: 1 }).lean();
    const todos = await Todo.find({ meetingId: meeting._id }).lean();

    // ── Talk Time ─────────────────────────────────────────────────────────
    const talkTimeMap = {};
    let totalWords = 0;
    segments.forEach(seg => {
      const dur = (seg.endTime || 0) - (seg.startTime || 0);
      talkTimeMap[seg.speakerName] = (talkTimeMap[seg.speakerName] || 0) + dur;
      totalWords += (seg.text || '').split(/\s+/).filter(Boolean).length;
    });

    const totalSecs = Object.values(talkTimeMap).reduce((a, b) => a + b, 0) || 1;
    const talkTime = Object.entries(talkTimeMap).map(([speakerName, seconds]) => ({
      speakerName,
      seconds: Math.round(seconds),
      percent: Math.round((seconds / totalSecs) * 100)
    }));

    // ── Gini Coefficient (Talk-time Fairness) ─────────────────────────────
    const times = Object.values(talkTimeMap).sort((a, b) => a - b);
    const n = times.length;
    let gini = 0;
    if (n > 1) {
      const sum = times.reduce((a, b) => a + b, 0);
      let numerator = 0;
      times.forEach((v, i) => { numerator += (2 * (i + 1) - n - 1) * v; });
      gini = Math.abs(numerator) / (n * sum);
    }

    // ── Sentiment Timeline ────────────────────────────────────────────────
    const sentimentTimeline = segments
      .filter(s => s.sentiment != null)
      .map(s => ({
        minute: Math.floor((s.startTime || 0) / 60),
        speaker: s.speakerName,
        score: s.sentiment
      }));

    // ── Topic Frequency ───────────────────────────────────────────────────
    // Pulled from Summary doc if available
    const Summary = (await import('../models/Summary.js')).default;
    const summary = await Summary.findOne({ meetingId: meeting._id }).lean();
    const topicFrequency = summary?.topics?.map((t, i) => ({ topic: t, count: segments.length - i })) || [];

    // ── Todo Completion ───────────────────────────────────────────────────
    const doneTodos = todos.filter(t => t.status === 'done').length;
    const todoCompletionRate = todos.length > 0 ? Math.round((doneTodos / todos.length) * 100) : 0;

    // ── Duration ──────────────────────────────────────────────────────────
    const duration = meeting.endedAt && meeting.startedAt
      ? Math.round((new Date(meeting.endedAt) - new Date(meeting.startedAt)) / 1000)
      : totalSecs;

    res.json({
      talkTime,
      sentimentTimeline,
      topicFrequency,
      todoCompletionRate,
      wordCount: totalWords,
      duration,
      fairnessScore: Math.round(gini * 100) / 100,
      fairnessInsight: gini > 0.6 ? 'Consider giving more time to quieter voices.' : null
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
