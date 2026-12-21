import React from 'react';
import { ArrowDown, CalendarDays, Check, Clock3, GraduationCap, ShieldCheck, MessagesSquare, SlidersHorizontal } from 'lucide-react';
import { AccountLink } from './Navigation';
export default function Hero(){
  return <><section className="mm-wrap mm-hero" id="home"><div>
    <p className="mm-tag"><GraduationCap size={17}/> Kết nối học viên và gia sư</p>
    <h1>Tìm đúng gia sư.<br/><em>Học theo cách của bạn.</em></h1>
    <p className="mm-lead">Tìm gia sư cho bạn hoặc con bạn theo mục tiêu, trình độ và lịch rảnh. Kết nối, trò chuyện và đặt lịch ngay trên MindMatch.</p>
    <div className="mm-actions"><AccountLink>Bắt đầu ngay</AccountLink><a className="mm-secondary" href="#how-it-works">Khám phá cách hoạt động <ArrowDown size={16}/></a></div>
  </div><figure className="mm-stage"><figcaption>Minh họa sản phẩm</figcaption><div className="mm-preview">
    <div className="mm-previewhead"><span><img src="/mindmatch.svg" width="24" height="24" alt=""/>MindMatch</span><CalendarDays size={18}/></div>
    <div className="mm-sheet"><small>Lịch học của bạn</small><h2>Tuần này</h2>
    <div className="mm-week">{['T2','T3','T4','T5','T6','T7','CN'].map((d,i)=><span key={d} className={i===2?'selected':''}>{d}<i>{12+i}</i></span>)}</div>
    <div className="mm-lesson"><small><i/> Đã xác nhận</small><strong>Tiếng Anh giao tiếp</strong><span><Clock3 size={15}/> 19:00 – 20:00</span></div>
    </div>
  </div><div className="mm-tutor-slip"><b className="mm-initial">MA</b><div><small>Gia sư tiếng Anh</small><strong>Nguyễn Minh Anh</strong><span><Check size={14}/> Phù hợp với lịch của bạn</span></div></div></figure></section><div className="mm-strip"><div className="mm-wrap">{[[SlidersHorizontal,'Cá nhân hóa theo mục tiêu'],[CalendarDays,'Chủ động thời gian'],[MessagesSquare,'Kết nối trước khi đặt lịch'],[ShieldCheck,'Hồ sơ gia sư được xét duyệt']].map(([Icon,label])=><span key={label}><Icon size={20}/>{label}</span>)}</div></div></>;
}
