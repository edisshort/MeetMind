"""
MeetMind AI - Speaker Enrollment Module (Stage 1)
==================================================
Records voice fingerprints from short audio samples.
Run this ONCE before a meeting to register each speaker.

Usage:
    # Enroll one speaker
    python enroll_speakers.py --name "Harsh" --audio harsh_voice.mp3

    # Enroll multiple speakers at once
    python enroll_speakers.py --name "Harsh"   --audio harsh.mp3
    python enroll_speakers.py --name "Sanjana" --audio sanjana.mp3
    python enroll_speakers.py --name "Monarch" --audio monarch.mp3

    # View all enrolled speakers
    python enroll_speakers.py --list

    # Remove a speaker
    python enroll_speakers.py --remove "Harsh"
"""

import os
import sys
import json
import argparse
import numpy as np
from pathlib import Path

PROFILES_FILE = "voice_profiles.json"


def load_profiles() -> dict:
    if Path(PROFILES_FILE).exists():
        with open(PROFILES_FILE, "r") as f:
            data = json.load(f)
        # Convert lists back to numpy arrays
        return {name: np.array(emb) for name, emb in data.items()}
    return {}


def save_profiles(profiles: dict):
    serializable = {name: emb.tolist() for name, emb in profiles.items()}
    with open(PROFILES_FILE, "w") as f:
        json.dump(serializable, f, indent=2)


def enroll_speaker(name: str, audio_path: str) -> np.ndarray:
    """Generate a 256-dim voice embedding for the given audio sample."""
    from resemblyzer import VoiceEncoder, preprocess_wav

    path = Path(audio_path)
    if not path.exists():
        raise FileNotFoundError(f"Audio file not found: {audio_path}")

    print(f"  -> Loading audio: {path.name}")
    wav = preprocess_wav(path)

    print(f"  -> Generating voice embedding for '{name}'...")
    encoder = VoiceEncoder(device="cpu")
    embedding = encoder.embed_utterance(wav)

    print(f"  -> Embedding shape: {embedding.shape}  (256-dim voice fingerprint)")
    return embedding


def main():
    parser = argparse.ArgumentParser(description="MeetMind AI - Speaker Enrollment")
    parser.add_argument("--name",   "-n", help="Speaker name to enroll")
    parser.add_argument("--audio",  "-a", help="Path to voice sample (.mp3, .wav, .m4a)")
    parser.add_argument("--list",   "-l", action="store_true", help="List enrolled speakers")
    parser.add_argument("--remove", "-r", help="Remove a speaker by name")
    parser.add_argument("--clear",        action="store_true", help="Remove ALL enrolled speakers")
    args = parser.parse_args()

    profiles = load_profiles()

    # ── List ──────────────────────────────────────────────────────────────────
    if args.list:
        if not profiles:
            print("\nNo speakers enrolled yet.")
            print("Run:  python enroll_speakers.py --name 'YourName' --audio sample.mp3\n")
        else:
            print(f"\nEnrolled speakers ({len(profiles)}):")
            for name in profiles:
                print(f"  - {name}")
            print()
        return

    # ── Remove all ─────────────────────────────────────────────────────────
    if args.clear:
        save_profiles({})
        print("\nAll speaker profiles cleared.\n")
        return

    # ── Remove one ────────────────────────────────────────────────────────────
    if args.remove:
        if args.remove in profiles:
            del profiles[args.remove]
            save_profiles(profiles)
            print(f"\nRemoved '{args.remove}' from profiles.\n")
        else:
            print(f"\nSpeaker '{args.remove}' not found.\n")
        return

    # ── Enroll ────────────────────────────────────────────────────────────────
    if not args.name or not args.audio:
        parser.print_help()
        print("\nExample:  python enroll_speakers.py --name 'Harsh' --audio harsh.mp3\n")
        return

    print(f"\n[Enrollment] Enrolling speaker: {args.name}")
    print("-" * 45)

    embedding = enroll_speaker(args.name, args.audio)
    profiles[args.name] = embedding
    save_profiles(profiles)

    print(f"  Saved to {PROFILES_FILE}")
    print(f"\nCurrently enrolled ({len(profiles)}): {', '.join(profiles.keys())}\n")


if __name__ == "__main__":
    main()
