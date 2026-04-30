# 🧠 MeetMind AI

> **Production-ready Chrome Extension + Web Dashboard + AI Pipeline**
> Real-time meeting intelligence: transcription, speaker ID, AI summaries, smart todos, and analytics — all tied to your Google Meet room.

---

## 🏗 Architecture Overview

```
Chrome Extension (MV3)
       │  tab audio chunks (WebM/Opus, 30s)
       ▼
Node.js Backend  ◄──── WebSocket (live captions) ────► React Dashboard
       │
       ├── BullMQ Queue ──► Python AI Sidecar (FastAPI)
       │                        ├── Whisper (transcription)
       │                        └── Resemblyzer (speaker ID)
       │
       ├── Groq LLM (summary, todos, sentiment, contradictions)
       └── MongoDB Atlas (data store)
```

---

## 📋 Prerequisites

| Tool | Version | Notes |
|------|---------|-------|
| Node.js | ≥ 20 | Backend + Dashboard |
| Python | ≥ 3.11 | AI Sidecar |
| Redis | ≥ 7 | BullMQ job queue |
| MongoDB | ≥ 7 | or MongoDB Atlas |
| Docker + Compose | latest | Optional, for full-stack |
| Chrome | ≥ 120 | For the extension |

---

## 🚀 Setup — Step by Step

### 1. Clone & Navigate

```bash
git clone https://github.com/yourorg/meetmind.git
cd meetmind
```

---

### 2. Backend Setup

```bash
cd backend
cp .env.example .env
# Edit .env — fill in MONGODB_URI and GROQ_API_KEY
npm install
npm run dev       # starts on http://localhost:3001
```

**Required `.env` values:**
```env
MONGODB_URI=mongodb://localhost:27017/meetmind
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxxxxxxxxxx   # get from console.groq.com
JWT_SECRET=any-long-random-string
REDIS_URL=redis://localhost:6379
```

---

### 3. Python AI Sidecar Setup

```bash
cd ai-sidecar
python -m venv venv

# Windows
venv\Scripts\activate

# macOS/Linux
source venv/bin/activate

pip install -r requirements.txt

# Whisper model will auto-download on first run (~1.5 GB for medium)
uvicorn main:app --host 0.0.0.0 --port 8001 --reload
```

> ⚠ First startup downloads `whisper-medium` model (~1.5 GB). Subsequent starts are fast.

---

### 4. Dashboard Setup

```bash
cd dashboard
npm install
npm run dev       # starts on http://localhost:5173
```

---

### 5. Redis & MongoDB

**Option A — Docker (easiest):**
```bash
docker run -d -p 6379:6379 redis:7-alpine
docker run -d -p 27017:27017 mongo:7
```

**Option B — Local install:**
- [Redis](https://redis.io/docs/getting-started/) · [MongoDB](https://www.mongodb.com/docs/manual/installation/)

---

### 6. Load the Chrome Extension

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (toggle top-right)
3. Click **Load unpacked**
4. Select the `meetmind/extension/` folder
5. Pin the MeetMind AI extension to your toolbar

---

## 🐳 Full-Stack with Docker Compose

```bash
# From project root:
cp backend/.env.example backend/.env
# Edit backend/.env with your GROQ_API_KEY and JWT_SECRET

docker-compose up --build
```

| Service | URL |
|---------|-----|
| Backend API | http://localhost:3001 |
| Dashboard | http://localhost:5173 |
| AI Sidecar | http://localhost:8001 |
| MongoDB | localhost:27017 |
| Redis | localhost:6379 |

---

## 🔄 End-to-End Flow

```
1. Open Google Meet → meetmind popup detects the room ID
2. Click "Join Meeting" in popup → POST /api/auth/session → get JWT + role
3. EnrollModal appears → speak 10s → POST /api/speakers/enroll → voice embedding stored
4. Click "Start Recording" → tabCapture → MediaRecorder (30s chunks)
5. Each chunk → POST /api/audio/chunk → BullMQ queue
6. Queue job → Python /diarise → Whisper + Resemblyzer → Segments saved
7. Segments → WebSocket broadcast → Live captions overlay in Meet
8. Click "Stop Recording" → POST /api/audio/finalise → finalise job
9. Finalise → Groq summary + todos + deadlines + contradictions
10. Dashboard shows: Transcript · Summary · Todos · Analytics
11. Organiser edits, then clicks "Publish" → Participants see results
```

---

## 🌟 Unicorn Features

| # | Feature | Location |
|---|---------|----------|
| 1 | **Smart Auto-Deadline Extraction** | `deadlineParser.js` + Groq fallback |
| 2 | **Recurring Meeting Diff Engine** | `audioQueue.js` → `generateRecurringDiff` |
| 3 | **Talk-Time Fairness Score (Gini)** | `analytics.js` + `TalkTimePie.jsx` |
| 4 | **Contradiction Detector** | `detectContradictions` → `SummaryPanel.jsx` |
| 5 | **Live Caption Overlay** | WebSocket → `content.js` overlay |
| 6 | **One-Click Google Calendar Push** | `buildCalendarUrl` → `TodoBoard.jsx` |
| 7 | **Slack + Notion Export** | `notificationService.js` + `/api/export` |
| 8 | **Word Cloud + Topic Heatmap** | `WordCloud.jsx` + `Analytics.jsx` |
| 9 | **Speaker Emotion Badges** | Sentiment → emoji in `TranscriptViewer.jsx` |
| 10 | **Unknown Speaker Nudge** | Resemblyzer < 0.82 → popup + transcript highlight |

---

## 📡 API Reference

| Method | Endpoint | Auth | Role | Description |
|--------|----------|------|------|-------------|
| POST | `/api/auth/session` | — | any | Create session, get JWT + role |
| POST | `/api/speakers/enroll` | JWT | any | Enroll voice sample |
| GET | `/api/speakers/:meetId` | JWT | any | List speakers |
| POST | `/api/audio/chunk` | JWT | any | Upload audio chunk |
| POST | `/api/audio/finalise` | JWT | any | Trigger AI processing |
| GET | `/api/meetings/:meetId` | JWT | any | Get meeting metadata |
| GET | `/api/transcripts/:meetId` | JWT | any | Get all segments |
| PATCH | `/api/transcripts/segment/:id` | JWT | organiser | Reassign speaker |
| GET | `/api/summaries/:meetId` | JWT | any | Get AI summary |
| PATCH | `/api/summaries/:meetId` | JWT | organiser | Edit summary |
| POST | `/api/summaries/:meetId/publish` | JWT | organiser | Publish to participants |
| GET | `/api/todos/:meetId` | JWT | any | Get todos (filtered by role) |
| POST | `/api/todos/:meetId` | JWT | organiser | Create manual todo |
| PATCH | `/api/todos/:todoId` | JWT | any | Update todo |
| DELETE | `/api/todos/:todoId` | JWT | organiser | Delete todo |
| GET | `/api/analytics/:meetId` | JWT | any | Get analytics |
| POST | `/api/export/:meetId` | JWT | organiser | Export (pdf/slack/notion) |
| WS | `/ws?token=&meetingId=` | JWT | any | Live captions + status |

---

## 🐍 Python Sidecar API

| Method | Endpoint | Input | Output |
|--------|----------|-------|--------|
| POST | `/transcribe` | audio file | `{ segments: [{text, start, end, words[]}] }` |
| POST | `/embed` | audio file | `{ embedding: float[256] }` |
| POST | `/identify` | `{embedding, meeting_id}` | `{speakerId, speakerName, similarity}` |
| POST | `/diarise` | audio file + meeting_id | `[{speakerName, text, start, end}]` |

---

## 🗂 Project Structure

```
meetmind/
├── extension/          Chrome MV3 extension
│   ├── manifest.json
│   ├── background.js   Service worker, tab capture, WebSocket
│   ├── content.js      Meet page injection, enroll modal, overlay
│   └── popup/          Extension popup UI
│
├── backend/            Node.js + Express API
│   ├── server.js       HTTP + WebSocket server
│   ├── routes/         7 route modules
│   ├── models/         5 Mongoose models
│   ├── services/       Groq, Whisper, Voice, DeadlineParser, Notifications
│   ├── queue/          BullMQ audio processing pipeline
│   └── middleware/     JWT auth, role check
│
├── ai-sidecar/         Python FastAPI
│   ├── main.py         4 endpoints
│   ├── whisper_service.py
│   └── voice_service.py
│
├── dashboard/          React + Vite
│   └── src/
│       ├── pages/      Login, MeetingList, MeetingDetail, Analytics
│       ├── components/ 8 components including charts
│       ├── hooks/      useMeeting, useWebSocket, useRole
│       └── api/        client.js
│
└── docker-compose.yml
```

---

## 🔑 Getting Your Groq API Key

1. Go to [console.groq.com](https://console.groq.com)
2. Sign up / log in
3. Create an API key
4. Paste it into `backend/.env` as `GROQ_API_KEY=gsk_...`

The free tier supports ~14,400 requests/day — more than enough for development.

---

## 🚢 Production Deployment

### Backend → Railway
```bash
railway login
railway init
railway up   # deploys backend
```
Set env vars in Railway dashboard.

### Frontend → Vercel
```bash
cd dashboard
vercel --prod
```
Set `VITE_API_URL` to your Railway backend URL.

### Database → MongoDB Atlas
Use your Atlas connection string as `MONGODB_URI`.

---

## 📸 Screenshots

> _Coming soon — run the project and take screenshots of:_
> - Extension popup in action on a Google Meet call
> - Dashboard — Transcript tab with speaker color-coded segments
> - Dashboard — Summary with contradiction alerts
> - Dashboard — Kanban Todo Board
> - Analytics page — Talk Time Pie + Sentiment Timeline

---

## 🛠 Troubleshooting

| Issue | Fix |
|-------|-----|
| Extension won't load | Check manifest.json for syntax errors; ensure service_worker path is correct |
| `chrome.tabCapture` fails | Make sure you're on a `meet.google.com/*` tab and clicked Start in popup |
| Whisper download slow | First run only — model is ~1.5 GB; subsequent starts are instant |
| Redis connection refused | Start Redis: `docker run -d -p 6379:6379 redis:7-alpine` |
| Unknown speaker | Run voice enrollment via the EnrollModal before recording |
| Groq rate limit | Increase `delay` between batches or upgrade to paid plan |

---

## 📄 License

MIT — build, modify, deploy freely.

---

*Built with ❤ by MeetMind AI — powered by Groq, Whisper, and Resemblyzer*
