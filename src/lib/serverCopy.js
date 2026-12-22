import english from '../data/serverEnglish.json';

const matchReasons = [
  [/^Khớp (\d+\/\d+) môn \((.*)\)$/, 'Matches {0} subjects ({1})'],
  [/^Trùng (\d+) khung giờ rảnh$/, '{0} overlapping time slots'],
  [/^Học phí (.+)đ\/giờ trong ngân sách$/, '{0} VND/hour within budget'],
  [/^Cùng khu vực (.+)$/, 'Same area: {0}'],
  [/^Học trực tiếp tại (.+)$/, 'In-person lessons in {0}'],
  [/^(\d+) năm kinh nghiệm(.*)$/, '{0} years of experience{1}'],
];

export function localizeServerError(message, status, locale) {
  if (locale !== 'en-GB') return message || `Lỗi ${status}`;
  return (message && Object.hasOwn(english, message) && english[message]) ||
    `Request failed (HTTP ${status}).`;
}

export function localizeMatchReason(reason, locale) {
  if (locale !== 'en-GB') return reason;
  if (Object.hasOwn(english, reason)) return english[reason];
  for (const [pattern, translation] of matchReasons) {
    const match = pattern.exec(reason);
    if (match) return translation.replace(/\{(\d+)\}/g, (_, index) => match[Number(index) + 1]);
  }
  return reason;
}
