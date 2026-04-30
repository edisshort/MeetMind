// MeetMind AI — server.js
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { createServer } from 'http';
import { WebSocketServer } from 'ws';
import { connect } from 'mongoose';
import dotenv from 'dotenv';
import { setupAudioQueue } from './queue/audioQueue.js';

// Routes
import authRoutes from './routes/auth.js';
import meetingsRoutes from './routes/meetings.js';
import audioRoutes from './routes/audio.js';
import transcriptsRoutes from './routes/transcripts.js';
import todosRoutes from './routes/todos.js';
import analyticsRoutes from './routes/analytics.js';
import speakersRoutes from './routes/speakers.js';
import summariesRoutes from './routes/summaries.js';
import exportRoutes from './routes/export.js';

dotenv.config();

const app = express();
const httpServer = createServer(app);
const PORT = process.env.PORT || 3001;

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174', 'chrome-extension://*'],
  credentials: true
}));
app.use(morgan('dev'));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// ── WebSocket Server ──────────────────────────────────────────────────────────
export const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
export const meetingClients = new Map(); // meetingId -> Set<ws>

wss.on('connection', (ws, req) => {
  const url = new URL(req.url, `http://${req.headers.host}`);
  const token = url.searchParams.get('token');
  const meetingId = url.searchParams.get('meetingId');

  if (!meetingId) { ws.close(1008, 'meetingId required'); return; }

  // Register client
  if (!meetingClients.has(meetingId)) meetingClients.set(meetingId, new Set());
  meetingClients.get(meetingId).add(ws);
  console.log(`[WS] Client connected to meeting: ${meetingId}`);

  ws.on('close', () => {
    meetingClients.get(meetingId)?.delete(ws);
    console.log(`[WS] Client disconnected from meeting: ${meetingId}`);
  });

  ws.on('error', (err) => console.error('[WS] Error:', err));

  // Heartbeat
  ws.isAlive = true;
  ws.on('pong', () => { ws.isAlive = true; });
});

// Heartbeat interval
const heartbeat = setInterval(() => {
  wss.clients.forEach(ws => {
    if (!ws.isAlive) { ws.terminate(); return; }
    ws.isAlive = false;
    ws.ping();
  });
}, 30000);

wss.on('close', () => clearInterval(heartbeat));

// ── Helper: broadcast to meeting ──────────────────────────────────────────────
export function broadcastToMeeting(meetingId, data) {
  const clients = meetingClients.get(meetingId);
  if (!clients) return;
  const payload = JSON.stringify(data);
  clients.forEach(ws => {
    if (ws.readyState === 1) ws.send(payload);
  });
}

// ── Routes ────────────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/meetings', meetingsRoutes);
app.use('/api/audio', audioRoutes);
app.use('/api/transcripts', transcriptsRoutes);
app.use('/api/todos', todosRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/speakers', speakersRoutes);
app.use('/api/summaries', summariesRoutes);
app.use('/api/export', exportRoutes);

// Health check
app.get('/health', (req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// 404
app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

// Error handler
app.use((err, req, res, next) => {
  console.error('[MeetMind Error]', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// ── Start ─────────────────────────────────────────────────────────────────────
async function connectWithRetry(retries = 10, delay = 5000) {
  for (let i = 1; i <= retries; i++) {
    try {
      await connect(process.env.MONGODB_URI, {
        dbName: 'meetmind',
        serverSelectionTimeoutMS: 8000,
        connectTimeoutMS: 10000
      });
      console.log('[DB] ✅ Connected to MongoDB Atlas');
      return true;
    } catch (err) {
      const isIPError = err.message?.includes('whitelist') || err.message?.includes('IP');
      console.error(`[DB] ❌ Connection attempt ${i}/${retries} failed: ${err.message?.split('\n')[0]}`);
      if (isIPError) {
        console.error('');
        console.error('  ⚠️  YOUR IP IS NOT WHITELISTED IN MONGODB ATLAS');
        console.error('  ➜  Go to: https://cloud.mongodb.com');
        console.error('  ➜  Network Access → + ADD IP ADDRESS');
        console.error('  ➜  Add: 0.0.0.0/0  (allow all)  OR your specific IP');
        console.error('');
      }
      if (i < retries) {
        console.log(`[DB] Retrying in ${delay / 1000}s...`);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  return false;
}

async function start() {
  // Start HTTP server immediately so health check works
  httpServer.listen(PORT, () => {
    console.log(`[Server] MeetMind backend running on http://localhost:${PORT}`);
  });

  setupAudioQueue();

  const connected = await connectWithRetry();
  if (!connected) {
    console.error('[DB] ❌ Could not connect to MongoDB after multiple retries.');
    console.error('[DB]    Fix the Atlas IP whitelist, then restart: node server.js');
    // Keep server running so dashboard gets a proper error instead of ECONNREFUSED
  }
}

start();
