# MeetMind AI — LLM Info Extraction Module

## What this does
Takes a speaker-labelled meeting transcript and sends it to **Groq's LLaMA 3 70B** model to extract:
- ✅ Meeting summary
- ✅ Key decisions
- ✅ Action items (assignee + deadline in ISO format)
- ✅ Topics discussed
- ✅ Sentiment per speaker
- ✅ Contradiction detection

---

## Setup (3 steps)

### 1. Install dependencies
```bash
pip install -r requirements.txt
```

### 2. Get a free Groq API key
- Go to: https://console.groq.com
- Sign up (free) → Create API key → Copy it

### 3. Set your API key
```bash
# Mac/Linux
export GROQ_API_KEY=your_key_here

# Windows (Command Prompt)
set GROQ_API_KEY=your_key_here

# Windows (PowerShell)
$env:GROQ_API_KEY="your_key_here"
```

---

## Run

### With the built-in sample transcript
```bash
python meetmind_extractor.py
```

### With your own transcript file
```bash
python meetmind_extractor.py --transcript my_meeting.txt
```

### Save output to a specific file
```bash
python meetmind_extractor.py --transcript my_meeting.txt --output results.json
```

### With contradiction refinement (second Groq pass)
```bash
python meetmind_extractor.py --refine
```

### Pass API key directly (without env var)
```bash
python meetmind_extractor.py --api-key YOUR_KEY_HERE
```

---

## Transcript Format
The script expects a plain text transcript with speaker labels like:
```
[Nishika] Let's finalize the Whisper integration by Monday.
[Harsh] I'll have the chunking logic fixed by then.
[Sanjana] Should I send the PR now?
```

---

## Output
- Printed to terminal in a readable format
- Saved as `meetmind_output.json` (or your chosen `--output` path)

### Sample JSON output structure:
```json
{
  "summary": "...",
  "topics_discussed": ["Whisper integration", "BullMQ setup"],
  "key_decisions": [
    { "decision": "Use MongoDB Atlas", "decided_by": "Team" }
  ],
  "action_items": [
    {
      "task": "Fix audio chunking drift in Whisper pipeline",
      "assignee": "Harsh",
      "deadline_text": "by next Monday",
      "deadline_iso": "2026-05-04",
      "priority": "high"
    }
  ],
  "sentiment_per_speaker": [
    { "speaker": "Nishika", "sentiment": "positive", "score": 0.8 }
  ],
  "contradictions": [
    {
      "topic": "Database choice",
      "statement_1": "Nishika: use MongoDB Atlas",
      "statement_2": "Harsh: switch to PostgreSQL",
      "resolved": true,
      "resolution": "Team agreed to keep MongoDB for the prototype"
    }
  ],
  "metadata": {
    "total_speakers": 4,
    "meeting_date": "2026-04-30",
    "model_used": "llama3-70b-8192"
  }
}
```
