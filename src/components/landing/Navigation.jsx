import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { getAccountPath } from '../../lib/account';
import UserAvatar from '../UserAvatar';

export const sections = [['home','Trang chủ'],['features','Tính năng'],['how-it-works','Cách hoạt động'],['benefits','Dành cho bạn'],['faq','Câu hỏi thường gặp']];
export function Brand({ onClick }) {
  return <a onClick={onClick} href="#home" className="mm-brand"><img src="/mindmatch.svg" width="36" height="36" alt="" />MindMatch</a>;
}
export function AccountLink({ login, children, secondary, avatar }) {
  const session = useAuth();
  const user = session.currentUser;
  if (session.loading || session.checkingSession || (user && session.profileLoading)) return <span role="status">Đang tải…</span>;
  if (user && login) return null;
  const path = user ? getAccountPath(session) : '/login';
  const to = session.authError || session.profileError || path === '/profile' ? '/dashboard' : path;
  const labels = {'/dashboard':'Vào trang tổng quan','/onboarding':'Hoàn thiện hồ sơ','/verify-email':'Xác thực email','/admin/tutors':'Vào trang quản trị'};
  return <Link className={secondary ? 'mm-secondary' : 'mm-primary'} to={to} state={user ? undefined : {mode:login ? 'login' : 'register'}}>
    {avatar && user && <UserAvatar size={26} user={{name:user.displayName || session.userProfile?.fullName,avatar:user.photoURL || session.userProfile?.avatar}}/>}
    {user ? labels[to] : children || (login ? 'Đăng nhập' : 'Đăng ký ngay')}{!secondary && <ArrowUpRight size={16} aria-hidden="true"/>}
  </Link>;
}
export function Navbar() {
  const [open,setOpen] = useState(false);
  const [active,setActive] = useState('home');
  const toggle = useRef(null);
  useEffect(() => {
    function update() {
      const current = sections.filter(([id]) => document.getElementById(id)?.getBoundingClientRect().top <= 120).at(-1);
      setActive(current?.[0] || 'home');
    }
    update();
    window.addEventListener('scroll',update,{passive:true});
    return () => window.removeEventListener('scroll',update);
  },[]);
  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const desktop = window.matchMedia('(min-width: 1180px)');
    const close = () => setOpen(false);
    function escape(e) { if(e.key === 'Escape'){close(); toggle.current?.focus();} }
    window.addEventListener('keydown',escape);
    desktop.addEventListener('change',close);
    return () => {document.body.style.overflow = previousOverflow;window.removeEventListener('keydown',escape);desktop.removeEventListener('change',close);};
  },[open]);
  return <header className="mm-nav"><div className="mm-wrap mm-navrow"><Brand onClick={()=>setOpen(false)}/><div className="mm-mobile-login"><AccountLink login secondary/></div>
    <button ref={toggle} className="mm-toggle" aria-label={open?'Đóng menu':'Mở menu'} aria-expanded={open} aria-controls="mm-links" onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button>
    <div id="mm-links" className={'mm-links '+(open?'is-open':'')} onClick={()=>setOpen(false)}>
      <nav aria-label="Điều hướng chính">{sections.map(([id,label])=><a key={id} href={'#'+id} aria-current={active===id?'location':undefined}>{label}</a>)}</nav>
      <div className="mm-actions"><AccountLink login secondary/><AccountLink avatar/></div>
    </div></div></header>;
}
