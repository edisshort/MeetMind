// MeetMind AI — hooks/useRole.js
export function useRole() {
  return localStorage.getItem('meetmind_role') || 'participant';
}
