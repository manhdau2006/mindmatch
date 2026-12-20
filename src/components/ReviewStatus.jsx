import React from 'react';
import { reviewStatuses } from '../lib/account';

const statusStyles = {
  pending: 'bg-amber-50 text-amber-800',
  approved: 'bg-emerald-50 text-emerald-800',
  rejected: 'bg-rose-50 text-rose-800',
};

export default function ReviewStatus({ status }) {
  const style = statusStyles[status] ?? 'bg-slate-100 text-slate-700';
  return (
    <span className={`inline-flex rounded-full px-3 py-1 text-sm font-semibold ${style}`}>
      {reviewStatuses[status] ?? 'Chưa gửi'}
    </span>
  );
}
