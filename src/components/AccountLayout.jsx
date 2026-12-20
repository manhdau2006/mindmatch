import React from 'react';
import { GraduationCap } from 'lucide-react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AccountLayout({ title, description, wide = false, children }) {
  const { currentUser, emailVerified, userProfile, isAdmin } = useAuth();
  const profileLink = userProfile?.onboardingComplete ? '/profile' : '/onboarding';
  const navClass = ({ isActive }) =>
    `rounded-lg px-3 py-2 text-sm font-medium ${isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link to="/" className="inline-flex items-center gap-2.5 font-bold tracking-tight">
            <span className="rounded-xl bg-indigo-600 p-2 text-white">
              <GraduationCap className="h-5 w-5" aria-hidden="true" />
            </span>
            Mind Match
          </Link>
          {currentUser && emailVerified && (
            <nav className="flex flex-wrap items-center gap-1" aria-label="Tài khoản">
              <NavLink className={navClass} to={profileLink}>Hồ sơ</NavLink>
              <NavLink className={navClass} to="/settings">Cài đặt</NavLink>
              {isAdmin && <NavLink className={navClass} to="/admin/tutors">Duyệt gia sư</NavLink>}
              {isAdmin && <NavLink className={navClass} to="/admin/reports">Khiếu nại & Khóa TK</NavLink>}
            </nav>
          )}
        </div>
      </header>

      <main className={`mx-auto px-4 pb-24 pt-10 sm:px-6 sm:pt-14 ${wide ? 'max-w-5xl' : 'max-w-xl'}`}>
        <div className="mb-6">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          {description && <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">{description}</p>}
        </div>
        {children}
      </main>
    </div>
  );
}

export function AccountNotice({ error = false, children }) {
  return (
    <div
      role={error ? 'alert' : 'status'}
      className={`rounded-xl border px-3.5 py-2.5 text-sm leading-relaxed ${error
        ? 'border-rose-200 bg-rose-50 text-rose-800'
        : 'border-indigo-100 bg-indigo-50 text-indigo-900'}`}
    >
      {children}
    </div>
  );
}
