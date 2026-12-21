import React, { useEffect, useState } from 'react';
import { Star, X } from 'lucide-react';
import { apiFetch } from '../lib/chatApi';

const dateFormat = new Intl.DateTimeFormat('vi-VN', { dateStyle: 'medium' });

function StarRow({ value }) {
  return (
    <span className="inline-flex items-center gap-0.5" aria-label={`${value} trên 5 sao`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          size={14}
          className={n <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
        />
      ))}
    </span>
  );
}

export default function TutorReviewsModal({ open, onClose, tutor, refreshKey = 0, onWriteReview, canWriteReview }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open || !tutor?.id) return;
    let active = true;
    setLoading(true);
    setError('');
    apiFetch(`/api/reviews/tutor/${tutor.id}`)
      .then((res) => { if (active) setData(res); })
      .catch((err) => { if (active) setError(err.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [open, tutor?.id, refreshKey]);

  if (!open || !tutor) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tutor-reviews-title"
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden flex flex-col max-h-[85vh]">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div>
            <h2 id="tutor-reviews-title" className="text-base font-bold text-slate-900">
              Đánh giá về {tutor.name}
            </h2>
            {data && (
              <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1.5">
                <Star size={13} className="fill-amber-400 text-amber-400" />
                <strong className="text-slate-800">{data.avgRating || 0}</strong>
                <span>({data.totalReviews} lượt đánh giá)</span>
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            {canWriteReview && (
              <button
                type="button"
                onClick={onWriteReview}
                className="rounded-xl bg-amber-500 hover:bg-amber-600 text-white px-3 py-1.5 text-xs font-semibold"
              >
                Viết đánh giá
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              aria-label="Đóng"
            >
              <X size={18} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3 bg-slate-50">
          {loading && <p className="text-sm text-slate-500 text-center py-6">Đang tải đánh giá...</p>}
          {error && <p className="text-sm text-rose-600 text-center py-4">{error}</p>}
          {!loading && !error && data?.reviews?.length === 0 && (
            <p className="text-sm text-slate-500 text-center py-8">
              Gia sư này chưa có đánh giá nào.
            </p>
          )}
          {!loading && data?.reviews?.map((rev) => (
            <article key={rev.id} className="rounded-xl border border-slate-200 bg-white p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-indigo-100 text-indigo-700 font-bold text-xs flex items-center justify-center flex-shrink-0">
                    {(rev.student?.name || '?').trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {rev.student?.name || 'Học viên'}
                    </p>
                    <StarRow value={rev.rating} />
                  </div>
                </div>
                <span className="text-xs text-slate-400 flex-shrink-0">
                  {dateFormat.format(new Date(rev.createdAt))}
                </span>
              </div>
              {rev.comment && (
                <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">
                  {rev.comment}
                </p>
              )}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
