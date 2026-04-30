// MeetMind AI — services/voiceService.js
import fetch from 'node-fetch';
import FormData from 'form-data';
import fs from 'fs';
import path from 'path';
import dotenv from 'dotenv';
dotenv.config();

const SIDECAR_URL = process.env.PYTHON_SIDECAR_URL || 'http://localhost:8001';

// ── Get voice embedding from audio file ───────────────────────────────────────
export async function getEmbedding(audioFilePath) {
  const form = new FormData();
  form.append('file', fs.createReadStream(audioFilePath), {
    filename: path.basename(audioFilePath),
    contentType: 'audio/webm'
  });

  const response = await fetch(`${SIDECAR_URL}/embed`, {
    method: 'POST',
    body: form,
    headers: form.getHeaders(),
    timeout: 30000
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Voice embed sidecar error: ${err}`);
  }

  return response.json(); // { embedding: float[256] }
}

// ── Identify speaker by embedding ─────────────────────────────────────────────
export async function identifySpeaker(embedding, meetingId) {
  const response = await fetch(`${SIDECAR_URL}/identify`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ embedding, meeting_id: meetingId }),
    timeout: 10000
  });

  if (!response.ok) {
    const err = await response.text();
    throw new Error(`Speaker identify sidecar error: ${err}`);
  }

  return response.json(); // { speakerId, speakerName, similarity }
}
