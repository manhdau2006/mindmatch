import React, { useEffect, useState } from 'react';
import { Star, X, AlertCircle } from 'lucide-react';
import { apiFetch } from '../lib/chatApi';

const EMPTY_BOOKINGS = [];
const RATING_LABELS = {
  1: 'Rất tệ',
  2: 'Chưa hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Tuyệt vời!',
};

function formatBookingOption(b) {
  if (b.slot?.startsAt) {
    const d = new Date(b.slot.startsAt).toLocaleDateString('vi-VN');
    return `Buổi học ngày ${d}`;
  }
  const timeRange = b.startTime && b.endTime ? `${b.startTime} - ${b.endTime}` : 'Lớp định kỳ';
  return `${timeRange} (${b.id.slice(0, 8)})`;
}

export default function ReviewModal({
  open,
  onClose,
  tutor,
  bookingId = null,
  eligibleBookings = EMPTY_BOOKINGS,
  auth,
  onSubmitted,
}) {
  const [rating, setRating] = useState(5);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState('');
  const [selectedBookingId, setSelectedBookingId] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setRating(5);
    setHovered(0);
    setComment('');
    setError('');
    setSelectedBookingId(bookingId || eligibleBookings[0]?.id || '');
  }, [open, bookingId, eligibleBookings]);

  if (!open || !tutor) return null;

  const activeBookingId = bookingId || selectedBookingId;
  const activeRating = hovered || rating;
  const canSubmit = Boolean(activeBookingId);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!activeBookingId) {
      setError('Bạn chỉ có thể đánh giá sau khi có buổi học hoàn tất (completed) với gia sư này.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const created = await apiFetch('/api/reviews', {
        auth,
        method: 'POST',
        body: JSON.stringify({
          bookingId: activeBookingId,
          tutorId: tutor.id,
          rating,
          comment: comment.trim() || undefined,
        }),
      });
      onSubmitted?.(created);
      onClose();
    } catch (err) {
      setError(err.message || 'Không gửi được đánh giá.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="review-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2 text-amber-500">
            <Star size={18} className="fill-amber-400" />
            <h2 id="review-modal-title" className="text-base font-bold text-slate-900">
              Đánh giá gia sư
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          <div className="rounded-xl bg-slate-50 border border-slate-200 px-3.5 py-2.5 text-sm">
            <span className="text-slate-500">Gia sư: </span>
            <strong className="text-slate-900">{tutor.name}</strong>
          </div>

          {!canSubmit && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs text-amber-800 leading-relaxed">
              Bạn chưa có buổi học nào ở trạng thái <strong>Hoàn tất (completed)</strong> chưa đánh giá với gia sư này. Sau khi hoàn thành buổi học, bạn mới có thể viết nhận xét.
            </div>
          )}

          {!bookingId && eligibleBookings.length > 1 && (
            <label className="account-label">
              <span>Chọn buổi học đã hoàn tất</span>
              <select
                className="account-field"
                value={selectedBookingId}
                onChange={(e) => setSelectedBookingId(e.target.value)}
                disabled={submitting}
              >
                {eligibleBookings.map((b) => (
                  <option key={b.id} value={b.id}>
                    {formatBookingOption(b)}
                  </option>
                ))}
              </select>
            </label>
          )}

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
              <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="text-center py-2">
            <p className="text-sm font-medium text-slate-700 mb-2">Mức độ hài lòng của bạn</p>
            <div className="flex items-center justify-center gap-2" role="radiogroup" aria-label="Chọn số sao">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= activeRating;
                return (
                  <button
                    key={star}
                    type="button"
                    onMouseEnter={() => setHovered(star)}
                    onMouseLeave={() => setHovered(0)}
                    onClick={() => setRating(star)}
                    aria-label={`${star} sao`}
                    aria-checked={rating === star}
                    className="p-1 transition-transform hover:scale-110 focus:outline-none"
                    disabled={submitting || !canSubmit}
                  >
                    <Star
                      size={32}
                      className={active ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}
                    />
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-xs font-semibold text-amber-600">
              {rating} sao · {RATING_LABELS[rating]}
            </p>
          </div>

          <label className="account-label">
            <span>Nhận xét về buổi học (tùy chọn)</span>
            <textarea
              className="account-field resize-y"
              rows={3}
              maxLength={1000}
              placeholder="Gia sư giảng dạy có dễ hiểu, đúng giờ không?"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              disabled={submitting || !canSubmit}
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="account-button-secondary"
              disabled={submitting}
            >
              Đóng
            </button>
            <button
              type="submit"
              disabled={submitting || !canSubmit}
              className="account-button"
            >
              {submitting ? 'Đang gửi...' : 'Gửi đánh giá'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
