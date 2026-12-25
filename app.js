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
  function showAuthButtons(session){
    const signed=Boolean(session?.user);
    $$('[data-open-auth="login"]').forEach(b=>{b.textContent=signed?'ACCOUNT':'LOG IN';b.dataset.openAuth=signed?'account':'login';});
    $$('[data-open-auth="register"]').forEach(b=>{b.textContent=signed?'OPEN DASHBOARD':'PLAY NOW ↗';b.dataset.openAuth=signed?'dashboard':'register';});
  }
  function roleBadgeMarkup(role){
    const config={server_leader:{label:'SERVER LEADER',icon:'♛',cls:'role-leader'},staff:{label:'STAFF',icon:'⬟',cls:'role-staff'},moderator:{label:'MODERATOR',icon:'⬟',cls:'role-staff'},support:{label:'SUPPORT',icon:'⬟',cls:'role-staff'},member:{label:'MEMBER',icon:'✓',cls:'role-member'}};
    const item=config[role]||config.member;
    return `<span class="role-badge ${item.cls}"><span class="role-badge-icon">${item.icon}</span><span>${item.label}</span></span>`;
  }
  const profileBootstrapByUser=new Map();
  async function syncAuthenticatedProfile(user){
    if(!supabaseClient||!user)return;
    if(profileBootstrapByUser.has(user.id)) return profileBootstrapByUser.get(user.id);
    const bootstrap=(async()=>{
    const meta=user.user_metadata||{};
    const identity=(user.identities||[]).find(item=>item.provider==='discord');
    const discord=identity?.identity_data||{};
    const fallback=(meta.global_name||meta.full_name||meta.nickname||meta.username||discord.global_name||discord.username||(user.email||'PLAYER').split('@')[0]||'PLAYER').trim();
    const {data:existing,error:readError}=await supabaseClient.from('profiles').select('id,username,display_name,avatar_url').eq('id',user.id).maybeSingle();
    if(readError)throw readError;
    if(!existing){
      const safeBase=fallback.toLowerCase().replace(/[^a-z0-9_]/g,'').slice(0,12)||'player';
      const username=`${safeBase}_${user.id.replace(/-/g,'').slice(0,5)}`.slice(0,16);
      const avatar=meta.avatar_url||meta.picture||discord.avatar_url||discord.picture||null;
      const {error}=await supabaseClient.from('profiles').insert({id:user.id,username,nickname:username,display_name:fallback.slice(0,24),avatar_url:avatar});
      if(error)throw error;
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
    if(adminNav)adminNav.hidden=!['server_leader','staff','moderator','support'].includes(currentRole);
    const adminView=$('[data-view="admin"]');
    if(adminView){adminView.hidden=currentRole!=='server_leader';}
    if(currentRole==='server_leader') loadMemberList().catch(err=>setSocialMessage('#memberListMessage',err.message,true));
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
      const nick=meta.global_name||meta.full_name||meta.nickname||meta.username||meta.name||discordData.global_name||discordData.username||discordData.name||(user.email||'PLAYER').split('@')[0];
      const avatarUrl=meta.avatar_url||meta.picture||meta.avatar||discordData.avatar_url||discordData.picture||'';
      const avatarMarkup=avatarUrl?`<img src="${escapeHtml(avatarUrl)}" alt="${escapeHtml(nick)} avatar" referrerpolicy="no-referrer">`:escapeHtml(nick.slice(0,1).toUpperCase());
      $('#dashNickname').textContent=nick.toUpperCase();
      $('#dashAvatar').innerHTML=avatarMarkup;
      $('#profileNickname').textContent=nick;
      $('#profileAvatar').innerHTML=avatarMarkup;
      $('#profileRoleBadge').outerHTML=roleBadgeMarkup(currentRole).replace('<span class="role-badge ', '<span id="profileRoleBadge" class="role-badge ');
      $('#dashEmail').textContent=user.email||'DISCORD ACCOUNT';
      $('#profileEmail').textContent=user.email||'Email not shared by Discord';
      const discordId=discordData.sub||discordData.id||discordIdentity?.id||meta.provider_id||'';
      const discordLabel=$('#discordIdentity'); if(discordLabel)discordLabel.textContent=discordIdentity?`DISCORD CONNECTED${discordId?' · ID '+discordId:''}`:'Signed-in account';
      const rankCard=$('.dash-rank-card strong'); if(rankCard) rankCard.textContent=meta.rank||'UNRANKED';
      const partyOwner=$('#partyOwner'); if(partyOwner) partyOwner.textContent=nick+' · Party leader';
      document.body.classList.add('is-authenticated');
      showView('overview');
      syncAuthenticatedProfile(user).then(async()=>{
        const {data:p,error}=await supabaseClient.from('profiles').select('id,username,display_name,avatar_url').eq('id',user.id).maybeSingle();
        if(error)throw error;
        if(!p)throw new Error('Your player profile was not created. Check profiles table INSERT policy.');
        const publicName=p.display_name||p.username||nick;
        $('#dashNickname').textContent=publicName.toUpperCase();
        $('#profileNickname').textContent=publicName;
        if($('#partyOwner')&&(!currentParty||currentParty.leader_id===user.id))$('#partyOwner').textContent=publicName+' · Party leader';
        $('#faceitNameInput').value=p.username||'';
        $('#displayNameInput').value=p.display_name||'';
        if(p.avatar_url){const image=`<img src="${escapeHtml(p.avatar_url)}" alt="${escapeHtml(publicName)} avatar" referrerpolicy="no-referrer">`;$('#dashAvatar').innerHTML=image;$('#profileAvatar').innerHTML=image;}
      }).catch(err=>{console.error('Profile sync:',err);setSocialMessage('#profileEditMessage',`Profile load failed: ${err.message}`,true);});
      loadMyRole(user);
      loadSocialData().catch(err=>console.error('Social data load:',err));
      loadNotifications().catch(err=>console.error('Notification load:',err));
    }else{
      currentRole='member';
      document.body.classList.remove('is-authenticated');
    }
    showAuthButtons(signed?{user}:null);
  }
  function showView(name){
    $$('.dash-view').forEach(v=>v.hidden=v.dataset.view!==name);
    $$('.dash-nav').forEach(b=>b.classList.toggle('active',b.dataset.dashView===name));
    const titles={overview:'PLAYER OVERVIEW',play:'COMPETITIVE MATCHMAKING',lobby:'MATCH LOBBY',party:'PARTY / LOBBY',friends:'PLAYER FRIENDS',notifications:'NOTIFICATIONS',ranking:'GLOBAL RANKINGS',matches:'MATCH HISTORY',profile:'PLAYER PROFILE',tournaments:'TOURNAMENTS',achievements:'ACHIEVEMENTS',chat:'COMMUNITY CHAT',settings:'PLAYER SETTINGS',admin:'ADMIN PANEL'};
    $('#dashPageTitle').textContent=titles[name]||'PLAYER OVERVIEW';
  }
  // Supabase re-announces the same session (token refresh, returning to the tab).
  // Only rebuild the dashboard when the signed-in user really changes.
  function applySession(user){
    const nextId=user?.id||null;
    if(nextId&&nextId===sessionUserId){currentUser=user;return;}
    if(nextId!==sessionUserId){sessionUserId=nextId;pendingPartyId=null;currentParty=null;resetQueueState();}
    showDashboard(user||null);
    if(nextId)recoverQueue();
  }
  async function signOut(){
    if(!supabaseClient)return;
    const {error}=await supabaseClient.auth.signOut();
    if(error){alert(error.message);return;}
    applySession(null);showAuthButtons(null);
  }
  function closeModal(){modal.hidden=true;}
  if(!window.supabase?.createClient){setMessage('Supabase library did not load. Refresh and try again.',true);}
  else{
    supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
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
    e.preventDefault();if(!supabaseClient){setMessage('Supabase холболт ачаалагдсангүй. Refresh хийгээд дахин оролдоно уу.',true);return;}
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
  function playerLabel(profile){return profile?.display_name||profile?.username||'PLAYER';}
  async function loadMemberList(search=''){
    const list=$('#memberList'); if(!list||!supabaseClient||!currentUser)return;
    if(currentRole!=='server_leader'){list.innerHTML='';return;}
    setSocialMessage('#memberListMessage','Loading members…');
    let query=supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo,rank,country').order('display_name',{ascending:true}).limit(200);
    const term=search.trim(); if(term) query=query.or(`username.ilike.%${term}%,display_name.ilike.%${term}%`);
    const {data:members,error}=await query; if(error)throw error;
    const ids=(members||[]).map(m=>m.id); let roles=[];
    if(ids.length){const r=await supabaseClient.from('user_roles').select('user_id,role').in('user_id',ids);if(r.error)throw r.error;roles=r.data||[];}
    const roleById=Object.fromEntries(roles.map(r=>[r.user_id,r.role]));
    $('#memberCount').textContent=`${members.length} MEMBERS`;
    list.innerHTML=members.length?members.map(m=>{const role=roleById[m.id]||'member';return `<div class="social-row member-row"><div class="social-avatar">${escapeHtml(playerLabel(m).slice(0,1).toUpperCase())}</div><div class="social-player"><strong>${escapeHtml(playerLabel(m))}</strong><small>${escapeHtml(m.id)} · ${Number(m.elo||0)} ELO</small>${roleBadgeMarkup(role)}</div><select class="member-role-select" data-member-role="${m.id}" aria-label="Change role for ${escapeHtml(playerLabel(m))}"><option value="member" ${role==='member'?'selected':''}>Member</option><option value="support" ${role==='support'?'selected':''}>Support</option><option value="moderator" ${role==='moderator'?'selected':''}>Moderator</option><option value="staff" ${role==='staff'?'selected':''}>Staff</option></select></div>`;}).join(''):'<p class="dash-note">No members found.</p>';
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
    $('#friendsList').innerHTML=accepted.length?accepted.map(r=>{const id=r.user_low===currentUser.id?r.user_high:r.user_low,p=byId[id];return `<div class="social-row"><div class="social-avatar">${p?.avatar_url?`<img src="${escapeHtml(p.avatar_url)}" alt="" referrerpolicy="no-referrer">`:escapeHtml(playerLabel(p).slice(0,1).toUpperCase())}</div><div class="social-player"><strong>${escapeHtml(playerLabel(p))}</strong><small>${escapeHtml(p?.rank||'UNRANKED')} · ${Number(p?.elo||0)} ELO</small></div><button class="btn btn-ghost social-small" data-remove-friend="${id}">REMOVE</button></div>`;}).join(''):'<p class="dash-note">No friends yet. Search for players above.</p>';
    const incoming=rows.filter(r=>r.status==='pending'&&r.requested_by!==currentUser.id);
    $('#friendRequestsList').innerHTML=incoming.length?incoming.map(r=>{const p=byId[r.requested_by];return `<div class="social-row"><div class="social-avatar">${escapeHtml(playerLabel(p).slice(0,1).toUpperCase())}</div><div class="social-player"><strong>${escapeHtml(playerLabel(p))}</strong><small>WANTS TO BE YOUR FRIEND</small></div><button class="btn btn-primary social-small" data-accept-friend="${r.id}">ACCEPT</button><button class="btn btn-ghost social-small" data-decline-friend="${r.id}">DECLINE</button></div>`;}).join(''):'<p class="dash-note">No new friend requests.</p>';
  }
  function escapeHtml(value){return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
  async function searchProfiles(term){
    const q=term.trim();if(q.length<2)throw new Error('Enter at least 2 characters.');
    const {data,error}=await supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo,rank').or(`username.ilike.%${q.replace(/[,%()]/g,'')}%,display_name.ilike.%${q.replace(/[,%()]/g,'')}%`).neq('id',currentUser.id).limit(12);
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
    const unread=rows.filter(x=>!x.read_at).length,badge=$('#notificationBadge');
    if(badge){badge.textContent=unread>99?'99+':String(unread);badge.hidden=unread===0;}
    if(message)message.textContent=rows.length?`${unread} unread · ${rows.length} recent`:'You have no notifications yet.';
    if(!list)return;
    list.innerHTML=rows.length?rows.map(row=>`<article class="notification-row ${row.read_at?'is-read':'is-unread'}" data-notification-id="${escapeHtml(row.id)}"><div class="notification-icon">${row.notification_type==='elo_change'?'ELO':row.notification_type.startsWith('friend')?'♧':row.notification_type==='party_invite'?'♟':'✦'}</div><div class="notification-copy"><strong>${escapeHtml(row.title||'RE:STRIKE update')}</strong><p>${escapeHtml(notificationText(row))}</p><small>${new Date(row.created_at).toLocaleString()}</small></div><div class="notification-row-actions">${row.read_at?'':'<button class="btn btn-ghost social-small" data-notification-read>MARK READ</button>'}<button class="btn btn-ghost social-small" data-notification-delete aria-label="Delete notification">×</button></div></article>`).join(''):'<p class="dash-note">You have no notifications yet.</p>';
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
  $('#friendSearchForm')?.addEventListener('submit',async e=>{e.preventDefault();const out=$('#friendSearchResults');out.innerHTML='<p class="dash-note">Searching…</p>';try{const players=await searchProfiles($('#friendSearchInput').value);if(!players.length){out.innerHTML='<p class="dash-note">No players found.</p>';return;}const {data:existing,error}=await supabaseClient.from('user_friendships').select('user_low,user_high,status,requested_by').or(`user_low.eq.${currentUser.id},user_high.eq.${currentUser.id}`);if(error)throw error;out.innerHTML=players.map(p=>{const row=(existing||[]).find(r=>(r.user_low===p.id||r.user_high===p.id));const label=row?(row.status==='accepted'?'FRIENDS':row.requested_by===currentUser.id?'REQUEST SENT':'REQUEST RECEIVED'):'ADD FRIEND';return `<div class="social-row"><div class="social-avatar">${escapeHtml(playerLabel(p).slice(0,1).toUpperCase())}</div><div class="social-player"><strong>${escapeHtml(playerLabel(p))}</strong><small>${escapeHtml(p.rank||'UNRANKED')} · ${Number(p.elo||0)} ELO</small></div><button class="btn btn-primary social-small" data-add-friend="${p.id}" ${row?'disabled':''}>${label}</button></div>`;}).join('');}catch(err){out.innerHTML=`<p class="dash-note is-error">${escapeHtml(err.message)}</p>`;}});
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
  $('#leavePartyButton')?.addEventListener('click',async()=>{if(!currentParty)return;if(!confirm('Leave this party?'))return;try{const {error}=await supabaseClient.from('party_members').delete().eq('party_id',currentParty.id).eq('user_id',currentUser.id);if(error)throw error;if(currentParty.leader_id===currentUser.id){await supabaseClient.from('parties').update({status:'closed'}).eq('id',currentParty.id);}await loadParty();}catch(err){alert(err.message);}});
  $('#partyInviteForm')?.addEventListener('submit',async e=>{e.preventDefault();if(!currentParty){setSocialMessage('#partyMessage','Create or join a party first.',true);return;}if(currentParty.leader_id!==currentUser.id){setSocialMessage('#partyMessage','Only the party leader can send invites.',true);return;}if(currentParty.members.length>=5){setSocialMessage('#partyMessage','Your party is full.',true);return;}try{const players=await searchProfiles($('#partyInviteName').value);const target=players[0];if(!target)throw new Error('Player not found.');const {error}=await supabaseClient.from('party_invites').insert({party_id:currentParty.id,inviter_id:currentUser.id,invitee_id:target.id});if(error)throw error;setSocialMessage('#partyMessage',`Invitation sent to ${playerLabel(target)}.`);$('#partyInviteName').value='';}catch(err){setSocialMessage('#partyMessage',err.message,true);}});
  $('#partyInvitesList')?.addEventListener('click',async e=>{const yes=e.target.closest('[data-party-accept]'),no=e.target.closest('[data-party-decline]');if(!yes&&!no)return;try{const {error}=await supabaseClient.rpc('respond_to_party_invite',{p_invite_id:(yes||no).dataset.partyAccept||(yes||no).dataset.partyDecline,p_accept:Boolean(yes)});if(error)throw error;await loadParty();}catch(err){alert(err.message);}});
  $('#partyChatForm')?.addEventListener('submit',async e=>{e.preventDefault();if(!currentParty)return;const input=$('#partyChatInput'),body=input.value.trim();if(!body)return;try{const {error}=await supabaseClient.from('party_messages').insert({party_id:currentParty.id,sender_id:currentUser.id,body});if(error)throw error;input.value='';await loadPartyChat();}catch(err){alert(err.message);}});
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
      const {data:duplicate,error:checkError}=await supabaseClient.from('profiles').select('id').ilike('username',username).neq('id',currentUser.id).limit(1);
      if(checkError)throw checkError;
      if(duplicate?.length)throw new Error('That FACEIT name is already taken. Choose another one.');
      const {data:updated,error}=await supabaseClient.from('profiles').update({username,nickname:username,display_name:displayName,updated_at:new Date().toISOString()}).eq('id',currentUser.id).select('id,username,display_name').maybeSingle();
      if(error)throw error;
      if(!updated)throw new Error('Profile was not updated. Check the profiles table UPDATE policy for the signed-in user.');
      $('#profileNickname').textContent=updated.display_name||displayName;
      $('#dashNickname').textContent=(updated.display_name||displayName).toUpperCase();
      const partyOwner=$('#partyOwner'); if(partyOwner && (!currentParty || currentParty.leader_id===currentUser.id)) partyOwner.textContent=(updated.display_name||displayName)+' · Party leader';
      $('#faceitNameInput').value=updated.username;
      $('#displayNameInput').value=updated.display_name;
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
    dashSidebar?.classList.add('is-open');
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
  window.addEventListener('resize',()=>{if(window.innerWidth>760)closeDashMenu();});
  $$('.dash-nav').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.dashView==='lobby' && $('#matchLobbyNav')?.hidden)return;showView(b.dataset.dashView);closeDashMenu();if(b.dataset.dashView==='friends')loadFriends().catch(e=>console.error(e));if(b.dataset.dashView==='party')loadParty().catch(e=>console.error(e));if(b.dataset.dashView==='ranking')loadLeaderboard();if(b.dataset.dashView==='notifications')loadNotifications().catch(e=>console.error(e));}));
  $('#refreshLeaderboard')?.addEventListener('click',loadLeaderboard);
  $$('[data-go-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.goView)));
  $('#dashLogout')?.addEventListener('click',signOut);
  // Matchmaking: the server selects the first 10 queued players, then randomizes
  // their teams. ELO is deliberately not used for queue selection or team balance.
  let queuePollTimer=null, queueClockTimer=null, queueSearchStartedAt=null, activeQueueMatchId=null, queueBusy=false;
  let queueActive=false, queueRun=0, queueErrorUntil=0, matchResponseBusy=false;
  let respondedMatchId=null, promptedMatchId=null, revealedMatchId=null;
  const POLL_MS=2500, LIVE_POLL_MS=15000;
  const queueButton=$('#queueButton'), queueMessage=$('#queueMessage');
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
  const queueDefaultText=queueMessage?.textContent||'';
  let lastQueueStatus='';
  function queueStatus(text,isError=false){
    if(!queueMessage||lastQueueStatus===text)return;
    lastQueueStatus=text;queueErrorUntil=isError?Date.now()+5000:0;
    queueMessage.textContent=text;queueMessage.classList.toggle('is-error',isError);
  }
  function setQueueButton(text,disabled){
    if(!queueButton)return;
    queueButton.disabled=disabled;if(queueButton.textContent!==text)queueButton.textContent=text;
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
  // Back to "not queued": the player can press JOIN QUEUE again.
  function resetQueueUi(text){
    queueActive=false;stopQueuePolling();stopQueueClock();
    activeQueueMatchId=null;hideMatchActions();
    if(cancelQueueButton)cancelQueueButton.hidden=true;
    setQueueButton('JOIN QUEUE ↗',false);
    if(text)queueStatus(text);
  }
  // Full reset when the signed-in user changes, so nothing leaks to the next account.
  function resetQueueState(){
    respondedMatchId=promptedMatchId=revealedMatchId=null;
    resetQueueUi(queueDefaultText);
    const nav=$('#matchLobbyNav');if(nav){nav.hidden=true;delete nav.dataset.matchId;}
  }
  // After a page load, continue a search or match that is still open on the server.
  function recoverQueue(){queueActive=true;pollNow(true);}
  function queueElapsed(){
    const seconds=Math.max(0,Math.floor((Date.now()-(queueSearchStartedAt||Date.now()))/1000));
    const mm=String(Math.floor(seconds/60)).padStart(2,'0');
    const ss=String(seconds%60).padStart(2,'0');
    return `${mm}:${ss}`;
  }
  function showSearchingStatus(){
    if(Date.now()<queueErrorUntil)return;
    queueStatus(`SEARCHING FOR 10 PLAYERS • ${queueElapsed()}  |  The first 10 players are matched together; teams are randomized.`);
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
    // Bring the player to the ACCEPT button once per match, whichever page they are on.
    if(promptedMatchId!==matchId){promptedMatchId=matchId;showView('play');}
  }
  function revealLiveMatch(matchId){
    hideMatchActions();
    const nav=$('#matchLobbyNav');
    if(nav){nav.hidden=false;nav.dataset.matchId=matchId;}
    setQueueButton('MATCH LIVE',true);
    queueStatus('All 10 players accepted. Match lobby is ready.');
    // Open the lobby once; later polls must not pull the player back to it.
    if(revealedMatchId!==matchId){revealedMatchId=matchId;showView('lobby');}
  }
  async function pollMatchmaking(recovering=false){
    if(!currentUser||!supabaseClient||!queueActive)return;
    const run=queueRun;
    let delay=POLL_MS;
    try{
      const {data:entry,error}=await supabaseClient.from('queue_entries')
        .select('status,match_id,accepted,created_at').eq('user_id',currentUser.id)
        .order('created_at',{ascending:false}).limit(1).maybeSingle();
      if(run!==queueRun)return;
      if(error)throw error;
      if(!entry){resetQueueUi(recovering?'':'You are no longer in the queue. Press JOIN QUEUE to search again.');return;}
      if(entry.status==='searching'){
        activeQueueMatchId=null;hideMatchActions();
        setQueueButton('IN QUEUE',true);
        if(cancelQueueButton)cancelQueueButton.hidden=false;
        const joined=Date.parse(entry.created_at);
        startQueueClock(recovering&&joined?joined:Date.now());
        showSearchingStatus();
      }else if(entry.status==='cancelled'){
        resetQueueUi(recovering?'':'The match was cancelled or you left the queue. Press JOIN QUEUE to search again.');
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
        setQueueButton('MATCH FOUND',true);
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
    queueBusy=true;setQueueButton('JOINING…',true);
    try{
      // Ensure the authenticated Discord user has a matching public.profiles row
      // before the queue RPC inserts queue_entries.user_id (FK -> profiles.id).
      await syncAuthenticatedProfile(user);
      const {data:playerProfile,error:profileError}=await supabaseClient.from('profiles').select('id').eq('id',user.id).maybeSingle();
      if(profileError)throw profileError;
      if(!playerProfile)throw new Error('Player profile is missing in public.profiles. Sign out and sign in again; if it persists, check the profiles INSERT policy.');
      if(sessionUserId!==user.id)return;
      const {data,error}=await supabaseClient.rpc('join_matchmaking_queue');
      if(sessionUserId!==user.id)return;
      if(error)throw error;
      const result=Array.isArray(data)?data[0]:data;
      if(result?.error)throw new Error(result.error);
      respondedMatchId=null;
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
      const {error}=await supabaseClient.rpc('cancel_matchmaking_queue');
      if(sessionUserId!==userId)return;
      if(error)throw error;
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
      const {error}=await supabaseClient.rpc('respond_to_match',{
        p_match_id:matchId,p_accept:accept
      });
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
  $$('.map-choice').forEach(button=>button.addEventListener('click',()=>{
    $$('.map-choice').forEach(x=>x.classList.toggle('selected',x===button));
    const label=$('#mapVoteMessage'); if(label) label.textContent=`Preview selection: ${button.dataset.map}. Official votes are collected only inside an accepted live match.`;
  }));
  $('#scoreboardUpload')?.addEventListener('change',e=>{
    const files=[...(e.target.files||[])],box=$('#screenshotPreview'),status=$('#verificationStatus'); if(!box)return;
    box.innerHTML=''; files.forEach(file=>{const url=URL.createObjectURL(file),item=document.createElement('div');item.className='screenshot-thumb';const img=document.createElement('img');img.src=url;img.alt='Selected scoreboard screenshot';const name=document.createElement('small');name.textContent=file.name;item.append(img,name);box.append(item);});
    if(status)status.textContent=files.length?`${files.length} screenshot(s) selected locally. They have not been uploaded or verified.`:'No screenshots selected.';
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
      'Overview':'Обзор','Play 5v5':'Играть 5 на 5','Party / Lobby':'Группа / Лобби','Friends':'Друзья','Rankings':'Рейтинг','Match history':'История матчей','Profile':'Профиль','Tournaments':'Турниры','Achievements':'Достижения','Chat':'Чат','Settings':'Настройки','Admin Panel':'Панель администратора',
      'COMPETE':'СОРЕВНОВАНИЯ','YOUR PROGRESS':'ВАШ ПРОГРЕСС','COMMUNITY':'СООБЩЕСТВО',
      'PLAYER OVERVIEW':'ОБЗОР ИГРОКА','COMPETITIVE MATCHMAKING':'СОРЕВНОВАТЕЛЬНЫЙ ПОДБОР','MATCH LOBBY':'ЛОББИ МАТЧА','PARTY / LOBBY':'ГРУППА / ЛОББИ','PLAYER FRIENDS':'ДРУЗЬЯ ИГРОКА','GLOBAL RANKINGS':'ГЛОБАЛЬНЫЙ РЕЙТИНГ','MATCH HISTORY':'ИСТОРИЯ МАТЧЕЙ','PLAYER PROFILE':'ПРОФИЛЬ ИГРОКА','TOURNAMENTS':'ТУРНИРЫ','ACHIEVEMENTS':'ДОСТИЖЕНИЯ','COMMUNITY CHAT':'ЧАТ СООБЩЕСТВА','PLAYER SETTINGS':'НАСТРОЙКИ ИГРОКА','ADMIN PANEL':'ПАНЕЛЬ АДМИНИСТРАТОРА',
      'STAFF TOOLS':'ИНСТРУМЕНТЫ ПЕРСОНАЛА','ADMIN ':'АДМИН ',' PANEL':' ПАНЕЛЬ','Manage registered members and community roles.':'Управление зарегистрированными участниками и ролями сообщества.',
      'MEMBER LIST':'СПИСОК УЧАСТНИКОВ','— MEMBERS':'— УЧАСТНИКОВ','Search nickname or Player ID':'Поиск по нику или ID игрока','SEARCH':'ПОИСК','Loading members…':'Загрузка участников…','Role updated.':'Роль обновлена.','Showing ':'Показано ',' registered members.':' зарегистрированных участников.','Could not update role: ':'Не удалось обновить роль: ',
      'YOUR PARTY':'ВАША ГРУППА','INVITE A FRIEND':'ПРИГЛАСИТЬ ДРУГА','PARTY CHAT':'ЧАТ ГРУППЫ','CREATE PARTY':'СОЗДАТЬ ГРУППУ','SEND INVITE':'ОТПРАВИТЬ ПРИГЛАШЕНИЕ','No pending invitations':'Нет ожидающих приглашений','Join a party to use chat.':'Вступите в группу, чтобы пользоваться чатом.','Loading your party…':'Загрузка вашей группы…','SOLO':'ОДИН','PLAY TOGETHER':'ИГРАЙТЕ ВМЕСТЕ',
      'ACCOUNT':'АККАУНТ','LANGUAGE':'ЯЗЫК','ACCOUNT SECURITY':'БЕЗОПАСНОСТЬ АККАУНТА','English · Русский · Türkçe':'Английский · Русский · Турецкий','Discord authentication and Supabase account security.':'Авторизация через Discord и безопасность аккаунта Supabase.',
      'NO MATCHES YET':'ПОКА НЕТ МАТЧЕЙ','Your match history will appear here after your first recorded competitive game.':'История матчей появится здесь после первой зарегистрированной соревновательной игры.',
      'PLAYER IDENTITY':'ДАННЫЕ ИГРОКА','YOUR ':'ВАШ ','PROFILE':'ПРОФИЛЬ','Your RE:STRIKE account information.':'Информация вашего аккаунта RE:STRIKE.','ACCOUNT ACTIVE':'АККАУНТ АКТИВЕН','MEMBER':'УЧАСТНИК','SERVER LEADER':'РУКОВОДИТЕЛЬ СЕРВЕРА','MODERATOR':'МОДЕРАТОР','STAFF':'ПЕРСОНАЛ','SUPPORT':'ПОДДЕРЖКА',
      'COMPETE TOGETHER':'СОРЕВНУЙТЕСЬ ВМЕСТЕ','COMMUNITY TOURNAMENTS':'ТУРНИРЫ СООБЩЕСТВА','TOURNAMENTS COMING SOON':'ТУРНИРЫ СКОРО ПОЯВЯТСЯ','Upcoming brackets and registrations will appear here.':'Здесь появятся будущие сетки турниров и регистрация.',
      'YOUR MILESTONES':'ВАШИ ДОСТИЖЕНИЯ','ACHIEVEMENTS & ':'ДОСТИЖЕНИЯ И ','MEDALS':'МЕДАЛИ','NO MEDALS YET':'ПОКА НЕТ МЕДАЛЕЙ','Achievements unlock as verified matches are recorded.':'Награды открываются после подтверждения матчей.',
      'GLOBAL CHAT':'ОБЩИЙ ЧАТ','CHAT SERVICE NOT CONNECTED':'ЧАТ НЕ ПОДКЛЮЧЕН','Global, party and private match chat will be permission-protected.':'Общий чат, чат группы и приватный чат матча будут защищены правами доступа.',
      'YOUR COMPETITIVE RECORD':'ВАША ИГРОВАЯ СТАТИСТИКА','MATCH ':'МАТЧИ ','Review your previous games and performance.':'Просматривайте предыдущие игры и результаты.',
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
      'PLAYER IDENTITY':'OYUNCU KİMLİĞİ','YOUR ':'SENİN ','PROFILE':'PROFİL','Your RE:STRIKE account information.':'RE:STRIKE hesap bilgilerin.','ACCOUNT ACTIVE':'HESAP AKTİF','MEMBER':'ÜYE','SERVER LEADER':'SUNUCU LİDERİ','MODERATOR':'MODERATÖR','STAFF':'EKİP','SUPPORT':'DESTEK',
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
  ].forEach(([en,ru,tr])=>{languageDictionaries.ru[en]=ru;languageDictionaries.tr[en]=tr;});
  const originalTextNodes=new WeakMap();
  const originalAttributes=new WeakMap();
  // Text typed by players (names, chat, email) must never be "translated".
  const USER_TEXT='.chat-line,.social-player strong,.leaderboard-player strong,#dashNickname,#profileNickname,#dashEmail,#profileEmail';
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
