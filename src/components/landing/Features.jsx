import React from 'react';
import { Check, CreditCard, LayoutDashboard, MessageCircle, Users } from 'lucide-react';

const supporting = [
  [MessageCircle, 'Trò chuyện trực tiếp', 'Trao đổi về cách học với gia sư sau khi hai bên kết nối.'],
  [CreditCard, 'Đặt lịch và thanh toán', 'Học viên gửi yêu cầu. Gia sư xem và thanh toán phí nhận lớp một lần.'],
  [Users, 'Quản lý học viên', 'Ghi chú cho từng học viên và cùng theo dõi mục tiêu học tập.'],
  [LayoutDashboard, 'Tổng quan cá nhân', 'Xem lịch sắp tới, yêu cầu đang chờ và tin nhắn mới.'],
];

export function Features() {
  return (
    <section id="features" className="mm-wrap mm-section">
      <p className="mm-kicker">Tính năng</p>
      <h2>Từ lần đầu tìm kiếm<br/>đến buổi học tiếp theo.</h2>
      <div className="mm-grid">
        <article className="mm-feature-wide">
          <h3>Ghép đôi theo nhu cầu</h3>
          <p>Khám phá gia sư theo môn học, trình độ và mục tiêu của bạn.</p>
          <div className="mm-match-demo" aria-label="Ví dụ ghép đôi">
            <small>Ví dụ · Muốn luyện nói tiếng Anh</small>
            <div><b className="mm-initial">MA</b><span><strong>Gia sư Minh Anh</strong><br/>Tiếng Anh giao tiếp</span><Check size={18}/></div>
          </div>
        </article>
        <article className="mm-feature-wide">
          <h3>Lịch học linh hoạt</h3>
          <p>Chọn khung giờ phù hợp với lịch học và sinh hoạt của bạn.</p>
          <div className="mm-slot-demo">
            <small>Ví dụ · Khung giờ hai bên cùng rảnh</small>
            <div>{['Thứ hai','Thứ tư','Thứ sáu'].map(day => <span key={day}>{day}<strong>19:00</strong></span>)}</div>
          </div>
        </article>
        {supporting.map(([Icon,title,body]) => (
          <article key={title} className="mm-feature-small"><Icon aria-hidden="true"/><div><h3>{title}</h3><p>{body}</p></div></article>
        ))}
      </div>
    </section>
  );
}
