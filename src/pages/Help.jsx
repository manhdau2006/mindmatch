import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { BookOpen, Search, ShieldCheck, X } from 'lucide-react';
import { AccountLink } from '../components/landing/Navigation';
import { Categories, ArticleList, Guides } from '../components/help/HelpLibrary';
import { articles, categories, featured } from '../data/helpContent';
import { searchHelp } from '../lib/helpSearch';
import './Help.css';

const suggestions = ['Đặt lịch','Tìm gia sư','Thanh toán','Nhắn tin','Đăng ký tài khoản','Báo cáo vi phạm'];

export default function Help() {
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [all, setAll] = useState(false);
  const input = useRef(null);
  const results = useRef(null);
  const expanded = params.get('article') || '';
  const selected = categories.find(c => c.id === category);
  const filtering = Boolean(query.trim() || category || all);
  const matched = searchHelp(query, category);
  const rows = filtering ? matched : matched.filter(a => featured.includes(a.id) || a.id === expanded);
  const title = query.trim() ? `${matched.length} kết quả cho “${query.trim()}”`
    : selected?.title || (all ? 'Tất cả bài viết' : 'Câu hỏi thường gặp');

  function toggle(id) { setParams(id ? {article:id} : {}, {replace:true, preventScrollReset:true}); }
  function search(value) { setQuery(value); toggle(''); }
  function focusResults() { requestAnimationFrame(() => results.current?.focus()); }
  function choose(id) { setCategory(id); setQuery(''); setAll(false); toggle(''); focusResults(); }
  function reset() { setQuery(''); setCategory(''); setAll(false); toggle(''); input.current?.focus(); }
  function openRelated(id) { setQuery(''); setCategory(''); setAll(false); toggle(id); }
  useEffect(() => {
    if (expanded) document.getElementById('question-'+expanded)?.focus();
  }, [expanded]);

  return <div className="hc"><a className="hc-skip" href="#help-main">Đến nội dung chính</a>
    <header><nav className="hc-wrap hc-nav" aria-label="Điều hướng trợ giúp">
      <Link className="hc-brand" to="/"><img src="/mindmatch.svg" width="36" height="36" alt=""/>MindMatch</Link>
      <div><AccountLink login secondary/><AccountLink avatar/></div>
    </nav></header>
    <main id="help-main">
      <section className="hc-hero"><div className="hc-wrap">
        <p className="hc-eyebrow"><BookOpen size={17}/> Trung tâm trợ giúp</p>
        <h1>Bạn cần hỗ trợ điều gì?</h1>
        <p>Tìm câu trả lời và hướng dẫn để học tập, kết nối và giảng dạy cùng MindMatch.</p>
        <form role="search" onSubmit={e => {e.preventDefault(); if(query.trim()) focusResults();}}>
          <Search aria-hidden="true"/><label className="sr-only" htmlFor="help-search">Tìm kiếm câu hỏi hoặc hướng dẫn</label>
          <input id="help-search" ref={input} value={query} placeholder="Tìm kiếm câu hỏi hoặc hướng dẫn…" onChange={e => search(e.target.value)}
            onKeyDown={e => {if(e.nativeEvent.isComposing || e.keyCode===229){if(e.key==='Enter') e.preventDefault(); return;} if(e.key==='Escape'){search('');} }}/>
          {query && <button aria-label="Xóa từ khóa" type="button" onClick={()=>{search('');input.current.focus();}}><X size={18}/></button>}
        </form>
        <div className="hc-chips" aria-label="Chủ đề thường gặp">{suggestions.map(term=><button key={term} onClick={()=>{setCategory('');search(term);focusResults();}}>{term}</button>)}</div>
      </div></section>
      <div className="hc-wrap">
        {!filtering && <Categories selected={category} choose={choose}/>}
        <section className="hc-section hc-reading" aria-labelledby="hc-results">
          <div className="hc-heading"><h2 ref={results} tabIndex={-1} id="hc-results" aria-live="polite">{title}</h2>
            {(filtering || expanded) && <button onClick={reset}>Tất cả chủ đề</button>}
          </div>
          {selected && <button className="hc-filter" onClick={()=>setCategory('')}>Bỏ lọc · {selected.title} ×</button>}
          {expanded && !articles.some(a=>a.id===expanded) && <p>Bài viết này không tồn tại. Bạn có thể chọn câu hỏi bên dưới.</p>}
          {rows.length ? <ArticleList rows={rows} expanded={expanded} toggle={toggle} related={openRelated} query={query}/> :
            <div className="hc-empty"><Search/><h3>Không tìm thấy kết quả phù hợp.</h3><p>Hãy thử từ khóa ngắn hơn hoặc chọn một chủ đề bên dưới.</p><button onClick={reset}>Xóa tìm kiếm</button></div>}
          {!filtering && <button className="hc-all" onClick={()=>{setAll(true);focusResults();}}>Xem tất cả {articles.length} bài viết →</button>}
        </section>
        {filtering && <Categories selected={category} choose={choose}/>}
        <Guides/>
        <section className="hc-assist"><div><ShieldCheck/><h2>An toàn khi sử dụng MindMatch</h2><p>Trao đổi tôn trọng, giữ riêng mật khẩu và mã xác thực. Kiểm tra kỹ người nhận, lịch học và chi tiết giao dịch. Nếu gặp hành vi không phù hợp, mở hội thoại, chọn báo cáo người dùng và nêu lý do.</p><Link to="/messages">Mở tin nhắn để báo cáo →</Link></div>
          <div><h2>Bạn vẫn cần hỗ trợ?</h2><p>Chọn vấn đề bạn đang gặp để xem hướng dẫn cụ thể.</p><button onClick={()=>choose('account')}>Trợ giúp tài khoản →</button><button onClick={()=>choose('payment')}>Trợ giúp thanh toán →</button></div>
        </section>
      </div>
    </main><footer className="hc-wrap"><span>© {new Date().getFullYear()} MindMatch</span><Link to="/">Về trang chủ</Link></footer>
  </div>;
}
