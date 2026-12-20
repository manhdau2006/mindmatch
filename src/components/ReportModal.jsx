import React, { useEffect, useState } from 'react';
import { X, Flag, AlertCircle } from 'lucide-react';
import { apiFetch } from '../lib/chatApi';

const QUICK_REASONS = [
  'Ngôn ngữ thiếu tôn trọng / quấy rối',
  'Vắng mặt buổi học không báo trước',
  'Nghi ngờ lừa đảo / yêu cầu giao dịch ngoài',
  'Thông tin hồ sơ không trung thực',
  'Lý do khác',
];

export default function ReportModal({ open, onClose, reportedUser, auth, onSubmitted }) {
  const [selectedReason, setSelectedReason] = useState(QUICK_REASONS[0]);
  const [customReason, setCustomReason] = useState('');
  const [evidence, setEvidence] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelectedReason(QUICK_REASONS[0]);
    setCustomReason('');
    setEvidence('');
    setError('');
  }, [open, reportedUser?.id]);

  if (!open || !reportedUser) return null;

  const finalReason =
    selectedReason === 'Lý do khác'
      ? customReason.trim()
      : customReason.trim()
        ? `${selectedReason}: ${customReason.trim()}`
        : selectedReason;

  async function handleSubmit(e) {
    e.preventDefault();
    if (finalReason.length < 3) {
      setError('Vui lòng nhập lý do khiếu nại (ít nhất 3 ký tự).');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      const created = await apiFetch('/api/reports', {
        auth,
        method: 'POST',
        body: JSON.stringify({
          reportedUserId: reportedUser.id,
          reason: finalReason,
          evidence: evidence.trim() || undefined,
        }),
      });
      onSubmitted?.(created);
      onClose();
    } catch (err) {
      setError(err.message || 'Không gửi được khiếu nại.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl border border-slate-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
          <div className="flex items-center gap-2 text-rose-600">
            <Flag size={18} />
            <h2 id="report-modal-title" className="text-base font-bold text-slate-900">
              Báo cáo người dùng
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
            <span className="text-slate-500">Đối tượng bị báo cáo: </span>
            <strong className="text-slate-900">{reportedUser.name}</strong>
          </div>

          {error && (
            <div role="alert" className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
              <AlertCircle size={15} className="mt-0.5 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <p className="text-sm font-medium text-slate-800 mb-2">Chọn lý do</p>
            <div className="flex flex-wrap gap-2">
              {QUICK_REASONS.map((reason) => (
                <button
                  key={reason}
                  type="button"
                  onClick={() => setSelectedReason(reason)}
                  className={`rounded-full px-3 py-1.5 text-xs font-medium border transition-colors ${
                    selectedReason === reason
                      ? 'bg-rose-50 border-rose-300 text-rose-700'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {reason}
                </button>
              ))}
            </div>
          </div>

          <label className="account-label">
            <span>{selectedReason === 'Lý do khác' ? 'Mô tả chi tiết lý do *' : 'Mô tả thêm (tùy chọn)'}</span>
            <textarea
              className="account-field resize-y"
              rows={3}
              maxLength={400}
              placeholder="Mô tả sự việc, thời gian xảy ra..."
              value={customReason}
              onChange={(e) => setCustomReason(e.target.value)}
              required={selectedReason === 'Lý do khác'}
              disabled={submitting}
            />
          </label>

          <label className="account-label">
            <span>Bằng chứng / link ảnh chụp (tùy chọn)</span>
            <input
              type="text"
              className="account-field"
              maxLength={2000}
              placeholder="Dán link ảnh hoặc trích dẫn tin nhắn..."
              value={evidence}
              onChange={(e) => setEvidence(e.target.value)}
              disabled={submitting}
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="account-button-secondary"
              disabled={submitting}
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
            >
              {submitting ? 'Đang gửi...' : 'Gửi khiếu nại'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
