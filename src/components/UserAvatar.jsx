import React, { useState } from 'react';

export default function UserAvatar({ user, size = 48, className = '', showOnline = false }) {
  const [broken, setBroken] = useState(false);
  const name = user?.name || '?';
  const initial = name.trim().charAt(0).toUpperCase();

  return (
    <div
      className={`relative inline-flex flex-shrink-0 ${className}`}
      style={{ width: size, height: size }}
    >
      {user?.avatar && !broken ? (
        <img
          src={user.avatar}
          alt={name}
          onError={() => setBroken(true)}
          className="w-full h-full rounded-full object-cover border border-slate-200 bg-slate-100"
        />
      ) : (
        <div
          className="w-full h-full rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center border border-indigo-200"
          style={{ fontSize: Math.max(13, Math.round(size * 0.36)) }}
        >
          {initial}
        </div>
      )}

      {showOnline && user?.isOnline && (
        <span
          className="absolute bottom-0 right-0 rounded-full bg-emerald-500 border-2 border-white"
          style={{ width: Math.max(10, Math.round(size * 0.25)), height: Math.max(10, Math.round(size * 0.25)) }}
          title="Đang hoạt động"
        />
      )}
    </div>
  );
}
