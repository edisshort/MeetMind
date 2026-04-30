// MeetMind AI — queue/audioQueue.js  (Redis-free, in-memory async queue)
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { diarise } from '../services/whisperService.js';
import { batchSentiment, generateSummary, detectContradictions, generateRecurringDiff } from '../services/groqService.js';
import { parseDeadline } from '../services/deadlineParser.js';
import { broadcastToMeeting } from '../server.js';
import Segment from '../models/Segment.js';
import Summary from '../models/Summary.js';
import Todo from '../models/Todo.js';
import Meeting from '../models/Meeting.js';

dotenv.config();

// ── Simple in-memory queue (no Redis needed) ──────────────────────────────────
const jobQueue = [];
let processing = false;

async function enqueue(name, data, delayMs = 0) {
  return new Promise(resolve => {
    setTimeout(() => {
      jobQueue.push({ name, data, resolve });
      if (!processing) drainQueue();
    }, delayMs);
  });
}

async function drainQueue() {
  if (processing || jobQueue.length === 0) return;
  processing = true;
  while (jobQueue.length > 0) {
    const job = jobQueue.shift();
    try {
      const result = await processJob(job);
      job.resolve?.(result);
    } catch (err) {
      console.error(`[Queue] Job "${job.name}" failed:`, err.message);
      job.resolve?.(null);
    }
  }
  processing = false;
}

// ── Public API (matches original BullMQ interface used in routes) ─────────────
export const audioQueue = {
  add: (name, data, opts = {}) => enqueue(name, data, opts.delay || 0)
};

export function setupAudioQueue() {
  console.log('[Queue] In-memory audio queue ready (no Redis required)');
}

// ── Job Processor ─────────────────────────────────────────────────────────────
async function processJob({ name, data }) {
  if (name === 'process-chunk') return processChunk(data);
  if (name === 'finalise')      return finaliseMeeting(data);
}

// ── Step 1–5: Process a single audio chunk ────────────────────────────────────
async function processChunk({ chunkPath, meetingId, meetId, chunkIndex }) {
  console.log(`[Queue] Diarising chunk ${chunkIndex} for meeting ${meetId}`);

  // Step 2: Diarise via Python sidecar
  let segments = [];
  try {
    segments = await diarise(chunkPath, meetingId);
  } catch (err) {
    console.error('[Queue] Diarise error:', err.message);
    return;
  }

  // Step 3: Save segments to MongoDB
  const savedSegments = [];
  for (const seg of segments) {
    const isUnknown = seg.speakerName === 'Unknown Speaker';
    try {
      const doc = await Segment.create({
        meetingId: new mongoose.Types.ObjectId(meetingId),
        speakerName: seg.speakerName,
        text: seg.text,
        startTime: seg.start || 0,
        endTime: seg.end || 0,
        chunkIndex,
        isUnknown,
        similarity: seg.similarity
      });
      savedSegments.push(doc);
    } catch (err) {
      console.error('[Queue] Segment save error:', err.message);
    }
  }

  // Step 4: Batch sentiment analysis
  const texts = savedSegments.map(s => s.text);
  if (texts.length > 0) {
    try {
      const scores = await batchSentiment(texts);
      await Promise.all(savedSegments.map((seg, i) =>
        Segment.findByIdAndUpdate(seg._id, { sentiment: scores[i] ?? 0 })
      ));
    } catch (err) {
      console.error('[Queue] Sentiment error:', err.message);
    }
  }

  // Step 5: Broadcast to WebSocket clients
  for (const seg of savedSegments) {
    broadcastToMeeting(meetId, {
      type: 'CAPTION',
      segment: {
        speakerName: seg.speakerName,
        text: seg.text,
        startTime: seg.startTime,
        endTime: seg.endTime,
        sentiment: seg.sentiment,
        isUnknown: seg.isUnknown
      }
    });
    if (seg.isUnknown) {
      broadcastToMeeting(meetId, { type: 'UNKNOWN_SPEAKER', segment: seg });
    }
  }

  console.log(`[Queue] Chunk ${chunkIndex}: ${savedSegments.length} segments saved`);
}

// ── Step 6: Finalise meeting ──────────────────────────────────────────────────
async function finaliseMeeting({ meetingId, meetId }) {
  console.log(`[Queue] Finalising meeting ${meetId}...`);

  const meeting = await Meeting.findById(meetingId);
  if (!meeting) { console.error('[Queue] Meeting not found:', meetingId); return; }

  // 6a: Fetch all segments
  const segments = await Segment.find({ meetingId }).sort({ startTime: 1 }).lean();
  if (!segments.length) {
    console.log('[Queue] No segments — marking published');
    await Meeting.findByIdAndUpdate(meetingId, { status: 'published' });
    broadcastToMeeting(meetId, { type: 'STATUS_UPDATE', status: 'published' });
    return;
  }

  // 6b: Concatenate transcript
  const fullTranscript = segments.map(s => `${s.speakerName}: ${s.text}`).join('\n');

  // 6c: Generate Groq summary
  let summaryData = { summaryText: '', keyDecisions: [], topics: [], riskFlags: [], actionItems: [], sentimentBySegment: [] };
  try {
    console.log('[Queue] Generating AI summary...');
    summaryData = await generateSummary(fullTranscript, meeting.startedAt);
  } catch (err) {
    console.error('[Queue] Summary generation error:', err.message);
  }

  // 6d: Parse deadlines
  const processedActionItems = await Promise.all(
    (summaryData.actionItems || []).map(async (item) => {
      let deadlineInfo = null;
      if (item.deadlineText) {
        try { deadlineInfo = await parseDeadline(item.deadlineText, meeting.startedAt); } catch {}
      }
      return { ...item, deadline: deadlineInfo?.isoDate ? new Date(deadlineInfo.isoDate) : null };
    })
  );

  // 6e: Upsert Summary doc
  let summaryDoc;
  try {
    summaryDoc = await Summary.findOneAndUpdate(
      { meetingId },
      {
        summaryText: summaryData.summaryText,
        keyDecisions: summaryData.keyDecisions || [],
        topics: summaryData.topics || [],
        riskFlags: summaryData.riskFlags || [],
        sentimentTimeline: summaryData.sentimentBySegment || [],
        actionItems: processedActionItems
      },
      { upsert: true, new: true }
    );
  } catch (err) {
    console.error('[Queue] Summary upsert error:', err.message);
    return;
  }

  // Create AI Todo docs
  for (const item of processedActionItems) {
    try {
      await Todo.create({
        meetingId,
        task: item.task,
        assigneeName: item.assigneeName,
        deadline: item.deadline,
        deadlineText: item.deadlineText,
        sourceQuote: item.sourceQuote,
        confidence: item.confidence,
        status: 'open',
        createdByAI: true
      });
    } catch (err) { /* skip duplicate */ }
  }

  // 6f: Contradiction detection (meetings > 20 min)
  const durationSecs = segments.length > 0
    ? (segments[segments.length - 1].endTime - segments[0].startTime)
    : 0;
  if (durationSecs > 1200) {
    try {
      const result = await detectContradictions(fullTranscript);
      await Summary.findByIdAndUpdate(summaryDoc._id, { contradictions: result.contradictions || [] });
    } catch (err) {
      console.error('[Queue] Contradiction error:', err.message);
    }
  }

  // 6g: Recurring diff
  if (meeting.recurringGroupId) {
    try {
      const prevMeeting = await Meeting.findById(meeting.recurringGroupId);
      const prevSummary = await Summary.findOne({ meetingId: prevMeeting?._id }).lean();
      if (prevSummary?.summaryText) {
        const diff = await generateRecurringDiff(prevSummary.summaryText, fullTranscript);
        await Summary.findByIdAndUpdate(summaryDoc._id, { recurringDiff: diff });
      }
    } catch (err) {
      console.error('[Queue] Recurring diff error:', err.message);
    }
  }

  // 6h: Auto-link recurring
  await detectAndLinkRecurring(meeting);

  // 6i: Mark pending_review + broadcast
  await Meeting.findByIdAndUpdate(meetingId, { status: 'pending_review' });
  broadcastToMeeting(meetId, { type: 'STATUS_UPDATE', status: 'pending_review' });
  console.log(`[Queue] Meeting ${meetId} finalised ✓`);
}

// ── Auto-link recurring meetings ──────────────────────────────────────────────
async function detectAndLinkRecurring(meeting) {
  try {
    const fourteenDaysAgo = new Date(meeting.startedAt);
    fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);
    const participantNames = meeting.participants.map(p => p.name).sort().join(',');
    const recentMeetings = await Meeting.find({
      _id: { $ne: meeting._id },
      startedAt: { $gte: fourteenDaysAgo, $lt: meeting.startedAt },
      title: meeting.title
    }).lean();
    for (const prev of recentMeetings) {
      const prevNames = prev.participants.map(p => p.name).sort().join(',');
      if (prevNames === participantNames) {
        await Meeting.findByIdAndUpdate(meeting._id, { recurringGroupId: prev._id });
        break;
      }
    }
  } catch (err) {
    console.error('[Queue] Recurring link error:', err.message);
  }
}
