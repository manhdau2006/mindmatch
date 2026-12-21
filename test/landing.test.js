import test from 'node:test';
import assert from 'node:assert/strict';
import React from 'react';
import { create, act } from 'react-test-renderer';
import { MemoryRouter } from 'react-router-dom';
import { createServer } from 'vite';

test('landing account destinations, registration entry and public interactions', async t => {
  const vite = await createServer({configFile:false,envFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true},plugins:[{
    name:'landing-fixtures',enforce:'pre',resolveId(id){
      if(id.endsWith('/context/AuthContext')) return '\0session';
      if(id.endsWith('/lib/firebase') || id==='./firebase') return '\0firebase';
    },load(id){
      if(id==='\0session') return 'export const useAuth=()=>globalThis.landingSession';
      if(id==='\0firebase') return 'export const auth=null,db=null,firebaseConfigured=false';
    }
  }]});
  let root;
  globalThis.document={getElementById:()=>null};
  globalThis.window={addEventListener(){},removeEventListener(){}};
  t.after(async()=>{act(()=>root?.unmount());await vite.close();delete globalThis.document;delete globalThis.window;delete globalThis.landingSession;});
  const Landing=(await vite.ssrLoadModule('/src/pages/Landing.jsx')).default;
  const Login=(await vite.ssrLoadModule('/src/pages/Login.jsx')).default;
  function render(Page,session,entry='/'){
    globalThis.landingSession=session;
    act(()=>{root?.unmount();root=create(React.createElement(MemoryRouter,{initialEntries:[entry],future:{v7_startTransition:true,v7_relativeSplatPath:true}},React.createElement(Page)))});
  }
  for(const [session,path] of [
    [{},'/login'],
    [{currentUser:{},emailVerified:false},'/verify-email'],
    [{currentUser:{},emailVerified:true},'/onboarding'],
    ...['mentor','mentee'].map(role=>[{currentUser:{},emailVerified:true,userProfile:{role,onboardingComplete:true}},'/dashboard']),
    [{currentUser:{},emailVerified:true,isAdmin:true},'/admin/tutors'],
  ]){
    render(Landing,session);
    const links=root.root.findAllByType('a');
    assert.ok(links.some(link=>link.props.href===path));
    for(const link of links.filter(link=>link.props.href.startsWith('#'))) assert.ok(root.root.findByProps({id:link.props.href.slice(1)}));
  }
  render(Landing,{});
  const panels = root.root.findAllByProps({className:'mm-benefits'});
  const roleButtons = root.root.findByProps({className:'mm-switch'}).findAllByType('button');
  assert.equal(panels[0].props['aria-hidden'],false);
  act(() => roleButtons[1].props.onClick());
  assert.equal(panels[0].props['aria-hidden'],true);
  assert.equal(panels[1].props['aria-hidden'],false);
  assert.ok(panels[1].findByType('aside').findByProps({className:'mm-request'}));
  act(() => roleButtons[0].props.onClick());
  assert.equal(panels[0].props['aria-hidden'],false);
  const question=root.root.findAllByProps({'aria-controls':'answer-3'})[0];
  act(() => question.props.onClick());
  assert.equal(root.root.findByProps({id:'answer-3'}).props.hidden,false);
  act(() => question.props.onClick());
  assert.equal(root.root.findByProps({id:'answer-3'}).props.hidden,true);
  const authLinks=root.root.findAll(x=>x.props.to==='/login'&&x.props.state).map(x=>x.props);
  for(const mode of ['register','login']){
    const link=authLinks.find(x=>x.state.mode===mode);
    assert.ok(link);
    render(Login,{}, {pathname:'/login',state:link.state});
    assert.equal(root.root.findByType('h1').children.join(''),mode==='register'?'Tạo tài khoản':'Đăng nhập');
  }
});
