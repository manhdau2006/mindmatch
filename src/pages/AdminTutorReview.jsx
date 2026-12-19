import React, { useEffect, useState } from 'react';
import { collection, onSnapshot, query, where } from 'firebase/firestore';
import AccountLayout, { AccountNotice } from '../components/AccountLayout';
import ReviewStatus from '../components/ReviewStatus';
import { useAuth } from '../context/AuthContext';
import { profileSkills, reviewStatuses, reviewTutorApplication } from '../lib/account';
import { db } from '../lib/firebase';

const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium', timeStyle: 'short' });

function ApplicationCard({ application, reviewerUid, onReviewed }) {
  const [rejecting, setRejecting] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const { profile, status, submittedAt, reviewedAt, reviewNote } = application;

  async function decide(decision) {
    const note = decision === 'rejected' ? reason.trim() : '';
    if (decision === 'rejected' && !note) {
      setError('Vui lòng nhập lý do từ chối.');
      return;
    }

    setError('');
    setBusy(true);
    try {
      await reviewTutorApplication(application, reviewerUid, decision, note);
      onReviewed(decision === 'approved' ? 'Đã duyệt hồ sơ gia sư.' : 'Đã từ chối hồ sơ gia sư.');
    } catch (reviewError) {
      setError(reviewError.code ? 'Không thể lưu kết quả. Vui lòng thử lại.' : reviewError.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="account-card space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-lg font-semibold">{profile.fullName}</h2>
          <p className="mt-1 break-all text-sm text-slate-600">{profile.email}</p>
        </div>
        <ReviewStatus status={status} />
      </div>
      <dl className="grid gap-4 border-y border-slate-100 py-4 text-sm sm:grid-cols-2">
        <div>
          <dt className="font-semibold">Môn dạy hoặc kỹ năng</dt>
          <dd className="mt-1 break-words text-slate-700">{profileSkills(profile.skills).join(', ')}</dd>
        </div>
        <div>
          <dt className="font-semibold">Thời điểm gửi</dt>
          <dd className="mt-1 text-slate-700">{submittedAt && dateFormat.format(submittedAt.toDate())}</dd>
        </div>
        <div>
          <dt className="font-semibold">Giới thiệu bản thân</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words text-slate-700">{profile.bio}</dd>
        </div>
        <div>
          <dt className="font-semibold">Kinh nghiệm giảng dạy</dt>
          <dd className="mt-1 whitespace-pre-wrap break-words text-slate-700">{profile.experience}</dd>
        </div>
        {reviewedAt && (
          <div>
            <dt className="font-semibold">Thời điểm xử lý</dt>
            <dd className="mt-1 text-slate-700">{dateFormat.format(reviewedAt.toDate())}</dd>
          </div>
        )}
        {reviewNote && (
          <div>
            <dt className="font-semibold">Lý do từ chối</dt>
            <dd className="mt-1 whitespace-pre-wrap break-words text-slate-700">{reviewNote}</dd>
          </div>
        )}
      </dl>
      {error && <AccountNotice error>{error}</AccountNotice>}
      {status === 'pending' && application.id === reviewerUid && (
        <AccountNotice>Hồ sơ của bạn cần một quản trị viên khác duyệt.</AccountNotice>
      )}
      {status === 'pending' && application.id !== reviewerUid && (rejecting ? (
        <form className="space-y-3" onSubmit={(event) => {
          event.preventDefault();
          void decide('rejected');
        }}>
          <label className="account-label">
            <span>Lý do từ chối</span>
            <textarea className="account-field resize-y" rows={3} value={reason}
              onChange={(event) => setReason(event.target.value)} maxLength={500} disabled={busy} required />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" className="account-button bg-rose-700 hover:bg-rose-800" disabled={busy}>
              {busy ? 'Đang lưu…' : 'Xác nhận từ chối'}
            </button>
            <button type="button" className="account-button-secondary" disabled={busy} onClick={() => {
              setRejecting(false);
              setError('');
            }}>Quay lại</button>
          </div>
        </form>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button type="button" className="account-button" disabled={busy} onClick={() => decide('approved')}>
            {busy ? 'Đang duyệt…' : 'Duyệt hồ sơ'}
          </button>
          <button type="button" className="account-button-secondary" disabled={busy} onClick={() => {
            setRejecting(true);
            setError('');
          }}>Từ chối</button>
        </div>
      ))}
    </article>
  );
}

function ApplicationList({ filter, reviewerUid, onReviewed }) {
  const [applications, setApplications] = useState(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const applicationsQuery = query(collection(db, 'tutorApplications'), where('status', '==', filter));
    return onSnapshot(applicationsQuery, (snapshot) => {
      const result = snapshot.docs.map((entry) => ({ ...entry.data(), id: entry.id }));
      result.sort((first, second) => (second.submittedAt?.toMillis() ?? 0) - (first.submittedAt?.toMillis() ?? 0));
      setApplications(result);
    }, () => setError(true));
  }, [filter, attempt]);

  if (error) {
    return (
      <div className="account-card space-y-3">
        <AccountNotice error>Không thể tải danh sách hồ sơ.</AccountNotice>
        <button type="button" className="account-button-secondary" onClick={() => {
          setError(false);
          setApplications(null);
          setAttempt((previous) => previous + 1);
        }}>Thử lại</button>
      </div>
    );
  }
  if (!applications) return <p role="status" className="account-card text-sm text-slate-600">Đang tải hồ sơ…</p>;
  if (applications.length === 0) {
    return <p className="account-card text-sm text-slate-600">Chưa có hồ sơ ở trạng thái này.</p>;
  }

  return applications.map((application) => (
    <ApplicationCard
      key={application.id}
      application={application}
      reviewerUid={reviewerUid}
      onReviewed={onReviewed}
    />
  ));
}

export default function AdminTutorReview() {
  const { currentUser } = useAuth();
  const [filter, setFilter] = useState('pending');
  const [message, setMessage] = useState('');

  return (
    <AccountLayout title="Duyệt hồ sơ gia sư" description="Xem hồ sơ gia sư đã gửi và cập nhật kết quả duyệt." wide>
      <div className="space-y-4">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Lọc theo trạng thái">
          {Object.entries(reviewStatuses).map(([status, label]) => (
            <button key={status} type="button" aria-pressed={filter === status}
              className={filter === status ? 'account-button' : 'account-button-secondary'} onClick={() => {
                setFilter(status);
                setMessage('');
              }}>
              {label}
            </button>
          ))}
        </div>
        {message && <AccountNotice>{message}</AccountNotice>}
        <ApplicationList key={filter} filter={filter} reviewerUid={currentUser.uid} onReviewed={setMessage} />
      </div>
    </AccountLayout>
  );
}
