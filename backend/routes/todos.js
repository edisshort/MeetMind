// MeetMind AI — routes/todos.js
import express from 'express';
import { authenticate } from '../middleware/auth.js';
import { requireRole } from '../middleware/roleCheck.js';
import Todo from '../models/Todo.js';
import Meeting from '../models/Meeting.js';

const router = express.Router();

// GET /api/todos/:meetingId
router.get('/:meetingId', authenticate, async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ meetId: req.params.meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    let query = { meetingId: meeting._id };
    if (req.user.role !== 'organiser') {
      query.assigneeId = req.user.userId;
    }

    const todos = await Todo.find(query).sort({ createdAt: -1 }).lean();
    res.json(todos);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/todos/:meetingId
router.post('/:meetingId', authenticate, requireRole('organiser'), async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ meetId: req.params.meetingId });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found' });

    const { task, assigneeId, assigneeName, deadline, deadlineText } = req.body;
    const todo = await Todo.create({
      meetingId: meeting._id,
      task, assigneeId, assigneeName,
      deadline: deadline ? new Date(deadline) : null,
      deadlineText,
      status: 'open',
      createdByAI: false,
      editedBy: req.user.userId
    });
    res.status(201).json(todo);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PATCH /api/todos/:todoId
router.patch('/:todoId', authenticate, async (req, res) => {
  try {
    const todo = await Todo.findById(req.params.todoId);
    if (!todo) return res.status(404).json({ error: 'Todo not found' });

    if (req.user.role === 'organiser') {
      Object.assign(todo, req.body);
    } else {
      // Participants can only update status of their own todos
      if (todo.assigneeId?.toString() !== req.user.userId.toString()) {
        return res.status(403).json({ error: 'Cannot modify another user\'s todo' });
      }
      if (req.body.status) todo.status = req.body.status;
    }
    todo.editedBy = req.user.userId;
    await todo.save();
    res.json(todo);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/todos/:todoId
router.delete('/:todoId', authenticate, requireRole('organiser'), async (req, res) => {
  try {
    await Todo.findByIdAndDelete(req.params.todoId);
    res.json({ success: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
