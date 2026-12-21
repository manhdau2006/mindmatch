import React, { useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import AccountLayout, { AccountNotice } from './AccountLayout';
import { useAuth } from '../context/AuthContext';
import { authErrorMessage } from '../lib/account';
import { useEmulators } from '../lib/firebase';

function SessionRecovery({ error, logout }) {
  const [signingOut, setSigningOut] = useState(false);
  const [logoutFailed, setLogoutFailed] = useState(false);
  const message = useEmulators && error.code === 'auth/network-request-failed'
    ? 'Không kết nối được Firebase Emulator. Hãy khởi động Emulator rồi thử lại.'
    : authErrorMessage(error, 'Hãy thử lại hoặc đăng nhập lại để bắt đầu phiên mới.');

  async function startNewSession() {
    setSigningOut(true);
    setLogoutFailed(false);
    try {
      await logout();
    } catch {
      setLogoutFailed(true);
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <AccountLayout title="Không thể kiểm tra phiên đăng nhập">
      <div className="account-card space-y-4">
        <AccountNotice error>{logoutFailed ? 'Không thể kết thúc phiên hiện tại. Vui lòng thử lại.' : message}</AccountNotice>
        <div className="flex flex-wrap gap-2">
          <button className="account-button" type="button" disabled={signingOut} onClick={() => window.location.reload()}>
            Thử lại
          </button>
          <button className="account-button-secondary" type="button" disabled={signingOut} onClick={startNewSession}>
            {signingOut ? 'Đang đăng xuất…' : 'Đăng nhập lại'}
          </button>
        </div>
      </div>
    </AccountLayout>
  );
}

export default function RequireAccount({ verified = true, backend = false, profile = backend, loadProfile = profile, admin = false }) {
  const location = useLocation();
  const session = useAuth();
  const { currentUser, emailVerified, isAdmin, userProfile, profileLoading, profileError, retryProfile } = session;
  const from = location.pathname === '/verify-email'
    ? location.state?.from
    : location.pathname;

  if (backend && import.meta.env.DEV) {
    const demo = import.meta.env.VITE_BOOKING_DEMO === 'true';
    const as = new URLSearchParams(location.search).get('as');
    if (demo && ['/messages', '/bookings', '/availability'].includes(location.pathname)) return <Outlet />;
    if (!currentUser && as && ['/messages', '/admin/reports'].includes(location.pathname)) return <Outlet />;
  }

  if (!currentUser) return <Navigate to="/login" state={{ from }} replace />;

  if (session.checkingSession) {
    return <AccountLayout title="Đang kiểm tra phiên đăng nhập" />;
  }
  if (session.authError) {
    return <SessionRecovery error={session.authError} logout={session.logout} />;
  }
  if (verified && !emailVerified) {
    return <Navigate to="/verify-email" state={{ from }} replace />;
  }
  if (admin && !isAdmin) {
    return (
      <AccountLayout title="Trang dành cho Admin" description="Bạn cần quyền quản trị để duyệt hồ sơ gia sư.">
        <Link className="account-button-secondary" to="/profile">Về hồ sơ của tôi</Link>
      </AccountLayout>
    );
  }
  if (loadProfile && profileLoading) return <AccountLayout title="Đang tải hồ sơ" />;
  if (loadProfile && profileError) {
    return (
      <AccountLayout title="Không thể tải hồ sơ">
        <div className="account-card space-y-4">
          <AccountNotice error>Kiểm tra kết nối và cấu hình Firestore rồi thử lại.</AccountNotice>
          <button className="account-button-secondary" type="button" onClick={retryProfile}>Thử lại</button>
        </div>
      </AccountLayout>
    );
  }
  if (profile && !userProfile?.onboardingComplete) {
    return <Navigate to="/onboarding" replace />;
  }

  if (backend && session.provisioning) return <AccountLayout title="Đang đồng bộ tài khoản" />;
  if (backend && session.provisionError) {
    return (
      <AccountLayout title="Không thể đồng bộ tài khoản">
        <AccountNotice error>{session.provisionError.message}</AccountNotice>
        <button className="account-button" onClick={session.retryProvision}>Thử lại</button>
        <Link className="account-button-secondary" to="/profile">Về hồ sơ</Link>
      </AccountLayout>
    );
  }
  return <Outlet />;
}
