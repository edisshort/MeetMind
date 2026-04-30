# MeetMind AI — ai-sidecar/main.py
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
import tempfile
import os
import shutil
from whisper_service import transcribe_audio
from voice_service import get_embedding, identify_speaker, diarise_audio

app = FastAPI(title="MeetMind AI Sidecar", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

AUDIO_TMP = os.environ.get("AUDIO_TMP_DIR", "/audio-tmp")
os.makedirs(AUDIO_TMP, exist_ok=True)


def save_upload(upload: UploadFile) -> str:
    """Save uploaded file to temp dir and return path."""
    suffix = os.path.splitext(upload.filename or ".webm")[1] or ".webm"
    tmp = tempfile.NamedTemporaryFile(delete=False, suffix=suffix, dir=AUDIO_TMP)
    with tmp:
        shutil.copyfileobj(upload.file, tmp)
    return tmp.name


# ── Health ─────────────────────────────────────────────────────────────────────
@app.get("/health")
def health():
    return {"status": "ok"}


# ── POST /transcribe ───────────────────────────────────────────────────────────
@app.post("/transcribe")
async def transcribe(file: UploadFile = File(...)):
    """Transcribe audio using Whisper. Returns segments with timestamps."""
    path = save_upload(file)
    try:
        result = await transcribe_audio(path)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if os.path.exists(path):
            os.unlink(path)


# ── POST /embed ────────────────────────────────────────────────────────────────
@app.post("/embed")
async def embed(file: UploadFile = File(...)):
    """Get 256-dim Resemblyzer voice embedding for speaker enrollment."""
    path = save_upload(file)
    try:
        embedding = await get_embedding(path)
        return {"embedding": embedding}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if os.path.exists(path):
            os.unlink(path)


# ── POST /identify ─────────────────────────────────────────────────────────────
@app.post("/identify")
async def identify(payload: dict):
    """Identify speaker by comparing embedding against stored speakers for a meeting."""
    embedding = payload.get("embedding")
    meeting_id = payload.get("meeting_id")
    if not embedding or not meeting_id:
        raise HTTPException(status_code=400, detail="embedding and meeting_id required")
    try:
        result = await identify_speaker(embedding, meeting_id)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ── POST /diarise ──────────────────────────────────────────────────────────────
@app.post("/diarise")
async def diarise(
    file: UploadFile = File(...),
    meeting_id: str = Form(...)
):
    """Full diarisation: Whisper transcription + Resemblyzer speaker ID per segment."""
    path = save_upload(file)
    try:
        segments = await diarise_audio(path, meeting_id)
        return segments
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
    finally:
        if os.path.exists(path):
            os.unlink(path)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
