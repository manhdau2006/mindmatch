const levels = ['beginner', 'intermediate', 'advanced'];
const modes = ['online', 'offline', 'hybrid'];
const days = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

function invalid(label) {
  throw Object.assign(new Error(`Giá trị không hợp lệ: ${label}.`), { status: 400 });
}

const tags = (limit, label, allowed) => value => {
  if (!Array.isArray(value) || value.length > limit || value.some(v =>
    typeof v !== 'string' || !v.trim() || v.trim().length > 60 || (allowed && !allowed.includes(v)))) invalid(label);
  return [...new Set(value.map(v => v.trim()))];
};
const number = (min, max, label, nullable = false) => value => {
  if (nullable && value === null) return null;
  if (!Number.isInteger(value) || value < min || value > max) invalid(label);
  return value;
};
const choice = (values, label) => value => values.includes(value) ? value : invalid(label);
const string = (limit, label) => value => {
  if (typeof value !== 'string' || value.trim().length > limit) invalid(label);
  return value.trim();
};

const common = {
  subjects: tags(15, 'môn học'),
  languages: tags(6, 'ngôn ngữ'),
  location: value => value == null ? null : string(80, 'khu vực')(value) || null,
};
const tutor = {
  ...common,
  levels: tags(3, 'trình độ', levels),
  teachingMode: choice([...modes, null], 'hình thức dạy'),
  hourlyRate: number(0, 10000000, 'học phí', true),
  experienceYears: number(0, 80, 'kinh nghiệm', true),
};
const student = {
  ...common,
  level: choice([...levels, null], 'trình độ'),
  preferredMode: choice([...modes, 'any'], 'hình thức học'),
  learningGoals: tags(10, 'mục tiêu'),
  goalDescription: string(500, 'mô tả mục tiêu'),
  maxBudget: number(1, 5000000, 'ngân sách', true),
  minExperienceYears: number(0, 30, 'kinh nghiệm'),
  preferredSlots: tags(21, 'khung giờ', days.flatMap(day => ['morning','afternoon','evening'].map(p => day + '_' + p))),
  sessionsPerWeek: number(1, 7, 'số buổi'),
};

export function matchingFields(body, role) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) invalid('hồ sơ');
  const data = {};
  for (const [field, parse] of Object.entries(role === 'tutor' ? tutor : student)) {
    if (Object.hasOwn(body, field)) data[field] = parse(body[field]);
  }
  return data;
}

// Project Vietnam local times onto the legacy morning/afternoon/evening grid.
export function withWeeklySchedule(profile, schedule, slotField) {
  if (!schedule) return profile;
  const periods = [['morning', '00:00', '12:00'], ['afternoon', '12:00', '18:00'], ['evening', '18:00', '24:00']];
  const slots = schedule.weekdays.flatMap(day => periods
    .filter(([, start, end]) => start < schedule.endTime && end > schedule.startTime)
    .map(([period]) => days[day - 1] + '_' + period));
  return { ...profile, weeklySchedule: schedule, [slotField]: slots, sessionsPerWeek: schedule.sessionsPerWeek };
}
