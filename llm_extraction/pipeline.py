"""
MeetMind AI - Full Pipeline Runner
Audio -> Whisper (local) -> transcript -> Groq LLM -> JSON -> HTML report

Usage:
    python pipeline.py --audio meeting.mp3
    python pipeline.py --audio meeting.mp3 --no-report
"""

import os
import sys
import argparse
import json
from pathlib import Path
from dotenv import load_dotenv
from groq import Groq

load_dotenv()

sys.path.insert(0, str(Path(__file__).parent))
from whisper_transcriber import transcribe_audio, format_as_speaker_transcript, print_transcript
from meetmind_extractor import extract_meeting_insights, print_results
from generate_report import build_html
import webbrowser


def main():
    parser = argparse.ArgumentParser(description="MeetMind AI - Full Pipeline")
    parser.add_argument("--audio", "-a", required=True,
                        help="Path to audio file (.mp3, .wav, .webm, .m4a)")
    parser.add_argument("--output", "-o", default="meetmind_output.json")
    parser.add_argument("--save-transcript", "-t", default="transcript.txt")
    parser.add_argument("--report", "-r", default="meetmind_report.html")
    parser.add_argument("--no-report", action="store_true",
                        help="Skip HTML report generation")
    parser.add_argument("--api-key", "-k", default=None)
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

    # Stage 3 — Whisper (local)
    print("[Stage 3] Whisper Transcription (Local)")
    print("-"*45)
    segments = transcribe_audio(args.audio)
    transcript = format_as_speaker_transcript(segments)

    with open(args.save_transcript, "w", encoding="utf-8") as f:
        f.write(transcript)
    print(f"  Transcript saved -> {args.save_transcript}")
    print_transcript(transcript, Path(args.audio).name)

    # Stage 5 — LLM extraction
    print("[Stage 5] LLM Info Extraction (Groq)")
    print("-"*45)
    data = extract_meeting_insights(transcript, client)

    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    print(f"  JSON saved -> {args.output}")
    print_results(data)

    # HTML Report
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
