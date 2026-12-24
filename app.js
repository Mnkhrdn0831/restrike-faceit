/* RE:STRIKE — Supabase authentication + authenticated dashboard shell.
   Uses only the public publishable key. Matchmaking actions remain preview-only until a server is connected. */
(() => {
  'use strict';
  const SUPABASE_URL = 'https://ovltyxxpmheapiuxmqcn.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_4HrPgBUiHO7u8gvO8jqTaw_WMQEQICE';
  const $ = (s, r=document) => r.querySelector(s);
  const $$ = (s, r=document) => [...r.querySelectorAll(s)];
  const modal=$('#authModal'), form=$('#authForm'), message=$('#formMessage'), title=$('#modalTitle');
  const copy=$('.modal-copy'), closeButton=$('#closeModal'), mobileMenu=$('#mobileMenu'), mainNav=$('#mainNav');
  const home=$('#home'), footer=$('footer'), dashboard=$('#dashboard');
  const nicknameInput=$('input[placeholder="Your in-game name"]',form)||$('input[autocomplete="nickname"]',form);
  const discordButton=$('#discordLogin'), forgotButton=$('#forgotPassword'), authSwitch=$('#authSwitch'), languageSelect=$('#languageSelect');
  const emailInput=$('input[type="email"]',form), passwordInput=$('input[type="password"]',form), submitButton=$('button[type="submit"]',form);
  if(!modal||!form||!message||!title||!closeButton||!dashboard||!emailInput||!passwordInput||!submitButton){console.error('RE:STRIKE: required page elements missing.');return;}
  let supabaseClient=null, authMode='register', currentUser=null, currentParty=null;
  const translations={
    en:{home:'HOME',leaderboard:'LEADERBOARD',how:'HOW TO PLAY',login:'LOG IN',play:'PLAY NOW',hero:'THE COMPETITIVE ARENA FOR RE:STRIKE',start:'START PLAYING',rankings:'VIEW RANKINGS',welcome:'Queue up. Face the best. Climb the ranks.',forgot:'Forgot password?',create:'Create account',existing:'Already have an account?',newUser: "Don't have an account?"},
    ru:{home:'ГЛАВНАЯ',leaderboard:'РЕЙТИНГ',how:'КАК ИГРАТЬ',login:'ВОЙТИ',play:'ИГРАТЬ',hero:'СОРЕВНОВАТЕЛЬНАЯ АРЕНА RE:STRIKE',start:'НАЧАТЬ ИГРУ',rankings:'СМОТРЕТЬ РЕЙТИНГ',welcome:'Вступай в очередь. Сражайся с лучшими. Поднимайся в рейтинге.',forgot:'Забыли пароль?',create:'Создать аккаунт',existing:'Уже есть аккаунт?',newUser:'Нет аккаунта?'},
    tr:{home:'ANA SAYFA',leaderboard:'SIRALAMA',how:'NASIL OYNANIR',login:'GİRİŞ',play:'OYNA',hero:'RE:STRIKE REKABET ARENASI',start:'OYUNA BAŞLA',rankings:'SIRALAMAYI GÖR',welcome:'Sıraya gir. En iyilerle mücadele et. Yüksel.',forgot:'Şifreni mi unuttun?',create:'Hesap oluştur',existing:'Zaten hesabın var mı?',newUser:'Hesabın yok mu?'}
  };
  function applyLanguage(lang){
    const t=translations[lang]||translations.en; document.documentElement.lang=lang;
    const nav=$$('#mainNav a'); if(nav[0])nav[0].textContent=t.home; if(nav[1])nav[1].textContent=t.leaderboard; if(nav[2])nav[2].textContent=t.how;
    $$('[data-open-auth="login"]').forEach(b=>{if(!currentUser)b.textContent=t.login;});
    $$('[data-open-auth="register"]').forEach(b=>{if(!currentUser)b.innerHTML=`${t.play} <span>↗</span>`;});
    const eyebrow=$('.hero-copy .eyebrow'); if(eyebrow)eyebrow.innerHTML=`<i></i> ${t.hero}`;
    const heroP=$('.hero-copy>p'); if(heroP)heroP.innerHTML=`${t.welcome}<br>Every match is a chance to make your mark.`;
    const start=$('.hero-actions [data-open-auth="register"]'); if(start)start.innerHTML=`${t.start} <span>↗</span>`;
    const rank=$('.hero-actions .text-link'); if(rank)rank.innerHTML=`${t.rankings} <span>→</span>`;
    if(forgotButton)forgotButton.textContent=t.forgot;
    if(authSwitch)authSwitch.innerHTML=authMode==='login'?`${t.newUser} <button type="button" data-auth-switch="register">${t.create}</button>`:`${t.existing} <button type="button" data-auth-switch="login">${t.login}</button>`;
  }
  function setMessage(t,err=false){message.textContent=t;message.style.color=err?'#ff6b6b':'';}
  function setMode(mode){
    authMode=mode==='login'?'login':'register'; const login=authMode==='login';
    modal.hidden=false; title.innerHTML=login?'WELCOME <em>BACK.</em>':'CREATE YOUR <em>ACCOUNT.</em>';
    if(copy)copy.textContent=login?'Log in to your RE:STRIKE player account.':'Create your player account to enter the competitive arena.';
    const label=nicknameInput?.closest('label'); if(label)label.hidden=login;
    if(emailInput.closest('label'))emailInput.closest('label').hidden=false;
    if(passwordInput.closest('label'))passwordInput.closest('label').hidden=false;
    if(authSwitch)authSwitch.hidden=false;
    if(nicknameInput)nicknameInput.required=!login;
    submitButton.type='submit';submitButton.disabled=false;
    submitButton.innerHTML=login?'LOG IN <span>↗</span>':'CREATE ACCOUNT <span>↗</span>';
    if(forgotButton)forgotButton.hidden=!login;
    if(authSwitch)authSwitch.innerHTML=login?'Don’t have an account? <button type="button" data-auth-switch="register">Create account</button>':'Already have an account? <button type="button" data-auth-switch="login">Log in</button>';
    if(discordButton)discordButton.hidden=false;
    setMessage('');form.reset();(login?emailInput:nicknameInput||emailInput).focus();
  }
  function showAuthButtons(session){
    const signed=Boolean(session?.user);
    $$('[data-open-auth="login"]').forEach(b=>{b.textContent=signed?'ACCOUNT':'LOG IN';b.dataset.openAuth=signed?'account':'login';});
    $$('[data-open-auth="register"]').forEach(b=>{b.textContent=signed?'OPEN DASHBOARD':'PLAY NOW ↗';b.dataset.openAuth=signed?'dashboard':'register';});
  }
  function showDashboard(user){
    currentUser=user||null;
    const signed=Boolean(user);
    dashboard.hidden=!signed;
    if(home)home.hidden=signed;
    if(footer)footer.hidden=signed;
    if(signed){
      const meta=user.user_metadata||{};
      const nick=meta.nickname||meta.username||meta.display_name||(user.email||'PLAYER').split('@')[0];
      $('#dashNickname').textContent=nick.toUpperCase();
      $('#dashAvatar').textContent=nick.slice(0,1).toUpperCase();
      $('#profileNickname').textContent=nick.toUpperCase();
      $('#profileAvatar').textContent=nick.slice(0,1).toUpperCase();
      $('#dashEmail').textContent=user.email||'SIGNED IN';
      $('#profileEmail').textContent=user.email||'';
      const rankCard=$('.dash-rank-card strong'); if(rankCard) rankCard.textContent=meta.rank||'UNRANKED';
      const partyOwner=$('#partyOwner'); if(partyOwner) partyOwner.textContent=nick+' · Party leader';
      document.body.classList.add('is-authenticated');
      showView('overview');
      loadSocialData().catch(err=>console.error('Social data load:',err));
    }else{
      document.body.classList.remove('is-authenticated');
    }
    showAuthButtons(signed?{user}:null);
  }
  function showView(name){
    $$('.dash-view').forEach(v=>v.hidden=v.dataset.view!==name);
    $$('.dash-nav').forEach(b=>b.classList.toggle('active',b.dataset.dashView===name));
    const titles={overview:'PLAYER OVERVIEW',play:'COMPETITIVE MATCHMAKING',party:'PARTY / LOBBY',friends:'PLAYER FRIENDS',ranking:'GLOBAL RANKINGS',matches:'MATCH HISTORY',profile:'PLAYER PROFILE'};
    $('#dashPageTitle').textContent=titles[name]||'PLAYER OVERVIEW';
  }
  async function signOut(){
    if(!supabaseClient)return;
    const {error}=await supabaseClient.auth.signOut();
    if(error){alert(error.message);return;}
    showDashboard(null);showAuthButtons(null);
  }
  function closeModal(){modal.hidden=true;}
  if(!window.supabase?.createClient){setMessage('Supabase library did not load. Refresh and try again.',true);}
  else{
    supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
    supabaseClient.auth.getSession().then(({data,error})=>{if(error)console.error(error);showDashboard(data?.session?.user||null);});
    supabaseClient.auth.onAuthStateChange((event,session)=>{if(event==='PASSWORD_RECOVERY'){authMode='reset';modal.hidden=false;title.innerHTML='RESET <em>PASSWORD.</em>';if(copy)copy.textContent='Choose a new password for your RE:STRIKE account.';const nickLabel=nicknameInput?.closest('label');if(nickLabel)nickLabel.hidden=true;emailInput.closest('label').hidden=true;passwordInput.closest('label').hidden=false;passwordInput.required=true;passwordInput.value='';submitButton.innerHTML='SAVE NEW PASSWORD <span>↗</span>';if(discordButton)discordButton.hidden=true;if(forgotButton)forgotButton.hidden=true;if(authSwitch)authSwitch.hidden=true;setMessage('');}showDashboard(session?.user||null);});
  }
  $$('[data-open-auth]').forEach(button=>button.addEventListener('click',()=>{
    const mode=button.dataset.openAuth;
    if(mode==='account'||mode==='dashboard'){if(currentUser)showDashboard(currentUser);else setMode('login');}
    else setMode(mode);
  }));
  closeButton.addEventListener('click',closeModal);
  if(languageSelect){
    languageSelect.addEventListener('change',()=>{applyLanguage(languageSelect.value);try{localStorage.setItem('restrike-language',languageSelect.value);}catch(_){}});
    let saved='en';try{saved=localStorage.getItem('restrike-language')||'en';}catch(_){} languageSelect.value=saved;applyLanguage(saved);
  }
  authSwitch?.addEventListener('click',e=>{const b=e.target.closest('[data-auth-switch]');if(b)setMode(b.dataset.authSwitch);});
  discordButton?.addEventListener('click',async()=>{
    if(!supabaseClient){setMessage('Supabase is not ready. Refresh and try again.',true);return;}
    discordButton.disabled=true;discordButton.textContent='CONNECTING TO DISCORD…';
    try{const {error}=await supabaseClient.auth.signInWithOAuth({provider:'discord',options:{redirectTo:window.location.origin}});if(error)throw error;}
    catch(err){setMessage(err.message||'Discord login failed.',true);discordButton.disabled=false;discordButton.innerHTML='<span class="discord-mark">◉</span> CONTINUE WITH DISCORD';}
  });
  forgotButton?.addEventListener('click',async()=>{
    const email=emailInput.value.trim();if(!email){setMessage('Enter your email address first.',true);emailInput.focus();return;}
    try{const {error}=await supabaseClient.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin});if(error)throw error;setMessage('Password reset link sent. Check your email.');}
    catch(err){setMessage(err.message||'Could not send reset email.',true);}
  });
  modal.addEventListener('click',e=>{if(e.target===modal)closeModal();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)closeModal();});
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(!supabaseClient){setMessage('Supabase холболт ачаалагдсангүй. Refresh хийгээд дахин оролдоно уу.',true);return;}
    const email=emailInput.value.trim(),password=passwordInput.value,nickname=nicknameInput?.value.trim()||'';
    if(authMode==='reset'){if(password.length<8){setMessage('Password must be at least 8 characters.',true);return;}submitButton.disabled=true;try{const {error}=await supabaseClient.auth.updateUser({password});if(error)throw error;setMessage('Password updated. You can now sign in.');authMode='login';setTimeout(()=>{closeModal();setMode('login');},900);}catch(err){setMessage(err.message||'Could not update password.',true);}finally{submitButton.disabled=false;}return;}
    if(authMode==='register'&&nickname.length<3){setMessage('Nickname must be at least 3 characters.',true);nicknameInput?.focus();return;}
    submitButton.disabled=true;submitButton.textContent=authMode==='login'?'LOGGING IN…':'CREATING ACCOUNT…';setMessage('Connecting securely to Supabase…');
    try{
      if(authMode==='register'){
        const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:{nickname,username:nickname,display_name:nickname}}});
        if(error)throw error;
        if(data.session){setMessage('Account created. Welcome to RE:STRIKE!');showDashboard(data.session.user);setTimeout(closeModal,500);}
        else setMessage('Registration received. Check your email, confirm your account, then log in.');
      }else{
        const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});if(error)throw error;
        showDashboard(data.user);setMessage('Login successful. Welcome back!');setTimeout(closeModal,450);
      }
    }catch(err){console.error('RE:STRIKE auth error:',err);setMessage(err.message||'Authentication failed. Please try again.',true);}
    finally{submitButton.disabled=false;submitButton.innerHTML=authMode==='login'?'LOG IN <span>↗</span>':'CREATE ACCOUNT <span>↗</span>';}
  });
  async function getProfiles(ids){
    const unique=[...new Set((ids||[]).filter(Boolean))];
    if(!unique.length)return [];
    const {data,error}=await supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo,rank,country').in('id',unique);
    if(error)throw error;return data||[];
  }
  function playerLabel(profile){return profile?.display_name||profile?.username||'PLAYER';}
  function setSocialMessage(id,text,isError=false){const el=$(id);if(el){el.textContent=text;el.classList.toggle('is-error',isError);}}
  async function loadFriends(){
    if(!currentUser)return;
    const {data,error}=await supabaseClient.from('user_friendships').select('*').or(`user_low.eq.${currentUser.id},user_high.eq.${currentUser.id}`).order('created_at',{ascending:false});
    if(error)throw error;
    const rows=data||[], ids=rows.map(r=>r.user_low===currentUser.id?r.user_high:r.user_low), profiles=await getProfiles(ids), byId=Object.fromEntries(profiles.map(p=>[p.id,p]));
    const accepted=rows.filter(r=>r.status==='accepted');
    $('#friendsList').innerHTML=accepted.length?accepted.map(r=>{const id=r.user_low===currentUser.id?r.user_high:r.user_low,p=byId[id];return `<div class="social-row"><div class="social-avatar">${escapeHtml(playerLabel(p).slice(0,1).toUpperCase())}</div><div class="social-player"><strong>${escapeHtml(playerLabel(p))}</strong><small>${escapeHtml(p?.rank||'UNRANKED')} · ${Number(p?.elo||0)} ELO</small></div><button class="btn btn-ghost social-small" data-remove-friend="${id}">REMOVE</button></div>`;}).join(''):'<p class="dash-note">No friends yet. Search for players above.</p>';
    const incoming=rows.filter(r=>r.status==='pending'&&r.requested_by!==currentUser.id);
    $('#friendRequestsList').innerHTML=incoming.length?incoming.map(r=>{const p=byId[r.requested_by];return `<div class="social-row"><div class="social-avatar">${escapeHtml(playerLabel(p).slice(0,1).toUpperCase())}</div><div class="social-player"><strong>${escapeHtml(playerLabel(p))}</strong><small>WANTS TO BE YOUR FRIEND</small></div><button class="btn btn-primary social-small" data-accept-friend="${r.id}">ACCEPT</button></div>`;}).join(''):'<p class="dash-note">No new friend requests.</p>';
  }
  function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  async function searchProfiles(term){
    const q=term.trim();if(q.length<2)throw new Error('Enter at least 2 characters.');
    const {data,error}=await supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo,rank').or(`username.ilike.%${q}%,display_name.ilike.%${q}%`).neq('id',currentUser.id).limit(12);
    if(error)throw error;return data||[];
  }
  async function loadParty(){
    if(!currentUser)return;
    const {data:membership,error}=await supabaseClient.from('party_members').select('party_id,member_role').eq('user_id',currentUser.id).maybeSingle();
    if(error)throw error;
    currentParty=null;
    if(membership){
      const {data:party,error:partyError}=await supabaseClient.from('parties').select('*').eq('id',membership.party_id).maybeSingle();if(partyError)throw partyError;
      if(party){const {data:members,error:membersError}=await supabaseClient.from('party_members').select('user_id,member_role,joined_at').eq('party_id',party.id).order('joined_at');if(membersError)throw membersError;const profiles=await getProfiles((members||[]).map(m=>m.user_id));const byId=Object.fromEntries(profiles.map(p=>[p.id,p]));currentParty={...party,members:members||[],profiles:byId};}
    }
    const slots=$('#partySlots');
    if(!currentParty){$('#partyStatus').textContent='SOLO';slots.innerHTML=`<div class="party-slot"><b>01</b><span>${escapeHtml(currentUser.user_metadata?.nickname||currentUser.email||'You')} · You</span><em>READY</em></div>${[2,3,4,5].map(n=>`<div class="party-slot"><b>0${n}</b><span>Waiting for player</span><em>EMPTY</em></div>`).join('')}`;$('#createPartyButton').hidden=false;$('#leavePartyButton').hidden=true;setSocialMessage('#partyMessage','You are not in a party. Create one and invite up to 4 friends.');$('#partyChatMessages').innerHTML='<p class="dash-note">Join a party to use chat.</p>';}
    else{const leader=currentParty.leader_id===currentUser.id;$('#partyStatus').textContent=`${currentParty.members.length}/5 PLAYERS`;slots.innerHTML=currentParty.members.map((m,i)=>{const p=currentParty.profiles[m.user_id];return `<div class="party-slot"><b>0${i+1}</b><span>${escapeHtml(playerLabel(p))}${m.user_id===currentUser.id?' · You':''}</span><em>${m.member_role==='leader'?'LEADER':'MEMBER'}</em></div>`;}).join('')+Array.from({length:5-currentParty.members.length},(_,i)=>`<div class="party-slot"><b>0${currentParty.members.length+i+1}</b><span>Waiting for player</span><em>EMPTY</em></div>`).join('');$('#createPartyButton').hidden=true;$('#leavePartyButton').hidden=false;setSocialMessage('#partyMessage',leader?'You are the party leader. Invite friends to fill your squad.':'You are in this party. Only the leader can invite players.');await loadPartyChat();}
    await loadPartyInvites();
  }
  async function loadPartyInvites(){
    const {data,error}=await supabaseClient.from('party_invites').select('id,party_id,inviter_id,created_at,expires_at').eq('invitee_id',currentUser.id).eq('status','pending').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false});if(error)throw error;
    const list=$('#partyInvitesList');if(!data?.length){list.innerHTML='<p class="dash-note">No pending invitations.</p>';return;}
    const profiles=await getProfiles(data.map(x=>x.inviter_id)),byId=Object.fromEntries(profiles.map(p=>[p.id,p]));list.innerHTML=data.map(inv=>`<div class="social-row"><div class="social-player"><strong>${escapeHtml(playerLabel(byId[inv.inviter_id]))}</strong><small>PARTY INVITATION</small></div><button class="btn btn-primary social-small" data-party-accept="${inv.id}">JOIN</button><button class="btn btn-ghost social-small" data-party-decline="${inv.id}">DECLINE</button></div>`).join('');
  }
  async function loadPartyChat(){
    if(!currentParty)return;const {data,error}=await supabaseClient.from('party_messages').select('id,sender_id,body,created_at').eq('party_id',currentParty.id).order('created_at',{ascending:true}).limit(60);if(error)throw error;
    const profiles=await getProfiles((data||[]).map(m=>m.sender_id)),byId=Object.fromEntries(profiles.map(p=>[p.id,p]));const box=$('#partyChatMessages');box.innerHTML=data?.length?data.map(m=>`<div class="chat-line"><strong>${escapeHtml(playerLabel(byId[m.sender_id]))}</strong><span>${escapeHtml(m.body)}</span><small>${new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</small></div>`).join(''):'<p class="dash-note">No messages yet. Say hello to your party.</p>';box.scrollTop=box.scrollHeight;
  }
  async function loadLeaderboard(){
    const body=$('#leaderboardRows'), status=$('#leaderboardMessage');
    if(!body||!supabaseClient)return;
    if(status)status.textContent='Loading global rankings…';
    body.innerHTML='<tr><td colspan="5">Loading leaderboard…</td></tr>';
    try{
      const {data,error}=await supabaseClient.from('profiles')
        .select('id,username,display_name,avatar_url,elo,rank,country')
        .order('elo',{ascending:false,nullsFirst:false}).limit(100);
      if(error)throw error;
      const players=data||[];
      if(!players.length){
        body.innerHTML='<tr><td colspan="5">No ranked players yet.</td></tr>';
        if(status)status.textContent='Rankings update when player ELO is recorded.';
        return;
      }
      body.innerHTML=players.map((p,i)=>{
        const name=playerLabel(p), elo=Number(p.elo||0);
        const rank=p.rank|| (elo>0?'RANKED':'UNRANKED');
        return `<tr class="${currentUser&&p.id===currentUser.id?'is-current-player':''}">
          <td class="leaderboard-position">${i+1}</td>
          <td><span class="leaderboard-player"><span class="leaderboard-avatar">${escapeHtml(name.slice(0,1).toUpperCase())}</span><strong>${escapeHtml(name)}${currentUser&&p.id===currentUser.id?' (YOU)':''}</strong></span></td>
          <td>${escapeHtml(rank)}</td><td class="leaderboard-elo">${elo.toLocaleString()}</td><td>${escapeHtml(p.country||'—')}</td>
        </tr>`;
      }).join('');
      if(status)status.textContent=`Showing ${players.length} players · sorted by ELO`;
    }catch(err){
      console.error('Leaderboard load:',err);
      body.innerHTML=`<tr><td colspan="5">Could not load rankings: ${escapeHtml(err.message||'Unknown error')}</td></tr>`;
      if(status)status.textContent='Check profiles table access and ELO columns.';
    }
  }
  async function loadSocialData(){if(!supabaseClient||!currentUser)return;try{await Promise.all([loadFriends(),loadParty()]);}catch(e){console.error(e);setSocialMessage('#partyMessage',e.message||'Could not load social data.',true);}}
  $('#friendSearchForm')?.addEventListener('submit',async e=>{e.preventDefault();const out=$('#friendSearchResults');out.innerHTML='<p class="dash-note">Searching…</p>';try{const players=await searchProfiles($('#friendSearchInput').value);if(!players.length){out.innerHTML='<p class="dash-note">No players found.</p>';return;}const {data:existing,error}=await supabaseClient.from('user_friendships').select('user_low,user_high,status,requested_by').or(`user_low.eq.${currentUser.id},user_high.eq.${currentUser.id}`);if(error)throw error;out.innerHTML=players.map(p=>{const row=(existing||[]).find(r=>r.user_low===p.id||r.user_high===p.id);const label=row?(row.status==='accepted'?'FRIENDS':row.requested_by===currentUser.id?'REQUEST SENT':'REQUEST RECEIVED'):'ADD FRIEND';return `<div class="social-row"><div class="social-avatar">${escapeHtml(playerLabel(p).slice(0,1).toUpperCase())}</div><div class="social-player"><strong>${escapeHtml(playerLabel(p))}</strong><small>${escapeHtml(p.rank||'UNRANKED')} · ${Number(p.elo||0)} ELO</small></div><button class="btn btn-primary social-small" data-add-friend="${p.id}" ${row?'disabled':''}>${label}</button></div>`;}).join('');}catch(err){out.innerHTML=`<p class="dash-note is-error">${escapeHtml(err.message)}</p>`;}});
  $('#friendSearchResults')?.addEventListener('click',async e=>{const b=e.target.closest('[data-add-friend]');if(!b)return;try{const other=b.dataset.addFriend,low=currentUser.id<other?currentUser.id:other,high=currentUser.id<other?other:currentUser.id;const {error}=await supabaseClient.from('user_friendships').insert({user_low:low,user_high:high,requested_by:currentUser.id});if(error)throw error;b.disabled=true;b.textContent='REQUEST SENT';await loadFriends();}catch(err){alert(err.message);}});
  $('#friendRequestsList')?.addEventListener('click',async e=>{const b=e.target.closest('[data-accept-friend]');if(!b)return;try{const {error}=await supabaseClient.from('user_friendships').update({status:'accepted',updated_at:new Date().toISOString()}).eq('id',b.dataset.acceptFriend);if(error)throw error;await loadFriends();}catch(err){alert(err.message);}});
  $('#friendsList')?.addEventListener('click',async e=>{const b=e.target.closest('[data-remove-friend]');if(!b)return;if(!confirm('Remove this friend?'))return;try{const other=b.dataset.removeFriend,low=currentUser.id<other?currentUser.id:other,high=currentUser.id<other?other:currentUser.id;const {error}=await supabaseClient.from('user_friendships').delete().eq('user_low',low).eq('user_high',high);if(error)throw error;await loadFriends();}catch(err){alert(err.message);}});
  $('#createPartyButton')?.addEventListener('click',async()=>{const b=$('#createPartyButton');b.disabled=true;try{const {data:party,error}=await supabaseClient.from('parties').insert({leader_id:currentUser.id,name:`${currentUser.user_metadata?.nickname||'Player'} Party`}).select().single();if(error)throw error;const {error:memberError}=await supabaseClient.from('party_members').insert({party_id:party.id,user_id:currentUser.id,member_role:'leader'});if(memberError){await supabaseClient.from('parties').delete().eq('id',party.id);throw memberError;}await loadParty();}catch(err){alert(err.message);}finally{b.disabled=false;}});
  $('#leavePartyButton')?.addEventListener('click',async()=>{if(!currentParty)return;if(!confirm('Leave this party?'))return;try{const {error}=await supabaseClient.from('party_members').delete().eq('party_id',currentParty.id).eq('user_id',currentUser.id);if(error)throw error;if(currentParty.leader_id===currentUser.id){await supabaseClient.from('parties').update({status:'closed'}).eq('id',currentParty.id);}await loadParty();}catch(err){alert(err.message);}});
  $('#partyInviteForm')?.addEventListener('submit',async e=>{e.preventDefault();if(!currentParty){setSocialMessage('#partyMessage','Create or join a party first.',true);return;}if(currentParty.leader_id!==currentUser.id){setSocialMessage('#partyMessage','Only the party leader can send invites.',true);return;}if(currentParty.members.length>=5){setSocialMessage('#partyMessage','Your party is full.',true);return;}try{const players=await searchProfiles($('#partyInviteName').value);const target=players[0];if(!target)throw new Error('Player not found.');const {error}=await supabaseClient.from('party_invites').insert({party_id:currentParty.id,inviter_id:currentUser.id,invitee_id:target.id});if(error)throw error;setSocialMessage('#partyMessage',`Invitation sent to ${playerLabel(target)}.`);$('#partyInviteName').value='';}catch(err){setSocialMessage('#partyMessage',err.message,true);}});
  $('#partyInvitesList')?.addEventListener('click',async e=>{const yes=e.target.closest('[data-party-accept]'),no=e.target.closest('[data-party-decline]');if(!yes&&!no)return;try{const {error}=await supabaseClient.rpc('respond_to_party_invite',{p_invite_id:(yes||no).dataset.partyAccept||(yes||no).dataset.partyDecline,p_accept:Boolean(yes)});if(error)throw error;await loadParty();}catch(err){alert(err.message);}});
  $('#partyChatForm')?.addEventListener('submit',async e=>{e.preventDefault();if(!currentParty)return;const input=$('#partyChatInput'),body=input.value.trim();if(!body)return;try{const {error}=await supabaseClient.from('party_messages').insert({party_id:currentParty.id,sender_id:currentUser.id,body});if(error)throw error;input.value='';await loadPartyChat();}catch(err){alert(err.message);}});
  $$('.dash-nav').forEach(b=>b.addEventListener('click',()=>{showView(b.dataset.dashView);if(b.dataset.dashView==='friends')loadFriends().catch(e=>console.error(e));if(b.dataset.dashView==='party')loadParty().catch(e=>console.error(e));if(b.dataset.dashView==='ranking')loadLeaderboard();}));
  $('#refreshLeaderboard')?.addEventListener('click',loadLeaderboard);
  $$('[data-go-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.goView)));
  $('#dashLogout')?.addEventListener('click',signOut);
  $('#queueButton')?.addEventListener('click',()=>{
    const m=$('#queueMessage');m.textContent='Friends and Party are being connected. Live 10-player matchmaking is the next development stage.';
  });
  if(mobileMenu&&mainNav){mobileMenu.addEventListener('click',()=>{const open=mainNav.classList.toggle('open');mobileMenu.setAttribute('aria-expanded',String(open));});$$('a',mainNav).forEach(a=>a.addEventListener('click',()=>{mainNav.classList.remove('open');mobileMenu.setAttribute('aria-expanded','false');}));}
})();
