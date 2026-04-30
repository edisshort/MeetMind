// MeetMind AI — services/whisperService.js
import fetch from 'node-fetch';
import FormData from 'form-data';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

const SIDECAR_URL = process.env.PYTHON_SIDECAR_URL || 'http://localhost:8001';

// ── Transcribe audio file ─────────────────────────────────────────────────────
export async function transcribe(audioFilePath) {
  const form = new FormData();
  form.append('file', fs.createReadStream(audioFilePath), {
    filename: path.basename(audioFilePath),
    contentType: 'audio/webm'
  });

  const response = await fetch(`${SIDECAR_URL}/transcribe`, {
    method: 'POST',
    body: form,
    headers: form.getHeaders(),
    timeout: 120000 // 2 min timeout
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Whisper sidecar error: ${err}`);
  }

  return response.json(); // { segments: [{text, start, end, words[]}] }
}

// ── Diarise: transcribe + speaker identification ──────────────────────────────
export async function diarise(audioFilePath, meetingId) {
  const form = new FormData();
  form.append('file', fs.createReadStream(audioFilePath), {
    filename: path.basename(audioFilePath),
    contentType: 'audio/webm'
  });
  form.append('meeting_id', meetingId);

  const response = await fetch(`${SIDECAR_URL}/diarise`, {
    method: 'POST',
    body: form,
    headers: form.getHeaders(),
    timeout: 180000 // 3 min timeout
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Diarise sidecar error: ${err}`);
  }

  return response.json(); // [{speakerName, text, start, end}]
}
