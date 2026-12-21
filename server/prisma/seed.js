// Dữ liệu mẫu cho Chat + Module Tìm kiếm & Ghép đôi.
// Chạy: npm run db:seed (chạy lại nhiều lần không bị nhân đôi)
import { PrismaClient } from '@prisma/client';
import { calculateMatchScore } from '../src/matchingScore.js';

const prisma = new PrismaClient();
const avatar = (photo) => `https://images.unsplash.com/${photo}?w=200&h=200&fit=crop&crop=faces`;

const users = [
  // 4 tài khoản gốc (giữ nguyên thứ tự để tương thích test ?as=1, ?as=2...)
  { email: 'an.student@mindmatch.test', name: 'Nguyễn Văn An', role: 'student', avatar: avatar('photo-1500648767791-00dcc994a43e') },
  { email: 'tuan.tutor@mindmatch.test', name: 'Thầy Hoàng Tuấn', role: 'tutor', avatar: avatar('photo-1534528741775-53994a69daeb') },
  { email: 'linh.tutor@mindmatch.test', name: 'Cô Mai Linh', role: 'tutor', avatar: avatar('photo-1494790108377-be9c29b29330') },
  { email: 'duc.tutor@mindmatch.test', name: 'Anh Minh Đức', role: 'tutor', avatar: avatar('photo-1507003211169-0a1dd7228f2d') },
  // Học viên bổ sung
  { email: 'ha.student@mindmatch.test', name: 'Trần Thu Hà', role: 'student', avatar: avatar('photo-1438761681033-6461ffad8d80') },
  { email: 'khoa.student@mindmatch.test', name: 'Lê Minh Khoa', role: 'student', avatar: avatar('photo-1506794778202-cad84cf45f1d') },
  // Gia sư bổ sung
  { email: 'vy.tutor@mindmatch.test', name: 'Chị Khánh Vy', role: 'tutor', avatar: avatar('photo-1544005313-94ddf0286df2') },
  { email: 'hung.tutor@mindmatch.test', name: 'Anh Quốc Hưng', role: 'tutor', avatar: avatar('photo-1519085360753-af0119f7cbe7') },
  { email: 'thao.tutor@mindmatch.test', name: 'Cô Phương Thảo', role: 'tutor', avatar: avatar('photo-1580489944761-15a19d654956') },
  { email: 'nam.tutor@mindmatch.test', name: 'Anh Hải Nam', role: 'tutor', avatar: avatar('photo-1472099645785-5658abf4ff4e') },
  { email: 'admin@mindmatch.test', name: 'Quản trị viên MindMatch', role: 'admin', avatar: null },
];

const tutorProfiles = {
  'tuan.tutor@mindmatch.test': {
    headline: 'Senior Frontend Engineer • React & TypeScript',
    bio: '5 năm phát triển sản phẩm web tại các công ty công nghệ. Chuyên kèm 1-1 thực chiến React, tối ưu hiệu năng và review code đồ án tốt nghiệp.',
    subjects: ['React', 'Frontend', 'JavaScript', 'TypeScript', 'Tailwind CSS'],
    levels: ['beginner', 'intermediate', 'advanced'],
    teachingMode: 'hybrid',
    location: 'Hà Nội',
    hourlyRate: 200000,
    experienceYears: 5,
    languages: ['Tiếng Việt', 'Tiếng Anh'],
    availableSlots: ['mon_evening', 'wed_evening', 'fri_evening', 'sat_morning', 'sun_morning'],
    rating: 4.9,
    reviewCount: 42,
    isVerified: true,
  },
  'linh.tutor@mindmatch.test': {
    headline: 'Giảng viên IELTS 8.5 • Chuyên Writing & Speaking',
    bio: 'Hơn 6 năm kinh nghiệm luyện thi IELTS học thuật và giao tiếp công sở. Lộ trình cá nhân hóa theo từng band mục tiêu, sửa bài chi tiết sau mỗi buổi.',
    subjects: ['IELTS', 'Tiếng Anh giao tiếp', 'Writing', 'Academic English'],
    levels: ['beginner', 'intermediate', 'advanced'],
    teachingMode: 'online',
    location: 'TP.HCM',
    hourlyRate: 230000,
    experienceYears: 6,
    languages: ['Tiếng Việt', 'Tiếng Anh'],
    availableSlots: ['tue_evening', 'thu_evening', 'sat_morning', 'sat_afternoon', 'sun_evening'],
    rating: 4.95,
    reviewCount: 68,
    isVerified: true,
  },
  'duc.tutor@mindmatch.test': {
    headline: 'Kỹ sư Thuật toán & Giảng viên Toán - Tin',
    bio: 'Từng đạt giải Quốc gia Tin học. Hỗ trợ sinh viên củng cố tư duy thuật toán, cấu trúc dữ liệu, Python và chuẩn bị phỏng vấn Technical Coding.',
    subjects: ['Thuật toán', 'Python', 'C++', 'Toán cao cấp'],
    levels: ['beginner', 'intermediate'],
    teachingMode: 'hybrid',
    location: 'Hà Nội',
    hourlyRate: 190000,
    experienceYears: 4,
    languages: ['Tiếng Việt'],
    availableSlots: ['mon_evening', 'tue_evening', 'thu_evening', 'sat_afternoon'],
    rating: 4.8,
    reviewCount: 29,
    isVerified: true,
  },
  'vy.tutor@mindmatch.test': {
    headline: 'Lead Product Designer • UI/UX & Figma System',
    bio: 'Chuyên hướng dẫn tư duy thiết kế sản phẩm, Design System trên Figma và xây dựng Case Study ấn tượng cho sinh viên và người chuyển ngành.',
    subjects: ['UI/UX', 'Figma', 'Product Design', 'Frontend'],
    levels: ['beginner', 'intermediate'],
    teachingMode: 'online',
    location: 'TP.HCM',
    hourlyRate: 220000,
    experienceYears: 5,
    languages: ['Tiếng Việt', 'Tiếng Anh'],
    availableSlots: ['tue_evening', 'wed_evening', 'thu_evening', 'sun_afternoon'],
    rating: 4.9,
    reviewCount: 37,
    isVerified: true,
  },
  'hung.tutor@mindmatch.test': {
    headline: 'AI / Machine Learning Engineer • Data Science',
    bio: '6 năm làm việc với Python, PyTorch, NLP và hệ thống gợi ý. Đồng hành nghiên cứu khoa học, làm đồ án AI và xây dựng pipeline dữ liệu thực tế.',
    subjects: ['AI/ML', 'Python', 'Data Science', 'SQL'],
    levels: ['intermediate', 'advanced'],
    teachingMode: 'online',
    location: 'Hà Nội',
    hourlyRate: 300000,
    experienceYears: 6,
    languages: ['Tiếng Việt', 'Tiếng Anh'],
    availableSlots: ['mon_evening', 'thu_evening', 'sat_afternoon', 'sun_morning'],
    rating: 4.95,
    reviewCount: 31,
    isVerified: true,
  },
  'thao.tutor@mindmatch.test': {
    headline: 'Chuyên gia Tiếng Anh Giao tiếp & TOEIC 960',
    bio: 'Phong cách dạy gần gũi, tập trung phản xạ nói tự nhiên và luyện đề chiến thuật cho sinh viên chuẩn bị tốt nghiệp và phỏng vấn tiếng Anh.',
    subjects: ['Tiếng Anh giao tiếp', 'TOEIC', 'IELTS', 'Writing'],
    levels: ['beginner', 'intermediate'],
    teachingMode: 'hybrid',
    location: 'Đà Nẵng',
    hourlyRate: 170000,
    experienceYears: 4,
    languages: ['Tiếng Việt', 'Tiếng Anh'],
    availableSlots: ['mon_evening', 'wed_evening', 'fri_evening', 'sat_morning'],
    rating: 4.85,
    reviewCount: 54,
    isVerified: true,
  },
  'nam.tutor@mindmatch.test': {
    headline: 'Staff Backend Engineer • Node.js & System Design',
    bio: '7 năm xây dựng hệ thống phân tán với Node.js, PostgreSQL và Docker. Kèm cặp chuyên sâu kiến trúc backend, tối ưu DB và kỹ năng phỏng vấn Senior/Fresher.',
    subjects: ['Node.js', 'Backend', 'PostgreSQL', 'React', 'System Design'],
    levels: ['beginner', 'intermediate', 'advanced'],
    teachingMode: 'online',
    location: 'Hà Nội',
    hourlyRate: 250000,
    experienceYears: 7,
    languages: ['Tiếng Việt', 'Tiếng Anh'],
    availableSlots: ['mon_evening', 'wed_evening', 'fri_evening', 'sat_morning', 'sun_evening'],
    rating: 4.92,
    reviewCount: 48,
    isVerified: true,
  },
};

const menteePreferences = {
  'an.student@mindmatch.test': {
    subjects: ['React', 'Node.js', 'IELTS'],
    level: 'intermediate',
    learningGoals: ['Làm đồ án tốt nghiệp', 'Chuẩn bị phỏng vấn', 'Nâng band IELTS'],
    goalDescription: 'Mình là sinh viên năm 4 CNTT, muốn tìm mentor kèm thực chiến Full-stack React/Node.js và cải thiện tiếng Anh phỏng vấn.',
    preferredMode: 'online',
    location: 'Hà Nội',
    maxBudget: 250000,
    minExperienceYears: 3,
    languages: ['Tiếng Việt', 'Tiếng Anh'],
    preferredSlots: ['mon_evening', 'wed_evening', 'fri_evening', 'sat_morning'],
    sessionsPerWeek: 2,
    weights: { subject: 35, budget: 20, schedule: 20, mode: 15, experience: 10 },
  },
  'ha.student@mindmatch.test': {
    subjects: ['UI/UX', 'Figma', 'React'],
    level: 'beginner',
    learningGoals: ['Xây dựng Portfolio', 'Chuyển ngành Product Design'],
    goalDescription: 'Em muốn học bài bản từ tư duy UX đến Figma Design System và hiểu cơ bản Frontend để phối hợp tốt với dev.',
    preferredMode: 'online',
    location: 'TP.HCM',
    maxBudget: 240000,
    minExperienceYears: 3,
    languages: ['Tiếng Việt'],
    preferredSlots: ['tue_evening', 'thu_evening', 'sun_afternoon'],
    sessionsPerWeek: 2,
    weights: { subject: 40, budget: 20, schedule: 20, mode: 10, experience: 10 },
  },
  'khoa.student@mindmatch.test': {
    subjects: ['Python', 'AI/ML', 'Thuật toán'],
    level: 'intermediate',
    learningGoals: ['Nghiên cứu AI', 'Xin học bổng Thạc sĩ'],
    goalDescription: 'Mình cần mentor hướng dẫn bài toán Recommendation System bằng Python và luyện giải thuật cho kỳ thực tập.',
    preferredMode: 'hybrid',
    location: 'Hà Nội',
    maxBudget: 320000,
    minExperienceYears: 4,
    languages: ['Tiếng Việt', 'Tiếng Anh'],
    preferredSlots: ['mon_evening', 'thu_evening', 'sat_afternoon'],
    sessionsPerWeek: 3,
    weights: { subject: 40, budget: 15, schedule: 20, mode: 10, experience: 15 },
  },
};

const conversations = [
  { student: 'an.student@mindmatch.test', tutor: 'duc.tutor@mindmatch.test', messages: [] },
  {
    student: 'an.student@mindmatch.test',
    tutor: 'linh.tutor@mindmatch.test',
    messages: [
      ['student', 'Cô ơi cô xem bài luận giúp em chưa ạ?', true],
      ['tutor', 'Bài tập Writing Task 2 cô đã sửa xong rồi nha.', true],
    ],
  },
  {
    student: 'an.student@mindmatch.test',
    tutor: 'tuan.tutor@mindmatch.test',
    messages: [
      ['tutor', 'Chào em, tối mai 19h học được không?', true],
      ['student', 'Dạ được ạ, em chuẩn bị sẵn bài tập rồi thầy.', true],
      ['tutor', 'Hẹn em 19h tối mai học qua Zoom nhé!', false],
    ],
  },
  {
    student: 'ha.student@mindmatch.test',
    tutor: 'tuan.tutor@mindmatch.test',
    messages: [
      ['student', 'Em chào thầy ạ, em muốn học React cơ bản để làm giao diện portfolio.', true],
      ['tutor', 'Chào Hà, tuần này mình bắt đầu từ Component và Props nhé!', true],
    ],
  },
];

const seededMatches = [
  {
    student: 'an.student@mindmatch.test',
    tutor: 'tuan.tutor@mindmatch.test',
    status: 'active',
    mentorNotes: 'An tiếp thu rất nhanh phần React Hooks và Router. Tuần tới tập trung tối ưu state và kết nối REST API cho đồ án.',
    goals: [
      { title: 'Hoàn thiện kiến trúc component & Tailwind layout', completed: true },
      { title: 'Xây dựng luồng gọi API & xử lý loading/error', completed: true },
      { title: 'Tối ưu hiệu năng & chuẩn bị demo phỏng vấn', completed: false },
    ],
  },
  {
    student: 'an.student@mindmatch.test',
    tutor: 'linh.tutor@mindmatch.test',
    status: 'active',
    mentorNotes: 'Cần luyện thêm phần diễn đạt ý mạch lạc trong Writing Task 2 và mở rộng từ vựng chủ đề Công nghệ.',
    goals: [
      { title: 'Hoàn thành 4 bài luận Writing Task 2 đạt band 7.0+', completed: true },
      { title: 'Luyện Speaking Part 2-3 theo bộ đề quý mới', completed: false },
    ],
  },
  {
    student: 'ha.student@mindmatch.test',
    tutor: 'tuan.tutor@mindmatch.test',
    status: 'active',
    mentorNotes: 'Hà có gu thẩm mỹ tốt từ nền tảng UI/UX. Đang làm quen với JSX, Flexbox/Grid và Tailwind CSS.',
    goals: [
      { title: 'Chuyển bản thiết kế Figma trang Portfolio sang HTML/React', completed: true },
      { title: 'Làm chủ useState, useEffect và responsive mobile', completed: false },
      { title: 'Deploy trang Portfolio hoàn chỉnh lên Vercel', completed: false },
    ],
  },
  {
    student: 'khoa.student@mindmatch.test',
    tutor: 'tuan.tutor@mindmatch.test',
    status: 'completed',
    mentorNotes: 'Khoa đã hoàn thành xuất sắc giao diện dashboard trình diễn mô hình AI và bảo vệ đạt điểm A.',
    goals: [
      { title: 'Xây dựng Dashboard trực quan hóa kết quả dự đoán', completed: true },
      { title: 'Hoàn thiện báo cáo kỹ thuật & phản biện thử', completed: true },
    ],
  },
];

const seededInteractions = [
  // Anh Hải Nam đã thích An trước -> An đăng nhập (?as=1) vào tab Lượt thích bấm "Thích lại" sẽ Match ngay!
  {
    from: 'nam.tutor@mindmatch.test',
    to: 'an.student@mindmatch.test',
    action: 'superlike',
    introMessage: 'Chào An, anh thấy em đang làm đồ án React + Node.js. Anh có thể kèm em phần kiến trúc Backend và tối ưu DB!',
  },
  // An đã thích Chị Khánh Vy (chờ Vy phản hồi)
  {
    from: 'an.student@mindmatch.test',
    to: 'vy.tutor@mindmatch.test',
    action: 'like',
    introMessage: 'Chào chị Vy, em muốn nhờ chị góp ý thêm UI/UX cho dự án của em ạ.',
  },
  // Hà đã thích Chị Khánh Vy
  {
    from: 'ha.student@mindmatch.test',
    to: 'vy.tutor@mindmatch.test',
    action: 'superlike',
    introMessage: 'Em rất thích các dự án Design System của chị, mong được chị hướng dẫn ạ!',
  },
  // Khoa đã thích Anh Quốc Hưng
  {
    from: 'khoa.student@mindmatch.test',
    to: 'hung.tutor@mindmatch.test',
    action: 'like',
    introMessage: 'Em đang nghiên cứu Recommendation System, mong anh Hưng nhận hướng dẫn em ạ.',
  },
];

async function main() {
  if (process.env.NODE_ENV === 'production' || await prisma.user.findFirst({
    where: { firebaseUid: { not: null } }, select: { id: true },
  })) throw new Error('Demo seed requires an isolated development database');
  const byEmail = {};
  for (const u of users) {
    byEmail[u.email] = await prisma.user.upsert({
      where: { email: u.email },
      update: u,
      create: u,
    });
  }

  for (const [email, profile] of Object.entries(tutorProfiles)) {
    const user = byEmail[email];
    await prisma.tutorProfile.upsert({
      where: { userId: user.id },
      update: profile,
      create: { userId: user.id, ...profile },
    });
  }

  for (const [email, pref] of Object.entries(menteePreferences)) {
    const user = byEmail[email];
    await prisma.menteePreference.upsert({
      where: { userId: user.id },
      update: pref,
      create: { userId: user.id, ...pref },
    });
  }

  for (const c of conversations) {
    const student = byEmail[c.student];
    const tutor = byEmail[c.tutor];
    const conversation = await prisma.conversation.upsert({
      where: { studentId_tutorId: { studentId: student.id, tutorId: tutor.id } },
      update: {},
      create: { studentId: student.id, tutorId: tutor.id },
    });
    if (await prisma.message.count({ where: { conversationId: conversation.id } })) continue;

    for (const [from, content, isRead] of c.messages) {
      await prisma.message.create({
        data: {
          conversationId: conversation.id,
          senderId: from === 'student' ? student.id : tutor.id,
          content,
          isRead,
        },
      });
    }
    await prisma.conversation.update({
      where: { id: conversation.id },
      data: { updatedAt: new Date() },
    });
  }

  for (const m of seededMatches) {
    const student = byEmail[m.student];
    const tutor = byEmail[m.tutor];
    const pref = menteePreferences[m.student];
    const prof = tutorProfiles[m.tutor];
    const scoreRes = calculateMatchScore(pref, prof);
    const completedCount = m.goals.filter((g) => g.completed).length;
    const progress = m.goals.length ? Math.round((completedCount / m.goals.length) * 100) : 0;

    const match = await prisma.match.upsert({
      where: { studentId_tutorId: { studentId: student.id, tutorId: tutor.id } },
      update: {
        active: true,
        status: m.status,
        matchScore: scoreRes.score,
        mentorNotes: m.mentorNotes,
        progress,
      },
      create: {
        studentId: student.id,
        tutorId: tutor.id,
        active: true,
        source: 'matcher',
        status: m.status,
        matchScore: scoreRes.score,
        mentorNotes: m.mentorNotes,
        progress,
      },
    });

    // Ghi nhận cả 2 chiều Like cho cặp đã Match
    await prisma.matchInteraction.upsert({
      where: { fromUserId_toUserId: { fromUserId: student.id, toUserId: tutor.id } },
      update: { action: 'like' },
      create: { fromUserId: student.id, toUserId: tutor.id, action: 'like' },
    });
    await prisma.matchInteraction.upsert({
      where: { fromUserId_toUserId: { fromUserId: tutor.id, toUserId: student.id } },
      update: { action: 'like' },
      create: { fromUserId: tutor.id, toUserId: student.id, action: 'like' },
    });

    if ((await prisma.menteeGoal.count({ where: { matchId: match.id } })) === 0) {
      for (const goal of m.goals) {
        await prisma.menteeGoal.create({
          data: {
            matchId: match.id,
            title: goal.title,
            completed: goal.completed,
          },
        });
      }
    }
  }

  for (const item of seededInteractions) {
    const fromUser = byEmail[item.from];
    const toUser = byEmail[item.to];
    await prisma.matchInteraction.upsert({
      where: { fromUserId_toUserId: { fromUserId: fromUser.id, toUserId: toUser.id } },
      update: { action: item.action, introMessage: item.introMessage },
      create: {
        fromUserId: fromUser.id,
        toUserId: toUser.id,
        action: item.action,
        introMessage: item.introMessage,
      },
    });
  }

  console.log(
    'Users seeded:',
    Object.values(byEmail)
      .map((u) => `${u.id}=${u.name} (${u.role})`)
      .join(', ')
  );
  // Dùng lại cặp An và Tuấn để thử đánh giá sau buổi học.
  const demoMatch = await prisma.match.findUniqueOrThrow({
    where: {
      studentId_tutorId: {
        studentId: byEmail['an.student@mindmatch.test'].id,
        tutorId: byEmail['tuan.tutor@mindmatch.test'].id,
      },
    },
  });
  await prisma.booking.upsert({
    where: { id: '00000000-0000-4000-8000-000000000001' },
    update: {},
    create: {
      id: '00000000-0000-4000-8000-000000000001',
      matchId: demoMatch.id,
      kind: 'recurring_class',
      recurrenceWeekdays: [2, 4],
      recurrenceStart: new Date('2026-10-06'),
      recurrenceEnd: new Date('2026-10-29'),
      startTime: '19:00',
      endTime: '20:30',
      status: 'completed',
      confirmedAt: new Date('2026-10-01'),
      expiresAt: new Date('2026-10-02'),
    },
  });
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
