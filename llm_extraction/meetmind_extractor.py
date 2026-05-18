"""
MeetMind AI — LLM Info Extraction Module
==========================================
Stage 3 of the MeetMind AI pipeline.

Takes a speaker-labelled meeting transcript and uses Groq's LLaMA 3 70B model to extract:
  - Meeting summary
  - Key decisions
  - Action items (with assignee, deadline text, ISO date)
  - Topics discussed
  - Sentiment per speaker
  - Contradiction detection

Usage:
    python meetmind_extractor.py
    python meetmind_extractor.py --transcript my_transcript.txt
    python meetmind_extractor.py --transcript my_transcript.txt --output results.json
"""

import os
import json
import argparse
import re
from datetime import datetime, timedelta
from dotenv import load_dotenv
from groq import Groq

# Load .env file automatically (safe for GitHub — .env is in .gitignore)
load_dotenv()

# ---------------------------------------------------------------------------
# CONFIG
# ---------------------------------------------------------------------------

GROQ_MODEL = "llama-3.3-70b-versatile"
MEETING_DATE = datetime.today().strftime("%Y-%m-%d")   # used as reference for deadline parsing

# ---------------------------------------------------------------------------
# SAMPLE TRANSCRIPT  (used when no --transcript file is provided)
# ---------------------------------------------------------------------------

SAMPLE_TRANSCRIPT = """
[Nishika] Okay everyone, let's get started. Today's sprint review — we need to wrap up the Whisper integration.
[Harsh] So the Whisper pipeline is about 80% done. The chunking logic works but we're getting some drift in long audio. I can fix that by next Monday.
[Sanjana] I've finished the Resemblyzer enrollment modal UI. It's ready for review. Nishika, can you review it by tomorrow?
[Nishika] Sure, I'll review Sanjana's PR by tomorrow end of day.
[Monarch] I haven't started the BullMQ queue setup yet. I was waiting on the Node backend schema. Is that ready?
[Harsh] Yes the schema is finalized. I'll send you the docs by today EOD, Monarch.
[Monarch] Great, in that case I can have BullMQ running by Wednesday.
[Nishika] Perfect. Also — we agreed last week to use MongoDB Atlas free tier for now. Let's stick with that.
[Harsh] Actually, I was thinking we should switch to PostgreSQL for relational queries.
[Nishika] Wait, we literally just agreed on MongoDB. Let's not change the DB mid-sprint. We'll revisit after the prototype.
[Harsh] Fair enough, MongoDB it is for now.
[Sanjana] Should we demo to Prof. Kalantri by end of this month?
[Nishika] Yes — let's set a demo deadline of April 30th. Everyone make sure your module is integrated by April 25th.
[Monarch] Got it. I'll also write unit tests for the queue by April 25th.
[Nishika] Alright, I think that's everything. Thanks everyone.
"""

# ---------------------------------------------------------------------------
# PROMPTS
# ---------------------------------------------------------------------------

EXTRACTION_PROMPT = """You are MeetMind AI's information extraction engine.

You will be given a speaker-labelled meeting transcript. Your job is to analyse it and return a single valid JSON object — no markdown, no explanation, just raw JSON.

Today's date is {meeting_date}.

Extract the following and return them in this exact JSON structure:

{{
  "summary": "<150–200 word paragraph summarising the meeting>",
  "topics_discussed": ["<topic 1>", "<topic 2>", ...],
  "key_decisions": [
    {{"decision": "<what was decided>", "decided_by": "<speaker name or 'Team'>"}}
  ],
  "action_items": [
    {{
      "task": "<what needs to be done>",
      "assignee": "<person responsible>",
      "deadline_text": "<raw deadline phrase from transcript, e.g. 'by next Monday'>",
      "deadline_iso": "<resolved ISO date YYYY-MM-DD, or null if unclear>",
      "priority": "<high | medium | low>"
    }}
  ],
  "sentiment_per_speaker": [
    {{"speaker": "<name>", "sentiment": "<positive | neutral | negative>", "score": <0.0–1.0>}}
  ],
  "contradictions": [
    {{
      "topic": "<topic where contradiction occurred>",
      "statement_1": "<first statement and who said it>",
      "statement_2": "<contradicting statement and who said it>",
      "resolved": <true | false>,
      "resolution": "<how it was resolved, or null>"
    }}
  ],
  "metadata": {{
    "total_speakers": <int>,
    "meeting_date": "{meeting_date}",
    "model_used": "{model}"
  }}
}}

Rules:
- deadline_iso must be a real calendar date. Resolve relative phrases ('next Monday', 'by EOD', 'end of month') using today's date ({meeting_date}).
- If a task is marked 'ASAP', set deadline_iso to 48 hours from today.
- Only include contradictions where two speakers (or the same speaker) clearly say opposing things in the same meeting.
- sentiment score: 1.0 = very positive, 0.5 = neutral, 0.0 = very negative.
- Respond with ONLY the JSON object — no markdown fences, no text before or after.

TRANSCRIPT:
{transcript}
"""

CONTRADICTION_REFINE_PROMPT = """You are a contradiction detection specialist for meeting transcripts.

Review this list of contradictions extracted from a meeting and verify each one is genuine (two opposing claims in the same meeting). Remove any that are not real contradictions. Return the refined list as a JSON array only.

Contradictions to verify:
{contradictions}

Return ONLY a JSON array — no markdown, no extra text.
"""

# ---------------------------------------------------------------------------
# CORE EXTRACTION
# ---------------------------------------------------------------------------

def extract_meeting_insights(transcript: str, groq_client: Groq) -> dict:
    """Send transcript to Groq LLaMA 3 and parse structured JSON output."""

    prompt = EXTRACTION_PROMPT.format(
        transcript=transcript.strip(),
        meeting_date=MEETING_DATE,
        model=GROQ_MODEL,
    )

    print(f"  → Sending transcript to Groq ({GROQ_MODEL})...")

    response = groq_client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.2,          # low temp for structured factual extraction
        max_tokens=4096,
    )

    raw = response.choices[0].message.content.strip()

    # Strip markdown fences if the model added them anyway
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)

    try:
        result = json.loads(raw)
    except json.JSONDecodeError as e:
        print(f"\n  ⚠ JSON parse error: {e}")
        print("  Raw model output:")
        print(raw[:500])
        raise

    return result


def refine_contradictions(contradictions: list, groq_client: Groq) -> list:
    """Optional second pass: verify contradictions are genuine."""
    if not contradictions:
        return []

    prompt = CONTRADICTION_REFINE_PROMPT.format(
        contradictions=json.dumps(contradictions, indent=2)
    )

    response = groq_client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[{"role": "user", "content": prompt}],
        temperature=0.1,
        max_tokens=1024,
    )

    raw = response.choices[0].message.content.strip()
    raw = re.sub(r"^```(?:json)?\s*", "", raw)
    raw = re.sub(r"\s*```$", "", raw)

    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return contradictions   # fall back to original if parse fails


# ---------------------------------------------------------------------------
# PRETTY PRINT
# ---------------------------------------------------------------------------

def print_results(data: dict):
    """Human-readable terminal output of extracted insights."""
    sep = "─" * 60

    print(f"\n{'═'*60}")
    print("  MEETMIND AI — EXTRACTION RESULTS")
    print(f"{'═'*60}\n")

    print("📋 SUMMARY")
    print(sep)
    print(data.get("summary", "N/A"))
    print()

    print("📌 KEY DECISIONS")
    print(sep)
    for d in data.get("key_decisions", []):
        print(f"  • {d['decision']}  (by {d['decided_by']})")
    print()

    print("✅ ACTION ITEMS")
    print(sep)
    for i, item in enumerate(data.get("action_items", []), 1):
        deadline = item.get("deadline_iso") or item.get("deadline_text") or "TBD"
        priority = item.get("priority", "medium").upper()
        print(f"  {i}. [{priority}] {item['task']}")
        print(f"      Assignee : {item.get('assignee', 'Unassigned')}")
        print(f"      Deadline : {deadline}")
    print()

    print("🗣 TOPICS DISCUSSED")
    print(sep)
    for t in data.get("topics_discussed", []):
        print(f"  • {t}")
    print()

    print("😊 SENTIMENT PER SPEAKER")
    print(sep)
    for s in data.get("sentiment_per_speaker", []):
        bar_len = int(s.get("score", 0.5) * 20)
        bar = "█" * bar_len + "░" * (20 - bar_len)
        print(f"  {s['speaker']:<15} [{bar}] {s['score']:.2f}  ({s['sentiment']})")
    print()

    contradictions = data.get("contradictions", [])
    if contradictions:
        print("⚡ CONTRADICTIONS DETECTED")
        print(sep)
        for c in contradictions:
            resolved_tag = "✓ Resolved" if c.get("resolved") else "✗ Unresolved"
            print(f"  Topic   : {c['topic']}")
            print(f"  Claim 1 : {c['statement_1']}")
            print(f"  Claim 2 : {c['statement_2']}")
            print(f"  Status  : {resolved_tag}")
            if c.get("resolution"):
                print(f"  How     : {c['resolution']}")
            print()
    else:
        print("⚡ CONTRADICTIONS: None detected")
        print()

    meta = data.get("metadata", {})
    print(f"ℹ  Meeting date: {meta.get('meeting_date')}  |  Speakers: {meta.get('total_speakers')}  |  Model: {meta.get('model_used')}")
    print()


# ---------------------------------------------------------------------------
# ENTRY POINT
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(description="MeetMind AI — LLM Info Extraction Module")
    parser.add_argument("--transcript", "-t", help="Path to a .txt transcript file", default=None)
    parser.add_argument("--output", "-o", help="Path to save JSON output", default="meetmind_output.json")
    parser.add_argument("--api-key", "-k", help="Groq API key (or set GROQ_API_KEY env var)", default=None)
    parser.add_argument("--refine", action="store_true", help="Run a second contradiction-refinement pass")
    args = parser.parse_args()

    # ── API key ──────────────────────────────────────────────────────────────
    api_key = args.api_key or os.environ.get("GROQ_API_KEY")
    if not api_key:
        print("\n❌  No Groq API key found.")
        print("    Set it via:  export GROQ_API_KEY=your_key_here")
        print("    Or pass it:  python meetmind_extractor.py --api-key YOUR_KEY\n")
        return

    # ── Transcript ───────────────────────────────────────────────────────────
    if args.transcript:
        with open(args.transcript, "r", encoding="utf-8") as f:
            transcript = f.read()
        print(f"\n📄 Loaded transcript from: {args.transcript}")
    else:
        transcript = SAMPLE_TRANSCRIPT
        print("\n📄 Using built-in sample transcript (no --transcript file provided)")

    print(f"   Characters: {len(transcript)} | Reference date: {MEETING_DATE}\n")

    # ── Run extraction ────────────────────────────────────────────────────────
    client = Groq(api_key=api_key)

    print("🔍 Stage 1: Extracting insights from transcript...")
    data = extract_meeting_insights(transcript, client)

    if args.refine and data.get("contradictions"):
        print("🔍 Stage 2: Refining contradiction detection...")
        data["contradictions"] = refine_contradictions(data["contradictions"], client)

    # ── Save JSON output ──────────────────────────────────────────────────────
    output_path = args.output
    with open(output_path, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
    print(f"\n💾 JSON results saved to: {output_path}")

    # ── Print to terminal ─────────────────────────────────────────────────────
    print_results(data)


if __name__ == "__main__":
    main()
