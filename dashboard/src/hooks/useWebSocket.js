// MeetMind AI — hooks/useWebSocket.js
import { useEffect, useRef } from 'react';
import { api } from '../api/client.js';

export function useWebSocket(meetId, onMessage) {
  const wsRef = useRef(null);
  const onMessageRef = useRef(onMessage);
  onMessageRef.current = onMessage;

  useEffect(() => {
    if (!meetId) return;
    const token = localStorage.getItem('meetmind_token');
    if (!token) return;

    const url = api.wsUrl(meetId);
    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => console.log('[WS] Dashboard connected');
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        onMessageRef.current?.(data);
      } catch (err) {
        console.error('[WS] Parse error:', err);
      }
    };
    ws.onerror = (err) => console.error('[WS] Error:', err);
    ws.onclose = () => console.log('[WS] Dashboard disconnected');

    return () => {
      ws.close();
      wsRef.current = null;
    };
  }, [meetId]);

  return wsRef;
}
