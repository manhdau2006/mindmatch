import React from 'react';
import { Link } from 'react-router-dom';
import { CalendarDays, MessageSquare, Inbox, GraduationCap } from 'lucide-react';
import { formatMatchScore } from '../../lib/matchingApi';
import UserAvatar from '../UserAvatar';
import { formatVietnam, shortDate, time } from '../../lib/dashboardUtils';
import { action, card } from './Overview';

export function SectionState({ state, label, children }) {
  if (state.loading) return (
    <div role="status" aria-label="Đang tải" className="space-y-3 motion-safe:animate-pulse">
      <div className="h-6 w-2/3 rounded bg-slate-100" />
      <div className="h-12 rounded-xl bg-slate-100" />
    </div>
  );
  if (state.error) return (
    <div role="alert" className="rounded-xl bg-rose-50 p-3 text-rose-900">
      Không thể tải {label}. <button className={action} onClick={state.retry}>Thử lại</button>
    </div>
  );
  return children;
}

function Panel({ title, icon: Icon, to, children }) {
  return (
    <section className={card}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-base font-bold sm:text-lg"><Icon className="shrink-0 text-indigo-600" size={20} />{title}</h2>
        <Link to={to} aria-label={'Xem tất cả · ' + title} className={action + ' -mr-3 shrink-0'}>Xem tất cả</Link>
      </div>
      {children}
    </section>
  );
}

function Status({ pending }) {
  return <span className={'inline-block rounded-full px-2.5 py-1 text-xs font-semibold ' +
    (pending ? 'bg-amber-50 text-amber-800' : 'bg-emerald-50 text-emerald-800')}>
    {pending ? 'Chờ gia sư' : 'Đã xác nhận'}
  </span>;
}

export function BookingPanels({ tutor, schedule, summary, connections }) {
  const title = tutor ? 'lịch dạy' : 'lịch học';
  const partners = new Map(connections.data?.map(m => [m.partner.id, m.partner]));
  function counterpart(booking) {
    const person = tutor ? booking.match?.student : booking.match?.tutor;
    return partners.get(person?.id) || person || { name: tutor ? 'Học viên' : 'Gia sư' };
  }
  return <>
    <Panel title={tutor ? 'Lịch dạy sắp tới' : 'Lịch học sắp tới'} icon={CalendarDays} to="/sessions">
      <SectionState state={schedule} label={title}>
        {summary?.sessions.length === 0 && <div className="rounded-xl bg-slate-50 py-6 text-center text-slate-600">
          <p>Bạn chưa có {title} sắp tới.</p>
          <Link className={action} to={tutor ? '/availability' : '/matcher'}>{tutor ? 'Cập nhật lịch rảnh' : 'Tìm gia sư'}</Link>
        </div>}
        <div className="space-y-3">
          {summary?.sessions.map(({ booking, start, end }) => {
            const person = counterpart(booking);
            return (
              <article key={booking.id + '-' + start} className="rounded-xl border border-slate-200 p-3 sm:p-4">
                <div className="flex items-center gap-3">
                  <UserAvatar user={person} size={42} />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-bold">{person.name}</h3>
                    <p className="text-sm text-slate-600">{formatVietnam(start, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })} · {time(start)}{time(end) && ' – ' + time(end)}</p>
                  </div>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between">
                  <Status />
                  <div className="flex">
                    <Link className={action} to="/sessions">Xem lịch</Link>
                    <Link className={action} to={person.id ? '/messages?partnerId=' + encodeURIComponent(person.id) : '/messages'} aria-label="Mở tin nhắn"><MessageSquare size={18} /></Link>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </SectionState>
    </Panel>
    <Panel title="Hoạt động đặt lịch" icon={Inbox} to="/bookings">
      <SectionState state={schedule} label="hoạt động đặt lịch">
        {summary?.activity.length === 0 && <p className="text-slate-600">Hiện không có yêu cầu cần xử lý.</p>}
        {summary?.activity.map(b => {
          const pending = b.status === 'pending_tutor';
          const expiry = Date.parse(b.expiresAt);
          return <Link key={b.id} to="/bookings" className="flex items-center justify-between gap-3 border-t border-slate-100 py-3 hover:text-indigo-700">
            <div className="min-w-0">
              <p className="truncate font-semibold">{counterpart(b).name}</p>
              <p className="text-xs text-slate-600">{pending
                ? `${tutor ? 'Xem yêu cầu' : 'Giữ lịch'} đến ${time(expiry)} · ${shortDate(expiry)}`
                : b.kind === 'recurring_class' ? 'Lịch định kỳ' : 'Buổi riêng lẻ'}</p>
            </div>
            <div className="shrink-0"><Status pending={pending} /></div>
          </Link>;
        })}
      </SectionState>
    </Panel>
  </>;
}

export function RecentMessages({ messages, userId }) {
  return (
    <Panel title="Tin nhắn gần đây" icon={MessageSquare} to="/messages">
      <SectionState state={messages} label="tin nhắn">
        {messages.data?.length === 0 && <p className="text-slate-600">Bạn chưa có cuộc trò chuyện nào.</p>}
        {messages.data?.map(({ id, partner, lastMessage, unreadCount, activity }) => (
          <Link key={id} to={'/messages?conversationId=' + encodeURIComponent(id)} className="flex items-center gap-3 rounded-xl py-3 hover:bg-slate-50">
            <UserAvatar user={partner} size={40} />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <strong className="truncate">{partner?.name || 'Người dùng'}</strong>
                {!!activity && <span className="shrink-0 text-xs text-slate-500">{shortDate(activity)} · {time(activity)}</span>}
              </div>
              <p className="truncate text-slate-600">{lastMessage?.senderId === userId && 'Bạn: '}{lastMessage?.content || 'Chưa có tin nhắn'}</p>
            </div>
            {unreadCount > 0 && <span aria-label={unreadCount + ' tin chưa đọc'} className="rounded-full bg-indigo-600 px-2 py-1 text-xs text-white">{unreadCount}</span>}
          </Link>
        ))}
      </SectionState>
    </Panel>
  );
}

export function SuggestedTutors({ tutors }) {
  return (
    <Panel title="Gia sư gợi ý cho bạn" icon={GraduationCap} to="/matcher">
      <SectionState state={tutors} label="gợi ý gia sư">
        {tutors.data?.length === 0 && <p className="text-slate-600">Chưa có gia sư phù hợp.</p>}
        <div className="grid gap-3 md:grid-cols-3">
          {tutors.data?.map(person => (
            <Link key={person.id} to="/matcher" className="flex items-center gap-3 rounded-xl bg-slate-50 p-3 hover:bg-indigo-50">
              <UserAvatar user={person} size={44} />
              <div className="min-w-0">
                <p className="truncate font-bold">{person.name || 'Gia sư'}</p>
                <p className="truncate text-slate-600">{person.tutorProfile?.subjects?.join(' · ')}</p>
                <p className="text-xs font-semibold text-indigo-700">{formatMatchScore(person.matchScore, ' phù hợp')}</p>
              </div>
            </Link>
          ))}
        </div>
      </SectionState>
    </Panel>
  );
}
