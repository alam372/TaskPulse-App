import React from 'react';
import { LogOut, CheckCircle2 } from 'lucide-react';

export default function Navbar({ user, onLogout }) {
  if (!user) return null;

  const initials = (user.first_name && user.last_name)
    ? `${user.first_name[0]}${user.last_name[0]}`.toUpperCase()
    : (user.username ? user.username.slice(0, 2).toUpperCase() : 'U');

  return (
    <nav className="navbar">
      <div className="navbar-container">
        <div className="brand-logo">
          <div className="brand-icon">
            <CheckCircle2 size={22} strokeWidth={2.5} />
          </div>
          <span>TaskPulse</span>
        </div>

        <div className="user-profile">
          <div className="user-info-pill">
            <div className="user-avatar">{initials}</div>
            <div>
              <span style={{ fontWeight: 600, color: '#f8fafc' }}>
                {user.first_name ? `${user.first_name} ${user.last_name}` : user.username}
              </span>
              <span className="role-badge" style={{ marginLeft: '8px' }}>
                {user.role || 'User'}
              </span>
            </div>
          </div>

          <button onClick={onLogout} className="btn btn-secondary" title="Sign Out">
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </nav>
  );
}
