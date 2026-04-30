// MeetMind AI — components/RoleGate.jsx
import React from 'react';
import { useRole } from '../hooks/useRole.js';

export default function RoleGate({ requiredRole, fallback = null, children }) {
  const role = useRole();
  if (role !== requiredRole) return fallback;
  return children;
}
