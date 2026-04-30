// MeetMind AI — App.jsx
import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Login from './pages/Login.jsx';
import MeetingList from './pages/MeetingList.jsx';
import MeetingDetail from './pages/MeetingDetail.jsx';
import Analytics from './pages/Analytics.jsx';

function PrivateRoute({ children }) {
  const token = localStorage.getItem('meetmind_token');
  return token ? children : <Navigate to="/" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          style: {
            background: '#1a1a2e',
            color: '#f0f0ff',
            border: '1px solid rgba(255,255,255,0.1)',
            borderRadius: '10px',
            fontFamily: 'Inter, sans-serif',
            fontSize: '14px'
          }
        }}
      />
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/meetings" element={<PrivateRoute><MeetingList /></PrivateRoute>} />
        <Route path="/meeting/:meetId" element={<PrivateRoute><MeetingDetail /></PrivateRoute>} />
        <Route path="/meeting/:meetId/analytics" element={<PrivateRoute><Analytics /></PrivateRoute>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
