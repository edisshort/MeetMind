// MeetMind AI — middleware/roleCheck.js
export function requireRole(requiredRole) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    if (req.user.role !== requiredRole) {
      return res.status(403).json({ error: `This action requires ${requiredRole} role` });
    }
    next();
  };
}
