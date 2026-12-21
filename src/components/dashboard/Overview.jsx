import React from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarDays, CalendarPlus, CheckCircle2, ChevronRight, Clock3, Compass,
  CreditCard, FileCheck2, MessageSquare, ShieldCheck, SlidersHorizontal, Users,
} from 'lucide-react';
import UserAvatar from '../UserAvatar';
import { formatVietnam, greeting } from '../../lib/dashboardUtils';

const roles = { student: 'Học viên', tutor: 'Gia sư', admin: 'Quản trị viên' };
const studentLinks = [
  ['/matcher', 'Tìm gia sư', Compass],
  ['/sessions', 'Lịch học', CalendarDays],
  ['/bookings', 'Đặt lịch & thanh toán', CreditCard],
  ['/messages', 'Tin nhắn', MessageSquare],
  ['/preferences', 'Nguyện vọng học tập', SlidersHorizontal],
];
const tutorLinks = [
  ['/my-mentees', 'Học viên của tôi', Users],
  ['/sessions', 'Lịch dạy', CalendarDays],
  ['/bookings', 'Yêu cầu đặt lịch', FileCheck2],
  ['/messages', 'Tin nhắn', MessageSquare],
  ['/availability', 'Cập nhật lịch rảnh', CalendarPlus],
];

export const card = 'rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6';
export const action = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 active:bg-indigo-100';

export function Header({ user, now, summary }) {
  const lesson = user.role === 'tutor' ? 'dạy' : 'học';
  return (
    <header className="flex items-center gap-3 sm:gap-5">
      <UserAvatar user={user} size={56} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-3 text-xs font-medium text-slate-600 sm:text-sm">
          <span className="font-bold text-indigo-700">{roles[user.role]}</span>
          {formatVietnam(now, { dateStyle: 'full' })}
        </div>
        <h1 className="my-1 text-xl font-bold tracking-tight sm:text-3xl">{greeting(now)}, {user.name}!</h1>
        {summary && <p className="text-slate-600">{summary.today
          ? `Hôm nay bạn còn ${summary.today} buổi ${lesson} sắp tới.`
          : `Hôm nay bạn không còn buổi ${lesson} nào sắp tới.`}</p>}
        <Link to="/profile" className={action + ' -ml-3 sm:hidden'}>Hồ sơ của tôi <ChevronRight size={16} /></Link>
      </div>
      <Link to="/profile" className="hidden rounded-xl border border-indigo-200 bg-white px-4 py-3 font-semibold text-indigo-700 hover:bg-indigo-50 sm:block">Hồ sơ của tôi</Link>
    </header>
  );
}

export function QuickActions({ role, isAdmin }) {
  const adminLinks = [
    ...(isAdmin ? [['/admin/tutors', 'Duyệt hồ sơ gia sư', FileCheck2], ['/admin/reports', 'Quản lý khiếu nại', ShieldCheck]] : []),
    ['/bookings', 'Quản lý tài chính', CreditCard],
  ];
  const links = role === 'admin' ? adminLinks : role === 'tutor' ? tutorLinks : studentLinks;
  return (
    <section className={card}>
      <h2 className="mb-3 text-lg font-bold">{role === 'admin' ? 'Quản trị hệ thống' : 'Thao tác nhanh'}</h2>
      {links.map(([to, label, Icon], i) => (
        <Link key={to} to={to} className={`flex min-h-12 items-center gap-3 rounded-xl px-3 font-medium transition-colors ${i === 0 ? 'mb-1 bg-indigo-600 text-white hover:bg-indigo-700' : 'hover:bg-indigo-50 hover:text-indigo-700'}`}>
          <Icon size={19} />{label}<ChevronRight className="ml-auto" size={16} />
        </Link>
      ))}
    </section>
  );
}

export function Stats({ tutor, schedule, connections, summary }) {
  const connected = connections.data && new Set(connections.data.map(m => m.partner.id)).size;
  const items = [
    [CalendarDays, tutor ? 'Lịch dạy sắp tới' : 'Lịch học sắp tới', summary?.upcoming, '/sessions', 'bg-indigo-50 text-indigo-700'],
    [CheckCircle2, 'Đặt lịch đã hoàn tất', summary?.completed, '/bookings', 'bg-emerald-50 text-emerald-700'],
    [Users, tutor ? 'Học viên đã kết nối' : 'Gia sư đã kết nối', connected, tutor ? '/my-mentees' : '/matcher', 'bg-violet-50 text-violet-700'],
    [Clock3, tutor ? 'Yêu cầu cần duyệt' : 'Yêu cầu đang chờ', summary?.pending, '/bookings', 'bg-amber-50 text-amber-700'],
  ];
  return (
    <section aria-label="Tổng quan" className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:gap-5">
      {items.map(([Icon, label, value, to, color], i) => {
        const state = i === 2 ? connections : schedule;
        const content = <>
          <div className="mb-3 flex items-center justify-between">
            <span className={'rounded-xl p-2 ' + color}><Icon size={21} /></span>
            {state.loading ? <span className="h-8 w-12 rounded bg-slate-100 motion-safe:animate-pulse" /> :
              <strong className="text-3xl tabular-nums">{value ?? '—'}</strong>}
          </div>
          <div className="font-semibold">{label}</div>
          {i === 0 && <p className="mt-1 text-xs text-slate-500">Mỗi lịch định kỳ tính một lần</p>}
        </>;
        return state.error ? <div key={label} className={card}>{content}
          <button className={action + ' -ml-3'} onClick={state.retry}>Thử lại</button>
        </div> : <Link key={label} to={to} className={card + ' transition hover:border-indigo-300 hover:shadow-md'}>{content}</Link>;
      })}
    </section>
  );
}
