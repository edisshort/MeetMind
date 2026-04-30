// MeetMind AI — services/groqService.js
import Groq from 'groq-sdk';
import dotenv from 'dotenv';
dotenv.config();

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const MODEL = 'mixtral-8x7b-32768'; // Groq's fastest model with large context

// ── Generate Meeting Summary ──────────────────────────────────────────────────
export async function generateSummary(transcript, meetingDate) {
  const dateStr = meetingDate ? new Date(meetingDate).toISOString().split('T')[0] : new Date().toISOString().split('T')[0];

  const response = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: 'system',
        content: 'You are an expert meeting analyst. You receive a speaker-labelled meeting transcript. You output ONLY valid JSON, no markdown, no preamble.'
      },
      {
        role: 'user',
        content: `Analyse this meeting transcript and return JSON with this exact shape:
{
  "summaryText": "string (150-200 words, structured by topic)",
  "keyDecisions": ["string"],
  "topics": ["string"],
  "riskFlags": ["string (unresolved conflicts, unowned tasks, contradictions)"],
  "actionItems": [
    {
      "task": "string",
      "assigneeName": "string | null",
      "deadlineText": "string | null",
      "deadline": "ISO date string | null",
      "confidence": "high | medium | low",
      "sourceQuote": "string"
    }
  ],
  "sentimentBySegment": [
    { "speakerName": "string", "startTime": 0, "score": 0 }
  ]
}

Rules for actionItems:
- Extract every commitment, task, or deliverable mentioned.
- deadlineText: copy the exact phrase used (e.g. "by Friday", "end of month").
- deadline: convert to ISO date relative to meeting date ${dateStr}.
- If no deadline mentioned, set deadline: null and deadlineText: null.
- If no assignee mentioned, set assigneeName: null.
- confidence: high if explicit, medium if implied, low if uncertain.

Transcript:
${transcript}`
      }
    ],
    temperature: 0.2,
    max_tokens: 4096,
    response_format: { type: 'json_object' }
  });

  const text = response.choices[0]?.message?.content || '{}';
  try {
    return JSON.parse(text);
  } catch {
    console.error('[Groq] Failed to parse summary JSON:', text.slice(0, 200));
    return { summaryText: text, keyDecisions: [], topics: [], riskFlags: [], actionItems: [], sentimentBySegment: [] };
  }
}

// ── Detect Contradictions ─────────────────────────────────────────────────────
export async function detectContradictions(transcript) {
  const response = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: 'user',
        content: `Review this transcript for contradictions — cases where a decision made earlier in the meeting was reversed or contradicted later.
Return JSON: { "contradictions": [ { "topic": "string", "earlierStatement": "string", "laterStatement": "string", "earlyTimestamp": 0, "lateTimestamp": 0 } ] }
If none found, return { "contradictions": [] }.

Transcript:
${transcript}`
      }
    ],
    temperature: 0.1,
    max_tokens: 1024,
    response_format: { type: 'json_object' }
  });

  try {
    return JSON.parse(response.choices[0]?.message?.content || '{"contradictions":[]}');
  } catch {
    return { contradictions: [] };
  }
}

// ── Recurring Meeting Diff ────────────────────────────────────────────────────
export async function generateRecurringDiff(prevSummary, currTranscript) {
  const response = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: 'user',
        content: `You have the summary of last week's meeting and this week's transcript.
List: (1) open action items from last week that were mentioned this week,
(2) open items NOT mentioned (potentially forgotten),
(3) new decisions that contradict last week's decisions.
Return JSON: { "revisited": ["string"], "forgotten": ["string"], "contradicted": ["string"] }

Last week's summary:
${prevSummary}

This week's transcript:
${currTranscript}`
      }
    ],
    temperature: 0.2,
    max_tokens: 1024,
    response_format: { type: 'json_object' }
  });

  try {
    return JSON.parse(response.choices[0]?.message?.content || '{"revisited":[],"forgotten":[],"contradicted":[]}');
  } catch {
    return { revisited: [], forgotten: [], contradicted: [] };
  }
}

// ── Sentiment for individual segment ─────────────────────────────────────────
export async function batchSentiment(texts) {
  if (!texts.length) return [];
  const response = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: 'user',
        content: `Rate the sentiment of each of the following texts on a scale from -1 (very negative) to 1 (very positive).
Return a JSON array of numbers in the same order: [score1, score2, ...]

Texts:
${texts.map((t, i) => `${i + 1}. ${t}`).join('\n')}`
      }
    ],
    temperature: 0.1,
    max_tokens: 512
  });

  try {
    const content = response.choices[0]?.message?.content || '[]';
    const match = content.match(/\[[\d\s,.\-]+\]/);
    return match ? JSON.parse(match[0]) : texts.map(() => 0);
  } catch {
    return texts.map(() => 0);
  }
}

// ── Deadline fallback via Groq ────────────────────────────────────────────────
export async function parseDeadlineWithGroq(deadlineText, meetingDate) {
  const response = await groq.chat.completions.create({
    model: MODEL,
    messages: [
      {
        role: 'user',
        content: `Convert this deadline phrase to an ISO date. Meeting date is ${meetingDate}.
Phrase: "${deadlineText}"
Return JSON: { "isoDate": "YYYY-MM-DD" or null }`
      }
    ],
    temperature: 0,
    max_tokens: 64,
    response_format: { type: 'json_object' }
  });

  try {
    const result = JSON.parse(response.choices[0]?.message?.content || '{}');
    return result.isoDate || null;
  } catch {
    return null;
  }
}
