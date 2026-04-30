// MeetMind AI — hooks/useMeeting.js
import { useState, useEffect, useCallback } from 'react';
import { api } from '../api/client.js';

export function useMeeting(meetId) {
  const [meeting, setMeeting] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetch = useCallback(async () => {
    if (!meetId) return;
    setLoading(true);
    try {
      const data = await api.getMeeting(meetId);
      setMeeting(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [meetId]);

  useEffect(() => { fetch(); }, [fetch]);

  return { meeting, loading, error, refetch: fetch };
}
