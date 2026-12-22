import React, { useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import { Link } from 'react-router-dom';
import { Bell, BookOpen, ChevronDown, ChevronRight, Eye, Info, KeyRound, Languages, Palette, ShieldCheck, SlidersHorizontal } from 'lucide-react';
import { usePreferences } from '../context/PreferencesContext';
import { version } from '../../package.json';
import AccountLayout, { AccountNotice } from '../components/AccountLayout';
import { useAuth } from '../context/AuthContext';
import { authErrorMessage } from '../lib/account';

export default function Settings() {
  const { currentUser, logout } = useAuth();
  const { preferences, save, ready, failed, retry } = usePreferences();
  const [saving, setSaving] = useState(false);
  async function update(key, value) {
    setSaving(true);
    setError('');
    setMessage('');
    try { await save(key, value); setMessage('Đã lưu tùy chọn.'); }
    catch { setError('Không thể lưu tùy chọn. Vui lòng thử lại.'); }
    finally { setSaving(false); }
  }
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [task, setTask] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function changePassword(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (newPassword !== confirmation) {
      setError('Mật khẩu mới và mật khẩu xác nhận phải giống nhau.');
      return;
    }

    setTask('password');
    try {
      const credential = EmailAuthProvider.credential(currentUser.email, currentPassword);
      try {
        await reauthenticateWithCredential(currentUser, credential);
      } catch (authError) {
        if (['auth/invalid-credential', 'auth/wrong-password', 'auth/invalid-login-credentials'].includes(authError.code)) {
          setError('Mật khẩu hiện tại chưa đúng.');
          return;
        }
        throw authError;
      }
      await updatePassword(currentUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmation('');
      setMessage('Đã đổi mật khẩu.');
    } catch (passwordError) {
      setError(authErrorMessage(passwordError, 'Không thể đổi mật khẩu. Vui lòng thử lại.'));
    } finally {
      setTask('');
    }
  }

  async function handleLogout() {
    setTask('logout');
    setError('');
    setMessage('');
    try {
      await logout();
    } catch (logoutError) {
      setError(authErrorMessage(logoutError, 'Không thể đăng xuất. Vui lòng thử lại.'));
    } finally {
      setTask('');
    }
  }

  return (
    <AccountLayout title="Cài đặt tài khoản">
      <div className="settings space-y-6">
        <section className="space-y-2">
        <h2 className="settings-heading"><ShieldCheck />Tài khoản và bảo mật</h2>
        <section className="account-card flex flex-wrap items-center justify-between gap-4" aria-labelledby="account-email">
          <div className="min-w-0">
            <h2 id="account-email" className="text-sm font-medium text-slate-600">Email đã xác thực</h2>
            <p className="mt-1 break-all font-semibold">{currentUser.email}</p>
          </div>
          <button type="button" className="account-button-secondary" onClick={handleLogout} disabled={Boolean(task)}>
            {task === 'logout' ? 'Đang đăng xuất…' : 'Đăng xuất'}
          </button>
        </section>

        <details className="account-card">
          <summary className="settings-row"><KeyRound />Đổi mật khẩu<ChevronDown className="chevron" /></summary>
          <form className="pt-4" onSubmit={changePassword}>
          <fieldset disabled={Boolean(task)} className="space-y-4">
            <label className="account-label">
              <span>Mật khẩu hiện tại</span>
              <input className="account-field" type="password" autoComplete="current-password"
                value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} required />
            </label>
            <label className="account-label">
              <span>Mật khẩu mới</span>
              <input className="account-field" type="password" autoComplete="new-password" minLength={6}
                value={newPassword} onChange={(event) => setNewPassword(event.target.value)} required />
              <span className="block font-normal text-slate-500">Tối thiểu 6 ký tự.</span>
            </label>
            <label className="account-label">
              <span>Nhập lại mật khẩu mới</span>
              <input className="account-field" type="password" autoComplete="new-password"
                value={confirmation} onChange={(event) => setConfirmation(event.target.value)} required />
            </label>
            <button type="submit" className="account-button">
              {task === 'password' ? 'Đang cập nhật…' : 'Đổi mật khẩu'}
            </button>
          </fieldset>
          </form>
        </details>
        </section>
        <section className="space-y-2">
          <h2 className="settings-heading"><SlidersHorizontal />Tùy chọn cá nhân</h2>
          <fieldset className="account-card divide-y divide-slate-200" disabled={!ready || saving}>
            <label className="settings-row"><Languages />Ngôn ngữ
              <select value={preferences.language} onChange={e => update('language', e.target.value)}>
                <option value="vi">Tiếng Việt</option><option value="en">English</option>
              </select>
            </label>
            <details>
              <summary className="settings-row"><Bell />Thông báo<ChevronDown className="chevron" /></summary>
              {[['messages', 'Tin nhắn'], ['matches', 'Kết nối mới'], ['bookings', 'Đặt lịch']].map(([key, label]) =>
                <label key={key} className="settings-row pl-7">{label}
                  <input type="checkbox" role="switch" checked={preferences[key]} onChange={e => update(key, e.target.checked)} />
                </label>)}
              <Link className="settings-row pl-7" to="/notifications">Xem thông báo<ChevronRight className="chevron" /></Link>
            </details>
            <label className="settings-row"><Eye />Hiển thị trạng thái trực tuyến
              <input type="checkbox" role="switch" checked={preferences.showOnline} onChange={e => update('showOnline', e.target.checked)} />
            </label>
            <label className="settings-row"><Palette />Giao diện
              <select value={preferences.appearance} onChange={e => update('appearance', e.target.value)}>
                <option value="light">Chế độ sáng</option><option value="dark">Chế độ tối</option><option value="system">Hệ thống</option>
              </select>
            </label>
          </fieldset>
          {failed ? <AccountNotice error>Không thể tải tùy chọn. <button onClick={retry}>Thử lại</button></AccountNotice>
            : !ready && <p role="status">Đang tải tùy chọn…</p>}
        </section>
        {error && <AccountNotice error>{error}</AccountNotice>}
        {message && <AccountNotice>{message}</AccountNotice>}
        <section className="space-y-2">
          <h2 className="settings-heading"><BookOpen />Hỗ trợ</h2>
          <div className="account-card divide-y divide-slate-200">
            <Link className="settings-row" to="/help"><BookOpen />Trung tâm trợ giúp<ChevronRight className="chevron" /></Link>
            <details>
              <summary className="settings-row"><Info />Về MindMatch<ChevronDown className="chevron" /></summary>
              <p className="py-2 text-sm">MindMatch kết nối học viên với gia sư để trao đổi và lên lịch học.</p>
              <p className="text-sm text-slate-600">Phiên bản {version}</p>
            </details>
          </div>
        </section>
      </div>
    </AccountLayout>
  );
}
