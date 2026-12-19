import React, { useState } from 'react';
import { EmailAuthProvider, reauthenticateWithCredential, updatePassword } from 'firebase/auth';
import AccountLayout, { AccountNotice } from '../components/AccountLayout';
import { useAuth } from '../context/AuthContext';
import { authErrorMessage } from '../lib/account';

export default function Settings() {
  const { currentUser, logout } = useAuth();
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
      <div className="space-y-4">
        <section className="account-card flex flex-wrap items-center justify-between gap-4" aria-labelledby="account-email">
          <div className="min-w-0">
            <h2 id="account-email" className="text-sm font-medium text-slate-600">Email đã xác thực</h2>
            <p className="mt-1 break-all font-semibold">{currentUser.email}</p>
          </div>
          <button type="button" className="account-button-secondary" onClick={handleLogout} disabled={Boolean(task)}>
            {task === 'logout' ? 'Đang đăng xuất…' : 'Đăng xuất'}
          </button>
        </section>
        {error && <AccountNotice error>{error}</AccountNotice>}
        {message && <AccountNotice>{message}</AccountNotice>}
        <form className="account-card" onSubmit={changePassword}>
          <h2 className="mb-4 font-semibold">Đổi mật khẩu</h2>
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
      </div>
    </AccountLayout>
  );
}
