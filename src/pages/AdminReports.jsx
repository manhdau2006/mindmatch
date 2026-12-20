import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ShieldAlert, Ban, CheckCircle2, XCircle, Unlock, Search } from 'lucide-react';
import { useLocation } from 'react-router-dom';
import AccountLayout, { AccountNotice } from '../components/AccountLayout';
import { AccountBannedCard, LoginRequiredCard } from '../components/AuthStateCard';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/chatApi';

const STATUS_LABELS = {
  all: 'Tất cả',
  pending: 'Chờ xử lý',
  resolved: 'Đã xử lý',
  dismissed: 'Đã bác bỏ',
};

const STATUS_BADGE = {
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  resolved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  dismissed: 'bg-slate-100 text-slate-600 border-slate-200',
};

const ROLE_LABELS = {
  student: 'Học viên',
  tutor: 'Gia sư',
  admin: 'Admin',
};

const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });

function ReportCard({ report, onResolve, busy }) {
  const [note, setNote] = useState(report.adminNote || '');
  const isBanned = report.reportedUser?.isBanned;

  return (
    <article className="account-card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-slate-400">#{report.id}</span>
            <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[report.status] || ''}`}>
              {STATUS_LABELS[report.status] || report.status}
            </span>
            {isBanned && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                <Ban size={12} /> Tài khoản đã bị khóa
              </span>
            )}
          </div>
          <h2 className="text-base font-bold text-slate-900">
            Bị báo cáo: {report.reportedUser?.name || `User #${report.reportedUserId}`}{' '}
            <span className="text-xs font-normal text-slate-500">
              ({ROLE_LABELS[report.reportedUser?.role] || report.reportedUser?.role})
            </span>
          </h2>
          <p className="text-xs text-slate-500">
            Người báo cáo: <strong className="text-slate-700">{report.reporter?.name}</strong> ·{' '}
            {dateFormat.format(new Date(report.createdAt))}
          </p>
        </div>
      </div>

      <dl className="grid gap-3 border-y border-slate-100 py-3 text-sm">
        <div>
          <dt className="font-semibold text-slate-800">Lý do khiếu nại</dt>
          <dd className="mt-1 whitespace-pre-wrap text-slate-700">{report.reason}</dd>
        </div>
        {report.evidence && (
          <div>
            <dt className="font-semibold text-slate-800">Bằng chứng</dt>
            <dd className="mt-1 whitespace-pre-wrap break-all text-slate-600 bg-slate-50 rounded-lg p-2.5 text-xs">
              {report.evidence}
            </dd>
          </div>
        )}
        {report.status !== 'pending' && report.adminNote && (
          <div>
            <dt className="font-semibold text-slate-800">Ghi chú của Admin</dt>
            <dd className="mt-1 whitespace-pre-wrap text-slate-700">{report.adminNote}</dd>
          </div>
        )}
      </dl>

      {report.status === 'pending' && (
        <div className="space-y-3">
          <label className="account-label">
            <span>Ghi chú xử lý (tùy chọn)</span>
            <input
              type="text"
              className="account-field"
              maxLength={500}
              placeholder="Ví dụ: Đã xác minh vi phạm quy tắc cộng đồng..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
              disabled={busy}
            />
          </label>
          <div className="flex flex-wrap gap-2">
            {report.reportedUser?.role !== 'admin' && !isBanned && (
              <button
                type="button"
                disabled={busy}
                onClick={() => onResolve(report.id, { status: 'resolved', banUser: true, adminNote: note.trim() || undefined })}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                <Ban size={14} /> Xử lý & Cấm tài khoản
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => onResolve(report.id, { status: 'resolved', banUser: false, adminNote: note.trim() || undefined })}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <CheckCircle2 size={14} /> Đánh dấu đã xử lý
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => onResolve(report.id, { status: 'dismissed', banUser: false, adminNote: note.trim() || undefined })}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
            >
              <XCircle size={14} /> Bác bỏ
            </button>
          </div>
        </div>
      )}
    </article>
  );
}

export default function AdminReports() {
  const { currentUser } = useAuth();
  const { search } = useLocation();
  const demo = import.meta.env.VITE_BOOKING_DEMO === 'true';
  const requested = new URLSearchParams(search).get('as');
  const demoId = demo || (import.meta.env.DEV && !currentUser && requested)
    ? Number(requested) || null
    : null;

  const auth = useMemo(
    () => (demoId ? { userId: demoId } : currentUser ? { getToken: () => currentUser.getIdToken() } : null),
    [demoId, currentUser],
  );

  const [tab, setTab] = useState('reports');
  const [filter, setFilter] = useState('pending');
  const [reports, setReports] = useState([]);
  const [users, setUsers] = useState([]);
  const [userQuery, setUserQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAll = useCallback(async () => {
    if (!auth) return;
    setLoading(true);
    setError('');
    try {
      const qs = filter !== 'all' ? `?status=${filter}` : '';
      const [reportList, userList] = await Promise.all([
        apiFetch(`/api/reports${qs}`, { auth }),
        apiFetch('/api/admin/users', { auth }),
      ]);
      setReports(reportList);
      setUsers(userList);
    } catch (err) {
      setError(err.message || 'Không tải được dữ liệu quản trị.');
    } finally {
      setLoading(false);
    }
  }, [auth, filter]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  async function handleResolveReport(reportId, payload) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiFetch(`/api/reports/${reportId}`, {
        auth,
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      setNotice(
        payload.banUser
          ? 'Đã xử lý khiếu nại và khóa tài khoản vi phạm.'
          : payload.status === 'resolved'
            ? 'Đã đánh dấu xử lý khiếu nại.'
            : 'Đã bác bỏ khiếu nại.',
      );
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function handleToggleBan(user) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const nextBanned = !user.isBanned;
      await apiFetch(`/api/admin/users/${user.id}/ban`, {
        auth,
        method: 'PATCH',
        body: JSON.stringify({ isBanned: nextBanned }),
      });
      setNotice(nextBanned ? `Đã khóa tài khoản ${user.name}.` : `Đã mở khóa tài khoản ${user.name}.`);
      await loadAll();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const filteredUsers = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) => u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q),
    );
  }, [users, userQuery]);

  if (!auth) {
    return (
      <LoginRequiredCard
        title="Đăng nhập Admin để tiếp tục"
        description="Vui lòng đăng nhập tài khoản quản trị viên (hoặc mở ?as=<adminId> trong chế độ demo) để quản lý khiếu nại."
      />
    );
  }

  if (error && (error.toLowerCase().includes('khoá') || error.toLowerCase().includes('khóa'))) {
    return <AccountBannedCard message={error} />;
  }

  return (
    <AccountLayout
      title="Quản lý khiếu nại & Tài khoản"
      description="Tiếp nhận báo cáo vi phạm từ người dùng và khóa/mở khóa tài khoản."
      wide
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => { setTab('reports'); setNotice(''); }}
              className={tab === 'reports' ? 'account-button' : 'account-button-secondary'}
            >
              <ShieldAlert size={16} /> Khiếu nại ({reports.length})
            </button>
            <button
              type="button"
              onClick={() => { setTab('users'); setNotice(''); }}
              className={tab === 'users' ? 'account-button' : 'account-button-secondary'}
            >
              <Ban size={16} /> Tài khoản ({users.length})
            </button>
          </div>
          <button type="button" className="account-button-secondary" onClick={loadAll} disabled={loading || busy}>
            Làm mới
          </button>
        </div>

        {error && <AccountNotice error>{error}</AccountNotice>}
        {notice && <AccountNotice>{notice}</AccountNotice>}

        {tab === 'reports' && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc trạng thái khiếu nại">
              {Object.entries(STATUS_LABELS).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={filter === key}
                  onClick={() => setFilter(key)}
                  className={filter === key ? 'account-button' : 'account-button-secondary'}
                >
                  {label}
                </button>
              ))}
            </div>

            {loading ? (
              <p className="account-card text-sm text-slate-500">Đang tải danh sách khiếu nại...</p>
            ) : reports.length === 0 ? (
              <p className="account-card text-sm text-slate-500">Không có khiếu nại nào trong mục này.</p>
            ) : (
              reports.map((report) => (
                <ReportCard key={report.id} report={report} onResolve={handleResolveReport} busy={busy} />
              ))
            )}
          </div>
        )}

        {tab === 'users' && (
          <div className="space-y-4">
            <div className="relative">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                className="account-field pl-10"
                placeholder="Tìm theo tên hoặc email người dùng..."
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
              />
            </div>

            {loading ? (
              <p className="account-card text-sm text-slate-500">Đang tải danh sách người dùng...</p>
            ) : (
              <div className="account-card overflow-x-auto p-0">
                <table className="w-full text-left text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Người dùng</th>
                      <th className="px-4 py-3">Vai trò</th>
                      <th className="px-4 py-3">Bị báo cáo</th>
                      <th className="px-4 py-3">Trạng thái</th>
                      <th className="px-4 py-3 text-right">Hành động</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredUsers.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-900">{u.name}</div>
                          <div className="text-xs text-slate-500">{u.email}</div>
                        </td>
                        <td className="px-4 py-3 text-xs font-medium text-slate-700">
                          {ROLE_LABELS[u.role] || u.role}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-600">
                          {u._count?.reportsReceived ?? 0} lượt
                        </td>
                        <td className="px-4 py-3">
                          {u.isBanned ? (
                            <span className="inline-flex items-center rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                              Đã khóa
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                              Hoạt động
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {u.role === 'admin' ? (
                            <span className="text-xs text-slate-400">—</span>
                          ) : u.isBanned ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleBan(u)}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-60"
                            >
                              <Unlock size={13} /> Mở khóa
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleToggleBan(u)}
                              className="inline-flex items-center gap-1 rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                            >
                              <Ban size={13} /> Cấm tài khoản
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </AccountLayout>
  );
}
