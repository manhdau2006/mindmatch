import React, { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { sendEmailVerification, sendPasswordResetEmail } from 'firebase/auth';
import AccountLayout, { AccountNotice } from '../components/AccountLayout';
import { useAuth } from '../context/AuthContext';
import { authErrorMessage, getAccountPath } from '../lib/account';
import { auth, firebaseConfigured } from '../lib/firebase';

const titles = { login: 'Đăng nhập', register: 'Tạo tài khoản', reset: 'Đặt lại mật khẩu' };

export default function Login() {
  const session = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [mode, setMode] = useState(() => location.state?.mode === 'register' ? 'register' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const from = location.state?.from;

  if (!busy && session.currentUser) {
    if (session.checkingSession || (session.profileLoading && !session.isAdmin && !from)) {
      return <AccountLayout title="Đang đăng nhập" />;
    }
    if (session.emailVerified && from) return <Navigate to={from} replace />;
    return <Navigate to={getAccountPath(session)} state={{ from }} replace />;
  }

  function switchMode(nextMode) {
    setMode(nextMode);
    setPassword('');
    setError('');
    setMessage('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    setBusy(true);

    try {
      if (mode === 'register') {
        const { user } = await session.register(email.trim(), password);
        try {
          await sendEmailVerification(user);
          navigate('/verify-email', { replace: true, state: { from, sent: true } });
        } catch {
          navigate('/verify-email', { replace: true, state: { from, sendFailed: true } });
        }
      } else if (mode === 'reset') {
        try {
          await sendPasswordResetEmail(auth, email.trim());
        } catch (sendError) {
          if (sendError.code !== 'auth/user-not-found') throw sendError;
        }
        setMessage('Nếu email này đã đăng ký, bạn sẽ nhận được liên kết đặt lại mật khẩu.');
      } else {
        await session.login(email.trim(), password);
      }
    } catch (submitError) {
      setError(authErrorMessage(submitError, 'Không thể thực hiện yêu cầu. Vui lòng thử lại.'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountLayout title={titles[mode]} description={mode === 'reset'
      ? 'Nhập email tài khoản để nhận liên kết đặt lại mật khẩu.'
      : 'Sử dụng địa chỉ email của bạn để truy cập Mind Match.'}
    >
      <div className="account-card space-y-5">
        {!firebaseConfigured && (
          <AccountNotice error>Cần cấu hình Firebase trong tệp .env trước khi đăng nhập hoặc đăng ký.</AccountNotice>
        )}
        <form className="space-y-4" onSubmit={handleSubmit}>
          <label className="account-label">
            <span>Email</span>
            <input className="account-field" type="email" autoComplete="email" value={email}
              onChange={(event) => setEmail(event.target.value)} disabled={busy} required />
          </label>
          {mode !== 'reset' && (
            <label className="account-label">
              <span>Mật khẩu</span>
              <input className="account-field" type="password"
                autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                minLength={mode === 'register' ? 6 : undefined} value={password}
                onChange={(event) => setPassword(event.target.value)} disabled={busy} required />
              {mode === 'register' && <span className="block font-normal text-slate-500">Tối thiểu 6 ký tự.</span>}
            </label>
          )}
          {error && <AccountNotice error>{error}</AccountNotice>}
          {message && <AccountNotice>{message}</AccountNotice>}
          <button type="submit" className="account-button w-full" disabled={busy || !firebaseConfigured}>
            {busy ? 'Đang xử lý…' : mode === 'reset' ? 'Gửi liên kết đặt lại' : titles[mode]}
          </button>
        </form>
        <div className="flex flex-wrap justify-between gap-3 border-t border-slate-100 pt-4 text-sm font-semibold text-indigo-700">
          {mode !== 'login' && (
            <button type="button" onClick={() => switchMode('login')} disabled={busy}>Quay lại đăng nhập</button>
          )}
          {mode === 'login' && (
            <>
              <button type="button" onClick={() => switchMode('register')} disabled={busy}>Tạo tài khoản</button>
              <button type="button" onClick={() => switchMode('reset')} disabled={busy}>Quên mật khẩu?</button>
            </>
          )}
        </div>
      </div>
      <Link className="mt-5 inline-block text-sm font-semibold text-slate-600 hover:text-indigo-700" to="/">
        Về trang chủ
      </Link>
    </AccountLayout>
  );
}
