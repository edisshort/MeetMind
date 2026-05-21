"""
MeetMind AI - Full Pipeline Runner
====================================
Audio -> Whisper -> Speaker ID (if enrolled) -> Groq LLM -> HTML report

Usage:
    # With speaker identification (enroll first!)
    python enroll_speakers.py --name "Harsh"   --audio harsh.mp3
    python enroll_speakers.py --name "Sanjana" --audio sanjana.mp3
    python pipeline.py --audio meeting.mp3

    # Without speaker enrollment (generic labels)
    python pipeline.py --audio meeting.mp3
"""

import os
import sys
import json
import argparse
import webbrowser
from pathlib import Path
from dotenv import load_dotenv
from groq import Groq

load_dotenv()

sys.path.insert(0, str(Path(__file__).parent))
from whisper_transcriber import transcribe_audio, format_as_speaker_transcript, print_transcript
from speaker_identifier import load_profiles, identify_speakers, merge_whisper_with_speakers
from meetmind_extractor import extract_meeting_insights, print_results
from generate_report import build_html


def main():
    parser = argparse.ArgumentParser(description="MeetMind AI - Full Pipeline")
    parser.add_argument("--audio",           "-a", required=True)
    parser.add_argument("--output",          "-o", default="meetmind_output.json")
    parser.add_argument("--save-transcript", "-t", default="transcript.txt")
    parser.add_argument("--report",          "-r", default="meetmind_report.html")
    parser.add_argument("--no-report",       action="store_true")
    parser.add_argument("--no-speaker-id",   action="store_true",
                        help="Skip speaker ID even if profiles exist")
    parser.add_argument("--api-key",         "-k", default=None)
    args = parser.parse_args()

    api_key = args.api_key or os.environ.get("GROQ_API_KEY")
    if not api_key:
        print("\nERROR: No Groq API key. Set GROQ_API_KEY in your .env file.\n")
        sys.exit(1)

    client = Groq(api_key=api_key)

    print("\n" + "="*60)
    print("  MEETMIND AI - FULL PIPELINE")
    print("="*60)
    print(f"  Audio : {args.audio}\n")

    # ── Stage 3: Whisper transcription ───────────────────────────────────────
    print("[Stage 3] Whisper Transcription (Local)")
    print("-"*45)
    whisper_segments = transcribe_audio(args.audio)
    print(f"  {len(whisper_segments)} segments transcribed")

    # ── Stage 1: Speaker identification ──────────────────────────────────────
    profiles = {} if args.no_speaker_id else load_profiles()

    if profiles:
        print(f"\n[Stage 1] Speaker Identification (Resemblyzer)")
        print("-"*45)
        print(f"  Enrolled speakers: {', '.join(profiles.keys())}")
        speaker_segments = identify_speakers(args.audio, profiles)
        transcript = merge_whisper_with_speakers(whisper_segments, speaker_segments)
        print(f"  Speaker ID complete")
    else:
        if not args.no_speaker_id:
            print(f"\n  No voice profiles found — using generic speaker labels.")
            print(f"  To enable speaker ID:")
            print(f"    python enroll_speakers.py --name 'YourName' --audio sample.mp3")
        transcript = format_as_speaker_transcript(whisper_segments)

    with open(args.save_transcript, "w", encoding="utf-8") as f:
        f.write(transcript)
    print(f"\n  Transcript saved -> {args.save_transcript}")
    print_transcript(transcript, Path(args.audio).name)

    # ── Stage 5: LLM extraction ───────────────────────────────────────────────
    print("[Stage 5] LLM Info Extraction (Groq)")
    print("-"*45)
    data = extract_meeting_insights(transcript, client)

    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    print(f"  JSON saved -> {args.output}")
    print_results(data)

    # ── HTML Report ───────────────────────────────────────────────────────────
    if not args.no_report:
        print("[Report] Generating HTML report...")
        html = build_html(data)
        report_path = Path(args.report)
        with open(report_path, "w", encoding="utf-8") as f:
            f.write(html)
        print(f"  Report saved -> {report_path}")
        webbrowser.open(report_path.resolve().as_uri())
        print("  Opened in browser!")

    print("\nPipeline complete!\n")


if __name__ == "__main__":
    main()
