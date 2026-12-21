import React from 'react';
import { Link } from 'react-router-dom';
import { Ban, LogIn, AlertCircle, Home, HelpCircle, RotateCw } from 'lucide-react';

export function LoginRequiredCard({
  title = 'Đăng nhập để tiếp tục',
  description = 'Vui lòng đăng nhập tài khoản MindMatch để xem danh sách hội thoại và nhắn tin.',
}) {
  return (
    <div className="min-h-[calc(100vh-76px)] bg-slate-50 flex items-center justify-center p-4 pb-24">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 mb-5">
          <LogIn className="w-8 h-8" />
        </div>
        <span className="text-xs font-bold text-indigo-600 bg-indigo-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
          Yêu cầu xác thực
        </span>
        <h1 className="text-2xl font-bold text-slate-900 mt-3 mb-2">{title}</h1>
        <p className="text-slate-600 text-sm mb-6 leading-relaxed">{description}</p>
        <div className="flex flex-col sm:flex-row gap-2.5">
          <Link
            to="/login"
            className="inline-flex flex-1 items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-colors shadow-sm"
          >
            <LogIn className="w-4 h-4" />
            <span>Đăng nhập ngay</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-sm transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Trang chủ</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function AccountBannedCard({ message = 'Tài khoản của bạn đã bị khóa.' }) {
  return (
    <div className="min-h-[calc(100vh-76px)] bg-slate-50 flex items-center justify-center p-4 pb-24">
      <div className="max-w-md w-full bg-white rounded-2xl border border-rose-200 shadow-sm p-8 text-center">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-rose-50 border border-rose-100 flex items-center justify-center text-rose-600 mb-5">
          <Ban className="w-8 h-8" />
        </div>
        <span className="text-xs font-bold text-rose-700 bg-rose-50 px-2.5 py-1 rounded-full uppercase tracking-wider">
          Tài khoản bị khóa
        </span>
        <h1 className="text-2xl font-bold text-slate-900 mt-3 mb-2">Tài khoản đã bị khóa</h1>
        <p className="text-slate-600 text-sm mb-3 leading-relaxed">
          Tài khoản này hiện không thể tiếp tục sử dụng tính năng nhắn tin do vi phạm quy định cộng đồng hoặc đang bị quản trị viên tạm khóa.
        </p>
        {message && (
          <div className="rounded-xl bg-rose-50 border border-rose-100 px-3.5 py-2.5 text-xs text-rose-800 mb-6">
            Chi tiết: {message}
          </div>
        )}
        <div className="flex flex-col sm:flex-row gap-2.5">
          <Link
            to="/help"
            className="inline-flex flex-1 items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm transition-colors"
          >
            <HelpCircle className="w-4 h-4" />
            <span>Liên hệ hỗ trợ</span>
          </Link>
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-sm transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Trang chủ</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function SessionStatusCard({ error, onRetry }) {
  if (!error) {
    return (
      <div className="min-h-[calc(100vh-76px)] bg-slate-50 flex items-center justify-center p-4 pb-24">
        <div className="max-w-sm w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
          <div className="w-10 h-10 mx-auto mb-4 rounded-full border-4 border-indigo-600 border-t-transparent animate-spin" />
          <p className="text-sm font-medium text-slate-700">Đang xác thực tài khoản...</p>
        </div>
      </div>
    );
  }

  const normalized = error.toLowerCase();
  if (normalized.includes('khoá') || normalized.includes('khóa') || normalized.includes('banned')) {
    return <AccountBannedCard message={error} />;
  }

  return (
    <div className="min-h-[calc(100vh-76px)] bg-slate-50 flex items-center justify-center p-4 pb-24">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-8 text-center">
        <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 border border-amber-100 flex items-center justify-center text-amber-600 mb-5">
          <AlertCircle className="w-8 h-8" />
        </div>
        <h1 className="text-xl font-bold text-slate-900 mb-2">Không thể kết nối phiên chat</h1>
        <p className="text-slate-600 text-sm mb-6 leading-relaxed">{error}</p>
        <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm transition-colors"
            >
              <RotateCw className="w-4 h-4" />
              <span>Thử lại</span>
            </button>
          )}
          <Link
            to="/"
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 font-medium text-sm transition-colors"
          >
            <Home className="w-4 h-4" />
            <span>Trang chủ</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
