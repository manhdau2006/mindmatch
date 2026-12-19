import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { getIdToken, reload, sendEmailVerification } from 'firebase/auth';
import AccountLayout, { AccountNotice } from '../components/AccountLayout';
import { useAuth } from '../context/AuthContext';
import { authErrorMessage, getAccountPath } from '../lib/account';
import { useEmulators } from '../lib/firebase';

const verificationDelivery = useEmulators ? {
  instructions: 'Mở liên kết xác thực trong terminal chạy Firebase Emulator, sau đó quay lại đây để tiếp tục.',
  tip: 'Bạn cũng có thể tìm địa chỉ email này trong tệp firebase-debug.log để lấy liên kết.',
  success: 'Đã tạo liên kết xác thực.',
  failure: 'Không thể tạo liên kết xác thực. Vui lòng thử lại.',
  retry: 'Tạo lại liên kết',
  working: 'Đang tạo liên kết…',
} : {
  instructions: 'Mở liên kết xác thực trong hộp thư, sau đó quay lại đây để tiếp tục.',
  tip: 'Bạn cũng có thể kiểm tra thư mục thư rác.',
  success: 'Đã gửi email xác thực. Vui lòng kiểm tra hộp thư.',
  failure: 'Không thể gửi email xác thực. Vui lòng thử lại.',
  retry: 'Gửi lại email',
  working: 'Đang gửi…',
};

export default function EmailVerification() {
  const session = useAuth();
  const { currentUser, emailVerified, logout, profileLoading, isAdmin } = session;
  const { state } = useLocation();
  const [task, setTask] = useState('');
  const [message, setMessage] = useState(state?.sent ? verificationDelivery.success : '');
  const [error, setError] = useState(state?.sendFailed ? verificationDelivery.failure : '');
  const checking = useRef(false);

  const checkVerification = useCallback(async (showResult) => {
    if (checking.current || emailVerified) return;
    checking.current = true;
    if (showResult) {
      setTask('check');
      setError('');
      setMessage('');
    }

    try {
      await reload(currentUser);
      if (currentUser.emailVerified) {
        await getIdToken(currentUser, true);
      } else if (showResult) {
        setMessage('Email đang chờ xác thực. Hãy mở liên kết rồi kiểm tra lại.');
      }
    } catch (checkError) {
      if (showResult) setError(authErrorMessage(checkError, 'Không thể kiểm tra trạng thái xác thực.'));
    } finally {
      if (showResult) setTask('');
      checking.current = false;
    }
  }, [currentUser, emailVerified]);

  useEffect(() => {
    const onFocus = () => { void checkVerification(false); };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [checkVerification]);

  if (emailVerified) {
    if (profileLoading && !isAdmin && !state?.from) return <AccountLayout title="Đang tải hồ sơ" />;
    return <Navigate to={state?.from || getAccountPath(session)} replace />;
  }

  async function resend() {
    setTask('send');
    setMessage('');
    setError('');
    try {
      await sendEmailVerification(currentUser);
      setMessage(verificationDelivery.success);
    } catch (sendError) {
      setError(authErrorMessage(sendError, verificationDelivery.failure));
    } finally {
      setTask('');
    }
  }

  async function handleLogout() {
    setTask('logout');
    setError('');
    try {
      await logout();
    } catch (logoutError) {
      setError(authErrorMessage(logoutError, 'Không thể đăng xuất. Vui lòng thử lại.'));
    } finally {
      setTask('');
    }
  }

  return (
    <AccountLayout title="Xác thực email" description={verificationDelivery.instructions}>
      <div className="account-card space-y-5">
        <div>
          <p className="break-all text-base font-semibold">{currentUser.email}</p>
          <p className="mt-1 text-sm text-slate-600">{verificationDelivery.tip}</p>
        </div>
        {error && <AccountNotice error>{error}</AccountNotice>}
        {message && <AccountNotice>{message}</AccountNotice>}
        <div className="flex flex-wrap gap-2">
          <button type="button" className="account-button" onClick={() => checkVerification(true)} disabled={Boolean(task)}>
            {task === 'check' ? 'Đang kiểm tra…' : 'Tôi đã xác thực'}
          </button>
          <button type="button" className="account-button-secondary" onClick={resend} disabled={Boolean(task)}>
            {task === 'send' ? verificationDelivery.working : verificationDelivery.retry}
          </button>
        </div>
        <button type="button" className="text-sm font-semibold text-indigo-700" onClick={handleLogout} disabled={Boolean(task)}>
          Đăng xuất
        </button>
      </div>
    </AccountLayout>
  );
}
