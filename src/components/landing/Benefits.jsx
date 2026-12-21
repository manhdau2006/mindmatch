import React, { useState } from 'react';
import { CalendarDays, Check, GraduationCap, ShieldCheck } from 'lucide-react';
import { AccountLink } from './Navigation';

const audiences = [
  {
    label: 'Tôi là học viên', title: 'Học theo cách phù hợp với bạn.', action: 'Tìm gia sư ngay',
    benefits: ['Tìm gia sư theo môn học và mục tiêu.', 'Xem chuyên môn và lịch rảnh của gia sư.', 'Trao đổi trước khi gửi yêu cầu đặt lịch.', 'Theo dõi lịch học đã xác nhận.'],
  },
  {
    label: 'Tôi là gia sư', title: 'Chia sẻ kiến thức. Chủ động lịch dạy.', action: 'Trở thành gia sư',
    benefits: ['Tạo hồ sơ chuyên môn và gửi xét duyệt.', 'Thiết lập lịch rảnh theo tuần.', 'Quản lý yêu cầu nhận lớp.', 'Theo dõi học viên và mục tiêu học tập.'],
  },
];

export function Benefits() {
  const [selected, setSelected] = useState(0);
  return (
    <section id="benefits" className="mm-wrap mm-section">
      <p className="mm-kicker">Dành cho bạn</p>
      <div role="group" aria-label="Chọn vai trò" className="mm-switch">
        {audiences.map(({label}, index) => <button key={label} aria-pressed={selected === index} onClick={() => setSelected(index)}>{label}</button>)}
      </div>
      <div className="mm-role-stack">
        {audiences.map(({title,action,benefits}, index) => (
          <div key={title} className="mm-benefits" aria-hidden={selected !== index}>
            <div><h2>{title}</h2><ul>{benefits.map(item => <li key={item}><Check size={18}/>{item}</li>)}</ul><AccountLink>{action}</AccountLink></div>
            {index === 0 ? <aside><GraduationCap size={28}/><h3>Bạn muốn học gì hôm nay?</h3><p>Khám phá các môn học theo mục tiêu của bạn.</p>
              <div className="mm-subjects">{['IELTS','Python','Toán cao cấp','Tiếng Anh giao tiếp','PostgreSQL','UI/UX'].map(subject => <span key={subject}>{subject}</span>)}</div>
            </aside> : <aside className="mm-teaching"><small>Minh họa sản phẩm</small><h3>Lịch dạy trong tuần</h3><p><CalendarDays size={18}/> Thứ tư · 19:00 – 20:00</p><div className="mm-request"><small>Yêu cầu nhận lớp</small><strong>Tiếng Anh giao tiếp</strong><span>Chờ gia sư phản hồi</span></div></aside>}
          </div>
        ))}
      </div>
      <div className="mm-trust"><ShieldCheck size={30}/><div><h3>Yên tâm tìm hiểu gia sư</h3><p>MindMatch xét duyệt hồ sơ gia sư trước khi họ tham gia giảng dạy. Nếu gặp vấn đề, bạn có thể gửi báo cáo ngay trong cuộc trò chuyện.</p></div></div>
    </section>
  );
}
