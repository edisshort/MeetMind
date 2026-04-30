# MeetMind AI — ai-sidecar/whisper_service.py
import asyncio
import whisper
import numpy as np
import soundfile as sf
import librosa
import os

# Load Whisper model once at startup (medium balances speed and accuracy)
print("[Whisper] Loading model...")
_model = whisper.load_model("medium")
print("[Whisper] Model loaded successfully")


async def transcribe_audio(audio_path: str) -> dict:
    """
    Transcribe audio file using Whisper with word-level timestamps.
    Returns: { segments: [{text, start, end, words: [{word, start, end}]}] }
    """
    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(None, _transcribe_sync, audio_path)
    return result


def _transcribe_sync(audio_path: str) -> dict:
    """Synchronous Whisper transcription (CPU/GPU)."""
    audio = _load_audio(audio_path)

    result = _model.transcribe(
        audio,
        word_timestamps=True,
        language=None,  # auto-detect
        task="transcribe",
        verbose=False,
        fp16=False  # CPU safe
    )

    segments = []
    for seg in result.get("segments", []):
        words = []
        for w in seg.get("words", []):
            words.append({
                "word": w.get("word", "").strip(),
                "start": round(w.get("start", 0), 3),
                "end": round(w.get("end", 0), 3)
            })
        segments.append({
            "text": seg.get("text", "").strip(),
            "start": round(seg.get("start", 0), 3),
            "end": round(seg.get("end", 0), 3),
            "words": words
        })

    return {"segments": segments, "language": result.get("language", "en")}


def _load_audio(audio_path: str, sr: int = 16000) -> np.ndarray:
    """Load and resample audio to 16kHz mono float32."""
    try:
        audio, orig_sr = librosa.load(audio_path, sr=sr, mono=True)
        return audio.astype(np.float32)
    except Exception:
        # Fallback: try soundfile
        data, orig_sr = sf.read(audio_path)
        if data.ndim > 1:
            data = data.mean(axis=1)
        if orig_sr != sr:
            data = librosa.resample(data.astype(np.float32), orig_sr=orig_sr, target_sr=sr)
        return data.astype(np.float32)
