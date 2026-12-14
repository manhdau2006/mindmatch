import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Sparkles, Sliders, GraduationCap, Users } from 'lucide-react';
import UserAvatar from './UserAvatar';
import { setActiveUserId } from '../lib/matchingApi';

const MODULE_LINKS = [
  { path: '/matcher', label: 'Ghép đôi', icon: Sparkles },
  { path: '/preferences', label: 'Nguyện vọng', icon: Sliders },
  { path: '/my-mentees', label: 'Mentee của tôi', icon: GraduationCap },
];

export default function MatchingUserBar({ currentUser, demoUsers = [], activeUserId, onSwitchUser }) {
  const location = useLocation();
  const navigate = useNavigate();

  const handleChange = (e) => {
    const nextId = Number(e.target.value);
    if (!nextId) return;
    setActiveUserId(nextId);
    const params = new URLSearchParams(location.search);
    params.set('as', String(nextId));
    navigate(`${location.pathname}?${params.toString()}`, { replace: true });
    if (onSwitchUser) onSwitchUser(nextId);
  };

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
      <div className="max-w-6xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {/* Brand + module tabs */}
        <div className="flex items-center gap-4 flex-wrap">
          <Link
            to={`/matcher?as=${activeUserId}`}
            className="flex items-center gap-2 text-slate-900 font-bold tracking-tight"
          >
            <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shadow-sm">
              <Users className="w-4 h-4" />
            </span>
            <span className="text-base">MindMatch</span>
          </Link>

          <nav className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
            {MODULE_LINKS.map((item) => {
              const Icon = item.icon;
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={`${item.path}?as=${activeUserId}`}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                    isActive
                      ? 'bg-white text-indigo-600 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Dev Account Switcher */}
        <div className="flex items-center gap-2.5 ml-auto">
          {currentUser && <UserAvatar user={currentUser} size={32} />}
          <div className="flex items-center gap-2">
            <span
              className={`hidden sm:inline-flex text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                currentUser?.role === 'tutor'
                  ? 'bg-amber-50 text-amber-700 border border-amber-200'
                  : 'bg-indigo-50 text-indigo-700 border border-indigo-200'
              }`}
            >
              {currentUser?.role === 'tutor' ? 'Gia sư' : 'Học viên'}
            </span>
            <select
              aria-label="Chọn tài khoản thử nghiệm"
              value={activeUserId}
              onChange={handleChange}
              className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-xl px-2.5 py-1.5 text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 max-w-[200px]"
            >
              {demoUsers.length ? (
                demoUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    #{u.id} {u.name} ({u.role === 'tutor' ? 'Gia sư' : 'Học viên'})
                  </option>
                ))
              ) : (
                <option value={activeUserId}>User #{activeUserId}</option>
              )}
            </select>
          </div>
        </div>
      </div>
    </header>
  );
}
