import React, { useEffect, useMemo, useState } from 'react';
import { AccountNotice } from './AccountLayout';
import MatchingSchedule from './MatchingSchedule';
import { apiFetch } from '../lib/chatApi';
import { LEVEL_OPTIONS, MODE_OPTIONS } from '../lib/matchingApi';

const endpoint = '/api/matching/tutor-profile';

function TagField({ label, items, onChange, limit }) {
  const [draft, setDraft] = useState('');
  function add() {
    const tag = draft.trim();
    if (tag && !items.includes(tag) && items.length < limit) onChange([...items, tag]);
    setDraft('');
  }
  return (
    <div className="space-y-2">
      <label className="account-label">{label}
        <input className="account-field" value={draft} maxLength={60} disabled={items.length >= limit}
          placeholder="Nhập rồi nhấn Enter để thêm" onChange={e => setDraft(e.target.value)}
          onBlur={add} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); add(); } }} />
      </label>
      <div className="flex flex-wrap gap-2">
        {items.map(tag => <button key={tag} type="button" className="account-button-secondary"
          aria-label={`Xóa ${tag}`} onClick={() => onChange(items.filter(v => v !== tag))}>{tag} ×</button>)}
      </div>
    </div>
  );
}

export default function TutorMatchingForm({ user }) {
  const auth = useMemo(() => ({ getToken: () => user.getIdToken() }), [user]);
  const [profile, setProfile] = useState(null);
  const [changes, setChanges] = useState({});
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    let active = true;
    setError('');
    apiFetch(endpoint, { auth }).then(data => { if (active) setProfile(data); })
      .catch(err => { if (active) setError(err.message || 'Không thể tải thông tin ghép đôi.'); });
    return () => { active = false; };
  }, [auth, attempt]);

  const form = { ...profile, ...changes };
  function change(field, value) {
    setChanges(previous => ({ ...previous, [field]: value }));
    setMessage('');
  }
  async function save(e) {
    e.preventDefault();
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const saved = await apiFetch(endpoint, { auth, method: 'PATCH', body: JSON.stringify(changes) });
      setProfile(prev => ({ ...prev, ...saved }));
      setChanges({});
      setMessage('Đã lưu thông tin ghép đôi.');
    } catch (err) { setError(err.message || 'Không thể lưu thông tin ghép đôi.'); }
    finally { setSaving(false); }
  }

  return (
    <div className="space-y-4">
      {error && <AccountNotice error>{error}</AccountNotice>}
      {!profile ? (error ? <button className="account-button-secondary" onClick={() => setAttempt(n => n + 1)}>Thử lại</button>
        : <p role="status">Đang tải thông tin ghép đôi…</p>) : <>
        <form onSubmit={save}>
          <fieldset disabled={saving} className="grid gap-4 sm:grid-cols-2">
            <TagField label="Môn giảng dạy" items={form.subjects} limit={15} onChange={v => change('subjects', v)} />
            <TagField label="Ngôn ngữ giảng dạy" items={form.languages} limit={6} onChange={v => change('languages', v)} />
            {[['hourlyRate', 'Học phí mỗi giờ (VND)', 10000000], ['experienceYears', 'Số năm giảng dạy', 80]].map(([key, label, max]) =>
              <label key={key} className="account-label">{label}
                <input className="account-field" type="number" min="0" max={max} step="1" value={form[key] ?? ''}
                  onChange={e => change(key, e.target.value === '' ? null : Number(e.target.value))} />
              </label>)}
            <label className="account-label">Hình thức giảng dạy
              <select className="account-field" value={form.teachingMode ?? ''} onChange={e => change('teachingMode', e.target.value || null)}>
                <option value="">Chưa chọn</option>
                {MODE_OPTIONS.filter(o => o.value !== 'any').map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </label>
            <label className="account-label">Khu vực / Thành phố
              <input className="account-field" maxLength={80} value={form.location ?? ''} onChange={e => change('location', e.target.value)} />
            </label>
            <fieldset className="sm:col-span-2">
              <legend className="account-label">Trình độ học viên có thể dạy</legend>
              <div className="flex flex-wrap gap-4">{LEVEL_OPTIONS.map(o =>
                <label key={o.value}><input type="checkbox" checked={form.levels.includes(o.value)}
                  onChange={e => change('levels', e.target.checked ? [...form.levels, o.value] : form.levels.filter(v => v !== o.value))} /> {o.label}</label>)}</div>
            </fieldset>
            <button type="submit" className="account-button justify-self-start" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu thông tin ghép đôi'}</button>
          </fieldset>
        </form>
        {message && <AccountNotice>{message}</AccountNotice>}
        <MatchingSchedule auth={auth} role="tutor" schedule={profile.weeklySchedule} legacySlots={profile.availableSlots}
          onSaved={weeklySchedule => setProfile(prev => ({ ...prev, weeklySchedule }))} />
      </>}
    </div>
  );
}
