import React, { useState } from 'react';
import { Routes, Route, Link, useLocation } from 'react-router-dom';
import {
  Compass,
  X,
  ExternalLink,
  Home,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  Layers
} from 'lucide-react';

import RequireAccount from './components/RequireAccount';
import { useAuth } from './context/AuthContext';
import AdminTutorReview from './pages/AdminTutorReview';
import AdminReports from './pages/AdminReports';
import BottomNav from './components/BottomNavigation';
import Landing from './pages/Landing';
import Login from './pages/Login';
import EmailVerification from './pages/EmailVerification';
import Onboarding from './pages/Onboarding';
import MenteePreferences from './pages/MenteePreferences';
import Availability from './pages/Availability';
import Dashboard from './pages/Dashboard';
import Matcher from './pages/Matcher';
import MyMentees from './pages/MyMentees';
import Sessions from './pages/Sessions';
import Messages from './pages/Messages/Messages';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Resources from './pages/Resources';
import Settings from './pages/Settings';
const Help = React.lazy(() => import('./pages/Help'));
import BookingPayment from './pages/BookingPayment';

// Danh mục định tuyến hệ thống để test nhanh
const APP_ROUTES = [
  { path: '/bookings', label: 'Booking & Payment', name: 'Đặt lịch & thanh toán', group: 'Core' },
  { path: '/', label: 'Landing Page', name: 'Trang chủ giới thiệu', group: 'Public' },
  { path: '/login', label: 'Login / Register', name: 'Đăng nhập & Đăng ký', group: 'Auth' },
  { path: '/verify-email', label: 'Email Verification', name: 'Xác thực Email', group: 'Auth' },
  { path: '/onboarding', label: 'Onboarding', name: 'Khởi tạo hồ sơ', group: 'Onboarding' },
  { path: '/preferences', label: 'Mentee Preferences', name: 'Nguyện vọng Mentee', group: 'Onboarding' },
  { path: '/availability', label: 'Mentor Availability', name: 'Cài đặt lịch rảnh', group: 'Matching' },
  { path: '/dashboard', label: 'Dashboard', name: 'Bảng điều khiển chính', group: 'Core' },
  { path: '/matcher', label: 'Smart Matcher', name: 'Ghép đôi Mentor/Mentee', group: 'Matching' },
  { path: '/my-mentees', label: 'My Mentees', name: 'Quản lý học viên', group: 'Mentoring' },
  { path: '/sessions', label: 'Sessions', name: 'Quản lý phiên hướng dẫn', group: 'Mentoring' },
  { path: '/messages', label: 'Messages', name: 'Tin nhắn thời gian thực', group: 'Communication' },
  { path: '/notifications', label: 'Notifications', name: 'Thông báo hệ thống', group: 'Communication' },
  { path: '/profile', label: 'Profile', name: 'Hồ sơ người dùng', group: 'Account' },
  { path: '/resources', label: 'Resources', name: 'Thư viện tài nguyên', group: 'Content' },
  { path: '/settings', label: 'Settings', name: 'Cài đặt bảo mật & tùy chọn', group: 'Account' },
  { path: '/admin/tutors', label: 'Admin Tutors', name: 'Duyệt hồ sơ gia sư', group: 'Admin' },
  { path: '/admin/reports', label: 'Admin Reports', name: 'Khiếu nại & Cấm tài khoản', group: 'Admin' },
  { path: '/help', label: 'Help & FAQ', name: 'Trợ giúp & Hỗ trợ', group: 'Support' },
];

// Component hiển thị khi không tìm thấy trang (404 Not Found)
function NotFoundPage() {
  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-500 mb-5">
          <AlertTriangle className="w-8 h-8" />
        </div>
        <span className="text-xs font-bold text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
          Lỗi 404
        </span>
        <h1 className="text-2xl font-bold text-slate-900 mt-3 mb-2">Trang không tồn tại</h1>
        <p className="text-slate-600 text-sm mb-6 leading-relaxed">
          Đường dẫn bạn đang truy cập không khớp với bất kỳ trang nào trong hệ thống Mindmatch.
        </p>
        <Link
          to="/"
          className="inline-flex items-center justify-center gap-2 w-full px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-sm transition-all shadow-sm"
        >
          <Home className="w-4 h-4" />
          <span>Quay lại Trang chủ</span>
        </Link>
      </div>
    </div>
  );
}

// Menu chuyển trang nhanh
function QuickNavWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const { isAdmin, emailVerified } = useAuth();
  const routes = APP_ROUTES.filter((route) => route.group !== 'Admin' || (isAdmin && emailVerified));

  return (
    <div className={["/", "/help"].includes(location.pathname) ? "relative mx-auto w-fit py-3" : "fixed bottom-20 right-5 z-50"}>
      {/* Menu popup */}
      {isOpen && (
        <div className="mb-3 w-72 sm:w-96 bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[80vh] animate-in fade-in slide-in-from-bottom-4 duration-200">
          <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Layers className="w-4 h-4 text-indigo-400" />
              <span className="text-sm font-bold">Chuyển trang nhanh</span>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition-colors"
              title="Đóng menu"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-2 border-b border-slate-100 bg-slate-50 text-xs text-slate-500 flex items-center justify-between">
            <span>Đang ở: <strong className="text-indigo-600 font-mono">{location.pathname}</strong></span>
            <span className="text-slate-400">{routes.length} trang</span>
          </div>

          <div className="overflow-y-auto divide-y divide-slate-100 p-2 space-y-1">
            {routes.map((route) => {
              const isActive = location.pathname === route.path;
              return (
                <Link
                  key={route.path}
                  to={route.path}
                  onClick={() => setIsOpen(false)}
                  className={`flex items-center justify-between p-2.5 rounded-xl text-xs transition-colors ${isActive
                    ? 'bg-indigo-50 text-indigo-900 font-semibold border border-indigo-100'
                    : 'text-slate-700 hover:bg-slate-50 hover:text-indigo-600'
                    }`}
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-medium flex items-center gap-1.5">
                      {isActive && <CheckCircle2 className="w-3.5 h-3.5 text-indigo-600 flex-shrink-0" />}
                      {route.name}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">{route.path}</span>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-slate-100 text-slate-500 font-medium">
                    {route.group}
                  </span>
                </Link>
              );
            })}
          </div>
        </div>
      )}

      {/* Nút bấm bật/tắt Floating Menu */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2.5 rounded-full bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs shadow-lg hover:shadow-xl transition-all border border-slate-700 group"
        title="Nhấn để mở thanh chuyển trang nhanh"
      >
        <Compass className={`w-4 h-4 text-indigo-400 transition-transform ${isOpen ? 'rotate-90' : 'group-hover:rotate-45'}`} />
        <span>Chuyển trang</span>
        <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
      </button>
    </div>
  );
}

export default function App() {
  const { pathname } = useLocation();
  const landing = pathname === "/";
  return (
    <>
      <Routes>
        <Route element={<RequireAccount backend />}>
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/matcher" element={<Matcher />} />
          <Route path="/my-mentees" element={<MyMentees />} />
          <Route path="/preferences" element={<MenteePreferences />} />
          <Route path="/bookings" element={<BookingPayment />} />
          <Route path="/availability" element={<Availability />} />
          <Route path="/messages" element={<Messages />} />
        </Route>
        <Route path="/" element={<Landing />} />
        <Route path="/login" element={<Login />} />
        <Route element={<RequireAccount verified={false} />}>
          <Route path="/verify-email" element={<EmailVerification />} />
        </Route>
        <Route element={<RequireAccount loadProfile />}>
          <Route path="/onboarding" element={<Onboarding />} />
        </Route>
        <Route path="/sessions" element={<Sessions />} />
        <Route path="/notifications" element={<Notifications />} />
        <Route element={<RequireAccount profile />}>
          <Route path="/profile" element={<Profile />} />
        </Route>
        <Route path="/resources" element={<Resources />} />
        <Route element={<RequireAccount />}>
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route element={<RequireAccount admin />}>
          <Route path="/admin/tutors" element={<AdminTutorReview />} />
        </Route>
        <Route element={<RequireAccount admin backend />}>
          <Route path="/admin/reports" element={<AdminReports />} />
        </Route>
        <Route path="/help" element={<React.Suspense fallback={<p role="status">Đang tải trợ giúp…</p>}><Help /></React.Suspense>} />

        {/* Route fallback cho các đường dẫn không hợp lệ */}
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
      {!landing && pathname !== "/help" && <BottomNav />}
      {/* Thanh Quick Navigation hỗ trợ developer test nhanh các trang */}
      {import.meta.env.DEV && <QuickNavWidget key={landing} />}
    </>
  );
}
