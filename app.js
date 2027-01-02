/* RS-FACEIT — Supabase Discord authentication + dashboard shell.
   Existing Supabase project retained. Competitive services require server-side implementation. */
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
  const emailInput=$('input[type="email"]',form), passwordInput=$('input[type="password"]',form), submitButton=$('button[type="submit"]',form);
  if(!modal||!form||!message||!title||!closeButton||!dashboard||!emailInput||!passwordInput||!submitButton){console.error('RE:STRIKE: required page elements missing.');return;}
  let supabaseClient=null, authMode='register', currentUser=null, currentParty=null, currentRole='member';
  let sessionUserId=null, pendingPartyId=null;
  function setMessage(t,err=false){message.textContent=t;message.style.color=err?'#ff6b6b':'';}
  function setMode(mode){
    authMode=mode==='login'?'login':'register'; const login=authMode==='login';
    modal.hidden=false; title.innerHTML=login?'WELCOME <em>BACK.</em>':'CREATE YOUR <em>ACCOUNT.</em>';
    if(copy)copy.textContent=login?'Log in to your RE:STRIKE player account.':'Create your player account to enter the competitive arena.';
    const label=nicknameInput?.closest('label'); if(label)label.hidden=login;
    if(nicknameInput)nicknameInput.required=!login;
    submitButton.type='submit';submitButton.disabled=false;
    submitButton.innerHTML=login?'LOG IN <span>↗</span>':'CREATE ACCOUNT <span>↗</span>';
    setMessage('');form.reset();(login?emailInput:nicknameInput||emailInput).focus();
  }
  function roleBadgeMarkup(role){
    const config={server_leader:{label:'SERVER LEADER',icon:'♛',cls:'role-leader'},staff:{label:'STAFF',icon:'⬟',cls:'role-staff'},moderator:{label:'MODERATOR',icon:'⬟',cls:'role-staff'},support:{label:'SUPPORT',icon:'⬟',cls:'role-staff'},member:{label:'MEMBER',icon:'✓',cls:'role-member'}};
    const item=config[role]||config.member;
    return `<span class="role-badge ${item.cls}"><span class="role-badge-icon" aria-hidden="true">${item.icon}</span><span>${item.label}</span></span>`;
  }
  const profileBootstrapByUser=new Map();
  async function syncAuthenticatedProfile(user){
    if(!supabaseClient||!user)return;
    if(profileBootstrapByUser.has(user.id)) return profileBootstrapByUser.get(user.id);
    const bootstrap=(async()=>{
    const meta=user.user_metadata||{};
    const identity=(user.identities||[]).find(item=>item.provider==='discord');
    const discord=identity?.identity_data||{};
    const fallback=(meta.global_name||meta.full_name||meta.nickname||meta.username||discord.global_name||discord.username||'PLAYER').trim();
    const {data:existing,error:readError}=await supabaseClient.from('profiles').select('id,username,display_name,avatar_url').eq('id',user.id).maybeSingle();
    if(readError)throw readError;
    const safeBase=fallback.toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,12)||'player';
    const username=`${safeBase}_${user.id.replace(/-/g,'').slice(0,5)}`.slice(0,16);
    const avatar=meta.avatar_url||meta.picture||discord.avatar_url||discord.picture||null;
    if(!existing){
      const {error}=await supabaseClient.from('profiles').insert({id:user.id,username,nickname:username,display_name:fallback.slice(0,24),avatar_url:avatar});
      if(error)throw error;
    }else{
      // The database can create this row at sign-up before any name is known. Fill in only
      // what is missing (and refresh an outdated Discord picture); never replace a chosen name.
      const patch={},isDiscord=url=>/^https:\/\/cdn\.discordapp\.com\//.test(url||'');
      if(!existing.username)patch.username=patch.nickname=username;
      if(!existing.display_name)patch.display_name=fallback.slice(0,24);
      if(avatar&&avatar!==existing.avatar_url&&(!existing.avatar_url||(isDiscord(existing.avatar_url)&&isDiscord(avatar))))patch.avatar_url=avatar;
      if(Object.keys(patch).length){
        const {error}=await supabaseClient.from('profiles').update(patch).eq('id',user.id);
        if(error)console.error('Profile could not be completed:',error);
      }
    }
    })();
    profileBootstrapByUser.set(user.id,bootstrap);
    try{return await bootstrap;}catch(error){profileBootstrapByUser.delete(user.id);throw error;}
  }
  async function loadMyRole(user){
    currentRole='member';
    if(!supabaseClient||!user)return;
    try{
      const {data,error}=await supabaseClient.from('user_roles').select('role').eq('user_id',user.id).maybeSingle();
      if(error)throw error;
      currentRole=data?.role||'member';
    }catch(error){console.warn('Role badge lookup failed:',error.message);}
    const badge=$('#profileRoleBadge');
    if(badge)badge.outerHTML=roleBadgeMarkup(currentRole).replace('<span class="role-badge ', '<span id="profileRoleBadge" class="role-badge ');
    const adminNav=$$('.dash-nav').find(b=>b.dataset.dashView==='admin');
    if(adminNav)adminNav.hidden=!['server_leader','staff','support'].includes(currentRole);
    renderMe();
  }
  function showDashboard(user){
    currentUser=user||null;
    const signed=Boolean(user);
    dashboard.hidden=!signed;
    if(home)home.hidden=signed;
    if(footer)footer.hidden=signed;
    if(signed){
      const meta=user.user_metadata||{};
      const discordIdentity=(user.identities||[]).find(identity=>identity.provider==='discord');
      const discordData=discordIdentity?.identity_data||{};
      const nick=meta.global_name||meta.full_name||meta.nickname||meta.username||meta.name||discordData.global_name||discordData.username||discordData.name||'PLAYER';
      const avatarUrl=meta.avatar_url||meta.picture||meta.avatar||discordData.avatar_url||discordData.picture||'';
      const avatarMarkup=avatarUrl?`<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(nick)} avatar" referrerpolicy="no-referrer">`:DEFAULT_AVATAR;
      $('#dashNickname').textContent=nick.toUpperCase();
      $('#dashAvatar').innerHTML=avatarMarkup;
      $('#profileNickname').textContent=nick;
      $('#profileAvatar').innerHTML=avatarMarkup;
      $('#profileRoleBadge').outerHTML=roleBadgeMarkup(currentRole).replace('<span class="role-badge ', '<span id="profileRoleBadge" class="role-badge ');
      $('#profileVerified').hidden=!discordIdentity;
      const partyOwner=$('#partyOwner'); if(partyOwner) partyOwner.textContent=nick+' · Party leader';
      document.body.classList.add('is-authenticated');
      showView('overview');
      syncAuthenticatedProfile(user).then(async()=>{
        const {data:p,error}=await supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo,rank,country').eq('id',user.id).maybeSingle();
        if(sessionUserId!==user.id)return;
        if(error)throw error;
        if(!p)throw new Error('Your player profile was not created. Check profiles table INSERT policy.');
        myProfile={...p,avatar_url:p.avatar_url||avatarUrl||null};renderMe();useInvite().catch(console.error);loadGrowth().catch(console.error);loadClips().catch(console.error);noteVisit().catch(console.error);loadWorn().catch(console.error);loadShop().catch(console.error);loadEffects().catch(console.error);loadGifts().catch(console.error);showPlus();loadTags().catch(console.error);loadMissions().catch(console.error);loadSeason().catch(console.error);openLinkedGame().catch(console.error);
        const publicName=p.display_name||p.username||nick;
        $('#dashNickname').textContent=publicName.toUpperCase();
        $('#profileNickname').textContent=publicName;
        if($('#partyOwner')&&(!currentParty||currentParty.leader_id===user.id))$('#partyOwner').textContent=publicName+' · Party leader';
        $('#faceitNameInput').value=p.username||'';
        $('#displayNameInput').value=p.display_name||'';
        if(p.avatar_url){const image=`<img src="${escapeHtml(p.avatar_url)}" alt="${escapeHtml(publicName)} avatar" referrerpolicy="no-referrer">`;$('#dashAvatar').innerHTML=image;}
      }).catch(err=>{console.error('Profile sync:',err);setSocialMessage('#profileEditMessage',`Profile load failed: ${err.message}`,true);});
      loadMyRole(user);
      loadMyStats(true);
      loadSocialData().catch(err=>console.error('Social data load:',err));
      loadNotifications().catch(err=>console.error('Notification load:',err));
    }else{
      currentRole='member';
      document.body.classList.remove('is-authenticated');
      resetMyData();loadPublicLeaderboard();
    }
      }
  // The light behind the chosen tab slides to its new place.
  function moveTab(name){
    const bar=$('.tabbar'),tabs=$$('.tabbar [data-go-view]'),at=tabs.findIndex(b=>b.dataset.goView===name);
    tabs.forEach((b,i)=>{b.classList.toggle('active',i===at);if(i===at)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
    if(!bar)return;bar.dataset.tab=at<0?'none':tabs[at].classList.contains('tab-play')?'play':'side';if(at>=0)bar.style.setProperty('--tab',String(at));
  }
  // Phone: a glass bar over the menu while a search is running and its own page is not open.
  // How many players are searching right now, shown while you search. The numbers come from live-stats.sql.
  let countAsked=0,countMode='';
  const searchMode=()=>!currentUser||duelActive()?'':queueCard?.dataset.state==='searching'&&queueSearchStartedAt?'5v5':duel?.since?'1v1':'';
  const inQueue=mode=>live&&mode?Math.max(1,mode==='5v5'?live.search5:live.search1):0;
  function renderQueueCount(){
    const mode=searchMode(),now=Date.now();if(mode!==countMode){countMode=mode;countAsked=0;}
    if(mode&&!document.hidden&&now-countAsked>4000){countAsked=now;loadLive().then(renderQueueCount).catch(console.error);}
    const n=inQueue(mode);
    [['#queueCount','5v5'],['#duelCount','1v1']].forEach(([id,m])=>{const box=$(id);if(!box)return;const on=mode===m&&n>0;box.hidden=!on;if(!on)return;
      setHtml(id,`${m==='5v5'?`<p><b>${n}</b><em>/10</em> <span>In queue</span></p>`:''}<small>${m==='1v1'?'The next player to join is your rival':n===1?'You are first in the queue':'The match starts when 10 players are in'}</small>`);});
    // one part of the ring lights up for every player
    const stage=$('#searchStage');if(stage){stage.classList.toggle('is-blind',!n);stage.querySelectorAll('.seg').forEach((x,i)=>x.classList.toggle('is-on',mode==='5v5'&&i<n));}
    const p=$('#searchPillCount');if(p){p.hidden=!n;if(n)$('#searchPillNumber').textContent=mode==='5v5'?`${n}/10`:String(n);}
  }
  function renderSearchPill(){
    renderQueueCount();const box=$('#searchPill');if(!box)return;const view=document.body.dataset.current,five=Boolean(currentUser&&queueCard?.dataset.state==='searching'&&queueSearchStartedAt),one=Boolean(currentUser&&!five&&duel?.since&&!duelActive()),on=(five&&view!=='play'&&view!=='party')||(one&&view!=='duel');
    box.hidden=!on;document.body.classList.toggle('has-search-pill',on);if(!on)return;box.dataset.kind=one?'1v1':'5v5';
    const sec=Math.max(0,Math.floor((Date.now()-duel?.since)/1000));$('#searchPillTime').textContent=five?queueElapsed():`${String(Math.floor(sec/60)).padStart(2,'0')}:${String(sec%60).padStart(2,'0')}`;
    const kind=one?'1V1 DUEL':'RANKED 5V5',k=$('#searchPillKind');if(k.dataset.source!==kind){k.dataset.source=kind;k.textContent=kind;}
    $('#searchPillStop').hidden=five&&(isPartyMember()||!$('#cancelQueueButton')||$('#cancelQueueButton').hidden);
  }
  function showView(name){
    $$('.dash-view').forEach(v=>v.hidden=v.dataset.view!==name);document.body.dataset.current=name;
    $$('.dash-nav').forEach(b=>b.classList.toggle('active',b.dataset.dashView===name));
    moveTab(name);renderSearchPill();if(name==='party'){lobbyCentred='';centreLobby(0);}
    const titles={overview:'PLAYER OVERVIEW',play:'COMPETITIVE MATCHMAKING',lobby:'MATCH ROOM',duel:'1V1 DUEL',party:'PARTY / LOBBY',friends:'PLAYER FRIENDS',notifications:'NOTIFICATIONS',ranking:'GLOBAL RANKINGS',shop:'SHOP',missions:'MISSIONS',clubs:'CLUBS',game:'MATCH',clips:'CLIP OF THE WEEK',matches:'MATCH HISTORY',profile:'PLAYER PROFILE',player:'PLAYER PROFILE',tournaments:'TOURNAMENTS',achievements:'ACHIEVEMENTS',chat:'COMMUNITY CHAT',settings:'PLAYER SETTINGS',admin:'ADMIN PANEL'};
    $('#dashPageTitle').textContent=titles[name]||'PLAYER OVERVIEW';
    window.scrollTo(0,0);
    if(name==='lobby')startRoom();else stopRoom();
  }
  // Supabase re-announces the same session (token refresh, returning to the tab).
  // Only rebuild the dashboard when the signed-in user really changes.
  function applySession(user){
    const nextId=user?.id||null;
    if(nextId&&nextId===sessionUserId){currentUser=user;return;}
    if(nextId!==sessionUserId){sessionUserId=nextId;pendingPartyId=null;currentParty=null;resetQueueState();resetMyData();}
    showDashboard(user||null);
    if(nextId){recoverQueue();startOnline();loadDuel();restorePush();loadLadder().catch(console.error);loadMyCover().catch(console.error);}else{pushOn=false;renderPush();}
  }
  async function signOut(){
    if(!supabaseClient)return;
    try{await dropPush(true);}catch(error){console.error('Notifications:',error);}
    const {error}=await supabaseClient.auth.signOut();
    if(error){alert(error.message);return;}
    applySession(null);
  }
  function closeModal(){modal.hidden=true;}
  // A sleeping tab can hold an expired login. Renew it once and repeat the request,
  // so players never see "JWT expired".
  let sessionRefresh=null;
  async function apiFetch(input,init={}){
    const response=await window.fetch(input,init),url=String(input?.url||input);
    if(response.status!==401||url.includes('/auth/v1/'))return response;
    const text=await response.clone().text().catch(()=>'');
    if(!/jwt expired/i.test(text))return response;
    if(!sessionRefresh)sessionRefresh=supabaseClient.auth.refreshSession().finally(()=>{sessionRefresh=null;});
    const {data,error}=await sessionRefresh.catch(e=>({error:e}));
    const token=data?.session?.access_token;
    if(error||!token){console.error('Login could not be renewed:',error);return response;}
    const headers=new Headers(init.headers);headers.set('Authorization',`Bearer ${token}`);
    return window.fetch(input,{...init,headers});
  }
  if(!window.supabase?.createClient){setMessage('Supabase library did not load. Refresh and try again.',true);}
  else{
    supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true},global:{fetch:apiFetch}});
    supabaseClient.auth.getSession().then(({data,error})=>{if(error)console.error(error);applySession(data?.session?.user||null);});
    supabaseClient.auth.onAuthStateChange((_event,session)=>applySession(session?.user||null));
  }
  $('#discordLoginButton')?.addEventListener('click',async()=>{
    if(!supabaseClient){setMessage('Supabase is not available. Refresh and try again.',true);return;}
    const button=$('#discordLoginButton');button.disabled=true;button.textContent='CONNECTING TO DISCORD…';
    try{const {error}=await supabaseClient.auth.signInWithOAuth({provider:'discord',options:{redirectTo:window.location.origin+window.location.pathname}});if(error)throw error;}
    catch(error){setMessage(error.message||'Discord sign-in failed.',true);button.disabled=false;button.textContent='CONTINUE WITH DISCORD';}
  });
  $$('[data-open-auth]').forEach(button=>button.addEventListener('click',()=>{
    const mode=button.dataset.openAuth;
    if(mode==='account'||mode==='dashboard'){if(currentUser)showDashboard(currentUser);else setMode('login');}
    else setMode(mode);
  }));
  closeButton.addEventListener('click',closeModal);
  modal.addEventListener('click',e=>{if(e.target===modal)closeModal();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.hidden)closeModal();});
  form.addEventListener('submit',async e=>{
    e.preventDefault();if(!supabaseClient){setMessage('Could not connect. Refresh the page and try again.',true);return;}
    const email=emailInput.value.trim(),password=passwordInput.value,nickname=nicknameInput?.value.trim()||'';
    if(authMode==='register'&&nickname.length<3){setMessage('Nickname must be at least 3 characters.',true);nicknameInput?.focus();return;}
    submitButton.disabled=true;submitButton.textContent=authMode==='login'?'LOGGING IN…':'CREATING ACCOUNT…';setMessage('Connecting securely to Supabase…');
    try{
      if(authMode==='register'){
        const {data,error}=await supabaseClient.auth.signUp({email,password,options:{data:{nickname,username:nickname,display_name:nickname}}});
        if(error)throw error;
        if(data.session){setMessage('Account created. Welcome to RE:STRIKE!');applySession(data.session.user);setTimeout(closeModal,500);}
        else setMessage('Registration received. Check your email, confirm your account, then log in.');
      }else{
        const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});if(error)throw error;
        applySession(data.user);setMessage('Login successful. Welcome back!');setTimeout(closeModal,450);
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
  function playerLabel(profile){return profile?.display_name||profile?.username||(profile?.id?`Player ${profile.id.slice(0,4).toUpperCase()}`:'PLAYER');}
  async function loadMemberList(search=''){
    const list=$('#memberList'); if(!list||!supabaseClient||!currentUser)return;
    if(currentRole!=='server_leader'){list.innerHTML='';$('#memberCount').textContent='';setSocialMessage('#memberListMessage','Only the Server Leader can manage member roles.');return;}
    setSocialMessage('#memberListMessage','Loading members…');
    let query=supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo,rank,country').order('display_name',{ascending:true}).limit(200);
    const term=search.trim(); if(term) query=query.or(`username.ilike.%${term}%,display_name.ilike.%${term}%`);
    const {data:members,error}=await query; if(error)throw error;
    const ids=(members||[]).map(m=>m.id); let roles=[];
    if(ids.length){const r=await supabaseClient.from('user_roles').select('user_id,role').in('user_id',ids);if(r.error)throw r.error;roles=r.data||[];}
    const roleById=Object.fromEntries(roles.map(r=>[r.user_id,r.role]));
    $('#memberCount').textContent=`${members.length} MEMBERS`;
    list.innerHTML=members.length?members.map(m=>{const role=roleById[m.id]||'member';return `<div class="social-row member-row"><div class="avatar">${avatarInner(m)}</div><div class="social-player"><strong>${escapeHtml(playerLabel(m))}</strong><small>${escapeHtml(m.id)} · ${Number(m.elo||0)} ELO</small>${roleBadgeMarkup(role)}</div>${role==='server_leader'?'':`<select class="member-role-select" data-member-role="${m.id}" aria-label="Change role for ${escapeHtml(playerLabel(m))}"><option value="member" ${role==='member'?'selected':''}>Member</option><option value="support" ${role==='support'?'selected':''}>Support</option><option value="moderator" ${role==='moderator'?'selected':''}>Moderator</option><option value="staff" ${role==='staff'?'selected':''}>Staff</option></select>`}</div>`;}).join(''):'<p class="dash-note">No members found.</p>';
    setSocialMessage('#memberListMessage',`Showing ${members.length} registered members.`);
  }
  $('#memberSearchForm')?.addEventListener('submit',e=>{e.preventDefault();loadMemberList($('#memberSearchInput').value).catch(err=>setSocialMessage('#memberListMessage',err.message,true));});
  $('#memberList')?.addEventListener('change',async e=>{const select=e.target.closest('[data-member-role]');if(!select)return;const userId=select.dataset.memberRole,role=select.value;select.disabled=true;try{const {error}=await supabaseClient.from('user_roles').upsert({user_id:userId,role,updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error)throw error;setSocialMessage('#memberListMessage','Role updated.');await loadMemberList($('#memberSearchInput').value);}catch(err){alert(`Could not update role: ${err.message}`);loadMemberList($('#memberSearchInput').value);}finally{select.disabled=false;}});
  function setSocialMessage(id,text,isError=false){const el=$(id);if(el){el.textContent=text;el.classList.toggle('is-error',isError);}}
  async function loadFriends(){
    if(!currentUser)return;
    const {data,error}=await supabaseClient.from('user_friendships').select('*').or(`user_low.eq.${currentUser.id},user_high.eq.${currentUser.id}`).order('created_at',{ascending:false});
    if(error)throw error;
    const rows=data||[], ids=rows.map(r=>r.user_low===currentUser.id?r.user_high:r.user_low), profiles=await getProfiles(ids), byId=Object.fromEntries(profiles.map(p=>[p.id,p]));
    const accepted=rows.filter(r=>r.status==='accepted');
    friendProfiles=accepted.map(r=>byId[r.user_low===currentUser.id?r.user_high:r.user_low]).filter(Boolean);renderFriendsLeaderboard();renderInviteResults();setSocialMessage('#friendsMessage','');
    $('#friendsList').innerHTML=accepted.length?accepted.map(r=>{const id=r.user_low===currentUser.id?r.user_high:r.user_low,p=byId[id];return `<div class="social-row"><div class="avatar">${avatarInner(p)}</div><div class="social-player"><strong>${nameLink(p)}</strong><small>${escapeHtml(rankText(p))} · ${Number(p?.elo||0)} ELO</small></div><button class="btn btn-ghost social-small" data-remove-friend="${id}">REMOVE</button></div>`;}).join(''):'<p class="dash-note">No friends yet. Search for players above.</p>';
    const incoming=rows.filter(r=>r.status==='pending'&&r.requested_by!==currentUser.id);
    $('#friendRequestsList').innerHTML=incoming.length?incoming.map(r=>{const p=byId[r.requested_by];return `<div class="social-row"><div class="avatar">${avatarInner(p)}</div><div class="social-player"><strong>${nameLink(p)}</strong><small>WANTS TO BE YOUR FRIEND</small></div><button class="btn btn-primary social-small" data-accept-friend="${r.id}">ACCEPT</button><button class="btn btn-ghost social-small" data-decline-friend="${r.id}">DECLINE</button></div>`;}).join(''):'<p class="dash-note">No new friend requests.</p>';
  }
  function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  async function searchProfiles(term,withMe=false){
    const q=term.trim().replace(/^@/,'').replace(/[,%()"*\\]/g,'').trim();
    if(q.length<2)throw new Error('Enter at least 2 characters.');
    let find=supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo,rank').or(`username.ilike.%${q}%,display_name.ilike.%${q}%`);if(!withMe)find=find.neq('id',currentUser.id);
    const {data,error}=await find.limit(50);
    if(error)throw error;
    // "_" is a wildcard in the database, so confirm the match here. Best matches come first.
    const needle=q.toLowerCase(),names=p=>[p.username,p.display_name].map(x=>(x||'').toLowerCase());
    const score=p=>names(p).includes(needle)?0:names(p).some(x=>x.startsWith(needle))?1:2;
    return (data||[]).filter(p=>names(p).some(x=>x.includes(needle))).sort((a,b)=>score(a)-score(b)).slice(0,12);
  }
  // Lobby cards. The leader is first here and stands in the middle on screen (CSS order).
  function lobbyHtml(people,canInvite){
    return people.map((x,i)=>`<div class="lobby-card spot-${i} ${x.leader?'is-leader':''}"><span class="avatar lobby-avatar">${avatarInner(x.p,true)}</span><span class="lobby-who">${x.link?nameLink(x.p):`<span class="user-text lobby-name">${escapeHtml(playerLabel(x.p))}</span>`}${flag(x.p?.country)?`<span class="user-text">${flag(x.p.country)}</span>`:''}</span><span class="elo-pill">${levelBadge(x.p?.elo)}<b>${Number(x.p?.elo??1000).toLocaleString('en-US')}</b></span><em>${x.role}</em>${x.kick?`<button type="button" class="kick" data-kick="${escapeHtml(x.p.id)}" aria-label="Remove player">×</button>`:''}</div>`).join('')
      +Array.from({length:Math.max(0,5-people.length)},(_,i)=>`<button type="button" class="lobby-card is-empty spot-${people.length+i}" data-lobby-add ${canInvite?'':'disabled'}><b>+</b><span>${canInvite?'INVITE':'EMPTY'}</span></button>`).join('');
  }
  // On a phone the five cards scroll sideways; the leader's card starts in the middle.
  let lobbyCentred='';
  function centreLobby(n){
    const box=$('#partySlots'),card=$('.spot-0',box);if(!box||!card||!box.offsetWidth)return;const key=`${n}|${box.offsetWidth}`;if(lobbyCentred===key)return;lobbyCentred=key;
    requestAnimationFrame(()=>{const a=box.getBoundingClientRect(),b=card.getBoundingClientRect();box.scrollLeft+=b.left+b.width/2-a.left-a.width/2;});
  }
  function renderLobbyInfo(people){
    const avg=people.length?Math.round(people.reduce((n,x)=>n+Number(x.p?.elo??1000),0)/people.length):null;
    setHtml('#lobbyInfo',avg===null?'':`<span>AVG ELO</span> <b>${avg.toLocaleString('en-US')}</b>`);
    centreLobby(people.length);
  }
  $('#partySlots')?.addEventListener('click',async e=>{
    const b=e.target.closest('[data-lobby-add]');if(!b||b.disabled)return;
    if(!currentParty){$('#createPartyButton').click();for(let i=0;i<40&&!currentParty;i++)await new Promise(r=>setTimeout(r,150));if(!currentParty)return;}
    setPane('partyLobby','room');$('#partyInvitePanel').scrollIntoView({behavior:'smooth',block:'start'});$('#partyInviteName').focus({preventScroll:true});
  });
  async function loadParty(){
    if(!currentUser)return;
    const {data:membership,error}=await supabaseClient.from('party_members').select('party_id,member_role').eq('user_id',currentUser.id).maybeSingle();
    if(error)throw error;
    let next=null,closedByLeader=false;
    if(membership){
      const {data:party,error:partyError}=await supabaseClient.from('parties').select('*').eq('id',membership.party_id).maybeSingle();if(partyError)throw partyError;
      if(party?.status==='closed'){
        // The leader has left: free this player so they can join another party.
        const left=await supabaseClient.from('party_members').delete().eq('party_id',party.id).eq('user_id',currentUser.id);
        if(left.error)throw left.error;closedByLeader=true;
      }else if(party){const {data:members,error:membersError}=await supabaseClient.from('party_members').select('user_id,member_role,joined_at').eq('party_id',party.id).order('joined_at');if(membersError)throw membersError;const profiles=await getProfiles((members||[]).map(m=>m.user_id));const byId=Object.fromEntries(profiles.map(p=>[p.id,p]));next={...party,members:members||[],profiles:byId};}
    }
    currentParty=next;
    const slots=$('#partySlots');
    if(!currentParty){$('#partyStatus').textContent='SOLO';const solo=[{p:myProfile||{display_name:currentUser.user_metadata?.full_name},role:'READY'}];setHtml(slots,lobbyHtml(solo,true));renderLobbyInfo(solo);$('#createPartyButton').hidden=false;$('#leavePartyButton').hidden=true;setSocialMessage('#partyMessage','You are not in a party. Create one and invite up to 4 friends.');setHtml('#partyChatMessages','<p class="dash-note">Join a party to use chat.</p>');}
    else{const leader=currentParty.leader_id===currentUser.id;$('#partyStatus').textContent=`${currentParty.members.length}/5 PLAYERS`;const crew=[...currentParty.members].sort((a,b)=>Number(b.user_id===currentParty.leader_id)-Number(a.user_id===currentParty.leader_id)).map(m=>({p:currentParty.profiles[m.user_id]||{id:m.user_id},link:true,leader:m.user_id===currentParty.leader_id,role:m.user_id===currentParty.leader_id?'LEADER':'MEMBER',kick:leader&&m.user_id!==currentUser.id}));setHtml(slots,lobbyHtml(crew,leader));renderLobbyInfo(crew);$('#createPartyButton').hidden=true;$('#leavePartyButton').hidden=false;setSocialMessage('#partyMessage',leader?'You are the party leader. Invite friends to fill your squad.':'You are in this party. Only the leader can invite players.');await loadPartyChat();}
    syncPartyQueue();
    if(closedByLeader)setSocialMessage('#partyMessage','The leader closed the party.');
    await loadPartyInvites();
  }
  async function loadPartyInvites(){
    const userId=currentUser?.id;if(!userId)return;
    const {data,error}=await supabaseClient.from('party_invites').select('id,party_id,inviter_id,created_at,expires_at').eq('invitee_id',userId).eq('status','pending').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false});
    if(error)throw error;
    const rows=data||[],profiles=await getProfiles(rows.map(x=>x.inviter_id)),byId=Object.fromEntries(profiles.map(p=>[p.id,p]));
    if(sessionUserId!==userId)return;
    pendingInvites=rows;renderInvitePopup(byId);
    $$('[data-invite-count]').forEach(b=>{b.textContent=String(rows.length);b.hidden=!rows.length;});
    setHtml('#partyInvitesList',rows.length?rows.map(inv=>{const p=byId[inv.inviter_id];return `<div class="social-row"><div class="avatar">${avatarInner(p)}</div><div class="social-player"><strong>${nameLink(p||{id:inv.inviter_id})}</strong><small>PARTY INVITATION</small></div><button class="btn btn-primary social-small" type="button" data-party-accept="${escapeHtml(inv.id)}" data-party-id="${escapeHtml(inv.party_id)}">ACCEPT</button><button class="btn btn-ghost social-small" type="button" data-party-decline="${escapeHtml(inv.id)}">DECLINE</button></div>`;}).join(''):note('No pending invitations.'));
    await loadSentInvites();
  }
  // Invitations this party has already sent and that are still waiting for an answer.
  let pendingInvites=[],sentInvites=[],inviteResults=null,inviteBusy='';
  async function loadSentInvites(){
    const party=currentParty;
    if(!party){sentInvites=[];renderInviteResults();setHtml('#sentInvitesList',note('Create a party to invite players.'));return;}
    const {data,error}=await supabaseClient.from('party_invites').select('id,invitee_id,expires_at').eq('party_id',party.id).eq('status','pending').gt('expires_at',new Date().toISOString()).order('created_at',{ascending:false});
    if(error)throw error;
    if(currentParty?.id!==party.id)return;
    const answered=sentInvites.some(old=>!(data||[]).some(x=>x.id===old.id));
    sentInvites=data||[];
    const byId=Object.fromEntries((await getProfiles(sentInvites.map(x=>x.invitee_id))).map(p=>[p.id,p]));
    setHtml('#sentInvitesList',sentInvites.length?sentInvites.map(x=>{const p=byId[x.invitee_id]||{id:x.invitee_id};return `<div class="social-row"><div class="avatar">${avatarInner(p)}</div><div class="social-player"><strong>${nameLink(p)}</strong></div><span class="tag">PENDING</span></div>`;}).join(''):note('No invitations sent.'));
    renderInviteResults();
    if(answered)await loadParty();
  }
  // Search results if there are any, otherwise the player's friends.
  function renderInviteResults(){
    const suggested=[...onlineProfiles.filter(p=>p.id!==currentUser?.id),...friendProfiles.filter(p=>!onlineIds.has(p.id))],players=inviteResults||suggested,members=currentParty?.members||[];
    setHtml('#partyInviteResults',players.length?players.map(p=>{
      const inParty=members.some(m=>m.user_id===p.id),sent=sentInvites.some(x=>x.invitee_id===p.id);
      return `<div class="social-row"><div class="avatar">${avatarInner(p)}</div><div class="social-player"><strong>${nameLink(p)}</strong><small>${p.username?`<span class="user-text">@${escapeHtml(p.username)}</span> · `:''}${Number(p.elo||0).toLocaleString('en-US')} ELO</small></div><button class="btn btn-primary social-small" type="button" data-invite-player="${escapeHtml(p.id)}" ${inParty||sent||inviteBusy?'disabled':''}>${inParty?'IN PARTY':sent?'INVITED':inviteBusy===p.id?'SENDING…':'INVITE'}</button></div>`;
    }).join(''):note(inviteResults?'No players found.':'Search for a player by nickname. Online players and friends are also listed here.'));
  }
  async function invitePlayer(id,messageId='#partyInviteMessage'){
    if(inviteBusy)return;
    // From other pages, create the party on the way so one click is enough.
    if(!currentParty&&messageId!=='#partyInviteMessage'&&confirm('Create a party and invite this player?')){$('#createPartyButton').click();for(let i=0;i<40&&!currentParty;i++)await new Promise(r=>setTimeout(r,150));}
    const say=(text,bad=false)=>setSocialMessage(messageId,text,bad);
    if(!currentParty)return say('Create a party first, then send the invitation.',true);
    if(currentParty.leader_id!==currentUser.id)return say('Only the party leader can send invites.',true);
    if(currentParty.members.length>=5)return say('Your party is full.',true);
    const partyId=currentParty.id;
    inviteBusy=id;renderInviteResults();say('Sending invitation…');
    try{
      const {error}=await supabaseClient.from('party_invites').insert({party_id:partyId,inviter_id:currentUser.id,invitee_id:id});
      if(error&&error.code==='23505')say('This player has already been invited.',true);
      else if(error)throw error;
      else{say('Invitation sent. The player must accept it.');tellPlayer(id);sendPushes();}
    }catch(error){console.error('Party invite:',error);say(`Could not send the invitation: ${error.message}`,true);}
    finally{inviteBusy='';renderInviteResults();await loadSentInvites().catch(console.error);}
  }
  async function loadPartyChat(){
    if(!currentParty)return;const {data,error}=await supabaseClient.from('party_messages').select('id,sender_id,body,created_at').eq('party_id',currentParty.id).order('created_at',{ascending:true}).limit(60);if(error)throw error;
    const profiles=await getProfiles((data||[]).map(m=>m.sender_id)),byId=Object.fromEntries(profiles.map(p=>[p.id,p]));const box=$('#partyChatMessages'),end=box.scrollHeight-box.scrollTop-box.clientHeight<40;setHtml(box,data?.length?data.map(m=>`<div class="chat-line"><strong>${escapeHtml(playerLabel(byId[m.sender_id]))}</strong><span>${escapeHtml(m.body)}</span><small>${new Date(m.created_at).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'})}</small></div>`).join(''):'<p class="dash-note">No messages yet. Say hello to your party.</p>');if(end)box.scrollTop=box.scrollHeight;
  }
  async function loadLeaderboard(){
    const body=$('#leaderboardRows'), status=$('#leaderboardMessage');
    if(!body||!supabaseClient)return;
    if(status)status.textContent='Loading global rankings…';
    body.innerHTML='<tr><td colspan="6">Loading leaderboard…</td></tr>';
    try{
      let query=supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo,rank,country');
      if(countryFilter)query=query.eq('country',countryFilter);
      const {data,error}=await query.order('elo',{ascending:false,nullsFirst:false}).limit(100);
      if(error)throw error;
      const players=data||[];
      if(!players.length){
        body.innerHTML='<tr><td colspan="6">No ranked players yet.</td></tr>';
        if(status)status.textContent='Rankings update when player ELO is recorded.';
        return;
      }
      body.innerHTML=players.map((p,i)=>{
        const name=playerLabel(p), elo=Number(p.elo||0);
        const rank=rankText(p);
        return `<tr class="${currentUser&&p.id===currentUser.id?'is-current-player':''}">
          <td class="leaderboard-position">${i+1}</td>
          <td><span class="leaderboard-player"><span class="avatar avatar-s">${avatarInner(p)}</span><strong>${nameLink(p)}</strong>${flag(p.country)}</span></td><td>${levelBadge(elo)}</td>
          <td class="col-extra">${escapeHtml(rank)}</td><td class="leaderboard-elo">${elo.toLocaleString('en-US')}</td><td class="col-extra">${flag(p.country)?escapeHtml(countryName(p.country)):'—'}</td>
        </tr>`;
      }).join('');
      if(status)status.textContent=`Showing ${players.length} players · sorted by ELO`;
    }catch(err){
      console.error('Leaderboard load:',err);
      body.innerHTML=`<tr><td colspan="6">Could not load rankings: ${escapeHtml(err.message||'Unknown error')}</td></tr>`;
      if(status)status.textContent='Check profiles table access and ELO columns.';
    }
  }
  function notificationText(row){
    const actor=row.actor_name||'A player';
    const messages={
      friend_request:`${actor} sent you a friend request.`,
      friend_accepted:`${actor} accepted your friend request.`,
      party_invite:`${actor} invited you to a party.`,
      match_found:'A match is ready. Open matchmaking to respond.',
      match_result:'Your match result has been confirmed.',
      elo_change:`Your ELO changed by ${Number(row.data?.delta||0)>0?'+':''}${Number(row.data?.delta||0)} (${Number(row.data?.new_elo||0)} total).`,
      system:row.body||'You have a new update.'
    };
    return messages[row.notification_type]||row.body||'You have a new notification.';
  }
  async function loadNotifications(){
    if(!supabaseClient||!currentUser)return;
    const list=$('#notificationsList'),message=$('#notificationsMessage');
    if(message)message.textContent='Loading notifications…';
    const {data,error}=await supabaseClient.from('user_notifications').select('id,user_id,actor_id,notification_type,title,body,data,read_at,created_at').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(50);
    if(error){if(message)message.textContent=`Could not load notifications: ${error.message}`;return;}
    const rows=data||[];
    const actors=await getProfiles(rows.map(x=>x.actor_id).filter(Boolean)).catch(()=>[]);
    const actorById=Object.fromEntries(actors.map(x=>[x.id,x.display_name||x.username||'A player']));
    rows.forEach(x=>{x.actor_name=actorById[x.actor_id]||'A player';});
    const unread=rows.filter(x=>!x.read_at).length;
    $$('[data-notification-count]').forEach(badge=>{badge.textContent=unread>99?'99+':String(unread);badge.hidden=unread===0;});
    setHtml('#overviewNotifications',rows.length?rows.slice(0,4).map(x=>`<div class="mini-note ${x.read_at?'':'is-unread'}"><p>${escapeHtml(notificationText(x))}</p><small>${escapeHtml(new Date(x.created_at).toLocaleDateString(document.documentElement.lang||'en',{day:'numeric',month:'short'}))}</small></div>`).join(''):note('You have no notifications yet.'));
    if(message)message.textContent=rows.length?`${unread} unread · ${rows.length} recent`:'You have no notifications yet.';
    if(!list)return;
    list.innerHTML=rows.length?rows.map(row=>`<article class="notification-row ${row.read_at?'is-read':'is-unread'}" data-notification-id="${escapeHtml(row.id)}"><div class="notification-icon"><svg><use href="#i-${row.notification_type==='elo_change'?'rank':String(row.notification_type).startsWith('friend')?'friends':row.notification_type==='party_invite'?'party':'bell'}"/></svg></div><div class="notification-copy"><strong>${escapeHtml(row.title||'RE:STRIKE update')}</strong><p>${escapeHtml(notificationText(row))}</p><small>${new Date(row.created_at).toLocaleString()}</small></div><div class="notification-row-actions">${row.read_at?'':'<button class="btn btn-ghost social-small" data-notification-read>MARK READ</button>'}<button class="btn btn-ghost social-small" data-notification-delete aria-label="Delete notification">×</button></div></article>`).join(''):'<p class="dash-note">You have no notifications yet.</p>';
  }
  $('#refreshNotifications')?.addEventListener('click',()=>loadNotifications().catch(console.error));
  $('#markAllNotificationsRead')?.addEventListener('click',async()=>{if(!currentUser)return;const {error}=await supabaseClient.from('user_notifications').update({read_at:new Date().toISOString()}).eq('user_id',currentUser.id).is('read_at',null);if(error){alert(error.message);return;}await loadNotifications();});
  $('#notificationsList')?.addEventListener('click',async e=>{
    const row=e.target.closest('[data-notification-id]');if(!row||!currentUser)return;
    const id=row.dataset.notificationId;
    if(e.target.closest('[data-notification-read]')){const {error}=await supabaseClient.from('user_notifications').update({read_at:new Date().toISOString()}).eq('id',id).eq('user_id',currentUser.id);if(error)alert(error.message);else await loadNotifications();}
    if(e.target.closest('[data-notification-delete]')){const {error}=await supabaseClient.from('user_notifications').delete().eq('id',id).eq('user_id',currentUser.id);if(error)alert(error.message);else await loadNotifications();}
  });
  // Refresh while the dashboard is open; RLS restricts every query to the signed-in user.
  setInterval(()=>{if(currentUser)loadNotifications().catch(()=>{});},30000);
  async function loadSocialData(){if(!supabaseClient||!currentUser)return;try{await Promise.all([loadFriends(),loadParty()]);}catch(e){console.error(e);setSocialMessage('#partyMessage',e.message||'Could not load social data.',true);setSocialMessage('#friendsMessage',e.message||'Could not load friends.',true);}}
  $('#friendSearchForm')?.addEventListener('submit',async e=>{e.preventDefault();const out=$('#friendSearchResults');out.innerHTML='<p class="dash-note">Searching…</p>';try{const players=await searchProfiles($('#friendSearchInput').value);if(!players.length){out.innerHTML='<p class="dash-note">No players found.</p>';return;}const {data:existing,error}=await supabaseClient.from('user_friendships').select('user_low,user_high,status,requested_by').or(`user_low.eq.${currentUser.id},user_high.eq.${currentUser.id}`);if(error)throw error;out.innerHTML=players.map(p=>{const row=(existing||[]).find(r=>(r.user_low===p.id||r.user_high===p.id));const label=row?(row.status==='accepted'?'FRIENDS':row.requested_by===currentUser.id?'REQUEST SENT':'REQUEST RECEIVED'):'ADD FRIEND';return `<div class="social-row"><div class="avatar">${avatarInner(p)}</div><div class="social-player"><strong>${nameLink(p)}</strong><small>${escapeHtml(rankText(p))} · ${Number(p.elo||0)} ELO</small></div><button class="btn btn-primary social-small" data-add-friend="${p.id}" ${row?'disabled':''}>${label}</button></div>`;}).join('');}catch(err){out.innerHTML=`<p class="dash-note is-error">${escapeHtml(err.message)}</p>`;}});
  $('#friendSearchResults')?.addEventListener('click',async e=>{const b=e.target.closest('[data-add-friend]');if(!b)return;try{const other=b.dataset.addFriend;if(!currentUser||other===currentUser.id)throw new Error('You cannot add yourself.');const low=currentUser.id<other?currentUser.id:other,high=currentUser.id<other?other:currentUser.id;const {data:prior,error:checkError}=await supabaseClient.from('user_friendships').select('id,status').eq('user_low',low).eq('user_high',high).maybeSingle();if(checkError)throw checkError;if(prior)throw new Error(prior.status==='accepted'?'You are already friends.':'A request already exists for this player.');const {error}=await supabaseClient.from('user_friendships').insert({user_low:low,user_high:high,requested_by:currentUser.id,status:'pending'});if(error)throw error;b.disabled=true;b.textContent='REQUEST SENT';await loadFriends();}catch(err){alert(err.message);}});
  $('#friendRequestsList')?.addEventListener('click',async e=>{
    const accept=e.target.closest('[data-accept-friend]');
    const decline=e.target.closest('[data-decline-friend]');
    if(!accept&&!decline)return;
    try{
      const id=(accept||decline).dataset.acceptFriend||(accept||decline).dataset.declineFriend;
      if(accept){const {error}=await supabaseClient.from('user_friendships').update({status:'accepted',updated_at:new Date().toISOString()}).eq('id',id);if(error)throw error;}
      else {const {error}=await supabaseClient.from('user_friendships').delete().eq('id',id).neq('requested_by',currentUser.id);if(error)throw error;}
      await loadFriends();
    }catch(err){alert(err.message);}
  });
  $('#friendsList')?.addEventListener('click',async e=>{const b=e.target.closest('[data-remove-friend]');if(!b)return;if(!confirm('Remove this friend?'))return;try{const other=b.dataset.removeFriend,low=currentUser.id<other?currentUser.id:other,high=currentUser.id<other?other:currentUser.id;const {error}=await supabaseClient.from('user_friendships').delete().eq('user_low',low).eq('user_high',high);if(error)throw error;await loadFriends();}catch(err){alert(err.message);}});
  function newUuid(){
    if(window.crypto.randomUUID)return window.crypto.randomUUID();
    const b=window.crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;
    const h=[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
    return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`;
  }
  $('#createPartyButton')?.addEventListener('click',async()=>{
    const b=$('#createPartyButton');b.disabled=true;
    try{
      // RLS lets only party members read a party, so the new row cannot be read back
      // until the leader's membership exists. Choose the id here instead of using .select().
      if(!pendingPartyId){
        const partyId=newUuid();
        const {error}=await supabaseClient.from('parties').insert({id:partyId,leader_id:currentUser.id,name:`${currentUser.user_metadata?.nickname||'Player'} Party`});
        if(error)throw error;
        pendingPartyId=partyId;
      }
      // If only this step fails, the next click retries it instead of creating a second party.
      const partyId=pendingPartyId;
      const {error:memberError}=await supabaseClient.from('party_members').insert({party_id:partyId,user_id:currentUser.id,member_role:'leader'});
      if(memberError){
        if(memberError.code==='23503')pendingPartyId=null;
        if(memberError.code!=='23505')throw memberError;
        await loadParty();
        if(currentParty?.id!==partyId)throw memberError;
      }
      pendingPartyId=null;
      await loadParty();
    }catch(err){alert(err.message);}finally{b.disabled=false;}
  });
  async function leaveParty(){
    const party=currentParty;if(!party)return;
    // Ask the database, because this page may not have noticed the leader's search yet.
    const mine=await supabaseClient.from('queue_entries').select('status').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(1).maybeSingle();
    if(mine.data?.status==='searching'){
      const stop=await matchRpc('stop_search',{},isPartyLeader()?'cancel_party_queue':'cancel_matchmaking_queue');
      if(stop.error)throw stop.error;
      resetQueueUi('Search cancelled. You can join the queue again whenever you are ready.');
    }
    const others=party.members.map(m=>m.user_id).filter(x=>x!==currentUser.id);
    const now=new Date().toISOString();
    // Do this first: after leaving, the rules no longer let the leader change the party.
    if(party.leader_id===currentUser.id){
      const invites=await supabaseClient.from('party_invites').update({expires_at:now}).eq('party_id',party.id).eq('inviter_id',currentUser.id).eq('status','pending');
      if(invites.error)console.error('Old invitations:',invites.error);
      const closing=await supabaseClient.from('parties').update({status:'closed'}).eq('id',party.id);
      if(closing.error)console.error('Close party:',closing.error);
    }
    const {error}=await supabaseClient.from('party_members').delete().eq('party_id',party.id).eq('user_id',currentUser.id);
    if(error)throw error;
    currentParty=null;others.forEach(tellPlayer);
  }
  $('#leavePartyButton')?.addEventListener('click',async()=>{
    if(!currentParty)return;
    const others=currentParty.leader_id===currentUser.id&&currentParty.members.length>1;
    if(!confirm(others?'You are the leader. Leaving closes the party for everyone. Continue?':'Leave this party?'))return;
    try{await leaveParty();await loadParty();}catch(err){alert(err.message);}
  });
  $('#partyInviteForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const button=$('button',e.currentTarget);button.disabled=true;setSocialMessage('#partyInviteMessage','Searching…');
    try{inviteResults=await searchProfiles($('#partyInviteName').value);setSocialMessage('#partyInviteMessage','');}
    catch(error){inviteResults=null;setSocialMessage('#partyInviteMessage',error.message,true);}
    finally{button.disabled=false;renderInviteResults();}
  });
  $('#partyInviteName')?.addEventListener('input',e=>{if(!e.target.value.trim()){inviteResults=null;setSocialMessage('#partyInviteMessage','');renderInviteResults();}});
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-invite-player]');if(!b||b.disabled)return;
    invitePlayer(b.dataset.invitePlayer,b.closest('#playerPage')?'#playerInviteMessage':b.closest('#onlinePanel')?'#onlineMessage':'#partyInviteMessage');
  });
  // ---------- Party matchmaking: only the leader starts, everyone searches together ----------
  const isPartyLeader=()=>Boolean(currentParty&&currentParty.members.length>1&&currentParty.leader_id===currentUser?.id);
  const isPartyMember=()=>Boolean(currentParty&&currentParty.members.length>1&&currentParty.leader_id!==currentUser?.id);
  function tellParty(){(currentParty?.members||[]).forEach(m=>{if(m.user_id!==currentUser?.id)tellPlayer(m.user_id);});}
  // A member's page starts following the search as soon as the leader begins it.
  function followPartyQueue(){if(isPartyMember()&&!queueActive&&!queueBusy){queueActive=true;pollNow(true);}}
  function syncPartyQueue(){
    if(queueCard?.dataset.state==='idle'&&!queueBusy&&!activeBan)setQueueButton('JOIN QUEUE',false);
    else renderPartyQueue();
  }
  function renderPartyQueue(){
    const button=$('#partyQueueButton');if(!button)return;
    const state=queueCard?.dataset.state||'idle',member=isPartyMember();
    const text=state==='found'?'MATCH FOUND':state==='live'?'OPEN MATCH ROOM':state==='searching'?(queueButton?.textContent==='JOINING…'?'JOINING…':member?'IN QUEUE':'CANCEL SEARCH'):activeBan?'BANNED':member?'WAITING FOR LEADER':'FIND MATCH';
    if(button.dataset.source!==text){button.dataset.source=text;button.textContent=text;}
    button.disabled=['JOINING…','IN QUEUE','BANNED','WAITING FOR LEADER'].includes(text);
    button.classList.toggle('btn-ghost',text==='CANCEL SEARCH');button.classList.toggle('btn-primary',text!=='CANCEL SEARCH');
    const timer=$('#partyQueueTimer');timer.hidden=!(state==='searching'&&queueSearchStartedAt);if(!timer.hidden)timer.textContent=queueElapsed();
    $('#partyQueue').dataset.state=state;$$('#partySlots .kick').forEach(b=>{b.hidden=state==='searching';});
  }
  $('#partyQueueButton')?.addEventListener('click',()=>{
    const state=queueCard?.dataset.state;
    if(state==='found')goView('play');else if(state==='live')goView('lobby');
    else if(state==='searching')cancelQueueButton?.click();else queueButton?.click();
  });
  $('#partySlots')?.addEventListener('click',async e=>{
    const b=e.target.closest('[data-kick]');if(!b||b.disabled||!confirm('Remove this player from the party?'))return;
    b.disabled=true;const id=b.dataset.kick,{error}=await supabaseClient.rpc('kick_party_member',{p_user_id:id});
    if(error){b.disabled=false;setSocialMessage('#partyMessage',votesMissing(error)?PARTY_SQL_MISSING:error.message,true);return;}
    tellPlayer(id);tellParty();await loadParty().catch(console.error);
  });
  const PARTY_SQL_MISSING='Party matchmaking is not installed yet. The site owner needs to run party-queue.sql.';
  const store=(k,v)=>{try{if(v===undefined)return localStorage.getItem(k);localStorage.setItem(k,v);}catch(_error){/* storage is optional */}return null;};
  // Sound and tab title when a match is found, for players looking at another tab.
  let audio=null;const pageTitleText=document.title;
  document.addEventListener('pointerdown',()=>{try{if(!audio&&window.AudioContext)audio=new AudioContext();if(audio?.state==='suspended')audio.resume();}catch(_error){/* sound is optional */}});
  // Short sounds, made on the spot. They can be switched off in the settings.
  let soundOn=store('rs-sound')!=='off';
  function play(kind){
    try{
      if(!soundOn||audio?.state!=='running')return;const t0=audio.currentTime+.01,out=audio.createGain();out.gain.value=.8;out.connect(audio.destination);
      const tone=(f,at,len,vol=.2,type='sine',to=f)=>{const o=audio.createOscillator(),g=audio.createGain();o.type=type;o.frequency.setValueAtTime(f,t0+at);if(to!==f)o.frequency.exponentialRampToValueAtTime(to,t0+at+len);g.gain.setValueAtTime(.0001,t0+at);g.gain.exponentialRampToValueAtTime(vol,t0+at+.015);g.gain.exponentialRampToValueAtTime(.0001,t0+at+len);o.connect(g).connect(out);o.start(t0+at);o.stop(t0+at+len+.02);};
      const noise=(at,len,vol,freq,rise=false)=>{const n=Math.round(audio.sampleRate*len),b=audio.createBuffer(1,n,audio.sampleRate),d=b.getChannelData(0);for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*(rise?(i/n)**2:(1-i/n)**3);const x=audio.createBufferSource(),q=audio.createBiquadFilter(),g=audio.createGain();x.buffer=b;q.type='lowpass';q.frequency.value=freq;g.gain.value=vol;x.connect(q).connect(g).connect(out);x.start(t0+at);};
      if(kind==='found')[660,880,1175].forEach((f,i)=>tone(f,i*.22,.2,.25));
      else if(kind==='vs'){noise(0,.42,.3,2400,true);tone(150,.42,.7,.5,'sine',38);noise(.42,.5,.55,1500);tone(740,.44,.5,.07,'square',370);}
      else if(kind==='win')[523,659,784,1047].forEach((f,i)=>{tone(f,i*.11,i===3?.9:.25,.16,'triangle');tone(f*2,i*.11,.2,.04);});
      else if(kind==='lose')[392,330,262].forEach((f,i)=>tone(f,i*.17,.4,.13,'triangle'));
      else if(kind==='level'){noise(0,.5,.22,3200,true);tone(110,.5,.8,.45,'sine',45);[523,784,1047,1319,1568].forEach((f,i)=>tone(f,.5+i*.08,1-i*.08,.12,'triangle'));}
    }catch(_error){/* sound is optional */}
  }
  function renderSound(){const b=$('#soundToggle');if(b){const t=soundOn?'TURN OFF':'TURN ON';if(b.dataset.source!==t){b.dataset.source=t;b.textContent=t;}b.classList.toggle('btn-primary',!soundOn);b.classList.toggle('btn-ghost',soundOn);$('#soundTest').hidden=!soundOn;}}
  $('#soundToggle')?.addEventListener('click',()=>{soundOn=!soundOn;store('rs-sound',soundOn?'on':'off');renderSound();if(soundOn)setTimeout(()=>play('win'),60);});$('#soundTest')?.addEventListener('click',()=>play('level'));renderSound();
  function announceMatch(again=false){
    if(!again){lastBeep=Date.now();try{if(!pushOn&&document.visibilityState!=='visible'&&window.Notification?.permission==='granted'){const n=new Notification('RS-FACEIT',{body:'MATCH FOUND',tag:'match'});n.onclick=()=>{window.focus();n.close();};}}catch(_error){/* notifications are optional */}}
    play('found');
    if(document.visibilityState!=='visible')document.title='● MATCH FOUND';
  }
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&document.title.startsWith('●'))document.title=pageTitleText;});

  let answering=false;
  async function answerInvite(inviteId,accept,say){
    if(answering)return false;
    answering=true;
    $$('[data-party-accept],[data-party-decline]').forEach(b=>b.disabled=true);
    try{
      const invite=pendingInvites.find(x=>x.id===inviteId);if(!invite)throw new Error('This invitation is no longer available.');
      if(accept&&currentParty){
        // A player can be in one party only, so leave the current one first.
        if(currentParty.members.length>1&&!confirm('Leave your current party and join this one?'))return false;
        await leaveParty();
      }
      say(accept?'Joining party…':'Declining…');
      const {error}=await supabaseClient.rpc('respond_to_party_invite',{p_invite_id:inviteId,p_accept:accept});
      if(error)throw error;
      await loadParty();
      if(accept&&currentParty?.id!==invite.party_id)throw new Error('The database did not add you to the party.');
      tellPlayer(invite.inviter_id);
      say(accept?'You joined the party.':'Invitation declined.');
      return true;
    }catch(error){
      console.error('Party invite response:',error);await loadParty().catch(console.error);
      say(`Could not answer the invitation: ${error.message}`,true);return false;
    }finally{answering=false;renderInvitePopup();$$('[data-party-accept],[data-party-decline]').forEach(b=>b.disabled=false);}
  }
  $('#partyInvitesList')?.addEventListener('click',e=>{
    const b=e.target.closest('[data-party-accept],[data-party-decline]');if(!b||b.disabled)return;
    answerInvite(b.dataset.partyAccept||b.dataset.partyDecline,Boolean(b.dataset.partyAccept),(t,bad)=>setSocialMessage('#partyInvitesMessage',t,bad));
  });
  // Glowing invitation window, shown on every page.
  let popupInvite=null,inviters={};const closedPopups=new Set();
  function renderInvitePopup(people=inviters){
    inviters=people;
    const box=$('#invitePopup');if(!box||answering)return;
    const invite=pendingInvites.find(x=>!closedPopups.has(x.id))||null;
    if(!invite){if(popupInvite){popupInvite=null;box.hidden=true;}return;}
    if(popupInvite===invite.id&&!box.hidden)return;
    popupInvite=invite.id;const p=people[invite.inviter_id]||{id:invite.inviter_id};
    setHtml('#invitePopupBody',`<div class="avatar avatar-l">${avatarInner(p)}</div><div><strong class="user-text">${escapeHtml(playerLabel(p))}</strong><span>invited you to a party</span></div>`);
    setSocialMessage('#invitePopupMessage','');
    box.hidden=false;
  }
  $('#invitePopup')?.addEventListener('click',async e=>{
    const b=e.target.closest('[data-popup]');if(!b||!popupInvite||answering)return;
    const id=popupInvite,action=b.dataset.popup;
    if(action==='close'){closedPopups.add(id);renderInvitePopup();return;}
    const buttons=$$('button',e.currentTarget);buttons.forEach(x=>x.disabled=true);
    const ok=await answerInvite(id,action==='accept',(t,bad)=>setSocialMessage('#invitePopupMessage',t,bad));
    buttons.forEach(x=>x.disabled=false);
    if(ok){closedPopups.add(id);$('#invitePopup').hidden=true;popupInvite=null;if(action==='accept')goView('party');else renderInvitePopup();}
  });

  // ---------- Who is online (Supabase Realtime presence, no database changes) ----------
  let onlineIds=new Set(),onlineProfiles=[],onlineChannel=null,inboxChannel=null,onlineReady=false;
  // The same signal also means "your match changed", so a hidden tab reacts at once.
  function matchSignal(){if(queueActive&&!queueBusy&&!matchResponseBusy)pollNow();if(room)loadRoom();loadDuel();}
  function startOnline(){
    stopOnline();if(!currentUser||!supabaseClient.channel)return;
    const id=currentUser.id,channel=supabaseClient.channel('online-players',{config:{presence:{key:id}}});
    onlineChannel=channel;
    channel.on('presence',{event:'sync'},()=>{if(onlineChannel===channel)updateOnline(Object.keys(channel.presenceState())).catch(console.error);})
      .subscribe(status=>{
        if(onlineChannel!==channel)return;
        if(status==='SUBSCRIBED'){onlineReady=true;channel.track({at:Date.now()});}
        else if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){onlineReady=false;renderOnline();}
      });
    // "Look now" signal only. The invitation itself is always read from the database.
    inboxChannel=supabaseClient.channel(`inbox-${id}`).on('broadcast',{event:'check'},()=>{matchSignal();if(clubTags[currentUser?.id]&&!queueActive&&!queueBusy)recoverQueue();if(!$('[data-view="clubs"]').hidden&&!clubBusy)loadClubs().catch(console.error);loadPartyInvites().then(()=>loadParty()).then(followPartyQueue).catch(console.error);});
    inboxChannel.subscribe();
  }
  function stopOnline(){
    [onlineChannel,inboxChannel].forEach(c=>{if(c)supabaseClient.removeChannel?.(c);});
    onlineChannel=inboxChannel=null;onlineReady=false;onlineIds=new Set();onlineProfiles=[];
  }
  function tellPlayer(id){
    if(!supabaseClient.channel||!id)return;
    const c=supabaseClient.channel(`inbox-${id}`);
    c.subscribe(status=>{if(status==='SUBSCRIBED')Promise.resolve(c.send({type:'broadcast',event:'check',payload:{}})).finally(()=>supabaseClient.removeChannel?.(c));});
  }
  async function updateOnline(ids){
    const mine=currentUser?.id;if(!mine)return;
    const valid=[...new Set([...ids,mine])].filter(x=>/^[0-9a-f-]{36}$/i.test(x)).slice(0,200);
    const profiles=await getProfiles(valid);if(sessionUserId!==mine)return;
    onlineIds=new Set(profiles.map(p=>p.id));onlineProfiles=profiles.sort((a,b)=>Number(b.elo||0)-Number(a.elo||0));
    renderOnline();renderInviteResults();renderDuelPlayers();
  }
  function renderOnline(){
    $$('.name-link[data-open-player]').forEach(b=>b.classList.toggle('is-online',onlineIds.has(b.dataset.openPlayer)));
    const others=onlineProfiles.filter(p=>p.id!==currentUser?.id);
    renderLive();$$('[data-online-count]').forEach(x=>{x.textContent=String(onlineIds.size);x.closest('[data-online-chip]')?.toggleAttribute('hidden',!onlineReady||!onlineIds.size);});
    setHtml('#onlinePlayers',!onlineReady&&!onlineIds.size?note('Online status is connecting…'):others.length?others.slice(0,30).map(p=>`<div class="mini-row"><span class="avatar avatar-s">${avatarInner(p)}</span>${nameLink(p)}${levelBadge(p.elo)}<button class="btn btn-ghost social-small" type="button" data-invite-player="${escapeHtml(p.id)}">INVITE</button></div>`).join(''):note('No other players are online right now.'));
  }
  // Backup check in case the instant signal is missed.
  setInterval(()=>{if(currentUser&&document.visibilityState==='visible'&&!inviteBusy&&!answering)(currentParty?loadParty():loadPartyInvites()).then(followPartyQueue).catch(console.error);},8000);
  $('#partyChatForm')?.addEventListener('submit',async e=>{e.preventDefault();if(!currentParty)return;const input=$('#partyChatInput'),body=input.value.trim();if(!body)return;try{const {error}=await supabaseClient.from('party_messages').insert({party_id:currentParty.id,sender_id:currentUser.id,body});if(error)throw error;input.value='';tellParty();await loadPartyChat();$('#partyChatMessages').scrollTop=1e6;}catch(err){alert(err.message);}});
  // ------------------------------------------------------------------
  // Platform UI: everything below renders real rows from Supabase.
  // Where the database has no data yet, an empty state is shown instead.
  // ------------------------------------------------------------------
  const MAPS=[
    {key:'dust2',name:'Dust 2',focus:'62% 50%'},
    {key:'mirage',name:'Mirage',focus:'40% 50%'},
    {key:'anubis',name:'Anubis',focus:'48% 50%'},
    {key:'cobblestone',name:'Cobblestone',focus:'100% 40%'}
  ];
  // ELO needed for levels 1-10. Display only: change these numbers to rebalance the levels.
  const LEVELS=[0,800,950,1100,1250,1400,1550,1700,1850,2000];
  const VOTE_WINDOW_MS=60000, ROOM_POLL_MS=4000, STATS_MAX_AGE_MS=30000;
  const lastHtml=new WeakMap();
  // Skips identical re-renders, so polling never restarts hover effects or loses focus.
  function setHtml(target,html){const el=typeof target==='string'?$(target):target;if(el&&lastHtml.get(el)!==html){lastHtml.set(el,html);el.innerHTML=html;}}
  const note=text=>`<p class="dash-note">${escapeHtml(text)}</p>`;
  const signedNumber=n=>`${n>0?'+':''}${n}`;
  function mapInfo(name){
    const key=String(name||'').toLowerCase().replace(/^de_/,'').replace(/[^a-z0-9]/g,'');
    return MAPS.find(m=>m.key===key||(m.key==='cobblestone'&&['cobble','cbble'].includes(key)))||null;
  }
  const mapImage=m=>`<img src="${m.key}.webp" alt="" loading="lazy" style="object-position:${m.focus}">`;
  const DEFAULT_AVATAR='<svg class="avatar-default" aria-hidden="true"><use href="#i-user"/></svg>';
  // Discord sends a small picture unless a size is asked for.
  function bigPicture(url){
    try{const u=new URL(url);if(['cdn.discordapp.com','media.discordapp.net'].includes(u.hostname))u.searchParams.set('size','512');return u.href;}catch(_error){return url;}
  }
  function avatarInner(p,big=false,frame=''){
    const worn=frame?`<rs-frame f="${escapeHtml(frame)}"></rs-frame>`:p?.id?`<rs-frame u="${escapeHtml(p.id)}"></rs-frame>`:'';
    return worn+(/^https:\/\//.test(p?.avatar_url||'')?`<img src="${escapeHtml(big?bigPicture(p.avatar_url):p.avatar_url)}" alt="" referrerpolicy="no-referrer">`:DEFAULT_AVATAR);
  }
  // A picture that fails to load is replaced, so no broken-image icon is ever shown.
  function replaceBrokenImage(img){
    if(img.closest('.avatar'))img.outerHTML=DEFAULT_AVATAR;
    else if(/\.webp$/.test(img.src))img.remove();
  }
  document.addEventListener('error',e=>{if(e.target instanceof HTMLImageElement)replaceBrokenImage(e.target);},true);
  $$('img').forEach(img=>{if(img.complete&&!img.naturalWidth&&img.loading!=='lazy')replaceBrokenImage(img);});
  // The database gives every new player the text "Level 1"; show the level that matches their ELO.
  const rankText=p=>/^level\s*\d+$/i.test(p?.rank||'')?`LEVEL ${levelInfo(p.elo).level}`:p?.rank||'UNRANKED';
  function levelInfo(value){
    const elo=Math.max(0,Number(value)||0);
    let level=1;LEVELS.forEach((min,i)=>{if(elo>=min)level=i+1;});
    const from=LEVELS[level-1],to=LEVELS[level];
    return {elo,level,next:to===undefined?null:to-elo,progress:to===undefined?100:Math.round((elo-from)/(to-from)*100)};
  }
  function levelBadge(elo){const {level}=levelInfo(elo);return `<span class="level level-${level}" title="Level ${level}">${level}</span>`;}
  function eloBlock(profile){
    const l=levelInfo(profile?.elo);
    return `<div class="elo-block">${levelBadge(l.elo)}<div><strong>${l.elo.toLocaleString('en-US')} <small>ELO</small></strong><div class="bar"><i style="width:${l.progress}%"></i></div><small>${l.next===null?'Highest level reached':`${l.next} ELO to level ${l.level+1}`}</small></div></div>`;
  }
  const nameLink=p=>`<button type="button" class="name-link user-text${onlineIds.has(p?.id)?' is-online':''}" data-open-player="${escapeHtml(p?.id||'')}">${clubTag(p?.id)}${escapeHtml(playerLabel(p))}</button>`;

  // ---------- Statistics from match_players + matches ----------
  const isFinished=m=>Boolean(m&&(m.completed_at||['completed','finished'].includes(m.status)));
  function matchResult(row,match){
    if(!isFinished(match))return null;
    const first=Number(row.team_number)===1,confirmed=resultCache[match.id];
    if(confirmed)return confirmed.status==='final'?(confirmed.winner_team===Number(row.team_number)?'win':'loss'):null;
    if(match.team1_score!=null&&match.team2_score!=null){
      if(match.team1_score===match.team2_score)return 'draw';
      return (match.team1_score>match.team2_score)===first?'win':'loss';
    }
    const mine=first?match.team1_id:match.team2_id;
    return match.winner_team_id&&mine?(match.winner_team_id===mine?'win':'loss'):null;
  }
  const MATCH_COLUMNS='id,status,map_name,region,created_at,completed_at,team1_id,team2_id,winner_team_id,team1_score,team2_score';
  async function loadPlayerStats(userId){
    const {data,error}=await supabaseClient.from('match_players').select('match_id,team_number,kills,deaths,assists,elo_before,elo_after').eq('user_id',userId).limit(1000);
    if(error)throw error;
    const rows=data||[],matches={};
    for(let i=0;i<rows.length;i+=100){
      const r=await supabaseClient.from('matches').select(MATCH_COLUMNS).in('id',rows.slice(i,i+100).map(x=>x.match_id));
      if(r.error)throw r.error;
      (r.data||[]).forEach(m=>{matches[m.id]=m;});
    }
    await loadResultWinners(Object.keys(matches));
    const list=rows.map(row=>({...row,match:matches[row.match_id],result:matchResult(row,matches[row.match_id])})).filter(x=>x.match&&x.match.status!=='cancelled')
      .sort((a,b)=>new Date(b.match.created_at)-new Date(a.match.created_at));
    const done=list.filter(x=>isFinished(x.match)),wins=done.filter(x=>x.result==='win').length,losses=done.filter(x=>x.result==='loss').length;
    const scored=done.filter(x=>x.kills!=null&&x.deaths!=null),kills=scored.reduce((n,x)=>n+x.kills,0),deaths=scored.reduce((n,x)=>n+x.deaths,0);
    const card=await loadCard(userId),own=card&&Number(card.stat_games)>0;
    return {card,list,total:done.length,wins,losses,winRate:wins+losses?Math.round(wins/(wins+losses)*100):null,
      kd:own?(card.kills/Math.max(1,card.deaths)).toFixed(2):scored.length?(kills/Math.max(1,deaths)).toFixed(2):null,avgKills:own?(card.kills/card.stat_games).toFixed(1):scored.length?(kills/scored.length).toFixed(1):null};
  }
  function statsHtml(s){
    const item=(label,value,cls='')=>`<div class="${cls}"><span>${label}</span><strong>${value??'—'}</strong></div>`;
    return item('MATCHES',s.total)+item('WINS',s.wins,'is-win')+item('LOSSES',s.losses,'is-loss')+item('WIN RATE',s.winRate===null?null:s.winRate+'%')+item('K/D RATIO',s.kd)+item('AVG KILLS',s.avgKills);
  }
  function matchListHtml(list){
    if(!list.length)return '<div class="empty"><strong>NO MATCHES YET</strong><p>Your match history will appear here after your first recorded competitive game.</p></div>';
    return list.map(x=>{
      const m=x.match,map=mapInfo(m.map_name),live=!isFinished(m);
      const label=live?(m.status==='live'?'LIVE':'PENDING'):{win:'WIN',loss:'LOSS',draw:'DRAW'}[x.result]||'NO RESULT';
      const mine=Number(x.team_number)===1,score=m.team1_score!=null&&m.team2_score!=null?(mine?`${m.team1_score} : ${m.team2_score}`:`${m.team2_score} : ${m.team1_score}`):'—';
      const change=x.elo_before!=null&&x.elo_after!=null?x.elo_after-x.elo_before:null;
      const date=new Date(m.completed_at||m.created_at).toLocaleDateString(document.documentElement.lang||'en',{day:'numeric',month:'short'});
      return `<button type="button" class="match-row is-${live?'live':x.result||'none'}" data-open-match="${escapeHtml(m.id)}"><span class="match-thumb">${map?mapImage(map):''}</span><span class="match-main"><strong>${map?escapeHtml(map.name):escapeHtml(m.map_name||'—')}</strong><small>${escapeHtml(date)}</small></span><span class="match-result">${label}</span><span class="match-score">${score}</span><span class="match-kda">${x.kills==null?'—':`${x.kills} / ${x.deaths??0} / ${x.assists??0}`}</span><span class="match-elo ${change>0?'up':change<0?'down':''}">${change===null?'—':signedNumber(change)}</span></button>`;
    }).join('');
  }
  const levelText=l=>l.next===null?'Highest level reached':`${l.next} ELO to level ${l.level+1}`;
  const lastChange=one=>{if(one){const h=duel?.history?.[0];return h&&h.elo_change?(h.won?h.elo_change:-h.elo_change):null;}const x=(myStats?.list||[]).find(x=>x.elo_before!=null&&x.elo_after!=null);return x?x.elo_after-x.elo_before:null;};
  function skillCard(elo,o={}){
    const l=levelInfo(elo),from=LEVELS[l.level-1],to=LEVELS[l.level];
    return `<div class="skill-card" style="--lc:${LEVEL_COLORS[l.level-1]}">${levelBadge(l.elo)}<div class="skill-main"><div class="skill-top"><strong>${l.elo.toLocaleString('en-US')}</strong><small>${o.one?'1V1 ELO':'ELO'}</small>${o.change?`<b class="skill-change ${o.change>0?'is-up':'is-down'}">${signedNumber(o.change)}</b>`:''}${o.end||''}</div><div class="skill-bar"><i style="width:${l.progress}%"></i></div><div class="skill-ends"><span>${from.toLocaleString('en-US')}</span><span>${levelText(l)}</span><span>${to===undefined?'':to.toLocaleString('en-US')}</span></div></div></div>`;
  }
  const levelPanel=elo=>skillCard(elo);
  const SHARE='<button type="button" class="skill-share" data-share-card aria-label="SHARE PROFILE"><svg><use href="#i-share"/></svg></button>';
  document.addEventListener('click',e=>{if(e.target.closest('[data-share-card]'))openCard();if(e.target.closest('#homeSearch'))$('#globalSearchInput').focus();});
  // My place by ELO: in my country when it is set, otherwise everywhere
  let myPlace=null,placeAt=0;
  async function loadPlace(){
    if(!myProfile||Date.now()-placeAt<120000)return;placeAt=Date.now();const id=myProfile.id,country=myProfile.country;
    let q=supabaseClient.from('profiles').select('id',{count:'exact',head:true}).gt('elo',Number(myProfile.elo||0));if(country)q=q.eq('country',country);
    const {count,error}=await q;if(error||typeof count!=='number'||sessionUserId!==id)return;myPlace={n:count+1,country};renderSkill();
  }
  function renderSkill(){
    if(!myProfile)return;const place=myPlace?`<span class="skill-place">#${myPlace.n.toLocaleString('en-US')} ${myPlace.country&&flag(myPlace.country)?`<span class="user-text">${flag(myPlace.country)}</span>`:''}</span>`:'';
    $$('.skill-slot').forEach(x=>setHtml(x,skillCard(Number(myProfile.elo||0),{change:lastChange(false),end:place})));
  }
  // Last results, the streak now and the best streak
  function formPanelHtml(results){
    const now=streakOf(results);let best=0,run=0;results.forEach(r=>{run=r?run+1:0;best=Math.max(best,run);});
    return `<div class="panel form-panel"><div class="panel-head"><h3>RECENT FORM</h3></div><div class="form-ten">${Array.from({length:10},(_,i)=>`<i class="${results[i]===undefined?'':results[i]?'is-win':'is-loss'}">${results[i]===undefined?'':results[i]?'W':'L'}</i>`).join('')}</div><dl><div><dt>STREAK</dt><dd class="${now?(now.won?'is-up':'is-down'):''}">${now?`${now.n}${now.won?'W':'L'}`:'—'}</dd></div><div><dt>BEST WIN STREAK</dt><dd>${results.length?best:'—'}</dd></div></dl></div>`;
  }
  const playedResults=s=>(s?.list||[]).filter(x=>x.result==='win'||x.result==='loss').map(x=>x.result==='win');
  // Tabs on a profile page
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-ptab]');if(!b)return;const box=b.closest('[data-pshow]');if(!box)return;box.dataset.pshow=b.dataset.ptab;
    box.querySelectorAll('.profile-tabs [data-ptab]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.ptab===box.dataset.pshow)));
  });
  function mapStatsHtml(list){
    const rows=MAPS.map(m=>{const x=list.filter(r=>r.result&&mapInfo(r.match.map_name)===m),w=x.filter(r=>r.result==='win').length;return {m,n:x.length,w,pct:x.length?Math.round(w/x.length*100):0};}).filter(r=>r.n);
    return rows.length?rows.map(r=>`<div class="map-stat"><span class="match-thumb">${mapImage(r.m)}</span><div><strong>${escapeHtml(r.m.name)}</strong><div class="bar"><i style="width:${r.pct}%"></i></div></div><b>${r.pct}%</b><small>${r.w} / ${r.n}</small></div>`).join(''):note('Map results appear after your first finished match.');
  }
  // 1v1 numbers in the same strip as the 5v5 numbers
  function duelStatsHtml(r){
    const n=r?r.wins+r.losses:null;return statsHtml({total:n,wins:r?.wins??null,losses:r?.losses??null,winRate:n?Math.round(r.wins/n*100):null}).split('<div class="">').slice(0,3).join('<div class="">')
      +`<div class=""><span>1V1 ELO</span><strong>${r?Number(r.elo).toLocaleString('en-US'):'—'}</strong></div><div class=""><span>1V1 LEVEL</span><strong>${r?levelInfo(r.elo).level:'—'}</strong></div>`;
  }
  const modeTabs=mode=>`<div class="mode-switch rank-switch profile-mode" role="group">${['5v5','1v1'].map(m=>`<button type="button" data-profile-mode="${m}" aria-pressed="${m===mode}">${m.toUpperCase()}</button>`).join('')}</div>`;
  const duelGames=r=>r?r.wins+r.losses:0;
  // Until a mode is chosen, show the one that was really played.
  const profileModeNow=()=>!duelsInstalled?'5v5':profileMode||(myStats&&!myStats.total&&duelGames(duel?.me)?'1v1':'5v5');
  function renderProfileStats(){
    if(!myProfile||!$('#profileStats'))return;const mode=profileModeNow(),r=duel?.me,one=mode==='1v1',list=duel?.history||[];
    setHtml('#historyModes',duelsInstalled?modeTabs(mode):'');if(one||myStats){setHtml('#historyStats',one?duelStatsHtml(r):statsHtml(myStats));const all=one?(list.length?list.map(duelCard).join(''):note('No duels yet.')):matchListHtml(myStats.list.slice(0,50));setHtml('#matchHistoryList',all);setHtml('#profileHistory',all);}
    setHtml('#profileForm',formPanelHtml(one?list.map(x=>x.won):playedResults(myStats)));
    setHtml('#profileModes',duelsInstalled?modeTabs(mode):'');
    if(!one){const s=myStats;setHtml('#profileStats',statsHtml(s||NO_STATS));if(s){setHtml('#profileMatches',matchListHtml(s.list.slice(0,5)));setHtml('#profileMaps',mapStatsHtml(s.list));setHtml('#eloTrend',myTrend);}return;}
    setHtml('#profileStats',duelStatsHtml(r));setHtml('#profileMatches',list.length?list.slice(0,5).map(duelCard).join(''):note('No duels yet.'));
    setHtml('#profileMaps',mapStatsHtml(list.map(h=>({result:h.won?'win':'loss',match:h}))));
    const points=r?[Number(r.elo)]:[];list.forEach(h=>points.unshift(points[0]-(h.elo_change?(h.won?h.elo_change:-h.elo_change):0)));setHtml('#eloTrend',trendHtml(points));
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-profile-mode]');if(!b)return;const page=b.closest('#playerPage'),mode=b.dataset.profileMode;
    if(!page){profileMode=mode;renderProfileStats();return;}
    page.querySelectorAll('[data-profile-mode]').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));page.querySelectorAll('[data-stats]').forEach(x=>{x.hidden=x.dataset.stats!==mode;});
  });

  // ---------- Profile card: a picture of the profile to post anywhere ----------
  const LEVEL_COLORS=['#e8e8ea','#54d858','#54d858','#ffcf33','#ffcf33','#ffcf33','#ffcf33','#ff7a22','#ff7a22','#ff3131'];
  let cardUrl='',cardFile=null,cardRun=0,cardWin=false;
  const cardImage=(url,cors)=>new Promise(done=>{const i=new Image();if(cors){i.crossOrigin='anonymous';i.referrerPolicy='no-referrer';}const t=setTimeout(()=>done(null),6000);i.onload=()=>{clearTimeout(t);done(i);};i.onerror=()=>{clearTimeout(t);done(null);};i.src=url;});
  async function drawCard(){
    const W=1080,H=1350,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),p=myProfile,one=profileModeNow()==='1v1',r=duel?.me,font=getComputedStyle($('#profileNickname')).fontFamily,name=playerLabel(p);
    const elo=one?Number(r?.elo??1000):Number(p.elo||0),level=levelInfo(elo).level,color=LEVEL_COLORS[level-1],fx=effects?.equipped,frame=worn[p.id]||shop?.equipped;
    const games=(myStats?.list||[]).filter(x=>x.result==='win'||x.result==='loss'),streak=streakOf(one?(duel?.history||[]).map(h=>h.won):games.map(x=>x.result==='win')),total=one?duelGames(r):myStats?.total||0,rate=one?(total?Math.round(r.wins/total*100):null):myStats?.winRate;
    const cover=(img,x,y,w,h)=>{const k=Math.max(w/img.naturalWidth,h/img.naturalHeight),a=img.naturalWidth*k,b=img.naturalHeight*k;g.drawImage(img,x+(w-a)/2,y+(h-b)/2,a,b);};
    const text=(t,x,y,size,o={})=>{g.font=`${o.weight||800} ${size}px ${font}`;let n=size;while(n>18&&g.measureText(t).width>(o.max||940))g.font=`${o.weight||800} ${--n}px ${font}`;g.textAlign=o.align||'center';g.textBaseline='alphabetic';g.fillStyle=o.color||'#fff';g.fillText(t,x,y);};
    g.fillStyle='#0f0f10';g.fillRect(0,0,W,H);let drawn=false;
    if(fx&&window.RSEffects?.has(fx)){for(let i=0;i<40&&!RSEffects.ready(fx);i++)await new Promise(x=>setTimeout(x,100));if(RSEffects.ready(fx)){g.save();RSEffects.draw(g,fx,RSEffects.still[fx]||2.5,360,450,180,150,true);g.restore();g.setTransform(1,0,0,1,0,0);g.globalAlpha=1;g.globalCompositeOperation='source-over';drawn=true;}}
    if(!drawn){const m=mapInfo(myCover)||MAPS[1],img=await cardImage(m.key+'.webp');if(img)cover(img,0,0,W,H);g.fillStyle='rgba(10,10,12,.5)';g.fillRect(0,0,W,H);}
    const shade=g.createLinearGradient(0,0,0,H);[[0,.5],[.2,.1],[.45,.35],[.62,.86],[1,.96]].forEach(([at,a])=>shade.addColorStop(at,`rgba(10,10,12,${a})`));g.fillStyle=shade;g.fillRect(0,0,W,H);
    // picture and frame
    const X=W/2,Y=375,R=frame?172:190,img=/^https:\/\//.test(p.avatar_url||'')?await cardImage(bigPicture(p.avatar_url)+(p.avatar_url.includes('?')||bigPicture(p.avatar_url).includes('?')?'&':'?')+'card=1',true):null;
    g.save();g.beginPath();g.arc(X,Y,R,0,7);g.fillStyle='#26262b';g.shadowColor='#000';g.shadowBlur=60;g.fill();g.shadowBlur=0;g.clip();if(img)cover(img,X-R,Y-R,2*R,2*R);else text(name.slice(0,1).toUpperCase(),X,Y+66,190,{color:'#ff642c'});g.restore();
    if(frame&&window.RSFrames?.has(frame)){const f=document.createElement('canvas');f.width=f.height=560;RSFrames.draw(f,frame,1.3);g.drawImage(f,X-276,Y-276,552,552);}else{g.lineWidth=10;g.strokeStyle='#ff642c';g.beginPath();g.arc(X,Y,R+3,0,7);g.stroke();}
    text('RS-FACEIT',60,96,46,{align:'left'});text(one?'1V1 DUEL':'5V5',W-60,96,46,{align:'right',color:'#ff642c'});
    text(name,X,745,112);const tag=clubTags[p.id],under=[tag?`[${tag}]`:'',p.country&&flag(p.country)?countryName(p.country).toUpperCase():''].filter(Boolean).join('   ');if(under)text(under,X,803,38,{color:'#c4c4ca',weight:700});
    // level and ELO, centred together
    const big=elo.toLocaleString('en-US');g.font=`800 176px ${font}`;const w=g.measureText(big).width,left=X-(150+40+w)/2;
    {const cx=left+75,cy=945,a0=Math.PI*.75,arc=(to,c,w)=>{g.beginPath();g.arc(cx,cy,69,a0,a0+Math.PI*1.5*to);g.strokeStyle=c;g.lineWidth=w;g.lineCap='round';g.stroke();};g.save();g.beginPath();g.arc(cx,cy,82,0,7);g.fillStyle='#121214';g.fill();arc(1,'#3a3a40',13);g.shadowColor=color;g.shadowBlur=26;arc(level/10,color,13);g.restore();text(String(level),cx,cy+29,level===10?70:82,{color});}text(big,left+190,1008,176,{align:'left',max:1000});
    text(one?'1V1 ELO':'ELO',X,1086,32,{color:'#a9a9b2',weight:700});
    [['MATCHES',total,'#fff'],['WIN RATE',rate==null?'—':rate+'%','#fff'],['STREAK',streak?`${streak.n}${streak.won?'W':'L'}`:'—',streak?(streak.won?'#38d17a':'#ff5d5d'):'#fff']].forEach(([k,v,col],i)=>{const x=60+i*325,wide=310;g.fillStyle='rgba(38,38,43,.92)';g.beginPath();if(g.roundRect)g.roundRect(x,1106,wide,124,18);else g.rect(x,1106,wide,124);g.fill();text(k,x+wide/2,1146,26,{color:'#a9a9b2',weight:700});text(String(v),x+wide/2,1210,60,{color:col});});
    text(location.host||'RS-FACEIT',X,1300,38,{color:'#ff8a5c',weight:700});
    return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('The picture could not be made.')),'image/png'));
  }
  // A finished game that you won, as a tall picture for a story
  const say=t=>languageDictionaries[document.documentElement.lang]?.[t]||t;
  async function drawWin(x){
    const W=1080,H=1920,X=W/2,c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d'),p=myProfile,me=x.players.find(q=>q.id===p.id),one=x.kind==='1v1',map=mapInfo(x.map),font=getComputedStyle($('#profileNickname')).fontFamily,name=playerLabel(p),frame=worn[p.id]||shop?.equipped;
    const elo=one?Number(duel?.me?.elo??1000):Number(p.elo||0),level=levelInfo(elo).level,color=LEVEL_COLORS[level-1];
    const cover=(img,x0,y,w,h)=>{const k=Math.max(w/img.naturalWidth,h/img.naturalHeight),a=img.naturalWidth*k,b=img.naturalHeight*k;g.drawImage(img,x0+(w-a)/2,y+(h-b)/2,a,b);};
    const text=(t,x0,y,size,o={})=>{g.font=`700 ${size}px ${font}`;let n=size;while(n>18&&g.measureText(t).width>(o.max||940))g.font=`700 ${--n}px ${font}`;g.textAlign=o.align||'center';g.textBaseline='alphabetic';g.fillStyle=o.color||'#fff';g.fillText(t,x0,y);};
    g.fillStyle='#0b0b0c';g.fillRect(0,0,W,H);const back=map&&await cardImage(map.key+'.webp');if(back)cover(back,0,0,W,1240);
    const shade=g.createLinearGradient(0,0,0,H);[[0,.72],[.16,.3],[.36,.42],[.6,.97],[1,1]].forEach(([at,a])=>shade.addColorStop(at,`rgba(11,11,12,${a})`));g.fillStyle=shade;g.fillRect(0,0,W,H);
    const light=g.createRadialGradient(X,760,60,X,760,760);light.addColorStop(0,'rgba(255,90,31,.5)');light.addColorStop(1,'rgba(255,90,31,0)');g.fillStyle=light;g.fillRect(0,0,W,H);
    // logo, kind of game
    const mark=$('.brand-mark svg path')?.getAttribute('d');if(mark){g.save();g.translate(70,120);g.scale(1.9,1.9);g.fillStyle='#fff';g.fill(new Path2D(mark));g.restore();}
    text(one?'1V1':'5V5',W-70,200,84,{align:'right',color:'#ff6a33'});
    text(say('VICTORY'),X,430,210,{max:960});if(map)text(map.name.toUpperCase(),X,510,54,{color:'#ffb08f'});
    const Y=800,r=frame?172:196,img=/^https:\/\//.test(p.avatar_url||'')?await cardImage(bigPicture(p.avatar_url)+(bigPicture(p.avatar_url).includes('?')?'&':'?')+'card=1',true):null;
    g.save();g.beginPath();g.arc(X,Y,r,0,7);g.fillStyle='#26262b';g.shadowColor='#000';g.shadowBlur=60;g.fill();g.shadowBlur=0;g.clip();if(img)cover(img,X-r,Y-r,2*r,2*r);else text(name.slice(0,1).toUpperCase(),X,Y+66,190,{color:'#ff642c'});g.restore();
    if(frame&&window.RSFrames?.has(frame)){const f=document.createElement('canvas');f.width=f.height=580;RSFrames.draw(f,frame,1.3);g.drawImage(f,X-290,Y-290);}else{g.lineWidth=10;g.strokeStyle='#ff642c';g.beginPath();g.arc(X,Y,r+3,0,7);g.stroke();}
    text(name,X,1190,112);
    // level and ELO, centred together
    const big=elo.toLocaleString('en-US');g.font=`700 150px ${font}`;const w=g.measureText(big).width,left=X-(140+36+w)/2,cx=left+70,cy=1325,a0=Math.PI*.75,arc=(to,k)=>{g.beginPath();g.arc(cx,cy,62,a0,a0+Math.PI*1.5*to);g.strokeStyle=k;g.lineWidth=12;g.lineCap='round';g.stroke();};
    g.beginPath();g.arc(cx,cy,74,0,7);g.fillStyle='#121214';g.fill();arc(1,'#3a3a40');arc(level/10,color);text(String(level),cx,cy+25,level===10?62:72,{color});text(big,left+176,1380,150,{align:'left',max:1000});
    const cells=[['ELO',x.change?`+${x.change}`:'—','#5fd668']];if(me?.kills!=null)cells.push([`${say('KILLS')} / ${say('DEATHS')}`,`${me.kills}/${me.deaths}`,'#fff'],['K/D',kdText(me.kills,me.deaths),'#fff']);
    const gap=24,wide=Math.min(460,(W-120-gap*(cells.length-1))/cells.length),from=X-(wide*cells.length+gap*(cells.length-1))/2;
    cells.forEach(([k,v,col],i)=>{const x0=from+i*(wide+gap);g.fillStyle='#1c1c20';g.beginPath();if(g.roundRect)g.roundRect(x0,1460,wide,180,8);else g.rect(x0,1460,wide,180);g.fill();text(k,x0+wide/2,1515,32,{color:'#a9a9b2',max:wide-20});text(v,x0+wide/2,1605,80,{color:col,max:wide-20});});
    g.fillStyle='#ff5a1f';g.fillRect(0,1730,W,190);text(say('PLAY ME ON RS-FACEIT'),X,1810,54);text(location.host||'RS-FACEIT',X,1870,38);
    return new Promise((ok,no)=>c.toBlob(b=>b?ok(b):no(new Error('The picture could not be made.')),'image/png'));
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-win-image]');if(!b||b.disabled)return;b.disabled=true;const id=b.dataset.winImage;
    try{const g=await plusRpc('match_page',{p_id:id});if(g?.players.some(p=>p.id===currentUser?.id&&Number(p.team)===g.winner)){if(g.kind==='5v5')await refreshMe().catch(console.error);await openCard(g);}}
    finally{b.disabled=false;}
  });
  function closeCard(){cardRun++;const d=$('#cardDialog');if(d?.open)d.close();if(cardUrl)URL.revokeObjectURL(cardUrl);cardUrl='';cardFile=null;}
  async function openCard(win=null){
    if(win instanceof Event)win=null;
    if(!myProfile)return;closeCard();const run=++cardRun,d=$('#cardDialog'),img=$('#cardPicture');img.hidden=true;['#cardShare','#cardSave'].forEach(x=>{$(x).hidden=true;});setSocialMessage('#cardMessage','Making your card…');$('#cardTitle').textContent=win?'WIN PICTURE':'YOUR CARD';cardWin=Boolean(win);d.showModal();
    try{
      await document.fonts?.ready;const blob=await(win?drawWin(win):drawCard());if(run!==cardRun)return;const file=`${(myProfile.username||'player').replace(/[^a-z0-9_-]/gi,'')||'player'}-rs-faceit${win?'-win':''}.png`;
      cardUrl=URL.createObjectURL(blob);cardFile=window.File?new File([blob],file,{type:'image/png'}):null;img.src=cardUrl;img.hidden=false;const save=$('#cardSave');save.href=cardUrl;save.download=file;save.hidden=false;
      let can=false;try{can=Boolean(cardFile&&navigator.canShare?.({files:[cardFile]}));}catch(_error){/* sharing files is not possible here */}$('#cardShare').hidden=!can;setSocialMessage('#cardMessage','On a phone you can also hold the picture to save it.');
    }catch(error){if(run===cardRun){console.error('Card:',error);setSocialMessage('#cardMessage','The picture could not be made.',true);}}
  }
  $('#openCard')?.addEventListener('click',openCard);$('#cardClose')?.addEventListener('click',closeCard);$('#cardDialog')?.addEventListener('close',()=>{if(cardUrl)closeCard();});
  $('#cardDialog')?.addEventListener('click',e=>{if(e.target===e.currentTarget)closeCard();});
  $('#cardShare')?.addEventListener('click',()=>{if(cardFile)navigator.share({files:[cardFile],text:`${cardWin?'I won on RS-FACEIT':'1v1 me on RS-FACEIT'}: ${inviteLink()}`}).catch(()=>{});});
  $('#cardLink')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(inviteLink());setSocialMessage('#cardMessage','Invite link copied.');}catch(_error){setSocialMessage('#cardMessage',inviteLink());}});
  function trendHtml(points){
    if(points.length<2)return note('Your ELO graph appears after two rated matches.');
    const min=Math.min(...points),max=Math.max(...points),span=Math.max(1,max-min);
    const xy=points.map((v,i)=>`${(i/(points.length-1)*300).toFixed(1)},${(80-(v-min)/span*70).toFixed(1)}`).join(' ');
    return `<div class="trend"><svg viewBox="0 0 300 90" preserveAspectRatio="none" role="img" aria-label="ELO TREND"><polyline points="${xy}"/></svg><div><span>${min}</span><span>${max}</span></div></div>`;
  }

  // ---------- My dashboard and profile ----------
  let myProfile=null,myStatsAt=0,friendProfiles=[];
  function resetMyData(){
    resetDuel();
    activeBan=null;clearInterval(banTimer);if($('#banNotice'))$('#banNotice').hidden=true;['#staffMatches','#staffReports','#staffBans'].forEach(id=>setHtml(id,''));setSocialMessage('#staffMessage','');resetClaim();
    clips=null;clipsInstalled=visitsInstalled=voiceInstalled=true;clipRun++;voice={id:'',url:'',at:0};renderClips();['#clipList','#clipWinners','#clipNote','#statsBody','#botState'].forEach(x=>setHtml(x,''));if($('#statsPanel'))$('#statsPanel').hidden=true;growth=null;growthInstalled=true;growthAt=eloPick=null;renderGrowth();resetPlus();gifts=giftAdmin=giftEdit=giftPicture=giftSure=null;giftsInstalled=true;giftId=giftPick='';giftRun++;['#giftGrid','#giftOrders','#giftQueue','#giftStock'].forEach(x=>setHtml(x,''));if($('#giftAdmin'))$('#giftAdmin').hidden=true;effects=null;effectsInstalled=true;effectSure=null;shopTab='frames';effectRun++;$('#myEffect')?.setAttribute('f','');setHtml('#effectGrid','');shop=null;shopInstalled=true;shopPick=shopSure=null;shopBusy=false;shopRun++;worn={};frameTags.forEach(setFrame);['#shopGrid','#shopStage','#coinHistory','#chipAvatar','#profileAvatar','#menuMe'].forEach(x=>setHtml(x,''));if($('#coinChip'))$('#coinChip').hidden=$('#shopCard').hidden=true;
    cups=null;cupPeople={};cupRun++;clearTimeout(cupTimer);communityInstalled=true;Object.keys(commended).forEach(k=>delete commended[k]);['#cupList','#awardList','#profileCard','#inviteCount','#duelCommend'].forEach(x=>setHtml(x,''));
    ladder=null;ladderInstalled=true;ladderPeople={};rankTab='weekly';['#ladderPodium','#ladderRows','#ladderMe','#ladderLast','#profileMedals'].forEach(x=>setHtml(x,''));
    closeCard();closeVs();myPlace=null;placeAt=0;$$('.skill-slot').forEach(x=>setHtml(x,''));clearTimeout(levelTimer);if($('#levelWindow'))$('#levelWindow').hidden=true;live=null;liveInstalled=true;homeChosen=false;homeMode='5v5';vsRoom=null;setHtml('#homeTop','');profileMode=myTrend='';myProfile=null;myStats=null;myStatsAt=0;['#homeHero','#homeMatches'].forEach(x=>setHtml(x,''));friendProfiles=[];stopOnline();pendingInvites=[];popupInvite=null;closedPopups.clear();if($('#invitePopup'))$('#invitePopup').hidden=true;sentInvites=[];inviteResults=null;roomId=null;stopRoom();
    ['#partyInviteMessage','#partyInvitesMessage'].forEach(id=>setSocialMessage(id,''));$$('[data-invite-count]').forEach(b=>{b.hidden=true;});
    ['#overviewStats','#overviewMatches','#overviewNotifications','#friendsLeaderboard','#historyStats','#matchHistoryList','#profileStats','#profileMatches','#profileMaps','#eloTrend','#playerPage','#matchChatMessages','#partyInvitesList','#sentInvitesList','#partyInviteResults','#onlinePlayers'].forEach(id=>setHtml(id,''));
  }
  // Top of the phone menu: picture, both ELOs, coins. The level is the higher one, like the Discord role.
  function renderMenuMe(){
    if(!myProfile)return;const five=Number(myProfile.elo||0),one=duel?.me?Number(duel.me.elo):null;
    setHtml('#menuMe',`<span class="avatar">${avatarInner(myProfile)}</span><span><strong class="user-text">${escapeHtml(playerLabel(myProfile))}</strong><span class="menu-elo"><span class="user-text">5V5 <b>${five.toLocaleString('en-US')}</b></span>${one===null?'':`<span class="user-text">1V1 <b>${one.toLocaleString('en-US')}</b></span>`}${shop?`<span class="menu-coins">${COIN}<b>${coins(shop.coins)}</b></span>`:''}</span></span>${levelBadge(Math.max(five,one??0))}`);
  }
  $('#menuMe')?.addEventListener('click',()=>goView('profile'));
  function renderMe(){
    if(!myProfile)return;
    const p=myProfile;
    setHtml('#overviewCard',`<div class="avatar avatar-l">${avatarInner(p)}</div><div class="player-card-copy"><h2 class="user-text">${escapeHtml(playerLabel(p))}</h2><p class="profile-handle user-text">@${escapeHtml(p.username||'')}</p><div class="badge-row">${roleBadgeMarkup(currentRole)}<span class="tag">${escapeHtml(rankText(p))}</span></div></div>${eloBlock(p)}`);
    setHtml('#profileElo',levelPanel(p.elo)+`<p class="rank-line"><span>RANK</span> <b>${escapeHtml(rankText(p))}</b></p>${duelLine(duel?.me)}`);
    setHtml('#profileCountry',flag(p.country)?`<span class="tag user-text">${flag(p.country)} ${escapeHtml(countryName(p.country))}</span>`:'');setHtml('#chipAvatar',avatarInner(p));setHtml('#profileAvatar',avatarInner(p,true));
    $('#chipName').textContent=playerLabel(p);
    setHtml('#chipElo',`${levelBadge(p.elo)}${Number(p.elo||0).toLocaleString('en-US')} ELO`);
    $('#profileHandle').textContent=p.username?'@'+p.username:'';
    renderFriendsLeaderboard();renderHome();
  }
  // ---------- Phone home page: 5v5 and 1v1 cards, last 5 results, match cards ----------
  let homeMode='5v5',homeChosen=false,live=null,liveInstalled=true,myStats=null,myTrend='',profileMode='';
  function streakOf(results){let n=0;for(const r of results){if(r!==results[0])break;n++;}return results.length?{won:results[0],n}:null;}
  function gameCard({won,map,title,when,change,score,attrs}){
    const m=mapInfo(map);
    return `<button type="button" class="game-card ${won===true?'is-win':won===false?'is-loss':''}" ${attrs}>${m?mapImage(m):''}<b class="game-letter">${won===true?'W':won===false?'L':'—'}</b><span class="game-main"><strong>${title}</strong><small>${m?escapeHtml(m.name):'—'} · ${escapeHtml(when)}</small></span><span class="game-end"><strong class="${change>0?'is-up':change<0?'is-down':''}">${change==null?'—':signedNumber(change)}</strong><small>${score||'ELO'}</small></span></button>`;
  }
  const duelCard=h=>gameCard({won:h.won,map:h.map_name,title:`<span class="user-text">${duelName(h.opponent)}</span>`,when:new Date(h.completed_at).toLocaleDateString(document.documentElement.lang||'en',{day:'numeric',month:'short'}),change:h.elo_change?(h.won?h.elo_change:-h.elo_change):0,attrs:plusInstalled()?`data-open-game="${escapeHtml(h.id)}"`:`data-open-player="${escapeHtml(h.opponent)}"`});
  // Wide match card of the home page
  function matchTile({won,map,title,when,foot,attrs}){
    const m=mapInfo(map),t=when?new Date(when):null,lang=document.documentElement.lang||'en',date=t?`${t.toLocaleDateString(lang,{weekday:'short',day:'2-digit',month:'short',year:'numeric'})}, ${t.toLocaleTimeString(lang,{hour:'2-digit',minute:'2-digit',hour12:false})}`:'';
    return `<button type="button" class="game-card match-tile ${won===true?'is-win':won===false?'is-loss':''}" ${attrs}>${m?mapImage(m):''}<small class="tile-date">${escapeHtml(date)}</small><strong class="tile-title">${title}</strong><small class="tile-map">${m?escapeHtml(m.name):'—'}</small><span class="tile-foot"><b class="game-letter">${won===true?'W':won===false?'L':'—'}</b>${foot}</span></button>`;
  }
  const eloFoot=n=>n==null?'':`<strong class="${n>0?'is-up':n<0?'is-down':''}">${n?signedNumber(n):'0'}</strong> <small>ELO</small>`;
  const duelTile=h=>matchTile({won:h.won,map:h.map_name,title:`<span class="user-text">${duelName(h.opponent)}</span>`,when:h.completed_at,foot:eloFoot(h.elo_change?(h.won?h.elo_change:-h.elo_change):0),attrs:plusInstalled()?`data-open-game="${escapeHtml(h.id)}"`:`data-open-player="${escapeHtml(h.opponent)}"`});
  function fiveTile(x){
    const m=x.match,mine=Number(x.team_number)===1,a=mine?m.team1_score:m.team2_score,b=mine?m.team2_score:m.team1_score,won=x.result==='win'?true:x.result==='loss'?false:null;
    return matchTile({won,map:m.map_name,title:isFinished(m)?'RANKED 5V5':m.status==='live'?'LIVE':'PENDING',when:m.completed_at||m.created_at,foot:a!=null&&b!=null?`<strong class="${won?'is-up':''}">${a}</strong> <i>:</i> <strong class="${won===false?'is-down':''}">${b}</strong>`:eloFoot(x.elo_before!=null&&x.elo_after!=null?x.elo_after-x.elo_before:null),attrs:`data-open-match="${escapeHtml(m.id)}"`});
  }
  function renderHome(){
    renderProfileStats();if(!myProfile||!$('#homeHero'))return;if(!homeChosen&&myStats)homeMode=!myStats.total&&duelGames(duel?.me)?'1v1':'5v5';
    const one=homeMode==='1v1',r=duel?.me,elo=one?Number(r?.elo??1000):Number(myProfile.elo||0),l=levelInfo(elo);
    const duels=duel?.history||[],games=(myStats?.list||[]).filter(x=>x.result==='win'||x.result==='loss');
    const results=one?duels.map(h=>h.won):games.map(x=>x.result==='win'),last=results.slice(0,5),streak=streakOf(results);
    const total=one?(r?r.wins+r.losses:null):myStats?.total,rate=one?(r&&r.wins+r.losses?Math.round(r.wins/(r.wins+r.losses)*100):null):myStats?.winRate;
    const cell=(k,v,c='')=>`<div><span>${k}</span><strong class="${c}">${v??'—'}</strong></div>`;
    renderHomeTop(elo,l);
    setHtml('#homeHero',`<div class="home-hero">`
      +`<div class="form-row"><span>LAST 5</span><div>${Array.from({length:5},(_,i)=>`<i class="${last[i]===undefined?'':last[i]?'is-win':'is-loss'}">${last[i]===undefined?'':last[i]?'W':'L'}</i>`).join('')}</div></div>`
      +`<div class="home-stats">${cell('MATCHES',total)}${cell('WIN RATE',rate==null?null:rate+'%')}${cell('STREAK',streak?`${streak.n}${streak.won?'W':'L'}`:null,streak?(streak.won?'is-up':'is-down'):'')}</div>`
      +`<button class="btn btn-primary btn-large" type="button" data-home-go="${one?'duel':'play'}">${one?'PLAY 1V1':'PLAY 5V5'}</button></div>`);
    setHtml('#homeMatches',one?(duels.length?duels.slice(0,8).map(duelTile).join(''):note('No duels yet.')):(myStats?.list?.length?myStats.list.slice(0,8).map(fiveTile).join(''):note('No finished matches yet.')));
    $$('[data-home-mode]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.homeMode===homeMode)));
  }
  // The picture at the top, live numbers, the first ten games and the three ways to play
  function renderHomeTop(elo,l){
    const one=homeMode==='1v1';document.documentElement.style.setProperty('--lv',LEVEL_COLORS[l.level-1]);
    setHtml('#homeTop',skillCard(elo,{one,change:lastChange(one),end:SHARE}));renderSkill();loadPlace().catch(console.error);
    const n=myStats?totalGames():10,cal=$('#calibration');cal.hidden=n>=10;if(n<10){setHtml('#calibrationBar',Array.from({length:10},(_,i)=>`<i class="${i<n?'is-on':''}"></i>`).join(''));$('#calibrationCount').textContent=`${n}/10`;}
    renderLive();checkLevels();
  }
  function renderLive(){
    if(!$('#liveStrip'))return;const cells=[[onlineReady&&onlineIds.size>1?onlineIds.size:0,'online'],[live?live.search5+live.search1:0,'searching'],[live?live.live5+live.live1:0,'live'],[live?live.today:0,'today']].filter(([n])=>n>0);
    setHtml('#liveStrip',cells.map(([n,k])=>`<div class="live-${k}"><b>${Number(n).toLocaleString('en-US')}</b><span>${k}</span></div>`).join(''));if(!cells.length)setHtml('#liveStrip','<p>Be the first to play today</p>');$('#liveStrip').hidden=!cells.length&&!live;
    const line=(id,n,none)=>setHtml(id,n>0?`<i></i><b>${n}</b> <span>searching now</span>`:`<span>${none}</span>`);line('#modeFive',live?.search5||0,'Ten players, one winner');line('#modeOne',live?.search1||0,'You against one rival');
    const c=live?.cups||0;setHtml('#modeCup',c?`<i></i><b>${c}</b> <span>open now</span>`:'<span>Win the bracket</span>');
  }
  async function loadLive(){
    if(!currentUser||!liveInstalled)return;const id=currentUser.id,{data,error}=await supabaseClient.rpc('live_counts');if(sessionUserId!==id)return;
    if(error){if(votesMissing(error))liveInstalled=false;return;}live=data&&typeof data==='object'?Object.fromEntries(['search5','search1','live5','live1','today','cups'].map(k=>[k,Math.max(0,Number(data[k])||0)])):null;renderLive();
  }
  setInterval(()=>{if(!document.hidden&&document.body.dataset.current==='overview')loadLive().catch(console.error);},15000);
  $('#modeCards')?.addEventListener('click',e=>{const b=e.target.closest('[data-mode-go]');if(b)goView(b.dataset.modeGo);});
  const markScroll=()=>document.body.classList.toggle('is-scrolled',scrollY>24);addEventListener('scroll',markScroll,{passive:true});markScroll();
  $('[data-view="overview"]')?.addEventListener('click',e=>{
    const mode=e.target.closest('[data-home-mode]'),go=e.target.closest('[data-home-go]');
    if(mode){homeMode=mode.dataset.homeMode;homeChosen=true;renderHome();}
    else if(go)goView(go.dataset.homeGo);
    else if(e.target.closest('#homeAll'))goView(homeMode==='1v1'?'duel':'matches');
  });
  document.addEventListener('click',e=>{const b=e.target.closest('[data-language]');if(b){const x=$('#languageSelect');x.value=b.dataset.language;x.dispatchEvent(new Event('change',{bubbles:true}));renderHome();}});
  // Add to Home Screen
  let installEvent=null;
  const isApp=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
  function renderInstall(){
    const card=$('#installCard');if(!card)return;const ios=/iPhone|iPad|iPod/.test(navigator.userAgent);
    card.hidden=isApp()||store('rs-install')==='no'||!(ios||installEvent);
    $('#installText').textContent=installEvent?'Open RS-FACEIT from your Home Screen, full screen.':'In Safari tap Share, then Add to Home Screen.';$('#installButton').hidden=!installEvent;
  }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e;renderInstall();});
  window.addEventListener('appinstalled',()=>{installEvent=null;store('rs-install','no');renderInstall();});
  $('#installButton')?.addEventListener('click',async()=>{const e=installEvent;if(!e)return;installEvent=null;try{await e.prompt();}catch(_error){/* the browser may refuse */}renderInstall();});
  $('#installClose')?.addEventListener('click',()=>{store('rs-install','no');renderInstall();});
  renderInstall();
  // ---------- Notifications while the site is closed (push.sql + Edge Function "push" + sw.js) ----------
  let pushOn=false,pushBusy=false,pushSaved=null;
  const pushSupported=()=>'serviceWorker' in navigator&&'PushManager' in window&&'Notification' in window;
  const pushIos=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)&&!isApp();
  async function pushCall(action){
    if(!supabaseClient?.functions?.invoke)throw new Error('Notifications are not installed yet.');
    const {data,error}=await supabaseClient.functions.invoke('push',{body:{action}});
    if(error){let text='';try{text=(await error.context?.json())?.error||'';}catch(_error){/* no details */}throw new Error(text||(error.context?.status===404||error.name==='FunctionsFetchError'?'Notifications are not installed yet.':error.message));}
    if(data?.error)throw new Error(data.error);return data;
  }
  // The database decides who is notified. This only tells the server to send what is waiting.
  function sendPushes(){pushCall('send').catch(()=>{});}
  const pushKeyBytes=k=>Uint8Array.from(atob(k.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  async function savePush(sub){
    const j=sub.toJSON(),{error}=await supabaseClient.rpc('save_push',{p_endpoint:j.endpoint,p_p256dh:j.keys.p256dh,p_auth:j.keys.auth,p_lang:document.documentElement.lang||'en'});
    if(error)throw new Error(votesMissing(error)?'Notifications are not installed yet.':error.message);
    pushSaved=currentUser?.id||null;
  }
  function renderPush(text='',bad=false){
    const box=$('#pushPanel');if(!box)return;
    const blocked=pushSupported()&&Notification.permission==='denied';
    const state=text||(pushIos()?'First add RS-FACEIT to your Home Screen: tap Share, then Add to Home Screen. Then open it from there.':!pushSupported()?'This browser does not support notifications. Lockdown Mode can also turn them off.':blocked?'Notifications are blocked. Allow them for RS-FACEIT in your phone or browser settings.':pushOn?'Notifications are on for this device.':'Get a notification for duel challenges, found matches and party invitations, even when the site is closed.');
    setSocialMessage('#pushMessage',state,bad);
    const can=pushSupported()&&!pushIos()&&!blocked,toggle=$('#pushToggle'),label=pushBusy?'PLEASE WAIT…':pushOn?'TURN OFF':'TURN ON';
    toggle.hidden=!can;toggle.disabled=pushBusy;if(toggle.dataset.source!==label){toggle.dataset.source=label;toggle.textContent=label;}
    toggle.classList.toggle('btn-primary',!pushOn);toggle.classList.toggle('btn-ghost',pushOn);
    $('#pushTest').hidden=!can||!pushOn;$('#pushTest').disabled=pushBusy;
    $('#pushCard').hidden=!can||pushOn||!currentUser||store('rs-push')==='no'||(/iPhone|Android/.test(navigator.userAgent)===false);
    $('#pushCardText').textContent=bad&&text?text:'Know at once when someone challenges you.';
  }
  async function turnPush(on){
    if(pushBusy)return;pushBusy=true;renderPush();let text='',bad=false;
    try{
      if(on){
        // The permission question must come directly from the tap.
        if(await Notification.requestPermission()!=='granted')throw new Error('Notifications were not allowed.');
        const reg=await navigator.serviceWorker.register('sw.js');await navigator.serviceWorker.ready;
        const {key}=await pushCall('key'),bytes=pushKeyBytes(key);
        let sub=await reg.pushManager.getSubscription();
        const old=sub?.options?.applicationServerKey;if(sub&&old&&String(new Uint8Array(old))!==String(bytes)){await sub.unsubscribe();sub=null;}
        sub=sub||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
        await savePush(sub);pushOn=true;
      }else await dropPush(true);
    }catch(error){console.error('Notifications:',error);text=error.message;bad=true;}
    pushBusy=false;renderPush(text,bad);
  }
  async function dropPush(unsubscribe){
    pushOn=false;pushSaved=null;if(!pushSupported())return;
    const reg=await navigator.serviceWorker.getRegistration(),sub=await reg?.pushManager.getSubscription();if(!sub)return;
    const {error}=await supabaseClient.rpc('remove_push',{p_endpoint:sub.endpoint});if(error)console.error('Notifications:',error);
    if(unsubscribe)await sub.unsubscribe();
  }
  // After login: this device belongs to the player who is signed in now.
  async function restorePush(){
    if(!pushSupported()||!currentUser||Notification.permission!=='granted'){renderPush();return;}
    const id=currentUser.id;
    try{const reg=await navigator.serviceWorker.getRegistration(),sub=await reg?.pushManager.getSubscription();if(sub&&sessionUserId===id){if(pushSaved!==id)await savePush(sub);pushOn=true;reg.update().catch(()=>{});}}
    catch(error){console.error('Notifications:',error);}
    renderPush();
  }
  $('#pushToggle')?.addEventListener('click',()=>turnPush(!pushOn));
  $('#pushCardOn')?.addEventListener('click',()=>turnPush(true));
  $('#pushCardClose')?.addEventListener('click',()=>{store('rs-push','no');renderPush();});
  $('#pushTest')?.addEventListener('click',async()=>{
    pushBusy=true;renderPush();let text='',bad=false;
    try{const {error}=await supabaseClient.rpc('test_push');if(error)throw new Error(error.message);const r=await pushCall('send');bad=!r.sent;text=r.sent?'Test sent. It arrives in a few seconds.':`The notification could not be sent. ${JSON.stringify(r.failed||[])}`;}
    catch(error){text=error.message;bad=true;}
    pushBusy=false;renderPush(text,bad);
  });
  if('serviceWorker' in navigator)navigator.serviceWorker.addEventListener?.('message',e=>{
    const k=e.data?.notification;if(!k||!currentUser)return;
    if(k==='party_invite')loadPartyInvites().catch(console.error);else if(k==='match_found'){queueActive=true;pollNow();}else loadDuel();
  });
  // Phone tabs inside a match or duel: MATCH, CHAT, RESULT
  const panes={lobbyRoom:{key:null,seen:0},duelRoom:{key:null,seen:0}};
  function setPane(id,name){
    const box=$('#'+id);if(!box)return;box.dataset.pane=name;
    $$('[data-pane-tab]',box).forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.paneTab===name)));
    if(name==='chat'){const log=$('.social-chat',box);if(log)log.scrollTop=1e6;}
  }
  // key: which game; ready: the result can be sent or is known; count: chat messages from others
  function syncPane(id,key,ready,count){
    const p=panes[id],box=$('#'+id);if(!box)return;
    if(p.key!==key){Object.assign(p,{key,ready:false,seen:count});setPane(id,'room');}
    if(ready&&!p.ready){p.ready=true;setPane(id,'result');}
    if(box.dataset.pane==='chat')p.seen=count;
    const dot=$('.tab-dot',box);if(dot)dot.hidden=count<=p.seen;
  }
  document.addEventListener('click',e=>{const b=e.target.closest('[data-pane-tab]');if(!b)return;setPane(b.closest('[data-tabs]').dataset.tabs,b.dataset.paneTab);if(b.dataset.paneTab==='chat'){const d=$('.tab-dot',b);if(d)d.hidden=true;}});
  // ---------- Weekly ladder (weekly-ladder.sql). Points are counted in the database from finished games. ----------
  let ladder=null,ladderInstalled=true,ladderPeople={},rankTab='weekly';
  const PLACE=['','1ST','2ND','3RD'];
  const medalHtml=m=>m?[['gold','1ST'],['silver','2ND'],['bronze','3RD']].filter(([k])=>Number(m[k])>0).map(([k,t])=>`<span class="medal medal-${k}" title="Weekly ladder">${t}${m[k]>1?` ×${Number(m[k])}`:''}</span>`).join(''):'';
  async function loadMedals(id){
    if(!ladderInstalled)return null;const {data,error}=await supabaseClient.rpc('ladder_medals',{p_user_id:id});return error?null:data;
  }
  async function loadLadder(){
    if(!currentUser||!ladderInstalled)return renderLadder();
    const id=currentUser.id,{data,error}=await supabaseClient.rpc('weekly_ladder');if(sessionUserId!==id)return;
    if(error&&!votesMissing(error)){console.error('Weekly ladder:',error);return;}
    if(error||!data){ladderInstalled=false;return renderLadder();}
    const people=await getProfiles([...data.rows,...data.last].map(x=>x.user_id));if(sessionUserId!==id)return;
    ladderPeople=Object.fromEntries(people.map(p=>[p.id,p]));ladder={...data,ends:Date.now()+Number(data.ends_in)*1000};renderLadder();
    loadMedals(id).then(m=>{if(sessionUserId===id)setHtml('#profileMedals',medalHtml(m));}).catch(console.error);
  }
  function ladderLeft(){const m=Math.max(0,Math.floor((ladder.ends-Date.now())/60000)),d=Math.floor(m/1440),h=Math.floor(m/60)%24;return d?`${d}d ${h}h`:h?`${h}h ${m%60}m`:`${m%60}m`;}
  function renderLadder(){
    const show=ladderInstalled&&Boolean(ladder),tab=!ladderInstalled||rankTab==='season'&&!seasonNow?'all':rankTab;
    $$('[data-rank-tab]').forEach(b=>{b.hidden=!ladderInstalled;b.setAttribute('aria-pressed',String(b.dataset.rankTab===tab));});
    $('#ladderPanel').hidden=tab!=='weekly';$('#allTimePanel').hidden=tab!=='all';
    const st=$('[data-rank-tab="season"]'),no=seasonNow?.no||seasonNow?.last;st.hidden=!no;setHtml(st,`<span>SEASON</span> ${no||''}`);$('#seasonBody').hidden=tab!=='season'||!no;
    $$('.ladder-card').forEach(c=>{c.hidden=!show;});if(!show)return;
    const person=id=>ladderPeople[id]||{id},mine=ladder.me;
    $$('.ladder-card').forEach(c=>setHtml(c,`<svg><use href="#i-cup"/></svg><span class="ladder-copy"><strong>WEEKLY LADDER</strong><small>${mine?`<b>#${mine.place}</b> · ${mine.points} <span>PTS</span>`:'<span>Win a game to enter.</span>'}</small></span><span class="ladder-end"><small>ENDS IN</small><b data-ladder-left>${ladderLeft()}</b></span>`));
    const podium=[2,1,3].map(n=>{const r=ladder.rows.find(x=>x.place===n);return `<div class="podium-spot place-${n}">${r?`<span class="podium-picture">${avatarInner(person(r.user_id),true)}</span>${nameLink(person(r.user_id))}<b>${r.points} <span>PTS</span></b>`:'<span class="podium-picture"></span><span class="podium-free">FREE</span><b>—</b>'}<i>${n}</i></div>`;}).join('');
    setHtml('#ladderPodium',podium);
    setHtml('#ladderRows',ladder.rows.length>3?ladder.rows.slice(3).map(r=>`<div class="mini-row ${r.user_id===currentUser.id?'is-me':''}"><b>${r.place}</b><span class="avatar avatar-s">${avatarInner(person(r.user_id))}</span>${nameLink(person(r.user_id))}<span class="duel-map">${r.wins}W ${r.games-r.wins}L</span><strong>${r.points}</strong></div>`).join(''):'');
    setHtml('#ladderMe',mine?`<span>YOUR PLACE</span><b>#${mine.place}</b><span>${mine.points} PTS</span>`:'<span>Win a game to enter.</span>');
    setHtml('#ladderLast',ladder.last.length?`<h3>LAST WEEK</h3><div>${ladder.last.map(r=>`<span class="last-winner"><span class="medal medal-${['','gold','silver','bronze'][r.place]}">${PLACE[r.place]}</span>${nameLink(person(r.user_id))}</span>`).join('')}</div>`:'');
    tickLadder();
  }
  function tickLadder(){if(!ladder||!currentUser)return;$$('[data-ladder-left]').forEach(x=>{const t=ladderLeft();if(x.textContent!==t)x.textContent=t;});}
  setInterval(()=>{if(!ladder||!currentUser)return;if(ladder.ends<=Date.now()){ladder.ends=Date.now()+60000;loadLadder().catch(console.error);}else tickLadder();},15000);
  $$('[data-rank-tab]').forEach(b=>b.addEventListener('click',()=>{rankTab=b.dataset.rankTab;renderLadder();}));
  $$('.ladder-card').forEach(c=>c.addEventListener('click',()=>{rankTab='weekly';goView('ranking');}));
  // ---------- Community (community.sql): K/D, achievements, commends, friend links, cups ----------
  let communityInstalled=true;const commended={};
  async function loadCard(id){
    if(!communityInstalled||!currentUser)return null;
    const {data,error}=await supabaseClient.rpc('player_card',{p_user_id:id});
    if(error){if(votesMissing(error))communityInstalled=false;else console.error('Player card:',error);return null;}
    if(!data)communityInstalled=false;return data||null;
  }
  const AWARDS=[['FIRST BLOOD','Win your first game.','wins',1],['ON FIRE','Win 3 games in a row.','streak',3],['UNSTOPPABLE','Win 5 games in a row.','streak',5],['DUELIST','Win 10 duels.','duel_wins',10],['TEAM PLAYER','Win 10 matches in 5v5.','team_wins',10],['GIANT SLAYER','Win a duel against a much stronger player.','upsets',1],
    ['WINNER','Win 50 games.','wins',50],['VETERAN','Play 100 games.','games',100],['CUP CHAMPION','Win a 1v1 cup.','cups',1],['LADDER KING','Finish a week in first place.','ladder_gold',1],['RESPECTED','Get 10 commends.','commends',10],['RECRUITER','Bring a friend who plays a game.','invited',1],['TEAMED UP','Join with a friend link and play a game.','joined_by_link',1]];
  function renderAwards(card){
    const box=$('#awardList');if(!box)return;$('#awardEmpty').hidden=Boolean(card);box.hidden=!card;if(!card)return;
    const have=a=>Math.min(a[3],Number(card[a[2]])||0),done=AWARDS.filter(a=>have(a)>=a[3]).length;
    setHtml('#awardCount',`<b>${done}</b> / ${AWARDS.length}`);
    setHtml(box,[...AWARDS].sort((a,b)=>Number(have(b)>=b[3])-Number(have(a)>=a[3])||have(b)/b[3]-have(a)/a[3]).map(a=>`<article class="award ${have(a)>=a[3]?'is-done':''}"><span class="award-icon"><svg><use href="#i-medal"/></svg></span><div><strong>${a[0]}</strong><p>${a[1]}</p>${have(a)>=a[3]?'':`<div class="bar"><i style="width:${Math.round(have(a)/a[3]*100)}%"></i></div>`}</div><b>${have(a)>=a[3]?'✓':`${have(a)}/${a[3]}`}</b></article>`).join(''));
    setHtml('#inviteCount',`<span>FRIENDS WHO JOINED</span> <b>${Number(card.invited)||0}</b>`);setHtml('#profileCard',cardBadges(card));
  }
  const cardBadges=c=>c?`${c.cups>0?`<span class="medal medal-gold">CUP${c.cups>1?` ×${Number(c.cups)}`:''}</span>`:''}${c.commends>0?`<span class="commend-badge"><svg><use href="#i-thumb"/></svg>${Number(c.commends)}</span>`:''}`:'';
  // Kills and deaths next to WIN / LOSE
  function readKd(kind){const k=$(`#${kind}Kills`).value.trim(),d=$(`#${kind}Deaths`).value.trim();if(!k&&!d)return null;const n=x=>/^\d{1,3}$/.test(x)&&Number(x)<=150?Number(x):NaN;return [n(k),n(d)];}
  const badKd=kd=>Boolean(kd&&kd.some(Number.isNaN));
  async function saveKd(id,kd,kind){
    if(!kd||!communityInstalled)return;const {error}=await supabaseClient.rpc('save_game_stats',{p_id:id,p_kills:kd[0],p_deaths:kd[1]});
    if(error)console.error('Kills and deaths:',error);else{$(`#${kind}Kills`).value=$(`#${kind}Deaths`).value='';myStatsAt=0;}
  }
  async function loadCommends(id){if(!communityInstalled||commended[id])return;commended[id]=[];const {data,error}=await supabaseClient.rpc('my_commends',{p_id:id});if(!error&&Array.isArray(data))commended[id]=data;}
  const commendButton=(id,to)=>communityInstalled&&to!==currentUser?.id?`<button type="button" class="commend ${commended[id]?.includes(to)?'is-given':''}" data-commend="${escapeHtml(to)}" data-game="${escapeHtml(id)}" aria-label="Commend" title="Commend" ${commended[id]?.includes(to)?'disabled':''}><svg><use href="#i-thumb"/></svg></button>`:'';
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-commend]');if(!b||b.disabled)return;b.disabled=true;const id=b.dataset.game,to=b.dataset.commend,{error}=await supabaseClient.rpc('commend_player',{p_id:id,p_user_id:to});
    if(error){b.disabled=false;alert(error.message);return;}(commended[id]=commended[id]||[]).push(to);b.classList.add('is-given');
  });
  // Friend link: remembered through the Discord login, used once
  {const code=new URLSearchParams(location.search).get('invite');if(/^[0-9a-f]{12}$/.test(code||'')){store('rs-invite',code);try{history.replaceState(null,'',location.pathname+location.hash);}catch(_error){/* cosmetic only */}}}
  async function useInvite(){
    const code=store('rs-invite');if(!/^[0-9a-f]{12}$/.test(code||''))return;
    const {error}=await supabaseClient.rpc('claim_invite',{p_code:code});if(error&&!/profile/i.test(error.message)&&votesMissing(error))return;store('rs-invite','');
  }
  const inviteLink=()=>`${location.origin}${location.pathname}?invite=${currentUser.id.replace(/-/g,'').slice(0,12)}`;
  function renderInviteLink(){const x=$('#inviteLink');if(x&&currentUser)x.value=inviteLink();if($('#shareInvite'))$('#shareInvite').hidden=!navigator.share;}
  $('#copyInvite')?.addEventListener('click',async e=>{const b=e.currentTarget,x=$('#inviteLink');try{await navigator.clipboard.writeText(x.value);b.textContent='COPIED';}catch(_error){x.select();b.textContent=document.execCommand?.('copy')?'COPIED':'SELECTED';}setTimeout(()=>{b.textContent='COPY';},1800);});
  $('#shareInvite')?.addEventListener('click',()=>{navigator.share({title:'RS-FACEIT',url:inviteLink()}).catch(()=>{});});
  // Cups
  let cups=null,cupPeople={},cupTimer=null,cupBusy=false,cupRun=0;
  async function loadCups(){
    clearTimeout(cupTimer);if(!currentUser)return;const run=++cupRun,id=currentUser.id,{data,error}=await supabaseClient.rpc('cups_state');if(run!==cupRun||sessionUserId!==id)return;
    if(error&&!votesMissing(error))console.error('Cups:',error);
    else if(error||!data){communityInstalled=false;cups=null;}
    else{const need=[...new Set(data.flatMap(c=>c.players))].filter(x=>!cupPeople[x]);if(need.length)(await getProfiles(need)).forEach(p=>{cupPeople[p.id]=p;});if(run!==cupRun)return;cups=data;}
    renderCups();if(!$('[data-view="tournaments"]').hidden&&communityInstalled)cupTimer=setTimeout(loadCups,6000);
  }
  const roundName=(r,n)=>r===n?'FINAL':r===n-1?'SEMI-FINALS':r===n-2?'QUARTER-FINALS':'FIRST ROUND';
  function renderCups(){
    const box=$('#cupList');if(!box)return;const staff=canModerate();$('#cupForm').hidden=!staff||!communityInstalled;$('#cupEmpty').hidden=Boolean(cups?.length);if(!cups){setHtml(box,'');return;}
    const me=currentUser.id,name=u=>u?`<span class="user-text">${escapeHtml(playerLabel(cupPeople[u]||{id:u}))}</span>`:'';
    setHtml(box,cups.map(c=>{
      const joined=c.players.includes(me),line=(g,u)=>`<div class="cup-player ${g.winner&&g.winner===u?'is-winner':g.winner?'is-out':''} ${u===me?'is-me':''}"><span class="avatar avatar-xs">${u?avatarInner(cupPeople[u]):''}</span>${u?name(u):`<i>${g.round===1?'FREE PASS':'WAITING'}</i>`}${staff&&!g.winner&&g.p1&&g.p2?`<button type="button" data-cup-win="${escapeHtml(u)}" title="Winner" aria-label="Winner">✓</button>`:''}</div>`;
      const game=g=>{const mine=!g.winner&&[g.p1,g.p2].includes(me)&&g.p1&&g.p2;return `<div class="cup-game ${mine?'is-mine':''}" data-round="${g.round}" data-slot="${g.slot}">${line(g,g.p1)}${line(g,g.p2)}${mine?`<button type="button" class="btn btn-primary social-small" ${g.playing?'data-go-duel':'data-cup-play'}>${g.playing?'OPEN DUEL':'PLAY'}</button>`:g.playing?'<small class="cup-live">LIVE</small>':''}</div>`;};
      const rounds=Array.from({length:c.rounds||0},(_,i)=>`<div class="cup-round"><h4>${roundName(i+1,c.rounds)}</h4><div>${c.games.filter(g=>g.round===i+1).map(game).join('')}</div></div>`).join('');
      return `<section class="panel cup" data-cup="${escapeHtml(c.id)}"><div class="panel-head"><h2 class="user-text">${escapeHtml(c.name)}</h2><span class="tag ${c.status==='live'?'tag-live':''}">${{open:'OPEN',live:'LIVE',finished:'FINISHED'}[c.status]}</span></div>`
        +(c.status==='finished'?`<div class="cup-champion"><span class="podium-picture">${avatarInner(cupPeople[c.winner],true)}</span><div><span>CHAMPION</span><strong>${name(c.winner)}</strong></div></div>`:'')
        +(c.status==='open'?`<div class="cup-open"><div class="cup-faces">${Array.from({length:c.size},(_,i)=>`<span class="avatar" title="${escapeHtml(playerLabel(cupPeople[c.players[i]]))}">${c.players[i]?avatarInner(cupPeople[c.players[i]]):''}</span>`).join('')}</div><p><b>${c.players.length} / ${c.size}</b> <span>PLAYERS</span></p><button type="button" class="btn ${joined?'btn-ghost':'btn-primary'} btn-large" data-cup-join="${joined?'leave':'join'}">${joined?'LEAVE CUP':'JOIN CUP'}</button></div>`:`<div class="cup-bracket">${rounds}</div>`)
        +(staff&&c.status!=='finished'?`<div class="social-actions cup-staff">${c.status==='open'?'<button type="button" class="btn btn-ghost social-small" data-cup-manage="start">START NOW</button>':''}<button type="button" class="btn btn-ghost social-small" data-cup-manage="cancel">CANCEL CUP</button></div>`:'')+'</section>';
    }).join(''));
  }
  async function cupCall(name,args){
    if(cupBusy)return false;cupBusy=true;setSocialMessage('#cupMessage','');const {data,error}=await supabaseClient.rpc(name,args);cupBusy=false;
    if(error)setSocialMessage('#cupMessage',error.message,true);else{(data?.notify||[]).forEach(tellPlayer);sendPushes();}
    await loadCups();return !error;
  }
  $('#cupList')?.addEventListener('click',async e=>{
    const b=e.target.closest('button');if(!b||cupBusy)return;const id=b.closest('[data-cup]').dataset.cup,g=b.closest('[data-round]'),at=g&&{p_cup:id,p_round:Number(g.dataset.round),p_slot:Number(g.dataset.slot)};
    if(b.dataset.cupJoin)cupCall(b.dataset.cupJoin==='join'?'join_cup':'leave_cup',{p_cup:id});
    else if(b.dataset.cupManage){if(confirm(b.dataset.cupManage==='start'?'Start this cup with the players who joined?':'Cancel this cup?'))cupCall('manage_cup',{p_cup:id,p_action:b.dataset.cupManage});}
    else if(b.dataset.cupWin){if(confirm('Send this player to the next round?'))cupCall('decide_cup_game',{...at,p_winner:b.dataset.cupWin});}
    else if('goDuel' in b.dataset)goView('duel');
    else if('cupPlay' in b.dataset){if(await cupCall('play_cup_game',at)){duelLoading=false;await loadDuel();}}
  });
  $('#cupForm')?.addEventListener('submit',async e=>{e.preventDefault();const n=$('#cupName');if(await cupCall('create_cup',{p_name:n.value.trim(),p_size:Number($('#cupSize').value)}))n.value='';});
  $('#testRoles')?.addEventListener('click',async e=>{
    const b=e.currentTarget;b.disabled=true;let text='',bad=true;
    const link=$('#botInvite');link.hidden=true;setHtml('#botState','');
    try{const r=await pushCall('roles');bad=!/^(ready|updated|these players)/.test(r.roles||'');text=r.roles===undefined?'Update the push function in Supabase first.':r.roles==='off'?'Level roles are off. To use them, add the DISCORD_BOT_TOKEN secret in Supabase.':bad?`Discord: ${r.roles}`:'Level roles work.';
      if(r.roles==='off')bad=false;
      if(r.bot&&r.roles!=='off'&&!r.invite){const line=(name,x)=>{const miss=/^missing: (.+)$/.exec(x||''),ok=x==='ready';return `<div class="bot-line"><b class="${ok?'is-up':'is-down'}">${ok?'✓':'!'}</b><div><span>${name}</span>${ok?'':miss?`<small><span>Turn on for the bot\'s role in Discord:</span> <b class="user-text">${escapeHtml(miss[1])}</b></small>`:`<small class="user-text">${escapeHtml(x||'')}</small>`}</div></div>`;};setHtml('#botState',line('Commands /elo /top /queue',r.bot.commands)+line('Team voice channels',r.bot.voice));}
      if(/^https:\/\/discord\.com\/oauth2\/authorize\?client_id=\d+&/.test(r.invite||'')){link.href=r.invite;link.hidden=false;text='One step left: add the bot to your Discord server.';bad=false;}}catch(error){text=error.message;}
    b.disabled=false;setSocialMessage('#discordMessage',text,bad);
  });
  $('#testDiscord')?.addEventListener('click',async e=>{
    const b=e.currentTarget;b.disabled=true;let text='',bad=true;
    try{const {error}=await supabaseClient.rpc('test_discord');if(error)throw new Error(error.message);const r=await pushCall('send');bad=r.discord!=='posted';text=bad?r.discord===undefined?'Update the push function in Supabase first.':r.discord==='no webhook'?'Add the DISCORD_WEBHOOK secret in Supabase first.':`Discord: ${r.discord}`:'Posted. Look at your Discord channel.';}catch(error){text=error.message;}
    b.disabled=false;setSocialMessage('#discordMessage',text,bad);
  });
  // ---------- Shop (shop.sql + frames.js): coins and animated avatar frames ----------
  let shop=null,shopInstalled=true,shopAt=0,shopRun=0,shopPick=null,shopSure=null,shopBusy=false,worn={};
  const frameTags=new Set(),frameSeen=new Set(),frameCopies=new Map(),stillFrames=matchMedia('(prefers-reduced-motion: reduce)');
  const frameWatch='IntersectionObserver' in window?new IntersectionObserver(list=>{list.forEach(e=>{if(e.isIntersecting)frameSeen.add(e.target);else frameSeen.delete(e.target);});startFrames();},{rootMargin:'40px'}):null;
  function setFrame(tag){
    const box=tag.box,id=tag.getAttribute('f')||worn[tag.getAttribute('u')]||'',ok=Boolean(id&&box&&window.RSFrames?.has?.(id));
    box?.classList.toggle('has-frame',ok);tag.frame=ok?id:'';
    if(ok&&!tag.firstChild)tag.append(document.createElement('canvas'));
    if(!ok){tag.replaceChildren();frameWatch?.unobserve(tag);frameSeen.delete(tag);}
    else if(frameWatch)frameWatch.observe(tag);else{frameSeen.add(tag);}
    if(ok)startFrames();
  }
  if(!customElements.get('rs-frame'))customElements.define('rs-frame',class extends HTMLElement{
    connectedCallback(){this.box=this.parentElement?.matches('.avatar,.podium-picture')?this.parentElement:null;frameTags.add(this);setFrame(this);}
    disconnectedCallback(){frameTags.delete(this);frameSeen.delete(this);frameWatch?.unobserve(this);if(this.box&&!this.box.querySelector('rs-frame'))this.box.classList.remove('has-frame');}
  });
  // One loop for the page: only frames on the screen are drawn, and the same frame in the same size is drawn once.
  let frameLoop=0,frameLast=0;
  function drawFrames(now){
    const done=new Set(),dpr=Math.min(2,devicePixelRatio||1);
    frameSeen.forEach(tag=>{
      const c=tag.firstChild;if(!c)return;const px=Math.min(520,Math.round(tag.clientWidth*dpr));if(px<8)return;
      const key=`${tag.frame}:${px}`;let copy=frameCopies.get(key);
      if(!copy){if(frameCopies.size>40)frameCopies.clear();copy=document.createElement('canvas');copy.width=copy.height=px;frameCopies.set(key,copy);}
      if(!done.has(key)){done.add(key);window.RSFrames.draw(copy,tag.frame,now/1000);}
      if(c.width!==px)c.width=c.height=px;const g=c.getContext('2d');g.clearRect(0,0,px,px);g.drawImage(copy,0,0);
    });
  }
  function startFrames(){
    if(frameLoop||!frameSeen.size)return;
    if(stillFrames.matches){frameLoop=requestAnimationFrame(()=>{frameLoop=0;drawFrames(1300);});return;}
    const step=now=>{if(!frameSeen.size){frameLoop=0;return;}frameLoop=requestAnimationFrame(step);if(now-frameLast<(innerWidth<800?32:20))return;frameLast=now;drawFrames(now);};
    frameLoop=requestAnimationFrame(step);
  }
  async function loadWorn(){
    if(!currentUser||!shopInstalled)return;const id=currentUser.id,{data,error}=await supabaseClient.rpc('worn_frames');if(sessionUserId!==id)return;
    if(error){if(votesMissing(error))shopInstalled=false;else console.error('Frames:',error);return;}
    if(!data||typeof data!=='object'){shopInstalled=false;return;}
    const before=worn;worn=data;frameTags.forEach(tag=>{const u=tag.getAttribute('u');if(u&&before[u]!==worn[u])setFrame(tag);});
  }
  const FRAME_NAMES={crosshair:'Crosshair',frost:'Frost',inferno:'Inferno',thunder:'Thunder',comet:'Comet',void:'Void',phoenix:'Phoenix',dragon:'Dragon',champion:'Champion',founder:'Beta Founder',clip:'Clip of the Week'};
  const COIN='<svg class="coin" aria-hidden="true"><use href="#i-coin"/></svg>',coins=n=>Number(n).toLocaleString('en-US');
  const COIN_REASONS={'5v5_win':'5v5 win','5v5_loss':'5v5 game','1v1_win':'1v1 win','1v1_loss':'1v1 game',first_win:'First win of the day',award:'Achievement',ladder:'Weekly ladder',cup:'Cup win',buy:'Frame',effect:'Profile effect',gift:'Knife or gloves',gift_back:'Refund',mission:'Mission',season:'Season reward',happy:'Happy Hour',revenge:'Revenge',steps:'First steps',clip:'Clip of the Week'};
  async function loadShop(){
    if(!currentUser||!shopInstalled){renderShop();return 0;}
    const run=++shopRun,id=currentUser.id;shopAt=Date.now();const {data,error}=await supabaseClient.rpc('shop_state');if(run!==shopRun||sessionUserId!==id)return 0;
    if(error&&!votesMissing(error)){console.error('Shop:',error);return 0;}
    if(error||!data||!Array.isArray(data.frames)){shopInstalled=false;shop=null;renderShop();return 0;}
    const gain=shop?data.coins-shop.coins:0;shop=data;if(!shopPick||!shop.frames.some(f=>f.id===shopPick))shopPick=shop.equipped||'dragon';renderShop();return gain;
  }
  function renderShop(){
    const box=$('#shopGrid');if(!box)return;$('.dash-nav[data-dash-view="shop"]').hidden=!shopInstalled;$('#shopCard').hidden=!shop;$('#coinChip').hidden=!shop;$('#shopEmpty').hidden=Boolean(shop);$('#shopBody').hidden=!shop;
    $('#betaPanel').hidden=currentRole!=='server_leader'||!shop?.beta_open;if(!shop||!myProfile)return;
    $$('[data-coins]').forEach(x=>{x.textContent=coins(shop.coins);});
    const gx=shopTab==='gifts'&&giftsOpen(),ex=shopTab==='effects'&&Boolean(effects),fx=gx||ex,tab=gx?'gifts':ex?'effects':'frames';$('#shopTabs').hidden=!effects&&!giftsOpen();$('[data-shop-tab=effects]').hidden=!effects;$('[data-shop-tab=gifts]').hidden=!giftsOpen();$('#shopTabs').classList.toggle('has-three',Boolean(effects)&&giftsOpen());$$('[data-shop-tab]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.shopTab===tab)));$('#framePanel').hidden=fx;$('#effectPanel').hidden=!ex;$('#giftPanel').hidden=!gx;if(!gx)$('#giftOrdersPanel').hidden=true;
    if(ex)renderEffects();if(gx)renderGifts();
    const f=shop.frames.find(x=>x.id===shopPick)||shop.frames[0],on=shop.equipped===f.id,short=f.price-shop.coins;
    const button=f.owned?`<button type="button" class="btn ${on?'btn-ghost':'btn-primary'} btn-large" data-frame-equip="${on?'':f.id}">${on?'TAKE OFF':'EQUIP'}</button>`
      :f.kind!=='shop'?'':short>0?`<div class="shop-need"><div class="bar"><i style="width:${Math.max(0,Math.round(shop.coins/f.price*100))}%"></i></div><p><span>COINS MISSING</span> <b>${coins(short)}</b></p></div>`
      :`<button type="button" class="btn btn-primary btn-large" data-frame-buy="${f.id}">${shopSure===f.id?'CONFIRM':'BUY'}</button>`;
    if(!fx)setHtml('#shopStage',`<span class="avatar shop-big">${avatarInner(myProfile,true,f.id)}</span><h2>${escapeHtml(frameName(f.id))}</h2>${f.price?`<p class="shop-price">${COIN}<b>${coins(f.price)}</b></p>`:`<p class="dash-note">${f.kind==='champion'?'Only for cup winners.':f.kind==='season'?'Season reward: 10 games and the right level.':f.kind==='clip'?'Only for winners of the Clip of the Week.':'Only for players of the beta.'}</p>`}${button}`);
    $$('#shopStage button').forEach(b=>{b.disabled=shopBusy;});
    if(!fx)setHtml(box,shop.frames.map(x=>`<button type="button" class="shop-item ${x.owned?'is-owned':''}" data-frame-pick="${x.id}"><span class="avatar">${avatarInner(myProfile,false,x.id)}</span><strong>${escapeHtml(frameName(x.id))}</strong><small>${shop.equipped===x.id?'<b>EQUIPPED</b>':x.owned?'<b>OWNED</b>':x.kind==='shop'?`${COIN}${coins(x.price)}`:x.kind==='champion'?'CUP WINNERS':x.kind==='season'?'SEASON':x.kind==='clip'?'CLIP WINNERS':'BETA PLAYERS'}</small></button>`).join(''));
    $$('#shopGrid [data-frame-pick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.framePick===f.id)));
    setHtml('#coinHistory',shop.history.length?shop.history.map(x=>`<div class="mini-row"><span>${COIN_REASONS[x.reason]||''}</span>${x.key?`<em>${escapeHtml(x.reason==='buy'?FRAME_NAMES[x.key]||x.key:x.key)}</em>`:''}<strong class="${x.amount>0?'is-up':'is-down'}">${x.amount>0?'+':'−'}${coins(Math.abs(x.amount))}</strong></div>`).join(''):note('No coins yet. Finish a game to earn some.'));
  }
  async function shopCall(name,args){
    if(shopBusy)return false;shopBusy=true;shopSure=null;setSocialMessage('#shopMessage','');renderShop();const {error}=await supabaseClient.rpc(name,args);shopBusy=false;
    if(error)setSocialMessage('#shopMessage',error.message,true);await Promise.all([loadShop(),loadWorn()]);renderShop();return !error;
  }
  $('[data-view="shop"]')?.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
    if(d.framePick){shopPick=d.framePick;shopSure=null;setSocialMessage('#shopMessage','');renderShop();showStage();}
    else if(d.frameBuy){if(shopSure!==d.frameBuy){shopSure=d.frameBuy;renderShop();}else shopCall('buy_frame',{p_frame:d.frameBuy}).then(ok=>{if(ok)setSocialMessage('#shopMessage','Your new frame is on.');});}
    else if('frameEquip' in d)shopCall('equip_frame',{p_frame:d.frameEquip||null});
  });
  $('#endBeta')?.addEventListener('click',async()=>{if(!confirm('End the beta? New players will not get the Beta Founder frame. This cannot be undone here.'))return;const {error}=await supabaseClient.rpc('end_beta');if(error)alert(error.message);await loadShop();});
  // Other players change frames too, and coins arrive after staff decisions.
  setInterval(()=>{if(currentUser&&!document.hidden&&shopInstalled){loadWorn().catch(console.error);if(Date.now()-shopAt>55000)loadShop().catch(console.error);}},60000);
  // ---------- Profile effects (effects.sql + effects.js): an animation over the whole profile card ----------
  let effects=null,effectsInstalled=true,effectPick='wolf',effectSure=null,shopTab='frames',effectRun=0;
  const EFFECT_NAMES={smoke:'Smoke Lock',shattered:'Shattered',storm:'Thunderstorm',breach:'System Breach',slash:'Neon Slash',wolf:'Steppe Wolf',abyss:'The Abyss',dragonfire:'Dragonfire',champion:'Champion',sakura:'Sakura',frozen:'Frozen',inferno:'Firestorm',ocean:'Deep Blue',magma:'Magma',fireworks:'Fireworks',aurora:'Northern Lights',gold:'Liquid Gold',hyperspace:'Hyperspace',airstrike:'Airstrike',galaxy:'Galaxy',blackhole:'Black Hole'};
  const effectTags=new Set(),effectSeen=new Set();let effectLoop=0,effectLast=0,effectScale=1,effectCost=0,effectGap=0,effectPrev=0;
  const effectWatch='IntersectionObserver' in window?new IntersectionObserver(list=>list.forEach(e=>{const x=e.target;if(e.isIntersecting){if(!effectSeen.has(x))x.start=performance.now();effectSeen.add(x);}else effectSeen.delete(x);startEffects();}),{threshold:.15}):null;
  // f: which effect. mode "still": one picture, "loop": plays again and again, otherwise it plays now and then.
  function setEffect(tag){
    const id=tag.getAttribute('f')||'',ok=Boolean(window.RSEffects?.has(id));tag.effect=ok?id:'';tag.parentElement?.classList.toggle('has-effect',ok&&tag.getAttribute('mode')!=='still');
    if(!ok){tag.replaceChildren();effectWatch?.unobserve(tag);effectSeen.delete(tag);return;}
    if(!tag.firstChild)tag.append(document.createElement('canvas'));tag.start=performance.now();tag.done=false;
    if(effectWatch){effectWatch.unobserve(tag);effectWatch.observe(tag);}else effectSeen.add(tag);startEffects();
  }
  if(!customElements.get('rs-effect'))customElements.define('rs-effect',class extends HTMLElement{
    static get observedAttributes(){return ['f'];}
    connectedCallback(){effectTags.add(this);setEffect(this);}
    attributeChangedCallback(){if(this.isConnected)setEffect(this);}
    disconnectedCallback(){effectTags.delete(this);effectSeen.delete(this);effectWatch?.unobserve(this);}
  });
  function paintEffect(tag,now){
    const c=tag.firstChild,W=tag.clientWidth,H=tag.clientHeight;if(!c||W<20||H<20)return;
    const still=tag.getAttribute('mode')==='still',loop=tag.getAttribute('mode')==='loop';if(still&&tag.done)return;
    if(!RSEffects.ready(tag.effect)){tag.start=now;return;} // the picture is still on its way
    const k=still?Math.min(2,devicePixelRatio||1):Math.min(1.5,devicePixelRatio||1,Math.sqrt(620000/(W*H)))*effectScale,w=Math.round(W*k),h=Math.round(H*k);if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
    const a=tag.parentElement.querySelector('.avatar')?.getBoundingClientRect(),b=tag.getBoundingClientRect(),fx=a?a.left+a.width/2-b.left:W/2,fy=a?a.top+a.height/2-b.top:H*.42;
    const t=still||stillFrames.matches?RSEffects.still[tag.effect]:Math.max(0,(now-tag.start)/1000);
    if(!still&&stillFrames.matches&&!loop){c.width=c.width;return;}
    RSEffects.draw(c.getContext('2d'),tag.effect,t,W,H,fx,fy,loop||still);if(still)tag.done=true;
  }
  function startEffects(){
    if(effectLoop||!effectSeen.size)return;
    const step=now=>{
      if(![...effectSeen].some(x=>!(x.getAttribute('mode')==='still'&&x.done))){effectLoop=0;return;}effectLoop=requestAnimationFrame(step);const gap=now-effectPrev;effectPrev=now;if(gap<400)effectGap=effectGap*.94+gap*.06;if(now-effectLast<(innerWidth<800?31:22))return;effectLast=now;
      const s=performance.now();effectSeen.forEach(x=>paintEffect(x,now));effectCost=effectCost*.9+(performance.now()-s)*.1;
      if((effectCost>17||effectGap>44)&&effectScale>.45){effectScale=Math.max(.45,effectScale-.15);effectCost=8;effectGap=16;RSEffects.quality(effectScale);} // slower phones get a softer picture instead of a slow one
    };effectLoop=requestAnimationFrame(step);
  }
  async function loadEffects(){
    if(!currentUser||!effectsInstalled)return;const run=++effectRun,id=currentUser.id,{data,error}=await supabaseClient.rpc('effect_state');if(run!==effectRun||sessionUserId!==id)return;
    if(error&&!votesMissing(error)){console.error('Effects:',error);return;}
    if(error||!Array.isArray(data?.effects)){effectsInstalled=false;effects=null;shopTab='frames';}else effects=data;
    const mine=$('#myEffect'),on=effects?.equipped||'';if(mine&&(mine.getAttribute('f')||'')!==on)mine.setAttribute('f',on);renderShop();renderHome();
  }
  // Effect of another player's profile
  async function showEffect(id,run){if(!effectsInstalled)return;const {data,error}=await supabaseClient.rpc('worn_effect',{p_user:id});if(run!==playerRun||error||typeof data!=='string')return;$('#playerPage .profile-hero rs-effect')?.setAttribute('f',data);}
  function renderEffects(){
    const e=effects.effects.find(x=>x.id===effectPick)||effects.effects[0],on=effects.equipped===e.id,short=e.price-shop.coins;
    const button=e.owned?`<button type="button" class="btn ${on?'btn-ghost':'btn-primary'} btn-large" data-effect-equip="${on?'':e.id}">${on?'TAKE OFF':'EQUIP'}</button>`
      :e.kind!=='shop'?'':short>0?`<div class="shop-need"><div class="bar"><i style="width:${Math.max(0,Math.round(shop.coins/e.price*100))}%"></i></div><p><span>COINS MISSING</span> <b>${coins(short)}</b></p></div>`
      :`<button type="button" class="btn btn-primary btn-large" data-effect-buy="${e.id}">${effectSure===e.id?'CONFIRM':'BUY'}</button>`;
    setHtml('#shopStage',`<div class="effect-card"><span class="avatar">${avatarInner(myProfile,true)}</span><strong class="user-text">${escapeHtml(playerLabel(myProfile))}</strong><span class="effect-elo">${levelBadge(myProfile.elo)} ${Number(myProfile.elo||0).toLocaleString('en-US')} ELO</span><rs-effect f="${e.id}" mode="loop"></rs-effect></div><h2>${EFFECT_NAMES[e.id]||escapeHtml(e.id)}</h2>${e.price?`<p class="shop-price">${COIN}<b>${coins(e.price)}</b></p>`:'<p class="dash-note">Only for cup winners.</p>'}${button}`);
    setHtml('#effectGrid',effects.effects.map(x=>`<button type="button" class="shop-item effect-item ${x.owned?'is-owned':''}" data-effect-pick="${x.id}"><span class="effect-thumb"><rs-effect f="${x.id}" mode="still"></rs-effect></span><strong>${EFFECT_NAMES[x.id]||escapeHtml(x.id)}</strong><small>${effects.equipped===x.id?'<b>EQUIPPED</b>':x.owned?'<b>OWNED</b>':x.kind==='shop'?`${COIN}${coins(x.price)}`:'CUP WINNERS'}</small></button>`).join(''));
    $$('#effectGrid [data-effect-pick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.effectPick===e.id)));
  }
  $('[data-view="shop"]')?.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
    if(d.shopTab){shopTab=d.shopTab;shopSure=effectSure=giftSure=null;setSocialMessage('#shopMessage','');renderShop();}
    else if(d.effectPick){effectPick=d.effectPick;effectSure=null;setSocialMessage('#shopMessage','');renderShop();showStage();}
    else if(d.effectBuy){if(effectSure!==d.effectBuy){effectSure=d.effectBuy;renderShop();}else effectCall('buy_effect',{p_effect:d.effectBuy}).then(ok=>{if(ok)setSocialMessage('#shopMessage','Your new effect is on. Open your profile to see it.');});}
    else if('effectEquip' in d)effectCall('equip_effect',{p_effect:d.effectEquip||null});
  });
  function showStage(){$('#shopStage').scrollIntoView({block:innerWidth<900?'center':'nearest',behavior:stillFrames.matches?'auto':'smooth'});}
  async function effectCall(name,args){effectSure=null;const ok=await shopCall(name,args);await loadEffects();return ok;}
  // ---------- Knives and gloves (gifts.sql): bought with coins, sent in the game by the server leader ----------
  let gifts=null,giftsInstalled=true,giftPick='',giftSure=null,giftId='',giftRun=0,giftAdmin=null,giftEdit=null,giftPicture=null;
  const giftImage=x=>x.picture?`<img src="${escapeHtml(x.picture)}" alt="">`:`<svg><use href="#i-${x.kind==='glove'?'glove':'knife'}"/></svg>`,GIFT_KIND={knife:'KNIFE',glove:'GLOVES'};
  const GIFT_STATUS={waiting:'WAITING',sent:'SENT',received:'RECEIVED',refunded:'REFUNDED'},giftsOpen=()=>Boolean(gifts&&(gifts.items.length||gifts.orders.length));
  const giftDay=t=>new Date(t).toLocaleDateString(document.documentElement.lang||'en',{day:'numeric',month:'short'});
  async function loadGifts(){
    if(!currentUser||!giftsInstalled)return;const run=++giftRun,id=currentUser.id,{data,error}=await supabaseClient.rpc('gift_state');if(run!==giftRun||sessionUserId!==id)return;
    if(error&&!votesMissing(error)){console.error('Gifts:',error);return;}
    if(error||!Array.isArray(data?.items)){giftsInstalled=false;gifts=null;}else{gifts=data;if(!giftId&&data.orders[0])giftId=data.orders[0].game_id;}
    if(shopTab==='gifts'&&!giftsOpen())shopTab='frames';renderShop();
  }
  function renderGifts(){
    const g=gifts.items.find(x=>x.id===giftPick)||gifts.items[0],short=g?g.price-shop.coins:0;
    const action=!g?'':g.stock<1?'<p class="dash-note">This item is sold out.</p>':short>0?`<div class="shop-need"><div class="bar"><i style="width:${Math.max(0,Math.floor(shop.coins/g.price*100))}%"></i></div><p><span>COINS MISSING</span> <b>${coins(short)}</b></p></div>`
      :gifts.block?`<p class="dash-note">${escapeHtml(gifts.block)}</p>`
      :`<label class="gift-id"><span>Your in-game ID</span><input id="giftGameId" maxlength="40" autocomplete="off" value="${escapeHtml(giftId)}"></label><button type="button" class="btn btn-primary btn-large" data-gift-buy="${g.id}">${giftSure===g.id?'CONFIRM':'BUY'}</button>`;
    setHtml('#shopStage',g?`<div class="gift-big">${giftImage(g)}</div><h2 class="user-text">${escapeHtml(g.name)}</h2><p class="shop-price">${COIN}<b>${coins(g.price)}</b></p>${g.stock>0?`<p class="gift-left"><span>In stock</span> <b>${g.stock}</b></p>`:''}${action}`:'<p class="dash-note">New items come soon.</p>');
    setHtml('#giftGrid',gifts.items.map(x=>`<button type="button" class="shop-item gift-item" data-gift-pick="${x.id}"><span class="gift-thumb">${giftImage(x)}</span><strong class="user-text">${escapeHtml(x.name)}</strong><small>${x.stock<1?'SOLD OUT':`${COIN}${coins(x.price)}`}</small></button>`).join(''));
    $$('#giftGrid [data-gift-pick]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.giftPick===g?.id)));
    $('#giftOrdersPanel').hidden=!gifts.orders.length;
    setHtml('#giftOrders',gifts.orders.map(o=>`<div class="gift-order"><div><strong class="user-text">${escapeHtml(o.name)}</strong><small><span>In-game ID</span> <b class="user-text">${escapeHtml(o.game_id)}</b> · ${escapeHtml(giftDay(o.at))}</small></div><span class="tag gift-${o.status}">${GIFT_STATUS[o.status]||''}</span>${o.status==='waiting'?`<button type="button" class="btn btn-ghost social-small" data-gift-cancel="${o.id}">CANCEL</button>`:o.status==='sent'?`<button type="button" class="btn btn-primary social-small" data-gift-received="${o.id}">I GOT IT</button>`:''}</div>`).join(''));
  }
  async function giftCall(name,args,done){giftSure=null;const ok=await shopCall(name,args);await loadGifts();if(ok)setSocialMessage('#shopMessage',done);return ok;}
  $('[data-view="shop"]')?.addEventListener('input',e=>{if(e.target.id==='giftGameId')giftId=e.target.value;});
  $('[data-view="shop"]')?.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
    if(d.giftPick){giftPick=d.giftPick;giftSure=null;setSocialMessage('#shopMessage','');renderShop();showStage();}
    else if(d.giftBuy){
      if(giftId.trim().length<2){setSocialMessage('#shopMessage','Write your in-game ID.',true);$('#giftGameId')?.focus();return;}
      if(giftSure!==d.giftBuy){giftSure=d.giftBuy;setSocialMessage('#shopMessage','Check your in-game ID. The gift goes to this player.');renderShop();}
      else giftCall('buy_gift',{p_item:d.giftBuy,p_game_id:giftId.trim()},'Order placed. The server leader will send it in the game.');
    }
    else if(d.giftCancel){if(confirm('Cancel this order and get your coins back?'))giftCall('my_gift',{p_order:d.giftCancel,p_action:'cancel'},'Your coins are back.');}
    else if(d.giftReceived)giftCall('my_gift',{p_order:d.giftReceived,p_action:'received'},'Saved.');
  });
  // Server leader: orders to send, and the list of items
  async function loadGiftAdmin(){
    const box=$('#giftAdmin');if(!box)return;if(currentRole!=='server_leader'||!giftsInstalled){box.hidden=true;return;}
    const id=currentUser.id,{data,error}=await supabaseClient.rpc('gift_admin');if(sessionUserId!==id)return;
    if(error){if(votesMissing(error))giftsInstalled=false;else setSocialMessage('#giftMessage',error.message,true);box.hidden=votesMissing(error);return;}
    giftAdmin=data;box.hidden=false;const people=Object.fromEntries((await getProfiles([...new Set(data.orders.map(o=>o.user_id))])).map(p=>[p.id,p]));if(sessionUserId!==id)return;
    setHtml('#giftQueue',data.orders.length?data.orders.map(o=>`<div class="gift-order ${o.status==='waiting'?'is-waiting':''}"><div><strong class="user-text">${escapeHtml(o.name)}</strong><span>${nameLink(people[o.user_id]||{id:o.user_id})}</span><small><span>In-game ID</span> <b class="user-text">${escapeHtml(o.game_id)}</b> · ${escapeHtml(giftDay(o.at))}</small>${o.status==='waiting'?`<small><span>Games</span> <b>${o.games}</b> · <span>1v1 games</span> <b>${o.duels}</b> · <span>Different rivals</span> <b class="${o.duels>=10&&o.rivals<=2?'is-down':''}">${o.rivals}</b></small>`:''}</div><span class="tag gift-${o.status}">${GIFT_STATUS[o.status]||''}</span>${o.status==='waiting'?`<div class="gift-buttons"><button type="button" class="btn btn-ghost social-small" data-gift-copy="${escapeHtml(o.game_id)}">COPY ID</button><button type="button" class="btn btn-primary social-small" data-gift-close="${o.id}" data-sent="1">SENT</button><button type="button" class="btn btn-ghost social-small" data-gift-close="${o.id}">REFUND</button></div>`:''}</div>`).join(''):note('No orders yet.'));
    setHtml('#giftStock',data.items.map(x=>`<div class="gift-order"><span class="gift-mini">${giftImage(x)}</span><div><strong class="user-text">${escapeHtml(x.name)}</strong><small>${COIN} <b>${coins(x.price)}</b> · <span>In stock</span> <b>${x.stock}</b>${x.hidden?' · <span>HIDDEN</span>':''}</small></div><div class="gift-buttons"><button type="button" class="btn btn-ghost social-small" data-gift-edit="${x.id}">EDIT</button><button type="button" class="btn btn-ghost social-small" data-gift-hide="${x.id}">${x.hidden?'SHOW':'HIDE'}</button></div></div>`).join(''));
  }
  // Pictures are made small here, so they can be kept next to the item.
  async function giftShrink(file){
    if(!/^image\/(png|jpeg|webp)$/.test(file.type))throw new Error('Choose a PNG, JPEG or WebP image.');
    const url=URL.createObjectURL(file),img=new Image();try{await new Promise((ok,no)=>{img.onload=ok;img.onerror=()=>no(new Error('This picture cannot be used.'));img.src=url;});}finally{URL.revokeObjectURL(url);}
    for(const size of[480,360,260]){
      const k=Math.min(1,size/Math.max(img.naturalWidth,img.naturalHeight)),c=document.createElement('canvas');c.width=Math.max(1,Math.round(img.naturalWidth*k));c.height=Math.max(1,Math.round(img.naturalHeight*k));const g=c.getContext('2d');g.fillStyle='#1c1c20';g.fillRect(0,0,c.width,c.height);g.imageSmoothingQuality='high';g.drawImage(img,0,0,c.width,c.height);
      for(const q of[.85,.7,.5]){let d=c.toDataURL('image/webp',q);if(!d.startsWith('data:image/webp'))d=c.toDataURL('image/jpeg',q);if(d.length<=90000)return d;}
    }
    throw new Error('This picture cannot be used.');
  }
  function giftForm(x){giftEdit=x||null;giftPicture=null;$('#giftForm').reset();$('#giftPreview').innerHTML=x?giftImage(x):'';if(x){$('#giftName').value=x.name;$('#giftKind').value=x.kind;$('#giftPrice').value=x.price;$('#giftCount').value=x.stock;}$('#giftSave').textContent=x?'SAVE':'ADD ITEM';$('#giftStop').hidden=!x;}
  async function giftAdminCall(button,name,args,done){button.disabled=true;const {error}=await supabaseClient.rpc(name,args);button.disabled=false;setSocialMessage('#giftMessage',error?error.message:done,Boolean(error));await Promise.all([loadGiftAdmin(),loadGifts()]);return !error;}
  $('#giftPhoto')?.addEventListener('change',async e=>{
    const f=e.target.files?.[0];giftPicture=null;if(!f)return;
    try{giftPicture=await giftShrink(f);const i=document.createElement('img');i.src=giftPicture;i.alt='';$('#giftPreview').replaceChildren(i);setSocialMessage('#giftMessage','');}catch(err){e.target.value='';setSocialMessage('#giftMessage',err.message,true);}
  });
  $('#giftForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const ok=await giftAdminCall($('#giftSave'),'save_gift',{p_id:giftEdit?.id||null,p_name:$('#giftName').value.trim(),p_kind:$('#giftKind').value,p_price:Math.round(Number($('#giftPrice').value))||0,p_stock:Math.round(Number($('#giftCount').value))||0,p_picture:giftPicture,p_hidden:giftEdit?.hidden||false},'Saved.');if(ok)giftForm(null);
  });
  $('#giftStop')?.addEventListener('click',()=>giftForm(null));
  $('#giftAdmin')?.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset,item=giftAdmin?.items.find(x=>x.id===(d.giftEdit||d.giftHide));
    if(d.giftCopy)navigator.clipboard?.writeText(d.giftCopy).then(()=>setSocialMessage('#giftMessage','ID copied.'),()=>setSocialMessage('#giftMessage','Copy it by hand.',true));
    else if(d.giftClose){if(confirm(d.sent?'Did you send this gift in the game?':'Refund this order? The player gets the coins back.'))giftAdminCall(b,'close_gift',{p_order:d.giftClose,p_sent:Boolean(d.sent)},'Saved.');}
    else if(d.giftEdit&&item){giftForm(item);$('#giftForm').scrollIntoView({block:'center'});}
    else if(d.giftHide&&item)giftAdminCall(b,'save_gift',{p_id:item.id,p_name:item.name,p_kind:item.kind,p_price:item.price,p_stock:item.stock,p_picture:null,p_hidden:!item.hidden},'Saved.');
  });
  // ---------- Season file (season.sql): match pages, scouting, missions, clubs, seasons, countries ----------
  let seasonInstalled=true,clubTags={},openGameId=null,gameRun=0;
  const plusInstalled=()=>Boolean(currentUser)&&seasonInstalled;
  const clubTag=id=>clubTags[id]?`<i class="club-tag">${escapeHtml(clubTags[id])}</i>`:'';
  // One place for calls: a missing function switches the features off instead of showing errors.
  async function plusRpc(name,args){
    if(!plusInstalled())return null;const id=currentUser.id,{data,error}=await supabaseClient.rpc(name,args);if(sessionUserId!==id)return null;
    if(error){if(votesMissing(error)){seasonInstalled=false;showPlus();return null;}console.error(name,error);return null;}
    return data??null;
  }
  function showPlus(){const on=plusInstalled();$$('.dash-nav[data-dash-view="missions"],.dash-nav[data-dash-view="clubs"]').forEach(b=>{b.hidden=!on;});$('#countryPanel').hidden=$('#countryPick').hidden=!on;if(!on)$('#missionCard').hidden=$('#seasonPanel').hidden=true;}
  async function loadTags(){const d=await plusRpc('club_tags');if(!d||typeof d!=='object')return;const same=JSON.stringify(d)===JSON.stringify(clubTags);clubTags=d;if(!same)renderMe();}
  const flag=c=>/^[A-Z]{2}$/.test(c||'')&&COUNTRIES.includes(c)?`<span class="flag" title="${c}">${String.fromCodePoint(...[...c].map(x=>127397+x.charCodeAt(0)))}</span>`:'';
  const COUNTRIES='AD AE AF AG AL AM AO AR AT AU AZ BA BB BD BE BF BG BH BI BJ BN BO BR BS BT BW BY BZ CA CD CF CG CH CI CL CM CN CO CR CU CV CY CZ DE DJ DK DM DO DZ EC EE EG ER ES ET FI FJ FM FR GA GB GD GE GH GM GN GQ GR GT GW GY HK HN HR HT HU ID IE IL IN IQ IR IS IT JM JO JP KE KG KH KI KM KN KP KR KW KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MG MH MK ML MM MN MO MR MT MU MV MW MX MY MZ NA NE NG NI NL NO NP NR NZ OM PA PE PG PH PK PL PR PS PT PW PY QA RO RS RU RW SA SB SC SD SE SG SI SK SL SM SN SO SR SS ST SV SY SZ TD TG TH TJ TL TM TN TO TR TT TV TW TZ UA UG US UY UZ VA VC VE VN VU WS XK YE ZA ZM ZW'.split(' ');
  const countryName=c=>{try{return new Intl.DisplayNames([document.documentElement.lang||'en'],{type:'region'}).of(c)||c;}catch(_error){return c;}};
  const kdText=(k,d)=>k||d?(k/Math.max(1,d)).toFixed(2):'—';
  const formHtml=list=>`<span class="mini-form">${Array.from({length:5},(_,i)=>`<i class="${list[i]===undefined?'':list[i]?'is-win':'is-loss'}">${list[i]===undefined?'':list[i]?'W':'L'}</i>`).join('')}</span>`;

  // Finished match: its own page and link
  {const g=new URLSearchParams(location.search).get('game');if(/^[0-9a-f-]{36}$/.test(g||'')){store('rs-game',g);try{history.replaceState(null,'',location.pathname+location.hash);}catch(_error){/* cosmetic only */}}}
  async function openLinkedGame(){const id=store('rs-game');if(!id)return;store('rs-game','');if(/^[0-9a-f-]{36}$/.test(id))await openGame(id);}
  async function openGame(id,fallback=false){
    if(!plusInstalled()){if(fallback)openRoom(id);return;}
    const run=++gameRun;openGameId=id;setHtml('#gamePage',note('Loading match…'));showView('game');
    const g=await plusRpc('match_page',{p_id:id});if(run!==gameRun)return;
    if(!g){if(fallback)openRoom(id);else setHtml('#gamePage',note('This match is not finished, or it does not exist.'));return;}
    const mineIn=g.players.some(p=>p.id===currentUser.id);
    const [people]=await Promise.all([getProfiles(g.players.map(p=>p.id)),mineIn&&Date.now()-Date.parse(g.at)<864e5?loadCommends(g.id):null]);if(run!==gameRun)return;
    renderGame(g,Object.fromEntries(people.map(p=>[p.id,p])),mineIn);
  }
  function perfHtml(g,people,mvp){
    const p=g.players.find(x=>x.id===currentUser.id&&x.kills!=null)||g.players.find(x=>x.id===mvp&&x.kills!=null);if(!p)return '';
    const who=people[p.id]||{id:p.id},kd=Number(p.kills)/Math.max(1,Number(p.deaths)),won=Number(p.team)===g.winner,diff=p.kills-p.deaths,change=g.change?(won?g.change:-g.change):0,word=kd>=1.5?'High impact':kd>=1?'Good game':'Hard game';
    const cell=(v,k,c='')=>`<div><strong class="${c}">${v}</strong><span>${k}</span></div>`;
    return `<section class="perf"><div class="perf-card"><span class="avatar">${avatarInner(who,true)}</span>${nameLink(who)}<span class="elo-pill">${levelBadge(who.elo)}<b>${Number(who.elo||0).toLocaleString('en-US')}</b></span></div><div class="perf-rate ${kd>=1.5?'is-high':kd>=1?'is-good':'is-low'}"><b>${kd.toFixed(2)}</b><strong>${word}</strong></div><p>K/D RATIO</p><div class="perf-grid">${cell(change?signedNumber(change):'0','ELO',change>0?'is-up':change<0?'is-down':'')}${cell(`${p.kills}/${p.deaths}`,'KILLS / DEATHS')}${cell(diff>0?'+'+diff:diff,'DIFFERENCE',diff>0?'is-up':diff<0?'is-down':'')}${cell(won?'VICTORY':'DEFEAT','RESULT',won?'is-up':'is-down')}</div></section>`;
  }
  function renderGame(g,people,mineIn){
    const one=g.kind==='1v1',map=mapInfo(g.map),who=id=>people[id]||{id},teams=[1,2].map(t=>g.players.filter(p=>Number(p.team)===t));
    const rated=p=>p.kills==null?-99:p.kills-p.deaths,best=g.players.filter(p=>Number(p.team)===g.winner&&p.kills!=null).sort((a,b)=>rated(b)-rated(a)||b.kills-a.kills)[0],mvp=one?null:best?.id;
    const title=t=>one?`<span class="user-text">${escapeHtml(playerLabel(who(teams[t-1][0]?.id)))}</span>`:g.clubs?.[t-1]?`<i class="club-tag">${escapeHtml(g.clubs[t-1].tag)}</i><span class="user-text">${escapeHtml(g.clubs[t-1].name)}</span>`:`TEAM ${t}`;
    const side=t=>`<div class="game-side ${g.winner===t?'is-winner':'is-out'}">${one?`<span class="avatar vs-avatar">${avatarInner(who(teams[t-1][0]?.id),true)}</span>`:''}<h2>${title(t)}</h2><b class="${g.winner===t?'is-up':'is-down'}">${g.winner===t?'VICTORY':'DEFEAT'}</b>${g.side1?sideBadge({side1:g.side1},t):''}</div>`;
    const change=t=>g.change?signedNumber(g.winner===t?g.change:-g.change):'0';
    const row=p=>`<div class="score-row ${p.id===currentUser.id?'is-me':''}"><span class="avatar avatar-s">${avatarInner(who(p.id))}</span><span class="score-name">${nameLink(who(p.id))}${mvp===p.id?'<b class="mvp">MVP</b>':''}${!one&&g.captains?.includes(p.id)?'<small>CAPTAIN</small>':''}</span><span class="score-num">${p.kills==null?'—':p.kills}</span><span class="score-num">${p.deaths==null?'—':p.deaths}</span><span class="score-num">${p.kills==null?'—':kdText(p.kills,p.deaths)}</span><span class="score-num ${g.winner===Number(p.team)?'is-up':'is-down'}">${change(Number(p.team))}</span>${mineIn&&Date.now()-Date.parse(g.at)<864e5?`<span class="score-end">${commendButton(g.id,p.id)}</span>`:p.commends?`<span class="score-end is-count"><svg><use href="#i-thumb"/></svg>${Number(p.commends)}</span>`:'<span class="score-end"></span>'}</div>`;
    const min=Math.max(1,Math.round((Date.parse(g.at)-Date.parse(g.started))/60000)),step=(b,i)=>`<li><span class="match-thumb">${mapImage(mapInfo(b.map))}</span><div><strong>${escapeHtml(b.map)}</strong><small><b class="is-down">BAN</b> ${one?`<span class="user-text">${escapeHtml(playerLabel(who(g.captains[b.team-1])))}</span>`:`<span>TEAM ${Number(b.team)}</span>`}</small></div></li>`;
    setHtml('#gamePage',`<div class="room-head game-head">${map?mapImage(map):''}${side(1)}<div class="room-status"><span class="tag">${one?'1V1 DUEL':'COMPETITIVE 5V5'}</span><h2>${map?escapeHtml(map.name).toUpperCase():'—'}</h2><p>${escapeHtml(new Date(g.at).toLocaleString(document.documentElement.lang||'en',{dateStyle:'medium',timeStyle:'short'}))} · ${min} min</p></div>${side(2)}</div>
      ${perfHtml(g,people,mvp)}
      <div class="social-actions game-actions"><button type="button" class="btn btn-primary" id="copyGame">COPY LINK</button>${g.players.some(p=>p.id===currentUser.id&&Number(p.team)===g.winner)?`<button type="button" class="btn btn-primary" data-win-image="${escapeHtml(g.id)}">WIN PICTURE</button>`:''}${!one&&mineIn?`<button type="button" class="btn btn-ghost" data-open-room="${escapeHtml(g.id)}">MATCH ROOM</button>`:''}</div>
      ${[1,2].sort((a,b)=>(b===g.winner)-(a===g.winner)).map(t=>`<div class="panel score-panel"><div class="score-row score-head"><h3>${title(t)}</h3><span class="score-num">K</span><span class="score-num">D</span><span class="score-num">K/D</span><span class="score-num">ELO</span><span class="score-end"></span></div>${teams[t-1].map(row).join('')}</div>`).join('')}
      <p class="dash-note">Players enter their own kills and deaths.</p>
      ${g.bans.length?`<div class="panel"><div class="panel-head"><h3>MAP VETO</h3></div><ol class="veto-steps">${g.bans.map(step).join('')}${map?`<li class="is-picked"><span class="match-thumb">${mapImage(map)}</span><div><strong>${escapeHtml(map.name)}</strong><small><b class="is-up">PLAYED</b></small></div></li>`:''}</ol></div>`:''}`);
  }
  $('#gamePage')?.addEventListener('click',async e=>{
    const b=e.target.closest('#copyGame');if(!b)return;const url=`${location.origin}${location.pathname}?game=${openGameId}`;
    try{await navigator.clipboard.writeText(url);b.textContent='COPIED';}catch(_error){const x=document.createElement('input');x.value=url;x.readOnly=true;b.after(x);x.select();b.textContent=document.execCommand?.('copy')?'COPIED':'SELECTED';}
    setTimeout(()=>{if(b.isConnected)b.textContent='COPY LINK';},2500);
  });
  document.addEventListener('click',e=>{const g=e.target.closest('[data-open-game]'),r=e.target.closest('[data-open-room]');if(g&&!e.target.closest('[data-open-player]'))openGame(g.dataset.openGame);else if(r)openRoom(r.dataset.openRoom);});

  // Before a game: win chance, last 5 results, K/D and best map
  const scouts={};
  async function loadScout(key,ids,kind,done){
    const old=scouts[key];if(!plusInstalled()||old&&Date.now()-old.at<180000||!ids.length)return;
    scouts[key]={at:Date.now(),data:old?.data||null};const d=await plusRpc('scout',{p_ids:ids,p_kind:kind});if(d&&scouts[key]){scouts[key].data=d;done();}
  }
  function scoutHtml(d,teams,people,elos,names){
    if(!d||!elos[0]||!elos[1])return '';
    const left=Math.min(99,Math.max(1,Math.round(100/(1+10**((elos[1]-elos[0])/400)))));
    const line=id=>{const x=d[id]||{form:[],games:0,wins:0};return `<div class="scout-row"><div class="scout-who">${nameLink(people[id]||{id})}${formHtml(x.form)}</div><dl><div><dt>WIN RATE</dt><dd>${x.games?Math.round(x.wins/x.games*100)+'%':'—'}</dd></div><div><dt>K/D</dt><dd>${kdText(x.kills,x.deaths)}</dd></div><div><dt>BEST MAP</dt><dd>${x.best?.rate>0?`${escapeHtml(x.best.map)} <small>${Number(x.best.rate)}%</small>`:'—'}</dd></div></dl></div>`;};
    return `<div class="panel-head"><h3>WIN CHANCE</h3></div><div class="chance"><b>${left}%</b><div class="chance-bar"><i style="width:${left}%"></i></div><b>${100-left}%</b></div><div class="scout-teams">${teams.map((t,i)=>`<div>${names?`<h4>${names[i]}</h4>`:''}${t.map(line).join('')}</div>`).join('')}</div>`;
  }

  // Missions
  // ---------- Happy Hour, first steps, revenge, queue alert, ELO editing (growth.sql) ----------
  let growth=null,growthInstalled=true,growthAt=null,growthPeople={},eloPick=null,growthFilled=false;
  async function loadGrowth(){
    if(!currentUser||!growthInstalled||!supabaseClient)return;const id=currentUser.id,{data,error}=await supabaseClient.rpc('growth_state');if(sessionUserId!==id)return;
    if(error){if(votesMissing(error))growthInstalled=false;else console.error('Happy Hour:',error);growth=null;renderGrowth();return;}
    if(!data||typeof data!=='object'||!Array.isArray(data.revenge)){growth=null;renderGrowth();return;}
    growth=data;growthAt=Date.now();renderGrowth();
    const need=data.revenge.map(x=>x.user).filter(x=>!growthPeople[x]);if(need.length){(await getProfiles(need)).forEach(p=>{growthPeople[p.id]=p;});if(sessionUserId===id)renderRevenge();}
    if(data.settings)loadEloLog().catch(console.error);
  }
  setInterval(()=>{if(currentUser&&!document.hidden&&['overview','duel'].includes(document.body.dataset.current))loadGrowth().catch(console.error);},60000);
  setInterval(()=>{if(growth)renderHappy();},10000);
  function renderHappy(){
    const box=$('#happyHour'),x=growth?.happy;if(!box)return;box.hidden=!x;if(!x)return;
    const gone=(Date.now()-growthAt)/1000,left=(x.active?x.end_in:x.start_in)-gone;if(left<=0){box.hidden=true;if(left>-20)setTimeout(()=>loadGrowth().catch(console.error),1500);return;}
    box.classList.toggle('is-on',x.active);const at=t=>new Date(growthAt+t*1000).toLocaleTimeString(document.documentElement.lang||'en',{hour:'2-digit',minute:'2-digit',hour12:false});
    setHtml(box,`<svg class="coin"><use href="#i-coin"/></svg><div><strong>HAPPY HOUR</strong><p><span>${x.active?'Every game gives double coins now':'Every game gives double coins'}</span> <b>${at(x.start_in)}–${at(x.end_in)}</b></p></div><div class="happy-left"><small>${x.active?'ENDS IN':'STARTS IN'}</small><b>${leftText(left+59)}</b></div>`);
  }
  function renderSteps(){
    const box=$('#firstSteps'),x=growth?.steps;if(!box)return;box.hidden=!x;if(!x)return;
    const rows=[['country','Choose your country','settings'],['friend','Add a friend','friends'],['game','Finish your first 1v1 duel','duel']],done=rows.filter(r=>x[r[0]]).length;
    setHtml(box,`<div class="panel-head"><h3>FIRST STEPS</h3><span class="tag">${done}/3</span></div>${rows.map(([k,t,v],i)=>`<div class="step ${x[k]?'is-done':''}"><i>${x[k]?'<svg><use href="#i-check"/></svg>':i+1}</i><span>${t}</span>${x[k]?'':`<button type="button" class="btn btn-ghost social-small" data-step-go="${v}">GO</button>`}</div>`).join('')}<button type="button" class="btn btn-primary btn-large" id="claimSteps" ${done<3?'disabled':''}>${COIN}<span>GET</span> <b>${coins(x.coins)}</b> <span>COINS</span></button><p class="dash-note" id="stepsMessage" aria-live="polite"></p>`);
  }
  document.addEventListener('click',async e=>{
    const go=e.target.closest('[data-step-go]');if(go){goView(go.dataset.stepGo);return;}
    const b=e.target.closest('#claimSteps');if(!b||b.disabled)return;b.disabled=true;const {error}=await supabaseClient.rpc('claim_first_steps');
    if(error){b.disabled=false;setSocialMessage('#stepsMessage',error.message,true);return;}
    play('win');await loadGrowth();loadShop().catch(console.error);
  });
  function renderRevenge(){
    const box=$('#revengePanel'),list=growth?.revenge||[];if(!box)return;box.hidden=!list.length;if(!list.length)return;
    const off=duelBusy||duelActive()||!duelsInstalled;
    setHtml('#revengeList',list.map(x=>{const p=growthPeople[x.user]||{id:x.user};return `<div class="mini-row"><span class="avatar avatar-s">${avatarInner(p)}</span>${nameLink(p)}<span class="duel-map">${escapeHtml(x.map||'')}</span><button class="btn btn-primary social-small" type="button" data-challenge="${escapeHtml(x.user)}" ${off?'disabled':''}>REVENGE</button></div>`;}).join(''));
  }
  function renderGrowth(){
    renderHappy();renderSteps();renderRevenge();
    const a=$('#queueAlertRow');if(a){a.hidden=!growth;if(growth)$('#queueAlert').checked=growth.alerts;}
    const g=growth?.settings,box=$('#growthAdmin');if(!box)return;box.hidden=!g;if(!g){growthFilled=false;return;}
    if(!growthFilled){growthFilled=true;$('#happyOn').checked=g.on;$('#happyFrom').value=g.from;$('#happyTo').value=g.to;$('#alertAt').value=g.alert;$('#happyZone').textContent=g.zone;}
  }
  $('#queueAlert')?.addEventListener('change',async e=>{const x=e.target,on=x.checked;x.disabled=true;const {error}=await supabaseClient.rpc('set_queue_alert',{p_on:on});x.disabled=false;if(error){x.checked=!on;alert(error.message);}else if(growth)growth.alerts=on;});
  $('#growthForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const b=$('#growthSave');b.disabled=true;
    const {error}=await supabaseClient.rpc('save_growth',{p_on:$('#happyOn').checked,p_from:Number($('#happyFrom').value),p_to:Number($('#happyTo').value),p_alert:Number($('#alertAt').value)});
    b.disabled=false;setSocialMessage('#growthMessage',error?error.message:'Saved.',Boolean(error));if(!error){growthFilled=false;await loadGrowth();}
  });
  // ---------- Clip of the Week, visits and statistics (clips-and-discord.sql) ----------
  let clips=null,clipsInstalled=true,clipPeople={},clipRun=0,clipBusy=false,visitsInstalled=true;
  const CLIP_SITES=[[/youtu/,'YouTube'],[/tiktok/,'TikTok'],[/medal/,'Medal'],[/streamable/,'Streamable'],[/twitch/,'Twitch'],[/instagram/,'Instagram']],clipSite=u=>{try{const x=new URL(u);return x.protocol==='https:'?CLIP_SITES.find(([r])=>r.test(x.hostname))?.[1]||'':'';}catch(_error){return '';}};
  async function loadClips(){
    if(!currentUser||!clipsInstalled||!supabaseClient)return;const run=++clipRun,id=currentUser.id,{data,error}=await supabaseClient.rpc('clips_state');if(run!==clipRun||sessionUserId!==id)return;
    if(error){if(votesMissing(error)){clipsInstalled=false;clips=null;}else console.error('Clips:',error);renderClips();return;}
    if(!data||!Array.isArray(data.list)){clips=null;renderClips();return;}
    const need=[...new Set([...data.list,...data.winners].map(c=>c.user))].filter(u=>!clipPeople[u]);if(need.length)(await getProfiles(need)).forEach(p=>{clipPeople[p.id]=p;});if(run!==clipRun)return;
    clips={...data,at:Date.now()};renderClips();
  }
  function renderClips(){
    const nav=$('.dash-nav[data-dash-view="clips"]'),card=$('#clipCard');if(!nav)return;nav.hidden=card.hidden=!clips;$('#clipBody').hidden=!clips;$('#clipEmpty').hidden=Boolean(clips);if(!clips)return;
    const n=clips.list.length;setHtml(card,`<svg><use href="#i-clip"/></svg><div><strong>CLIP OF THE WEEK</strong><small>${n?`<span>Clips this week:</span> ${n}`:'<span>Be the first to send a clip</span>'}</small></div><b>${!n?'SEND':clips.vote?'WATCH':'VOTE'}</b>`);
    $('#clipLeft').textContent=leftText(Math.max(0,clips.ends_in-(Date.now()-clips.at)/1000)+59);
    setHtml('#clipPrize',`<span class="avatar">${avatarInner(myProfile,false,'clip')}</span><span>${COIN}<b>500</b></span><span>Special frame</span>`);
    $('#clipForm').hidden=!clips.can||Boolean(clips.mine);const why=!clips.can?'Finish one game to send a clip and vote.':clips.mine==='removed'?'Staff removed your clip. You can send a new one next week.':clips.mine?'Your clip is in. Ask your friends to vote!':'';setHtml('#clipNote',why?note(why):'');
    const staff=Boolean(currentRole)&&canModerate();
    setHtml('#clipList',n?clips.list.map(c=>{const mine=c.user===currentUser.id,on=clips.vote===c.id,site=clipSite(c.url);return `<div class="clip-row ${mine?'is-mine':''}">${site?`<a class="clip-watch" href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg><span class="user-text">${site}</span></a>`:'<span></span>'}<div class="clip-info"><strong class="user-text">${escapeHtml(c.title)}</strong><small>${nameLink(clipPeople[c.user]||{id:c.user})}${mine||staff?`<button type="button" class="clip-delete" data-clip-remove="${escapeHtml(c.id)}">REMOVE</button>`:''}</small></div><button type="button" class="clip-vote" data-clip-vote="${escapeHtml(c.id)}" aria-pressed="${on}" ${mine||!clips.can||clipBusy?'disabled':''}><b>${Number(c.votes)}</b><span>${on?'VOTED':mine?'VOTES':'VOTE'}</span></button></div>`;}).join(''):note('No clips yet this week.'));
    $('#clipWinPanel').hidden=!clips.winners.length;setHtml('#clipWinners',clips.winners.map(c=>`<div class="clip-winner"><span class="avatar avatar-s">${avatarInner(clipPeople[c.user]||{id:c.user})}</span><div><strong class="user-text">${escapeHtml(c.title)}</strong><small>${nameLink(clipPeople[c.user]||{id:c.user})}</small></div>${clipSite(c.url)?`<a class="btn btn-ghost social-small" href="${escapeHtml(c.url)}" target="_blank" rel="noopener noreferrer">WATCH</a>`:''}</div>`).join(''));
  }
  async function clipCall(name,args,done=''){
    if(clipBusy)return false;clipBusy=true;const {error}=await supabaseClient.rpc(name,args);clipBusy=false;setSocialMessage('#clipMessage',error?error.message:done,Boolean(error));await loadClips();renderClips();return !error;
  }
  $('#clipForm')?.addEventListener('submit',async e=>{
    e.preventDefault();let url=$('#clipUrl').value.trim();if(url&&!/^https?:/i.test(url))url='https://'+url;if(await clipCall('add_clip',{p_url:url.replace(/^http:/i,'https:'),p_title:$('#clipTitle').value.trim()},'Your clip is in.'))e.target.reset();
  });
  $('[data-view="clips"]')?.addEventListener('click',e=>{
    const v=e.target.closest('[data-clip-vote]'),x=e.target.closest('[data-clip-remove]');
    if(v&&!v.disabled)clipCall('vote_clip',{p_clip:v.dataset.clipVote});else if(x&&confirm('Remove this clip?'))clipCall('remove_clip',{p_clip:x.dataset.clipRemove});
  });
  // Counts one visit per hour. "true" means that the server has Discord work waiting.
  async function noteVisit(){
    if(!currentUser||!visitsInstalled||document.hidden||!supabaseClient)return;const {data,error}=await supabaseClient.rpc('note_visit');
    if(error){if(votesMissing(error))visitsInstalled=false;return;}if(data===true)sendPushes();
  }
  setInterval(()=>noteVisit().catch(console.error),240000);
  async function loadStats(){
    const box=$('#statsPanel');if(!box)return;if(currentRole!=='server_leader'||!visitsInstalled){box.hidden=true;return;}
    const id=currentUser.id,{data:d,error}=await supabaseClient.rpc('admin_stats');if(sessionUserId!==id)return;if(error||!d?.days){box.hidden=true;if(error&&!votesMissing(error))console.error('Statistics:',error);return;}
    box.hidden=false;const lang=document.documentElement.lang||'en',day=x=>new Date(x+'T12:00:00').toLocaleDateString(lang,{weekday:'short',day:'numeric',month:'short'}),hour=i=>`${String(i).padStart(2,'0')}:00–${String((i+1)%24).padStart(2,'0')}:00`;
    const tile=(v,k)=>`<div><strong>${Number(v).toLocaleString('en-US')}</strong><span>${k}</span></div>`;
    const plot=(title,rows,ends,unit)=>{const top=Math.max(1,...rows.map(r=>r.n)),best=rows.reduce((a,r)=>r.n>a.n?r:a,rows[0]);return `<section class="bars"><header><h4>${title}</h4><output data-rest="${best.n?escapeHtml(best.name):''}" data-n="${best.n}">${best.n?`<span>Highest</span>: <b class="user-text">${escapeHtml(best.name)} · ${best.n}</b>`:'<span>No data yet</span>'}</output></header><div class="bar-plot">${rows.map(r=>`<button type="button" data-bar="${escapeHtml(r.name)}" data-n="${r.n}" aria-label="${escapeHtml(r.name)}: ${r.n}"><i style="height:${r.n?Math.max(2,Math.round(r.n/top*100)):0}%"></i></button>`).join('')}</div><div class="bar-ends user-text">${ends.map(x=>`<span>${escapeHtml(x)}</span>`).join('')}</div></section>`;};
    setHtml('#statsBody',`<div class="stat-tiles">${tile(d.now,'ONLINE THIS HOUR')}${tile(d.week,'PLAYERS IN 7 DAYS')}${tile(d.new7,'NEW IN 7 DAYS')}${tile(d.total,'ACCOUNTS')}${tile(d.played,'PLAYED A GAME')}</div>`
      +plot('PLAYERS PER DAY',d.days.map(x=>({name:day(x.day),n:x.visitors})),[day(d.days[0].day),day(d.days[13].day)])+plot('GAMES PER DAY',d.days.map(x=>({name:day(x.day),n:x.five+x.one})),[day(d.days[0].day),day(d.days[13].day)])
      +plot('BUSIEST HOURS (14 DAYS)',d.hours.map((x,i)=>({name:hour(i),n:x.visitors})),['00','06','12','18','23'])
      +`<details class="stat-table"><summary>SHOW AS TABLE</summary><table><thead><tr><th>DAY</th><th>PLAYERS</th><th>NEW</th><th>5V5</th><th>1V1</th></tr></thead><tbody>${d.days.slice().reverse().map(x=>`<tr><td class="user-text">${escapeHtml(day(x.day))}</td><td>${x.visitors}</td><td>${x.new}</td><td>${x.five}</td><td>${x.one}</td></tr>`).join('')}</tbody></table></details><p class="dash-note"><span>Visits are counted since</span> <b class="user-text">${d.since?escapeHtml(day(d.since)):'—'}</b></p>`);
  }
  const showBar=e=>{const b=e.target.closest?.('[data-bar]');if(!b)return;const box=b.closest('.bars');box.querySelectorAll('.is-on').forEach(x=>x.classList.remove('is-on'));b.classList.add('is-on');const o=box.querySelector('output');o.innerHTML='<b class="user-text"></b>';o.firstChild.textContent=`${b.dataset.bar} · ${b.dataset.n}`;};
  ['pointerover','focusin','click'].forEach(t=>$('#statsPanel')?.addEventListener(t,showBar));
  // ELO of one player. The database checks the role again and keeps a record.
  async function loadEloLog(){
    const id=currentUser.id,{data,error}=await supabaseClient.rpc('elo_log');if(error||sessionUserId!==id)return;
    const people=Object.fromEntries((await getProfiles([...new Set(data.flatMap(x=>[x.user_id,x.changed_by]).filter(Boolean))])).map(p=>[p.id,p]));if(sessionUserId!==id)return;
    setHtml('#eloLog',data.length?data.map(x=>`<div class="elo-change"><div>${nameLink(people[x.user_id]||{id:x.user_id})}<small>${escapeHtml(new Date(x.created_at).toLocaleString(document.documentElement.lang||'en',{dateStyle:'medium',timeStyle:'short'}))}${x.changed_by?` · <span class="user-text">${escapeHtml(playerLabel(people[x.changed_by]||{}))}</span>`:''}${x.reason?` · <span class="user-text">${escapeHtml(x.reason)}</span>`:''}</small></div><span class="tag">${x.mode==='1v1'?'1V1':'5V5'}</span><strong>${x.old_elo} → ${x.new_elo}</strong></div>`).join(''):note('No changes yet.'));
  }
  async function pickElo(p){
    const r=await loadDuelRating(p.id);eloPick={...p,one:r?.elo??1000};$('#eloForm').hidden=false;setHtml('#eloFound','');
    setHtml('#eloWho',`<span class="avatar avatar-s">${avatarInner(p)}</span>${nameLink(p)}<span><small>5V5</small> <b>${Number(p.elo||0)}</b></span><span><small>1V1</small> <b>${Number(eloPick.one)}</b></span>`);
    $('#eloNew').value=$('#eloMode').value==='1v1'?eloPick.one:Number(p.elo||0);setSocialMessage('#eloMessage','');
  }
  $('#eloMode')?.addEventListener('change',e=>{if(eloPick)$('#eloNew').value=e.target.value==='1v1'?eloPick.one:Number(eloPick.elo||0);});
  let eloFound=[];
  $('#eloSearch')?.addEventListener('submit',async e=>{
    e.preventDefault();$('#eloForm').hidden=true;eloPick=null;
    try{eloFound=await searchProfiles($('#eloName').value,true);setHtml('#eloFound',eloFound.length?eloFound.map(p=>`<button type="button" class="mini-row" data-elo-pick="${escapeHtml(p.id)}"><span class="avatar avatar-s">${avatarInner(p)}</span><strong class="user-text">${escapeHtml(playerLabel(p))}</strong><b>${Number(p.elo||0)}</b></button>`).join(''):note('No players found.'));}
    catch(error){setHtml('#eloFound',note(error.message));}
  });
  $('#eloFound')?.addEventListener('click',e=>{const b=e.target.closest('[data-elo-pick]'),p=b&&eloFound.find(x=>x.id===b.dataset.eloPick);if(p)pickElo(p).catch(console.error);});
  $('#eloForm')?.addEventListener('submit',async e=>{
    e.preventDefault();if(!eloPick)return;const p=eloPick,mode=$('#eloMode').value,to=Number($('#eloNew').value),was=mode==='1v1'?p.one:Number(p.elo||0),b=$('#eloSave');
    if(!confirm(`${playerLabel(p)} · ${mode}: ${was} → ${to}?`))return;b.disabled=true;
    const {error}=await supabaseClient.rpc('set_player_elo',{p_user:p.id,p_mode:mode,p_elo:to,p_reason:$('#eloReason').value.trim()||null});b.disabled=false;
    if(!error){$('#eloReason').value='';const [fresh]=await getProfiles([p.id]);await pickElo(fresh||{...p,...(mode==='5v5'?{elo:to}:{})});loadEloLog().catch(console.error);sendPushes();if(p.id===currentUser.id){await refreshMe();loadDuel();}}
    setSocialMessage('#eloMessage',error?error.message:'Saved.',Boolean(error));
  });
  let missions=null,missionsAt=0;
  const MISSIONS={play:'Finish games',win:'Win games',duel_win:'Win 1v1 duels',team:'Finish 5v5 matches',rivals:'Play 1v1 against different players',map_win:'Win on this map',days:'Play on different days'};
  async function loadMissions(){missionsAt=Date.now();const d=await plusRpc('my_missions');if(d?.day&&d.week){missions={...d,at:Date.now()};renderMissions();}}
  const leftText=sec=>{const m=Math.max(0,Math.floor(sec/60)),d=Math.floor(m/1440),h=Math.floor(m/60)%24;return d?`${d}d ${h}h`:h?`${h}h ${m%60}m`:`${m%60}m`;};
  function renderMissions(){
    $('#missionCard').hidden=!missions;$('#missionBody').hidden=!missions;$('#missionEmpty').hidden=Boolean(missions);if(!missions)return;
    const all=[...missions.day,...missions.week],done=all.filter(x=>x.done>=x.need).length,gone=(Date.now()-missions.at)/1000;
    setHtml('#missionCard',`<svg><use href="#i-target"/></svg><strong>MISSIONS</strong><span><b>${done}/${all.length}</b></span>`);
    const item=x=>{const ok=x.done>=x.need,m=x.map&&mapInfo(x.map);return `<article class="mission ${ok?'is-done':''}">${m?`<span class="match-thumb">${mapImage(m)}</span>`:'<span class="mission-icon"><svg><use href="#i-target"/></svg></span>'}<div><strong><span>${MISSIONS[x.id]||''}</span>${m?` <em>${escapeHtml(m.name)}</em>`:''}</strong><div class="bar"><i style="width:${Math.round(x.done/x.need*100)}%"></i></div><small>${x.done} / ${x.need}</small></div><b class="mission-coins">${ok?'<svg class="tick"><use href="#i-check"/></svg>':COIN}+${coins(x.coins)}</b></article>`;};
    for(const [k,left] of [['day',missions.day_left],['week',missions.week_left]]){setHtml(`#missions-${k}`,missions[k].map(item).join(''));setHtml(`#missions-${k}-left`,`<span>NEW IN</span> <b>${leftText(left-gone)}</b>`);}
  }

  // Clubs
  let clubs=null,clubPeople={},clubRun=0,clubBusy=false,clubOpen=null;
  const CLUB_COLORS=['#ff642f','#378add','#1d9e75','#7f77dd','#d4537e','#e24b4a','#ba7517','#5e6b7a'];
  const clubLogo=(c,big='')=>`<span class="club-logo ${big}" style="--c:${CLUB_COLORS[c.color]||CLUB_COLORS[0]}">${escapeHtml(c.tag)}</span>`;
  async function loadClubs(){
    const run=++clubRun,d=await plusRpc('clubs_state');if(run!==clubRun)return;if(!d?.clubs){renderClubs();return;}
    const people=await getProfiles([...new Set([...d.clubs.flatMap(c=>c.members),...d.requests])]);if(run!==clubRun)return;
    clubPeople=Object.fromEntries(people.map(p=>[p.id,p]));clubs=d;renderClubs();
  }
  function renderClubs(){
    $('#clubBody').hidden=!clubs;$('#clubEmpty').hidden=Boolean(clubs);if(!clubs||!currentUser)return;
    const byId=Object.fromEntries(clubs.clubs.map(c=>[c.id,c])),mine=byId[clubs.mine],me=currentUser.id,owner=mine?.owner===me,who=id=>clubPeople[id]||{id};
    $('#clubForm').hidden=Boolean(mine);
    setHtml('#clubMine',!mine?'':`<div class="panel club-mine"><div class="club-top">${clubLogo(mine,'is-big')}<div><h2 class="user-text">${escapeHtml(mine.name)}</h2><p><b>${mine.elo.toLocaleString('en-US')}</b> <span>CLUB ELO</span> · ${mine.wins}W ${mine.losses}L</p></div></div>
      ${clubs.incoming.map(id=>byId[id]).filter(Boolean).map(c=>`<div class="club-call">${clubLogo(c)}<div><strong class="user-text">${escapeHtml(c.name)}</strong><small>wants to play 5v5 against your club.</small></div><div class="social-actions"><button type="button" class="btn btn-primary social-small" data-club-answer="yes" data-club="${c.id}">ACCEPT</button><button type="button" class="btn btn-ghost social-small" data-club-answer="no" data-club="${c.id}">DECLINE</button></div></div>`).join('')}
      <p class="dash-note">Club match: make a party of 5 players from your club. The party leader presses CHALLENGE or ACCEPT.</p>
      ${owner&&clubs.requests.length?`<h3>JOIN REQUESTS</h3>${clubs.requests.map(id=>`<div class="mini-row"><span class="avatar avatar-s">${avatarInner(who(id))}</span>${nameLink(who(id))}${levelBadge(who(id).elo)}<button type="button" class="btn btn-primary social-small" data-club-request="yes" data-user="${escapeHtml(id)}">ACCEPT</button><button type="button" class="btn btn-ghost social-small" data-club-request="no" data-user="${escapeHtml(id)}">DECLINE</button></div>`).join('')}`:''}
      <h3>MEMBERS <span>${mine.members.length}/20</span></h3>${mine.members.map(id=>`<div class="mini-row ${id===me?'is-me':''}"><span class="avatar avatar-s">${avatarInner(who(id))}</span>${nameLink(who(id))}${id===mine.owner?'<span class="tag">OWNER</span>':''}${levelBadge(who(id).elo)}<strong>${Number(who(id).elo||0).toLocaleString('en-US')}</strong>${owner&&id!==me?`<button type="button" class="icon-button" data-club-kick="${escapeHtml(id)}" aria-label="Remove">×</button>`:''}</div>`).join('')}
      ${clubs.matches.length?`<h3>CLUB MATCHES</h3>${clubs.matches.map(x=>`<button type="button" class="mini-row club-game" data-open-game="${escapeHtml(x.id)}"><strong class="${x.won?'is-up':'is-down'}">${x.won?'WIN':'LOSS'}</strong><span class="user-text">${byId[x.rival]?escapeHtml(byId[x.rival].name):'—'}</span><strong>${signedNumber(x.won?x.change:-x.change)}</strong></button>`).join('')}`:''}
      <div class="social-actions"><button type="button" class="btn btn-ghost social-small" data-club-leave>LEAVE CLUB</button></div></div>`);
    setHtml('#clubList',clubs.clubs.length?clubs.clubs.map((c,i)=>`<article class="club ${c.id===clubs.mine?'is-mine':''}"><button type="button" class="club-row" data-club-open="${c.id}" aria-expanded="${clubOpen===c.id}"><b>${i+1}</b>${clubLogo(c)}<span class="club-name"><strong class="user-text">${escapeHtml(c.name)}</strong><small>${c.members.length}/20 · ${c.wins}W ${c.losses}L</small></span><span class="club-elo"><strong>${c.elo.toLocaleString('en-US')}</strong><small>CLUB ELO</small></span></button>
      ${clubOpen===c.id?`<div class="club-more">${c.members.map(id=>`<div class="mini-row"><span class="avatar avatar-s">${avatarInner(who(id))}</span>${nameLink(who(id))}${levelBadge(who(id).elo)}</div>`).join('')}<div class="social-actions">${!mine?clubs.asked.includes(c.id)?`<button type="button" class="btn btn-ghost" data-club-ask="no" data-club="${c.id}">CANCEL REQUEST</button>`:`<button type="button" class="btn btn-primary" data-club-ask="yes" data-club="${c.id}">ASK TO JOIN</button>`:c.id!==clubs.mine?clubs.sent.includes(c.id)?'<span class="tag">CHALLENGE SENT</span>':`<button type="button" class="btn btn-primary" data-club-challenge data-club="${c.id}">CHALLENGE</button>`:''}${currentRole&&currentRole!=='member'?`<button type="button" class="btn btn-ghost" data-club-close data-club="${c.id}">DELETE CLUB</button>`:''}</div></div>`:''}</article>`).join(''):note('No clubs yet. Make the first one.'));
    $$('[data-view="clubs"] button').forEach(b=>{b.disabled=clubBusy;});
  }
  async function clubCall(name,args){
    if(clubBusy)return false;clubBusy=true;setSocialMessage('#clubMessage','');renderClubs();const {data,error}=await supabaseClient.rpc(name,args);clubBusy=false;
    if(error)setSocialMessage('#clubMessage',error.message,true);else{(data?.notify||[]).filter(x=>x!==currentUser?.id).forEach(tellPlayer);sendPushes();if(data?.match_id)recoverQueue();}
    await Promise.all([loadClubs(),loadTags()]);renderClubs();return !error;
  }
  $('[data-view="clubs"]')?.addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b||b.disabled)return;const d=b.dataset;
    if(d.clubOpen){clubOpen=clubOpen===d.clubOpen?null:d.clubOpen;renderClubs();}
    else if(d.clubAsk)clubCall('request_club',{p_club:d.club,p_on:d.clubAsk==='yes'});
    else if(d.clubRequest)clubCall('answer_club_request',{p_user:d.user,p_accept:d.clubRequest==='yes'});
    else if(d.clubKick){if(confirm('Remove this player from the club?'))clubCall('kick_club_member',{p_user:d.clubKick});}
    else if('clubLeave' in d){if(confirm('Leave this club?'))clubCall('leave_club',{});}
    else if('clubChallenge' in d)clubCall('challenge_club',{p_club:d.club});
    else if(d.clubAnswer)clubCall('answer_club_challenge',{p_club:d.club,p_accept:d.clubAnswer==='yes'});
    else if('clubClose' in d){if(confirm('Delete this club? This cannot be undone.'))clubCall('close_club',{p_club:d.club});}
  });
  $('#clubForm')?.addEventListener('submit',async e=>{e.preventDefault();const color=Number($('#clubForm [name=clubColor]:checked')?.value||0);if(await clubCall('create_club',{p_name:$('#clubName').value,p_tag:$('#clubTagInput').value,p_color:color}))e.target.reset();});

  // Seasons
  let seasonNow=null,seasonPeople={};
  async function loadSeason(){
    const d=await plusRpc('season_state');if(!d||!Array.isArray(d.rows))return;
    const people=await getProfiles([...new Set([...d.rows,...d.last_rows].map(x=>x.user_id))]);if(!currentUser)return;
    seasonPeople=Object.fromEntries(people.map(p=>[p.id,p]));seasonNow={...d,at:Date.now()};renderSeason();renderLadder();
  }
  const frameName=id=>{const m=/^s(\d+)_(\w+)$/.exec(id||'');return m?`Season ${m[1]} ${m[2][0].toUpperCase()+m[2].slice(1)}`:FRAME_NAMES[id]||id;};
  const frameShow=(id,p)=>`<span class="avatar season-frame">${avatarInner(p||myProfile,false,id)}</span>`;
  function renderSeason(){
    const s=seasonNow,run=s?.no,box=$('#seasonBody');$('#seasonPanel').hidden=currentRole!=='server_leader'||!plusInstalled()||!s;$('#seasonStart').hidden=Boolean(run);$('#seasonEnd').hidden=!run;if(!s||!myProfile)return;
    const who=id=>seasonPeople[id]||{id},n=run||s.last,mine=s.me,reward=l=>l>=10?'elite':l>=7?'gold':l>=4?'silver':'bronze';
    const row=(r,old)=>`<div class="mini-row ${r.user_id===currentUser.id?'is-me':''}"><b>${r.place}</b><span class="avatar avatar-s">${avatarInner(who(r.user_id))}</span>${nameLink(who(r.user_id))}${old?'':`<span class="duel-map">${r.wins}W ${r.games-r.wins}L</span>`}<strong>${r.points}</strong></div>`;
    setHtml(box,`${run?`<div class="ladder-head"><div id="seasonMe">${mine?`<span>YOUR PLACE</span><b>#${mine.place}</b><span>${mine.points} PTS</span>`:'<span>Win a game to enter.</span>'}</div><p><span>ENDS IN</span> <b>${leftText(s.left-(Date.now()-s.at)/1000)}</b></p></div>`:'<div class="panel empty-page"><svg><use href="#i-cup"/></svg><strong>NO SEASON NOW</strong><p>The next season starts soon.</p></div>'}
      ${n?`<div class="panel"><div class="panel-head"><h3>SEASON REWARDS</h3>${mine?`<span class="tag">${Math.min(10,mine.games)}/10 <span>GAMES</span></span>`:''}</div><div class="season-rewards">${[['bronze','1–3'],['silver','4–6'],['gold','7–9'],['elite','10']].map(([t,l])=>`<div class="${run&&mine&&reward(mine.level)===t?'is-mine':''}">${frameShow(`s${n}_${t}`)}<strong>${t.toUpperCase()}</strong><small><span>LEVEL</span> ${l}</small></div>`).join('')}</div><p class="dash-note">Finish 10 games in the season to get the frame of your level. The first three also get 1,000, 600 and 300 coins. ELO is not reset.</p></div>`:''}
      ${s.rows.length?`<div class="panel mini-board">${s.rows.map(r=>row(r)).join('')}</div>`:''}
      ${s.last_rows.length?`<div class="panel mini-board"><div class="panel-head"><h3><span>LAST SEASON</span> ${s.last}</h3></div>${s.last_rows.map(r=>row(r,true)).join('')}</div>`:''}`);
  }
  async function seasonCall(name,args){const {error}=await supabaseClient.rpc(name,args);setSocialMessage('#seasonMessage',error?error.message:'Saved.',Boolean(error));await loadSeason();loadShop().catch(console.error);}
  $('#seasonStart')?.addEventListener('click',()=>{const days=Number($('#seasonDays').value);if(confirm('Start a new season?'))seasonCall('start_season',{p_days:days});});
  $('#seasonEnd')?.addEventListener('click',()=>{if(confirm('End the season now and give the rewards? This cannot be undone.'))seasonCall('end_season',{});});

  // Countries
  let countryFilter='',countries=[];
  function countryOptions(){
    const sel=$('#countrySelect');if(!sel)return;const lang=document.documentElement.lang||'en';
    if(sel.dataset.lang!==lang){sel.dataset.lang=lang;setHtml(sel,'<option value="">—</option>'+COUNTRIES.map(c=>[c,countryName(c)]).sort((a,b)=>a[1].localeCompare(b[1],lang)).map(([c,n])=>`<option value="${c}">${escapeHtml(n)}</option>`).join(''));}
    sel.value=COUNTRIES.includes(myProfile?.country)?myProfile.country:'';
  }
  async function loadCountries(){const d=await plusRpc('country_list');if(!Array.isArray(d))return;countries=d;if(!countries.some(x=>x.code===countryFilter))countryFilter='';const p=$('#countryPick');setHtml(p,'<option value="">ALL COUNTRIES</option>'+countries.map(x=>`<option value="${escapeHtml(x.code)}">${escapeHtml(countryName(x.code))} (${Number(x.players)})</option>`).join(''));p.value=countryFilter;}
  $('#countryPick')?.addEventListener('change',e=>{countryFilter=e.target.value;loadLeaderboard();});
  $('#countrySelect')?.addEventListener('change',async e=>{const {error}=await supabaseClient.rpc('set_country',{p_code:e.target.value});setSocialMessage('#countryMessage',error?error.message:'Saved.',Boolean(error));await refreshMe();countryOptions();});
  setInterval(()=>{if(!plusInstalled()||document.hidden)return;loadTags().catch(console.error);if(currentParty&&clubTags[currentUser.id]&&!queueActive&&!queueBusy)recoverQueue();const v=$('.dash-view:not([hidden])')?.dataset.view;if(v==='clubs'&&!clubBusy)loadClubs().catch(console.error);if((v==='missions'||v==='overview')&&Date.now()-missionsAt>55000)loadMissions().catch(console.error);},30000);
  function resetPlus(){seasonInstalled=true;clubTags={};missions=clubs=seasonNow=null;clubPeople={};clubOpen=null;clubRun++;gameRun++;countryFilter='';Object.keys(scouts).forEach(k=>delete scouts[k]);['#gamePage','#clubMine','#clubList','#seasonBody','#roomScout','#duelScout','#missions-day','#missions-week'].forEach(x=>setHtml(x,''));renderMissions();renderClubs();}
  const NO_STATS={total:null,wins:null,losses:null,winRate:null,kd:null,avgKills:null};
  async function loadMyStats(force=false){
    if(!currentUser||(!force&&Date.now()-myStatsAt<STATS_MAX_AGE_MS))return;
    const id=currentUser.id;myStatsAt=Date.now();
    if(force)['#overviewStats','#historyStats'].forEach(el=>setHtml(el,statsHtml(NO_STATS)));
    try{
      const [s,history]=await Promise.all([loadPlayerStats(id),
        supabaseClient.from('elo_history').select('old_elo,new_elo,created_at').eq('user_id',id).order('created_at',{ascending:false}).limit(20)]);
      if(sessionUserId!==id)return;
      setHtml('#overviewStats',statsHtml(s));
      const h=(history.data||[]).reverse();
      myTrend=history.error?note(`Could not load ELO history: ${history.error.message}`):trendHtml(h.length?[h[0].old_elo,...h.map(x=>x.new_elo)]:[]);
      myStats=s;renderHome();renderAwards(s.card);
      setHtml('#overviewMatches',matchListHtml(s.list.slice(0,6)));
      
    }catch(error){
      if(sessionUserId!==id)return;
      myStatsAt=0;console.error('Statistics load:',error);
      ['#overviewMatches','#profileMatches','#matchHistoryList'].forEach(el=>setHtml(el,note(`Could not load statistics: ${error.message}`)));
    }
  }
  async function refreshMe(){
    if(!currentUser)return;const id=currentUser.id;
    const {data,error}=await supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo,rank,country').eq('id',id).maybeSingle();
    if(error||!data||sessionUserId!==id)return;
    myProfile={...data,avatar_url:data.avatar_url||myProfile?.avatar_url};renderMe();
  }
  function renderFriendsLeaderboard(){
    if(!myProfile)return;
    const rows=[myProfile,...friendProfiles].sort((a,b)=>Number(b.elo||0)-Number(a.elo||0)).slice(0,8);
    setHtml('#friendsLeaderboard',rows.map((p,i)=>`<div class="mini-row ${p.id===myProfile.id?'is-me':''}"><b>${i+1}</b><span class="avatar avatar-s">${avatarInner(p)}</span>${nameLink(p)}${levelBadge(p.elo)}<strong>${Number(p.elo||0).toLocaleString('en-US')}</strong></div>`).join('')+(friendProfiles.length?'':note('Add friends to compare your ELO with them.')));
  }

  // ---------- Any player's public profile + global search ----------
  let playerRun=0;
  async function openPlayer(id){
    if(!currentUser||!id)return;
    if(id===currentUser.id){goView('profile');return;}
    const run=++playerRun;
    $('#playerPage').dataset.pshow='overview';setHtml('#playerPage',note('Loading player…'));showView('player');
    try{
      const [medals,cover,duelElo,profiles,role,s]=await Promise.all([loadMedals(id),loadCover(id),loadDuelRating(id),getProfiles([id]),supabaseClient.from('user_roles').select('role').eq('user_id',id).maybeSingle(),loadPlayerStats(id)]);
      if(run!==playerRun)return;
      const p=profiles[0];if(!p)throw new Error('Player not found.');
      setHtml('#playerPage',`<div class="panel profile-hero"><rs-effect f=""></rs-effect>${coverHtml(cover)}<div class="avatar avatar-xl">${avatarInner(p,true)}</div><div class="profile-identity"><h2 class="user-text">${escapeHtml(playerLabel(p))}</h2><p class="profile-handle user-text">@${escapeHtml(p.username||'')}</p><div class="badge-row">${medalHtml(medals)}${cardBadges(s.card)}${roleBadgeMarkup(role.data?.role)}<span class="tag">${escapeHtml(rankText(p))}</span>${flag(p.country)?`<span class="tag user-text">${flag(p.country)} ${escapeHtml(countryName(p.country))}</span>`:''}</div><div class="social-actions"><button class="btn btn-primary social-small" type="button" data-invite-player="${escapeHtml(p.id)}">INVITE TO PARTY</button><button class="btn btn-ghost social-small" type="button" data-challenge="${escapeHtml(p.id)}">1V1 DUEL</button><button class="btn btn-ghost social-small" type="button" data-open-report>REPORT</button>${canModerate()?`<button class="btn btn-danger social-small" type="button" data-ban="${escapeHtml(p.id)}">PERMANENT BAN</button>`:''}</div><p class="dash-note" id="playerInviteMessage" aria-live="polite"></p>${reportFormHtml(p.id).replace('<form ','<form hidden ')}</div><div class="profile-elo">${levelPanel(p.elo)}${duelLine(duelElo)}</div></div><div class="profile-tabs" role="group"><button type="button" data-ptab="overview" aria-pressed="true">OVERVIEW</button><button type="button" data-ptab="matches" aria-pressed="false">MATCHES</button><button type="button" data-ptab="maps" aria-pressed="false">MAPS</button></div><div data-p="overview">${duelElo?modeTabs(!s.total&&duelGames(duelElo)?'1v1':'5v5'):''}<div class="stat-strip" data-stats="5v5" ${duelElo&&!s.total&&duelGames(duelElo)?'hidden':''}>${statsHtml(s)}</div>${duelElo?`<div class="stat-strip" data-stats="1v1" ${!s.total&&duelGames(duelElo)?'':'hidden'}>${duelStatsHtml(duelElo)}</div>`:''}${playedResults(s).length?formPanelHtml(playedResults(s)):''}<div class="panel"><div class="panel-head"><h3>RECENT MATCHES</h3></div><div class="match-list">${s.list.length?matchListHtml(s.list.slice(0,5)):note('This player has no recorded matches yet.')}</div></div></div><div class="panel" data-p="matches"><div class="panel-head"><h3>MATCH HISTORY</h3></div><div class="match-list">${s.list.length?matchListHtml(s.list.slice(0,50)):note('This player has no recorded matches yet.')}</div></div><div class="panel" data-p="maps"><div class="panel-head"><h3>MAP PERFORMANCE</h3></div>${s.list.some(x=>x.result)?mapStatsHtml(s.list):note('No finished matches yet.')}</div>`);
      showEffect(id,run).catch(console.error);
    }catch(error){if(run===playerRun)setHtml('#playerPage',note(`Could not load player: ${error.message}`));}
  }
  const searchInput=$('#globalSearchInput'),searchBox=$('#globalSearchResults');
  let searchTimer=null,searchRun=0;
  function closeSearch(){searchRun++;clearTimeout(searchTimer);if(searchBox)searchBox.hidden=true;}
  async function runSearch(){
    const term=searchInput.value.trim(),run=++searchRun;
    if(term.length<2||!currentUser){searchBox.hidden=true;return;}
    try{
      const players=await searchProfiles(term);if(run!==searchRun)return;
      setHtml(searchBox,players.length?players.map(p=>`<button type="button" class="search-row" data-open-player="${escapeHtml(p.id)}"><span class="avatar avatar-s">${avatarInner(p)}</span><span class="user-text">${escapeHtml(playerLabel(p))}<small>@${escapeHtml(p.username||'')}</small></span>${levelBadge(p.elo)}<b>${Number(p.elo||0).toLocaleString('en-US')}</b></button>`).join(''):note('No players found.'));
    }catch(error){if(run!==searchRun)return;setHtml(searchBox,note(error.message));}
    searchBox.hidden=false;
  }
  searchInput?.addEventListener('input',()=>{clearTimeout(searchTimer);searchTimer=setTimeout(runSearch,250);});
  $('#globalSearchForm')?.addEventListener('submit',e=>{e.preventDefault();clearTimeout(searchTimer);runSearch();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeSearch();});
  document.addEventListener('click',e=>{
    if(!e.target.closest('#globalSearchForm'))closeSearch();
    const player=e.target.closest('[data-open-player]'),match=e.target.closest('[data-open-match]');
    if(player){closeSearch();if(searchInput)searchInput.value='';openPlayer(player.dataset.openPlayer);}
    else if(match){if(match.classList.contains('is-live'))openRoom(match.dataset.openMatch);else openGame(match.dataset.openMatch,true);}
  });

  // ---------- Map cards (public page, map pool, match room vote) ----------
  let previewMap=null;
  function mapCardsHtml({votes=[],people={},myId=null,picked=null,open=false,mode}){
    const total=votes.length,counts=MAPS.map(m=>votes.filter(v=>mapInfo(v.map_name)===m)),top=Math.max(0,...counts.map(v=>v.length));
    return MAPS.map((m,i)=>{
      const v=counts[i],mine=v.some(x=>x.user_id===myId),chosen=picked===m,selected=mode==='room'?mine:previewMap===m.key;
      const cls=['map-card',selected&&'is-selected',chosen&&'is-picked',picked&&!chosen&&'is-out',mode==='room'&&!picked&&top&&v.length===top&&'is-leading'].filter(Boolean).join(' ');
      const tag=chosen?'SELECTED MAP':mode==='room'?(mine?'YOUR VOTE':cls.includes('is-leading')?'LEADING':''):selected?'SELECTED':'';
      const body=`${mapImage(m)}<span class="map-card-top">${tag?`<b class="map-tag">${tag}</b>`:'<i></i>'}${mode==='room'?`<b class="map-count" aria-label="Votes">${v.length}</b>`:''}</span><span class="map-card-body"><strong>${m.name.toUpperCase()}</strong>${mode==='room'?`<span class="bar"><i style="width:${total?Math.round(v.length/total*100):0}%"></i></span><span class="map-voters">${v.slice(0,10).map(x=>`<span class="avatar avatar-xs" title="${escapeHtml(playerLabel(people[x.user_id]))}">${avatarInner(people[x.user_id])}</span>`).join('')}</span>`:''}</span>`;
      return mode==='public'?`<div class="${cls}">${body}</div>`:`<button type="button" class="${cls}" data-map="${m.name}" aria-pressed="${selected}" ${mode==='room'&&!open?'disabled':''}>${body}</button>`;
    }).join('');
  }
  setHtml('[data-map-pool="public"]',mapCardsHtml({mode:'public'}));
  setHtml('[data-map-pool="preview"]',mapCardsHtml({mode:'preview'}));
  $('[data-map-pool="preview"]')?.addEventListener('click',e=>{
    const card=e.target.closest('[data-map]');if(!card)return;
    const key=mapInfo(card.dataset.map).key;previewMap=previewMap===key?null:key;
    $$('.map-card',e.currentTarget).forEach(c=>{const on=mapInfo(c.dataset.map).key===previewMap;c.classList.toggle('is-selected',on);c.setAttribute('aria-pressed',String(on));});
    const label=$('#mapVoteMessage');if(label)label.textContent=previewMap?'Preview only. Captains ban maps in the match room.':'After all 10 accept, the captains ban maps until one is left.';
  });

  // ---------- Match room ----------
  let roomId=null,roomRun=0,roomTimer=null,roomClock=null,room=null,votesInstalled=true,voteBusy=false,voteError='';
  function stopRoom(){roomRun++;clearTimeout(roomTimer);clearInterval(roomClock);roomTimer=roomClock=null;room=null;}
  function startRoom(){
    stopRoom();voteError='';resetClaim();if($('#resultPanel'))$('#resultPanel').hidden=true;if($('#roomCode'))$('#roomCode').hidden=true;if($('#roomSide'))$('#roomSide').hidden=true;setSocialMessage('#roomCodeMessage','');
    if(!roomId)return;
    ['#roomTeam1','#roomTeam2','#roomInfo','#matchChatMessages','[data-map-pool="room"]'].forEach(id=>setHtml(id,''));
    setHtml('#roomHead',note('Loading match…'));$('#voteMessage').textContent='';$('#voteTimer').textContent='';
    roomClock=setInterval(tickRoom,1000);loadRoom();
  }
  function openRoom(id){roomId=id;showView('lobby');}
  // ELO each side can win or lose: the same formula the database uses when the match ends.
  const stake=(mine,other)=>Math.max(1,Math.round(50*(1-1/(1+10**((other-mine)/400)))));
  function vetoHtml(v,mine,by=ban=>`TEAM ${ban.team}`){
    return MAPS.map(m=>{
      const ban=v.bans.find(b=>mapInfo(b.map)===m),picked=mapInfo(v.map)===m;
      const tag=picked?'SELECTED MAP':ban?'BANNED':mine?'BAN':'';
      return `<button type="button" class="map-card ${ban?'is-out is-banned':''} ${picked?'is-picked':''}" data-map="${m.name}" ${!mine||ban||picked?'disabled':''}>${mapImage(m)}<span class="map-card-top">${tag?`<b class="map-tag">${tag}</b>`:'<i></i>'}</span><span class="map-card-body"><strong>${m.name.toUpperCase()}</strong>${ban?`<span class="ban-by">${by(ban)}${ban.auto?' · <span>TIME RAN OUT</span>':''}</span>`:''}</span></button>`;
    }).join('');
  }
  function renderCode(){
    const box=$('#roomCode');if(!box)return;const v=room.veto,m=room.match;
    box.hidden=!(SHOW_MATCH_CODE&&v?.map&&m.status==='live'&&!isFinished(m));if(box.hidden)return;
    const captain=[v.captain1,v.captain2].includes(currentUser.id);
    setHtml('#roomCodeValue',v.code?`<code class="user-text">${escapeHtml(v.code)}</code><button class="btn btn-primary btn-large" type="button" id="copyCode">COPY</button>`:`<p>${captain?'Create a lobby in RE:STRIKE, then enter its code here for everyone.':'Waiting for a captain to enter the lobby code…'}</p>`);
    $('#roomCodeForm').hidden=!captain;const label=v.code?'CHANGE':'SEND CODE',b=$('#roomCodeForm button');if(b.dataset.source!==label){b.dataset.source=label;b.textContent=label;}
  }
  document.addEventListener('click',async e=>{
    const b=e.target.closest('#copyCode,#copyDuelCode');if(!b)return;const el=$('code',b.parentElement);
    try{await navigator.clipboard.writeText(el.textContent);b.textContent='COPIED';}
    catch(_error){getSelection().selectAllChildren(el);b.textContent=document.execCommand?.('copy')?'COPIED':'SELECTED';}
    setTimeout(()=>{if(b.isConnected)b.textContent='COPY';},1800);
  });
  $('#roomCodeForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const input=$('#roomCodeInput'),button=$('button',e.currentTarget),code=input.value.trim();if(!code||!room||button.disabled)return;
    button.disabled=true;setSocialMessage('#roomCodeMessage','');
    const {error}=await supabaseClient.rpc('set_room_code',{p_match_id:roomId,p_code:code});button.disabled=false;
    if(error){setSocialMessage('#roomCodeMessage',error.message,true);return;}
    input.value='';tellRoom();await loadRoom();
  });
  // The server opens a Discord voice channel for each team when the match goes live.
  let voice={id:'',url:'',at:0},voiceInstalled=true;
  function renderVoice(){
    const box=$('#roomVoice'),m=room?.match;if(!box)return;if(voice.id!==m?.id)voice={id:m?.id||'',url:'',at:0};
    const live=Boolean(m&&m.status==='live'&&!isFinished(m)&&room.isPlayer&&voiceInstalled);box.hidden=!live||!voice.url;if(!box.hidden)$('#voiceLink').href=voice.url;
    if(!live||Date.now()-voice.at<(voice.url?60000:8000))return;const mine=voice;mine.at=Date.now();
    supabaseClient.rpc('my_voice',{p_match_id:m.id}).then(({data,error})=>{if(error){if(votesMissing(error))voiceInstalled=false;return;}const url=/^https:\/\/discord\.com\/channels\/\d+\/\d+$/.test(data||'')?data:'';if(mine.url!==url){mine.url=url;if(room&&voice===mine)renderVoice();}}).catch(console.error);
  }
  const tellRoom=()=>room?.players.forEach(p=>{if(p.user_id!==currentUser?.id)tellPlayer(p.user_id);});
  const vetoLeft=()=>room?.veto?.turn?room.veto.until-Date.now():null;
  // Full-screen VICTORY / DEFEAT with the ELO counting up. Shown once, only if this page saw the game live.
  let outcomeRun=0,sawOpen=null;
  function showOutcome({won,from,to,rated=true,map,label,rival=null,id=''}){
    const box=$('#outcomeWindow');if(!box)return;const run=++outcomeRun,a=levelInfo(from),b=levelInfo(to),change=to-from;
    box.classList.toggle('is-win',won);box.classList.toggle('is-loss',!won);
    const put=(id,text)=>{const el=$(id);el.textContent=text;};
    put('#outcomeTitle',won?'VICTORY':'DEFEAT');put('#outcomeMap',map||'');put('#outcomeLabel',label);
    put('#outcomeChange',rated?signedNumber(change):'NO ELO');$('#outcomeChange').className=change>0?'is-up':change<0?'is-down':'';
    $('#outcomeElo').hidden=!rated;$('#outcomeCoins').hidden=true;
    loadMissions().catch(console.error);loadGrowth().catch(console.error);loadShop().then(gain=>{if(run===outcomeRun&&gain>0){setHtml('#outcomeCoins',`${COIN}<b>+${coins(gain)}</b>`);$('#outcomeCoins').hidden=false;}}).catch(console.error);
    const up=$('#outcomeLevel');up.hidden=true;up.textContent=b.level>a.level?'LEVEL UP':'LEVEL DOWN';
    const pic=$('#outcomeShare');pic.hidden=!won||!id||!plusInstalled();pic.dataset.winImage=id;
    const again=$('#outcomeRematch');again.hidden=!rival;if(rival)again.dataset.challenge=rival;else delete again.dataset.challenge;
    const paint=value=>{$('#outcomeNumber').textContent=Math.round(value).toLocaleString('en-US');setHtml('#outcomeBadge',levelBadge(value));$('#outcomeBar').style.width=`${levelInfo(value).progress}%`;};
    const finish=()=>{paint(to);if(rated&&a.level!==b.level)up.hidden=false;};
    box.hidden=false;play(won?'win':'lose');$('#outcomeClose').focus({preventScroll:true});
    if(!rated||matchMedia('(prefers-reduced-motion: reduce)').matches){finish();return;}
    paint(from);const start=performance.now()+650;
    const step=now=>{if(run!==outcomeRun)return;const t=Math.min(1,Math.max(0,(now-start)/1300)),e=1-(1-t)**3;if(t<1){paint(from+(to-from)*e);requestAnimationFrame(step);}else finish();};
    requestAnimationFrame(step);
  }
  function closeOutcome(){outcomeRun++;const box=$('#outcomeWindow');if(box)box.hidden=true;checkLevels();}
  $('#outcomeWindow')?.addEventListener('click',e=>{if(e.target.closest('#outcomeClose,#outcomeRematch'))closeOutcome();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')closeOutcome();});

  // ---------- Big moments: level up, calibration finished, two sides crashing together ----------
  // Sparks fly out from the middle once. One small canvas, gone after a second and a half.
  function sparks(box,color,count=90){
    if(stillFrames.matches)return;const c=document.createElement('canvas');c.className='sparks';box.append(c);const W=c.width=Math.min(1100,box.clientWidth),H=c.height=Math.min(1100,box.clientHeight),g=c.getContext('2d'),t0=performance.now();
    const p=Array.from({length:count},()=>{const a=Math.random()*6.283,v=(.15+Math.random()**1.6)*Math.max(W,H)*1.1;return{x:Math.cos(a)*v,y:Math.sin(a)*v,w:1+Math.random()*3,l:.5+Math.random()*.9,h:Math.random()<.35};});
    const step=now=>{const t=(now-t0)/1000;if(t>1.4||!c.isConnected){c.remove();return;}g.clearRect(0,0,W,H);g.globalCompositeOperation='lighter';g.lineCap='round';const e=x=>1-Math.exp(-3.2*Math.max(0,x));p.forEach(q=>{const k=1-t/q.l;if(k<=0)return;const a=e(t)/2.4,b=e(t-.05)/2.4;g.globalAlpha=k;g.strokeStyle=q.h?'#fff':color;g.lineWidth=q.w;g.beginPath();g.moveTo(W/2+q.x*b,H/2+q.y*b+260*t*t);g.lineTo(W/2+q.x*a,H/2+q.y*a+260*t*t);g.stroke();});requestAnimationFrame(step);};requestAnimationFrame(step);
  }
  const levelKey=mode=>`rs-level-${mode}-${currentUser?.id}`,totalGames=()=>Math.max(Number(myStats?.card?.games)||0,(myStats?.total||0)+duelGames(duel?.me));
  let levelMode='5v5',levelTimer=null;
  // A higher level than this device saw last time is shown once. The first visit only remembers it.
  function checkLevels(){clearTimeout(levelTimer);levelTimer=setTimeout(()=>{
    // never over a running game or a search
    if(!currentUser||!myProfile||document.hidden||duelActive()||duel?.since||(queueCard&&queueCard.dataset.state!=='idle')||['#outcomeWindow','#duelWindow','#acceptWindow','#levelWindow','#vsWindow'].some(x=>$(x)&&!$(x).hidden))return;
    let show=null;[['5v5',myProfile.elo],['1v1',duel?.me?.elo]].forEach(([mode,elo])=>{if(elo==null)return;const now=levelInfo(elo).level,old=Number(store(levelKey(mode)))||0;if(now!==old&&!(old&&now>old&&show))store(levelKey(mode),String(now));if(old&&now>old&&!show)show={mode,elo:Number(elo),level:now};});
    if(myStats){const n=totalGames(),key=`rs-cal-${currentUser.id}`,old=store(key);if(String(n)!==old)store(key,String(n));if(old!==null&&Number(old)<10&&n>=10){const mode=duelGames(duel?.me)>(myStats.total||0)?'1v1':'5v5',elo=Number(mode==='1v1'?duel.me.elo:myProfile.elo);show={mode,elo,level:levelInfo(elo).level,calibrated:true};}}
    if(show)showLevel(show);
  },450);}
  function showLevel({mode,elo,level,calibrated}){
    const box=$('#levelWindow'),color=LEVEL_COLORS[level-1];if(!box)return;levelMode=mode;box.style.setProperty('--tone',color);$('#levelTitle').textContent=calibrated?'CALIBRATION COMPLETE':'LEVEL UP';$('#levelKind').textContent=mode==='1v1'?'1V1 DUEL':'5V5 MATCH';
    setHtml('#levelBig',levelBadge(elo));$('#levelElo').textContent=elo.toLocaleString('en-US')+' ELO';box.hidden=false;play('level');$('#levelClose').focus({preventScroll:true});setTimeout(()=>{if(!box.hidden)sparks(box,color,130);},stillFrames.matches?0:480);
  }
  const closeLevel=()=>{const x=$('#levelWindow');if(x&&!x.hidden){x.hidden=true;checkLevels();}};
  $('#levelClose')?.addEventListener('click',closeLevel);$('#levelShare')?.addEventListener('click',()=>{profileMode=levelMode;$('#levelWindow').hidden=true;renderProfileStats();openCard();});
  // Two sides fly in and crash. Only for a game that starts while the player is watching.
  let vsTimer=null;
  function showVs(a,b,label){
    const box=$('#vsWindow');if(!box||document.hidden)return;const side=(x,c)=>`<div class="vs-half ${c}">${x.map?mapImage(x.map):''}<div class="vs-who"><span class="avatar">${avatarInner(x.p,true)}</span><strong class="user-text">${escapeHtml(x.name)}</strong><span>${levelBadge(x.elo)}<b>${Math.round(x.elo).toLocaleString('en-US')}</b> <span>ELO</span></span></div></div>`;
    setHtml('#vsStage',side(a,'is-left')+side(b,'is-right'));$('#vsLabel').textContent=label;box.classList.remove('go');void box.offsetWidth;box.hidden=false;box.classList.add('go');play('vs');clearTimeout(vsTimer);setTimeout(()=>{if(!box.hidden)sparks(box,'#ffb27a',150);},stillFrames.matches?0:430);vsTimer=setTimeout(closeVs,2700);
  }
  function closeVs(){clearTimeout(vsTimer);const x=$('#vsWindow');if(x&&!x.hidden)x.hidden=true;}
  $('#vsWindow')?.addEventListener('click',closeVs);document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeVs();closeLevel();}});
  let vsRoom=null;
  function roomVs(){
    const m=room?.match;if(!m||m.status!=='live'||!room.isPlayer||vsRoom===m.id)return;vsRoom=m.id;if(promptedMatchId!==m.id||m.map_name)return;
    const mine=Number(room.players.find(x=>x.user_id===currentUser.id)?.team_number)||1,team=n=>{const list=room.players.filter(x=>Number(x.team_number)===n).map(x=>room.people[x.user_id]).filter(Boolean).sort((x,y)=>Number(y.elo||0)-Number(x.elo||0));return list.length?{p:list[0],name:'TEAM '+playerLabel(list[0]),elo:list.reduce((x,y)=>x+Number(y.elo||0),0)/list.length,map:MAPS[n]}:null;},a=team(mine),b=team(3-mine);if(a&&b)showVs(a,b,'5V5 MATCH');
  }

  // CT / T choice after the veto, for matches and duels (side-pick.sql).
  let sidesInstalled=true,sideBusy=false;const finalSides={};
  async function loadSide(id){
    if(!sidesInstalled)return null;
    if(finalSides[id])return finalSides[id];
    const {data,error}=await supabaseClient.rpc('side_state',{p_id:id});
    if(error){if(votesMissing(error))sidesInstalled=false;else console.error('Side choice:',error);return null;}
    if(!data)return null;
    const side={...data,until:Date.now()+Number(data.left)*1000};if(side.side1)finalSides[id]=side;
    return side;
  }
  const sideOf=(side,team)=>side?.side1?(team===1?side.side1:side.side1==='CT'?'T':'CT'):null;
  const sideBadge=(side,team)=>{const x=sideOf(side,team);return x?`<b class="side-badge side-${x.toLowerCase()}">${x}</b>`:'';};
  function renderSide(box,side,id,names,live,first=1){
    const el=$(box);if(!el)return;el.hidden=!side||!live;if(el.hidden)return;
    const mine=side.picker===currentUser.id&&!side.side1;el.classList.toggle('is-my-turn',mine);
    setHtml(el,side.side1?`<div class="side-result">${[first,3-first].map(t=>`<div>${sideBadge(side,t)}<strong class="user-text">${names[t-1]}</strong></div>`).join('')}</div>${side.auto?'<p class="dash-note">Time ran out, so the side was chosen at random.</p>':''}`
      :`<div class="panel-head"><h3>CHOOSE SIDE</h3><span class="tag side-timer" data-until="${side.until}"></span></div>${mine?`<p class="side-turn">YOUR TURN: choose your starting side.</p><div class="side-choice"><button type="button" class="side-ct" data-side="CT" data-side-for="${escapeHtml(id)}"><b>CT</b><span>Counter-Terrorists</span></button><button type="button" class="side-t" data-side="T" data-side-for="${escapeHtml(id)}"><b>T</b><span>Terrorists</span></button></div>`:`<p class="dash-note"><strong class="user-text">${names[side.team-1]}</strong> <span>is choosing a side…</span></p>`}<p class="is-error side-error"></p>`);
    tickSides();
  }
  function tickSides(){$$('.side-timer').forEach(t=>{t.textContent=clock(Number(t.dataset.until)-Date.now()+999);});}
  setInterval(tickSides,500);
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-side]');if(!b||sideBusy)return;
    const id=b.dataset.sideFor,box=b.closest('.side-panel'),buttons=$$('button',box);sideBusy=true;buttons.forEach(x=>x.disabled=true);
    const {error}=await supabaseClient.rpc('pick_side',{p_id:id,p_side:b.dataset.side});sideBusy=false;
    if(error){buttons.forEach(x=>x.disabled=false);const m=$('.side-error',box);if(m)m.textContent=error.message;}
    if(box.id==='roomSide'){if(!error)tellRoom();await loadRoom();}
    else{const d=duel?.duel;if(d&&!error)tellPlayer(d.player1===currentUser.id?d.player2:d.player1);duelLoading=false;await loadDuel();}
  });
  const votesMissing=e=>['42P01','PGRST205','PGRST202','42883'].includes(e?.code);
  async function loadRoom(){
    const id=roomId,run=roomRun;if(!id||!currentUser)return;
    clearTimeout(roomTimer);
    try{
      const of=(table,columns)=>supabaseClient.from(table).select(columns).eq('match_id',id);
      // First, because an expired veto turn is settled here and changes the match row.
      const state=await matchRpc('room_state',{p_match_id:id});
      if(run!==roomRun)return;
      if(state.error)console.error('Match veto:',state.error);
      const veto=state.data?{...state.data,until:Date.now()+Number(state.data.turn_left||0)*1000}:null;
      const [match,players,accepts,votes,chat,outcome]=await Promise.all([
        supabaseClient.from('matches').select(MATCH_COLUMNS).eq('id',id).maybeSingle(),
        of('match_players','user_id,team_number,kills,deaths,assists,elo_before,elo_after'),
        of('match_acceptances','user_id,status'),
        votesInstalled?of('match_map_votes','user_id,map_name,created_at'):{data:[]},
        of('match_chat_messages','id,sender_id,body,created_at').order('created_at',{ascending:false}).limit(60),
        loadRoomResult(id)]);
      if(run!==roomRun)return;
      if(match.error||players.error)throw match.error||players.error;
      if(!match.data)throw new Error('Match not found.');
      if(votesMissing(votes.error))votesInstalled=false;
      const side=veto&&match.data.map_name?await loadSide(id):null;
      if(run!==roomRun)return;
      const rows=players.data||[],messages=(chat.data||[]).slice().reverse();
      const profiles=await getProfiles([...rows.map(x=>x.user_id),...messages.map(x=>x.sender_id)]);
      if(run!==roomRun)return;
      room={match:match.data,veto,side,...outcome,players:rows,accepts:accepts.data||[],votes:votes.data||[],messages,people:Object.fromEntries(profiles.map(p=>[p.id,p])),
        isPlayer:rows.some(x=>x.user_id===currentUser.id),voteLoadError:votes.error&&!votesMissing(votes.error)?votes.error.message:'',chatError:chat.error?.message||''};
      renderRoom();roomVs();
      if(voteState().due)await settleVote();
    }catch(error){
      if(run!==roomRun)return;
      console.error('Match room load:',error);if(!room)setHtml('#roomHead',note(`Could not load match: ${error.message}`));
    }
    if(run===roomRun&&!(room&&((isFinished(room.match)&&!(room.result?.deadline&&Date.parse(room.result.deadline)>Date.now()))||room.match.status==='cancelled')))roomTimer=setTimeout(loadRoom,room?.veto?.turn||(room?.side&&!room.side.side1)?2000:ROOM_POLL_MS);
  }
  function voteState(){
    const m=room.match,first=room.votes.length?Math.min(...room.votes.map(v=>Date.parse(v.created_at))):null;
    const left=first===null?null:first+VOTE_WINDOW_MS-Date.now(),active=!room.veto&&votesInstalled&&!m.map_name&&m.status==='live'&&!isFinished(m);
    const all=room.players.length>0&&room.votes.length>=room.players.length;
    return {left,open:active&&room.isPlayer&&!all&&(left===null||left>0),due:active&&room.isPlayer&&first!==null&&(all||left<=0),mine:room.votes.find(v=>v.user_id===currentUser.id)};
  }
  async function settleVote(){
    const run=roomRun,{data,error}=await supabaseClient.rpc('resolve_map_vote',{p_match_id:roomId});
    if(run!==roomRun||!room)return;
    if(votesMissing(error))votesInstalled=false;
    if(data){room.match.map_name=data;renderRoom();}
  }
  const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600);return `${h?h+':':''}${String(Math.floor(s/60)%60).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`;};
  let lastDue=false;
  function tickRoom(){
    if(!room)return;
    tickResult();
    const s=voteState(),elapsed=$('#roomElapsed');
    tickTimerOnly();
    if(vetoLeft()!==null&&vetoLeft()<=0&&!room.asked){room.asked=true;loadRoom();}
    if(elapsed)elapsed.textContent=clock(Date.now()-Date.parse(room.match.created_at));
    if(s.due&&!lastDue){renderRoom();loadRoom();}
    lastDue=s.due;
  }
  function renderRoom(){
    const {match:m,players,people}=room,finished=isFinished(m),map=mapInfo(m.map_name),live=m.status==='live'&&!finished;
    const first=players.some(p=>Number(p.team_number)===0)?0:1;
    const teams=[players.filter(p=>Number(p.team_number)===first),players.filter(p=>Number(p.team_number)!==first)];
    const elo=p=>Number(p.elo_before??people[p.user_id]?.elo??0),average=t=>t.length?Math.round(t.reduce((n,p)=>n+elo(p),0)/t.length).toLocaleString('en-US'):null;
    const status=finished?'MATCH FINISHED':m.status==='cancelled'?'MATCH CANCELLED':live?(m.map_name?'MATCH LIVE':room.veto?'MAP VETO':'MAP VOTE'):'WAITING FOR PLAYERS';
    const scored=m.team1_score!=null&&m.team2_score!=null;
    const mean=teams.map(t=>t.length?t.reduce((n,p)=>n+elo(p),0)/t.length:null),rated=mean[0]!==null&&mean[1]!==null&&!finished&&m.status!=='cancelled';
    const lead=i=>{const id=room.veto?.[`captain${i+1}`]||teams[i].slice().sort((a,b)=>elo(b)-elo(a))[0]?.user_id;return id?`<span class="avatar room-face">${avatarInner(people[id]||{id},true)}</span>`:'<span class="avatar room-face"></span>';};
    const stakes=i=>rated?`<small class="stakes"><b class="is-up">+${stake(mean[i],mean[1-i])}</b> <b class="is-down">−${stake(mean[1-i],mean[i])}</b> <span>ELO</span></small>`:'';
    setHtml('#roomHead',`${map?mapImage(map):''}<div class="room-side">${lead(0)}<span>TEAM 1${sideBadge(room.side,1)}</span><strong>${scored?m.team1_score:average(teams[0])??'—'}</strong>${scored?'':'<small>AVG ELO</small>'}${stakes(0)}</div><div class="room-status"><span class="tag ${live?'tag-live':''}">${status}</span><h2>${map?escapeHtml(map.name).toUpperCase():'COMPETITIVE 5V5'}</h2>${finished||m.status==='cancelled'?'':`<p><span>TIME IN ROOM</span> <b id="roomElapsed">${clock(Date.now()-Date.parse(m.created_at))}</b></p>`}</div><div class="room-side">${lead(1)}<span>TEAM 2${sideBadge(room.side,2)}</span><strong>${scored?m.team2_score:average(teams[1])??'—'}</strong>${scored?'':'<small>AVG ELO</small>'}${stakes(1)}</div>`);
    teams.forEach((team,i)=>{
      const cap=room.veto?.[`captain${i+1}`],sorted=team.slice().sort((a,b)=>Number(b.user_id===cap)-Number(a.user_id===cap)||elo(b)-elo(a)||(a.user_id<b.user_id?-1:1));
      setHtml(`#roomTeam${i+1}`,`<div class="panel-head"><h3>TEAM ${i+1}</h3><span class="tag">${team.length}/5</span></div>`+sorted.map((p,n)=>{
        const who=people[p.user_id]||{id:p.user_id},a=room.accepts.find(x=>x.user_id===p.user_id)?.status,ready=a==='accepted'||live||finished,declined=a==='declined';
        return `<div class="team-row ${p.user_id===currentUser.id?'is-me':''} ${live||finished?'':declined?'says-no':ready?'says-ready':''}"><span class="avatar">${avatarInner(who)}</span><span class="team-name">${nameLink(who)}<small>${n===0?`<b>${cap?'CAPTAIN':'TEAM LEADER'}</b>`:''}<span>${elo(p).toLocaleString('en-US')} ELO</span></small>${!finished&&scouts[m.id]?.data?formHtml(scouts[m.id].data[p.user_id]?.form||[]):''}</span>${levelBadge(elo(p))}<em class="${declined?'is-no':ready?'is-ready':''}">${finished&&p.kills!=null?`${p.kills}/${p.deaths??0}/${p.assists??0}`:declined?'DECLINED':ready?'READY':'WAITING'}</em>${finished&&room.isPlayer&&room.result?.status==='final'?commendButton(m.id,p.user_id):''}</div>`;
      }).join('')+Array.from({length:Math.max(0,5-team.length)},()=>'<div class="team-row is-empty"><span class="avatar"></span><span class="team-name">EMPTY SLOT</span></div>').join(''));
    });
    const s=voteState();
    const v=room.veto,turnCaptain=v?.turn?(v.turn===1?v.captain1:v.captain2):null,myTurn=turnCaptain===currentUser.id;
    setHtml('[data-map-pool="room"]',v?vetoHtml(v,myTurn&&live):mapCardsHtml({mode:'room',votes:room.votes,people,myId:currentUser.id,picked:map,open:s.open&&!voteBusy}));
    $('#voteTitle').textContent=v?'MAP VETO':'MAP VOTE';$('.room-centre>.panel').classList.toggle('is-my-turn',Boolean(myTurn));$('.room-centre>.panel').classList.toggle('has-map',Boolean(map));
    $('#voteMessage').classList.toggle('is-error',Boolean(voteError||(!room.veto&&room.voteLoadError)));
    const text=voteError||(v?'':room.voteLoadError)||(v?.turn?(myTurn?'YOUR TURN: choose a map to BAN.':v.turn===1?'Team 1 captain is banning a map…':'Team 2 captain is banning a map…'):m.map_name?'The map has been selected.':finished||m.status==='cancelled'?'No map was recorded for this match.':!votesInstalled?'Map voting is not installed yet. The site owner needs to add the votes table to the database.':!live?'Voting opens after all 10 players accept.':!room.isPlayer?'Only players in this match can vote.':s.open?(s.mine?'Your vote is in. You can change it until the timer ends.':'Choose a map. A 60-second timer starts with the first vote.'):'Voting is closed. Confirming the result…');
    if($('#voteMessage').dataset.source!==text){$('#voteMessage').dataset.source=text;$('#voteMessage').textContent=text;}
    setHtml('#roomInfo',[['MATCH ID',`<code>${escapeHtml(m.id.slice(0,8))}</code>`],['MODE','5 vs 5'],['REGION',escapeHtml(m.region||'—')],['MAP',map?escapeHtml(map.name):'—'],['PLAYERS',`${players.length} / 10`],['CREATED',escapeHtml(new Date(m.created_at).toLocaleString(document.documentElement.lang||'en',{dateStyle:'medium',timeStyle:'short'}))]].map(([k,v])=>`<div><dt>${k}</dt><dd>${v}</dd></div>`).join(''));
    const box=$('#matchChatMessages'),atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<40;
    setHtml(box,room.chatError?note(`Could not load chat: ${room.chatError}`):!room.isPlayer?note('Match chat is visible to players in this match.'):room.messages.length?room.messages.map(x=>`<div class="chat-line"><strong>${escapeHtml(playerLabel(people[x.sender_id]))}</strong><span>${escapeHtml(x.body)}</span><small>${new Date(x.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small></div>`).join(''):note('No messages yet. Say hello to your match.'));
    if(atEnd)box.scrollTop=box.scrollHeight;
    $('#matchChatForm').hidden=!room.isPlayer;
    if(finished&&room.isPlayer&&room.result?.status==='final'&&!commended[m.id])loadCommends(m.id).then(()=>{if(room)renderRoom();}).catch(console.error);
    const before=!finished&&m.status!=='cancelled'&&players.length===10;if(before)loadScout(m.id,players.map(p=>p.user_id),'5v5',()=>{if(room?.match.id===m.id)renderRoom();}).catch(console.error);
    const sc=before?scoutHtml(scouts[m.id]?.data,teams.map(t=>t.slice().sort((a,b)=>elo(b)-elo(a)).map(p=>p.user_id)),people,mean,['TEAM 1','TEAM 2']):'';setHtml('#roomScout',sc);$('#roomScout').hidden=!sc;
    renderSide('#roomSide',room.side,m.id,['TEAM 1','TEAM 2'],live);
    renderCode();renderVoice();
    renderResult();
    if(resultState){const rs=resultState();syncPane('lobbyRoom',m.id,finished||rs.canSubmit,room.messages.filter(x=>x.sender_id!==currentUser.id).length);}
    tickTimerOnly();
  }
  function tickTimerOnly(){const s=voteState(),t=$('#voteTimer'),v=vetoLeft();if(t){t.textContent=v!==null?clock(v+999):s.open&&s.left!==null?clock(s.left+999):'';t.hidden=!t.textContent;}}
  $('[data-map-pool="room"]')?.addEventListener('click',async e=>{
    const card=e.target.closest('[data-map]');if(!card||card.disabled||!room||voteBusy||!(room.veto?.turn||voteState().open))return;
    const run=roomRun;voteBusy=true;voteError='';
    try{
      if(room.veto){
        const {error}=await supabaseClient.rpc('veto_map',{p_match_id:roomId,p_map_name:card.dataset.map});
        if(error)voteError=error.message;else tellRoom();return;
      }
      const {error}=await supabaseClient.rpc('cast_map_vote',{p_match_id:roomId,p_map_name:card.dataset.map});
      if(votesMissing(error))votesInstalled=false;else if(error)voteError=`Could not save your vote: ${error.message}`;
    }finally{voteBusy=false;if(run===roomRun)await loadRoom();}
  });
  $('#matchChatForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const input=$('#matchChatInput'),body=input.value.trim();if(!body||!room?.isPlayer)return;
    const button=$('button',e.currentTarget);button.disabled=true;
    try{const {error}=await supabaseClient.from('match_chat_messages').insert({match_id:roomId,sender_id:currentUser.id,body});if(error)throw error;input.value='';await loadRoom();}
    catch(error){alert(error.message);}finally{button.disabled=false;}
  });
  async function loadAcceptProgress(matchId){
    if(acceptCount!==null){
      const n=acceptCount;setHtml('#acceptProgress',`<div>${Array.from({length:10},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</div><span>${n} / 10</span>`);$('#acceptProgress').hidden=false;return;
    }
    const {data,error}=await supabaseClient.from('match_acceptances').select('user_id,status').eq('match_id',matchId);
    const box=$('#acceptProgress');if(!box||activeQueueMatchId!==matchId||queueCard?.dataset.state!=='found')return;
    if(error||!data?.length){box.hidden=true;return;}
    const n=data.filter(x=>x.status==='accepted').length;
    setHtml(box,`<div>${Array.from({length:10},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</div><span>${n} / 10</span>`);box.hidden=false;
  }

  // ---------- Match screenshots, automatic ELO, bans and reports ----------
  // Every decision (8 matching answers, ELO, bans) is made in the database.
  let resultsInstalled=true,resultRun=0,claimChoice=null,claimFile=null,claimBusy=false,claimError='',activeBan=null,banTimer=null;
  const RESULT_OPEN_MS=15*60000,RESULT_NEEDED=8,resultsMissing=e=>['42P01','PGRST205','PGRST202','42883'].includes(e?.code);
  const NOT_INSTALLED='Match results are not installed yet. The site owner needs to run the database file.';
  let resultCache={};
  // Winners of finished matches, used for history and statistics.
  async function loadResultWinners(ids){
    if(!resultsInstalled||!ids.length)return;
    for(let i=0;i<ids.length;i+=100){
      const {data,error}=await supabaseClient.from('match_results').select('match_id,status,winner_team').in('match_id',ids.slice(i,i+100));
      if(error){if(resultsMissing(error))resultsInstalled=false;else console.error('Match results:',error);return;}
      (data||[]).forEach(r=>{resultCache[r.match_id]=r;});
    }
  }
  async function loadRoomResult(id){
    if(!resultsInstalled)return {};
    const [r,c]=await Promise.all([supabaseClient.from('match_results').select('status,winner_team,elo_change,deadline').eq('match_id',id).maybeSingle(),
      supabaseClient.from('match_result_claims').select('user_id,won,created_at').eq('match_id',id)]);
    const error=r.error||c.error;
    if(resultsMissing(error)){resultsInstalled=false;return {};}
    if(error)throw error;
    if(r.data?.status==='final')resultCache[id]={match_id:id,...r.data};
    if(r.data?.deadline&&Date.parse(r.data.deadline)<=Date.now()&&(r.data.status==='open'||!room?.result))supabaseClient.rpc('refresh_match_result',{p_match_id:id}).then(x=>x.error&&console.error('Result refresh:',x.error));
    return {result:r.data,claims:c.data||[]};
  }
  function resultState(){
    const m=room.match,r=room.result,mine=(room.claims||[]).find(c=>c.user_id===currentUser.id),opens=Date.parse(m.created_at)+RESULT_OPEN_MS-Date.now();
    const left=r?.deadline?Date.parse(r.deadline)-Date.now():null;
    return {r,mine,opens,left,canSubmit:resultsInstalled&&room.isPlayer&&!mine&&m.status!=='cancelled'&&(m.status==='live'||isFinished(m))&&opens<=0&&r?.status!=='void'&&(left===null?!isFinished(m):left>0)};
  }
  function renderResult(){
    const box=$('#resultPanel');if(!box||!room)return;
    const s=resultState(),{r}=s,m=room.match,claims=room.claims||[],live=m.status==='live'||isFinished(m);
    box.hidden=!live;if(!live)return;
    // Once screenshots are open the panel moves to the top of the room, above the teams.
    const before=s.opens<=0?$('#roomHead'):$('.room-grid');if(box.previousElementSibling!==before)before.after(box);
    const n=claims.length,total=room.players.length||10,me=room.players.find(p=>p.user_id===currentUser.id);
    const won=r?.status==='final'&&me?Number(me.team_number)===r.winner_team:null,change=me?.elo_after!=null&&me?.elo_before!=null?me.elo_after-me.elo_before:null;
    if(me&&won===null)sawOpen=m.id;
    else if(me&&sawOpen===m.id&&change!==null){sawOpen=null;loadLadder().catch(console.error);showOutcome({won,from:me.elo_before,to:me.elo_after,map:mapInfo(m.map_name)?.name,label:'5V5 MATCH',id:m.id});}
    const text=!resultsInstalled?NOT_INSTALLED:claimError?claimError
      :r?.status==='final'?(won===null?'The result is confirmed and ELO has been updated.':won?'Victory confirmed. Your ELO has been updated.':'Defeat confirmed. Your ELO has been updated.')
      :r?.status==='void'?'This match was cancelled by staff. ELO did not change.'
      :r?.status==='review'?'The answers did not match or were not complete. Staff will check the screenshots.'
      :s.opens>0?'Screenshots open 15 minutes after the match starts.'
      :s.mine?'Your screenshot is saved. Waiting for the other players.'
      :!room.isPlayer?'Only players in this match can submit a result.'
      :'When the match is over, choose WIN or LOSE and upload your scoreboard screenshot.';
    setHtml('#resultStatus',`${r?.status==='final'?`<strong class="result-big ${won===false?'is-loss':'is-win'}">${won===null?`TEAM ${r.winner_team} WON`:won?'VICTORY':'DEFEAT'}${change===null?'':` <span>${signedNumber(change)} ELO</span>`}</strong>`:''}<div class="accept-progress"><div>${Array.from({length:total},(_,i)=>`<i class="${i<n?'on':''}"></i>`).join('')}</div><span>${n} / ${total}</span></div><div class="claim-players">${room.players.map(p=>`<span class="${claims.some(c=>c.user_id===p.user_id)?'is-done':''}" title="${escapeHtml(playerLabel(room.people[p.user_id]))}"><span class="avatar avatar-s">${avatarInner(room.people[p.user_id])}</span></span>`).join('')}</div>`);
    const msg=$('#resultMessage');if(msg.dataset.source!==text){msg.dataset.source=text;msg.textContent=text;}
    msg.classList.toggle('is-error',Boolean(claimError));
    $('#resultForm').hidden=!s.canSubmit;
    $$('#resultForm [data-claim]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.claim===claimChoice));b.disabled=claimBusy;});
    const send=$('#submitResult');send.disabled=claimBusy||!claimChoice||!claimFile;
    const label=claimBusy?'UPLOADING…':'SUBMIT RESULT';if(send.dataset.source!==label){send.dataset.source=label;send.textContent=label;}
    tickResult();
  }
  function tickResult(){
    const t=$('#resultTimer');if(!t||!room)return;
    const s=resultState(),ms=s.r?.status==='final'&&s.mine?null:s.opens>0?s.opens:s.left>0?s.left:null;
    t.textContent=ms===null?'':clock(ms+999);t.hidden=!t.textContent;
    if($('#resultForm').hidden===s.canSubmit)renderResult();
  }
  function resetClaim(){
    claimChoice=claimFile=null;claimError='';
    const input=$('#scoreboardUpload');if(input)input.value='';
    $$('#screenshotPreview img').forEach(i=>URL.revokeObjectURL(i.src));if($('#screenshotPreview'))$('#screenshotPreview').innerHTML='';
  }
  $('#resultForm')?.addEventListener('click',e=>{const b=e.target.closest('[data-claim]');if(!b||claimBusy)return;claimChoice=b.dataset.claim;claimError='';renderResult();});
  $('#scoreboardUpload')?.addEventListener('change',e=>{
    const file=e.target.files?.[0],box=$('#screenshotPreview');box.innerHTML='';claimFile=null;claimError='';
    if(file){
      if(!['image/png','image/jpeg','image/webp'].includes(file.type))claimError='Use a PNG, JPG or WEBP picture.';
      else if(file.size>8*1024*1024)claimError='The picture is too large. The limit is 8 MB.';
      else{claimFile=file;const img=document.createElement('img');img.src=URL.createObjectURL(file);img.alt='Selected scoreboard screenshot';box.append(img);}
    }
    renderResult();
  });
  $('#resultForm')?.addEventListener('submit',async e=>{
    e.preventDefault();if(claimBusy||!claimChoice||!claimFile||!room)return;
    const kd=readKd('match');if(badKd(kd)){claimError='Kills and deaths must be from 0 to 150.';renderResult();return;}
    const id=roomId,run=roomRun,ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[claimFile.type];
    claimBusy=true;claimError='';renderResult();
    try{
      const path=`${id}/${currentUser.id}-${Date.now()}.${ext}`;
      const up=await supabaseClient.storage.from('match-screenshots').upload(path,claimFile,{contentType:claimFile.type,upsert:false});
      if(up.error)throw up.error;
      const {error}=await supabaseClient.rpc('submit_match_result',{p_match_id:id,p_won:claimChoice==='win',p_storage_path:path});
      if(error)throw error;
      resetClaim();myStatsAt=0;sendPushes();await saveKd(id,kd,'match');
    }catch(error){console.error('Match result:',error);claimError=`Could not submit: ${error.message}`;}
    finally{claimBusy=false;if(run===roomRun){await loadRoom();if(room)renderResult();refreshMe().catch(console.error);}}
  });

  // Bans
  async function loadMyBan(){
    if(!currentUser||!resultsInstalled)return null;
    const id=currentUser.id,{data,error}=await supabaseClient.rpc('my_active_ban');
    if(sessionUserId!==id)return null;
    if(error){if(resultsMissing(error))resultsInstalled=false;else console.error('Ban check:',error);return null;}
    activeBan=data?{...data,until:data.ends_at?Date.now()+Number(data.seconds_left)*1000:null}:null;
    renderBan();return activeBan;
  }
  function renderBan(){
    const box=$('#banNotice');if(!box)return;
    clearInterval(banTimer);
    if(activeBan?.until&&activeBan.until<=Date.now())activeBan=null;
    box.hidden=!activeBan;
    if(!activeBan){if(!queueActive&&queueButton?.dataset.banned){delete queueButton.dataset.banned;setQueueButton('JOIN QUEUE',false);}return;}
    const forever=!activeBan.until;
    setHtml(box,`<strong>${forever?'PERMANENT BAN':'MATCHMAKING BAN'}</strong><p>${activeBan.kind==='no_screenshot'?'You did not upload a match screenshot in time.':activeBan.kind==='no_accept'?'You did not accept a match.':`<span>Reason:</span> <span class="user-text">${escapeHtml(activeBan.reason)}</span>`}</p>${forever?'':'<b id="banClock"></b>'}`);
    if(!queueActive&&queueButton){queueButton.dataset.banned='1';setQueueButton('BANNED',true);}
    if(!forever){const tick=()=>{if(!activeBan||activeBan.until<=Date.now())renderBan();else if($('#banClock'))$('#banClock').textContent=clock(activeBan.until-Date.now()+999);};tick();banTimer=setInterval(tick,1000);}
  }

  // Reports
  function reportFormHtml(id){return `<form class="report-form" data-report-player="${escapeHtml(id)}"><label>REASON<select name="reason"><option value="cheating">Cheating</option><option value="abuse">Abusive behaviour</option><option value="other">Other</option></select></label><label>WHAT HAPPENED?<textarea name="details" rows="3" minlength="10" maxlength="1000" required></textarea></label><div class="social-actions"><button class="btn btn-primary social-small" type="submit">SEND REPORT</button></div><p class="dash-note" aria-live="polite"></p></form>`;}
  document.addEventListener('click',e=>{const b=e.target.closest('[data-open-report]');if(!b)return;const f=$('#playerPage .report-form');if(f)f.hidden=!f.hidden;});
  document.addEventListener('submit',async e=>{
    const f=e.target.closest('.report-form');if(!f)return;
    e.preventDefault();const button=$('button',f),msg=$('.dash-note',f);button.disabled=true;
    const {error}=await supabaseClient.from('player_reports').insert({reporter_id:currentUser.id,reported_user_id:f.dataset.reportPlayer,reason:f.elements.reason.value,details:f.elements.details.value.trim()});
    button.disabled=false;msg.classList.toggle('is-error',Boolean(error));
    msg.textContent=error?`Could not send the report: ${error.message}`:'Report sent. Staff will check it.';
    if(error)console.error('Report:',error);else f.elements.details.value='';
  });

  // Staff tools: matches to decide, reports and bans
  const canModerate=()=>['server_leader','staff','support'].includes(currentRole);
  async function loadStaffTools(){
    const box=$('#staffTools');if(!box)return;box.hidden=!canModerate();if(box.hidden)return;
    const id=currentUser.id,{data,error}=await supabaseClient.rpc('staff_overview');
    if(sessionUserId!==id)return;
    if(error){if(resultsMissing(error))resultsInstalled=false;['#staffMatches','#staffReports','#staffBans'].forEach(x=>setHtml(x,note(resultsMissing(error)?NOT_INSTALLED:`Could not load: ${error.message}`)));return;}
    const ids=[...data.matches.flatMap(m=>(m.players||[]).map(p=>p.user_id)),...data.reports.flatMap(r=>[r.reporter_id,r.reported_user_id]),...data.bans.flatMap(b=>[b.user_id,b.created_by])];
    const people=Object.fromEntries((await getProfiles(ids)).map(p=>[p.id,p])),who=x=>nameLink(people[x]||{id:x}),when=t=>escapeHtml(new Date(t).toLocaleString(document.documentElement.lang||'en',{dateStyle:'medium',timeStyle:'short'}));
    const paths=data.matches.flatMap(m=>(m.players||[]).map(p=>p.path).filter(Boolean)),urls={};
    if(paths.length){const r=await supabaseClient.storage.from('match-screenshots').createSignedUrls(paths,3600);if(r.error)console.error('Screenshots:',r.error);(r.data||[]).forEach(x=>{if(x.signedUrl)urls[x.path]=x.signedUrl;});}
    if(sessionUserId!==id)return;
    setHtml('#staffMatches',data.matches.length?data.matches.map(m=>`<article class="review"><div class="panel-head"><strong>MATCH <code>${escapeHtml(m.match_id.slice(0,8))}</code></strong><button type="button" class="link-button" data-open-match="${escapeHtml(m.match_id)}">OPEN ROOM</button></div><div class="review-teams">${[1,2].map(t=>`<div><h4>TEAM ${t}</h4>${(m.players||[]).filter(p=>p.team===t).map(p=>`<div class="review-player">${urls[p.path]?`<a href="${escapeHtml(urls[p.path])}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(urls[p.path])}" alt="Screenshot" loading="lazy"></a>`:'<span class="no-shot">—</span>'}<span>${who(p.user_id)}<small>${p.won===null?'NO SCREENSHOT':p.won?'WIN':'LOSE'}</small></span></div>`).join('')}</div>`).join('')}</div><div class="social-actions"><button type="button" class="btn btn-primary social-small" data-decide="1" data-match="${escapeHtml(m.match_id)}">TEAM 1 WON</button><button type="button" class="btn btn-primary social-small" data-decide="2" data-match="${escapeHtml(m.match_id)}">TEAM 2 WON</button><button type="button" class="btn btn-ghost social-small" data-decide="0" data-match="${escapeHtml(m.match_id)}">CANCEL MATCH</button></div></article>`).join(''):note('No matches are waiting for a decision.'));
    loadStaffDuels(id).catch(console.error);
    const reasons={cheating:'Cheating',abuse:'Abusive behaviour',other:'Other'};
    setHtml('#staffReports',data.reports.length?data.reports.map(r=>`<article class="review"><div class="panel-head"><span>${who(r.reported_user_id)} <span class="tag">${escapeHtml(reasons[r.reason]||r.reason)}</span></span><small>${when(r.created_at)}</small></div><p class="user-text">${escapeHtml(r.details||'')}</p><small class="reported-by"><span>Reported by</span> ${who(r.reporter_id)}</small><div class="social-actions"><button type="button" class="btn btn-danger social-small" data-ban="${escapeHtml(r.reported_user_id)}" data-report="${escapeHtml(r.id)}">PERMANENT BAN</button><button type="button" class="btn btn-ghost social-small" data-dismiss="${escapeHtml(r.id)}">DISMISS</button></div></article>`).join(''):note('No open reports.'));
    setHtml('#staffBans',data.bans.length?data.bans.map(b=>`<div class="social-row"><div class="avatar">${avatarInner(people[b.user_id])}</div><div class="social-player"><strong>${who(b.user_id)}</strong><small class="${b.kind==='cheating'?'user-text':''}">${escapeHtml(b.reason)}</small><small>${b.ends_at?`<span>Until</span> ${when(b.ends_at)}`:'<b>PERMANENT</b>'}</small></div>${currentRole==='server_leader'?`<button type="button" class="btn btn-ghost social-small" data-lift="${escapeHtml(b.id)}">REMOVE BAN</button>`:''}</div>`).join(''):note('No active bans.'));
  }
  async function staffAction(button,name,args){
    button.disabled=true;const {error}=await supabaseClient.rpc(name,args);button.disabled=false;
    setSocialMessage('#staffMessage',error?`Could not save: ${error.message}`:'Saved.',Boolean(error));
    if(error)console.error('Staff action:',error);else sendPushes();
    await loadStaffTools();
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('[data-decide],[data-ban],[data-dismiss],[data-lift]');if(!b||b.disabled||!canModerate())return;
    if(b.dataset.decide){const t=Number(b.dataset.decide);if(confirm(t?`Team ${t} won? ELO will change for all players.`:'Cancel this match without changing ELO?'))staffAction(b,'decide_match',{p_match_id:b.dataset.match,p_winner:t||null});}
    else if(b.dataset.ban){const reason=prompt('Permanent ban. Write the reason (the player will see it):');if(reason?.trim())staffAction(b,'ban_player',{p_user_id:b.dataset.ban,p_reason:reason.trim(),p_report_id:b.dataset.report||null});}
    else if(b.dataset.dismiss)staffAction(b,'dismiss_report',{p_report_id:b.dataset.dismiss});
    else if(confirm('Remove this ban?'))staffAction(b,'lift_ban',{p_penalty_id:b.dataset.lift});
  });

  // ---------- 1v1 duels (duel.sql). Duel ELO is separate from 5v5 ELO. ----------
  // Pairing, veto, results and ELO are decided in the database.
  let duel=null,duelsInstalled=true,duelTimer=null,duelRun=0,duelSeq=0,duelLoading=false,duelBusy=false,duelPeople={},duelOpened=null,duelPrompted=null,duelRated=null,duelClaim=null,duelFile=null,duelError='',duelRanking=[];
  // Lobby code sections. Change false to true to show the section again.
  const SHOW_DUEL_CODE=false, SHOW_MATCH_CODE=true;
  const DUEL_SQL_MISSING='1v1 duels are not installed yet. The site owner needs to run duel.sql.';
  const duelLine=r=>duelsInstalled&&r?`<p class="rank-line"><span>1V1 ELO</span> <b>${Number(r.elo).toLocaleString('en-US')}</b> <span>${r.wins}W ${r.losses}L</span></p>`:'';
  async function loadDuelRating(id){
    if(!duelsInstalled)return null;
    const {data,error}=await supabaseClient.from('duel_ratings').select('elo,wins,losses').eq('user_id',id).maybeSingle();
    return error?null:data||{elo:1000,wins:0,losses:0};
  }
  function resetDuel(){
    duelRun++;clearTimeout(duelTimer);duel=null;duelsInstalled=true;duelLoading=duelBusy=false;duelPeople={};duelOpened=duelPrompted=duelRated=null;duelRanking=[];resetDuelClaim();
    if($('#duelWindow'))$('#duelWindow').hidden=true;closeOutcome();sawOpen=null;duelChat=[];myCover=null;['#duelHead','#duelMaps','#duelHistory','#duelPlayers','#duelRanking','#staffDuels'].forEach(x=>setHtml(x,''));
  }
  const duelActive=()=>['accepting','live'].includes(duel?.duel?.status);
  async function loadDuel(){
    if(!currentUser||!duelsInstalled||duelLoading)return;
    clearTimeout(duelTimer);duelLoading=true;const run=duelRun,seq=++duelSeq,at=Date.now();
    try{await readDuel(run,seq,at);}
    catch(error){console.error('Duel:',error);}
    if(run!==duelRun||seq!==duelSeq)return;
    duelLoading=false;if(!duelsInstalled)return;
    const open=!$('[data-view="duel"]').hidden;
    clearTimeout(duelTimer);duelTimer=setTimeout(loadDuel,duelActive()||duel?.since?2000:open?5000:document.visibilityState==='visible'?10000:30000);
  }
  async function readDuel(run,seq,at){
    const {data,error}=await supabaseClient.rpc('duel_state');
    if(run!==duelRun||seq!==duelSeq)return;
    if(votesMissing(error)){duelsInstalled=false;renderDuel();return;}
    if(error)console.error('Duel:',error);
    else if(data?.me){
      if(data.notify?.length){data.notify.forEach(id=>{if(id!==currentUser.id)tellPlayer(id);});sendPushes();}
      const d=data.duel,now=Date.now(),until=x=>x==null?null:now+Number(x)*1000;
      if(d)Object.assign(d,{acceptUntil:until(d.accept_left),turnUntil:until(d.turn_left),opensAt:until(d.result_open),resultUntil:until(d.result_left)});
      if(d?.map){d.side=await loadSide(d.id);if(run!==duelRun||seq!==duelSeq)return;}
      if(d&&['live','review','completed'].includes(d.status)){await loadDuelChat(d.id);if(run!==duelRun||seq!==duelSeq)return;}
      const newRating=JSON.stringify(data.me)!==JSON.stringify(duel?.me);
      duel={...data,since:data.searching==null?null:at-Number(data.searching)*1000};
      const need=[d?.player1,d?.player2,...(data.history||[]).map(h=>h.opponent)].filter(x=>x&&!duelPeople[x]);
      if(need.length){const p=await getProfiles(need);if(run!==duelRun||seq!==duelSeq)return;p.forEach(x=>{duelPeople[x.id]=x;});}
      if(d?.status==='live'&&duelOpened!==d.id){duelOpened=d.id;resetDuelClaim();goView('duel');}
      if(d?.status==='completed'&&duelRated!==d.id){
        duelRated=d.id;loadDuelRanking().catch(console.error);loadLadder().catch(console.error);
        if(duelOpened===d.id&&d.winner){
          const first=d.player1===currentUser.id,won=d.winner===currentUser.id,to=first?d.elo1:d.elo2;
          showOutcome({won,to,from:won?to-d.elo_change:to+d.elo_change,rated:d.elo_change>0,map:mapInfo(d.map)?.name,label:'1V1 DUEL',rival:first?d.player2:d.player1,id:d.id});
        }
      }
      if(newRating)renderMe();
      renderDuel();
    }
  }
  async function duelCall(name,args={}){
    if(duelBusy)return false;
    if(!duelsInstalled){duelSay(DUEL_SQL_MISSING,true);return false;}
    duelBusy=true;duelSay('');renderDuel();const run=duelRun;
    const {data,error}=await supabaseClient.rpc(name,args);
    if(run!==duelRun)return false;
    duelBusy=false;
    if(error){if(votesMissing(error))duelsInstalled=false;duelSay(votesMissing(error)?DUEL_SQL_MISSING:error.message,true);renderDuel();return false;}
    const rival=duel?.duel&&(duel.duel.player1===currentUser.id?duel.duel.player2:duel.duel.player1);
    [...new Set([...(data?.notify||[]),...(duelActive()?[rival]:[])])].forEach(id=>{if(id&&id!==currentUser.id)tellPlayer(id);});
    if(['find_duel','challenge_duel','submit_duel_result'].includes(name))sendPushes();
    duelLoading=false;await loadDuel();return true;
  }
  function duelSay(text,bad=false){['#duelMessage','#duelWindowMessage','#duelRoomMessage'].forEach(x=>setSocialMessage(x,text,bad));}
  const duelName=id=>escapeHtml(playerLabel(duelPeople[id]||{id}));
  function renderDuel(){
    const button=$('#findDuel');if(!button)return;
    const d=duel?.duel,me=currentUser?.id,active=duelActive(),searching=Boolean(duel?.since)&&!active;
    $('#duelMissing').hidden=duelsInstalled;button.disabled=duelBusy||active||!duelsInstalled;
    const label=searching?'CANCEL SEARCH':'FIND DUEL';if(button.dataset.source!==label){button.dataset.source=label;button.textContent=label;}
    button.classList.toggle('btn-primary',!searching);button.classList.toggle('btn-ghost',searching);$('#duelHome').classList.toggle('is-searching',searching);if(searching&&myProfile)setHtml('#duelMe',avatarInner(myProfile,true));renderSearchPill();
    const r=duel?.me;setHtml('#duelRating',r?`<div class="elo-block">${levelBadge(r.elo)}<div><strong>${Number(r.elo).toLocaleString('en-US')} <small>1V1 ELO</small></strong><small>${r.wins}W ${r.losses}L</small></div></div>`:'');
    $('#duelNav').classList.toggle('nav-live',active);$('#duelTab').classList.toggle('is-live',active);
    setHtml('#duelHistory',duel?.history?.length?duel.history.map(h=>`<div class="mini-row is-link" data-open-game="${escapeHtml(h.id)}"><strong class="${h.won?'is-up':'is-down'}">${h.won?'WIN':'LOSS'}</strong>${nameLink(duelPeople[h.opponent]||{id:h.opponent})}<span class="duel-map">${escapeHtml(h.map_name||'')}</span><strong>${h.elo_change?signedNumber(h.won?h.elo_change:-h.elo_change):'0'}</strong></div>`).join(''):note('No duels yet.'));
    // Accept window
    const wait=d?.status==='accepting',answered=wait&&d.accepted.includes(me),box=$('#duelWindow');box.hidden=!wait;
    if(wait){
      const rival=d.player1===me?d.player2:d.player1,challenge=d.kind==='challenge';
      const title=challenge&&!answered?'DUEL CHALLENGE':challenge?'CHALLENGE SENT':'DUEL FOUND';if($('#duelWindowTitle').dataset.source!==title){$('#duelWindowTitle').dataset.source=title;$('#duelWindowTitle').textContent=title;}
      setHtml('#duelRival',`<div class="avatar avatar-l">${avatarInner(duelPeople[rival])}</div><strong class="user-text">${duelName(rival)}</strong>${levelBadge(d.player1===rival?d.elo1:d.elo2)}<span>${d.player1===rival?d.elo1:d.elo2} ELO</span>`);
      $('#acceptDuel').hidden=answered;$('#acceptDuel').disabled=$('#declineDuel').disabled=duelBusy;
      const no=answered?'CANCEL':'DECLINE';if($('#declineDuel').dataset.source!==no){$('#declineDuel').dataset.source=no;$('#declineDuel').textContent=no;}
      $('#duelWaiting').hidden=!answered;
      if(duelPrompted!==d.id){duelPrompted=d.id;if(!answered)announceMatch();}
    }else if(document.title.startsWith('●')&&$('#acceptWindow').hidden)document.title=pageTitleText;
    // Duel room
    const show=d&&d.status!=='accepting'&&d.status!=='cancelled';$('#duelRoom').hidden=!show;$('#duelHome').classList.toggle('is-compact',Boolean(show&&active));
    if(show){
      const live=d.status==='live',map=mapInfo(d.map),turnId=d.turn?(d.turn===1?d.player1:d.player2):null,mine=live&&turnId===me;
      const side=(id,elo,other)=>`<div class="vs-side ${d.winner?d.winner===id?'is-winner':'is-out':''}">${d.winner===id?'<b class="winner-tag">WINNER</b>':''}<span class="avatar vs-avatar">${avatarInner(duelPeople[id],true)}</span>${nameLink(duelPeople[id]||{id})}<span class="vs-elo">${levelBadge(elo)}<b>${Number(elo).toLocaleString('en-US')}</b> <span>1V1 ELO</span></span><span class="vs-line">${sideBadge(d.side,id===d.player1?1:2)}${live?d.rated?`<span class="stakes"><b class="is-up">+${stake(elo,other)}</b> <b class="is-down">−${stake(other,elo)}</b> <span>ELO</span></span>`:'<span>NO ELO</span>':''}</span></div>`;
      const status=live?(d.map?'DUEL LIVE':'MAP VETO'):d.status==='review'?'STAFF REVIEW':'DUEL FINISHED';
      const me1=d.player1===me||d.player2!==me,left=me1?side(d.player1,d.elo1,d.elo2):side(d.player2,d.elo2,d.elo1),right=me1?side(d.player2,d.elo2,d.elo1):side(d.player1,d.elo1,d.elo2);
      if(live&&vsShown!==d.id){vsShown=d.id;if(duelPrompted===d.id&&!d.map){const x=(id,elo,m)=>({p:duelPeople[id]||{id},name:duelPeople[id]?playerLabel(duelPeople[id]):'PLAYER',elo:Number(elo),map:m});const l=x(d.player1,d.elo1,MAPS[2]),r=x(d.player2,d.elo2,MAPS[1]);if(me1)showVs(l,r,'1V1 DUEL');else showVs({...r,map:MAPS[2]},{...l,map:MAPS[1]},'1V1 DUEL');}}
      setHtml('#duelHead',`${map?mapImage(map):''}${left}<div class="vs-mid"><span class="tag ${live?'tag-live':''}">${status}</span><b class="vs-word" aria-hidden="true">VS</b>${map?`<h2>${escapeHtml(map.name).toUpperCase()}</h2>`:''}</div>${right}`);
      if(live)loadScout(d.id,[d.player1,d.player2],'1v1',()=>{if(duel?.duel?.id===d.id)renderDuel();}).catch(console.error);
      {const p=[d.player1,d.player2],e=[d.elo1,d.elo2],o=me1?[0,1]:[1,0],sc=live?scoutHtml(scouts[d.id]?.data,o.map(i=>[p[i]]),duelPeople,o.map(i=>Number(e[i]))):'';setHtml('#duelScout',sc);$('#duelScout').hidden=!sc;}
      renderDuelChat();
      const again=$('#duelRematch'),rival=me1?d.player2:d.player1;again.hidden=d.status!=='completed';again.dataset.challenge=rival;again.disabled=duelBusy;
      if(d.status==='completed'&&d.winner&&!commended[d.id])loadCommends(d.id).then(()=>renderDuel()).catch(console.error);setHtml('#duelCommend',d.status==='completed'&&d.winner?commendButton(d.id,rival):'');
      $('#duelVeto').hidden=!live;$('#duelVeto').classList.toggle('is-my-turn',mine);$('#duelVeto').classList.toggle('has-map',Boolean(map));
      setHtml('#duelMaps',vetoHtml({bans:d.bans,map:d.map},mine&&!duelBusy,b=>`<span class="user-text">${duelName(b.team===1?d.player1:d.player2)}</span>`));
      const vt=mine?'YOUR TURN: choose a map to BAN.':d.turn?'Your opponent is banning a map…':'Play this map in RE:STRIKE, then send your screenshot here.';if($('#duelVetoText').dataset.source!==vt){$('#duelVetoText').dataset.source=vt;$('#duelVetoText').textContent=vt;}
      renderSide('#duelSide',d.side,d.id,[duelName(d.player1),duelName(d.player2)],live,d.player2===me?2:1);
      $('#duelCode').hidden=!(SHOW_DUEL_CODE&&live&&d.map);
      setHtml('#duelCodeValue',d.code?`<code class="user-text">${escapeHtml(d.code)}</code><button class="btn btn-primary btn-large" type="button" id="copyDuelCode">COPY</button>`:'<p>One player creates a lobby in RE:STRIKE and enters its code here.</p>');
      const send=d.code?'CHANGE':'SEND CODE',cb=$('#duelCodeForm button');if(cb.dataset.source!==send){cb.dataset.source=send;cb.textContent=send;}
      renderDuelResult();
      syncPane('duelRoom',d.id,d.status!=='live'||Boolean(d.map&&d.opensAt<=Date.now()&&!d.claims.some(c=>c.user_id===me)),(duelChatId===d.id?duelChat:[]).filter(x=>x.sender_id!==me).length);
    }
    renderDuelPlayers();tickDuel();renderHome();
  }
  function renderDuelResult(){
    const d=duel.duel,me=currentUser.id,live=d.status==='live',mine=d.claims.some(c=>c.user_id===me),open=d.opensAt!==null&&d.opensAt<=Date.now(),won=d.winner?d.winner===me:null;
    $('#duelResult').hidden=!d.map&&live;
    setHtml('#duelOutcome',won===null?'':`<strong class="result-big ${won?'is-win':'is-loss'}">${won?'VICTORY':'DEFEAT'} <span>${d.elo_change?signedNumber(won?d.elo_change:-d.elo_change):'0'} ELO</span></strong>`);
    const text=duelError||(won!==null?(d.elo_change?'The result is confirmed. Your 1v1 ELO has been updated.':'The result is confirmed. ELO did not change: only 3 duels a day against the same player are rated.'):d.status==='review'?'The answers did not match or were not complete. Staff will check the screenshots.':mine?'Your screenshot is saved. Waiting for your opponent.':!open?'Screenshots open 3 minutes after the duel starts.':d.claims.length?'Your opponent sent a result. Now send yours.':'When the duel is over, choose WIN or LOSE and upload your scoreboard screenshot.');
    const msg=$('#duelResultText');if(msg.dataset.source!==text){msg.dataset.source=text;msg.textContent=text;}msg.classList.toggle('is-error',Boolean(duelError));
    $('#duelResultForm').hidden=!(live&&d.map&&open&&!mine);
    $$('[data-duel-claim]').forEach(b=>{b.setAttribute('aria-pressed',String(b.dataset.duelClaim===duelClaim));b.disabled=duelBusy;});
    const send=$('#submitDuel'),label=duelBusy?'UPLOADING…':'SUBMIT RESULT';send.disabled=duelBusy||!duelClaim||!duelFile;if(send.dataset.source!==label){send.dataset.source=label;send.textContent=label;}
    const cancel=$('#cancelDuel'),asked=d.cancel_votes.includes(me),other=d.cancel_votes.some(x=>x!==me);cancel.hidden=!live||d.claims.length>0;cancel.disabled=duelBusy||asked;
    const ct=asked?'WAITING FOR OPPONENT':other?'AGREE TO CANCEL':'CANCEL DUEL';if(cancel.dataset.source!==ct){cancel.dataset.source=ct;cancel.textContent=ct;}
    $('#duelCancelNote').hidden=!(live&&other&&!asked);
  }
  // Duel chat and profile covers (duel-extras.sql).
  let extrasInstalled=true,duelChat=[],duelChatId=null,vsShown=null,myCover=null;
  async function loadDuelChat(id){
    if(!extrasInstalled)return;
    const {data,error}=await supabaseClient.from('duel_messages').select('id,sender_id,body,created_at').eq('duel_id',id).order('created_at',{ascending:false}).limit(60);
    if(error){if(votesMissing(error))extrasInstalled=false;else console.error('Duel chat:',error);return;}
    duelChat=(data||[]).slice().reverse();duelChatId=id;
  }
  function renderDuelChat(){
    const box=$('#duelChat'),panel=$('#duelChatPanel');panel.hidden=!extrasInstalled;if(panel.hidden)return;
    const list=duelChatId===duel.duel.id?duelChat:[],atEnd=box.scrollHeight-box.scrollTop-box.clientHeight<40;
    setHtml(box,list.length?list.map(x=>`<div class="chat-line ${x.sender_id===currentUser.id?'is-mine':''}"><strong>${duelName(x.sender_id)}</strong><span>${escapeHtml(x.body)}</span><small>${new Date(x.created_at).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})}</small></div>`).join(''):note('Write your RE:STRIKE name here, so your opponent can find you.'));
    if(atEnd)box.scrollTop=box.scrollHeight;
  }
  $('#duelChatForm')?.addEventListener('submit',async e=>{
    e.preventDefault();const input=$('#duelChatInput'),button=$('button',e.currentTarget),body=input.value.trim(),d=duel?.duel;if(!body||!d||button.disabled)return;
    button.disabled=true;setSocialMessage('#duelChatMessage','');
    const {error}=await supabaseClient.rpc('send_duel_message',{p_duel_id:d.id,p_body:body});button.disabled=false;
    if(error){setSocialMessage('#duelChatMessage',error.message,true);return;}
    input.value='';tellPlayer(d.player1===currentUser.id?d.player2:d.player1);duelLoading=false;await loadDuel();$('#duelChat').scrollTop=1e6;
  });
  async function loadCover(id){
    if(!extrasInstalled)return null;
    const {data,error}=await supabaseClient.from('profile_covers').select('map_name').eq('user_id',id).maybeSingle();
    if(error){if(votesMissing(error))extrasInstalled=false;return null;}
    return data?.map_name||null;
  }
  const coverHtml=name=>{const m=mapInfo(name);return m?`<div class="cover">${mapImage(m)}</div>`:'';};
  async function loadMyCover(){
    const id=currentUser?.id;if(!id)return;const name=await loadCover(id);if(sessionUserId!==id)return;
    myCover=name;renderCover();renderHome();
  }
  function renderCover(){
    setHtml('#profileCover',coverHtml(myCover));$('#coverPanel').hidden=!extrasInstalled;
    setHtml('#coverChoices',MAPS.map(m=>`<button type="button" data-cover="${m.name}" aria-pressed="${mapInfo(myCover)===m}">${mapImage(m)}<span>${m.name.toUpperCase()}</span></button>`).join('')+`<button type="button" data-cover="" aria-pressed="${!myCover}"><span>NO COVER</span></button>`);
  }
  $('#coverChoices')?.addEventListener('click',async e=>{
    const b=e.target.closest('[data-cover]');if(!b||b.disabled)return;const name=b.dataset.cover||null,buttons=$$('button',e.currentTarget);buttons.forEach(x=>x.disabled=true);
    const {error}=await supabaseClient.rpc('set_profile_cover',{p_map_name:name});buttons.forEach(x=>x.disabled=false);
    setSocialMessage('#coverMessage',error?error.message:'',Boolean(error));if(!error){myCover=name;renderCover();renderHome();}
  });
  let duelAsked=0;
  function tickDuel(){
    const d=duel?.duel,now=Date.now(),t=$('#duelTimer');if(!t)return;
    t.hidden=!duel?.since||duelActive();if(!t.hidden)t.textContent=clock(now-duel.since);
    if(d?.status==='accepting'){
      const left=Math.max(0,d.acceptUntil-now),ring=$('#duelRing');ring.style.setProperty('--left',String(Math.min(1,left/(d.kind==='challenge'?60000:30000))));ring.classList.toggle('is-low',left<10000);$('#duelSeconds').textContent=String(Math.ceil(left/1000));
      if(!d.accepted.includes(currentUser?.id)&&now-lastBeep>4000){lastBeep=now;announceMatch(true);}
    }
    if(d?.status==='live'){
      const v=$('#duelVetoTimer'),r=$('#duelResultTimer');v.hidden=!d.turnUntil;if(d.turnUntil)v.textContent=clock(d.turnUntil-now+999);
      const until=d.opensAt>now?d.opensAt:d.resultUntil>now?d.resultUntil:null;r.hidden=until===null;if(until!==null)r.textContent=clock(until-now+999);
      if(d.opensAt<=now&&d.map&&!d.opened){d.opened=true;renderDuel();}
    }else if($('#duelResultTimer'))$('#duelResultTimer').hidden=true;
    const due=d?.status==='accepting'?d.acceptUntil:d?.status==='live'?d.turnUntil:null;
    if(due&&due<=now&&now-duelAsked>1500){duelAsked=now;loadDuel();}
  }
  setInterval(()=>{if(currentUser&&duel)tickDuel();},500);
  function renderDuelPlayers(){
    renderRevenge();
    const list=$('#duelPlayers');if(!list||!currentUser)return;
    const others=onlineProfiles.filter(p=>p.id!==currentUser.id),off=duelBusy||duelActive()||!duelsInstalled;
    setHtml(list,others.length?others.slice(0,30).map(p=>`<div class="mini-row"><span class="avatar avatar-s">${avatarInner(p)}</span>${nameLink(p)}<button class="btn btn-ghost social-small" type="button" data-challenge="${escapeHtml(p.id)}" ${off?'disabled':''}>CHALLENGE</button></div>`).join(''):note('No other players are online right now.'));
  }
  async function loadDuelRanking(){
    if(!duelsInstalled)return;const run=duelRun;
    const {data,error}=await supabaseClient.from('duel_ratings').select('user_id,elo,wins,losses').order('elo',{ascending:false}).limit(20);
    if(run!==duelRun||error)return;
    const people=Object.fromEntries((await getProfiles((data||[]).map(x=>x.user_id))).map(p=>[p.id,p]));if(run!==duelRun)return;
    setHtml('#duelRanking',data?.length?data.map((x,i)=>`<div class="mini-row ${x.user_id===currentUser?.id?'is-me':''}"><b>${i+1}</b><span class="avatar avatar-s">${avatarInner(people[x.user_id])}</span>${nameLink(people[x.user_id]||{id:x.user_id})}<span class="duel-map">${x.wins}W ${x.losses}L</span>${levelBadge(x.elo)}<strong>${Number(x.elo).toLocaleString('en-US')}</strong></div>`).join(''):note('No ranked duels yet. Be the first.'));
  }
  function resetDuelClaim(){
    duelClaim=duelFile=null;duelError='';const input=$('#duelUpload');if(input)input.value='';
    $$('#duelPreview img').forEach(i=>URL.revokeObjectURL(i.src));if($('#duelPreview'))$('#duelPreview').innerHTML='';
  }
  $('#findDuel')?.addEventListener('click',()=>{
    try{if(window.Notification?.permission==='default')Promise.resolve(Notification.requestPermission()).catch(()=>{});}catch(_error){/* notifications are optional */}
    duelCall(duel?.since?'stop_duel_search':'find_duel');
  });
  document.addEventListener('click',async e=>{
    const b=e.target.closest('[data-challenge]');if(!b||b.disabled||!currentUser)return;
    const onProfile=Boolean(b.closest('#playerPage')),ok=await duelCall('challenge_duel',{p_user_id:b.dataset.challenge});
    if(!ok&&onProfile)setSocialMessage('#playerInviteMessage',$('#duelMessage').textContent,true);
  });
  $('#acceptDuel')?.addEventListener('click',()=>duelCall('answer_duel',{p_duel_id:duel.duel.id,p_accept:true}));
  $('#declineDuel')?.addEventListener('click',()=>duelCall('answer_duel',{p_duel_id:duel.duel.id,p_accept:false}));
  $('#duelMaps')?.addEventListener('click',e=>{const c=e.target.closest('[data-map]');if(c&&!c.disabled&&duel?.duel)duelCall('ban_duel_map',{p_duel_id:duel.duel.id,p_map_name:c.dataset.map});});
  $('#duelCodeForm')?.addEventListener('submit',async e=>{e.preventDefault();const i=$('#duelCodeInput');if(i.value.trim()&&duel?.duel&&await duelCall('set_duel_code',{p_duel_id:duel.duel.id,p_code:i.value.trim()}))i.value='';});
  $('#cancelDuel')?.addEventListener('click',()=>{if(duel?.duel&&confirm('Cancel this duel? Your opponent must agree too.'))duelCall('cancel_duel',{p_duel_id:duel.duel.id});});
  $('#duelResultForm')?.addEventListener('click',e=>{const b=e.target.closest('[data-duel-claim]');if(!b||duelBusy)return;duelClaim=b.dataset.duelClaim;duelError='';renderDuelResult();});
  $('#duelUpload')?.addEventListener('change',e=>{
    const file=e.target.files?.[0],box=$('#duelPreview');box.innerHTML='';duelFile=null;duelError='';
    if(file){
      if(!['image/png','image/jpeg','image/webp'].includes(file.type))duelError='Use a PNG, JPG or WEBP picture.';
      else if(file.size>8*1024*1024)duelError='The picture is too large. The limit is 8 MB.';
      else{duelFile=file;const img=document.createElement('img');img.src=URL.createObjectURL(file);img.alt='Selected scoreboard screenshot';box.append(img);}
    }
    renderDuelResult();
  });
  $('#duelResultForm')?.addEventListener('submit',async e=>{
    e.preventDefault();if(duelBusy||!duelClaim||!duelFile||!duel?.duel)return;
    const kd=readKd('duel');if(badKd(kd)){duelError='Kills and deaths must be from 0 to 150.';renderDuelResult();return;}
    const id=duel.duel.id,run=duelRun,file=duelFile,won=duelClaim==='win',ext={'image/png':'png','image/jpeg':'jpg','image/webp':'webp'}[file.type],path=`${id}/${currentUser.id}-${Date.now()}.${ext}`;
    duelBusy=true;duelError='';renderDuelResult();
    const up=await supabaseClient.storage.from('match-screenshots').upload(path,file,{contentType:file.type,upsert:false}).catch(error=>({error}));
    if(run!==duelRun)return;
    duelBusy=false;
    if(up.error){duelError=`Could not submit: ${up.error.message}`;renderDuelResult();return;}
    if(await duelCall('submit_duel_result',{p_duel_id:id,p_won:won,p_storage_path:path})){resetDuelClaim();await saveKd(id,kd,'duel');}
  });
  async function loadStaffDuels(id){
    if(!duelsInstalled)return;
    const {data,error}=await supabaseClient.rpc('staff_duels');if(sessionUserId!==id)return;
    if(error){setHtml('#staffDuels',note(votesMissing(error)?DUEL_SQL_MISSING:`Could not load: ${error.message}`));return;}
    const list=data||[],all=list.flatMap(d=>d.players),people=Object.fromEntries((await getProfiles(all.map(p=>p.user_id))).map(p=>[p.id,p])),paths=all.map(p=>p.path).filter(Boolean),urls={};
    if(paths.length){const r=await supabaseClient.storage.from('match-screenshots').createSignedUrls(paths,3600);(r.data||[]).forEach(x=>{if(x.signedUrl)urls[x.path]=x.signedUrl;});}
    if(sessionUserId!==id)return;
    setHtml('#staffDuels',list.length?list.map(d=>`<article class="review"><div class="review-teams">${d.players.map(p=>`<div class="review-player">${urls[p.path]?`<a href="${escapeHtml(urls[p.path])}" target="_blank" rel="noopener noreferrer"><img src="${escapeHtml(urls[p.path])}" alt="Screenshot" loading="lazy"></a>`:'<span class="no-shot">—</span>'}<span>${nameLink(people[p.user_id]||{id:p.user_id})}<small>${p.won===null?'NO SCREENSHOT':p.won?'WIN':'LOSE'}</small></span><button type="button" class="btn btn-primary social-small" data-duel-decide="${escapeHtml(d.id)}" data-winner="${escapeHtml(p.user_id)}">WINNER</button></div>`).join('')}</div><div class="social-actions"><button type="button" class="btn btn-ghost social-small" data-duel-decide="${escapeHtml(d.id)}">CANCEL DUEL</button></div></article>`).join(''):note('No duels are waiting for a decision.'));
  }
  $('#staffDuels')?.addEventListener('click',e=>{
    const b=e.target.closest('[data-duel-decide]');if(!b||b.disabled||!canModerate())return;
    if(confirm(b.dataset.winner?'Make this player the winner? 1v1 ELO will change.':'Cancel this duel without changing ELO?'))staffAction(b,'decide_duel',{p_duel_id:b.dataset.duelDecide,p_winner:b.dataset.winner||null});
  });

  // ---------- Public leaderboard (real players) ----------
  async function loadPublicLeaderboard(){
    if(!supabaseClient||!$('#publicLeaderboardRows'))return;
    const {data,error}=await supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo').order('elo',{ascending:false,nullsFirst:false}).limit(5);
    setHtml('#publicLeaderboardRows',error?'<tr><td colspan="4">Log in to see the rankings.</td></tr>':data?.length?data.map((p,i)=>`<tr><td class="leaderboard-position">${i+1}</td><td><span class="leaderboard-player"><span class="avatar avatar-s">${avatarInner(p)}</span><strong>${escapeHtml(playerLabel(p))}</strong></span></td><td>${levelBadge(p.elo)}</td><td class="leaderboard-elo">${Number(p.elo||0).toLocaleString('en-US')}</td></tr>`).join(''):'<tr><td colspan="4">No ranked players yet.</td></tr>');
  }
  function goView(name){
    if(name==='lobby'){const nav=$('#matchLobbyNav');if(!nav||nav.hidden)return;roomId=nav.dataset.matchId;}
    showView(name);closeDashMenu();
    const log=e=>console.error(e);
    if(name==='friends'){loadSocialData();renderInviteLink();$('#invitePanel').hidden=!communityInstalled;}
    if(name==='missions'){renderMissions();loadMissions().catch(log);}
    if(name==='clubs'){setSocialMessage('#clubMessage','');renderClubs();loadClubs().catch(log);}
    if(name==='settings'){setSocialMessage('#countryMessage','');countryOptions();}
    if(name==='ranking'){loadCountries().catch(log);loadSeason().catch(log);}
    if(name==='admin'){loadSeason().catch(log);loadStats().catch(log);}
    if(name==='clips'){setSocialMessage('#clipMessage','');renderClips();}if(name==='clips'||name==='overview')loadClips().catch(log);
    if(name==='shop'){shopSure=null;setSocialMessage('#shopMessage','');renderShop();loadShop().catch(log);loadEffects().catch(log);loadGifts().catch(log);}
    if(['overview','duel','settings','admin'].includes(name))loadGrowth().catch(log);if(name==='overview')loadLive().catch(log);if(name==='tournaments')loadCups().catch(log);if(name==='achievements'||name==='friends')loadMyStats();
    if(name==='admin')$('#discordPanel').hidden=currentRole!=='server_leader'||!communityInstalled;
    if(name==='party')loadParty().catch(log);
    if(name==='ranking'){loadLeaderboard();renderLadder();}
    if(name==='ranking'||name==='overview')loadLadder().catch(log);
    if(name==='notifications')loadNotifications().catch(log);
    if(name==='play')loadMyBan().catch(log);
    if(name==='duel'){loadDuel();loadDuelRanking().catch(log);}
    if(name==='admin'){$('#memberPanel').hidden=currentRole!=='server_leader';loadGiftAdmin().catch(log);loadStaffTools().catch(e=>setSocialMessage('#staffMessage',e.message,true));}
    if(name==='admin'&&currentRole==='server_leader')loadMemberList().catch(err=>setSocialMessage('#memberListMessage',err.message,true));
    if(name==='profile'||name==='overview')loadMyCover().catch(log);
    if(['overview','profile','matches'].includes(name)){refreshMe().catch(log);loadMyStats();}
  }

  const profileForm=$('#editProfileForm');
  profileForm?.addEventListener('submit',async e=>{
    e.preventDefault();
    if(!currentUser||!supabaseClient){setSocialMessage('#profileEditMessage','Please sign in first.',true);return;}
    const username=$('#faceitNameInput').value.trim();
    const displayName=$('#displayNameInput').value.trim();
    if(!/^[A-Za-z0-9_]{3,16}$/.test(username)){setSocialMessage('#profileEditMessage','FACEIT name must be 3–16 characters: letters, numbers or underscore.',true);return;}
    if(displayName.length<2||displayName.length>24){setSocialMessage('#profileEditMessage','Display name must be 2–24 characters.',true);return;}
    const save=$('#saveProfileButton');save.disabled=true;save.textContent='SAVING…';
    try{
      const {data:duplicate,error:checkError}=await supabaseClient.from('profiles').select('id,username').ilike('username',username).neq('id',currentUser.id).limit(50);
      if(checkError)throw checkError;
      if(duplicate?.some(x=>x.username?.toLowerCase()===username.toLowerCase()))throw new Error('That FACEIT name is already taken. Choose another one.');
      const {data:updated,error}=await supabaseClient.from('profiles').update({username,nickname:username,display_name:displayName,updated_at:new Date().toISOString()}).eq('id',currentUser.id).select('id,username,display_name').maybeSingle();
      if(error)throw error;
      if(!updated)throw new Error('Profile was not updated. Check the profiles table UPDATE policy for the signed-in user.');
      $('#profileNickname').textContent=updated.display_name||displayName;
      $('#dashNickname').textContent=(updated.display_name||displayName).toUpperCase();
      const partyOwner=$('#partyOwner'); if(partyOwner && (!currentParty || currentParty.leader_id===currentUser.id)) partyOwner.textContent=(updated.display_name||displayName)+' · Party leader';
      $('#faceitNameInput').value=updated.username;
      $('#displayNameInput').value=updated.display_name;
      myProfile={...myProfile,...updated};renderMe();
      setSocialMessage('#profileEditMessage','Profile saved successfully. Your Discord account remains linked.');
      await loadFriends();
    }catch(err){setSocialMessage('#profileEditMessage',err.message||'Could not save profile.',true);}
    finally{save.disabled=false;save.textContent='SAVE PROFILE';}
  });
  const dashSidebar=$('#dashSidebar'),dashBackdrop=$('#dashSidebarBackdrop'),dashMenuToggle=$('#dashMenuToggle');
  const closeDashMenu=()=>{
    dashSidebar?.classList.remove('is-open');
    dashBackdrop?.classList.remove('is-open');
    dashBackdrop?.setAttribute('aria-hidden','true');
    dashMenuToggle?.setAttribute('aria-expanded','false');
    dashMenuToggle?.setAttribute('aria-label','Open player menu');
    document.body.classList.remove('dashboard-menu-open');
  };
  const openDashMenu=()=>{
    renderMenuMe();dashSidebar?.classList.add('is-open');
    dashBackdrop?.classList.add('is-open');
    dashBackdrop?.setAttribute('aria-hidden','false');
    dashMenuToggle?.setAttribute('aria-expanded','true');
    dashMenuToggle?.setAttribute('aria-label','Close player menu');
    document.body.classList.add('dashboard-menu-open');
  };
  dashMenuToggle?.addEventListener('click',()=>{
    if(dashSidebar?.classList.contains('is-open')) closeDashMenu();
    else openDashMenu();
  });
  dashBackdrop?.addEventListener('click',closeDashMenu);
  document.addEventListener('keydown',event=>{if(event.key==='Escape')closeDashMenu();});
  window.addEventListener('resize',()=>{if(window.innerWidth>900)closeDashMenu();});
  $$('.dash-nav').forEach(b=>b.addEventListener('click',()=>goView(b.dataset.dashView)));
  $('#refreshLeaderboard')?.addEventListener('click',loadLeaderboard);
  $$('[data-go-view]').forEach(b=>b.addEventListener('click',()=>goView(b.dataset.goView)));
  $('#dashLogout')?.addEventListener('click',signOut);
  // Matchmaking: the server takes the first 10 waiting players, whatever their ELO.
  // ELO is only used to split those 10 into two even teams. Parties stay together.
  let queuePollTimer=null, queueClockTimer=null, queueSearchStartedAt=null, activeQueueMatchId=null, queueBusy=false;
  let queueActive=false, queueRun=0, queueErrorUntil=0, matchResponseBusy=false;
  let respondedMatchId=null, promptedMatchId=null, revealedMatchId=null;
  const POLL_MS=2500, LIVE_POLL_MS=15000;
  const queueButton=$('#queueButton'), queueMessage=$('#queueMessage'), queueCard=$('#queueCard');
  let cancelQueueButton=$('#cancelQueueButton');
  if(!cancelQueueButton&&queueMessage){
    cancelQueueButton=document.createElement('button');
    cancelQueueButton.type='button';
    cancelQueueButton.id='cancelQueueButton';
    cancelQueueButton.className='btn btn-ghost';
    cancelQueueButton.textContent='CANCEL SEARCH';
    cancelQueueButton.hidden=true;
    queueMessage.insertAdjacentElement('afterend',cancelQueueButton);
  }
  // FACEIT-style matchmaking (faceit-match.sql). Until that file is installed the older functions are used.
  let matchInstalled=true,acceptUntil=null,acceptCount=null,wasFound=false,acceptSound=null;
  async function matchRpc(name,args,oldName,oldArgs=args){
    if(matchInstalled){
      const r=await supabaseClient.rpc(name,args);
      if(!votesMissing(r.error)){if(!r.error&&r.data?.notify?.length){r.data.notify.forEach(id=>{if(id!==currentUser?.id)tellPlayer(id);});sendPushes();}else if(!r.error&&name==='find_match')sendPushes();return r;}
      matchInstalled=false;
    }
    return oldName?supabaseClient.rpc(oldName,oldArgs):{data:null,error:null};
  }
  const queueDefaultText=queueMessage?.textContent||'';
  let lastQueueStatus='';
  function queueStatus(text,isError=false){
    if(!queueMessage||lastQueueStatus===text)return;
    lastQueueStatus=text;queueErrorUntil=isError?Date.now()+5000:0;
    queueMessage.textContent=text;queueMessage.classList.toggle('is-error',isError);queueMessage.classList.toggle('is-plain',!isError&&/^(Searching for players|Press JOIN QUEUE)/.test(text));
    setSocialMessage('#partyQueueMessage',text===queueDefaultText?'':text,isError);
    setSocialMessage('#acceptStatus',text,isError);
  }
  function setQueueButton(text,disabled){
    if(!queueButton)return;
    if(text==='JOIN QUEUE'&&isPartyMember()){text='WAITING FOR LEADER';disabled=true;}
    queueButton.disabled=disabled;if(queueButton.textContent!==text)queueButton.textContent=text;
    const state={'JOINING…':'searching','IN QUEUE':'searching','MATCH FOUND':'found','MATCH LIVE':'live'}[text]||'idle';
    if(queueCard)queueCard.dataset.state=state;
    if(state!=='found'&&$('#acceptProgress'))$('#acceptProgress').hidden=true;
    renderAccept(state==='found');
    const chip=$('#queueChip'),chipText=$('#queueChipText');
    if(chip){chip.hidden=state==='idle';chip.dataset.state=state;chip.dataset.goView=state==='live'?'lobby':'play';}
    if(chipText&&state!=='searching')chipText.textContent=text;
    updateQueueTimer();
  }
  // Full-screen MATCH FOUND window with the 30 second countdown.
  function renderAccept(on){
    const box=$('#acceptWindow');if(!box)return;
    if(!on){
      if(!box.hidden){box.hidden=true;document.title=pageTitleText;}
      clearInterval(acceptSound);acceptSound=null;acceptUntil=null;return;
    }
    box.hidden=false;
    if(!acceptSound)acceptSound=setInterval(()=>{tickAccept();},250);
    tickAccept();
  }
  let lastBeep=0;
  function tickAccept(){
    const ring=$('#acceptRing'),left=acceptUntil===null?null:Math.max(0,acceptUntil-Date.now()),answered=$('#matchAcceptActions')?.hidden;
    ring.hidden=left===null;if(left!==null){ring.style.setProperty('--left',String(Math.min(1,left/30000)));$('#acceptSeconds').textContent=String(Math.ceil(left/1000));ring.classList.toggle('is-low',left<10000);}
    $('#acceptNote').hidden=!matchInstalled||answered;const st=$('#acceptStatus');st.hidden=!answered&&!st.classList.contains('is-error');
    if(!answered&&Date.now()-lastBeep>4000){lastBeep=Date.now();announceMatch(true);}
  }
  function updateQueueTimer(){
    const timer=$('#queueTimer'),chipText=$('#queueChipText'),on=Boolean(queueSearchStartedAt&&queueCard?.dataset.state==='searching');
    if(timer){timer.hidden=!on;timer.textContent=queueElapsed();}
    if(on&&chipText)chipText.textContent=queueElapsed();
    renderSearchPill();
    renderPartyQueue();
  }
  function hideMatchActions(){const actions=$('#matchAcceptActions');if(actions)actions.hidden=true;}
  function stopQueueClock(){
    if(queueClockTimer){clearInterval(queueClockTimer);queueClockTimer=null;}
    queueSearchStartedAt=null;
  }
  // Also makes any poll that is still in flight ignore its (now outdated) answer.
  function stopQueuePolling(){
    queueRun++;
    if(queuePollTimer){clearTimeout(queuePollTimer);queuePollTimer=null;}
  }
  function scheduleQueuePoll(delay,recovering=false){
    if(queuePollTimer)clearTimeout(queuePollTimer);
    queuePollTimer=queueActive?setTimeout(()=>pollMatchmaking(recovering),delay):null;
  }
  function pollNow(recovering=false){stopQueuePolling();return pollMatchmaking(recovering);}
  $('#searchPillOpen')?.addEventListener('click',()=>goView($('#searchPill').dataset.kind==='1v1'?'duel':'play'));
  $('#searchPillStop')?.addEventListener('click',async e=>{const b=e.currentTarget;b.disabled=true;try{if($('#searchPill').dataset.kind==='1v1')await duelCall('stop_duel_search');else $('#cancelQueueButton')?.click();}finally{b.disabled=false;renderSearchPill();}});
  setInterval(()=>{if(!document.hidden)renderSearchPill();},1000);
  // Back to "not queued": the player can press JOIN QUEUE again.
  function resetQueueUi(text){
    queueActive=false;wasFound=false;stopQueuePolling();stopQueueClock();
    activeQueueMatchId=null;hideMatchActions();
    if(cancelQueueButton)cancelQueueButton.hidden=true;
    if(activeBan)renderBan();else setQueueButton('JOIN QUEUE',false);
    if(text)queueStatus(text);
  }
  // Full reset when the signed-in user changes, so nothing leaks to the next account.
  function resetQueueState(){
    respondedMatchId=promptedMatchId=revealedMatchId=null;
    resetQueueUi(queueDefaultText);
    const nav=$('#matchLobbyNav');if(nav){nav.hidden=true;delete nav.dataset.matchId;}
  }
  // After a page load, continue a search or match that is still open on the server.
  function recoverQueue(){queueActive=true;pollNow(true).then(loadMyBan).catch(console.error);}
  function queueElapsed(){
    const seconds=Math.max(0,Math.floor((Date.now()-(queueSearchStartedAt||Date.now()))/1000));
    const mm=String(Math.floor(seconds/60)).padStart(2,'0');
    const ss=String(seconds%60).padStart(2,'0');
    return `${mm}:${ss}`;
  }
  function showSearchingStatus(){
    updateQueueTimer();
    if(Date.now()<queueErrorUntil)return;
    queueStatus('Searching for players. The first 10 are matched together. Parties stay on one team.');
  }
  function startQueueClock(startedAt=Date.now()){
    if(queueClockTimer)return;
    queueSearchStartedAt=startedAt;
    queueClockTimer=setInterval(showSearchingStatus,1000);
  }
  function showMatchResponse(matchId){
    let actions=$('#matchAcceptActions');
    if(!actions&&queueMessage){
      actions=document.createElement('div');
      actions.id='matchAcceptActions';
      actions.className='match-accept-actions';
      actions.innerHTML='<button type="button" class="btn btn-primary" data-match-response="accept">ACCEPT MATCH</button><button type="button" class="btn btn-ghost" data-match-response="decline">DECLINE</button>';
      queueMessage.insertAdjacentElement('afterend',actions);
    }
    if(actions){
      actions.hidden=false;
      $$('button',actions).forEach(button=>{button.disabled=matchResponseBusy;});
    }
    if(Date.now()>=queueErrorUntil)queueStatus('MATCH FOUND! Review and accept the match. The lobby opens only after all 10 players accept.');
    // The ACCEPT window covers every page. Sound and focus only once per match.
    if(promptedMatchId!==matchId){promptedMatchId=matchId;announceMatch();$('[data-match-response=accept]')?.focus({preventScroll:true});}
  }
  function revealLiveMatch(matchId){
    hideMatchActions();
    const nav=$('#matchLobbyNav');
    if(nav){nav.hidden=false;nav.dataset.matchId=matchId;}
    setQueueButton('MATCH LIVE',true);
    queueStatus('All 10 players accepted. Match lobby is ready.');
    // Open the lobby once; later polls must not pull the player back to it.
    if(revealedMatchId!==matchId){revealedMatchId=matchId;openRoom(matchId);}
  }
  async function pollMatchmaking(recovering=false){
    if(!currentUser||!supabaseClient||!queueActive)return;
    const run=queueRun;
    let delay=POLL_MS;
    try{
      const tick=await matchRpc('match_tick',{});
      if(run!==queueRun)return;
      if(tick.error)throw tick.error;
      const accept=tick.data?.match_id?tick.data:null;
      acceptUntil=accept?.accept_left!=null?Date.now()+Number(accept.accept_left)*1000:null;acceptCount=accept?accept.accepted:null;
      const {data:entry,error}=await supabaseClient.from('queue_entries')
        .select('status,match_id,accepted,created_at').eq('user_id',currentUser.id)
        .order('created_at',{ascending:false}).limit(1).maybeSingle();
      if(run!==queueRun)return;
      if(error)throw error;
      if(!entry){resetQueueUi(recovering?'':isPartyMember()?'The party leader stopped the search.':'You are no longer in the queue. Press JOIN QUEUE to search again.');return;}
      if(entry.status==='searching'){
        activeQueueMatchId=null;hideMatchActions();
        setQueueButton('IN QUEUE',true);
        if(wasFound){wasFound=false;queueStatus('Not everyone accepted. You are back in the queue and keep your place.');queueErrorUntil=Date.now()+8000;}
        if(cancelQueueButton)cancelQueueButton.hidden=isPartyMember();
        const joined=Date.parse(entry.created_at);
        startQueueClock((recovering||matchInstalled)&&joined?joined:Date.now());
        showSearchingStatus();
      }else if(entry.status==='cancelled'){
        if(!recovering)loadMyBan();
        resetQueueUi(recovering?'':entry.match_id&&entry.match_id===revealedMatchId?'This match has ended. You can join the queue again.':'The match was cancelled or you left the queue. Press JOIN QUEUE to search again.');
        return;
      }else if(entry.status==='matched'&&entry.match_id){
        const {data:match,error:matchError}=await supabaseClient.from('matches')
          .select('id,status,completed_at').eq('id',entry.match_id).maybeSingle();
        if(run!==queueRun)return;
        if(matchError)throw matchError;
        if(match?.status==='cancelled'){
          resetQueueUi(recovering?'':'This match was cancelled. You can join the queue again.');return;
        }
        if(match?.completed_at||['completed','finished'].includes(match?.status)){
          resetQueueUi(recovering?'':'This match has ended. You can join the queue again.');return;
        }
        activeQueueMatchId=entry.match_id;
        stopQueueClock();
        if(cancelQueueButton)cancelQueueButton.hidden=true;
        setQueueButton('MATCH FOUND',true);wasFound=match?.status!=='live';
        if(match?.status!=='live')loadAcceptProgress(entry.match_id).catch(console.error);
        if(match?.status==='live'){
          revealLiveMatch(entry.match_id);delay=LIVE_POLL_MS;
        }else if(entry.accepted||respondedMatchId===entry.match_id){
          hideMatchActions();
          queueStatus('You accepted the match. Waiting for the other players to accept…');
        }else showMatchResponse(entry.match_id);
      }else if(recovering){resetQueueUi();return;}
      recovering=false;
    }catch(error){
      if(run!==queueRun)return;
      console.error('Matchmaking poll failed:',error);
      queueStatus(`Matchmaking connection error: ${error.message||'Please try again.'}`,true);
    }
    // Keep polling through every stage: found, accepted, waiting for others, and live.
    scheduleQueuePoll(delay,recovering);
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.visibilityState==='visible'&&queueActive&&!queueBusy&&!matchResponseBusy&&queuePollTimer)pollNow();
  });
  queueButton?.addEventListener('click',async()=>{
    if(!currentUser||!supabaseClient){queueStatus('Please log in before joining matchmaking.',true);return;}
    if(queueBusy)return;
    const user=currentUser;
    stopQueuePolling();
    try{if(window.Notification?.permission==='default')Promise.resolve(Notification.requestPermission()).catch(()=>{});}catch(_error){/* notifications are optional */}
    queueBusy=true;setQueueButton('JOINING…',true);
    try{
      // Ensure the authenticated Discord user has a matching public.profiles row
      // before the queue RPC inserts queue_entries.user_id (FK -> profiles.id).
      await syncAuthenticatedProfile(user);
      const {data:playerProfile,error:profileError}=await supabaseClient.from('profiles').select('id').eq('id',user.id).maybeSingle();
      if(profileError)throw profileError;
      if(!playerProfile)throw new Error('Player profile is missing in public.profiles. Sign out and sign in again; if it persists, check the profiles INSERT policy.');
      if(sessionUserId!==user.id)return;
      if(await loadMyBan()){queueStatus('You cannot join the queue while you are banned.',true);return;}
      if(isPartyMember())throw new Error('Only the party leader can start matchmaking.');
      const asParty=isPartyLeader();
      if(asParty&&onlineReady){
        const away=currentParty.members.filter(m=>!onlineIds.has(m.user_id)).map(m=>playerLabel(currentParty.profiles[m.user_id]));
        if(away.length&&!confirm(`${away.join(', ')}: offline. Search anyway?`)){resetQueueUi(queueDefaultText);return;}
      }
      const {data,error}=await matchRpc('find_match',{},asParty?'join_party_queue':'join_matchmaking_queue');
      if(sessionUserId!==user.id)return;
      if(asParty&&votesMissing(error))throw new Error(PARTY_SQL_MISSING);
      if(error)throw error;
      const result=Array.isArray(data)?data[0]:data;
      if(result?.error)throw new Error(result.error);
      respondedMatchId=null;sendPushes();
      if(asParty)tellParty();
      queueActive=true;
      setQueueButton('IN QUEUE',true);
      startQueueClock();
      await pollNow();
    }catch(error){
      if(sessionUserId!==user.id)return;
      console.error('Join queue failed:',error);
      resetQueueUi();
      queueStatus(`Could not join queue: ${error.message||'Please try again.'}`,true);
    }finally{queueBusy=false;}
  });
  cancelQueueButton?.addEventListener('click',async()=>{
    if(!currentUser||!supabaseClient||queueBusy)return;
    const userId=currentUser.id;
    queueBusy=true;
    stopQueuePolling();
    cancelQueueButton.disabled=true;
    cancelQueueButton.textContent='CANCELLING…';
    try{
      const asParty=isPartyLeader(),{error}=await matchRpc('stop_search',{},asParty?'cancel_party_queue':'cancel_matchmaking_queue');
      if(sessionUserId!==userId)return;
      if(error)throw error;
      if(asParty)tellParty();
      resetQueueUi('Search cancelled. You can join the queue again whenever you are ready.');
    }catch(error){
      if(sessionUserId!==userId)return;
      console.error('Cancel queue failed:',error);
      queueStatus(`Could not cancel search: ${error.message||'Please try again.'}`,true);
      scheduleQueuePoll(POLL_MS);
    }finally{
      queueBusy=false;
      cancelQueueButton.disabled=false;
      cancelQueueButton.textContent='CANCEL SEARCH';
    }
  });
  document.addEventListener('click',async e=>{
    const response=e.target.closest('[data-match-response]');
    if(!response||!activeQueueMatchId||!currentUser||matchResponseBusy)return;
    const accept=response.dataset.matchResponse==='accept';
    const matchId=activeQueueMatchId,userId=currentUser.id;
    const actions=$('#matchAcceptActions');
    matchResponseBusy=true;
    stopQueuePolling();
    if(actions)$$('button',actions).forEach(button=>button.disabled=true);
    try{
      const {error}=await matchRpc('answer_match',{p_match_id:matchId,p_accept:accept},'respond_to_match');
      if(sessionUserId!==userId)return;
      if(error)throw error;
      if(!accept){
        resetQueueUi('You declined the match. The other players can return to the queue.');
        return;
      }
      respondedMatchId=matchId;
      hideMatchActions();
      queueStatus('You accepted the match. Waiting for the other players to accept…');
      await pollNow();
    }catch(error){
      if(sessionUserId!==userId)return;
      console.error('Match response failed:',error);
      queueStatus(`Could not submit your response: ${error.message||'Please try again.'}`,true);
      scheduleQueuePoll(POLL_MS);
    }finally{
      // Always unlock, otherwise the next match could not be accepted.
      matchResponseBusy=false;
      if(actions)$$('button',actions).forEach(button=>button.disabled=false);
    }
  });
  // Called only by the authenticated server-match subscription after it confirms
  // that this user belongs to a match and all 10 players accepted.
  window.restrikeRevealAcceptedMatchLobby = (serverConfirmedMatchId) => {
    if (typeof serverConfirmedMatchId !== 'string' || !serverConfirmedMatchId.trim()) return;
    const nav=$('#matchLobbyNav');
    if(nav){nav.hidden=false;nav.dataset.matchId=serverConfirmedMatchId;}
  };

  const languageDictionaries={
    ru:{
      'HOME':'ГЛАВНАЯ','LEADERBOARD':'ТАБЛИЦА ЛИДЕРОВ','HOW TO PLAY':'КАК ИГРАТЬ','LANG':'ЯЗЫК',
      'Overview':'Обзор','Play 5v5':'Играть 5 на 5','Party / Lobby':'Группа / Лобби','Friends':'Друзья','Rankings':'Рейтинг','Match history':'История матчей','Profile':'Профиль','Tournaments':'Турниры','Achievements':'Достижения','Chat':'Чат','Settings':'Настройки','Admin Panel':'Админ-панель',
      'COMPETE':'СОРЕВНОВАНИЯ','YOUR PROGRESS':'ВАШ ПРОГРЕСС','COMMUNITY':'СООБЩЕСТВО',
      'PLAYER OVERVIEW':'ОБЗОР ИГРОКА','COMPETITIVE MATCHMAKING':'СОРЕВНОВАТЕЛЬНЫЙ ПОДБОР','MATCH LOBBY':'ЛОББИ МАТЧА','PARTY / LOBBY':'ГРУППА / ЛОББИ','PLAYER FRIENDS':'ДРУЗЬЯ ИГРОКА','GLOBAL RANKINGS':'ГЛОБАЛЬНЫЙ РЕЙТИНГ','MATCH HISTORY':'ИСТОРИЯ МАТЧЕЙ','PLAYER PROFILE':'ПРОФИЛЬ ИГРОКА','TOURNAMENTS':'ТУРНИРЫ','ACHIEVEMENTS':'ДОСТИЖЕНИЯ','COMMUNITY CHAT':'ЧАТ СООБЩЕСТВА','PLAYER SETTINGS':'НАСТРОЙКИ ИГРОКА','ADMIN PANEL':'ПАНЕЛЬ АДМИНИСТРАТОРА',
      'STAFF TOOLS':'ИНСТРУМЕНТЫ ПЕРСОНАЛА','ADMIN ':'АДМИН ',' PANEL':' ПАНЕЛЬ','Manage registered members and community roles.':'Управление зарегистрированными участниками и ролями сообщества.',
      'MEMBER LIST':'СПИСОК УЧАСТНИКОВ','— MEMBERS':'— УЧАСТНИКОВ','Search nickname or Player ID':'Поиск по нику или ID игрока','SEARCH':'ПОИСК','Loading members…':'Загрузка участников…','Role updated.':'Роль обновлена.','Showing ':'Показано ',' registered members.':' зарегистрированных участников.','Could not update role: ':'Не удалось обновить роль: ',
      'YOUR PARTY':'ВАША ГРУППА','INVITE A FRIEND':'ПРИГЛАСИТЬ ДРУГА','PARTY CHAT':'ЧАТ ГРУППЫ','CREATE PARTY':'СОЗДАТЬ ГРУППУ','SEND INVITE':'ОТПРАВИТЬ ПРИГЛАШЕНИЕ','No pending invitations':'Нет ожидающих приглашений','Join a party to use chat.':'Вступите в группу, чтобы пользоваться чатом.','Loading your party…':'Загрузка вашей группы…','SOLO':'ОДИН','PLAY TOGETHER':'ИГРАЙТЕ ВМЕСТЕ',
      'ACCOUNT':'АККАУНТ','LANGUAGE':'ЯЗЫК','ACCOUNT SECURITY':'БЕЗОПАСНОСТЬ АККАУНТА','English · Русский · Türkçe':'Английский · Русский · Турецкий','Discord authentication and Supabase account security.':'Авторизация через Discord и безопасность аккаунта Supabase.',
      'NO MATCHES YET':'ПОКА НЕТ МАТЧЕЙ','Your match history will appear here after your first recorded competitive game.':'История матчей появится здесь после первой зарегистрированной соревновательной игры.',
      'PLAYER IDENTITY':'ДАННЫЕ ИГРОКА','PROFILE':'ПРОФИЛЬ','Your RE:STRIKE account information.':'Информация вашего аккаунта RE:STRIKE.','ACCOUNT ACTIVE':'АККАУНТ АКТИВЕН','MEMBER':'УЧАСТНИК','SERVER LEADER':'РУКОВОДИТЕЛЬ СЕРВЕРА','MODERATOR':'МОДЕРАТОР','STAFF':'ПЕРСОНАЛ','SUPPORT':'ПОДДЕРЖКА',
      'COMPETE TOGETHER':'СОРЕВНУЙТЕСЬ ВМЕСТЕ','COMMUNITY TOURNAMENTS':'ТУРНИРЫ СООБЩЕСТВА','TOURNAMENTS COMING SOON':'ТУРНИРЫ СКОРО ПОЯВЯТСЯ','Upcoming brackets and registrations will appear here.':'Здесь появятся будущие сетки турниров и регистрация.',
      'YOUR MILESTONES':'ВАШИ ДОСТИЖЕНИЯ','ACHIEVEMENTS & ':'ДОСТИЖЕНИЯ И ','MEDALS':'МЕДАЛИ','NO MEDALS YET':'ПОКА НЕТ МЕДАЛЕЙ','Achievements unlock as verified matches are recorded.':'Награды открываются после подтверждения матчей.',
      'GLOBAL CHAT':'ОБЩИЙ ЧАТ','CHAT SERVICE NOT CONNECTED':'ЧАТ НЕ ПОДКЛЮЧЕН','Global, party and private match chat will be permission-protected.':'Общий чат, чат группы и приватный чат матча будут защищены правами доступа.',
      'YOUR COMPETITIVE RECORD':'ВАША ИГРОВАЯ СТАТИСТИКА','Review your previous games and performance.':'Просматривайте предыдущие игры и результаты.',
      'TEAM LINEUP':'СОСТАВ КОМАНД','COUNTER-TERRORISTS':'КОНТРТЕРРОРИСТЫ','TERRORISTS':'ТЕРРОРИСТЫ','5 players · CT side':'5 игроков · сторона КТ','5 players · T side':'5 игроков · сторона Т','READY':'ГОТОВ',
      'SCREENSHOT SUBMISSION':'ОТПРАВКА СКРИНШОТА','POST-MATCH':'ПОСЛЕ МАТЧА','RESULT & ELO':'РЕЗУЛЬТАТ И ELO','＋ UPLOAD SCOREBOARD SCREENSHOT':'＋ ЗАГРУЗИТЬ СКРИНШОТ ТАБЛИЦЫ','No screenshots submitted. Automated verification service is not connected yet.':'Скриншоты не отправлены. Автоматическая проверка пока не подключена.'
,

      'PROVE YOUR SKILL.':'ДОКАЖИ СВОЁ МАСТЕРСТВО.','Queue up. Face the best. Climb the ranks. Every match is a chance to make your mark.':'Вставай в очередь, сражайся с лучшими и поднимайся в рейтинге. Каждый матч — твой шанс заявить о себе.','START PLAYING ↗':'НАЧАТЬ ИГРАТЬ ↗','VIEW RANKINGS →':'ПОСМОТРЕТЬ РЕЙТИНГ →','COMPETITIVE':'СОРЕВНОВАТЕЛЬНЫЙ РЕЖИМ','QUEUE ACCESS':'ДОСТУП К ОЧЕРЕДИ','RANKED SYSTEM':'РЕЙТИНГОВАЯ СИСТЕМА','TOP PLAYERS':'ЛУЧШИЕ ИГРОКИ','FULL LEADERBOARD ↗':'ПОЛНЫЙ РЕЙТИНГ ↗','RANK':'РАНГ','PLAYER':'ИГРОК','WINS':'ПОБЕДЫ','WIN RATE':'ВИНРЕЙТ','DEMO DATA — live player rankings will appear when real match data is available.':'ДЕМО-ДАННЫЕ — рейтинг игроков появится после подключения реальных данных матчей.','THREE STEPS. ONE GOAL.':'ТРИ ШАГА. ОДНА ЦЕЛЬ.','CREATE ACCOUNT':'СОЗДАТЬ АККАУНТ','Set up your player identity and get ready to compete.':'Создай профиль игрока и приготовься к соревнованиям.','FIND YOUR MATCH':'НАЙТИ МАТЧ','Join the queue and get matched with players at your level.':'Встань в очередь и играй с соперниками своего уровня.','CLIMB THE RANKS':'ПОДНИМАЙСЯ В РЕЙТИНГЕ','Win matches, earn ELO and make your name known.':'Побеждай, зарабатывай ELO и заявляй о себе.','PLAYER OVERVIEW':'ОБЗОР ИГРОКА','SIGNED IN':'ВЫ ВОШЛИ','WELCOME TO THE ARENA':'ДОБРО ПОЖАЛОВАТЬ НА АРЕНУ','READY TO COMPETE?':'ГОТОВ К СОРЕВНОВАНИЮ?','Your next match starts with one click. Build your team, enter the queue and climb the ladder.':'Твой следующий матч начинается одним нажатием. Собери команду, встань в очередь и поднимайся в рейтинге.','FIND A MATCH ↗':'НАЙТИ МАТЧ ↗','YOUR CURRENT RANK':'ТВОЙ ТЕКУЩИЙ РАНГ','UNRANKED':'БЕЗ РАНГА','Play placement matches to earn your first ELO.':'Сыграй квалификационные матчи, чтобы получить первые очки ELO.','0 / 10 placement matches':'0 / 10 квалификационных матчей','RATING':'РЕЙТИНГ','ELO points':'Очки ELO','After first match':'После первого матча','MATCHES':'МАТЧИ','Played':'СЫГРАНО','W / L':'ПОБЕДЫ / ПОРАЖЕНИЯ','Win / Loss':'Победы / поражения','QUICK PLAY':'БЫСТРАЯ ИГРА','Join the competitive queue and get matched with players.':'Встань в соревновательную очередь и найди соперников.','OPEN MATCHMAKING ↗':'ОТКРЫТЬ ПОДБОР ↗','YOUR PARTY':'ТВОЯ ГРУППА','NOT IN PARTY':'НЕ В ГРУППЕ','Invite friends and build your five-player squad.':'Приглашай друзей и собери команду из пяти игроков.','OPEN PARTY':'ОТКРЫТЬ ГРУППУ','Your account is connected. Competitive stats will populate when match and player-result services are connected.':'Аккаунт подключён. Соревновательная статистика появится после подключения сервисов матчей и результатов игроков.','FIND YOUR NEXT GAME':'НАЙДИ СЛЕДУЮЩУЮ ИГРУ','MATCHMAKING':'ПОДБОР ИГРОКОВ','Choose your queue and prepare to compete.':'Выбери очередь и приготовься к соревнованию.','COMPETITIVE MODE':'СОРЕВНОВАТЕЛЬНЫЙ РЕЖИМ','QUEUE AVAILABLE':'ОЧЕРЕДЬ ДОСТУПНА','STANDARD 5V5':'СТАНДАРТНЫЙ 5 НА 5','Two teams. Five players each. Play to win and earn your place on the leaderboard.':'Две команды по пять игроков. Побеждай и занимай место в рейтинге.','MODE':'РЕЖИМ','REGION':'РЕГИОН','EUROPE':'ЕВРОПА','MAPS':'КАРТЫ','4 MAP POOL':'ПУЛ ИЗ 4 КАРТ','JOIN QUEUE ↗':'ВОЙТИ В ОЧЕРЕДЬ ↗','Live matchmaking requires the server-side queue service.':'Для подбора игроков необходимо подключить серверную очередь.','MAP VOTE POOL':'ПУЛ КАРТ ДЛЯ ГОЛОСОВАНИЯ','4 MAPS':'4 КАРТЫ','POPULAR CLASSIC':'ПОПУЛЯРНАЯ КЛАССИКА','TACTICAL':'ТАКТИЧЕСКАЯ','CONTROL':'КОНТРОЛЬ','Map voting opens after all 10 players accept the match.':'Голосование за карту откроется после подтверждения матча всеми 10 игроками.','MATCH FLOW':'ХОД МАТЧА','Join queue':'Войти в очередь','10 players accept':'10 игроков подтверждают','Map & side vote':'Голосование за карту и сторону','Private lobby':'Приватное лобби','HOW MATCHMAKING WORKS':'КАК РАБОТАЕТ ПОДБОР','Find 10 players':'Найти 10 игроков','Confirm match':'Подтвердить матч','Play & earn ELO':'Играть и получать ELO','PARTY LOBBY':'ГРУППОВОЕ ЛОББИ','Invite friends and queue together. Party members stay on the same team.':'Приглашай друзей и вставайте в очередь вместе. Участники группы остаются в одной команде.','SOLO':'ОДИН','Loading your party…':'Загрузка группы…','CREATE PARTY':'СОЗДАТЬ ГРУППУ','LEAVE PARTY':'ПОКИНУТЬ ГРУППУ','Party size limit: 5 players.':'Максимальный размер группы — 5 игроков.','INVITE A FRIEND':'ПРИГЛАСИТЬ ДРУГА','SEND INVITE':'ОТПРАВИТЬ ПРИГЛАШЕНИЕ','No pending invitations.':'Нет ожидающих приглашений.','SEND':'ОТПРАВИТЬ','Join a party to use chat.':'Вступи в группу, чтобы пользоваться чатом.','PLAYER FRIENDS':'ДРУЗЬЯ ИГРОКА','Find players, send requests and build your squad.':'Ищи игроков, отправляй запросы в друзья и собирай команду.','FIND PLAYERS':'НАЙТИ ИГРОКОВ','Search by exact or partial nickname.':'Поиск по полному или частичному нику.','FRIEND REQUESTS':'ЗАПРОСЫ В ДРУЗЬЯ','Loading requests…':'Загрузка запросов…','YOUR FRIENDS':'ТВОИ ДРУЗЬЯ','Loading friends…':'Загрузка друзей…','GLOBAL RANKINGS':'ГЛОБАЛЬНЫЙ РЕЙТИНГ','Top RE:STRIKE competitors.':'Лучшие игроки RE:STRIKE.','REFRESH ↻':'ОБНОВИТЬ ↻','COUNTRY':'СТРАНА','Loading leaderboard…':'Загрузка рейтинга…','No ranked players yet.':'Пока нет игроков с рейтингом.','Rankings update when player ELO is recorded.':'Рейтинг обновится после записи очков ELO игроков.','YOUR CURRENT GAME':'ТВОЯ ТЕКУЩАЯ ИГРА','Match room, team details and result verification.':'Комната матча, составы команд и проверка результата.','TEAM LINEUP':'СОСТАВ КОМАНД','5V5':'5 НА 5','COUNTER-TERRORISTS':'КОНТРТЕРРОРИСТЫ','TERRORISTS':'ТЕРРОРИСТЫ','5 players · CT side':'5 игроков · сторона КТ','5 players · T side':'5 игроков · сторона Т','SCREENSHOT SUBMISSION':'ОТПРАВКА СКРИНШОТА','POST-MATCH':'ПОСЛЕ МАТЧА','After the game, upload the final scoreboard screenshot here. The verification service will compare player names, teams, kills, deaths, ADR and result.':'После игры загрузи сюда финальный скриншот таблицы результатов. Сервис проверки сравнит имена игроков, команды, убийства, смерти, ADR и итог матча.','＋ UPLOAD SCOREBOARD SCREENSHOT':'＋ ЗАГРУЗИТЬ СКРИНШОТ ТАБЛИЦЫ','PNG, JPG or WEBP · Match result verification':'PNG, JPG или WEBP · Проверка результата матча','No screenshots submitted. Automated verification service is not connected yet.':'Скриншоты ещё не отправлены. Автоматическая проверка пока не подключена.','RESULT & ELO':'РЕЗУЛЬТАТ И ELO','ELO changes only after the match result is verified and finalized once by the server.':'ELO изменится только после проверки результата и его однократного подтверждения сервером.','COMMUNITY TOURNAMENTS':'ТУРНИРЫ СООБЩЕСТВА','TOURNAMENTS COMING SOON':'ТУРНИРЫ СКОРО ПОЯВЯТСЯ','Upcoming brackets and registrations will appear here.':'Здесь появятся будущие сетки турниров и регистрация.','ACHIEVEMENTS & MEDALS':'ДОСТИЖЕНИЯ И МЕДАЛИ','NO MEDALS YET':'ПОКА НЕТ МЕДАЛЕЙ','Achievements unlock as verified matches are recorded.':'Достижения открываются после регистрации подтверждённых матчей.','GLOBAL CHAT':'ОБЩИЙ ЧАТ','CHAT SERVICE NOT CONNECTED':'ЧАТ НЕ ПОДКЛЮЧЁН','Global, party and private match chat will be permission-protected.':'Общий чат, чат группы и приватный чат матча будут защищены правами доступа.','PLAYER SETTINGS':'НАСТРОЙКИ ИГРОКА','English · Русский · Türkçe':'Английский · Русский · Турецкий','Discord authentication and Supabase account security.':'Авторизация через Discord и безопасность аккаунта Supabase.','ADMIN PANEL':'ПАНЕЛЬ АДМИНИСТРАТОРА','RESTRICTED AREA':'ДОСТУП ОГРАНИЧЕН','Admin access and role permissions must be enforced by server-side policies before this panel is enabled.':'Доступ администратора и права ролей должны контролироваться серверными политиками до включения этой панели.','MATCH HISTORY':'ИСТОРИЯ МАТЧЕЙ','Review your previous games and performance.':'Просматривай свои предыдущие матчи и результаты.','NO MATCHES YET':'ПОКА НЕТ МАТЧЕЙ','Your match history will appear here after your first recorded competitive game.':'История матчей появится здесь после первой зарегистрированной соревновательной игры.','YOUR PROFILE':'ТВОЙ ПРОФИЛЬ','Your RE:STRIKE account information.':'Информация твоего аккаунта RE:STRIKE.','ACCOUNT ACTIVE':'АККАУНТ АКТИВЕН','Discord identity will appear after Discord login.':'Данные Discord появятся после входа через Discord.','Discord username and avatar are loaded from authenticated provider metadata when available.':'Имя пользователя и аватар Discord загружаются из данных провайдера после авторизации.','UNOFFICIAL COMMUNITY PROJECT · NOT AFFILIATED WITH FACEIT':'НЕОФИЦИАЛЬНЫЙ ПРОЕКТ СООБЩЕСТВА · НЕ СВЯЗАН С FACEIT','Log in to your RE:STRIKE player account.':'Войди в аккаунт игрока RE:STRIKE.','Create your player account to enter the competitive arena.':'Создай аккаунт игрока, чтобы попасть на соревновательную арену.','CONTINUE WITH DISCORD':'ПРОДОЛЖИТЬ ЧЕРЕЗ DISCORD','DISCORD ONLY':'ТОЛЬКО DISCORD','PLAYER NICKNAME':'ИГРОВОЙ НИК','EMAIL ADDRESS':'ЭЛЕКТРОННАЯ ПОЧТА','PASSWORD':'ПАРОЛЬ','At least 8 characters':'Не менее 8 символов','LOG IN':'ВОЙТИ','CREATE ACCOUNT':'СОЗДАТЬ АККАУНТ','Your in-game name':'Твоё игровое имя','you@example.com':'you@example.com','Could not load rankings: ':'Не удалось загрузить рейтинг: ','Check profiles table access and ELO columns.':'Проверь доступ к таблице profiles и столбцам ELO.','Queue service is not connected yet. Match Lobby will appear only after the server confirms all 10 players have accepted.':'Сервис очереди ещё не подключён. Лобби матча появится только после подтверждения сервером, что все 10 игроков приняли матч.','No screenshots selected.':'Скриншоты не выбраны.','Selected scoreboard screenshot':'Выбранный скриншот таблицы результатов'

    ,
      "NOTIFICATIONS":"УВЕДОМЛЕНИЯ",
      "YOUR UPDATES":"ВАШИ ОБНОВЛЕНИЯ",
      "RECENT NOTIFICATIONS":"ПОСЛЕДНИЕ УВЕДОМЛЕНИЯ",
      "Friend requests, party invites and ELO changes.":"Заявки в друзья, приглашения в группу и изменения ELO.",
      "REFRESH ↻":"ОБНОВИТЬ ↻",
      "MARK ALL READ":"ОТМЕТИТЬ ВСЁ ПРОЧИТАННЫМ",
      "MARK READ":"ПРОЧИТАНО",
      "Loading notifications…":"Загрузка уведомлений…",
      "You have no notifications yet.":"У вас пока нет уведомлений.",
      "A player":"Игрок",
      " sent you a friend request.":" отправил вам заявку в друзья.",
      " accepted your friend request.":" принял вашу заявку в друзья.",
      " invited you to a party.":" пригласил вас в группу.",
      "A match is ready. Open matchmaking to respond.":"Матч готов. Откройте подбор игроков, чтобы ответить.",
      "Your match result has been confirmed.":"Результат вашего матча подтверждён.",
      "Your ELO changed by ":"Ваш ELO изменился на ",
      " total).":", всего).",
      "PLAYER":"ИГРОК",
      "OVERVIEW":"ОБЗОР",
      "READY TO COMPETE?":"ГОТОВ К СОРЕВНОВАНИЮ?",
      "QUICK PLAY":"БЫСТРАЯ ИГРА",
      "RATING":"РЕЙТИНГ",
      "WIN RATE":"ПРОЦЕНТ ПОБЕД",
      "MATCHES":"МАТЧИ",
      "ELO points":"Очки ELO",
      "YOUR PARTY":"ТВОЯ ГРУППА",
      "ADMIN PANEL":"ПАНЕЛЬ АДМИНИСТРАТОРА",
      "STAFF TOOLS":"ИНСТРУМЕНТЫ ПЕРСОНАЛА",
      "MEMBER LIST":"СПИСОК УЧАСТНИКОВ",
      "Search nickname or Player ID":"Поиск по нику или ID игрока"
    },
    tr:{
      'HOME':'ANA SAYFA','LEADERBOARD':'SIRALAMA','HOW TO PLAY':'NASIL OYNANIR','LANG':'DİL',
      'Overview':'Genel Bakış','Play 5v5':'5e5 Oyna','Party / Lobby':'Takım / Lobi','Friends':'Arkadaşlar','Rankings':'Sıralama','Match history':'Maç Geçmişi','Profile':'Profil','Tournaments':'Turnuvalar','Achievements':'Başarımlar','Chat':'Sohbet','Settings':'Ayarlar','Admin Panel':'Yönetici Paneli',
      'COMPETE':'REKABET ET','YOUR PROGRESS':'İLERLEMEN','COMMUNITY':'TOPLULUK',
      'PLAYER OVERVIEW':'OYUNCU GENEL BAKIŞ','COMPETITIVE MATCHMAKING':'REKABETÇİ EŞLEŞTİRME','MATCH LOBBY':'MAÇ LOBİSİ','PARTY / LOBBY':'TAKIM / LOBİ','PLAYER FRIENDS':'OYUNCU ARKADAŞLARI','GLOBAL RANKINGS':'GLOBAL SIRALAMA','MATCH HISTORY':'MAÇ GEÇMİŞİ','PLAYER PROFILE':'OYUNCU PROFİLİ','TOURNAMENTS':'TURNUVALAR','ACHIEVEMENTS':'BAŞARIMLAR','COMMUNITY CHAT':'TOPLULUK SOHBETİ','PLAYER SETTINGS':'OYUNCU AYARLARI','ADMIN PANEL':'YÖNETİCİ PANELİ',
      'STAFF TOOLS':'YÖNETİM ARAÇLARI','ADMIN ':'YÖNETİCİ ',' PANEL':' PANELİ','Manage registered members and community roles.':'Kayıtlı üyeleri ve topluluk rollerini yönetin.',
      'MEMBER LIST':'ÜYE LİSTESİ','— MEMBERS':'— ÜYE','Search nickname or Player ID':'Takma ad veya Oyuncu ID ara','SEARCH':'ARA','Loading members…':'Üyeler yükleniyor…','Role updated.':'Rol güncellendi.','Showing ':'Gösterilen ',' registered members.':' kayıtlı üye.','Could not update role: ':'Rol güncellenemedi: ',
      'YOUR PARTY':'TAKIMIN','INVITE A FRIEND':'ARKADAŞ DAVET ET','PARTY CHAT':'TAKIM SOHBETİ','CREATE PARTY':'TAKIM OLUŞTUR','SEND INVITE':'DAVET GÖNDER','No pending invitations':'Bekleyen davet yok','Join a party to use chat.':'Sohbet için bir takıma katıl.','Loading your party…':'Takımın yükleniyor…','SOLO':'TEK','PLAY TOGETHER':'BİRLİKTE OYNA',
      'ACCOUNT':'HESAP','LANGUAGE':'DİL','ACCOUNT SECURITY':'HESAP GÜVENLİĞİ','English · Русский · Türkçe':'İngilizce · Rusça · Türkçe','Discord authentication and Supabase account security.':'Discord kimlik doğrulaması ve Supabase hesap güvenliği.',
      'NO MATCHES YET':'HENÜZ MAÇ YOK','Your match history will appear here after your first recorded competitive game.':'İlk rekabetçi maçından sonra maç geçmişin burada görünecek.',
      'PLAYER IDENTITY':'OYUNCU KİMLİĞİ','PROFILE':'PROFİL','Your RE:STRIKE account information.':'RE:STRIKE hesap bilgilerin.','ACCOUNT ACTIVE':'HESAP AKTİF','MEMBER':'ÜYE','SERVER LEADER':'SUNUCU LİDERİ','MODERATOR':'MODERATÖR','STAFF':'EKİP','SUPPORT':'DESTEK',
      'COMPETE TOGETHER':'BİRLİKTE YARIŞ','COMMUNITY TOURNAMENTS':'TOPLULUK TURNUVALARI','TOURNAMENTS COMING SOON':'TURNUVALAR YAKINDA','Upcoming brackets and registrations will appear here.':'Yaklaşan turnuva tabloları ve kayıtlar burada görünecek.',
      'YOUR MILESTONES':'KİLOMETRE TAŞLARIN','ACHIEVEMENTS & ':'BAŞARIMLAR VE ','MEDALS':'MADALYALAR','NO MEDALS YET':'HENÜZ MADALYA YOK','Achievements unlock as verified matches are recorded.':'Onaylanmış maçlar kaydedildikçe başarımlar açılır.',
      'GLOBAL CHAT':'GENEL SOHBET','CHAT SERVICE NOT CONNECTED':'SOHBET HİZMETİ BAĞLI DEĞİL','Global, party and private match chat will be permission-protected.':'Genel, takım ve özel maç sohbetleri izinlerle korunacaktır.',
      'YOUR COMPETITIVE RECORD':'REKABETÇİ KAYDIN','MATCH ':'MAÇ ','Review your previous games and performance.':'Önceki oyunlarını ve performansını incele.',
      'TEAM LINEUP':'TAKIM KADROSU','COUNTER-TERRORISTS':'ANTI-TERÖRİSTLER','TERRORISTS':'TERÖRİSTLER','5 players · CT side':'5 oyuncu · CT tarafı','5 players · T side':'5 oyuncu · T tarafı','READY':'HAZIR',
      'SCREENSHOT SUBMISSION':'EKRAN GÖRÜNTÜSÜ GÖNDER','POST-MATCH':'MAÇ SONRASI','RESULT & ELO':'SONUÇ VE ELO','＋ UPLOAD SCOREBOARD SCREENSHOT':'＋ SKOR TABLOSU GÖRÜNTÜSÜ YÜKLE','No screenshots submitted. Automated verification service is not connected yet.':'Henüz ekran görüntüsü gönderilmedi. Otomatik doğrulama hizmeti bağlı değil.'
,

      'PROVE YOUR SKILL.':'BECERİNİ KANITLA.','Queue up. Face the best. Climb the ranks. Every match is a chance to make your mark.':'Sıraya gir, en iyilerle karşılaş ve sıralamada yüksel. Her maç kendini kanıtlamak için bir fırsat.','START PLAYING ↗':'OYNAMAYA BAŞLA ↗','VIEW RANKINGS →':'SIRALAMAYI GÖR →','COMPETITIVE':'REKABETÇİ','QUEUE ACCESS':'SIRA ERİŞİMİ','RANKED SYSTEM':'SIRALAMA SİSTEMİ','TOP PLAYERS':'EN İYİ OYUNCULAR','FULL LEADERBOARD ↗':'TÜM SIRALAMA ↗','RANK':'RÜTBE','PLAYER':'OYUNCU','WINS':'GALİBİYET','WIN RATE':'KAZANMA ORANI','DEMO DATA — live player rankings will appear when real match data is available.':'DEMO VERİSİ — gerçek maç verileri geldiğinde oyuncu sıralaması görüntülenecek.','THREE STEPS. ONE GOAL.':'ÜÇ ADIM. TEK HEDEF.','CREATE ACCOUNT':'HESAP OLUŞTUR','Set up your player identity and get ready to compete.':'Oyuncu profilini oluştur ve rekabete hazırlan.','FIND YOUR MATCH':'MAÇINI BUL','Join the queue and get matched with players at your level.':'Sıraya katıl ve seviyene uygun oyuncularla eşleş.','CLIMB THE RANKS':'SIRALAMADA YÜKSEL','Win matches, earn ELO and make your name known.':'Maçları kazan, ELO kazan ve adını duyur.','PLAYER OVERVIEW':'OYUNCU GENEL BAKIŞI','SIGNED IN':'OTURUM AÇILDI','WELCOME TO THE ARENA':'ARENAYA HOŞ GELDİN','READY TO COMPETE?':'REKABETE HAZIR MISIN?','Your next match starts with one click. Build your team, enter the queue and climb the ladder.':'Bir sonraki maçın tek tıkla başlar. Takımını kur, sıraya gir ve sıralamada yüksel.','FIND A MATCH ↗':'MAÇ BUL ↗','YOUR CURRENT RANK':'MEVCUT RÜTBEN','UNRANKED':'RÜTBESİZ','Play placement matches to earn your first ELO.':'İlk ELO puanlarını kazanmak için yerleştirme maçları oyna.','0 / 10 placement matches':'0 / 10 yerleştirme maçı','RATING':'PUAN','ELO points':'ELO puanı','After first match':'İlk maçtan sonra','MATCHES':'MAÇLAR','Played':'OYNANDI','W / L':'G / M','Win / Loss':'Galibiyet / Mağlubiyet','QUICK PLAY':'HIZLI OYUN','Join the competitive queue and get matched with players.':'Rekabetçi sıraya katıl ve oyuncularla eşleş.','OPEN MATCHMAKING ↗':'EŞLEŞTİRMEYİ AÇ ↗','YOUR PARTY':'TAKIMIN','NOT IN PARTY':'TAKIMDA DEĞİL','Invite friends and build your five-player squad.':'Arkadaşlarını davet et ve beş kişilik takımını kur.','OPEN PARTY':'TAKIMI AÇ','Your account is connected. Competitive stats will populate when match and player-result services are connected.':'Hesabın bağlı. Rekabet istatistikleri maç ve oyuncu sonuç servisleri bağlandığında görüntülenecek.','FIND YOUR NEXT GAME':'SONRAKİ OYUNUNU BUL','MATCHMAKING':'EŞLEŞTİRME','Choose your queue and prepare to compete.':'Sıranı seç ve rekabete hazırlan.','COMPETITIVE MODE':'REKABETÇİ MOD','QUEUE AVAILABLE':'SIRA KULLANILABİLİR','STANDARD 5V5':'STANDART 5E5','Two teams. Five players each. Play to win and earn your place on the leaderboard.':'İki takım, her takımda beş oyuncu. Kazan ve sıralamada yerini al.','MODE':'MOD','REGION':'BÖLGE','EUROPE':'AVRUPA','MAPS':'HARİTALAR','4 MAP POOL':'4 HARİTALIK HAVUZ','JOIN QUEUE ↗':'SIRAYA KATIL ↗','Live matchmaking requires the server-side queue service.':'Canlı eşleştirme için sunucu tarafı sıra hizmeti gerekir.','MAP VOTE POOL':'HARİTA OYLAMA HAVUZU','4 MAPS':'4 HARİTA','POPULAR CLASSIC':'POPÜLER KLASİK','TACTICAL':'TAKTİKSEL','CONTROL':'KONTROL','Map voting opens after all 10 players accept the match.':'Harita oylaması 10 oyuncunun tamamı maçı kabul ettikten sonra açılır.','MATCH FLOW':'MAÇ AKIŞI','Join queue':'Sıraya katıl','10 players accept':'10 oyuncu kabul eder','Map & side vote':'Harita ve taraf oylaması','Private lobby':'Özel lobi','HOW MATCHMAKING WORKS':'EŞLEŞTİRME NASIL ÇALIŞIR','Find 10 players':'10 oyuncu bul','Confirm match':'Maçı onayla','Play & earn ELO':'Oyna ve ELO kazan','PARTY LOBBY':'TAKIM LOBİSİ','Invite friends and queue together. Party members stay on the same team.':'Arkadaşlarını davet et ve birlikte sıraya gir. Takım üyeleri aynı tarafta kalır.','SOLO':'TEK','Loading your party…':'Takımın yükleniyor…','CREATE PARTY':'TAKIM OLUŞTUR','LEAVE PARTY':'TAKIMDAN AYRIL','Party size limit: 5 players.':'Takım en fazla 5 oyuncudan oluşabilir.','INVITE A FRIEND':'ARKADAŞ DAVET ET','SEND INVITE':'DAVET GÖNDER','No pending invitations.':'Bekleyen davet yok.','SEND':'GÖNDER','Join a party to use chat.':'Sohbeti kullanmak için bir takıma katıl.','PLAYER FRIENDS':'OYUNCU ARKADAŞLARI','Find players, send requests and build your squad.':'Oyuncuları bul, arkadaşlık isteği gönder ve takımını kur.','FIND PLAYERS':'OYUNCU BUL','Search by exact or partial nickname.':'Tam veya kısmi takma adla ara.','FRIEND REQUESTS':'ARKADAŞLIK İSTEKLERİ','Loading requests…':'İstekler yükleniyor…','YOUR FRIENDS':'ARKADAŞLARIN','Loading friends…':'Arkadaşlar yükleniyor…','GLOBAL RANKINGS':'GENEL SIRALAMA','Top RE:STRIKE competitors.':'En iyi RE:STRIKE oyuncuları.','REFRESH ↻':'YENİLE ↻','COUNTRY':'ÜLKE','Loading leaderboard…':'Sıralama yükleniyor…','No ranked players yet.':'Henüz sıralanmış oyuncu yok.','Rankings update when player ELO is recorded.':'Oyuncu ELO puanları kaydedildiğinde sıralama güncellenir.','YOUR CURRENT GAME':'MEVCUT MAÇIN','Match room, team details and result verification.':'Maç odası, takım ayrıntıları ve sonuç doğrulaması.','TEAM LINEUP':'TAKIM KADROSU','5V5':'5E5','COUNTER-TERRORISTS':'ANTI-TERÖRİSTLER','TERRORISTS':'TERÖRİSTLER','5 players · CT side':'5 oyuncu · CT tarafı','5 players · T side':'5 oyuncu · T tarafı','SCREENSHOT SUBMISSION':'EKRAN GÖRÜNTÜSÜ GÖNDERİMİ','POST-MATCH':'MAÇ SONRASI','After the game, upload the final scoreboard screenshot here. The verification service will compare player names, teams, kills, deaths, ADR and result.':'Oyun bittikten sonra son skor tablosunun ekran görüntüsünü buraya yükle. Doğrulama servisi oyuncu adlarını, takımları, öldürmeleri, ölümleri, ADR ve sonucu karşılaştırır.','＋ UPLOAD SCOREBOARD SCREENSHOT':'＋ SKOR TABLOSU EKRAN GÖRÜNTÜSÜ YÜKLE','PNG, JPG or WEBP · Match result verification':'PNG, JPG veya WEBP · Maç sonucu doğrulaması','No screenshots submitted. Automated verification service is not connected yet.':'Henüz ekran görüntüsü gönderilmedi. Otomatik doğrulama servisi henüz bağlı değil.','RESULT & ELO':'SONUÇ VE ELO','ELO changes only after the match result is verified and finalized once by the server.':'ELO yalnızca maç sonucu doğrulanıp sunucu tarafından bir kez kesinleştirildikten sonra değişir.','COMMUNITY TOURNAMENTS':'TOPLULUK TURNUVALARI','TOURNAMENTS COMING SOON':'TURNUVALAR YAKINDA','Upcoming brackets and registrations will appear here.':'Yaklaşan turnuva tabloları ve kayıtlar burada görüntülenecek.','ACHIEVEMENTS & MEDALS':'BAŞARIMLAR VE MADALYALAR','NO MEDALS YET':'HENÜZ MADALYA YOK','Achievements unlock as verified matches are recorded.':'Doğrulanmış maçlar kaydedildikçe başarımlar açılır.','GLOBAL CHAT':'GENEL SOHBET','CHAT SERVICE NOT CONNECTED':'SOHBET HİZMETİ BAĞLI DEĞİL','Global, party and private match chat will be permission-protected.':'Genel, takım ve özel maç sohbetleri izinlerle korunacaktır.','PLAYER SETTINGS':'OYUNCU AYARLARI','English · Русский · Türkçe':'İngilizce · Rusça · Türkçe','Discord authentication and Supabase account security.':'Discord kimlik doğrulaması ve Supabase hesap güvenliği.','ADMIN PANEL':'YÖNETİCİ PANELİ','RESTRICTED AREA':'KISITLI ALAN','Admin access and role permissions must be enforced by server-side policies before this panel is enabled.':'Bu panel etkinleştirilmeden önce yönetici erişimi ve rol izinleri sunucu politikalarıyla uygulanmalıdır.','MATCH HISTORY':'MAÇ GEÇMİŞİ','Review your previous games and performance.':'Önceki maçlarını ve performansını incele.','NO MATCHES YET':'HENÜZ MAÇ YOK','Your match history will appear here after your first recorded competitive game.':'İlk rekabetçi maçın kaydedildikten sonra maç geçmişin burada görünecek.','YOUR PROFILE':'PROFİLİN','Your RE:STRIKE account information.':'RE:STRIKE hesap bilgilerin.','ACCOUNT ACTIVE':'HESAP AKTİF','Discord identity will appear after Discord login.':'Discord bilgilerin Discord ile giriş yaptıktan sonra görüntülenir.','Discord username and avatar are loaded from authenticated provider metadata when available.':'Discord kullanıcı adı ve avatarı, mevcut olduğunda doğrulanmış sağlayıcı bilgilerinden yüklenir.','UNOFFICIAL COMMUNITY PROJECT · NOT AFFILIATED WITH FACEIT':'RESMÎ OLMAYAN TOPLULUK PROJESİ · FACEIT İLE BAĞLANTILI DEĞİLDİR','Log in to your RE:STRIKE player account.':'RE:STRIKE oyuncu hesabına giriş yap.','Create your player account to enter the competitive arena.':'Rekabetçi arenaya girmek için oyuncu hesabını oluştur.','CONTINUE WITH DISCORD':'DISCORD İLE DEVAM ET','DISCORD ONLY':'YALNIZCA DISCORD','PLAYER NICKNAME':'OYUNCU TAKMA ADI','EMAIL ADDRESS':'E-POSTA ADRESİ','PASSWORD':'ŞİFRE','At least 8 characters':'En az 8 karakter','LOG IN':'GİRİŞ YAP','CREATE ACCOUNT':'HESAP OLUŞTUR','Your in-game name':'Oyun içi adın','you@example.com':'you@example.com','Could not load rankings: ':'Sıralama yüklenemedi: ','Check profiles table access and ELO columns.':'profiles tablosu erişimini ve ELO sütunlarını kontrol et.','Queue service is not connected yet. Match Lobby will appear only after the server confirms all 10 players have accepted.':'Sıra hizmeti henüz bağlı değil. Maç lobisi yalnızca sunucu 10 oyuncunun tamamının kabul ettiğini doğruladığında açılır.','No screenshots selected.':'Ekran görüntüsü seçilmedi.','Selected scoreboard screenshot':'Seçilen skor tablosu ekran görüntüsü'

    ,
      "NOTIFICATIONS":"BİLDİRİMLER",
      "YOUR UPDATES":"GÜNCELLEMELERİN",
      "RECENT NOTIFICATIONS":"SON BİLDİRİMLER",
      "Friend requests, party invites and ELO changes.":"Arkadaşlık istekleri, takım davetleri ve ELO değişiklikleri.",
      "REFRESH ↻":"YENİLE ↻",
      "MARK ALL READ":"TÜMÜNÜ OKUNDU İŞARETLE",
      "MARK READ":"OKUNDU İŞARETLE",
      "Loading notifications…":"Bildirimler yükleniyor…",
      "You have no notifications yet.":"Henüz bildirimin yok.",
      "A player":"Bir oyuncu",
      " sent you a friend request.":" sana arkadaşlık isteği gönderdi.",
      " accepted your friend request.":" arkadaşlık isteğini kabul etti.",
      " invited you to a party.":" seni takıma davet etti.",
      "A match is ready. Open matchmaking to respond.":"Maç hazır. Yanıt vermek için eşleştirmeyi aç.",
      "Your match result has been confirmed.":"Maç sonucun onaylandı.",
      "Your ELO changed by ":"ELO puanın şu kadar değişti: ",
      " total).":", toplam).",
      "PLAYER":"OYUNCU",
      "OVERVIEW":"GENEL BAKIŞ",
      "READY TO COMPETE?":"REKABETE HAZIR MISIN?",
      "QUICK PLAY":"HIZLI OYUN",
      "RATING":"PUAN",
      "WIN RATE":"KAZANMA ORANI",
      "MATCHES":"MAÇLAR",
      "ELO points":"ELO puanı",
      "YOUR PARTY":"TAKIMIN",
      "ADMIN PANEL":"YÖNETİCİ PANELİ",
      "STAFF TOOLS":"EKİP ARAÇLARI",
      "MEMBER LIST":"ÜYE LİSTESİ",
      "Search nickname or Player ID":"Takma ad veya Oyuncu ID ara"
    }
  };
  // Interface text that had no translation yet: [English, Russian, Turkish].
  // Entries that start or end with a space are matched inside longer dynamic messages.
  [
    ['PLAY NOW ↗','ИГРАТЬ ↗','HEMEN OYNA ↗'],['OPEN DASHBOARD','ОТКРЫТЬ КАБИНЕТ','PANELİ AÇ'],['LOG OUT ↗','ВЫЙТИ ↗','ÇIKIŞ YAP ↗'],
    ['THE COMPETITIVE ARENA FOR RE:STRIKE','СОРЕВНОВАТЕЛЬНАЯ АРЕНА RE:STRIKE','RE:STRIKE REKABET ARENASI'],
    ['ARENA // ONLINE','АРЕНА // ОНЛАЙН','ARENA // ÇEVRİMİÇİ'],['RE:STRIKE ARENA','АРЕНА RE:STRIKE','RE:STRIKE ARENASI'],
    ['THE CLIMB STARTS HERE','ВОСХОЖДЕНИЕ НАЧИНАЕТСЯ ЗДЕСЬ','TIRMANIŞ BURADA BAŞLIYOR'],['YOUR NEXT MATCH IS WAITING','ТВОЙ СЛЕДУЮЩИЙ МАТЧ ЖДЁТ','SIRADAKİ MAÇIN SENİ BEKLİYOR'],
    ['ENTER THE ARENA','ВОЙДИ НА АРЕНУ','ARENAYA GİR'],['CREATE YOUR ACCOUNT.','СОЗДАЙ СВОЙ АККАУНТ.','HESABINI OLUŞTUR.'],['WELCOME BACK.','С ВОЗВРАЩЕНИЕМ.','TEKRAR HOŞ GELDİN.'],
    ['CONNECTING TO DISCORD…','ПОДКЛЮЧЕНИЕ К DISCORD…','DISCORD\'A BAĞLANILIYOR…'],
    ['RS-FACEIT MEMBER','УЧАСТНИК RS-FACEIT','RS-FACEIT ÜYESİ'],['RS-FACEIT COMPETITIVE','СОРЕВНОВАНИЯ RS-FACEIT','RS-FACEIT REKABET'],
    ['Match Lobby','Лобби матча','Maç Lobisi'],['Notifications','Уведомления','Bildirimler'],['SYSTEM ONLINE','СИСТЕМА ОНЛАЙН','SİSTEM ÇEVRİMİÇİ'],
    ['YOUR COMPETITIVE HUB','ТВОЙ ИГРОВОЙ ЦЕНТР','REKABET MERKEZİN'],
    ['Find your five. Enter the arena. Win your matches. Build your rank and make every round count.','Собери свою пятёрку. Выйди на арену. Побеждай в матчах. Повышай ранг и цени каждый раунд.','Beşlini kur. Arenaya gir. Maçlarını kazan. Rütbeni yükselt ve her raundun hakkını ver.'],
    ['PLAY 5V5 NOW ↗','ИГРАТЬ 5 НА 5 ↗','ŞİMDİ 5E5 OYNA ↗'],['● QUEUE AVAILABLE','● ОЧЕРЕДЬ ДОСТУПНА','● SIRA AÇIK'],['CLASSIC','КЛАССИКА','KLASİK'],
    ['YOUR COMMUNITY','ТВОЁ СООБЩЕСТВО','TOPLULUĞUN'],['PENDING PARTY INVITES','ПРИГЛАШЕНИЯ В ГРУППУ','BEKLEYEN TAKIM DAVETLERİ'],
    ['Waiting for player','Ожидание игрока','Oyuncu bekleniyor'],['EMPTY','ПУСТО','BOŞ'],['LEADER','ЛИДЕР','LİDER'],
    ['You are not in a party. Create one and invite up to 4 friends.','Вы не в группе. Создайте её и пригласите до 4 друзей.','Bir takımda değilsin. Takım oluştur ve en fazla 4 arkadaşını davet et.'],
    ['You are the party leader. Invite friends to fill your squad.','Вы лидер группы. Пригласите друзей, чтобы заполнить состав.','Takım liderisin. Kadronu tamamlamak için arkadaşlarını davet et.'],
    ['You are in this party. Only the leader can invite players.','Вы в этой группе. Приглашать игроков может только лидер.','Bu takımdasın. Yalnızca lider oyuncu davet edebilir.'],
    ['No messages yet. Say hello to your party.','Сообщений пока нет. Поздоровайтесь с группой.','Henüz mesaj yok. Takımına merhaba de.'],
    ['No new friend requests.','Новых заявок в друзья нет.','Yeni arkadaşlık isteği yok.'],['No friends yet. Search for players above.','Друзей пока нет. Найдите игроков через поиск.','Henüz arkadaşın yok. Aramayla oyuncu bul.'],
    ['ADD FRIEND','ДОБАВИТЬ В ДРУЗЬЯ','ARKADAŞ EKLE'],['REQUEST SENT','ЗАЯВКА ОТПРАВЛЕНА','İSTEK GÖNDERİLDİ'],['REQUEST RECEIVED','ЗАЯВКА ПОЛУЧЕНА','İSTEK ALINDI'],['FRIENDS','ДРУЗЬЯ','ARKADAŞLAR'],['ACCEPT','ПРИНЯТЬ','KABUL ET'],['REMOVE','УДАЛИТЬ','KALDIR'],['JOIN','ВСТУПИТЬ','KATIL'],
    ['No players found.','Игроки не найдены.','Oyuncu bulunamadı.'],['Searching…','Поиск…','Aranıyor…'],
    ['Loading global rankings…','Загрузка мирового рейтинга…','Global sıralama yükleniyor…'],
    ['EDIT FACEIT PROFILE','ИЗМЕНИТЬ ПРОФИЛЬ FACEIT','FACEIT PROFİLİNİ DÜZENLE'],['PUBLIC PLAYER NAME','ПУБЛИЧНОЕ ИМЯ ИГРОКА','HERKESE AÇIK OYUNCU ADI'],['FACEIT NAME','ИМЯ FACEIT','FACEIT ADI'],['DISPLAY NAME','ОТОБРАЖАЕМОЕ ИМЯ','GÖRÜNEN AD'],
    ['SAVE PROFILE','СОХРАНИТЬ ПРОФИЛЬ','PROFİLİ KAYDET'],['SAVING…','СОХРАНЕНИЕ…','KAYDEDİLİYOR…'],
    ['Your Discord login stays connected. You can change your public FACEIT name here.','Вход через Discord останется подключённым. Здесь можно изменить публичное имя FACEIT.','Discord girişin bağlı kalır. Herkese açık FACEIT adını buradan değiştirebilirsin.'],
    ['Profile saved successfully. Your Discord account remains linked.','Профиль сохранён. Аккаунт Discord остаётся привязанным.','Profil kaydedildi. Discord hesabın bağlı kalmaya devam ediyor.'],
    ['Toggle navigation','Открыть или закрыть меню','Menüyü aç veya kapat'],['Language','Язык','Dil'],['Player navigation','Меню игрока','Oyuncu menüsü'],['Open player menu','Открыть меню игрока','Oyuncu menüsünü aç'],['Close player menu','Закрыть меню игрока','Oyuncu menüsünü kapat'],['Close','Закрыть','Kapat'],
    ['Search by player nickname','Поиск по нику игрока','Oyuncu takma adıyla ara'],['Enter player nickname','Введите ник игрока','Oyuncu takma adını gir'],['Write a message…','Напишите сообщение…','Bir mesaj yaz…'],['Choose a unique name','Выберите уникальное имя','Benzersiz bir ad seç'],['Your display name','Ваше отображаемое имя','Görünen adın'],
    ['JOINING…','ВХОД В ОЧЕРЕДЬ…','KATILINIYOR…'],['IN QUEUE','В ОЧЕРЕДИ','SIRADA'],['MATCH FOUND','МАТЧ НАЙДЕН','MAÇ BULUNDU'],['MATCH LIVE','МАТЧ ИДЁТ','MAÇ CANLI'],
    ['CANCEL SEARCH','ОТМЕНИТЬ ПОИСК','ARAMAYI İPTAL ET'],['CANCELLING…','ОТМЕНА…','İPTAL EDİLİYOR…'],['ACCEPT MATCH','ПРИНЯТЬ МАТЧ','MAÇI KABUL ET'],['DECLINE','ОТКЛОНИТЬ','REDDET'],
    ['SEARCHING FOR 10 PLAYERS • ','ПОИСК 10 ИГРОКОВ • ','10 OYUNCU ARANIYOR • '],
    ['  |  The first 10 players are matched together; teams are randomized.','  |  Первые 10 игроков попадают в один матч; команды выбираются случайно.','  |  İlk 10 oyuncu eşleşir; takımlar rastgele belirlenir.'],
    ['MATCH FOUND! Review and accept the match. The lobby opens only after all 10 players accept.','МАТЧ НАЙДЕН! Примите матч. Лобби откроется, когда его примут все 10 игроков.','MAÇ BULUNDU! Maçı kabul et. Lobi, 10 oyuncunun tamamı kabul edince açılır.'],
    ['You accepted the match. Waiting for the other players to accept…','Вы приняли матч. Ожидаем остальных игроков…','Maçı kabul ettin. Diğer oyuncular bekleniyor…'],
    ['You declined the match. The other players can return to the queue.','Вы отклонили матч. Остальные игроки могут вернуться в очередь.','Maçı reddettin. Diğer oyuncular sıraya dönebilir.'],
    ['All 10 players accepted. Match lobby is ready.','Все 10 игроков приняли матч. Лобби готово.','10 oyuncunun tamamı kabul etti. Maç lobisi hazır.'],
    ['You are no longer in the queue. Press JOIN QUEUE to search again.','Вы больше не в очереди. Нажмите «Войти в очередь», чтобы начать поиск снова.','Artık sırada değilsin. Tekrar aramak için sıraya katıl.'],
    ['The match was cancelled or you left the queue. Press JOIN QUEUE to search again.','Матч отменён или вы вышли из очереди. Войдите в очередь, чтобы начать поиск снова.','Maç iptal edildi veya sıradan çıktın. Tekrar aramak için sıraya katıl.'],
    ['This match was cancelled. You can join the queue again.','Матч отменён. Вы можете снова войти в очередь.','Bu maç iptal edildi. Tekrar sıraya katılabilirsin.'],
    ['This match has ended. You can join the queue again.','Матч завершён. Вы можете снова войти в очередь.','Bu maç sona erdi. Tekrar sıraya katılabilirsin.'],
    ['Search cancelled. You can join the queue again whenever you are ready.','Поиск отменён. Вы можете войти в очередь снова, когда будете готовы.','Arama iptal edildi. Hazır olduğunda tekrar sıraya katılabilirsin.'],
    ['Could not join queue: ','Не удалось войти в очередь: ','Sıraya katılınamadı: '],['Could not cancel search: ','Не удалось отменить поиск: ','Arama iptal edilemedi: '],['Could not submit your response: ','Не удалось отправить ответ: ','Yanıtın gönderilemedi: '],['Matchmaking connection error: ','Ошибка соединения при подборе: ','Eşleştirme bağlantı hatası: ']
    ,['MAPS','КАРТЫ','HARİTALAR'],['MAP POOL','ПУЛ КАРТ','HARİTA HAVUZU'],['PLAY NOW','ИГРАТЬ','HEMEN OYNA'],['START PLAYING','НАЧАТЬ ИГРАТЬ','OYNAMAYA BAŞLA'],['VIEW RANKINGS','СМОТРЕТЬ РЕЙТИНГ','SIRALAMAYI GÖR'],['LOG OUT','ВЫЙТИ','ÇIKIŞ YAP'],['Search players','Поиск игроков','Oyuncu ara'],['Your profile','Ваш профиль','Profilin'],['Quick navigation','Быстрая навигация','Hızlı gezinme'],
    ['LEVEL','УРОВЕНЬ','SEVİYE'],['Join the queue and get matched with nine other players.','Встань в очередь и сыграй с девятью другими игроками.','Sıraya gir ve dokuz oyuncuyla eşleş.'],['Rankings are not available right now.','Рейтинг сейчас недоступен.','Sıralama şu anda kullanılamıyor.'],['RE STRIKE home','Главная RE:STRIKE','RE:STRIKE ana sayfa'],
    ['Match Room','Комната матча','Maç Odası'],['MATCH ROOM','КОМНАТА МАТЧА','MAÇ ODASI'],['Party','Группа','Takım'],['Play','Играть','Oyna'],['READY TO COMPETE','ГОТОВ К ИГРЕ','REKABETE HAZIR'],
    ['Loading your profile…','Загрузка профиля…','Profilin yükleniyor…'],['FIND A MATCH','НАЙТИ МАТЧ','MAÇ BUL'],['5v5 competitive. Ten players, random teams.','Соревновательный режим 5 на 5. Десять игроков, случайные команды.','Rekabetçi 5e5. On oyuncu, rastgele takımlar.'],['PLAY 5V5 NOW','ИГРАТЬ 5 НА 5','ŞİMDİ 5E5 OYNA'],
    ['RECENT MATCHES','ПОСЛЕДНИЕ МАТЧИ','SON MAÇLAR'],['VIEW ALL','ВСЕ','TÜMÜ'],['FRIENDS LEADERBOARD','РЕЙТИНГ ДРУЗЕЙ','ARKADAŞ SIRALAMASI'],['LOSSES','ПОРАЖЕНИЯ','MAĞLUBİYET'],['WINS','ПОБЕДЫ','GALİBİYET'],['WIN RATE','ПРОЦЕНТ ПОБЕД','KAZANMA ORANI'],['K/D RATIO','K/D','K/D ORANI'],['AVG KILLS','УБИЙСТВ ЗА МАТЧ','ORT. ÖLDÜRME'],
    ['WIN','ПОБЕДА','GALİBİYET'],['LOSS','ПОРАЖЕНИЕ','MAĞLUBİYET'],['DRAW','НИЧЬЯ','BERABERE'],['LIVE','ИДЁТ','CANLI'],['PENDING','ОЖИДАНИЕ','BEKLİYOR'],['NO RESULT','НЕТ ИТОГА','SONUÇ YOK'],
    [' ELO to level ',' ELO до уровня ',' ELO sonra seviye '],['Highest level reached','Достигнут максимальный уровень','En yüksek seviyeye ulaşıldı'],['Add friends to compare your ELO with them.','Добавьте друзей, чтобы сравнить ELO.','ELO karşılaştırmak için arkadaş ekle.'],
    ['ELO TREND','ДИНАМИКА ELO','ELO GRAFİĞİ'],['MAP PERFORMANCE','СТАТИСТИКА ПО КАРТАМ','HARİTA PERFORMANSI'],['Map results appear after your first finished match.','Статистика по картам появится после первого завершённого матча.','Harita sonuçları ilk biten maçından sonra görünür.'],['Your ELO graph appears after two rated matches.','График ELO появится после двух рейтинговых матчей.','ELO grafiğin iki dereceli maçtan sonra görünür.'],['DISCORD VERIFIED','DISCORD ПОДТВЕРЖДЁН','DISCORD ONAYLI'],
    ['This player has no recorded matches yet.','У этого игрока пока нет записанных матчей.','Bu oyuncunun henüz kayıtlı maçı yok.'],['No finished matches yet.','Завершённых матчей пока нет.','Henüz biten maç yok.'],['Loading player…','Загрузка игрока…','Oyuncu yükleniyor…'],['Enter at least 2 characters.','Введите минимум 2 символа.','En az 2 karakter gir.'],
    ['Press JOIN QUEUE to search for a match.','Войдите в очередь, чтобы найти матч.','Maç aramak için sıraya katıl.'],['JOIN QUEUE','ВОЙТИ В ОЧЕРЕДЬ','SIRAYA KATIL'],['Searching for players. The first 10 are matched together. Parties stay on one team.','Ищем игроков. Первые 10 попадают в один матч. Группы остаются в одной команде.','Oyuncular aranıyor. İlk 10 oyuncu eşleşir. Takım arkadaşları aynı tarafta kalır.'],
    ['Map voting opens in the match room after all 10 players accept.','Голосование за карту откроется в комнате матча, когда все 10 игроков примут матч.','Harita oylaması, 10 oyuncu kabul edince maç odasında açılır.'],['Preview only. Votes count in the match room.','Только просмотр. Голоса учитываются в комнате матча.','Yalnızca önizleme. Oylar maç odasında sayılır.'],['Vote for the map','Голосование за карту','Harita için oy ver'],['SELECTED','ВЫБРАНО','SEÇİLDİ'],['SELECTED MAP','ВЫБРАНА','SEÇİLEN HARİTA'],['YOUR VOTE','ВАШ ГОЛОС','SENİN OYUN'],['LEADING','ЛИДИРУЕТ','ÖNDE'],['Votes','Голоса','Oylar'],
    ['Loading match…','Загрузка матча…','Maç yükleniyor…'],['MAP VOTE','ВЫБОР КАРТЫ','HARİTA OYLAMASI'],['MATCH CHAT','ЧАТ МАТЧА','MAÇ SOHBETİ'],['LOBBY INFORMATION','ИНФОРМАЦИЯ О ЛОББИ','LOBİ BİLGİSİ'],['CHOOSE SCOREBOARD SCREENSHOT','ВЫБРАТЬ СКРИНШОТ ТАБЛИЦЫ','SKOR TABLOSU GÖRSELİ SEÇ'],['TEAM 1','КОМАНДА 1','TAKIM 1'],['TEAM 2','КОМАНДА 2','TAKIM 2'],['AVG ELO','СРЕДНИЙ ELO','ORT. ELO'],['COMPETITIVE 5V5','СОРЕВНОВАНИЕ 5 НА 5','REKABETÇİ 5E5'],['TIME IN ROOM','ВРЕМЯ В КОМНАТЕ','ODADA GEÇEN SÜRE'],['MATCH FINISHED','МАТЧ ЗАВЕРШЁН','MAÇ BİTTİ'],['MATCH CANCELLED','МАТЧ ОТМЕНЁН','MAÇ İPTAL EDİLDİ'],['WAITING FOR PLAYERS','ОЖИДАНИЕ ИГРОКОВ','OYUNCULAR BEKLENİYOR'],['TEAM LEADER','ЛИДЕР КОМАНДЫ','TAKIM LİDERİ'],['EMPTY SLOT','СВОБОДНОЕ МЕСТО','BOŞ YER'],['WAITING','ОЖИДАНИЕ','BEKLİYOR'],['DECLINED','ОТКЛОНИЛ','REDDETTİ'],
    ['MATCH ID','ID МАТЧА','MAÇ ID'],['MAP','КАРТА','HARİTA'],['PLAYERS','ИГРОКИ','OYUNCULAR'],['CREATED','СОЗДАН','OLUŞTURULDU'],['The map has been selected.','Карта выбрана.','Harita seçildi.'],['No map was recorded for this match.','Карта для этого матча не записана.','Bu maç için harita kaydedilmedi.'],['Map voting is not installed yet. The site owner needs to add the votes table to the database.','Голосование за карту ещё не установлено. Владельцу сайта нужно добавить таблицу голосов в базу данных.','Harita oylaması henüz kurulmadı. Site sahibinin veritabanına oy tablosunu eklemesi gerekiyor.'],['Voting opens after all 10 players accept.','Голосование откроется, когда все 10 игроков примут матч.','Oylama, 10 oyuncu kabul edince açılır.'],['Only players in this match can vote.','Голосовать могут только игроки этого матча.','Yalnızca bu maçtaki oyuncular oy verebilir.'],['Your vote is in. You can change it until the timer ends.','Ваш голос учтён. Его можно изменить до конца отсчёта.','Oyun kaydedildi. Süre bitene kadar değiştirebilirsin.'],['Choose a map. A 60-second timer starts with the first vote.','Выберите карту. Отсчёт 60 секунд начнётся с первого голоса.','Bir harita seç. İlk oyla birlikte 60 saniyelik süre başlar.'],['Voting is closed. Confirming the result…','Голосование закрыто. Подтверждаем результат…','Oylama kapandı. Sonuç onaylanıyor…'],
    ['Match chat is visible to players in this match.','Чат матча виден только игрокам этого матча.','Maç sohbetini yalnızca bu maçtaki oyuncular görür.'],['No messages yet. Say hello to your match.','Сообщений пока нет. Поздоровайтесь с игроками.','Henüz mesaj yok. Oyunculara merhaba de.'],['Could not save your vote: ','Не удалось сохранить голос: ','Oyun kaydedilemedi: '],['Could not load statistics: ','Не удалось загрузить статистику: ','İstatistikler yüklenemedi: '],
    ['REFRESH','ОБНОВИТЬ','YENİLE'],['GLOBAL CHAT IS NOT CONNECTED','ОБЩИЙ ЧАТ НЕ ПОДКЛЮЧЁН','GENEL SOHBET BAĞLI DEĞİL'],['Party chat and match chat are available in your party and match room.','Чат группы и чат матча доступны в группе и комнате матча.','Takım ve maç sohbeti, takımında ve maç odasında kullanılabilir.'],['Search nickname','Поиск по нику','Takma ad ara'],['Only the Server Leader can manage member roles.','Управлять ролями может только руководитель сервера.','Üye rollerini yalnızca sunucu lideri yönetebilir.']
    ,['INVITE','ПРИГЛАСИТЬ','DAVET ET'],['INVITED','ПРИГЛАШЁН','DAVET EDİLDİ'],['IN PARTY','В ГРУППЕ','TAKIMDA'],['SENDING…','ОТПРАВКА…','GÖNDERİLİYOR…'],['SENT INVITATIONS','ОТПРАВЛЕННЫЕ ПРИГЛАШЕНИЯ','GÖNDERİLEN DAVETLER'],['PARTY INVITATION','ПРИГЛАШЕНИЕ В ГРУППУ','TAKIM DAVETİ'],['INVITE TO PARTY','ПРИГЛАСИТЬ В ГРУППУ','TAKIMA DAVET ET'],['INVITE PLAYERS','ПРИГЛАСИТЬ ИГРОКОВ','OYUNCU DAVET ET'],['Player nickname','Ник игрока','Oyuncu takma adı'],
    ['No invitations sent.','Отправленных приглашений нет.','Gönderilen davet yok.'],['Create a party to invite players.','Создайте группу, чтобы приглашать игроков.','Oyuncu davet etmek için takım oluştur.'],['Search for a player by nickname. Your friends will also be listed here.','Найдите игрока по нику. Здесь также появятся ваши друзья.','Takma adla oyuncu ara. Arkadaşların da burada listelenir.'],['Create a party first, then send the invitation.','Сначала создайте группу, затем отправьте приглашение.','Önce takım oluştur, sonra davet gönder.'],['Only the party leader can send invites.','Приглашать может только лидер группы.','Yalnızca takım lideri davet gönderebilir.'],['Your party is full.','Группа заполнена.','Takımın dolu.'],['Sending invitation…','Отправка приглашения…','Davet gönderiliyor…'],['This player has already been invited.','Этот игрок уже приглашён.','Bu oyuncu zaten davet edildi.'],['Invitation sent. The player must accept it.','Приглашение отправлено. Игрок должен его принять.','Davet gönderildi. Oyuncunun kabul etmesi gerekiyor.'],['Could not send the invitation: ','Не удалось отправить приглашение: ','Davet gönderilemedi: '],
    ['Joining party…','Вступаем в группу…','Takıma katılınıyor…'],['Declining…','Отклоняем…','Reddediliyor…'],['You joined the party.','Вы вступили в группу.','Takıma katıldın.'],['Invitation declined.','Приглашение отклонено.','Davet reddedildi.'],['Could not answer the invitation: ','Не удалось ответить на приглашение: ','Davete yanıt verilemedi: '],['Log in to see the rankings.','Войдите, чтобы увидеть рейтинг.','Sıralamayı görmek için giriş yap.']
    ,["MATCH SCREENSHOT", "СКРИНШОТ МАТЧА", "MAÇ GÖRSELİ"],
    ["I WON", "Я ПОБЕДИЛ", "KAZANDIM"],
    ["I LOST", "Я ПРОИГРАЛ", "KAYBETTİM"],
    ["SUBMIT RESULT", "ОТПРАВИТЬ РЕЗУЛЬТАТ", "SONUCU GÖNDER"],
    ["UPLOADING…", "ЗАГРУЗКА…", "YÜKLENİYOR…"],
    ["VICTORY", "ПОБЕДА", "ZAFER"],
    ["DEFEAT", "ПОРАЖЕНИЕ", "YENİLGİ"],
    ["LOSE", "ПОРАЖЕНИЕ", "KAYIP"],
    ["Match results are not installed yet. The site owner needs to run the database file.", "Результаты матчей ещё не установлены. Владельцу сайта нужно запустить файл базы данных.", "Maç sonuçları henüz kurulmadı. Site sahibinin veritabanı dosyasını çalıştırması gerekiyor."],
    ["The result is confirmed and ELO has been updated.", "Результат подтверждён, ELO обновлён.", "Sonuç onaylandı ve ELO güncellendi."],
    ["Victory confirmed. Your ELO has been updated.", "Победа подтверждена. Ваш ELO обновлён.", "Zafer onaylandı. ELO puanın güncellendi."],
    ["Defeat confirmed. Your ELO has been updated.", "Поражение подтверждено. Ваш ELO обновлён.", "Yenilgi onaylandı. ELO puanın güncellendi."],
    ["This match was cancelled by staff. ELO did not change.", "Матч отменён персоналом. ELO не изменился.", "Maç ekip tarafından iptal edildi. ELO değişmedi."],
    ["The answers did not match or were not complete. Staff will check the screenshots.", "Ответы не совпали или неполные. Персонал проверит скриншоты.", "Yanıtlar uyuşmadı veya eksik. Ekip görselleri kontrol edecek."],
    ["Screenshots open 15 minutes after the match starts.", "Скриншоты можно отправить через 15 минут после начала матча.", "Görseller maç başladıktan 15 dakika sonra açılır."],
    ["Your screenshot is saved. Waiting for the other players.", "Ваш скриншот сохранён. Ждём остальных игроков.", "Görselin kaydedildi. Diğer oyuncular bekleniyor."],
    ["Only players in this match can submit a result.", "Отправить результат могут только игроки матча.", "Yalnızca bu maçtaki oyuncular sonuç gönderebilir."],
    ["When the match is over, choose WIN or LOSE and upload your scoreboard screenshot.", "После матча выберите победу или поражение и загрузите скриншот таблицы.", "Maç bitince kazandın mı kaybettin mi seç ve skor tablosu görselini yükle."],
    ["8 matching answers confirm the result. No screenshot in time means a matchmaking ban.", "8 одинаковых ответов подтверждают результат. Без скриншота вовремя вы получите бан в подборе.", "8 uyuşan yanıt sonucu onaylar. Zamanında görsel yüklemeyen eşleştirmeden yasaklanır."],
    ["Use a PNG, JPG or WEBP picture.", "Используйте изображение PNG, JPG или WEBP.", "PNG, JPG veya WEBP görsel kullan."],
    ["The picture is too large. The limit is 8 MB.", "Файл слишком большой. Предел 8 МБ.", "Görsel çok büyük. Sınır 8 MB."],
    ["Could not submit: ", "Не удалось отправить: ", "Gönderilemedi: "],
    ["BANNED", "БАН", "YASAKLI"],
    ["PERMANENT BAN", "ПОЖИЗНЕННЫЙ БАН", "KALICI YASAK"],
    ["PERMANENT", "НАВСЕГДА", "KALICI"],
    ["MATCHMAKING BAN", "БАН В ПОДБОРЕ", "EŞLEŞTİRME YASAĞI"],
    ["You did not upload a match screenshot in time.", "Вы не загрузили скриншот матча вовремя.", "Maç görselini zamanında yüklemedin."],
    ["You cannot join the queue while you are banned.", "Вы не можете войти в очередь во время бана.", "Yasaklıyken sıraya katılamazsın."],
    ["Reason:", "Причина:", "Sebep:"],
    ["No match screenshot", "Нет скриншота матча", "Maç görseli yok"],
    ["REPORT", "ПОЖАЛОВАТЬСЯ", "ŞİKAYET ET"],
    ["REASON", "ПРИЧИНА", "SEBEP"],
    ["WHAT HAPPENED?", "ЧТО СЛУЧИЛОСЬ?", "NE OLDU?"],
    ["Cheating", "Читы", "Hile"],
    ["Abusive behaviour", "Оскорбления", "Kötü davranış"],
    ["Other", "Другое", "Diğer"],
    ["SEND REPORT", "ОТПРАВИТЬ ЖАЛОБУ", "ŞİKAYETİ GÖNDER"],
    ["Report sent. Staff will check it.", "Жалоба отправлена. Персонал её проверит.", "Şikayet gönderildi. Ekip kontrol edecek."],
    ["Could not send the report: ", "Не удалось отправить жалобу: ", "Şikayet gönderilemedi: "],
    ["MATCHES TO DECIDE", "МАТЧИ НА ПРОВЕРКЕ", "KARAR BEKLEYEN MAÇLAR"],
    ["REPORTS", "ЖАЛОБЫ", "ŞİKAYETLER"],
    ["ACTIVE BANS", "АКТИВНЫЕ БАНЫ", "AKTİF YASAKLAR"],
    ["OPEN ROOM", "ОТКРЫТЬ", "ODAYI AÇ"],
    ["NO SCREENSHOT", "НЕТ СКРИНШОТА", "GÖRSEL YOK"],
    ["TEAM 1 WON", "ПОБЕДИЛА КОМАНДА 1", "TAKIM 1 KAZANDI"],
    ["TEAM 2 WON", "ПОБЕДИЛА КОМАНДА 2", "TAKIM 2 KAZANDI"],
    ["CANCEL MATCH", "ОТМЕНИТЬ МАТЧ", "MAÇI İPTAL ET"],
    ["No matches are waiting for a decision.", "Нет матчей на проверке.", "Karar bekleyen maç yok."],
    ["No open reports.", "Открытых жалоб нет.", "Açık şikayet yok."],
    ["No active bans.", "Активных банов нет.", "Aktif yasak yok."],
    ["Reported by", "Пожаловался", "Şikayet eden"],
    ["DISMISS", "ОТКЛОНИТЬ", "KAPAT"],
    ["REMOVE BAN", "СНЯТЬ БАН", "YASAĞI KALDIR"],
    ["Until", "До", "Bitiş"],
    ["Saved.", "Сохранено.", "Kaydedildi."],
    ["Could not save: ", "Не удалось сохранить: ", "Kaydedilemedi: "]
    ,["invited you to a party", "приглашает вас в группу", "seni takıma davet etti"],
    ["PARTY INVITATION", "ПРИГЛАШЕНИЕ В ГРУППУ", "TAKIM DAVETİ"],
    ["ONLINE NOW", "СЕЙЧАС ОНЛАЙН", "ŞU AN ÇEVRİMİÇİ"],
    ["online", "онлайн", "çevrimiçi"],
    ["No other players are online right now.", "Других игроков онлайн сейчас нет.", "Şu anda çevrimiçi başka oyuncu yok."],
    ["Online status is connecting…", "Подключение статуса онлайн…", "Çevrimiçi durumu bağlanıyor…"],
    ["The leader closed the party.", "Лидер закрыл группу.", "Lider takımı kapattı."],
    ["Search for a player by nickname. Online players and friends are also listed here.", "Найдите игрока по нику. Здесь также видны игроки онлайн и друзья.", "Takma adla oyuncu ara. Çevrimiçi oyuncular ve arkadaşların da burada listelenir."],
    ["IMAGE CREDITS", "АВТОРЫ ИЗОБРАЖЕНИЙ", "GÖRSEL KAYNAKLARI"],
    ["Dust 2 artwork: @shreyasfineart", "Иллюстрация Dust 2: @shreyasfineart", "Dust 2 çizimi: @shreyasfineart"]
    ,["FIND MATCH", "НАЙТИ МАТЧ", "MAÇ BUL"],
    ["WAITING FOR LEADER", "ЖДЁМ ЛИДЕРА", "LİDER BEKLENİYOR"],
    ["OPEN MATCH ROOM", "ОТКРЫТЬ КОМНАТУ МАТЧА", "MAÇ ODASINI AÇ"],
    ["Only the leader starts the search. Everyone in the party searches together and plays on the same team.", "Поиск запускает только лидер. Вся группа ищет матч вместе и играет в одной команде.", "Aramayı yalnızca lider başlatır. Tüm takım birlikte arar ve aynı tarafta oynar."],
    ["After all 10 accept, the captains ban maps until one is left.", "Когда все 10 примут матч, капитаны банят карты, пока не останется одна.", "10 oyuncu kabul edince kaptanlar tek harita kalana kadar harita yasaklar."],
    ["Preview only. Captains ban maps in the match room.", "Только просмотр. Капитаны банят карты в комнате матча.", "Yalnızca önizleme. Kaptanlar haritaları maç odasında yasaklar."],
    ["Captains ban maps", "Капитаны банят карты", "Kaptanlar harita yasaklar"],
    ["MAP VETO", "БАН КАРТ", "HARİTA YASAKLAMA"],
    ["BAN", "БАН", "YASAKLA"],
    ["TIME RAN OUT", "ВРЕМЯ ВЫШЛО", "SÜRE DOLDU"],
    ["CAPTAIN", "КАПИТАН", "KAPTAN"],
    ["YOUR TURN: choose a map to BAN.", "ВАШ ХОД: выберите карту для бана.", "SIRA SENDE: yasaklanacak haritayı seç."],
    ["Team 1 captain is banning a map…", "Капитан команды 1 банит карту…", "1. takımın kaptanı harita yasaklıyor…"],
    ["Team 2 captain is banning a map…", "Капитан команды 2 банит карту…", "2. takımın kaptanı harita yasaklıyor…"],
    ["It is not your turn to ban a map.", "Сейчас не ваш ход.", "Harita yasaklama sırası sende değil."],
    ["This map is already banned.", "Эта карта уже забанена.", "Bu harita zaten yasaklandı."],
    ["Map veto is closed.", "Бан карт завершён.", "Harita yasaklama bitti."],
    ["LOBBY CODE", "КОД ЛОББИ", "LOBİ KODU"],
    ["COPY", "КОПИРОВАТЬ", "KOPYALA"],
    ["COPIED", "СКОПИРОВАНО", "KOPYALANDI"],
    ["SELECTED", "ВЫБРАНО", "SEÇİLDİ"],
    ["CHANGE", "ИЗМЕНИТЬ", "DEĞİŞTİR"],
    ["SEND CODE", "ОТПРАВИТЬ КОД", "KODU GÖNDER"],
    ["Lobby code", "Код лобби", "Lobi kodu"],
    ["Create a lobby in RE:STRIKE, then enter its code here for everyone.", "Создайте лобби в RE:STRIKE и введите здесь его код для всех.", "RE:STRIKE'ta lobi kur ve kodunu herkes için buraya yaz."],
    ["Waiting for a captain to enter the lobby code…", "Ждём, пока капитан введёт код лобби…", "Kaptanın lobi kodunu girmesi bekleniyor…"],
    ["Only the captains can set the room code.", "Код могут указать только капитаны.", "Kodu yalnızca kaptanlar girebilir."],
    ["Use 2 to 32 letters or numbers for the room code.", "Код: от 2 до 32 букв или цифр.", "Kod 2-32 harf veya rakam olmalı."],
    ["Declining or not answering gives a matchmaking ban.", "За отказ или отсутствие ответа вы получите бан в подборе.", "Reddetmek veya yanıt vermemek eşleştirme yasağı getirir."],
    ["You did not accept a match.", "Вы не приняли матч.", "Bir maçı kabul etmedin."],
    ["Not everyone accepted. You are back in the queue and keep your place.", "Приняли не все. Вы снова в очереди и сохранили своё место.", "Herkes kabul etmedi. Sıraya geri döndün ve yerini korudun."],
    ["SECONDS", "СЕКУНД", "SANİYE"],
    ["1V1 DUEL", "ДУЭЛЬ 1 НА 1", "1V1 DÜELLO"],
    ["1v1 Duel", "Дуэль 1 на 1", "1v1 Düello"],
    ["1V1 ELO", "ELO 1 НА 1", "1V1 ELO"],
    ["Fight one player. Duel ELO is separate from your 5v5 ELO.", "Сразись с одним игроком. ELO дуэлей не связан с ELO 5 на 5.", "Tek bir oyuncuyla savaş. Düello ELO'su 5v5 ELO'ndan ayrıdır."],
    ["FIND DUEL", "НАЙТИ ДУЭЛЬ", "DÜELLO BUL"],
    ["CHALLENGE", "ВЫЗВАТЬ", "MEYDAN OKU"],
    ["CHALLENGE A PLAYER", "ВЫЗОВ ИГРОКА", "OYUNCUYA MEYDAN OKU"],
    ["DUEL RANKING", "РЕЙТИНГ ДУЭЛЕЙ", "DÜELLO SIRALAMASI"],
    ["MY DUELS", "МОИ ДУЭЛИ", "DÜELLOLARIM"],
    ["No duels yet.", "Дуэлей пока нет.", "Henüz düello yok."],
    ["No ranked duels yet. Be the first.", "Рейтинговых дуэлей пока нет. Будьте первым.", "Henüz dereceli düello yok. İlk sen ol."],
    ["DUEL CHALLENGE", "ВЫЗОВ НА ДУЭЛЬ", "DÜELLO DAVETİ"],
    ["CHALLENGE SENT", "ВЫЗОВ ОТПРАВЛЕН", "DAVET GÖNDERİLDİ"],
    ["DUEL FOUND", "ДУЭЛЬ НАЙДЕНА", "DÜELLO BULUNDU"],
    ["ACCEPT DUEL", "ПРИНЯТЬ ДУЭЛЬ", "DÜELLOYU KABUL ET"],
    ["CANCEL", "ОТМЕНА", "İPTAL"],
    ["Waiting for your opponent to answer…", "Ждём ответа соперника…", "Rakibin yanıtı bekleniyor…"],
    ["DUEL LIVE", "ДУЭЛЬ ИДЁТ", "DÜELLO CANLI"],
    ["STAFF REVIEW", "ПРОВЕРКА", "EKİP İNCELEMESİ"],
    ["DUEL FINISHED", "ДУЭЛЬ ЗАВЕРШЕНА", "DÜELLO BİTTİ"],
    ["1 VS 1", "1 НА 1", "1'E 1"],
    ["NO ELO", "БЕЗ ELO", "ELO YOK"],
    ["Your opponent is banning a map…", "Соперник банит карту…", "Rakibin harita yasaklıyor…"],
    ["One player creates a lobby in RE:STRIKE and enters its code here.", "Один игрок создаёт лобби в RE:STRIKE и вводит здесь его код.", "Bir oyuncu RE:STRIKE'ta lobi kurar ve kodunu buraya yazar."],
    ["DUEL RESULT", "РЕЗУЛЬТАТ ДУЭЛИ", "DÜELLO SONUCU"],
    ["The result is confirmed. Your 1v1 ELO has been updated.", "Результат подтверждён. Ваш ELO 1 на 1 обновлён.", "Sonuç onaylandı. 1v1 ELO puanın güncellendi."],
    ["The result is confirmed. ELO did not change: only 3 duels a day against the same player are rated.", "Результат подтверждён. ELO не изменился: рейтинговыми считаются только 3 дуэли в день с одним игроком.", "Sonuç onaylandı. ELO değişmedi: aynı oyuncuyla günde yalnızca 3 düello derecelidir."],
    ["Your screenshot is saved. Waiting for your opponent.", "Ваш скриншот сохранён. Ждём соперника.", "Görselin kaydedildi. Rakibin bekleniyor."],
    ["Screenshots open 3 minutes after the duel starts.", "Скриншоты можно отправить через 3 минуты после начала дуэли.", "Görseller düello başladıktan 3 dakika sonra açılır."],
    ["Your opponent sent a result. Now send yours.", "Соперник отправил результат. Теперь отправьте свой.", "Rakibin sonucu gönderdi. Şimdi sen gönder."],
    ["When the duel is over, choose WIN or LOSE and upload your scoreboard screenshot.", "После дуэли выберите победу или поражение и загрузите скриншот таблицы.", "Düello bitince kazandın mı kaybettin mi seç ve skor tablosu görselini yükle."],
    ["If both answers match, ELO changes automatically. If they do not match, staff decide.", "Если ответы совпадут, ELO изменится автоматически. Если нет, решит персонал.", "Yanıtlar uyuşursa ELO otomatik değişir. Uyuşmazsa ekip karar verir."],
    ["CANCEL DUEL", "ОТМЕНИТЬ ДУЭЛЬ", "DÜELLOYU İPTAL ET"],
    ["AGREE TO CANCEL", "СОГЛАСИТЬСЯ НА ОТМЕНУ", "İPTALİ KABUL ET"],
    ["WAITING FOR OPPONENT", "ЖДЁМ СОПЕРНИКА", "RAKİP BEKLENİYOR"],
    ["Your opponent wants to cancel this duel.", "Соперник хочет отменить дуэль.", "Rakibin bu düelloyu iptal etmek istiyor."],
    ["DUELS TO DECIDE", "ДУЭЛИ НА РЕШЕНИЕ", "KARAR BEKLEYEN DÜELLOLAR"],
    ["WINNER", "ПОБЕДИТЕЛЬ", "KAZANAN"],
    ["No duels are waiting for a decision.", "Нет дуэлей на проверке.", "Karar bekleyen düello yok."],
    ["1v1 duels are not installed yet. The site owner needs to run duel.sql.", "Дуэли ещё не установлены. Владельцу сайта нужно запустить duel.sql.", "Düellolar henüz kurulmadı. Site sahibinin duel.sql dosyasını çalıştırması gerekiyor."],
    ["You are already in a duel.", "Вы уже в дуэли.", "Zaten bir düellodasın."],
    ["This player is already in a duel.", "Этот игрок уже в дуэли.", "Bu oyuncu zaten bir düelloda."],
    ["You are banned from matchmaking.", "Вы забанены в подборе.", "Eşleştirmeden yasaklısın."],
    ["This player is banned from matchmaking.", "Этот игрок забанен в подборе.", "Bu oyuncu eşleştirmeden yasaklı."],
    ["Finish or cancel your 5v5 search or match first.", "Сначала завершите или отмените поиск или матч 5 на 5.", "Önce 5v5 aramanı veya maçını bitir ya da iptal et."],
    ["This player is busy with a 5v5 match.", "Этот игрок занят матчем 5 на 5.", "Bu oyuncu bir 5v5 maçıyla meşgul."],
    ["You challenged this player too often. Try again later.", "Вы слишком часто вызывали этого игрока. Попробуйте позже.", "Bu oyuncuya çok sık meydan okudun. Sonra tekrar dene."],
    ["This duel was cancelled.", "Эта дуэль отменена.", "Bu düello iptal edildi."],
    ["Play this map in RE:STRIKE, then send your screenshot here.", "Сыграйте на этой карте в RE:STRIKE, затем отправьте скриншот здесь.", "Bu haritayı RE:STRIKE'ta oyna, sonra görselini buradan gönder."],
    ["CHOOSE SIDE", "ВЫБОР СТОРОНЫ", "TARAF SEÇ"],
    ["YOUR TURN: choose your starting side.", "ВАШ ХОД: выберите стартовую сторону.", "SIRA SENDE: başlangıç tarafını seç."],
    ["is choosing a side…", "выбирает сторону…", "taraf seçiyor…"],
    ["Counter-Terrorists", "Спецназ", "Anti-terörist"],
    ["Terrorists", "Террористы", "Terörist"],
    ["Time ran out, so the side was chosen at random.", "Время вышло, сторона выбрана случайно.", "Süre doldu, taraf rastgele seçildi."],
    ["It is not your turn to choose a side.", "Сейчас не ваш выбор стороны.", "Taraf seçme sırası sende değil."],
    ["The side has already been chosen.", "Сторона уже выбрана.", "Taraf zaten seçildi."],
    ["VS", "VS", "VS"],
    ["REMATCH", "РЕВАНШ", "RÖVANŞ"],
    ["CONTINUE", "ПРОДОЛЖИТЬ", "DEVAM"],
    ["LEVEL UP", "НОВЫЙ УРОВЕНЬ", "SEVİYE ATLADIN"],
    ["LEVEL DOWN", "УРОВЕНЬ НИЖЕ", "SEVİYE DÜŞTÜ"],
    ["5V5 MATCH", "МАТЧ 5 НА 5", "5V5 MAÇ"],
    ["DUEL CHAT", "ЧАТ ДУЭЛИ", "DÜELLO SOHBETİ"],
    ["Write your RE:STRIKE name here, so your opponent can find you.", "Напишите здесь своё имя в RE:STRIKE, чтобы соперник вас нашёл.", "Rakibin seni bulabilsin diye RE:STRIKE adını buraya yaz."],
    ["PROFILE COVER", "ОБЛОЖКА ПРОФИЛЯ", "PROFİL KAPAĞI"],
    ["Choose a map for the top of your profile. Everyone can see it.", "Выберите карту для шапки профиля. Её видят все.", "Profilinin üstü için bir harita seç. Herkes görür."],
    ["NO COVER", "БЕЗ ОБЛОЖКИ", "KAPAK YOK"],
    ["This duel chat is closed.", "Чат этой дуэли закрыт.", "Bu düello sohbeti kapalı."],
    ["You are writing too fast. Wait a few seconds.", "Вы пишете слишком быстро. Подождите несколько секунд.", "Çok hızlı yazıyorsun. Birkaç saniye bekle."],
    ["Home", "Главная", "Ana sayfa"],
    ["Duel", "Дуэль", "Düello"],
    ["LAST MATCHES", "ПОСЛЕДНИЕ МАТЧИ", "SON MAÇLAR"],
    ["LAST 5", "ПОСЛЕДНИЕ 5", "SON 5"],
    ["STREAK", "СЕРИЯ", "SERİ"],
    ["PLAY 1V1", "ИГРАТЬ 1 НА 1", "1V1 OYNA"],
    ["PLAY 5V5", "ИГРАТЬ 5 НА 5", "5V5 OYNA"],
    ["MATCH", "МАТЧ", "MAÇ"],
    ["CHAT", "ЧАТ", "SOHBET"],
    ["RESULT", "РЕЗУЛЬТАТ", "SONUÇ"],
    ["GET THE APP", "УСТАНОВИТЕ ПРИЛОЖЕНИЕ", "UYGULAMAYI EDİN"],
    ["INSTALL", "УСТАНОВИТЬ", "YÜKLE"],
    ["Open RS-FACEIT from your Home Screen, full screen.", "Открывайте RS-FACEIT с главного экрана на весь экран.", "RS-FACEIT'i ana ekranından tam ekran aç."],
    ["In Safari tap Share, then Add to Home Screen.", "В Safari нажмите «Поделиться», затем «На экран Домой».", "Safari'de Paylaş'a, sonra Ana Ekrana Ekle'ye dokun."],
    ["NOTIFICATIONS ON THIS DEVICE", "УВЕДОМЛЕНИЯ НА ЭТОМ УСТРОЙСТВЕ", "BU CİHAZDA BİLDİRİMLER"],
    ["TURN ON", "ВКЛЮЧИТЬ", "AÇ"],
    ["TURN OFF", "ВЫКЛЮЧИТЬ", "KAPAT"],
    ["SEND TEST", "ПРОВЕРИТЬ", "TEST GÖNDER"],
    ["PLEASE WAIT…", "ПОДОЖДИТЕ…", "BEKLE…"],
    ["Know at once when someone challenges you.", "Сразу узнавайте о вызовах на дуэль.", "Biri sana meydan okuyunca hemen öğren."],
    ["Notifications are on for this device.", "Уведомления включены на этом устройстве.", "Bu cihazda bildirimler açık."],
    ["Get a notification for duel challenges, found matches and party invitations, even when the site is closed.", "Получайте уведомления о вызовах, найденных матчах и приглашениях, даже когда сайт закрыт.", "Site kapalıyken bile düello, maç ve takım davetleri için bildirim al."],
    ["First add RS-FACEIT to your Home Screen: tap Share, then Add to Home Screen. Then open it from there.", "Сначала добавьте RS-FACEIT на главный экран: «Поделиться», затем «На экран Домой». Потом откройте оттуда.", "Önce RS-FACEIT'i Ana Ekrana ekle: Paylaş, sonra Ana Ekrana Ekle. Sonra oradan aç."],
    ["This browser does not support notifications. Lockdown Mode can also turn them off.", "Этот браузер не поддерживает уведомления. Их также может отключать режим блокировки.", "Bu tarayıcı bildirimleri desteklemiyor. Kilitleme Modu da kapatabilir."],
    ["Notifications are blocked. Allow them for RS-FACEIT in your phone or browser settings.", "Уведомления заблокированы. Разрешите их для RS-FACEIT в настройках телефона или браузера.", "Bildirimler engelli. Telefon veya tarayıcı ayarlarından RS-FACEIT için izin ver."],
    ["Notifications were not allowed.", "Уведомления не разрешены.", "Bildirimlere izin verilmedi."],
    ["Notifications are not installed yet.", "Уведомления ещё не установлены.", "Bildirimler henüz kurulmadı."],
    ["Test sent. It arrives in a few seconds.", "Проверка отправлена. Придёт через несколько секунд.", "Test gönderildi. Birkaç saniye içinde gelir."],
    ["LOBBY", "ЛОББИ", "LOBİ"],
    ["WEEKLY LADDER", "НЕДЕЛЬНЫЙ ЛАДДЕР", "HAFTALIK LİG"],
    ["ALL TIME", "ЗА ВСЁ ВРЕМЯ", "TÜM ZAMANLAR"],
    ["ENDS IN", "ДО КОНЦА", "BİTİŞ"],
    ["PTS", "ОЧК.", "PUAN"],
    ["FREE", "СВОБОДНО", "BOŞ"],
    ["YOUR PLACE", "ВАШЕ МЕСТО", "SIRAN"],
    ["LAST WEEK", "ПРОШЛАЯ НЕДЕЛЯ", "GEÇEN HAFTA"],
    ["1ST", "1-Е", "1."],
    ["2ND", "2-Е", "2."],
    ["3RD", "3-Е", "3."],
    ["Win a game to enter.", "Победите, чтобы попасть в таблицу.", "Listeye girmek için bir maç kazan."],
    ["5v5 win: 3 points. 5v5 loss: 1 point. Rated 1v1 win: 1 point. A new week starts every Monday, and the first three keep a medal.", "Победа 5 на 5: 3 очка. Поражение 5 на 5: 1 очко. Победа в рейтинговой дуэли: 1 очко. Новая неделя начинается в понедельник, первые трое получают медаль.", "5v5 galibiyet: 3 puan. 5v5 mağlubiyet: 1 puan. Dereceli 1v1 galibiyet: 1 puan. Her pazartesi yeni hafta başlar, ilk üç madalya kazanır."],
    ["Win your first game.", "Выиграйте первую игру.", "İlk oyununu kazan."],
    ["Win 3 games in a row.", "Выиграйте 3 игры подряд.", "Art arda 3 oyun kazan."],
    ["Win 5 games in a row.", "Выиграйте 5 игр подряд.", "Art arda 5 oyun kazan."],
    ["Win 10 duels.", "Выиграйте 10 дуэлей.", "10 düello kazan."],
    ["Win 10 matches in 5v5.", "Выиграйте 10 матчей 5 на 5.", "10 adet 5v5 maç kazan."],
    ["Win a duel against a much stronger player.", "Победите в дуэли намного более сильного игрока.", "Çok daha güçlü bir oyuncuyu düelloda yen."],
    ["Win 50 games.", "Выиграйте 50 игр.", "50 oyun kazan."],
    ["Play 100 games.", "Сыграйте 100 игр.", "100 oyun oyna."],
    ["Win a 1v1 cup.", "Выиграйте кубок 1 на 1.", "Bir 1v1 kupası kazan."],
    ["Finish a week in first place.", "Закончите неделю первым.", "Bir haftayı birinci bitir."],
    ["Get 10 commends.", "Получите 10 похвал.", "10 övgü al."],
    ["Bring a friend who plays a game.", "Приведите друга, который сыграет игру.", "Oyun oynayan bir arkadaş getir."],
    ["Join with a friend link and play a game.", "Придите по ссылке друга и сыграйте игру.", "Arkadaş bağlantısıyla katıl ve bir oyun oyna."],
    ["FRIENDS WHO JOINED", "ДРУЗЕЙ ПРИШЛО", "KATILAN ARKADAŞ"],
    ["INVITE FRIENDS TO RS-FACEIT", "ПРИГЛАСИТЕ ДРУЗЕЙ В RS-FACEIT", "ARKADAŞLARINI RS-FACEIT'E DAVET ET"],
    ["Send this link. When your friend joins and finishes a game, you both get an achievement.", "Отправьте эту ссылку. Когда друг придёт и сыграет игру, вы оба получите достижение.", "Bu bağlantıyı gönder. Arkadaşın katılıp bir oyun bitirince ikiniz de başarım kazanırsınız."],
    ["SHARE", "ПОДЕЛИТЬСЯ", "PAYLAŞ"],
    ["KILLS", "УБИЙСТВА", "ÖLDÜRME"],
    ["DEATHS", "СМЕРТИ", "ÖLÜM"],
    ["Kills and deaths must be from 0 to 150.", "Убийства и смерти: от 0 до 150.", "Öldürme ve ölüm 0 ile 150 arasında olmalı."],
    ["CUP", "КУБОК", "KUPA"],
    ["OPEN", "ОТКРЫТ", "AÇIK"],
    ["FINISHED", "ЗАВЕРШЁН", "BİTTİ"],
    ["CHAMPION", "ЧЕМПИОН", "ŞAMPİYON"],
    ["JOIN CUP", "УЧАСТВОВАТЬ", "KUPAYA KATIL"],
    ["LEAVE CUP", "ПОКИНУТЬ КУБОК", "KUPADAN AYRIL"],
    ["START NOW", "НАЧАТЬ СЕЙЧАС", "ŞİMDİ BAŞLAT"],
    ["CANCEL CUP", "ОТМЕНИТЬ КУБОК", "KUPAYI İPTAL ET"],
    ["FREE PASS", "БЕЗ ИГРЫ", "MAÇSIZ GEÇİŞ"],
    ["FINAL", "ФИНАЛ", "FİNAL"],
    ["SEMI-FINALS", "ПОЛУФИНАЛЫ", "YARI FİNAL"],
    ["QUARTER-FINALS", "ЧЕТВЕРТЬФИНАЛЫ", "ÇEYREK FİNAL"],
    ["FIRST ROUND", "ПЕРВЫЙ РАУНД", "İLK TUR"],
    ["OPEN DUEL", "ОТКРЫТЬ ДУЭЛЬ", "DÜELLOYU AÇ"],
    ["NEW 1V1 CUP", "НОВЫЙ КУБОК 1 НА 1", "YENİ 1V1 KUPASI"],
    ["CREATE CUP", "СОЗДАТЬ КУБОК", "KUPA OLUŞTUR"],
    ["Cup name", "Название кубка", "Kupa adı"],
    ["NO CUPS YET", "КУБКОВ ПОКА НЕТ", "HENÜZ KUPA YOK"],
    ["Staff create 1v1 cups here. The bracket starts when it is full.", "Персонал создаёт здесь кубки 1 на 1. Сетка стартует, когда набраны все игроки.", "Ekip burada 1v1 kupaları oluşturur. Dolunca eşleşmeler başlar."],
    ["DISCORD POSTS", "ПОСТЫ В DISCORD", "DISCORD GÖNDERİLERİ"],
    ["Searches, results, cups and ladder winners are posted to your Discord channel.", "Поиски, результаты, кубки и победители ладдера публикуются в вашем Discord-канале.", "Aramalar, sonuçlar, kupalar ve lig kazananları Discord kanalında paylaşılır."],
    ["Posted. Look at your Discord channel.", "Опубликовано. Проверьте Discord-канал.", "Gönderildi. Discord kanalına bak."],
    ["Add the DISCORD_WEBHOOK secret in Supabase first.", "Сначала добавьте секрет DISCORD_WEBHOOK в Supabase.", "Önce Supabase'e DISCORD_WEBHOOK gizli anahtarını ekle."],
    ["Update the push function in Supabase first.", "Сначала обновите функцию push в Supabase.", "Önce Supabase'deki push fonksiyonunu güncelle."],
    ["This cup is not open.", "Этот кубок закрыт для записи.", "Bu kupa kayda açık değil."],
    ["You already commended this player today.", "Вы уже хвалили этого игрока сегодня.", "Bu oyuncuyu bugün zaten övdün."],
    ["SHOP", "МАГАЗИН", "MAĞAZA"],
    ["Shop", "Магазин", "Mağaza"],
    ["YOUR COINS", "ВАШИ МОНЕТЫ", "COİNLERİN"],
    ["AVATAR FRAMES", "РАМКИ АВАТАРА", "AVATAR ÇERÇEVELERİ"],
    ["EQUIP", "НАДЕТЬ", "TAK"],
    ["TAKE OFF", "СНЯТЬ", "ÇIKAR"],
    ["BUY", "КУПИТЬ", "SATIN AL"],
    ["CONFIRM", "ПОДТВЕРДИТЬ", "ONAYLA"],
    ["EQUIPPED", "НАДЕТА", "TAKILI"],
    ["OWNED", "ЕСТЬ", "SENDE VAR"],
    ["CUP WINNERS", "ЧЕМПИОНАМ", "KUPA SAHİPLERİ"],
    ["BETA PLAYERS", "ИГРОКАМ БЕТЫ", "BETA OYUNCULARI"],
    ["Only for cup winners.", "Только для победителей кубков.", "Sadece kupa kazananlar için."],
    ["Only for players of the beta.", "Только для игроков беты.", "Sadece beta oyuncuları için."],
    ["COINS MISSING", "НЕ ХВАТАЕТ МОНЕТ", "EKSİK COİN"],
    ["Your new frame is on.", "Новая рамка надета.", "Yeni çerçeven takıldı."],
    ["HOW TO EARN COINS", "КАК ПОЛУЧИТЬ МОНЕТЫ", "COİN NASIL KAZANILIR"],
    ["COIN HISTORY", "ИСТОРИЯ МОНЕТ", "COİN GEÇMİŞİ"],
    ["No coins yet. Finish a game to earn some.", "Монет пока нет. Сыграйте игру, чтобы получить их.", "Henüz coin yok. Kazanmak için bir oyun bitir."],
    ["5v5 win", "Победа 5 на 5", "5v5 galibiyet"],
    ["5v5 game", "Игра 5 на 5", "5v5 oyun"],
    ["5v5 loss", "Поражение 5 на 5", "5v5 mağlubiyet"],
    ["1v1 win", "Победа 1 на 1", "1v1 galibiyet"],
    ["1v1 game", "Игра 1 на 1", "1v1 oyun"],
    ["1v1 loss", "Поражение 1 на 1", "1v1 mağlubiyet"],
    ["First win of the day", "Первая победа дня", "Günün ilk galibiyeti"],
    ["Achievement", "Достижение", "Başarım"],
    ["Weekly ladder", "Недельный ладдер", "Haftalık lig"],
    ["Weekly ladder: 1st, 2nd, 3rd", "Недельный ладдер: 1, 2, 3 место", "Haftalık lig: 1., 2., 3."],
    ["Cup win", "Победа в кубке", "Kupa galibiyeti"],
    ["Frame", "Рамка", "Çerçeve"],
    ["Only confirmed results count. In 1v1, the first 3 rated games a day against the same player give coins.", "Считаются только подтверждённые результаты. В 1 на 1 монеты дают первые 3 рейтинговые игры в день с одним соперником.", "Yalnızca onaylanan sonuçlar sayılır. 1v1'de aynı oyuncuya karşı günde ilk 3 dereceli oyun coin verir."],
    ["NOT OPEN YET", "ЕЩЁ НЕ ОТКРЫТ", "HENÜZ AÇIK DEĞİL"],
    ["The shop opens soon.", "Магазин скоро откроется.", "Mağaza yakında açılıyor."],
    ["BETA", "БЕТА", "BETA"],
    ["END BETA", "ЗАВЕРШИТЬ БЕТУ", "BETAYI BİTİR"],
    ["Players who finish a game during the beta get the Beta Founder frame.", "Игроки, сыгравшие игру во время беты, получают рамку Beta Founder.", "Beta sırasında oyun bitiren oyuncular Beta Founder çerçevesini alır."],
    ["This frame is not for sale.", "Эта рамка не продаётся.", "Bu çerçeve satılık değil."],
    ["You already have this frame.", "У вас уже есть эта рамка.", "Bu çerçeve zaten sende var."],
    ["You do not have enough coins.", "Недостаточно монет.", "Yeterli coinin yok."],
    ["You do not have this frame.", "У вас нет этой рамки.", "Bu çerçeve sende yok."],
    ["Missions", "Задания", "Görevler"],
    ["MISSIONS", "ЗАДАНИЯ", "GÖREVLER"],
    ["Clubs", "Клубы", "Kulüpler"],
    ["CLUBS", "КЛУБЫ", "KULÜPLER"],
    ["DAILY MISSIONS", "ЕЖЕДНЕВНЫЕ ЗАДАНИЯ", "GÜNLÜK GÖREVLER"],
    ["WEEKLY MISSIONS", "ЗАДАНИЯ НЕДЕЛИ", "HAFTALIK GÖREVLER"],
    ["NEW IN", "НОВЫЕ ЧЕРЕЗ", "YENİLENME"],
    ["Finish games", "Завершите игры", "Oyun bitir"],
    ["Win games", "Выиграйте игры", "Oyun kazan"],
    ["Win 1v1 duels", "Выиграйте дуэли 1 на 1", "1v1 düello kazan"],
    ["Finish 5v5 matches", "Завершите матчи 5 на 5", "5v5 maç bitir"],
    ["Play 1v1 against different players", "Сыграйте 1 на 1 с разными игроками", "Farklı oyunculara karşı 1v1 oyna"],
    ["Win on this map", "Победите на карте", "Bu haritada kazan"],
    ["Play on different days", "Играйте в разные дни", "Farklı günlerde oyna"],
    ["Missions change at 00:00 UTC. Coins arrive by themselves. Only confirmed results count.", "Задания меняются в 00:00 UTC. Монеты приходят сами. Считаются только подтверждённые результаты.", "Görevler 00:00 UTC'de değişir. Coinler kendiliğinden gelir. Yalnızca onaylanan sonuçlar sayılır."],
    ["COPY LINK", "КОПИРОВАТЬ ССЫЛКУ", "BAĞLANTIYI KOPYALA"],
    ["PLAYED", "СЫГРАНА", "OYNANDI"],
    ["Players enter their own kills and deaths.", "Игроки сами вводят убийства и смерти.", "Öldürme ve ölüm sayılarını oyuncular kendisi girer."],
    ["This match is not finished, or it does not exist.", "Этот матч не завершён или не существует.", "Bu maç bitmedi veya yok."],
    ["WIN CHANCE", "ШАНС НА ПОБЕДУ", "KAZANMA ŞANSI"],
    ["BEST MAP", "ЛУЧШАЯ КАРТА", "EN İYİ HARİTA"],
    ["NEW CLUB", "НОВЫЙ КЛУБ", "YENİ KULÜP"],
    ["CREATE CLUB", "СОЗДАТЬ КЛУБ", "KULÜP KUR"],
    ["Club name", "Название клуба", "Kulüp adı"],
    ["TAG", "ТЕГ", "ETİKET"],
    ["CLUB RANKING", "РЕЙТИНГ КЛУБОВ", "KULÜP SIRALAMASI"],
    ["CLUB ELO", "ELO КЛУБА", "KULÜP ELO"],
    ["wants to play 5v5 against your club.", "хочет сыграть 5 на 5 с вашим клубом.", "kulübünle 5v5 oynamak istiyor."],
    ["Club match: make a party of 5 players from your club. The party leader presses CHALLENGE or ACCEPT.", "Матч клубов: соберите группу из 5 игроков своего клуба. Лидер группы нажимает ВЫЗВАТЬ или ПРИНЯТЬ.", "Kulüp maçı: kulübünden 5 oyuncuyla takım kur. Takım lideri MEYDAN OKU veya KABUL ET'e basar."],
    ["JOIN REQUESTS", "ЗАЯВКИ", "KATILMA İSTEKLERİ"],
    ["MEMBERS", "УЧАСТНИКИ", "ÜYELER"],
    ["OWNER", "ВЛАДЕЛЕЦ", "SAHİP"],
    ["CLUB MATCHES", "МАТЧИ КЛУБА", "KULÜP MAÇLARI"],
    ["LEAVE CLUB", "ПОКИНУТЬ КЛУБ", "KULÜPTEN AYRIL"],
    ["ASK TO JOIN", "ПОДАТЬ ЗАЯВКУ", "KATILMAK İSTE"],
    ["CANCEL REQUEST", "ОТМЕНИТЬ ЗАЯВКУ", "İSTEĞİ İPTAL ET"],
    ["DELETE CLUB", "УДАЛИТЬ КЛУБ", "KULÜBÜ SİL"],
    ["No clubs yet. Make the first one.", "Клубов пока нет. Создайте первый.", "Henüz kulüp yok. İlkini sen kur."],
    ["SEASON", "СЕЗОН", "SEZON"],
    ["NO SEASON NOW", "СЕЙЧАС НЕТ СЕЗОНА", "ŞU AN SEZON YOK"],
    ["The next season starts soon.", "Следующий сезон скоро начнётся.", "Sonraki sezon yakında başlıyor."],
    ["SEASON REWARDS", "НАГРАДЫ СЕЗОНА", "SEZON ÖDÜLLERİ"],
    ["GAMES", "ИГР", "OYUN"],
    ["BRONZE", "БРОНЗА", "BRONZ"],
    ["SILVER", "СЕРЕБРО", "GÜMÜŞ"],
    ["GOLD", "ЗОЛОТО", "ALTIN"],
    ["ELITE", "ЭЛИТА", "ELİT"],
    ["Finish 10 games in the season to get the frame of your level. The first three also get 1,000, 600 and 300 coins. ELO is not reset.", "Завершите 10 игр за сезон, чтобы получить рамку своего уровня. Первые трое также получают 1000, 600 и 300 монет. ELO не сбрасывается.", "Seviyenin çerçevesini almak için sezonda 10 oyun bitir. İlk üç oyuncu ayrıca 1.000, 600 ve 300 coin alır. ELO sıfırlanmaz."],
    ["LAST SEASON", "ПРОШЛЫЙ СЕЗОН", "GEÇEN SEZON"],
    ["Season reward: 10 games and the right level.", "Награда сезона: 10 игр и нужный уровень.", "Sezon ödülü: 10 oyun ve doğru seviye."],
    ["Mission", "Задание", "Görev"],
    ["Season reward", "Награда сезона", "Sezon ödülü"],
    ["START SEASON", "НАЧАТЬ СЕЗОН", "SEZONU BAŞLAT"],
    ["END SEASON", "ЗАВЕРШИТЬ СЕЗОН", "SEZONU BİTİR"],
    ["Players with 10 games get the season frame of their level. ELO is not reset.", "Игроки с 10 играми получают сезонную рамку своего уровня. ELO не сбрасывается.", "10 oyunu olan oyuncular seviyelerinin sezon çerçevesini alır. ELO sıfırlanmaz."],
    ["Days", "Дней", "Gün"],
    ["SEASONS", "СЕЗОНЫ", "SEZONLAR"],
    ["ALL COUNTRIES", "ВСЕ СТРАНЫ", "TÜM ÜLKELER"],
    ["Your flag shows on your profile and in the rankings.", "Ваш флаг виден в профиле и рейтинге.", "Bayrağın profilinde ve sıralamada görünür."],
    ["Choose a country from the list.", "Выберите страну из списка.", "Listeden bir ülke seç."],
    ["You are already in a club.", "Вы уже в клубе.", "Zaten bir kulüptesin."],
    ["The club name needs 3 to 24 characters.", "Название клуба: от 3 до 24 символов.", "Kulüp adı 3-24 karakter olmalı."],
    ["The club tag needs 2 to 5 letters or numbers.", "Тег клуба: от 2 до 5 латинских букв или цифр.", "Kulüp etiketi 2-5 harf veya rakam olmalı."],
    ["This club name or tag is taken.", "Это название или тег заняты.", "Bu ad veya etiket alınmış."],
    ["Make a party of 5 players from your club first. The party leader starts club matches.", "Сначала соберите группу из 5 игроков своего клуба. Матчи клубов начинает лидер группы.", "Önce kulübünden 5 oyuncuyla takım kur. Kulüp maçını takım lideri başlatır."],
    ["All 5 players in the party must be in your club.", "Все 5 игроков группы должны быть в вашем клубе.", "Takımdaki 5 oyuncunun hepsi kulübünde olmalı."],
    ["This challenge is over.", "Этот вызов уже закончился.", "Bu meydan okuma sona erdi."],
    ["Only the club owner can do this.", "Это может только владелец клуба.", "Bunu yalnızca kulüp sahibi yapabilir."],
    ["Only the club owner or a party leader can do this.", "Это может владелец клуба или лидер группы.", "Bunu kulüp sahibi veya takım lideri yapabilir."],
    ["This player is already in a club.", "Этот игрок уже в клубе.", "Bu oyuncu zaten bir kulüpte."],
    ["A club can have 20 members.", "В клубе может быть 20 участников.", "Bir kulüpte 20 üye olabilir."],
    ["You can ask 5 clubs at the same time.", "Можно подать 5 заявок одновременно.", "Aynı anda 5 kulübe istek gönderebilirsin."],
    ["FRAMES", "РАМКИ", "ÇERÇEVELER"],
    ["PROFILE EFFECTS", "ЭФФЕКТЫ ПРОФИЛЯ", "PROFİL EFEKTLERİ"],
    ["EFFECTS", "ЭФФЕКТЫ", "EFEKTLER"],
    ["Profile effect", "Эффект профиля", "Profil efekti"],
    ["An effect plays over your whole profile when somebody opens it.", "Эффект проигрывается поверх всего профиля, когда его открывают.", "Biri profilini açtığında efekt tüm profilin üzerinde oynar."],
    ["Your new effect is on. Open your profile to see it.", "Новый эффект включён. Откройте профиль, чтобы увидеть его.", "Yeni efektin açık. Görmek için profilini aç."],
    ["This effect is not for sale.", "Этот эффект не продаётся.", "Bu efekt satılık değil."],
    ["You already have this effect.", "У вас уже есть этот эффект.", "Bu efekt zaten sende var."],
    ["You do not have this effect.", "У вас нет этого эффекта.", "Bu efekt sende yok."],
    ["KNIVES & GLOVES", "НОЖИ И ПЕРЧАТКИ", "BIÇAK VE ELDİVEN"],
    ["YOUR ORDERS", "ВАШИ ЗАКАЗЫ", "SİPARİŞLERİN"],
    ["The server leader sends the item in the game by hand. You need 10 finished games. One order in 7 days.", "Лидер сервера отправляет предмет в игре вручную. Нужно 10 сыгранных игр. Один заказ за 7 дней.", "Sunucu lideri eşyayı oyunda elle gönderir. 10 tamamlanmış maç gerekir. 7 günde bir sipariş."],
    ["In stock", "В наличии", "Stokta"],
    ["This item is sold out.", "Этот предмет закончился.", "Bu eşya tükendi."],
    ["SOLD OUT", "РАСПРОДАНО", "TÜKENDİ"],
    ["New items come soon.", "Скоро появятся новые предметы.", "Yakında yeni eşyalar gelecek."],
    ["Your in-game ID", "Ваш ID в игре", "Oyundaki ID'n"],
    ["In-game ID", "ID в игре", "Oyun içi ID"],
    ["SENT", "ОТПРАВЛЕНО", "GÖNDERİLDİ"],
    ["RECEIVED", "ПОЛУЧЕНО", "ALINDI"],
    ["REFUNDED", "ВОЗВРАЩЕНО", "İADE EDİLDİ"],
    ["REFUND", "ВЕРНУТЬ", "İADE ET"],
    ["I GOT IT", "ПОЛУЧИЛ", "ALDIM"],
    ["Write your in-game ID.", "Напишите ваш ID в игре.", "Oyundaki ID'ni yaz."],
    ["Check your in-game ID. The gift goes to this player.", "Проверьте ID в игре. Подарок получит этот игрок.", "Oyun içi ID'ni kontrol et. Hediye bu oyuncuya gider."],
    ["Order placed. The server leader will send it in the game.", "Заказ принят. Лидер сервера отправит предмет в игре.", "Sipariş alındı. Sunucu lideri oyunda gönderecek."],
    ["Cancel this order and get your coins back?", "Отменить заказ и вернуть монеты?", "Sipariş iptal edilip coinler iade edilsin mi?"],
    ["Your coins are back.", "Монеты возвращены.", "Coinlerin iade edildi."],
    ["You are banned.", "Вы забанены.", "Yasaklısın."],
    ["Finish 10 games first.", "Сначала сыграйте 10 игр.", "Önce 10 maç tamamla."],
    ["Your last order is still waiting.", "Ваш прошлый заказ ещё ожидает.", "Son siparişin hâlâ bekliyor."],
    ["You can order once in 7 days.", "Заказывать можно раз в 7 дней.", "7 günde bir sipariş verebilirsin."],
    ["Too many orders today.", "Слишком много заказов за сегодня.", "Bugün çok fazla sipariş verdin."],
    ["This item is not for sale.", "Этот предмет не продаётся.", "Bu eşya satılık değil."],
    ["Order not found.", "Заказ не найден.", "Sipariş bulunamadı."],
    ["This order is already closed.", "Этот заказ уже закрыт.", "Bu sipariş zaten kapandı."],
    ["This order was not sent yet.", "Этот заказ ещё не отправлен.", "Bu sipariş henüz gönderilmedi."],
    ["Knife or gloves", "Нож или перчатки", "Bıçak veya eldiven"],
    ["Refund", "Возврат", "İade"],
    ["GIFT ORDERS", "ЗАКАЗЫ ПОДАРКОВ", "HEDİYE SİPARİŞLERİ"],
    ["No orders yet.", "Заказов пока нет.", "Henüz sipariş yok."],
    ["Games", "Игры", "Maçlar"],
    ["1v1 games", "Игры 1v1", "1v1 maçları"],
    ["Different rivals", "Разных соперников", "Farklı rakip"],
    ["COPY ID", "КОПИРОВАТЬ ID", "ID KOPYALA"],
    ["ID copied.", "ID скопирован.", "ID kopyalandı."],
    ["Copy it by hand.", "Скопируйте вручную.", "Elle kopyala."],
    ["HIDDEN", "СКРЫТО", "GİZLİ"],
    ["HIDE", "СКРЫТЬ", "GİZLE"],
    ["SHOW", "ПОКАЗАТЬ", "GÖSTER"],
    ["EDIT", "ИЗМЕНИТЬ", "DÜZENLE"],
    ["ADD ITEM", "ДОБАВИТЬ", "EŞYA EKLE"],
    ["SAVE", "СОХРАНИТЬ", "KAYDET"],
    ["KNIFE", "НОЖ", "BIÇAK"],
    ["GLOVES", "ПЕРЧАТКИ", "ELDİVEN"],
    ["Name", "Название", "Ad"],
    ["Price in coins", "Цена в монетах", "Coin fiyatı"],
    ["How many you have", "Сколько у вас есть", "Kaç tane var"],
    ["Type", "Тип", "Tür"],
    ["Photo", "Фото", "Fotoğraf"],
    ["Write a name of 2 to 40 letters.", "Название: от 2 до 40 букв.", "2-40 harflik bir ad yaz."],
    ["Write a price in coins.", "Укажите цену в монетах.", "Coin fiyatını yaz."],
    ["Write how many you have: 0 to 999.", "Укажите количество: от 0 до 999.", "Kaç tane olduğunu yaz: 0-999."],
    ["This picture cannot be used.", "Это изображение не подходит.", "Bu resim kullanılamıyor."],
    ["Choose a PNG, JPEG or WebP image.", "Выберите PNG, JPEG или WebP.", "PNG, JPEG veya WebP seç."],
    ["Did you send this gift in the game?", "Вы отправили этот подарок в игре?", "Bu hediyeyi oyunda gönderdin mi?"],
    ["Refund this order? The player gets the coins back.", "Вернуть монеты за этот заказ?", "Sipariş iade edilsin mi? Oyuncu coinlerini geri alır."],
    ["New gift order", "Новый заказ подарка", "Yeni hediye siparişi"],
    ["Open the Admin Panel to send it.", "Откройте панель администратора, чтобы отправить его.", "Göndermek için yönetim panelini aç."],
    ["Your gift was sent", "Ваш подарок отправлен", "Hediyen gönderildi"],
    ["Check your gifts in the game.", "Проверьте подарки в игре.", "Oyundaki hediyelerini kontrol et."],
    ["Order refunded", "Заказ возвращён", "Sipariş iade edildi"],
    ["SHARE PROFILE", "ПОДЕЛИТЬСЯ ПРОФИЛЕМ", "PROFİLİ PAYLAŞ"],
    ["YOUR CARD", "ВАША КАРТОЧКА", "KARTIN"],
    ["SAVE IMAGE", "СОХРАНИТЬ", "RESMİ KAYDET"],
    ["COPY INVITE LINK", "КОПИРОВАТЬ ССЫЛКУ", "DAVET LİNKİNİ KOPYALA"],
    ["Making your card…", "Создаём карточку…", "Kartın hazırlanıyor…"],
    ["On a phone you can also hold the picture to save it.", "На телефоне можно удерживать картинку, чтобы сохранить её.", "Telefonda resme basılı tutarak da kaydedebilirsin."],
    ["The picture could not be made.", "Не удалось создать картинку.", "Resim oluşturulamadı."],
    ["Invite link copied.", "Ссылка скопирована.", "Davet linki kopyalandı."],
    ["1V1 LEVEL", "УРОВЕНЬ 1V1", "1V1 SEVİYE"],
    ["Searching", "Поиск", "Aranıyor"],
    ["RANKED 5V5", "РЕЙТИНГ 5V5", "DERECELİ 5V5"],
    ["Cancel search", "Отменить поиск", "Aramayı iptal et"],
    ["Be the first to play today", "Сыграйте сегодня первым", "Bugün oynayan ilk kişi ol"],
    ["searching", "в поиске", "arıyor"],
    ["today", "сегодня", "bugün"],
    ["searching now", "ищут сейчас", "şu an arıyor"],
    ["open now", "открыто", "şu an açık"],
    ["Ten players, one winner", "Десять игроков, один победитель", "On oyuncu, tek kazanan"],
    ["You against one rival", "Вы против одного соперника", "Sen ve tek rakip"],
    ["Win the bracket", "Выиграйте сетку", "Turnuvayı kazan"],
    ["MODES", "РЕЖИМЫ", "MODLAR"],
    ["CALIBRATION", "КАЛИБРОВКА", "KALİBRASYON"],
    ["Finish your first 10 games to show your real level.", "Сыграйте первые 10 игр, чтобы показать свой настоящий уровень.", "Gerçek seviyeni göstermek için ilk 10 maçını tamamla."],
    ["SOUND", "ЗВУК", "SES"],
    ["Match found, victory and level up sounds.", "Звуки найденного матча, победы и нового уровня.", "Maç bulundu, zafer ve seviye sesleri."],
    ["PLAY SOUND", "ПРОСЛУШАТЬ", "SESİ DİNLE"],
    ["YOUR STATS", "ВАША СТАТИСТИКА", "İSTATİSTİKLERİN"],
    ["Tap to skip", "Нажмите, чтобы пропустить", "Geçmek için dokun"],
    ["CALIBRATION COMPLETE", "КАЛИБРОВКА ЗАВЕРШЕНА", "KALİBRASYON TAMAM"],
    ["In queue", "В очереди", "Sırada"],
    ["You are first in the queue", "Вы первый в очереди", "Sırada ilk sensin"],
    ["The match starts when 10 players are in", "Матч начнётся, когда соберутся 10 игроков", "10 oyuncu olunca maç başlar"],
    ["The next player to join is your rival", "Следующий игрок станет вашим соперником", "Sıradaki oyuncu rakibin olacak"],
    ["SEARCHING", "ПОИСК", "ARANIYOR"],
    ["RECENT FORM", "ПОСЛЕДНИЕ ИГРЫ", "SON FORM"],
    ["BEST WIN STREAK", "ЛУЧШАЯ СЕРИЯ ПОБЕД", "EN İYİ GALİBİYET SERİSİ"],
    ["OVERVIEW", "ОБЗОР", "GENEL"],
    ["Good game", "Хорошая игра", "İyi maç"],
    ["High impact", "Сильная игра", "Yüksek etki"],
    ["Hard game", "Тяжёлая игра", "Zor maç"],
    ["DIFFERENCE", "РАЗНИЦА", "FARK"],
    ["KILLS / DEATHS", "УБИЙСТВА / СМЕРТИ", "LEŞ / ÖLÜM"],
    ["EUROPE 5V5 QUEUE", "ОЧЕРЕДЬ 5V5 ЕВРОПА", "AVRUPA 5V5 SIRASI"],
    ["Standard Match", "Обычный матч", "Standart maç"],
    ["Tournaments", "Турниры", "Turnuvalar"],
    ["All party sizes", "Группа любого размера", "Her parti boyutu"],
    ["Win ELO and coins", "Получай ELO и монеты", "ELO ve jeton kazan"],
    ["One rival", "Один соперник", "Tek rakip"],
    ["Separate 1v1 ELO", "Отдельный ELO 1 на 1", "Ayrı 1v1 ELO"],
    ["HAPPY HOUR", "СЧАСТЛИВЫЙ ЧАС", "MUTLU SAAT"],
    ["Happy Hour", "Счастливый час", "Mutlu saat"],
    ["Every game gives double coins now", "Сейчас каждая игра даёт вдвое больше монет", "Şu an her maç iki kat jeton veriyor"],
    ["Every game gives double coins", "Каждая игра даёт вдвое больше монет", "Her maç iki kat jeton verir"],
    ["STARTS IN", "НАЧАЛО ЧЕРЕЗ", "BAŞLAMASINA"],
    ["FIRST STEPS", "ПЕРВЫЕ ШАГИ", "İLK ADIMLAR"],
    ["First steps", "Первые шаги", "İlk adımlar"],
    ["Choose your country", "Выберите страну", "Ülkeni seç"],
    ["Add a friend", "Добавьте друга", "Arkadaş ekle"],
    ["Finish your first 1v1 duel", "Сыграйте первую дуэль 1 на 1", "İlk 1v1 düellonu bitir"],
    ["GO", "ПЕРЕЙТИ", "GİT"],
    ["GET", "ПОЛУЧИТЬ", "AL"],
    ["COINS", "МОНЕТ", "JETON"],
    ["Finish all steps first.", "Сначала выполните все шаги.", "Önce tüm adımları bitir."],
    ["REVENGE", "РЕВАНШ", "İNTİKAM"],
    ["Revenge", "Реванш", "İntikam"],
    ["These players beat you last. Win the next duel and get extra coins.", "Эти игроки победили вас последними. Выиграйте следующую дуэль и получите дополнительные монеты.", "Seni en son bu oyuncular yendi. Sonraki düelloyu kazan, ek jeton al."],
    ["Tell me when a 5v5 match needs only a few more players", "Сообщать, когда для матча 5 на 5 не хватает нескольких игроков", "5v5 maçına birkaç oyuncu kaldığında haber ver"],
    ["CHECK LEVEL ROLES", "ПРОВЕРИТЬ РОЛИ УРОВНЕЙ", "SEVİYE ROLLERİNİ KONTROL ET"],
    ["Level roles work.", "Роли уровней работают.", "Seviye rolleri çalışıyor."],
    ["Add the DISCORD_BOT_TOKEN and DISCORD_SERVER_ID secrets in Supabase first.", "Сначала добавьте в Supabase секреты DISCORD_BOT_TOKEN и DISCORD_SERVER_ID.", "Önce Supabase'e DISCORD_BOT_TOKEN ve DISCORD_SERVER_ID ekle."],
    ["CHANGE ELO", "ИЗМЕНИТЬ ELO", "ELO DEĞİŞTİR"],
    ["Mode", "Режим", "Mod"],
    ["New ELO", "Новый ELO", "Yeni ELO"],
    ["Reason", "Причина", "Sebep"],
    ["LAST CHANGES", "ПОСЛЕДНИЕ ИЗМЕНЕНИЯ", "SON DEĞİŞİKLİKLER"],
    ["No changes yet.", "Изменений пока нет.", "Henüz değişiklik yok."],
    ["Double coins every day", "Двойные монеты каждый день", "Her gün iki kat jeton"],
    ["From (hour)", "С (час)", "Başlangıç (saat)"],
    ["To (hour)", "До (час)", "Bitiş (saat)"],
    ["Queue alert from (players)", "Уведомлять от (игроков)", "Sıra bildirimi (oyuncu)"],
    ["Time zone:", "Часовой пояс:", "Saat dilimi:"],
    ["The end must be later than the start.", "Конец должен быть позже начала.", "Bitiş başlangıçtan sonra olmalı."],
    ["Choose from 3 to 9 players.", "Выберите от 3 до 9 игроков.", "3 ile 9 oyuncu arası seç."],
    ["ELO must be from 0 to 5000.", "ELO должен быть от 0 до 5000.", "ELO 0 ile 5000 arasında olmalı."],
    ["This player is searching or playing now. Try after the game.", "Этот игрок сейчас ищет игру или играет. Попробуйте после игры.", "Bu oyuncu şu an arıyor veya oynuyor. Maçtan sonra dene."],
    ["Only the Server Leader can do this.", "Это может сделать только лидер сервера.", "Bunu yalnızca sunucu lideri yapabilir."],
    ["Terms of Use", "Правила", "Kullanım Şartları"],
    ["Privacy Policy", "Конфиденциальность", "Gizlilik Politikası"],
    ["By continuing you accept these rules:", "Продолжая, вы принимаете:", "Devam ederek kabul edersin:"],
    ["RULES AND PRIVACY", "ПРАВИЛА И КОНФИДЕНЦИАЛЬНОСТЬ", "KURALLAR VE GİZLİLİK"],
    ["Level roles are off. To use them, add the DISCORD_BOT_TOKEN secret in Supabase.", "Роли уровней выключены. Чтобы включить, добавьте в Supabase секрет DISCORD_BOT_TOKEN.", "Seviye rolleri kapalı. Açmak için Supabase'e DISCORD_BOT_TOKEN ekle."],
    ["One step left: add the bot to your Discord server.", "Остался один шаг: добавьте бота на свой сервер Discord.", "Son adım: botu Discord sunucuna ekle."],
    ["ADD BOT TO SERVER", "ДОБАВИТЬ БОТА НА СЕРВЕР", "BOTU SUNUCUYA EKLE"],
    ["WIN PICTURE", "КАРТИНКА ПОБЕДЫ", "GALİBİYET RESMİ"],
    ["PLAY ME ON RS-FACEIT", "СЫГРАЙ СО МНОЙ НА RS-FACEIT", "RS-FACEIT'TE BENİMLE OYNA"],
    ["TEAM VOICE", "ГОЛОСОВОЙ КАНАЛ", "TAKIM SESLİSİ"],
    ["A Discord voice channel only for your team.", "Голосовой канал Discord только для вашей команды.", "Yalnızca takımın için bir Discord ses kanalı."],
    ["JOIN VOICE", "ВОЙТИ В КАНАЛ", "SESE KATIL"],
    ["CLIP OF THE WEEK", "КЛИП НЕДЕЛИ", "HAFTANIN KLİBİ"],
    ["Clip of the Week", "Клип недели", "Haftanın Klibi"],
    ["Clips", "Клипы", "Klipler"],
    ["CLIPS", "КЛИПЫ", "KLİPLER"],
    ["Clips this week:", "Клипов на этой неделе:", "Bu haftaki klipler:"],
    ["Be the first to send a clip", "Отправьте первый клип", "İlk klibi sen gönder"],
    ["WATCH", "СМОТРЕТЬ", "İZLE"],
    ["VOTE", "ГОЛОС", "OY VER"],
    ["VOTED", "ВЫБРАНО", "OY VERDİN"],
    ["VOTES", "ГОЛОСА", "OYLAR"],
    ["THIS WEEK", "ЭТА НЕДЕЛЯ", "BU HAFTA"],
    ["Send your best clip and vote. The clip with the most votes wins on Monday. It needs at least 2 votes.", "Отправьте лучший клип и голосуйте. В понедельник побеждает клип с наибольшим числом голосов. Нужно минимум 2 голоса.", "En iyi klibini gönder ve oy ver. Pazartesi en çok oy alan klip kazanır. En az 2 oy gerekir."],
    ["Special frame", "Особая рамка", "Özel çerçeve"],
    ["Link to your clip", "Ссылка на клип", "Klibinin bağlantısı"],
    ["Title", "Название", "Başlık"],
    ["SEND CLIP", "ОТПРАВИТЬ КЛИП", "KLİBİ GÖNDER"],
    ["LAST WINNERS", "ПРОШЛЫЕ ПОБЕДИТЕЛИ", "SON KAZANANLAR"],
    ["No clips yet this week.", "На этой неделе клипов пока нет.", "Bu hafta henüz klip yok."],
    ["Finish one game to send a clip and vote.", "Сыграйте одну игру, чтобы отправлять клипы и голосовать.", "Klip göndermek ve oy vermek için bir oyun bitir."],
    ["Finish one game first.", "Сначала сыграйте одну игру.", "Önce bir oyun bitir."],
    ["Staff removed your clip. You can send a new one next week.", "Ваш клип удалила администрация. Новый можно отправить на следующей неделе.", "Klibin yetkililer tarafından kaldırıldı. Gelecek hafta yenisini gönderebilirsin."],
    ["Your clip is in. Ask your friends to vote!", "Ваш клип принят. Попросите друзей проголосовать!", "Klibin eklendi. Arkadaşlarından oy iste!"],
    ["Your clip is in.", "Ваш клип принят.", "Klibin eklendi."],
    ["Use a link from YouTube, TikTok, Medal, Streamable, Twitch or Instagram.", "Нужна ссылка с YouTube, TikTok, Medal, Streamable, Twitch или Instagram.", "YouTube, TikTok, Medal, Streamable, Twitch veya Instagram bağlantısı kullan."],
    ["The title must have 3 to 60 characters.", "В названии должно быть от 3 до 60 символов.", "Başlık 3 ile 60 karakter arasında olmalı."],
    ["You already sent a clip this week.", "Вы уже отправили клип на этой неделе.", "Bu hafta zaten bir klip gönderdin."],
    ["This clip was already sent.", "Этот клип уже отправлен.", "Bu klip zaten gönderildi."],
    ["Voting for this clip is over.", "Голосование за этот клип закончено.", "Bu klip için oylama bitti."],
    ["You cannot vote for your own clip.", "Нельзя голосовать за свой клип.", "Kendi klibine oy veremezsin."],
    ["Clip not found.", "Клип не найден.", "Klip bulunamadı."],
    ["Remove this clip?", "Удалить этот клип?", "Bu klip kaldırılsın mı?"],
    ["Only for winners of the Clip of the Week.", "Только для победителей «Клипа недели».", "Yalnızca Haftanın Klibi kazananları için."],
    ["CLIP WINNERS", "ПОБЕДИТЕЛИ КЛИПОВ", "KLİP KAZANANLARI"],
    ["STATISTICS", "СТАТИСТИКА", "İSTATİSTİKLER"],
    ["ONLINE THIS HOUR", "НА САЙТЕ В ЭТОТ ЧАС", "BU SAATTE ÇEVRİMİÇİ"],
    ["PLAYERS IN 7 DAYS", "ИГРОКОВ ЗА 7 ДНЕЙ", "7 GÜNDE OYUNCU"],
    ["NEW IN 7 DAYS", "НОВЫХ ЗА 7 ДНЕЙ", "7 GÜNDE YENİ"],
    ["ACCOUNTS", "АККАУНТЫ", "HESAPLAR"],
    ["PLAYED A GAME", "СЫГРАЛИ ИГРУ", "OYUN OYNAYAN"],
    ["PLAYERS PER DAY", "ИГРОКИ ПО ДНЯМ", "GÜNLÜK OYUNCU"],
    ["GAMES PER DAY", "ИГРЫ ПО ДНЯМ", "GÜNLÜK OYUN"],
    ["BUSIEST HOURS (14 DAYS)", "САМЫЕ АКТИВНЫЕ ЧАСЫ (14 ДНЕЙ)", "EN YOĞUN SAATLER (14 GÜN)"],
    ["Highest", "Максимум", "En yüksek"],
    ["No data yet", "Данных пока нет", "Henüz veri yok"],
    ["SHOW AS TABLE", "ПОКАЗАТЬ ТАБЛИЦУ", "TABLO OLARAK GÖSTER"],
    ["DAY", "ДЕНЬ", "GÜN"],
    ["NEW", "НОВЫЕ", "YENİ"],
    ["Visits are counted since", "Посещения считаются с", "Ziyaretler şu tarihten beri sayılıyor:"],
    ["CHECK BOT", "ПРОВЕРИТЬ БОТА", "BOTU KONTROL ET"],
    ["Commands /elo /top /queue", "Команды /elo /top /queue", "/elo /top /queue komutları"],
    ["Team voice channels", "Голосовые каналы команд", "Takım ses kanalları"],
    ["Turn on for the bot's role in Discord:", "Включите для роли бота в Discord:", "Discord'da botun rolü için aç:"],
    ["SEND", "ОТПРАВИТЬ", "GÖNDER"],
    ["The party leader stopped the search.", "Лидер группы остановил поиск.", "Takım lideri aramayı durdurdu."],
    ["Remove player", "Удалить игрока", "Oyuncuyu çıkar"],
    ["Party matchmaking is not installed yet. The site owner needs to run party-queue.sql.", "Групповой подбор ещё не установлен. Владельцу сайта нужно запустить party-queue.sql.", "Takım eşleştirmesi henüz kurulmadı. Site sahibinin party-queue.sql dosyasını çalıştırması gerekiyor."]
  ].forEach(([en,ru,tr])=>{languageDictionaries.ru[en]=ru;languageDictionaries.tr[en]=tr;});
  const originalTextNodes=new WeakMap();
  const originalAttributes=new WeakMap();
  // Text typed by players (names, chat, email) must never be "translated".
  const USER_TEXT='.user-text,.chat-line,#outcomeMap,.lobby-name,.leaderboard-player strong,.social-player strong,#dashNickname,#profileNickname';
  const normalizeText=value=>value.replace(/\s+/g,' ').trim();
  function applyLanguage(lang){
    const dict=languageDictionaries[lang]||{};
    const partialKeys=Object.keys(dict).filter(k=>k.length>=6&&(k.endsWith(' ')||k.startsWith(' '))).sort((a,b)=>b.length-a.length);
    const translateText=(value)=>{
      const raw=value;
      const trimmed=raw.trim();
      if(!trimmed)return raw;
      if(dict[raw])return dict[raw];
      if(dict[trimmed])return raw.replace(trimmed,()=>dict[trimmed]);
      const normalized=normalizeText(raw);
      if(dict[normalized])return raw.replace(trimmed,()=>dict[normalized]);
      // Translate simple dynamic count/status strings without disturbing numbers.
      if(lang==='ru'&&/^Showing \d+ registered members\.$/.test(trimmed))return trimmed.replace(/^Showing (\d+) registered members\.$/,'Показано $1 зарегистрированных участников.');
      if(lang==='tr'&&/^Showing \d+ registered members\.$/.test(trimmed))return trimmed.replace(/^Showing (\d+) registered members\.$/,'$1 kayıtlı üye gösteriliyor.');
      // Translate dynamic phrases while preserving player names, counts and error details.
      let partial=raw;
      partialKeys.forEach(k=>{if(partial.includes(k))partial=partial.split(k).join(dict[k]);});
      return partial;
    };
    const translatedAttribute=(el,attr)=>{
      let attrs=originalAttributes.get(el);
      if(!attrs){attrs={};originalAttributes.set(el,attrs);}
      const now=attr==='text'?el.textContent:el.getAttribute(attr);
      // A value that differs from what we last wrote was set by the app: it is the new original.
      if(!(attr in attrs)||attrs[attr].shown!==now)attrs[attr]={source:now};
      attrs[attr].shown=dict[attrs[attr].source]||attrs[attr].source;
      return attrs[attr].shown;
    };
    // Phrases split over <em>/<br>/<span>: translate the whole phrase, then share the
    // words out so the coloured part and line breaks stay in place.
    const splitPhrases=()=>{
      const result=new Map();
      document.querySelectorAll('h1,h2,h3,p,button,a').forEach(el=>{
        if(!el.children.length||el.closest(USER_TEXT)||[...el.children].some(c=>!['EM','BR','SPAN','I'].includes(c.tagName)||c.children.length))return;
        const nodes=[...el.childNodes].map(n=>n.nodeType===3?n:n.firstChild).filter(n=>n&&originalTextNodes.get(n)?.trim());
        const parts=nodes.map(n=>normalizeText(originalTextNodes.get(n)));
        const translated=dict[parts.join(' ')];
        if(nodes.length<2||!translated)return;
        const words=translated.split(' '),counts=parts.map(p=>p.split(' ').length),total=counts.reduce((a,c)=>a+c,0);
        let used=0,seen=0;
        nodes.forEach((node,i)=>{
          seen+=counts[i];
          const left=nodes.length-1-i;
          const end=left?Math.max(used+1,Math.min(words.length-left,Math.round(seen/total*words.length))):words.length;
          const original=originalTextNodes.get(node);
          result.set(node,original.match(/^\s*/)[0]+words.slice(used,end).join(' ')+original.match(/\s*$/)[0]);
          used=end;
        });
      });
      return result;
    };
    const walk=()=>{
      const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      const nodes=[];while(walker.nextNode())if(!walker.currentNode.parentElement?.closest('script,style'))nodes.push(walker.currentNode);
      nodes.forEach(node=>{if(!originalTextNodes.has(node))originalTextNodes.set(node,node.nodeValue);});
      const phrases=splitPhrases();
      nodes.forEach(node=>{
        const source=originalTextNodes.get(node);
        const translated=phrases.get(node)??(node.parentElement?.closest(USER_TEXT)?source:translateText(source));
        if(node.nodeValue!==translated)node.nodeValue=translated;
      });
      document.querySelectorAll('[placeholder],[aria-label],[title],img[alt]').forEach(el=>['placeholder','aria-label','title','alt'].forEach(attr=>{
        if(!el.hasAttribute(attr))return;
        const value=translatedAttribute(el,attr);if(el.getAttribute(attr)!==value)el.setAttribute(attr,value);
      }));
      const pageTitle=document.querySelector('title');
      if(pageTitle)pageTitle.textContent=translatedAttribute(pageTitle,'text');
    };
    walk();
  }
  const languageSelect=$('#languageSelect');
  if(languageSelect){
    let savedLanguage='en';
    try{savedLanguage=localStorage.getItem('rs-faceit-language')||'en';}catch(_error){/* storage blocked */}
    languageSelect.value=['en','ru','tr'].includes(savedLanguage)?savedLanguage:'en';
    document.documentElement.lang=languageSelect.value;
    applyLanguage(languageSelect.value);
    // Apply language on selection and once to newly rendered dynamic content.
    const languageObserver=new MutationObserver(records=>{
      const added=records.some(record=>record.addedNodes && record.addedNodes.length);
      if(added) applyLanguage(languageSelect.value);
    });
    languageObserver.observe(document.body,{childList:true,subtree:true});
    languageSelect.addEventListener('change',()=>{
      const lang=['en','ru','tr'].includes(languageSelect.value)?languageSelect.value:'en';
      try{localStorage.setItem('rs-faceit-language',lang);}catch(_error){/* storage blocked */}
      document.documentElement.lang=lang;
      applyLanguage(lang);
    });
  }
  // Public-site mobile navigation.
  if(mobileMenu && mainNav){
    const closePublicMenu=()=>{
      mainNav.classList.remove('open');
      mobileMenu.setAttribute('aria-expanded','false');
    };
    mobileMenu.addEventListener('click',()=>{
      const open=!mainNav.classList.contains('open');
      mainNav.classList.toggle('open',open);
      mobileMenu.setAttribute('aria-expanded',String(open));
    });
    $$('a',mainNav).forEach(a=>a.addEventListener('click',closePublicMenu));
    document.addEventListener('click',event=>{
      if(!mainNav.contains(event.target) && !mobileMenu.contains(event.target)) closePublicMenu();
    });
    document.addEventListener('keydown',event=>{if(event.key==='Escape')closePublicMenu();});
  }
})();
