// MeetMind AI — routes/export.js
import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roleCheck.js';
import Meeting from '../models/Meeting.js';
import Summary from '../models/Summary.js';
import Todo from '../models/Todo.js';
import Segment from '../models/Segment.js';
import { exportToSlack, exportToNotion } from '../services/notificationService.js';

const router = express.Router();

// POST /api/export/:meetingId
router.post('/:meetingId', authenticate, requireRole('organiser'), async (req, res) => {
  try {
    const { format, webhookUrl, notionToken, notionDatabaseId } = req.body;
    const meeting = await Meeting.findOne({ meetId: req.params.meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    const summary = await Summary.findOne({ meetingId: meeting._id }).lean();
    const todos = await Todo.find({ meetingId: meeting._id }).lean();
    const segments = await Segment.find({ meetingId: meeting._id }).sort({ startTime: 1 }).lean();

    if (format === 'slack') {
      if (!webhookUrl) return res.status(400).json({ error: 'webhookUrl required for Slack export' });
      await exportToSlack(webhookUrl, meeting, summary, todos);
      res.json({ success: true, format: 'slack' });
    } else if (format === 'notion') {
      if (!notionToken) return res.status(400).json({ error: 'notionToken required for Notion export' });
      const result = await exportToNotion(notionToken, notionDatabaseId, meeting, summary, todos, segments);
      res.json({ success: true, format: 'notion', pageUrl: result.url });
    } else if (format === 'pdf') {
      // Return JSON for client-side PDF generation
      res.json({
        format: 'pdf',
        data: { meeting, summary, todos, segments }
      });
    } else {
      res.status(400).json({ error: 'Invalid format. Use: pdf, slack, notion' });
    }
  } catch (err) {
    console.error('[Export] Error:', err);
    res.status(500).json({ error: err.message });
  }
});

export default router;
