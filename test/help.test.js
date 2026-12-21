import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { articles, categories, guides } from '../src/data/helpContent.js';
import { questions } from '../src/data/sharedFaq.js';
import { matchRanges, normalizeHelp, searchHelp } from '../src/lib/helpSearch.js';
import React from 'react';
import { act,create } from 'react-test-renderer';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

test('Vietnamese phrases, partial words, aliases and deterministic relevance',()=>{
  assert.equal(normalizeHelp('  ĐẶT   lịch '),'dat lich');
  for(const query of ['đặt lịch','DAT LICH','  ĐẶT   LỊCH ']) assert.equal(searchHelp(query)[0].id,'booking-request');
  for(const [query,id] of [['quen mat kh','password'],['doi lich','reschedule'],['phi nhan lop','fee'],['bao cao','report'],['lich ranh','availability'],['nhan tin','chat'],['dang ky tai khoan','register']]){
    assert.ok(searchHelp(query).some(a=>a.id===id));
  }
  for(const article of articles) assert.equal(searchHelp(article.question)[0].id,article.id);
  assert.equal(searchHelp('').length,24);
  assert.deepEqual(searchHelp('xxxxx'),[]);
});
test('highlight ranges preserve the original Vietnamese characters', () => {
  for (const text of ['ĐẶT lịch, đặt!', 'ĐẶT lịch, đặt!'.normalize('NFD')]) {
    const words = matchRanges(text, 'dat lich').map(([start, end]) => text.slice(start, end));
    assert.deepEqual(words, text.match(/[^ ,!]+/gu));
  }
  assert.deepEqual(matchRanges('Đặt', 'dat da'), [[0,3]]);
  assert.deepEqual(matchRanges('Đặt', '   '), []);
});
test('articles, shared answers, category counts, guides and actions resolve',()=>{
  const routes=readFileSync(new URL('../src/App.jsx',import.meta.url),'utf8');
  const ids=new Set(articles.map(a=>a.id));
  assert.equal(ids.size,articles.length);
  assert.deepEqual(categories.map(c=>searchHelp('',c.id).length),[5,4,5,4,3,3]);
  for(const a of articles){assert.ok(categories.some(c=>c.id===a.category));assert.ok(ids.has(a.related));assert.ok(routes.includes('path="'+a.to+'"'));}
  for(const guide of guides)assert.ok(routes.includes('path="'+guide[3]+'"'));
  for(const [question,answer] of questions) assert.ok(articles.find(a=>a.question===question)?.answer.startsWith(answer));
});

test('public search, filters, related answers and account shortcuts',async t=>{
  const vite=await createServer({configFile:false,envFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true},plugins:[{
    name:'help-fixtures',enforce:'pre',resolveId(id){if(id.endsWith('/context/AuthContext'))return '\0session';if(id==='./firebase')return '\0firebase';},
    load(id){if(id==='\0session')return 'export const useAuth=()=>globalThis.helpSession';if(id==='\0firebase')return 'export const db=null';}
  }]});
  globalThis.document={getElementById:()=>null};
  globalThis.requestAnimationFrame=fn=>fn();
  let root;
  t.after(async()=>{act(()=>root?.unmount());await vite.close();delete globalThis.document;delete globalThis.helpSession;delete globalThis.requestAnimationFrame;});
  const Help=(await vite.ssrLoadModule('/src/pages/Help.jsx')).default;
  const fetch=t.mock.method(globalThis,'fetch',()=>{throw Error('Unexpected request')});
  function render(session,entry='/help'){globalThis.helpSession=session;act(()=>{root?.unmount();root=create(React.createElement(MemoryRouter,{initialEntries:[entry],future:{v7_startTransition:true,v7_relativeSplatPath:true}},React.createElement(Help)))});}
  const click=button=>act(()=>button.props.onClick());
  const buttons=()=>root.root.findAllByType('button');
  const named=label=>buttons().find(b=>b.children.includes(label));
  render({});
  click(named('Đặt lịch'));
  assert.equal(root.root.findByType('input').props.value,'Đặt lịch');
  assert.ok(root.root.findByProps({id:'question-booking-request'}).findAllByType('mark').length >= 2);
  click(root.root.findByProps({id:'question-booking-request'}));
  assert.equal(root.root.findByProps({id:'answer-booking-request'}).props.hidden,false);
  click(root.root.findByProps({id:'answer-booking-request'}).findByType('button'));
  assert.equal(root.root.findByProps({id:'question-availability'}).props['aria-expanded'],true);
  click(root.root.findByProps({id:'question-availability'}));
  const category=()=>root.root.findByProps({className:'hc-categories'}).findAllByType('button');
  click(category()[3]);assert.equal(category()[3].props['aria-pressed'],true);
  click(named('Tất cả chủ đề'));assert.equal(category()[3].props['aria-pressed'],false);
  for(const [session,path] of [[{},'/login'],[{currentUser:{},emailVerified:true,userProfile:{onboardingComplete:true}},'/dashboard']]){
    render(session,'/help?article=missing');
    assert.match(JSON.stringify(root.toJSON()),/không tồn tại/);
    assert.ok(root.root.findAllByType('a').some(a=>a.props.href===path));
  }
  assert.equal(fetch.mock.callCount(),0);
});
