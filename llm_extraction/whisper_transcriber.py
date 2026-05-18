"""
MeetMind AI - Whisper Transcription Module (Local)
Stage 3 of the MeetMind AI pipeline.

Uses faster-whisper running LOCALLY on your machine.
No internet needed for transcription. No API limits.
Model downloads once (~150MB for 'small') on first run.

Usage:
    python whisper_transcriber.py --audio meeting.mp3
    python whisper_transcriber.py --audio meeting.mp3 --output transcript.txt
    python whisper_transcriber.py --audio meeting.mp3 --run-pipeline
"""

import os
import sys
import re
import argparse
import subprocess
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()

# ---------------------------------------------------------------------------
# CONFIG
# ---------------------------------------------------------------------------

# Model sizes: tiny(~75MB) | small(~150MB) | medium(~500MB) | large(~1.5GB)
# 'small' is the sweet spot — fast + accurate enough for meeting audio
WHISPER_MODEL_SIZE = "small"

# ---------------------------------------------------------------------------
# TRANSCRIBE
# ---------------------------------------------------------------------------

def transcribe_audio(audio_path: str) -> list:
    """
    Transcribe audio using faster-whisper (runs fully locally).
    Returns a list of segments: [{start, end, text}, ...]
    Model downloads automatically on first run.
    """
    from faster_whisper import WhisperModel

    path = Path(audio_path)
    if not path.exists():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    size_mb = path.stat().st_size / (1024 * 1024)
    print(f"  -> Audio file  : {path.name}")
    print(f"  -> File size   : {size_mb:.2f} MB")
    print(f"  -> Model       : whisper-{WHISPER_MODEL_SIZE} (local)")
    print(f"  -> Loading model... (downloads ~150MB on first run, then cached)")

    # device="cpu" works on all machines, compute_type="int8" = fast + low RAM
    model = WhisperModel(WHISPER_MODEL_SIZE, device="cpu", compute_type="int8")

    print(f"  -> Transcribing...")
    segments, info = model.transcribe(audio_path, beam_size=5)

    print(f"  -> Detected language: {info.language} (confidence: {info.language_probability:.0%})")

    segment_list = []
    for seg in segments:
        segment_list.append({
            "start": seg.start,
            "end": seg.end,
            "text": seg.text.strip()
        })

    return segment_list


def format_as_speaker_transcript(segments: list) -> str:
    """
    Format segments into [Speaker] text lines.
    Since Whisper alone does not identify speakers (that needs Resemblyzer),
    we alternate speaker labels by time. In the full pipeline, Resemblyzer
    replaces these with real enrolled speaker names.
    """
    if not segments:
        return "[Speaker_1] (no speech detected)"

    lines = []
    current_speaker = 1
    last_end = 0.0

    for seg in segments:
        text = seg["text"].strip()
        if not text:
            continue

        # If there is a pause of more than 2 seconds, switch speaker
        if seg["start"] - last_end > 2.0:
            current_speaker = 2 if current_speaker == 1 else 1

        lines.append(f"[Speaker_{current_speaker}] {text}")
        last_end = seg["end"]

    return "\n".join(lines)


def print_transcript(transcript: str, audio_name: str):
    """Pretty print the transcript to terminal."""
    print(f"\n{'='*60}")
    print(f"  WHISPER TRANSCRIPT -- {audio_name}")
    print(f"{'='*60}\n")
    for line in transcript.splitlines():
        print(f"  {line}")
    print()


# ---------------------------------------------------------------------------
# ENTRY POINT
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="MeetMind AI - Whisper Transcription (Local)")
    parser.add_argument("--audio", "-a", required=True,
                        help="Path to audio file (.mp3, .wav, .webm, .m4a, .ogg)")
    parser.add_argument("--output", "-o", default="transcript.txt",
                        help="Path to save transcript (default: transcript.txt)")
    parser.add_argument("--run-pipeline", action="store_true",
                        help="After transcribing, automatically run LLM extraction")
    parser.add_argument("--model", "-m", default=None,
                        help="Whisper model size: tiny/small/medium/large (default: small)")
    args = parser.parse_args()

    global WHISPER_MODEL_SIZE
    if args.model:
        WHISPER_MODEL_SIZE = args.model

    print(f"\n[Stage 3] Whisper Transcription (Local)")
    print(f"{'─'*45}")

    segments = transcribe_audio(args.audio)
    transcript = format_as_speaker_transcript(segments)

    with open(args.output, "w", encoding="utf-8") as f:
        f.write(transcript)

    print(f"  Transcription complete! ({len(segments)} segments)")
    print(f"  Saved to: {args.output}")

    print_transcript(transcript, Path(args.audio).name)

    if args.run_pipeline:
        print("[Stage 5] Running LLM extraction on transcript...\n")
        result = subprocess.run(
            [sys.executable, "meetmind_extractor.py",
             "--transcript", args.output,
             "--output", "meetmind_output.json"],
            cwd=Path(__file__).parent,
        )
        if result.returncode != 0:
            print("ERROR: LLM extraction failed.")
        else:
            print("\nFull pipeline complete! Check meetmind_output.json")


if __name__ == "__main__":
    main()
