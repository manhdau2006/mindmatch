import React, { useEffect, useState } from 'react';
import { onSnapshot } from 'firebase/firestore';
import AccountLayout, { AccountNotice } from '../components/AccountLayout';
import MenteePreferences from './MenteePreferences';
import TutorMatchingForm from '../components/TutorMatchingForm';
import ProfileForm from '../components/ProfileForm';
import ReviewStatus from '../components/ReviewStatus';
import { useAuth } from '../context/AuthContext';
import { tutorApplicationRef } from '../lib/account';

function ReviewSummary({ application, loading }) {
  const status = application?.status;
  const descriptions = {
    pending: 'Admin đang xem xét bản hồ sơ bạn đã gửi.',
    approved: 'Admin đã duyệt bản hồ sơ bạn gửi.',
    rejected: 'Chỉnh sửa hồ sơ theo góp ý rồi gửi lại để Admin duyệt.',
  };

  return (
    <section className="account-card space-y-3" aria-labelledby="review-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="review-title" className="font-semibold">Duyệt hồ sơ gia sư</h2>
        {!loading && <ReviewStatus status={status} />}
      </div>
      <p className="text-sm leading-relaxed text-slate-600">
        {loading ? 'Đang tải trạng thái…' : descriptions[status] ?? 'Lưu và gửi hồ sơ để Admin xem xét.'}
      </p>
      {status === 'rejected' && (
        <div className="break-words rounded-xl bg-rose-50 p-3 text-sm text-rose-900">
          <p className="font-semibold">Lý do từ chối</p>
          <p className="mt-1 whitespace-pre-wrap">{application.reviewNote}</p>
        </div>
      )}
    </section>
  );
}

export default function Profile() {
  const { currentUser, userProfile } = useAuth();
  const [review, setReview] = useState(null);
  const [attempt, setAttempt] = useState(0);
  const mentor = userProfile.role === 'mentor';
  const uid = currentUser.uid;

  useEffect(() => {
    if (!mentor) return;
    return onSnapshot(
      tutorApplicationRef(uid),
      (snapshot) => setReview({ uid, application: snapshot.data() ?? null, error: false }),
      () => setReview({ uid, application: null, error: true }),
    );
  }, [uid, mentor, attempt]);

  const currentReview = review?.uid === uid ? review : null;
  const application = currentReview?.application;
  const canSubmitForReview = Boolean(mentor && currentReview && !currentReview.error &&
    (!application || application.status === 'rejected'));

  return (
    <AccountLayout title="Hồ sơ cá nhân" description="Cập nhật thông tin giới thiệu của bạn trên Mind Match.">
      <div className="space-y-4">
        {mentor && (currentReview?.error ? (
          <div className="account-card space-y-3">
            <AccountNotice error>Không thể tải trạng thái duyệt hồ sơ.</AccountNotice>
            <button type="button" className="account-button-secondary" onClick={() => {
              setReview(null);
              setAttempt((previous) => previous + 1);
            }}>Thử lại</button>
          </div>
        ) : (
          <ReviewSummary application={application} loading={!currentReview} />
        ))}
        <h2 className="font-semibold">Thông tin giới thiệu</h2>
        <ProfileForm key={uid} user={currentUser} profile={userProfile} canSubmitForReview={canSubmitForReview} />
        {(mentor || userProfile.role === 'mentee') && (
          <section key={uid + userProfile.role} className="account-card space-y-4" aria-labelledby="matching-title">
            <h2 id="matching-title" className="font-semibold">Thông tin ghép đôi</h2>
            {mentor ? (application?.status === 'approved'
              ? <TutorMatchingForm user={currentUser} />
              : <p className="text-sm text-slate-600">{!currentReview ? 'Đang tải trạng thái duyệt…' : 'Bạn có thể cập nhật thông tin ghép đôi khi hồ sơ gia sư được duyệt.'}</p>)
              : <MenteePreferences embedded />}
          </section>
        )}
      </div>
    </AccountLayout>
  );
}
