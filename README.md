# MeetMind AI

> AI-powered meeting intelligence for Google Meet — real-time transcription, speaker identification, automatic action item extraction, and a structured meeting report.

Built by Nishika Bhosale, Sanjana Shimpi, Harsh Solanki, Monarch Vakani  
TY Computer Engineering · Shah and Anchor Kutchhi Engineering College · AY 2025–26

---

## What it does

MeetMind AI sits inside Google Meet and turns spoken conversation into structured, actionable output:

- Captures meeting audio via Chrome's `tabCapture` API
- Identifies who is speaking using voice biometric enrollment (Resemblyzer)
- Transcribes speech with timestamps using OpenAI Whisper
- Extracts summaries, decisions, action items, deadlines, and sentiment using Groq's LLaMA 3
- Detects contradictions — when a decision made early gets reversed later
- Presents results in a role-gated dashboard (organiser vs participant)

---

## Architecture

```
Chrome Extension (MV3)
       │  audio chunks (WebM, 30s)
       ▼
Node.js + Express Backend  ◄── WebSocket (live captions) ──► React Dashboard
       │
       ├── BullMQ Queue ──► Python FastAPI AI Sidecar
       │                        ├── Whisper  (transcription)
       │                        └── Resemblyzer (speaker ID)
       │
       ├── Groq LLaMA 3.3  (summary, action items, sentiment, contradictions)
       └── MongoDB Atlas   (persistent storage)
```

---

## Implementation Status

| Stage | Module | Status |
|-------|--------|--------|
| 3 | Whisper transcription (local, faster-whisper) | ✅ Built |
| 5 | LLM info extraction — Groq LLaMA 3.3 | ✅ Built |
| 6 | Deadline parsing + contradiction detection | ✅ Built |
| — | HTML report generator | ✅ Built |
| 1 | Chrome extension + voice enrollment | Planned |
| 2 | Node.js backend + BullMQ queue | Planned |
| 4 | WebSocket live captions | Planned |
| 7 | MongoDB storage | Planned |
| 8 | React dashboard | Planned |

The `llm_extraction/` folder contains a fully working standalone demo pipeline that runs without any browser, Node.js, or database setup.

---

## Quickstart — Standalone Demo Pipeline

The fastest way to see MeetMind AI in action. All you need is Python and a free Groq API key.

**1. Install dependencies**
```bash
cd llm_extraction
pip install -r requirements.txt
```

**2. Get a free Groq API key**

Go to [console.groq.com](https://console.groq.com), sign up, and create an API key.

**3. Add your key**
```bash
cp .env.example .env
# Open .env and replace the placeholder with your key
```

**4. Run the pipeline**
```bash
# Full pipeline: audio file → transcript → AI analysis → HTML report
python pipeline.py --audio your_meeting.mp3

# Or run on the built-in sample transcript
python meetmind_extractor.py

# Or generate a report from existing output
python generate_report.py
```

**Outputs:**
- `transcript.txt` — speaker-labelled transcript
- `meetmind_output.json` — structured AI insights
- `meetmind_report.html` — opens automatically in your browser

---

## Project Structure

```
MeetMind_AI/
│
├── llm_extraction/                 Standalone demo pipeline (fully working)
│   ├── pipeline.py                 Runs Stage 3 + 5 + report in one command
│   ├── whisper_transcriber.py      Local Whisper transcription (faster-whisper)
│   ├── meetmind_extractor.py       Groq LLM — summary, actions, sentiment, contradictions
│   ├── generate_report.py          Generates meetmind_report.html
│   ├── .env.example                API key template (copy to .env)
│   └── requirements.txt
│
├── extension/                      Chrome MV3 extension (planned)
│   ├── manifest.json
│   ├── background.js
│   └── content.js
│
├── backend/                        Node.js + Express API (planned)
│   ├── routes/
│   ├── models/
│   ├── services/
│   └── queue/
│
├── ai-sidecar/                     Python FastAPI microservice (planned)
│   ├── main.py
│   ├── whisper_service.py
│   └── voice_service.py
│
├── dashboard/                      React frontend (planned)
│   └── src/
│
├── .gitignore
├── docker-compose.yml
└── README.md
```

---

## What the LLM extractor outputs

Given a speaker-labelled transcript, the extractor returns:

```json
{
  "summary": "...",
  "topics_discussed": ["backend APIs", "database selection"],
  "key_decisions": [
    { "decision": "Use MongoDB", "decided_by": "Team" }
  ],
  "action_items": [
    {
      "task": "Connect frontend to backend",
      "assignee": "Sanjana",
      "deadline_text": "by Saturday",
      "deadline_iso": "2026-05-03",
      "priority": "high"
    }
  ],
  "sentiment_per_speaker": [
    { "speaker": "Nishika", "sentiment": "positive", "score": 0.8 }
  ],
  "contradictions": [
    {
      "topic": "database selection",
      "statement_1": "PostgreSQL might be better — Harsh",
      "statement_2": "Let's stick with MongoDB — Nishika",
      "resolved": true,
      "resolution": "Team agreed to keep MongoDB for the prototype"
    }
  ]
}
```

---

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Browser extension | Chrome Manifest V3 |
| Backend | Node.js, Express, BullMQ, Redis |
| AI pipeline | Python, FastAPI, faster-whisper, Resemblyzer |
| LLM | Groq API — LLaMA 3.3 70B |
| Database | MongoDB Atlas |
| Dashboard | React, Vite, Chart.js |

---

## Environment Variables

Copy `llm_extraction/.env.example` to `llm_extraction/.env` and fill in:

```env
GROQ_API_KEY=your_key_here
```

Never commit your `.env` file. It is already listed in `.gitignore`.

---

## References

- Radford et al., *Robust Speech Recognition via Large-Scale Weak Supervision*, OpenAI, 2022
- Wan-Duo Kurt Ma et al., *Resemblyzer: A Speaker Encoder Trained for Speaker Verification*, 2021
- Meta AI Research, *Llama 3: Open Foundation and Fine-Tuned Chat Models*, 2024
- Groq API Documentation — https://console.groq.com/docs
- chrono-node — https://github.com/wanasit/chrono

---

*Guided by Prof. Shilpa Kalantri · Department of Computer Engineering*
