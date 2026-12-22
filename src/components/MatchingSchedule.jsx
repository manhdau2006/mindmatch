import React, { useState } from 'react';
import WeeklySchedule from './WeeklySchedule';
import { apiFetch } from '../lib/chatApi';
import { formatSlotLabel } from '../lib/matchingApi';
import '../pages/BookingPayment.css';

export default function MatchingSchedule({ auth, role, schedule, legacySlots = [], onSaved }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function request(path, method, body) {
    const saved = await apiFetch(`/api/bookings${path}`, { auth, method, body: JSON.stringify(body) });
    onSaved(saved);
    return saved;
  }
  async function act(task) {
    setBusy(true);
    setError('');
    try { await task(); }
    catch (err) { setError(err.message || 'Không thể lưu lịch tuần.'); }
    finally { setBusy(false); }
  }
  return (
    <div className="booking-page" style={{ padding: 0 }}>
      {!schedule && legacySlots.length > 0 && (
        <p>Khung giờ ghép đôi đã lưu: {legacySlots.map(formatSlotLabel).join(', ')}. Lịch tuần mới sẽ thay thế các khung giờ này.</p>
      )}
      <WeeklySchedule user={{ role, weeklySchedule: schedule }} request={request}
        onAction={act} busy={busy} showPublishing={false} />
      {error && <p role="alert" className="booking-error">{error}</p>}
    </div>
  );
}
