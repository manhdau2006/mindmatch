import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CalendarDays, ChevronDown, ChevronRight, GraduationCap, BookOpen, CreditCard, MessageCircle, Minus, Plus, ShieldCheck, UserRound, Users } from 'lucide-react';
import { articles, categories, guides } from '../../data/helpContent';

import { matchRanges } from '../../lib/helpSearch';

const icons = { account: UserRound, matching: Users, booking: CalendarDays, payment: CreditCard, messages: MessageCircle, safety: ShieldCheck };

export function Categories({ selected, choose }) {
  return <section className="hc-section" aria-labelledby="hc-topics">
    <h2 id="hc-topics">Khám phá theo chủ đề</h2>
    <div className="hc-categories">{categories.map(({id,title,description}) => {
      const Icon = icons[id];
      return <button key={id} aria-pressed={selected === id} onClick={() => choose(id)}>
        <span className="hc-tile-icon"><Icon aria-hidden="true" size={21}/></span>
        <span><strong>{title}</strong><span className="hc-desc">{description}</span>
          <small>{articles.filter(a => a.category === id).length} bài viết</small></span>
        <ChevronRight size={16} aria-hidden="true"/>
      </button>;
    })}</div>
  </section>;
}

function Highlight({ text, query }) {
  const parts = [];
  let cursor = 0;
  for (const [start, end] of matchRanges(text, query)) {
    parts.push(text.slice(cursor, start), <mark key={start}>{text.slice(start, end)}</mark>);
    cursor = end;
  }
  return <>{parts}{text.slice(cursor)}</>;
}

export function ArticleList({ rows, expanded, toggle, related, query }) {
  const previews = Boolean(query.trim());
  return <div className="hc-articles">{rows.map(article => {
    const open = expanded === article.id;
    const other = articles.find(a => a.id === article.related);
    return <article key={article.id}>
      <h3><button id={'question-'+article.id} aria-controls={'answer-'+article.id} aria-expanded={open} onClick={() => toggle(open ? '' : article.id)}>
        <span>{previews && <small>{categories.find(c => c.id === article.category).title}</small>}<Highlight text={article.question} query={query}/></span>
        {open ? <Minus/> : <Plus/>}
      </button></h3>
      {previews && !open && <p className="hc-excerpt"><Highlight text={article.answer} query={query}/></p>}
      <div hidden={!open} id={'answer-'+article.id} className="hc-answer">
        <p>{article.answer}</p>
        <Link to={article.to} state={article.id === 'register' ? {mode:'register'} : undefined}>{article.label} <ArrowRight size={16}/></Link>
        {other && <button onClick={() => related(other.id)}>Đọc thêm · {other.question}</button>}
      </div>
    </article>;
  })}</div>;
}

const guideIcons = [BookOpen, GraduationCap, CalendarDays];

export function Guides() {
  return <section className="hc-section" id="guides"><h2>Hướng dẫn bắt đầu</h2>
    <div className="hc-guides">{guides.map(([audience,title,steps,to,label], index) => {
      const Icon = guideIcons[index];
      return <details key={title}>
      <summary>
        <span className="hc-tile-icon"><Icon size={20} aria-hidden="true"/></span>
        <span><small>{audience}</small>{title}</span>
        <ChevronDown size={18} className="hc-chevron" aria-hidden="true"/>
      </summary>
      <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol><Link to={to}>{label} →</Link>
    </details>;
    })}</div>
  </section>;
}
