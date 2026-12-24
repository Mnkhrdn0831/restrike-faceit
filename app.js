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
    if(adminView){
      const canManage=['server_leader','staff','moderator','support'].includes(currentRole);
      adminView.dataset.access=canManage?'granted':'denied';
      if(canManage && currentUser) loadAdminMembers().catch(error=>showAdminMemberError(error));
    }
  }
  const roleOptions=['member','support','moderator','staff','server_leader'];
  let adminMembers=[];
  function showAdminMemberError(error){
    console.error('Admin member list:',error);
    const status=$('#adminMemberStatus'); if(status)status.textContent=`Could not load members: ${error?.message||'Unknown error'}. Check profiles and user_roles SELECT policies.`;
    const count=$('#adminMemberCount'); if(count)count.textContent='ERROR';
  }
  function renderAdminMembers(){
    const list=$('#adminMemberList'),search=$('#adminMemberSearch'); if(!list)return;
    const q=(search?.value||'').trim().toLowerCase();
    const rows=adminMembers.filter(row=>`${row.display_name||''} ${row.username||''} ${row.id||''}`.toLowerCase().includes(q));
    const count=$('#adminMemberCount'); if(count)count.textContent=`${adminMembers.length} MEMBERS`;
    if(!rows.length){list.innerHTML='<p class="dash-note">No matching members found.</p>';return;}
    list.innerHTML=rows.map(row=>{
      const role=row.role||'member',name=playerLabel(row),canEdit=currentRole==='server_leader';
      const selector=canEdit?`<select class="admin-role-select" data-role-user="${escapeHtml(row.id)}" aria-label="Role for ${escapeHtml(name)}">${roleOptions.map(option=>`<option value="${option}" ${option===role?'selected':''}>${option.replace('_',' ').toUpperCase()}</option>`).join('')}</select>`:`<span class="admin-role-readonly">${role.replace('_',' ').toUpperCase()}</span>`;
      return `<article class="admin-member-row"><div class="social-avatar">${escapeHtml(name.slice(0,1).toUpperCase())}</div><div class="social-player"><strong>${escapeHtml(name)}</strong><small>${escapeHtml(row.id)} · ${Number(row.elo||0)} ELO</small><div>${roleBadgeMarkup(role)}</div></div><div class="admin-role-control">${selector}</div></article>`;
    }).join('');
  }
  async function loadAdminMembers(){
    if(!supabaseClient||!currentUser)return;
    const status=$('#adminMemberStatus'); if(status)status.textContent='Loading registered members…';
    const {data:profiles,error:profileError}=await supabaseClient.from('profiles').select('id,username,display_name,avatar_url,elo,rank,country').limit(200);
    if(profileError)throw profileError;
    const {data:roles,error:roleError}=await supabaseClient.from('user_roles').select('user_id,role');
    if(roleError)throw roleError;
    const roleByUser=Object.fromEntries((roles||[]).map(item=>[item.user_id,item.role]));
    adminMembers=(profiles||[]).map(profile=>({...profile,role:roleByUser[profile.id]||'member'}));
    if(status)status.textContent='Registered player accounts. Role changes are available to the Server Leader only.';
    renderAdminMembers();
  }
  async function changeMemberRole(userId,role,select){
    if(currentRole!=='server_leader'){alert('Only the Server Leader can change roles.');return;}
    if(!roleOptions.includes(role)){alert('Invalid role.');return;}
    select.disabled=true;
    try{
      const {error}=await supabaseClient.from('user_roles').upsert({user_id:userId,role,updated_at:new Date().toISOString()},{onConflict:'user_id'});
      if(error)throw error;
      const row=adminMembers.find(item=>item.id===userId); if(row)row.role=role;
      renderAdminMembers();
      const status=$('#adminMemberStatus'); if(status)status.textContent=`Role updated to ${role.replace('_',' ').toUpperCase()}.`;
    }catch(error){
      alert(`Role update failed: ${error.message}. Supabase RLS must allow Server Leader role management.`);
      select.value=adminMembers.find(item=>item.id===userId)?.role||'member';
    }finally{select.disabled=false;}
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
      $('#profileRoleBadge').outerHTML=roleBadgeMarkup('member').replace('<span class="role-badge ', '<span id="profileRoleBadge" class="role-badge ');
      $('#dashEmail').textContent=user.email||'DISCORD ACCOUNT';
      $('#profileEmail').textContent=user.email||'Email not shared by Discord';
      const discordId=discordData.sub||discordData.id||discordIdentity?.id||meta.provider_id||'';
      const discordLabel=$('#discordIdentity'); if(discordLabel)discordLabel.textContent=discordIdentity?`DISCORD CONNECTED${discordId?' · ID '+discordId:''}`:'Signed-in account';
      const rankCard=$('.dash-rank-card strong'); if(rankCard) rankCard.textContent=meta.rank||'UNRANKED';
      const partyOwner=$('#partyOwner'); if(partyOwner) partyOwner.textContent=nick+' · Party leader';
      document.body.classList.add('is-authenticated');
      showView('overview');
      loadMyRole(user);
      loadSocialData().catch(err=>console.error('Social data load:',err));
    }else{
      currentRole='member';
      document.body.classList.remove('is-authenticated');
    }
    showAuthButtons(signed?{user}:null);
  }
  function showView(name){
    $$('.dash-view').forEach(v=>v.hidden=v.dataset.view!==name);
    $$('.dash-nav').forEach(b=>b.classList.toggle('active',b.dataset.dashView===name));
    const titles={overview:'PLAYER OVERVIEW',play:'COMPETITIVE MATCHMAKING',lobby:'MATCH LOBBY',party:'PARTY / LOBBY',friends:'PLAYER FRIENDS',ranking:'GLOBAL RANKINGS',matches:'MATCH HISTORY',profile:'PLAYER PROFILE',tournaments:'TOURNAMENTS',achievements:'ACHIEVEMENTS',chat:'COMMUNITY CHAT',settings:'PLAYER SETTINGS',admin:'ADMIN PANEL'};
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
    supabaseClient.auth.onAuthStateChange((_event,session)=>showDashboard(session?.user||null));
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
  const dashSidebar=$('#dashSidebar'),dashBackdrop=$('#dashSidebarBackdrop'),dashMenuToggle=$('#dashMenuToggle');
  const closeDashMenu=()=>{dashSidebar?.classList.remove('is-open');dashBackdrop?.classList.remove('is-open');dashMenuToggle?.setAttribute('aria-expanded','false');};
  dashMenuToggle?.addEventListener('click',()=>{const open=!dashSidebar?.classList.contains('is-open');dashSidebar?.classList.toggle('is-open',open);dashBackdrop?.classList.toggle('is-open',open);dashMenuToggle.setAttribute('aria-expanded',String(open));});
  dashBackdrop?.addEventListener('click',closeDashMenu);
  $$('.dash-nav').forEach(b=>b.addEventListener('click',()=>{if(b.dataset.dashView==='lobby' && $('#matchLobbyNav')?.hidden)return;showView(b.dataset.dashView);closeDashMenu();if(b.dataset.dashView==='friends')loadFriends().catch(e=>console.error(e));if(b.dataset.dashView==='party')loadParty().catch(e=>console.error(e));if(b.dataset.dashView==='ranking')loadLeaderboard();if(b.dataset.dashView==='admin'&&['server_leader','staff','moderator','support'].includes(currentRole))loadAdminMembers().catch(showAdminMemberError);}));
  $('#refreshLeaderboard')?.addEventListener('click',loadLeaderboard);
  $('#refreshAdminMembers')?.addEventListener('click',()=>loadAdminMembers().catch(showAdminMemberError));
  $('#adminMemberSearch')?.addEventListener('input',renderAdminMembers);
  $('#adminMemberList')?.addEventListener('change',event=>{
    const select=event.target.closest('[data-role-user]'); if(!select)return;
    changeMemberRole(select.dataset.roleUser,select.value,select);
  });
  $$('[data-go-view]').forEach(b=>b.addEventListener('click',()=>showView(b.dataset.goView)));
  $('#dashLogout')?.addEventListener('click',signOut);
  $('#queueButton')?.addEventListener('click',()=>{
    const m=$('#queueMessage');m.textContent='Queue service is not connected yet. Match Lobby will appear only after the server confirms all 10 players have accepted.';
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

  const languageSelect=$('#languageSelect');
  if(languageSelect){
    const savedLanguage=localStorage.getItem('rs-faceit-language')||'en';
    languageSelect.value=['en','ru','tr'].includes(savedLanguage)?savedLanguage:'en';
    languageSelect.addEventListener('change',()=>{
      localStorage.setItem('rs-faceit-language',languageSelect.value);
      document.documentElement.lang=languageSelect.value;
      const note=$('#formMessage');
      if(note) note.textContent='Language preference saved. Full interface translations are still being completed.';
    });
  }
  if(mobileMenu&&mainNav){mobileMenu.addEventListener('click',()=>{const open=mainNav.classList.toggle('open');mobileMenu.setAttribute('aria-expanded',String(open));});$$('a',mainNav).forEach(a=>a.addEventListener('click',()=>{mainNav.classList.remove('open');mobileMenu.setAttribute('aria-expanded','false');}));}
})();
