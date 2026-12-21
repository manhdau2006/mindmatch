import { Link } from 'react-router-dom';
import React from 'react';
import { AccountLink, Brand, Navbar, sections } from '../components/landing/Navigation';
import Hero from '../components/landing/Hero';
import { Features } from '../components/landing/Features';
import { Benefits } from '../components/landing/Benefits';
import { Steps, FAQ } from '../components/landing/Sections';
import './Landing.css';

export default function Landing(){
  return <div className="mm"><a className="mm-skip" href="#content">Đến nội dung chính</a><Navbar/>
    <main id="content" tabIndex={-1}><Hero/><Features/><Steps/><Benefits/><FAQ/>
      <section className="mm-final"><div className="mm-wrap"><h2>Sẵn sàng cho buổi học đầu tiên?</h2><p>Bắt đầu từ mục tiêu của bạn và tìm người đồng hành cùng MindMatch.</p><div className="mm-actions"><AccountLink/><AccountLink login secondary/></div></div></section>
    </main><footer className="mm-wrap"><div className="mm-footer"><div><Brand/><p>Kết nối học viên và gia sư theo nhu cầu học tập.</p></div><div><h3>Khám phá</h3>{sections.slice(1,4).map(([id,label])=><a key={id} href={'#'+id}>{label}</a>)}</div><div><h3>Tài khoản &amp; Hỗ trợ</h3><AccountLink login secondary/><AccountLink secondary>Đăng ký</AccountLink><a href="#faq">Câu hỏi thường gặp</a><Link to="/help">Trung tâm trợ giúp</Link></div></div><small>© {new Date().getFullYear()} MindMatch</small></footer>
  </div>;
}
