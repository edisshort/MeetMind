# MeetMind AI — ai-sidecar/voice_service.py
import asyncio
import numpy as np
import librosa
import soundfile as sf
from resemblyzer import VoiceEncoder, preprocess_wav
from pathlib import Path
from pymongo import MongoClient
import os

SIMILARITY_THRESHOLD = 0.82
MONGO_URI = os.environ.get("MONGODB_URI", "mongodb://localhost:27017/meetmind")
WINDOW_DURATION = 3.0  # seconds per embedding window
HOP_DURATION = 1.5     # overlap

# Load Resemblyzer encoder once at startup
print("[Voice] Loading Resemblyzer encoder...")
_encoder = VoiceEncoder()
print("[Voice] Resemblyzer encoder loaded")

# MongoDB connection for fetching stored embeddings
_mongo_client = MongoClient(MONGO_URI)
_db = _mongo_client["meetmind"]


# ── Get embedding for an audio file ───────────────────────────────────────────
async def get_embedding(audio_path: str) -> list:
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _embed_sync, audio_path)


def _embed_sync(audio_path: str) -> list:
    wav = _load_wav(audio_path)
    if wav is None or len(wav) < 1600:
        return [0.0] * 256
    embedding = _encoder.embed_utterance(wav)
    return embedding.tolist()


# ── Identify speaker by embedding ─────────────────────────────────────────────
async def identify_speaker(embedding: list, meeting_id: str) -> dict:
    loop = asyncio.get_event_loop()
    return await loop.run_in_executor(None, _identify_sync, embedding, meeting_id)


def _identify_sync(embedding: list, meeting_id: str) -> dict:
    query_emb = np.array(embedding, dtype=np.float32)

    # Fetch all stored embeddings for this meeting from MongoDB
    speakers = list(_db["speakers"].find({"meetingId": meeting_id}, {"name": 1, "embedding": 1}))

    if not speakers:
        return {"speakerId": None, "speakerName": "Unknown Speaker", "similarity": 0.0}

    best_sim = -1.0
    best_speaker = None

    for sp in speakers:
        stored_emb = np.array(sp["embedding"], dtype=np.float32)
        # Cosine similarity
        sim = float(np.dot(query_emb, stored_emb) /
                    (np.linalg.norm(query_emb) * np.linalg.norm(stored_emb) + 1e-8))
        if sim > best_sim:
            best_sim = sim
            best_speaker = sp

    if best_sim >= SIMILARITY_THRESHOLD and best_speaker:
        return {
            "speakerId": str(best_speaker["_id"]),
            "speakerName": best_speaker["name"],
            "similarity": round(best_sim, 4)
        }
    else:
        return {
            "speakerId": None,
            "speakerName": "Unknown Speaker",
            "similarity": round(best_sim, 4)
        }


# ── Full diarisation pipeline ─────────────────────────────────────────────────
async def diarise_audio(audio_path: str, meeting_id: str) -> list:
    """
    Run Whisper transcription + speaker identification per segment.
    Returns: [{speakerName, text, start, end, similarity}]
    """
    from whisper_service import _transcribe_sync, _load_audio

    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(None, _diarise_sync, audio_path, meeting_id, _transcribe_sync, _load_audio)
    return result


def _diarise_sync(audio_path: str, meeting_id: str, transcribe_fn, load_audio_fn) -> list:
    # Step 1: Transcribe with Whisper to get word-level segments
    transcript = transcribe_fn(audio_path)
    whisper_segments = transcript.get("segments", [])

    if not whisper_segments:
        return []

    # Step 2: Load full audio for speaker embedding
    audio_16k = load_audio_fn(audio_path, sr=16000)
    total_duration = len(audio_16k) / 16000.0

    output_segments = []

    for seg in whisper_segments:
        start = seg["start"]
        end = seg["end"]
        text = seg["text"].strip()

        if not text:
            continue

        # Slice audio for this segment (±0.5s buffer)
        seg_start_sample = max(0, int((start - 0.5) * 16000))
        seg_end_sample = min(len(audio_16k), int((end + 0.5) * 16000))
        seg_audio = audio_16k[seg_start_sample:seg_end_sample]

        # Step 3: Identify speaker for this segment
        speaker_info = {"speakerName": "Unknown Speaker", "similarity": 0.0}
        if len(seg_audio) >= 1600:
            try:
                embedding = _encoder.embed_utterance(seg_audio)
                speaker_info = _identify_sync(embedding.tolist(), meeting_id)
            except Exception as e:
                print(f"[Voice] Speaker ID error for segment {start}-{end}: {e}")

        output_segments.append({
            "speakerName": speaker_info.get("speakerName", "Unknown Speaker"),
            "text": text,
            "start": round(start, 3),
            "end": round(end, 3),
            "similarity": speaker_info.get("similarity", 0.0)
        })

    # Step 4: Merge consecutive same-speaker segments
    merged = _merge_segments(output_segments)
    return merged


def _merge_segments(segments: list) -> list:
    """Merge consecutive segments with the same speaker."""
    if not segments:
        return []

    merged = [segments[0].copy()]
    for seg in segments[1:]:
        last = merged[-1]
        if seg["speakerName"] == last["speakerName"] and (seg["start"] - last["end"]) < 2.0:
            last["text"] += " " + seg["text"]
            last["end"] = seg["end"]
        else:
            merged.append(seg.copy())

    return merged


def _load_wav(audio_path: str) -> np.ndarray:
    """Load audio as float32 numpy array at 16kHz mono."""
    try:
        wav = preprocess_wav(Path(audio_path))
        return wav
    except Exception:
        try:
            data, sr = librosa.load(audio_path, sr=16000, mono=True)
            return data.astype(np.float32)
        except Exception as e:
            print(f"[Voice] Audio load error: {e}")
            return None
