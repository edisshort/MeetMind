"""
MeetMind AI - Speaker Identification Module
============================================
Matches audio segments to enrolled speaker profiles using cosine similarity.
Replaces generic Speaker_1 / Speaker_2 labels with real names.

Used internally by pipeline.py — can also be run standalone.

Usage:
    python speaker_identifier.py --audio meeting.mp3 --output transcript.txt
"""

import os
import sys
import json
import argparse
import numpy as np
from pathlib import Path

PROFILES_FILE  = "voice_profiles.json"
SIMILARITY_THRESHOLD = 0.82   # below this → "Unknown Speaker"
WINDOW_SECONDS = 3.0          # size of each analysis window
HOP_SECONDS    = 1.5          # step between windows


def cosine_similarity(a: np.ndarray, b: np.ndarray) -> float:
    return float(np.dot(a, b) / (np.linalg.norm(a) * np.linalg.norm(b) + 1e-8))


def load_profiles() -> dict:
    if not Path(PROFILES_FILE).exists():
        return {}
    with open(PROFILES_FILE, "r") as f:
        data = json.load(f)
    return {name: np.array(emb) for name, emb in data.items()}


def identify_speakers(audio_path: str, profiles: dict) -> list:
    """
    Slide a window over the audio, embed each window,
    and match to the closest enrolled speaker.

    Returns list of segments: [{start, end, speaker, text}]
    Note: text is filled in later by merging with Whisper output.
    """
    from resemblyzer import VoiceEncoder, preprocess_wav

    if not profiles:
        print("  ! No enrolled speakers found. Run enroll_speakers.py first.")
        print("    Falling back to generic Speaker_1 / Speaker_2 labels.")
        return []

    print(f"  -> Loading audio for speaker ID: {Path(audio_path).name}")
    wav = preprocess_wav(audio_path)
    encoder = VoiceEncoder(device="cpu")

    sample_rate = 16000
    window_size = int(WINDOW_SECONDS * sample_rate)
    hop_size    = int(HOP_SECONDS * sample_rate)

    segments = []
    total_windows = max(1, (len(wav) - window_size) // hop_size + 1)
    print(f"  -> Analyzing {total_windows} windows ({WINDOW_SECONDS}s each, {HOP_SECONDS}s hop)...")

    for i in range(0, len(wav) - window_size + 1, hop_size):
        window = wav[i : i + window_size]
        start  = i / sample_rate
        end    = (i + window_size) / sample_rate

        embedding = encoder.embed_utterance(window)

        # Compare against all enrolled profiles
        best_name  = "Unknown"
        best_score = 0.0
        for name, profile_emb in profiles.items():
            score = cosine_similarity(embedding, profile_emb)
            if score > best_score:
                best_score = score
                best_name  = name

        # Only assign if above threshold
        if best_score < SIMILARITY_THRESHOLD:
            best_name = "Unknown"

        segments.append({
            "start":   round(start, 2),
            "end":     round(end, 2),
            "speaker": best_name,
            "score":   round(best_score, 3),
        })

    return segments


def merge_whisper_with_speakers(whisper_segments: list, speaker_segments: list) -> str:
    """
    Match each Whisper text segment to the dominant speaker
    identified in that time window, producing labelled transcript lines.
    """
    if not speaker_segments:
        # No speaker ID available — use generic labels from whisper
        lines = []
        current_speaker = 1
        last_end = 0.0
        for seg in whisper_segments:
            if seg["start"] - last_end > 2.0:
                current_speaker = 2 if current_speaker == 1 else 1
            lines.append(f"[Speaker_{current_speaker}] {seg['text'].strip()}")
            last_end = seg["end"]
        return "\n".join(lines)

    def get_speaker_at(start: float, end: float) -> str:
        """Return the most common speaker label in the given time range."""
        votes = {}
        for s in speaker_segments:
            # Check overlap
            if s["end"] >= start and s["start"] <= end and s["speaker"] != "Unknown":
                votes[s["speaker"]] = votes.get(s["speaker"], 0) + 1
        if not votes:
            return "Unknown"
        return max(votes, key=votes.get)

    lines = []
    for seg in whisper_segments:
        text    = seg["text"].strip()
        speaker = get_speaker_at(seg["start"], seg["end"])
        if text:
            lines.append(f"[{speaker}] {text}")

    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description="MeetMind AI - Speaker Identification")
    parser.add_argument("--audio",  "-a", required=True, help="Path to meeting audio file")
    parser.add_argument("--output", "-o", default="transcript.txt")
    args = parser.parse_args()

    profiles = load_profiles()
    if not profiles:
        print("\nNo enrolled speakers found.")
        print("Enroll first:  python enroll_speakers.py --name 'Name' --audio sample.mp3\n")

    print(f"\n[Speaker ID] Identifying speakers in {args.audio}")
    print("-" * 45)
    if profiles:
        print(f"  Enrolled speakers: {', '.join(profiles.keys())}")

    segments = identify_speakers(args.audio, profiles)

    if segments:
        print(f"\n  Speaker distribution:")
        from collections import Counter
        counts = Counter(s["speaker"] for s in segments)
        for name, count in counts.most_common():
            pct = count / len(segments) * 100
            print(f"    {name:<20} {pct:.0f}% of windows")

    print(f"\n  Done. Use pipeline.py to get the full labelled transcript.\n")


if __name__ == "__main__":
    main()
