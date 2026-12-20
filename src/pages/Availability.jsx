import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { CalendarDays, ChevronLeft, ChevronRight, RefreshCw } from "lucide-react";
import WeeklySchedule, { slotTime } from "../components/WeeklySchedule";
import { useAuth } from "../context/AuthContext";
import { apiFetch } from "../lib/chatApi";
import { weekDates, bookingsOnDay } from "../lib/availabilityCalendar";
import "./BookingPayment.css";
import "./Availability.css";

const dateLabel = (date) => new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit", month: "2-digit", timeZone: "UTC",
}).format(date);
const dayLabel = (date) => new Intl.DateTimeFormat("vi-VN", {
  weekday: "long", timeZone: "UTC",
}).format(date);
const statuses = {
  confirmed: "Đã xác nhận", pending_tutor: "Chờ nhận lớp", held: "Đang giữ chỗ",
};

function WeekCalendar({ schedule, bookings, user, week, setWeek }) {
  const dates = weekDates(week);
  return (
    <section className="availability-calendar">
      <div className="availability-toolbar">
        <div>
          <h2>Lịch tuần</h2>
          <p>{dateLabel(dates[0])} – {dateLabel(dates[6])}/{dates[6].getUTCFullYear()} · UTC+7</p>
        </div>
        <div className="availability-navigation">
          <button type="button" className="secondary-button" aria-label="Tuần trước" onClick={() => setWeek(week - 1)}><ChevronLeft size={18} /></button>
          <button type="button" className="secondary-button" onClick={() => setWeek(0)}>Tuần này</button>
          <button type="button" className="secondary-button" aria-label="Tuần sau" onClick={() => setWeek(week + 1)}><ChevronRight size={18} /></button>
        </div>
      </div>
      <div className="availability-legend"><span className="available-label">Lịch rảnh đã lưu</span><span className="confirmed-label">Đã xác nhận</span><span className="pending-label">Đang giữ / chờ nhận lớp</span></div>
      <div className="availability-week">
        {dates.map((date) => {
          const day = date.getUTCDay() || 7;
          const items = bookingsOnDay(bookings, date);
          const available = schedule?.weekdays.includes(day);
          return (
            <div className="availability-day" key={date.toISOString()}>
              <div className="availability-day-heading"><strong>{dayLabel(date)}</strong><span>{dateLabel(date)}</span></div>
              {available && <div className="availability-event available-label"><strong>{schedule.startTime}–{schedule.endTime}</strong><span>Lịch rảnh</span></div>}
              {items.map((booking) => (
                <div key={booking.id} className={`availability-event ${booking.status === "confirmed" ? "confirmed-label" : "pending-label"}`}>
                  <strong>{booking.kind === "recurring_class" ? `${booking.startTime}–${booking.endTime}` : `${slotTime(booking.slot.startsAt)}–${slotTime(booking.slot.endsAt)}`}</strong>
                  <span>{(user.role === "tutor" ? booking.match.student : booking.match.tutor)?.name}</span>
                  <span>{statuses[booking.status]}</span>
                </div>
              ))}
              {!available && !items.length && <span className="availability-empty">Không có lịch</span>}
            </div>
          );
        })}
      </div>
    </section>
  );
}

function AvailabilitySession({ currentUser, demoId, demoUI }) {
  const [me, setMe] = useState(null);
  const [bookings, setBookings] = useState([]);
  const [week, setWeek] = useState(0);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editorVersion, setEditorVersion] = useState(0);
  const action = useRef(false);
  const request = useCallback((path, method = "GET", body) => apiFetch(`/api/bookings${path}`, {
    auth: demoId ? { userId: demoId } : { getToken: () => currentUser.getIdToken() },
    method,
    ...(body ? { body: JSON.stringify(body) } : {}),
  }), [currentUser, demoId]);

  const load = useCallback(async () => {
    const identity = await request("/me");
    const list = ["student", "tutor"].includes(identity.user.role) ? await request("/") : [];
    setMe(identity.user);
    setBookings(list);
  }, [request]);

  useEffect(() => {
    if (!currentUser && !demoId) {
      setLoading(false);
      return;
    }
    load().catch((err) => setError(err.message)).finally(() => setLoading(false));
  }, [load, currentUser, demoId]);

  async function act(task, resetEditor = false) {
    if (action.current) return;
    action.current = true;
    setBusy(true);
    setError("");
    try {
      await task();
      await load();
      if (resetEditor) setEditorVersion((value) => value + 1);
    } catch (err) {
      setError(err.message);
    } finally {
      action.current = false;
      setBusy(false);
    }
  }

  const query = demoId ? `?as=${encodeURIComponent(demoId)}` : "";
  return (
    <main className="booking-page availability-page">
      <header><Link to="/dashboard">MindMatch</Link><Link to={`/bookings${query}`}>Đặt lịch học</Link></header>
      <div className="availability-title"><CalendarDays size={32} /><h1>Lịch rảnh</h1></div>
      <p>Thiết lập lịch hằng tuần và theo dõi các buổi học đã được đặt.</p>
      {demoUI && !currentUser && !demoId && <form onSubmit={(event) => {
        event.preventDefault();
        window.location.assign(`/availability?as=${encodeURIComponent(new FormData(event.currentTarget).get("userId"))}`);
      }}><label>User ID demo <input name="userId" type="number" min="1" required /></label><button>Tiếp tục</button></form>}
      {loading && <p role="status">Đang tải lịch…</p>}
      {error && <p role="alert" className="booking-error">{error}</p>}
      {!loading && !me && (currentUser || demoId) && <button disabled={busy} onClick={() => act(async () => {}, true)}>Thử lại</button>}
      {me?.role === "admin" && <p>Trang lịch rảnh dành cho gia sư và học viên.</p>}
      {me && ["student", "tutor"].includes(me.role) && (
        <>
          <div className="identity-row"><strong>{me.name} · {me.role === "tutor" ? "Gia sư" : "Học viên"}</strong>
            <button className="secondary-button" disabled={busy} onClick={() => act(async () => {}, true)}><RefreshCw size={16} /> Làm mới</button>
          </div>
          <WeeklySchedule key={editorVersion} user={me} request={request} onAction={act} busy={busy} showPublishing={false} />
          <WeekCalendar schedule={me.weeklySchedule} bookings={bookings} user={me} week={week} setWeek={setWeek} />
        </>
      )}
    </main>
  );
}

export default function Availability() {
  const { currentUser } = useAuth();
  const { search } = useLocation();
  const demoUI = import.meta.env.DEV && import.meta.env.VITE_BOOKING_DEMO === "true";
  const demoId = demoUI ? new URLSearchParams(search).get("as") || "" : "";
  return <AvailabilitySession key={demoId ? `demo:${demoId}` : `firebase:${currentUser?.uid}`} currentUser={currentUser} demoId={demoId} demoUI={demoUI} />;
}
