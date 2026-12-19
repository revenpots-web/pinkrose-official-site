'use strict';
(()=>{
 const api='https://dmgxrcdmqdaxfuepkmbm.supabase.co/';
 const key='sb_publishable_Bfk2SfZoSN7cl6xz7hAR2Q_4ZpfYhl0';
 const redirect='https://pinkrose.kr/wrd/delete-account/';
 const storage='wrd-withdraw-pkce';
 const el=id=>document.getElementById(id);
 const login=el('sign'), panel=el('review'), go=el('erase'), cancel=el('cancel'), text=el('status'), ack=el('ack');
 let token,nonce,timer,busy=false;
 function reset(message,done=false){
  clearTimeout(timer);token=nonce=null;busy=false;
  panel.hidden=true;ack.checked=false;go.disabled=true;cancel.disabled=ack.disabled=false;
  el('account').textContent='';login.disabled=false;login.hidden=done;text.textContent=message;
 }
 async function call(path,body,bearer){
  const headers={apikey:key,'Content-Type':'application/json'};
  if(bearer)headers.Authorization='Bearer '+bearer;
  const r=await fetch(api+path,{method:body?'POST':'GET',headers,body:body?JSON.stringify(body):undefined,
    redirect:'error',credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
  if(!r.ok)throw Error('request failed');
  return r.status===204?null:r.json();
 }
 const bytes=b=>btoa(String.fromCharCode(...new Uint8Array(b))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
 login.onclick=async()=>{
  if(location.origin!=='https://pinkrose.kr'){location.assign(redirect);return}
  login.disabled=true;
  try{
   const verifier=bytes(crypto.getRandomValues(new Uint8Array(48)));
   const challenge=bytes(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
   sessionStorage.setItem(storage,JSON.stringify({verifier,time:Date.now()}));
   location.assign(api+'auth/v1/authorize?'+new URLSearchParams({provider:'google',redirect_to:redirect,code_challenge:challenge,code_challenge_method:'s256',prompt:'select_account'}));
  }catch{reset('이 브라우저에서 로그인을 시작할 수 없습니다. 다른 브라우저를 이용해 주세요.')}
 };
 function level(count){
  const xp=Math.min(1000,Math.max(0,Number(count)||0))*1000;
  for(let l=2;l<=300;l++){
   const n=l-6, cost=l<6?[0,0,1000,2000,4000,6000][l]:9000+3000*n+Math.round(109000*n*(n-1)/(294*293));
   if(xp<cost)return l-1;
  }
  return 300;
 }
 function parse(s){try{return JSON.parse(s)||{}}catch{return {}}}
 async function callback(){
  const query=new URLSearchParams(location.search),code=query.get('code');
  if(!code&&!query.has('error')&&!location.hash)return;
  history.replaceState(null,'',location.pathname);
  login.disabled=true;text.textContent='연결한 게임 계정을 확인하고 있습니다.';
  try{
   const pending=parse(sessionStorage.getItem(storage));sessionStorage.removeItem(storage);
   if(!code||!pending.verifier||Date.now()-pending.time>600000)throw Error();
   const auth=await call('auth/v1/token?grant_type=pkce',{auth_code:code,code_verifier:pending.verifier});
   if(!auth.access_token||!auth.user?.identities?.some(i=>i.provider==='google'))throw Error();
   const bearer=auth.access_token;
   const rows=await call('rest/v1/wrd_guest_saves?select=owner_id,payload&limit=1',null,bearer);
   const review=await call('rest/v1/rpc/wrd_withdraw',{step:'review'},bearer);
   if(!review.nonce||review.guest!==false||rows.length&&rows[0].owner_id!==auth.user.id)throw Error();
   const save=rows[0]?.payload,profile=parse(save?.profile),progress=parse(save?.progress);
   const label=save?String(profile.nickname||'Guest').slice(0,40)+' · Lv. '+level(progress.clearCount):'저장된 게임 기록이 없습니다. 계정을 다시 확인해 주세요.';
   el('account').textContent=(auth.user.email||'Google')+' — '+label;
   token=bearer;nonce=review.nonce;login.hidden=true;panel.hidden=false;
   text.textContent='아래 계정이 맞는지 확인해 주세요. 3분 이내에 탈퇴를 확정할 수 있습니다.';
   timer=setTimeout(()=>reset('확인 시간이 지났습니다. 다시 로그인해 주세요.'),180000);
  }catch{reset('계정을 확인하지 못했습니다. 게임과 연결된 Google 계정으로 다시 로그인해 주세요.')}
 }
 ack.onchange=()=>{go.disabled=!ack.checked||busy};
 cancel.onclick=()=>{if(!busy)reset('취소했습니다. 게임 기록은 그대로 유지됩니다.')};
 go.onclick=async()=>{
  if(busy||!token||!nonce||!ack.checked||panel.hidden)return;
  if(!confirm('화이트로즈 디펜스 계정과 모든 진행 상황을 영구 삭제할까요? 이 작업은 되돌릴 수 없습니다.'))return;
  clearTimeout(timer);busy=go.disabled=cancel.disabled=ack.disabled=true;text.textContent='탈퇴 처리 중입니다.';
  try{
   const reply=await call('rest/v1/rpc/wrd_withdraw',{step:'DELETE_WHITE_ROSE',proof:nonce},token);
   if(reply.deleted!==true)throw Error();
   reset('화이트로즈 디펜스 계정과 서버의 게임 기록이 삭제되었습니다. Google 계정은 그대로 유지됩니다.',true);
  }catch{reset('삭제 결과를 확인할 수 없습니다. 연결 상태를 확인하고 문제가 계속되면 고객지원에 문의해 주세요.')}
 };
 window.addEventListener('pagehide',()=>reset(''));
 window.addEventListener('pageshow',e=>{if(e.persisted)reset('다시 로그인해 주세요.')});
 callback();
})();
