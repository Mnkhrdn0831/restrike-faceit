/* RS-FACEIT â€” Supabase Discord authentication + dashboard shell.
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
    list.innerHTML=members.length?members.map(m=>{const role=roleById[m.id]||'member';return `<div class="social-row member-row"><div class="social-avatar">${escapeHtml(playerLabel(m).slice(0,1).toUpperCase())}</div><div class="social-player"><strong>${escapeHtml(playerLabel(m))}</strong><small>${escapeHtml(m.id)} Â· ${Number(m.elo||0)} ELO</small>${roleBadgeMarkup(role)}</div><select class="member-role-select" data-member-role="${m.id}" aria-label="Change role for ${escapeHtml(playerLabel(m))}"><option value="member" ${role==='member'?'selected':''}>Member</option><option value="support" ${role==='support'?'selected':''}>Support</option><option value="moderator" ${role==='moderator'?'selected':''}>Moderator</option><option value="staff" ${role==='staff'?'selected':''}>Staff</option></select></div>`;}).join(''):'<p class="dash-note">No members found.</p>';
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
    $('#friendsList').innerHTML=accepted.length?accepted.map(r=>{const id=r.user_low===currentUser.id?r.user_high:r.user_low,p=byId[id];return `<div class="social-row"><div class="social-avatar">${p?.avatar_url?`<img src="${escapeHtml(p.avatar_url)}" alt="" referrerpolicy="no-referrer">`:escapeHtml(playerLabel(p).slice(0,1).toUpperCase())}</div><div class="social-player"><strong>${escapeHtml(playerLabel(p))}</strong><small>${escapeHtml(p?.rank||'UNRANKED')} Â· ${Number(p?.elo||0)} ELO</small></div><button class="btn btn-ghost social-small" data-remove-friend="${id}">REMOVE</button></div>`;}).join(''):'<p class="dash-note">No friends yet. Search for players above.</p>';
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
  $('#createPartyButton')?.addEventListener('click',async()=>{const b=$('#createPartyButton');b.disabled=true;try{const {data:party,error}=await supabaseClient.from('parties').insert({leader_id:currentUser.id,name:`${currentUser.user_metadata?.nickname||'Player'} Party`}).select().single();if(error)throw error;const {error:memberError}=await supabaseClient.from('party_members').insert({party_id:party.id,user_id:currentUser.id,member_role:'leader'});if(memberError){await supabaseClient.from('parties').delete().eq('id',party.id);throw memberError;}await loadParty();}catch(err){alert(err.message);}finally{b.disabled=false;}});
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
  function queueStatus(text,isError=false){
    if(queueMessage){queueMessage.textContent=text;queueMessage.classList.toggle('is-error',isError);}
  }
  function stopQueuePolling(){
    if(queuePollTimer){clearInterval(queuePollTimer);queuePollTimer=null;}
    if(queueClockTimer){clearInterval(queueClockTimer);queueClockTimer=null;}
  }
  function queueElapsed(){
    const seconds=Math.max(0,Math.floor((Date.now()-(queueSearchStartedAt||Date.now()))/1000));
    const mm=String(Math.floor(seconds/60)).padStart(2,'0');
    const ss=String(seconds%60).padStart(2,'0');
    return `${mm}:${ss}`;
  }
  function showSearchingStatus(){
    queueStatus(`SEARCHING FOR 10 PLAYERS â€¢ ${queueElapsed()}  |  The first 10 players are matched together; teams are randomized.`);
    if(cancelQueueButton)cancelQueueButton.hidden=false;
  }
  function startQueueClock(){
    queueSearchStartedAt=Date.now();
    if(queueClockTimer)clearInterval(queueClockTimer);
    showSearchingStatus();
    queueClockTimer=setInterval(()=>{if(queueSearchStartedAt)showSearchingStatus();},1000);
  }
  function showMatchResponse(matchId){
    activeQueueMatchId=matchId;
    let actions=$('#matchAcceptActions');
    if(!actions&&queueMessage){
      actions=document.createElement('div');
      actions.id='matchAcceptActions';
      actions.className='match-accept-actions';
      actions.innerHTML='<button type="button" class="btn btn-primary" data-match-response="accept">ACCEPT MATCH</button><button type="button" class="btn btn-ghost" data-match-response="decline">DECLINE</button>';
      queueMessage.insertAdjacentElement('afterend',actions);
    }
    if(actions)actions.hidden=false;
    if(cancelQueueButton)cancelQueueButton.hidden=true;
    stopQueuePolling();
    queueStatus('MATCH FOUND! Review and accept the match. The lobby opens only after all 10 players accept.');
  }
  async function revealLiveMatch(matchId){
    stopQueuePolling();
    if(cancelQueueButton)cancelQueueButton.hidden=true;
    activeQueueMatchId=matchId;
    const nav=$('#matchLobbyNav');
    if(nav){nav.hidden=false;nav.dataset.matchId=matchId;}
    queueStatus('All 10 players accepted. Match lobby is ready.');
    showView('lobby');
    if(nav)nav.hidden=false;
  }
  async function pollMatchmaking(){
    if(!currentUser||!supabaseClient)return;
    try{
      const {data:entry,error}=await supabaseClient.from('queue_entries')
        .select('status,match_id,accepted').eq('user_id',currentUser.id).maybeSingle();
      if(error)throw error;
      if(!entry){stopQueuePolling();return;}
      if(entry.status==='searching'){
        activeQueueMatchId=null;
        const actions=$('#matchAcceptActions');if(actions)actions.hidden=true;
        showSearchingStatus();
        return;
      }
      if(entry.status==='cancelled'){
        stopQueuePolling();
        const actions=$('#matchAcceptActions');if(actions)actions.hidden=true;
        if(cancelQueueButton)cancelQueueButton.hidden=true;
        activeQueueMatchId=null;
        queueStatus('The match was cancelled or you left the queue. Press JOIN QUEUE to search again.');
        if(queueButton){queueButton.disabled=false;queueButton.textContent='JOIN QUEUE â†—';}
        return;
      }
      if(entry.status==='matched'&&entry.match_id){
        activeQueueMatchId=entry.match_id;
        const {data:match,error:matchError}=await supabaseClient.from('matches')
          .select('id,status').eq('id',entry.match_id).maybeSingle();
        if(matchError)throw matchError;
        if(match?.status==='live'){
          await revealLiveMatch(entry.match_id);
          return;
        }
        if(match?.status==='cancelled'){
          queueStatus('This match was cancelled. You can join the queue again.');
          return;
        }
        if(entry.accepted){
          const actions=$('#matchAcceptActions');if(actions)actions.hidden=true;
          if(cancelQueueButton)cancelQueueButton.hidden=true;
          queueStatus('You accepted the match. Waiting for the other players to acceptâ€¦');
        }else{
          showMatchResponse(entry.match_id);
        }
      }
    }catch(error){
      console.error('Matchmaking poll failed:',error);
      queueStatus(`Matchmaking connection error: ${error.message||'Please try again.'}`,true);
    }
  }
  queueButton?.addEventListener('click',async()=>{
    if(!currentUser||!supabaseClient){queueStatus('Please log in before joining matchmaking.',true);return;}
    if(queueBusy)return;
    queueBusy=true;queueButton.disabled=true;queueButton.textContent='JOININGâ€¦';
    try{
      // Ensure the authenticated Discord user has a matching public.profiles row
      // before the queue RPC inserts queue_entries.user_id (FK -> profiles.id).
      await syncAuthenticatedProfile(currentUser);
      const {data:playerProfile,error:profileError}=await supabaseClient.from('profiles').select('id').eq('id',currentUser.id).maybeSingle();
      if(profileError)throw profileError;
      if(!playerProfile)throw new Error('Player profile is missing in public.profiles. Sign out and sign in again; if it persists, check the profiles INSERT policy.');
      const {data,error}=await supabaseClient.rpc('join_matchmaking_queue');
      if(error)throw error;
      const result=Array.isArray(data)?data[0]:data;
      if(result?.error)throw new Error(result.error);
      queueButton.textContent='IN QUEUE';
      startQueueClock();
      await pollMatchmaking();
      if(queuePollTimer)clearInterval(queuePollTimer);
      queuePollTimer=setInterval(pollMatchmaking,2500);
    }catch(error){
      console.error('Join queue failed:',error);
      queueStatus(`Could not join queue: ${error.message||'Please try again.'}`,true);
      queueButton.disabled=false;queueButton.textContent='JOIN QUEUE â†—';
    }finally{queueBusy=false;}
  });
  cancelQueueButton?.addEventListener('click',async()=>{
    if(!currentUser||!supabaseClient||queueBusy)return;
    queueBusy=true;
    cancelQueueButton.disabled=true;
    cancelQueueButton.textContent='CANCELLINGâ€¦';
    try{
      const {data,error}=await supabaseClient.rpc('cancel_matchmaking_queue');
      if(error)throw error;
      stopQueuePolling();
      queueSearchStartedAt=null;
      activeQueueMatchId=null;
      const actions=$('#matchAcceptActions');if(actions)actions.hidden=true;
      cancelQueueButton.hidden=true;
      queueStatus('Search cancelled. You can join the queue again whenever you are ready.');
      if(queueButton){queueButton.disabled=false;queueButton.textContent='JOIN QUEUE â†—';}
    }catch(error){
      console.error('Cancel queue failed:',error);
      queueStatus(`Could not cancel search: ${error.message||'Please try again.'}`,true);
    }finally{
      queueBusy=false;
      cancelQueueButton.disabled=false;
      cancelQueueButton.textContent='CANCEL SEARCH';
    }
  });
  document.addEventListener('click',async e=>{
    const response=e.target.closest('[data-match-response]');
    if(!response||!activeQueueMatchId||!currentUser)return;
    const accept=response.dataset.matchResponse==='accept';
    const actions=$('#matchAcceptActions');
    if(actions)$$('button',actions).forEach(button=>button.disabled=true);
    try{
      const {error}=await supabaseClient.rpc('respond_to_match',{
        p_match_id:activeQueueMatchId,p_accept:accept
      });
      if(error)throw error;
      if(actions)actions.hidden=true;
      queueStatus(accept?'You accepted the match. Waiting for all 10 playersâ€¦':'You declined the match. The other players can return to the queue.');
      if(!accept){
        stopQueuePolling();activeQueueMatchId=null;
        if(queueButton){queueButton.disabled=false;queueButton.textContent='JOIN QUEUE â†—';}
        return;
      }
      await pollMatchmaking();
    }catch(error){
      console.error('Match response failed:',error);
      queueStatus(`Could not submit your response: ${error.message||'Please try again.'}`,true);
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
      'HOME':'Ð“Ð›ÐÐ’ÐÐÐ¯','LEADERBOARD':'Ð¢ÐÐ‘Ð›Ð˜Ð¦Ð Ð›Ð˜Ð”Ð•Ð ÐžÐ’','HOW TO PLAY':'ÐšÐÐš Ð˜Ð“Ð ÐÐ¢Ð¬','LANG':'Ð¯Ð—Ð«Ðš',
      'Overview':'ÐžÐ±Ð·Ð¾Ñ€','Play 5v5':'Ð˜Ð³Ñ€Ð°Ñ‚ÑŒ 5 Ð½Ð° 5','Party / Lobby':'Ð“Ñ€ÑƒÐ¿Ð¿Ð° / Ð›Ð¾Ð±Ð±Ð¸','Friends':'Ð”Ñ€ÑƒÐ·ÑŒÑ','Rankings':'Ð ÐµÐ¹Ñ‚Ð¸Ð½Ð³','Match history':'Ð˜ÑÑ‚Ð¾Ñ€Ð¸Ñ Ð¼Ð°Ñ‚Ñ‡ÐµÐ¹','Profile':'ÐŸÑ€Ð¾Ñ„Ð¸Ð»ÑŒ','Tournaments':'Ð¢ÑƒÑ€Ð½Ð¸Ñ€Ñ‹','Achievements':'Ð”Ð¾ÑÑ‚Ð¸Ð¶ÐµÐ½Ð¸Ñ','Chat':'Ð§Ð°Ñ‚','Settings':'ÐÐ°ÑÑ‚Ñ€Ð¾Ð¹ÐºÐ¸','Admin Panel':'ÐŸÐ°Ð½ÐµÐ»ÑŒ Ð°Ð´Ð¼Ð¸Ð½Ð¸ÑÑ‚Ñ€Ð°Ñ‚Ð¾Ñ€Ð°',
      'COMPETE':'Ð¡ÐžÐ Ð•Ð’ÐÐžÐ’ÐÐÐ˜Ð¯','YOUR PROGRESS':'Ð’ÐÐ¨ ÐŸÐ ÐžÐ“Ð Ð•Ð¡Ð¡','COMMUNITY':'Ð¡ÐžÐžÐ‘Ð©Ð•Ð¡Ð¢Ð’Ðž',
      'PLAYER OVERVIEW':'ÐžÐ‘Ð—ÐžÐ  Ð˜Ð“Ð ÐžÐšÐ','COMPETITIVE MATCHMAKING':'Ð¡ÐžÐ Ð•Ð’ÐÐžÐ’ÐÐ¢Ð•Ð›Ð¬ÐÐ«Ð™ ÐŸÐžÐ”Ð‘ÐžÐ ','MATCH LOBBY':'Ð›ÐžÐ‘Ð‘Ð˜ ÐœÐÐ¢Ð§Ð','PARTY / LOBBY':'Ð“Ð Ð£ÐŸÐŸÐ / Ð›ÐžÐ‘Ð‘Ð˜','PLAYER FRIENDS':'Ð”Ð Ð£Ð—Ð¬Ð¯ Ð˜Ð“Ð ÐžÐšÐ','GLOBAL RANKINGS':'Ð“Ð›ÐžÐ‘ÐÐ›Ð¬ÐÐ«Ð™ Ð Ð•Ð™Ð¢Ð˜ÐÐ“','MATCH HISTORY':'Ð˜Ð¡Ð¢ÐžÐ Ð˜Ð¯ ÐœÐÐ¢Ð§Ð•Ð™','PLAYER PROFILE':'ÐŸÐ ÐžÐ¤Ð˜Ð›Ð¬ Ð˜Ð“Ð ÐžÐšÐ','TOURNAMENTS':'Ð¢Ð£Ð ÐÐ˜Ð Ð«','ACHIEVEMENTS':'Ð”ÐžÐ¡Ð¢Ð˜Ð–Ð•ÐÐ˜Ð¯','COMMUNITY CHAT':'Ð§ÐÐ¢ Ð¡ÐžÐžÐ‘Ð©Ð•Ð¡Ð¢Ð’Ð','PLAYER SETTINGS':'ÐÐÐ¡Ð¢Ð ÐžÐ™ÐšÐ˜ Ð˜Ð“Ð ÐžÐšÐ','ADMIN PANEL':'ÐŸÐÐÐ•Ð›Ð¬ ÐÐ”ÐœÐ˜ÐÐ˜Ð¡Ð¢Ð ÐÐ¢ÐžÐ Ð',
      'STAFF TOOLS':'Ð˜ÐÐ¡Ð¢Ð Ð£ÐœÐ•ÐÐ¢Ð« ÐŸÐ•Ð Ð¡ÐžÐÐÐ›Ð','ADMIN ':'ÐÐ”ÐœÐ˜Ð ',' PANEL':' ÐŸÐÐÐ•Ð›Ð¬','Manage registered members and community roles.':'Ð£Ð¿Ñ€Ð°Ð²Ð»ÐµÐ½Ð¸Ðµ Ð·Ð°Ñ€ÐµÐ³Ð¸ÑÑ‚Ñ€Ð¸Ñ€Ð¾Ð²Ð°Ð½Ð½Ñ‹Ð¼Ð¸ ÑƒÑ‡Ð°ÑÑ‚Ð½Ð¸ÐºÐ°Ð¼Ð¸ Ð¸ Ñ€Ð¾Ð»ÑÐ¼Ð¸ ÑÐ¾Ð¾Ð±Ñ‰ÐµÑÑ‚Ð²Ð°.',
      'MEMBER LIST':'Ð¡ÐŸÐ˜Ð¡ÐžÐš Ð£Ð§ÐÐ¡Ð¢ÐÐ˜ÐšÐžÐ’','â€” MEMBERS':'â€” Ð£Ð§ÐÐ¡Ð¢ÐÐ˜ÐšÐžÐ’','Search nickname or Player ID':'ÐŸÐ¾Ð¸ÑÐº Ð¿Ð¾ Ð½Ð¸ÐºÑƒ Ð¸Ð»Ð¸ ID Ð¸Ð³Ñ€Ð¾ÐºÐ°','SEARCH':'ÐŸÐžÐ˜Ð¡Ðš','Loading membersâ€¦':'Ð—Ð°Ð³Ñ€ÑƒÐ·ÐºÐ° ÑƒÑ‡Ð°ÑÑ‚Ð½Ð¸ÐºÐ¾Ð²â€¦','Role updated.':'Ð Ð¾Ð»ÑŒ Ð¾Ð±Ð½Ð¾Ð²Ð»ÐµÐ½Ð°.','Showing ':'ÐŸÐ¾ÐºÐ°Ð·Ð°Ð½Ð¾ ',' registered members.':' Ð·Ð°Ñ€ÐµÐ³Ð¸ÑÑ‚Ñ€Ð¸Ñ€Ð¾Ð²Ð°Ð½Ð½Ñ‹Ñ… ÑƒÑ‡Ð°ÑÑ‚Ð½Ð¸ÐºÐ¾Ð².','Could not update role: ':'ÐÐµ ÑƒÐ´Ð°Ð»Ð¾ÑÑŒ Ð¾Ð±Ð½Ð¾Ð²Ð¸Ñ‚ÑŒ Ñ€Ð¾Ð»ÑŒ: ',
      'YOUR PARTY':'Ð’ÐÐ¨Ð Ð“Ð Ð£ÐŸÐŸÐ','INVITE A FRIEND':'ÐŸÐ Ð˜Ð“Ð›ÐÐ¡Ð˜Ð¢Ð¬ Ð”Ð Ð£Ð“Ð','PARTY CHAT':'Ð§ÐÐ¢ Ð“Ð Ð£ÐŸÐŸÐ«','CREATE PARTY':'Ð¡ÐžÐ—Ð”ÐÐ¢Ð¬ Ð“Ð Ð£ÐŸÐŸÐ£','SEND INVITE':'ÐžÐ¢ÐŸÐ ÐÐ’Ð˜Ð¢Ð¬ ÐŸÐ Ð˜Ð“Ð›ÐÐ¨Ð•ÐÐ˜Ð•','No pending invitations':'ÐÐµÑ‚ Ð¾Ð¶Ð¸Ð´Ð°ÑŽÑ‰Ð¸Ñ… Ð¿Ñ€Ð¸Ð³Ð»Ð°ÑˆÐµÐ½Ð¸Ð¹','Join a party to use chat.':'Ð’ÑÑ‚ÑƒÐ¿Ð¸Ñ‚Ðµ Ð² Ð³Ñ€ÑƒÐ¿Ð¿Ñƒ, Ñ‡Ñ‚Ð¾Ð±Ñ‹ Ð¿Ð¾Ð»ÑŒÐ·Ð¾Ð²Ð°Ñ‚ÑŒÑÑ Ñ‡Ð°Ñ‚Ð¾Ð¼.','Loading your partyâ€¦':'Ð—Ð°Ð³Ñ€ÑƒÐ·ÐºÐ° Ð²Ð°ÑˆÐµÐ¹ Ð³Ñ€ÑƒÐ¿Ð¿Ñ‹â€¦','SOLO':'ÐžÐ”Ð˜Ð','PLAY TOGETHER':'Ð˜Ð“Ð ÐÐ™Ð¢Ð• Ð’ÐœÐ•Ð¡Ð¢Ð•',
      'ACCOUNT':'ÐÐšÐšÐÐ£ÐÐ¢','LANGUAGE':'Ð¯Ð—Ð«Ðš','ACCOUNT SECURITY':'Ð‘Ð•Ð—ÐžÐŸÐÐ¡ÐÐžÐ¡Ð¢Ð¬ ÐÐšÐšÐÐ£ÐÐ¢Ð','English Â· Ð ÑƒÑÑÐºÐ¸Ð¹ Â· TÃ¼rkÃ§e':'ÐÐ½Ð³Ð»Ð¸Ð¹ÑÐºÐ¸Ð¹ Â· Ð ÑƒÑÑÐºÐ¸Ð¹ Â· Ð¢ÑƒÑ€ÐµÑ†ÐºÐ¸Ð¹','Discord authentication and Supabase account security.':'ÐÐ²Ñ‚Ð¾Ñ€Ð¸Ð·Ð°Ñ†Ð¸Ñ Ñ‡ÐµÑ€ÐµÐ· Discord Ð¸ Ð±ÐµÐ·Ð¾Ð¿Ð°ÑÐ½Ð¾ÑÑ‚ÑŒ Ð°ÐºÐºÐ°ÑƒÐ½Ñ‚Ð° Supabase.',
      'NO MATCHES YET':'ÐŸÐžÐšÐ ÐÐ•Ð¢ ÐœÐÐ¢Ð§Ð•Ð™','Your match history will appear here after your first recorded competitive game.':'Ð˜ÑÑ‚Ð¾Ñ€Ð¸Ñ Ð¼Ð°Ñ‚Ñ‡ÐµÐ¹ Ð¿Ð¾ÑÐ²Ð¸Ñ‚ÑÑ Ð·Ð´ÐµÑÑŒ Ð¿Ð¾ÑÐ»Ðµ Ð¿ÐµÑ€Ð²Ð¾Ð¹ Ð·Ð°Ñ€ÐµÐ³Ð¸ÑÑ‚Ñ€Ð¸Ñ€Ð¾Ð²Ð°Ð½Ð½Ð¾Ð¹ ÑÐ¾Ñ€ÐµÐ²Ð½Ð¾Ð²Ð°Ñ‚ÐµÐ»ÑŒÐ½Ð¾Ð¹ Ð¸Ð³Ñ€Ñ‹.',
      'PLAYER IDENTITY':'Ð”ÐÐÐÐ«Ð• Ð˜Ð“Ð ÐžÐšÐ','YOUR ':'Ð’ÐÐ¨ ','PROFILE':'ÐŸÐ ÐžÐ¤Ð˜Ð›Ð¬','Your RE:STRIKE account information.':'Ð˜Ð½Ñ„Ð¾Ñ€Ð¼Ð°Ñ†Ð¸Ñ Ð²Ð°ÑˆÐµÐ³Ð¾ Ð°ÐºÐºÐ°ÑƒÐ½Ñ‚Ð° RE:STRIKE.','ACCOUNT ACTIVE':'ÐÐšÐšÐÐ£ÐÐ¢ ÐÐšÐ¢Ð˜Ð’Ð•Ð','MEMBER':'Ð£Ð§ÐÐ¡Ð¢ÐÐ˜Ðš','SERVER LEADER':'Ð Ð£ÐšÐžÐ’ÐžÐ”Ð˜Ð¢Ð•Ð›Ð¬ Ð¡Ð•Ð Ð’Ð•Ð Ð','MODERATOR':'ÐœÐžÐ”Ð•Ð ÐÐ¢ÐžÐ ','STAFF':'ÐŸÐ•Ð Ð¡ÐžÐÐÐ›','SUPPORT':'ÐŸÐžÐ”Ð”Ð•Ð Ð–ÐšÐ',
      'COMPETE TOGETHER':'Ð¡ÐžÐ Ð•Ð’ÐÐ£Ð™Ð¢Ð•Ð¡Ð¬ Ð’ÐœÐ•Ð¡Ð¢Ð•','COMMUNITY TOURNAMENTS':'Ð¢Ð£Ð ÐÐ˜Ð Ð« Ð¡ÐžÐžÐ‘Ð©Ð•Ð¡Ð¢Ð’Ð','TOURNAMENTS COMING SOON':'Ð¢Ð£Ð ÐÐ˜Ð Ð« Ð¡ÐšÐžÐ Ðž ÐŸÐžÐ¯Ð’Ð¯Ð¢Ð¡Ð¯','Upcoming brackets and registrations will appear here.':'Ð—Ð´ÐµÑÑŒ Ð¿Ð¾ÑÐ²ÑÑ‚ÑÑ Ð±ÑƒÐ´ÑƒÑ‰Ð¸Ðµ ÑÐµÑ‚ÐºÐ¸ Ñ‚ÑƒÑ€Ð½Ð¸Ñ€Ð¾Ð² Ð¸ Ñ€ÐµÐ³Ð¸ÑÑ‚Ñ€Ð°Ñ†Ð¸Ñ.',
      'YOUR MILESTONES':'Ð’ÐÐ¨Ð˜ Ð”ÐžÐ¡Ð¢Ð˜Ð–Ð•ÐÐ˜Ð¯','ACHIEVEMENTS & ':'Ð”ÐžÐ¡Ð¢Ð˜Ð–Ð•ÐÐ˜Ð¯ Ð˜ ','MEDALS':'ÐœÐ•Ð”ÐÐ›Ð˜','NO MEDALS YET':'ÐŸÐžÐšÐ ÐÐ•Ð¢ ÐœÐ•Ð”ÐÐ›Ð•Ð™','Achievements unlock as verified matches are recorded.':'ÐÐ°Ð³Ñ€Ð°Ð´Ñ‹ Ð¾Ñ‚ÐºÑ€Ñ‹Ð²Ð°ÑŽÑ‚ÑÑ Ð¿Ð¾ÑÐ»Ðµ Ð¿Ð¾Ð´Ñ‚Ð²ÐµÑ€Ð¶Ð´ÐµÐ½Ð¸Ñ Ð¼Ð°Ñ‚Ñ‡ÐµÐ¹.',
      'GLOBAL CHAT':'ÐžÐ‘Ð©Ð˜Ð™ Ð§ÐÐ¢','CHAT SERVICE NOT CONNECTED':'Ð§ÐÐ¢ ÐÐ• ÐŸÐžÐ”ÐšÐ›Ð®Ð§Ð•Ð','Global, party and private match chat will be permission-protected.':'ÐžÐ±Ñ‰Ð¸Ð¹ Ñ‡Ð°Ñ‚, Ñ‡Ð°Ñ‚ Ð³Ñ€ÑƒÐ¿Ð¿Ñ‹ Ð¸ Ð¿Ñ€Ð¸Ð²Ð°Ñ‚Ð½Ñ‹Ð¹ Ñ‡Ð°Ñ‚ Ð¼Ð°Ñ‚Ñ‡Ð° Ð±ÑƒÐ´ÑƒÑ‚ Ð·Ð°Ñ‰Ð¸Ñ‰ÐµÐ½Ñ‹ Ð¿Ñ€Ð°Ð²Ð°Ð¼Ð¸ Ð´Ð¾ÑÑ‚ÑƒÐ¿Ð°.',
      'YOUR COMPETITIVE RECORD':'Ð’ÐÐ¨Ð Ð˜Ð“Ð ÐžÐ’ÐÐ¯ Ð¡Ð¢ÐÐ¢Ð˜Ð¡Ð¢Ð˜ÐšÐ','MATCH ':'ÐœÐÐ¢Ð§Ð˜ ','Review your previous games and performance.':'ÐŸÑ€Ð¾ÑÐ¼Ð°Ñ‚Ñ€Ð¸Ð²Ð°Ð¹Ñ‚Ðµ Ð¿Ñ€ÐµÐ´Ñ‹Ð´ÑƒÑ‰Ð¸Ðµ Ð¸Ð³Ñ€Ñ‹ Ð¸ Ñ€ÐµÐ·ÑƒÐ»ÑŒÑ‚Ð°Ñ‚Ñ‹.',
      'TEAM LINEUP':'Ð¡ÐžÐ¡Ð¢ÐÐ’ ÐšÐžÐœÐÐÐ”','COUNTER-TERRORISTS':'ÐšÐžÐÐ¢Ð Ð¢Ð•Ð Ð ÐžÐ Ð˜Ð¡Ð¢Ð«','TERRORISTS':'Ð¢Ð•Ð Ð ÐžÐ Ð˜Ð¡Ð¢Ð«','5 players Â· CT side':'5 Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð² Â· ÑÑ‚Ð¾Ñ€Ð¾Ð½Ð° ÐšÐ¢','5 players Â· T side':'5 Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð² Â· ÑÑ‚Ð¾Ñ€Ð¾Ð½Ð° Ð¢','READY':'Ð“ÐžÐ¢ÐžÐ’',
      'SCREENSHOT SUBMISSION':'ÐžÐ¢ÐŸÐ ÐÐ’ÐšÐ Ð¡ÐšÐ Ð˜ÐÐ¨ÐžÐ¢Ð','POST-MATCH':'ÐŸÐžÐ¡Ð›Ð• ÐœÐÐ¢Ð§Ð','RESULT & ELO':'Ð Ð•Ð—Ð£Ð›Ð¬Ð¢ÐÐ¢ Ð˜ ELO','ï¼‹ UPLOAD SCOREBOARD SCREENSHOT':'ï¼‹ Ð—ÐÐ“Ð Ð£Ð—Ð˜Ð¢Ð¬ Ð¡ÐšÐ Ð˜ÐÐ¨ÐžÐ¢ Ð¢ÐÐ‘Ð›Ð˜Ð¦Ð«','No screenshots submitted. Automated verification service is not connected yet.':'Ð¡ÐºÑ€Ð¸Ð½ÑˆÐ¾Ñ‚Ñ‹ Ð½Ðµ Ð¾Ñ‚Ð¿Ñ€Ð°Ð²Ð»ÐµÐ½Ñ‹. ÐÐ²Ñ‚Ð¾Ð¼Ð°Ñ‚Ð¸Ñ‡ÐµÑÐºÐ°Ñ Ð¿Ñ€Ð¾Ð²ÐµÑ€ÐºÐ° Ð¿Ð¾ÐºÐ° Ð½Ðµ Ð¿Ð¾Ð´ÐºÐ»ÑŽÑ‡ÐµÐ½Ð°.'
,

      'PROVE YOUR SKILL.':'Ð”ÐžÐšÐÐ–Ð˜ Ð¡Ð’ÐžÐ ÐœÐÐ¡Ð¢Ð•Ð Ð¡Ð¢Ð’Ðž.','Queue up. Face the best. Climb the ranks. Every match is a chance to make your mark.':'Ð’ÑÑ‚Ð°Ð²Ð°Ð¹ Ð² Ð¾Ñ‡ÐµÑ€ÐµÐ´ÑŒ, ÑÑ€Ð°Ð¶Ð°Ð¹ÑÑ Ñ Ð»ÑƒÑ‡ÑˆÐ¸Ð¼Ð¸ Ð¸ Ð¿Ð¾Ð´Ð½Ð¸Ð¼Ð°Ð¹ÑÑ Ð² Ñ€ÐµÐ¹Ñ‚Ð¸Ð½Ð³Ðµ. ÐšÐ°Ð¶Ð´Ñ‹Ð¹ Ð¼Ð°Ñ‚Ñ‡ â€” Ñ‚Ð²Ð¾Ð¹ ÑˆÐ°Ð½Ñ Ð·Ð°ÑÐ²Ð¸Ñ‚ÑŒ Ð¾ ÑÐµÐ±Ðµ.','START PLAYING â†—':'ÐÐÐ§ÐÐ¢Ð¬ Ð˜Ð“Ð ÐÐ¢Ð¬ â†—','VIEW RANKINGS â†’':'ÐŸÐžÐ¡ÐœÐžÐ¢Ð Ð•Ð¢Ð¬ Ð Ð•Ð™Ð¢Ð˜ÐÐ“ â†’','COMPETITIVE':'Ð¡ÐžÐ Ð•Ð’ÐÐžÐ’ÐÐ¢Ð•Ð›Ð¬ÐÐ«Ð™ Ð Ð•Ð–Ð˜Ðœ','QUEUE ACCESS':'Ð”ÐžÐ¡Ð¢Ð£ÐŸ Ðš ÐžÐ§Ð•Ð Ð•Ð”Ð˜','RANKED SYSTEM':'Ð Ð•Ð™Ð¢Ð˜ÐÐ“ÐžÐ’ÐÐ¯ Ð¡Ð˜Ð¡Ð¢Ð•ÐœÐ','TOP PLAYERS':'Ð›Ð£Ð§Ð¨Ð˜Ð• Ð˜Ð“Ð ÐžÐšÐ˜','FULL LEADERBOARD â†—':'ÐŸÐžÐ›ÐÐ«Ð™ Ð Ð•Ð™Ð¢Ð˜ÐÐ“ â†—','RANK':'Ð ÐÐÐ“','PLAYER':'Ð˜Ð“Ð ÐžÐš','WINS':'ÐŸÐžÐ‘Ð•Ð”Ð«','WIN RATE':'Ð’Ð˜ÐÐ Ð•Ð™Ð¢','DEMO DATA â€” live player rankings will appear when real match data is available.':'Ð”Ð•ÐœÐž-Ð”ÐÐÐÐ«Ð• â€” Ñ€ÐµÐ¹Ñ‚Ð¸Ð½Ð³ Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð² Ð¿Ð¾ÑÐ²Ð¸Ñ‚ÑÑ Ð¿Ð¾ÑÐ»Ðµ Ð¿Ð¾Ð´ÐºÐ»ÑŽÑ‡ÐµÐ½Ð¸Ñ Ñ€ÐµÐ°Ð»ÑŒÐ½Ñ‹Ñ… Ð´Ð°Ð½Ð½Ñ‹Ñ… Ð¼Ð°Ñ‚Ñ‡ÐµÐ¹.','THREE STEPS. ONE GOAL.':'Ð¢Ð Ð˜ Ð¨ÐÐ“Ð. ÐžÐ”ÐÐ Ð¦Ð•Ð›Ð¬.','CREATE ACCOUNT':'Ð¡ÐžÐ—Ð”ÐÐ¢Ð¬ ÐÐšÐšÐÐ£ÐÐ¢','Set up your player identity and get ready to compete.':'Ð¡Ð¾Ð·Ð´Ð°Ð¹ Ð¿Ñ€Ð¾Ñ„Ð¸Ð»ÑŒ Ð¸Ð³Ñ€Ð¾ÐºÐ° Ð¸ Ð¿Ñ€Ð¸Ð³Ð¾Ñ‚Ð¾Ð²ÑŒÑÑ Ðº ÑÐ¾Ñ€ÐµÐ²Ð½Ð¾Ð²Ð°Ð½Ð¸ÑÐ¼.','FIND YOUR MATCH':'ÐÐÐ™Ð¢Ð˜ ÐœÐÐ¢Ð§','Join the queue and get matched with players at your level.':'Ð’ÑÑ‚Ð°Ð½ÑŒ Ð² Ð¾Ñ‡ÐµÑ€ÐµÐ´ÑŒ Ð¸ Ð¸Ð³Ñ€Ð°Ð¹ Ñ ÑÐ¾Ð¿ÐµÑ€Ð½Ð¸ÐºÐ°Ð¼Ð¸ ÑÐ²Ð¾ÐµÐ³Ð¾ ÑƒÑ€Ð¾Ð²Ð½Ñ.','CLIMB THE RANKS':'ÐŸÐžÐ”ÐÐ˜ÐœÐÐ™Ð¡Ð¯ Ð’ Ð Ð•Ð™Ð¢Ð˜ÐÐ“Ð•','Win matches, earn ELO and make your name known.':'ÐŸÐ¾Ð±ÐµÐ¶Ð´Ð°Ð¹, Ð·Ð°Ñ€Ð°Ð±Ð°Ñ‚Ñ‹Ð²Ð°Ð¹ ELO Ð¸ Ð·Ð°ÑÐ²Ð»ÑÐ¹ Ð¾ ÑÐµÐ±Ðµ.','PLAYER OVERVIEW':'ÐžÐ‘Ð—ÐžÐ  Ð˜Ð“Ð ÐžÐšÐ','SIGNED IN':'Ð’Ð« Ð’ÐžÐ¨Ð›Ð˜','WELCOME TO THE ARENA':'Ð”ÐžÐ‘Ð Ðž ÐŸÐžÐ–ÐÐ›ÐžÐ’ÐÐ¢Ð¬ ÐÐ ÐÐ Ð•ÐÐ£','READY TO COMPETE?':'Ð“ÐžÐ¢ÐžÐ’ Ðš Ð¡ÐžÐ Ð•Ð’ÐÐžÐ’ÐÐÐ˜Ð®?','Your next match starts with one click. Build your team, enter the queue and climb the ladder.':'Ð¢Ð²Ð¾Ð¹ ÑÐ»ÐµÐ´ÑƒÑŽÑ‰Ð¸Ð¹ Ð¼Ð°Ñ‚Ñ‡ Ð½Ð°Ñ‡Ð¸Ð½Ð°ÐµÑ‚ÑÑ Ð¾Ð´Ð½Ð¸Ð¼ Ð½Ð°Ð¶Ð°Ñ‚Ð¸ÐµÐ¼. Ð¡Ð¾Ð±ÐµÑ€Ð¸ ÐºÐ¾Ð¼Ð°Ð½Ð´Ñƒ, Ð²ÑÑ‚Ð°Ð½ÑŒ Ð² Ð¾Ñ‡ÐµÑ€ÐµÐ´ÑŒ Ð¸ Ð¿Ð¾Ð´Ð½Ð¸Ð¼Ð°Ð¹ÑÑ Ð² Ñ€ÐµÐ¹Ñ‚Ð¸Ð½Ð³Ðµ.','FIND A MATCH â†—':'ÐÐÐ™Ð¢Ð˜ ÐœÐÐ¢Ð§ â†—','YOUR CURRENT RANK':'Ð¢Ð’ÐžÐ™ Ð¢Ð•ÐšÐ£Ð©Ð˜Ð™ Ð ÐÐÐ“','UNRANKED':'Ð‘Ð•Ð— Ð ÐÐÐ“Ð','Play placement matches to earn your first ELO.':'Ð¡Ñ‹Ð³Ñ€Ð°Ð¹ ÐºÐ²Ð°Ð»Ð¸Ñ„Ð¸ÐºÐ°Ñ†Ð¸Ð¾Ð½Ð½Ñ‹Ðµ Ð¼Ð°Ñ‚Ñ‡Ð¸, Ñ‡Ñ‚Ð¾Ð±Ñ‹ Ð¿Ð¾Ð»ÑƒÑ‡Ð¸Ñ‚ÑŒ Ð¿ÐµÑ€Ð²Ñ‹Ðµ Ð¾Ñ‡ÐºÐ¸ ELO.','0 / 10 placement matches':'0 / 10 ÐºÐ²Ð°Ð»Ð¸Ñ„Ð¸ÐºÐ°Ñ†Ð¸Ð¾Ð½Ð½Ñ‹Ñ… Ð¼Ð°Ñ‚Ñ‡ÐµÐ¹','RATING':'Ð Ð•Ð™Ð¢Ð˜ÐÐ“','ELO points':'ÐžÑ‡ÐºÐ¸ ELO','After first match':'ÐŸÐ¾ÑÐ»Ðµ Ð¿ÐµÑ€Ð²Ð¾Ð³Ð¾ Ð¼Ð°Ñ‚Ñ‡Ð°','MATCHES':'ÐœÐÐ¢Ð§Ð˜','Played':'Ð¡Ð«Ð“Ð ÐÐÐž','W / L':'ÐŸÐžÐ‘Ð•Ð”Ð« / ÐŸÐžÐ ÐÐ–Ð•ÐÐ˜Ð¯','Win / Loss':'ÐŸÐ¾Ð±ÐµÐ´Ñ‹ / Ð¿Ð¾Ñ€Ð°Ð¶ÐµÐ½Ð¸Ñ','QUICK PLAY':'Ð‘Ð«Ð¡Ð¢Ð ÐÐ¯ Ð˜Ð“Ð Ð','Join the competitive queue and get matched with players.':'Ð’ÑÑ‚Ð°Ð½ÑŒ Ð² ÑÐ¾Ñ€ÐµÐ²Ð½Ð¾Ð²Ð°Ñ‚ÐµÐ»ÑŒÐ½ÑƒÑŽ Ð¾Ñ‡ÐµÑ€ÐµÐ´ÑŒ Ð¸ Ð½Ð°Ð¹Ð´Ð¸ ÑÐ¾Ð¿ÐµÑ€Ð½Ð¸ÐºÐ¾Ð².','OPEN MATCHMAKING â†—':'ÐžÐ¢ÐšÐ Ð«Ð¢Ð¬ ÐŸÐžÐ”Ð‘ÐžÐ  â†—','YOUR PARTY':'Ð¢Ð’ÐžÐ¯ Ð“Ð Ð£ÐŸÐŸÐ','NOT IN PARTY':'ÐÐ• Ð’ Ð“Ð Ð£ÐŸÐŸÐ•','Invite friends and build your five-player squad.':'ÐŸÑ€Ð¸Ð³Ð»Ð°ÑˆÐ°Ð¹ Ð´Ñ€ÑƒÐ·ÐµÐ¹ Ð¸ ÑÐ¾Ð±ÐµÑ€Ð¸ ÐºÐ¾Ð¼Ð°Ð½Ð´Ñƒ Ð¸Ð· Ð¿ÑÑ‚Ð¸ Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð².','OPEN PARTY':'ÐžÐ¢ÐšÐ Ð«Ð¢Ð¬ Ð“Ð Ð£ÐŸÐŸÐ£','Your account is connected. Competitive stats will populate when match and player-result services are connected.':'ÐÐºÐºÐ°ÑƒÐ½Ñ‚ Ð¿Ð¾Ð´ÐºÐ»ÑŽÑ‡Ñ‘Ð½. Ð¡Ð¾Ñ€ÐµÐ²Ð½Ð¾Ð²Ð°Ñ‚ÐµÐ»ÑŒÐ½Ð°Ñ ÑÑ‚Ð°Ñ‚Ð¸ÑÑ‚Ð¸ÐºÐ° Ð¿Ð¾ÑÐ²Ð¸Ñ‚ÑÑ Ð¿Ð¾ÑÐ»Ðµ Ð¿Ð¾Ð´ÐºÐ»ÑŽÑ‡ÐµÐ½Ð¸Ñ ÑÐµÑ€Ð²Ð¸ÑÐ¾Ð² Ð¼Ð°Ñ‚Ñ‡ÐµÐ¹ Ð¸ Ñ€ÐµÐ·ÑƒÐ»ÑŒÑ‚Ð°Ñ‚Ð¾Ð² Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð².','FIND YOUR NEXT GAME':'ÐÐÐ™Ð”Ð˜ Ð¡Ð›Ð•Ð”Ð£Ð®Ð©Ð£Ð® Ð˜Ð“Ð Ð£','MATCHMAKING':'ÐŸÐžÐ”Ð‘ÐžÐ  Ð˜Ð“Ð ÐžÐšÐžÐ’','Choose your queue and prepare to compete.':'Ð’Ñ‹Ð±ÐµÑ€Ð¸ Ð¾Ñ‡ÐµÑ€ÐµÐ´ÑŒ Ð¸ Ð¿Ñ€Ð¸Ð³Ð¾Ñ‚Ð¾Ð²ÑŒÑÑ Ðº ÑÐ¾Ñ€ÐµÐ²Ð½Ð¾Ð²Ð°Ð½Ð¸ÑŽ.','COMPETITIVE MODE':'Ð¡ÐžÐ Ð•Ð’ÐÐžÐ’ÐÐ¢Ð•Ð›Ð¬ÐÐ«Ð™ Ð Ð•Ð–Ð˜Ðœ','QUEUE AVAILABLE':'ÐžÐ§Ð•Ð Ð•Ð”Ð¬ Ð”ÐžÐ¡Ð¢Ð£ÐŸÐÐ','STANDARD 5V5':'Ð¡Ð¢ÐÐÐ”ÐÐ Ð¢ÐÐ«Ð™ 5 ÐÐ 5','Two teams. Five players each. Play to win and earn your place on the leaderboard.':'Ð”Ð²Ðµ ÐºÐ¾Ð¼Ð°Ð½Ð´Ñ‹ Ð¿Ð¾ Ð¿ÑÑ‚ÑŒ Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð². ÐŸÐ¾Ð±ÐµÐ¶Ð´Ð°Ð¹ Ð¸ Ð·Ð°Ð½Ð¸Ð¼Ð°Ð¹ Ð¼ÐµÑÑ‚Ð¾ Ð² Ñ€ÐµÐ¹Ñ‚Ð¸Ð½Ð³Ðµ.','MODE':'Ð Ð•Ð–Ð˜Ðœ','REGION':'Ð Ð•Ð“Ð˜ÐžÐ','EUROPE':'Ð•Ð’Ð ÐžÐŸÐ','MAPS':'ÐšÐÐ Ð¢Ð«','4 MAP POOL':'ÐŸÐ£Ð› Ð˜Ð— 4 ÐšÐÐ Ð¢','JOIN QUEUE â†—':'Ð’ÐžÐ™Ð¢Ð˜ Ð’ ÐžÐ§Ð•Ð Ð•Ð”Ð¬ â†—','Live matchmaking requires the server-side queue service.':'Ð”Ð»Ñ Ð¿Ð¾Ð´Ð±Ð¾Ñ€Ð° Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð² Ð½ÐµÐ¾Ð±Ñ…Ð¾Ð´Ð¸Ð¼Ð¾ Ð¿Ð¾Ð´ÐºÐ»ÑŽÑ‡Ð¸Ñ‚ÑŒ ÑÐµÑ€Ð²ÐµÑ€Ð½ÑƒÑŽ Ð¾Ñ‡ÐµÑ€ÐµÐ´ÑŒ.','MAP VOTE POOL':'ÐŸÐ£Ð› ÐšÐÐ Ð¢ Ð”Ð›Ð¯ Ð“ÐžÐ›ÐžÐ¡ÐžÐ’ÐÐÐ˜Ð¯','4 MAPS':'4 ÐšÐÐ Ð¢Ð«','POPULAR CLASSIC':'ÐŸÐžÐŸÐ£Ð›Ð¯Ð ÐÐÐ¯ ÐšÐ›ÐÐ¡Ð¡Ð˜ÐšÐ','TACTICAL':'Ð¢ÐÐšÐ¢Ð˜Ð§Ð•Ð¡ÐšÐÐ¯','CONTROL':'ÐšÐžÐÐ¢Ð ÐžÐ›Ð¬','Map voting opens after all 10 players accept the match.':'Ð“Ð¾Ð»Ð¾ÑÐ¾Ð²Ð°Ð½Ð¸Ðµ Ð·Ð° ÐºÐ°Ñ€Ñ‚Ñƒ Ð¾Ñ‚ÐºÑ€Ð¾ÐµÑ‚ÑÑ Ð¿Ð¾ÑÐ»Ðµ Ð¿Ð¾Ð´Ñ‚Ð²ÐµÑ€Ð¶Ð´ÐµÐ½Ð¸Ñ Ð¼Ð°Ñ‚Ñ‡Ð° Ð²ÑÐµÐ¼Ð¸ 10 Ð¸Ð³Ñ€Ð¾ÐºÐ°Ð¼Ð¸.','MATCH FLOW':'Ð¥ÐžÐ” ÐœÐÐ¢Ð§Ð','Join queue':'Ð’Ð¾Ð¹Ñ‚Ð¸ Ð² Ð¾Ñ‡ÐµÑ€ÐµÐ´ÑŒ','10 players accept':'10 Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð² Ð¿Ð¾Ð´Ñ‚Ð²ÐµÑ€Ð¶Ð´Ð°ÑŽÑ‚','Map & side vote':'Ð“Ð¾Ð»Ð¾ÑÐ¾Ð²Ð°Ð½Ð¸Ðµ Ð·Ð° ÐºÐ°Ñ€Ñ‚Ñƒ Ð¸ ÑÑ‚Ð¾Ñ€Ð¾Ð½Ñƒ','Private lobby':'ÐŸÑ€Ð¸Ð²Ð°Ñ‚Ð½Ð¾Ðµ Ð»Ð¾Ð±Ð±Ð¸','HOW MATCHMAKING WORKS':'ÐšÐÐš Ð ÐÐ‘ÐžÐ¢ÐÐ•Ð¢ ÐŸÐžÐ”Ð‘ÐžÐ ','Find 10 players':'ÐÐ°Ð¹Ñ‚Ð¸ 10 Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð²','Confirm match':'ÐŸÐ¾Ð´Ñ‚Ð²ÐµÑ€Ð´Ð¸Ñ‚ÑŒ Ð¼Ð°Ñ‚Ñ‡','Play & earn ELO':'Ð˜Ð³Ñ€Ð°Ñ‚ÑŒ Ð¸ Ð¿Ð¾Ð»ÑƒÑ‡Ð°Ñ‚ÑŒ ELO','PARTY LOBBY':'Ð“Ð Ð£ÐŸÐŸÐžÐ’ÐžÐ• Ð›ÐžÐ‘Ð‘Ð˜','Invite friends and queue together. Party members stay on the same team.':'ÐŸÑ€Ð¸Ð³Ð»Ð°ÑˆÐ°Ð¹ Ð´Ñ€ÑƒÐ·ÐµÐ¹ Ð¸ Ð²ÑÑ‚Ð°Ð²Ð°Ð¹Ñ‚Ðµ Ð² Ð¾Ñ‡ÐµÑ€ÐµÐ´ÑŒ Ð²Ð¼ÐµÑÑ‚Ðµ. Ð£Ñ‡Ð°ÑÑ‚Ð½Ð¸ÐºÐ¸ Ð³Ñ€ÑƒÐ¿Ð¿Ñ‹ Ð¾ÑÑ‚Ð°ÑŽÑ‚ÑÑ Ð² Ð¾Ð´Ð½Ð¾Ð¹ ÐºÐ¾Ð¼Ð°Ð½Ð´Ðµ.','SOLO':'ÐžÐ”Ð˜Ð','Loading your partyâ€¦':'Ð—Ð°Ð³Ñ€ÑƒÐ·ÐºÐ° Ð³Ñ€ÑƒÐ¿Ð¿Ñ‹â€¦','CREATE PARTY':'Ð¡ÐžÐ—Ð”ÐÐ¢Ð¬ Ð“Ð Ð£ÐŸÐŸÐ£','LEAVE PARTY':'ÐŸÐžÐšÐ˜ÐÐ£Ð¢Ð¬ Ð“Ð Ð£ÐŸÐŸÐ£','Party size limit: 5 players.':'ÐœÐ°ÐºÑÐ¸Ð¼Ð°Ð»ÑŒÐ½Ñ‹Ð¹ Ñ€Ð°Ð·Ð¼ÐµÑ€ Ð³Ñ€ÑƒÐ¿Ð¿Ñ‹ â€” 5 Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð².','INVITE A FRIEND':'ÐŸÐ Ð˜Ð“Ð›ÐÐ¡Ð˜Ð¢Ð¬ Ð”Ð Ð£Ð“Ð','SEND INVITE':'ÐžÐ¢ÐŸÐ ÐÐ’Ð˜Ð¢Ð¬ ÐŸÐ Ð˜Ð“Ð›ÐÐ¨Ð•ÐÐ˜Ð•','No pending invitations.':'ÐÐµÑ‚ Ð¾Ð¶Ð¸Ð´Ð°ÑŽÑ‰Ð¸Ñ… Ð¿Ñ€Ð¸Ð³Ð»Ð°ÑˆÐµÐ½Ð¸Ð¹.','SEND':'ÐžÐ¢ÐŸÐ ÐÐ’Ð˜Ð¢Ð¬','Join a party to use chat.':'Ð’ÑÑ‚ÑƒÐ¿Ð¸ Ð² Ð³Ñ€ÑƒÐ¿Ð¿Ñƒ, Ñ‡Ñ‚Ð¾Ð±Ñ‹ Ð¿Ð¾Ð»ÑŒÐ·Ð¾Ð²Ð°Ñ‚ÑŒÑÑ Ñ‡Ð°Ñ‚Ð¾Ð¼.','PLAYER FRIENDS':'Ð”Ð Ð£Ð—Ð¬Ð¯ Ð˜Ð“Ð ÐžÐšÐ','Find players, send requests and build your squad.':'Ð˜Ñ‰Ð¸ Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð², Ð¾Ñ‚Ð¿Ñ€Ð°Ð²Ð»ÑÐ¹ Ð·Ð°Ð¿Ñ€Ð¾ÑÑ‹ Ð² Ð´Ñ€ÑƒÐ·ÑŒÑ Ð¸ ÑÐ¾Ð±Ð¸Ñ€Ð°Ð¹ ÐºÐ¾Ð¼Ð°Ð½Ð´Ñƒ.','FIND PLAYERS':'ÐÐÐ™Ð¢Ð˜ Ð˜Ð“Ð ÐžÐšÐžÐ’','Search by exact or partial nickname.':'ÐŸÐ¾Ð¸ÑÐº Ð¿Ð¾ Ð¿Ð¾Ð»Ð½Ð¾Ð¼Ñƒ Ð¸Ð»Ð¸ Ñ‡Ð°ÑÑ‚Ð¸Ñ‡Ð½Ð¾Ð¼Ñƒ Ð½Ð¸ÐºÑƒ.','FRIEND REQUESTS':'Ð—ÐÐŸÐ ÐžÐ¡Ð« Ð’ Ð”Ð Ð£Ð—Ð¬Ð¯','Loading requestsâ€¦':'Ð—Ð°Ð³Ñ€ÑƒÐ·ÐºÐ° Ð·Ð°Ð¿Ñ€Ð¾ÑÐ¾Ð²â€¦','YOUR FRIENDS':'Ð¢Ð’ÐžÐ˜ Ð”Ð Ð£Ð—Ð¬Ð¯','Loading friendsâ€¦':'Ð—Ð°Ð³Ñ€ÑƒÐ·ÐºÐ° Ð´Ñ€ÑƒÐ·ÐµÐ¹â€¦','GLOBAL RANKINGS':'Ð“Ð›ÐžÐ‘ÐÐ›Ð¬ÐÐ«Ð™ Ð Ð•Ð™Ð¢Ð˜ÐÐ“','Top RE:STRIKE competitors.':'Ð›ÑƒÑ‡ÑˆÐ¸Ðµ Ð¸Ð³Ñ€Ð¾ÐºÐ¸ RE:STRIKE.','REFRESH â†»':'ÐžÐ‘ÐÐžÐ’Ð˜Ð¢Ð¬ â†»','COUNTRY':'Ð¡Ð¢Ð ÐÐÐ','Loading leaderboardâ€¦':'Ð—Ð°Ð³Ñ€ÑƒÐ·ÐºÐ° Ñ€ÐµÐ¹Ñ‚Ð¸Ð½Ð³Ð°â€¦','No ranked players yet.':'ÐŸÐ¾ÐºÐ° Ð½ÐµÑ‚ Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð² Ñ Ñ€ÐµÐ¹Ñ‚Ð¸Ð½Ð³Ð¾Ð¼.','Rankings update when player ELO is recorded.':'Ð ÐµÐ¹Ñ‚Ð¸Ð½Ð³ Ð¾Ð±Ð½Ð¾Ð²Ð¸Ñ‚ÑÑ Ð¿Ð¾ÑÐ»Ðµ Ð·Ð°Ð¿Ð¸ÑÐ¸ Ð¾Ñ‡ÐºÐ¾Ð² ELO Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð².','YOUR CURRENT GAME':'Ð¢Ð’ÐžÐ¯ Ð¢Ð•ÐšÐ£Ð©ÐÐ¯ Ð˜Ð“Ð Ð','Match room, team details and result verification.':'ÐšÐ¾Ð¼Ð½Ð°Ñ‚Ð° Ð¼Ð°Ñ‚Ñ‡Ð°, ÑÐ¾ÑÑ‚Ð°Ð²Ñ‹ ÐºÐ¾Ð¼Ð°Ð½Ð´ Ð¸ Ð¿Ñ€Ð¾Ð²ÐµÑ€ÐºÐ° Ñ€ÐµÐ·ÑƒÐ»ÑŒÑ‚Ð°Ñ‚Ð°.','TEAM LINEUP':'Ð¡ÐžÐ¡Ð¢ÐÐ’ ÐšÐžÐœÐÐÐ”','5V5':'5 ÐÐ 5','COUNTER-TERRORISTS':'ÐšÐžÐÐ¢Ð Ð¢Ð•Ð Ð ÐžÐ Ð˜Ð¡Ð¢Ð«','TERRORISTS':'Ð¢Ð•Ð Ð ÐžÐ Ð˜Ð¡Ð¢Ð«','5 players Â· CT side':'5 Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð² Â· ÑÑ‚Ð¾Ñ€Ð¾Ð½Ð° ÐšÐ¢','5 players Â· T side':'5 Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð² Â· ÑÑ‚Ð¾Ñ€Ð¾Ð½Ð° Ð¢','SCREENSHOT SUBMISSION':'ÐžÐ¢ÐŸÐ ÐÐ’ÐšÐ Ð¡ÐšÐ Ð˜ÐÐ¨ÐžÐ¢Ð','POST-MATCH':'ÐŸÐžÐ¡Ð›Ð• ÐœÐÐ¢Ð§Ð','After the game, upload the final scoreboard screenshot here. The verification service will compare player names, teams, kills, deaths, ADR and result.':'ÐŸÐ¾ÑÐ»Ðµ Ð¸Ð³Ñ€Ñ‹ Ð·Ð°Ð³Ñ€ÑƒÐ·Ð¸ ÑÑŽÐ´Ð° Ñ„Ð¸Ð½Ð°Ð»ÑŒÐ½Ñ‹Ð¹ ÑÐºÑ€Ð¸Ð½ÑˆÐ¾Ñ‚ Ñ‚Ð°Ð±Ð»Ð¸Ñ†Ñ‹ Ñ€ÐµÐ·ÑƒÐ»ÑŒÑ‚Ð°Ñ‚Ð¾Ð². Ð¡ÐµÑ€Ð²Ð¸Ñ Ð¿Ñ€Ð¾Ð²ÐµÑ€ÐºÐ¸ ÑÑ€Ð°Ð²Ð½Ð¸Ñ‚ Ð¸Ð¼ÐµÐ½Ð° Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð², ÐºÐ¾Ð¼Ð°Ð½Ð´Ñ‹, ÑƒÐ±Ð¸Ð¹ÑÑ‚Ð²Ð°, ÑÐ¼ÐµÑ€Ñ‚Ð¸, ADR Ð¸ Ð¸Ñ‚Ð¾Ð³ Ð¼Ð°Ñ‚Ñ‡Ð°.','ï¼‹ UPLOAD SCOREBOARD SCREENSHOT':'ï¼‹ Ð—ÐÐ“Ð Ð£Ð—Ð˜Ð¢Ð¬ Ð¡ÐšÐ Ð˜ÐÐ¨ÐžÐ¢ Ð¢ÐÐ‘Ð›Ð˜Ð¦Ð«','PNG, JPG or WEBP Â· Match result verification':'PNG, JPG Ð¸Ð»Ð¸ WEBP Â· ÐŸÑ€Ð¾Ð²ÐµÑ€ÐºÐ° Ñ€ÐµÐ·ÑƒÐ»ÑŒÑ‚Ð°Ñ‚Ð° Ð¼Ð°Ñ‚Ñ‡Ð°','No screenshots submitted. Automated verification service is not connected yet.':'Ð¡ÐºÑ€Ð¸Ð½ÑˆÐ¾Ñ‚Ñ‹ ÐµÑ‰Ñ‘ Ð½Ðµ Ð¾Ñ‚Ð¿Ñ€Ð°Ð²Ð»ÐµÐ½Ñ‹. ÐÐ²Ñ‚Ð¾Ð¼Ð°Ñ‚Ð¸Ñ‡ÐµÑÐºÐ°Ñ Ð¿Ñ€Ð¾Ð²ÐµÑ€ÐºÐ° Ð¿Ð¾ÐºÐ° Ð½Ðµ Ð¿Ð¾Ð´ÐºÐ»ÑŽÑ‡ÐµÐ½Ð°.','RESULT & ELO':'Ð Ð•Ð—Ð£Ð›Ð¬Ð¢ÐÐ¢ Ð˜ ELO','ELO changes only after the match result is verified and finalized once by the server.':'ELO Ð¸Ð·Ð¼ÐµÐ½Ð¸Ñ‚ÑÑ Ñ‚Ð¾Ð»ÑŒÐºÐ¾ Ð¿Ð¾ÑÐ»Ðµ Ð¿Ñ€Ð¾Ð²ÐµÑ€ÐºÐ¸ Ñ€ÐµÐ·ÑƒÐ»ÑŒÑ‚Ð°Ñ‚Ð° Ð¸ ÐµÐ³Ð¾ Ð¾Ð´Ð½Ð¾ÐºÑ€Ð°Ñ‚Ð½Ð¾Ð³Ð¾ Ð¿Ð¾Ð´Ñ‚Ð²ÐµÑ€Ð¶Ð´ÐµÐ½Ð¸Ñ ÑÐµÑ€Ð²ÐµÑ€Ð¾Ð¼.','COMMUNITY TOURNAMENTS':'Ð¢Ð£Ð ÐÐ˜Ð Ð« Ð¡ÐžÐžÐ‘Ð©Ð•Ð¡Ð¢Ð’Ð','TOURNAMENTS COMING SOON':'Ð¢Ð£Ð ÐÐ˜Ð Ð« Ð¡ÐšÐžÐ Ðž ÐŸÐžÐ¯Ð’Ð¯Ð¢Ð¡Ð¯','Upcoming brackets and registrations will appear here.':'Ð—Ð´ÐµÑÑŒ Ð¿Ð¾ÑÐ²ÑÑ‚ÑÑ Ð±ÑƒÐ´ÑƒÑ‰Ð¸Ðµ ÑÐµÑ‚ÐºÐ¸ Ñ‚ÑƒÑ€Ð½Ð¸Ñ€Ð¾Ð² Ð¸ Ñ€ÐµÐ³Ð¸ÑÑ‚Ñ€Ð°Ñ†Ð¸Ñ.','ACHIEVEMENTS & MEDALS':'Ð”ÐžÐ¡Ð¢Ð˜Ð–Ð•ÐÐ˜Ð¯ Ð˜ ÐœÐ•Ð”ÐÐ›Ð˜','NO MEDALS YET':'ÐŸÐžÐšÐ ÐÐ•Ð¢ ÐœÐ•Ð”ÐÐ›Ð•Ð™','Achievements unlock as verified matches are recorded.':'Ð”Ð¾ÑÑ‚Ð¸Ð¶ÐµÐ½Ð¸Ñ Ð¾Ñ‚ÐºÑ€Ñ‹Ð²Ð°ÑŽÑ‚ÑÑ Ð¿Ð¾ÑÐ»Ðµ Ñ€ÐµÐ³Ð¸ÑÑ‚Ñ€Ð°Ñ†Ð¸Ð¸ Ð¿Ð¾Ð´Ñ‚Ð²ÐµÑ€Ð¶Ð´Ñ‘Ð½Ð½Ñ‹Ñ… Ð¼Ð°Ñ‚Ñ‡ÐµÐ¹.','GLOBAL CHAT':'ÐžÐ‘Ð©Ð˜Ð™ Ð§ÐÐ¢','CHAT SERVICE NOT CONNECTED':'Ð§ÐÐ¢ ÐÐ• ÐŸÐžÐ”ÐšÐ›Ð®Ð§ÐÐ','Global, party and private match chat will be permission-protected.':'ÐžÐ±Ñ‰Ð¸Ð¹ Ñ‡Ð°Ñ‚, Ñ‡Ð°Ñ‚ Ð³Ñ€ÑƒÐ¿Ð¿Ñ‹ Ð¸ Ð¿Ñ€Ð¸Ð²Ð°Ñ‚Ð½Ñ‹Ð¹ Ñ‡Ð°Ñ‚ Ð¼Ð°Ñ‚Ñ‡Ð° Ð±ÑƒÐ´ÑƒÑ‚ Ð·Ð°Ñ‰Ð¸Ñ‰ÐµÐ½Ñ‹ Ð¿Ñ€Ð°Ð²Ð°Ð¼Ð¸ Ð´Ð¾ÑÑ‚ÑƒÐ¿Ð°.','PLAYER SETTINGS':'ÐÐÐ¡Ð¢Ð ÐžÐ™ÐšÐ˜ Ð˜Ð“Ð ÐžÐšÐ','English Â· Ð ÑƒÑÑÐºÐ¸Ð¹ Â· TÃ¼rkÃ§e':'ÐÐ½Ð³Ð»Ð¸Ð¹ÑÐºÐ¸Ð¹ Â· Ð ÑƒÑÑÐºÐ¸Ð¹ Â· Ð¢ÑƒÑ€ÐµÑ†ÐºÐ¸Ð¹','Discord authentication and Supabase account security.':'ÐÐ²Ñ‚Ð¾Ñ€Ð¸Ð·Ð°Ñ†Ð¸Ñ Ñ‡ÐµÑ€ÐµÐ· Discord Ð¸ Ð±ÐµÐ·Ð¾Ð¿Ð°ÑÐ½Ð¾ÑÑ‚ÑŒ Ð°ÐºÐºÐ°ÑƒÐ½Ñ‚Ð° Supabase.','ADMIN PANEL':'ÐŸÐÐÐ•Ð›Ð¬ ÐÐ”ÐœÐ˜ÐÐ˜Ð¡Ð¢Ð ÐÐ¢ÐžÐ Ð','RESTRICTED AREA':'Ð”ÐžÐ¡Ð¢Ð£ÐŸ ÐžÐ“Ð ÐÐÐ˜Ð§Ð•Ð','Admin access and role permissions must be enforced by server-side policies before this panel is enabled.':'Ð”Ð¾ÑÑ‚ÑƒÐ¿ Ð°Ð´Ð¼Ð¸Ð½Ð¸ÑÑ‚Ñ€Ð°Ñ‚Ð¾Ñ€Ð° Ð¸ Ð¿Ñ€Ð°Ð²Ð° Ñ€Ð¾Ð»ÐµÐ¹ Ð´Ð¾Ð»Ð¶Ð½Ñ‹ ÐºÐ¾Ð½Ñ‚Ñ€Ð¾Ð»Ð¸Ñ€Ð¾Ð²Ð°Ñ‚ÑŒÑÑ ÑÐµÑ€Ð²ÐµÑ€Ð½Ñ‹Ð¼Ð¸ Ð¿Ð¾Ð»Ð¸Ñ‚Ð¸ÐºÐ°Ð¼Ð¸ Ð´Ð¾ Ð²ÐºÐ»ÑŽÑ‡ÐµÐ½Ð¸Ñ ÑÑ‚Ð¾Ð¹ Ð¿Ð°Ð½ÐµÐ»Ð¸.','MATCH HISTORY':'Ð˜Ð¡Ð¢ÐžÐ Ð˜Ð¯ ÐœÐÐ¢Ð§Ð•Ð™','Review your previous games and performance.':'ÐŸÑ€Ð¾ÑÐ¼Ð°Ñ‚Ñ€Ð¸Ð²Ð°Ð¹ ÑÐ²Ð¾Ð¸ Ð¿Ñ€ÐµÐ´Ñ‹Ð´ÑƒÑ‰Ð¸Ðµ Ð¼Ð°Ñ‚Ñ‡Ð¸ Ð¸ Ñ€ÐµÐ·ÑƒÐ»ÑŒÑ‚Ð°Ñ‚Ñ‹.','NO MATCHES YET':'ÐŸÐžÐšÐ ÐÐ•Ð¢ ÐœÐÐ¢Ð§Ð•Ð™','Your match history will appear here after your first recorded competitive game.':'Ð˜ÑÑ‚Ð¾Ñ€Ð¸Ñ Ð¼Ð°Ñ‚Ñ‡ÐµÐ¹ Ð¿Ð¾ÑÐ²Ð¸Ñ‚ÑÑ Ð·Ð´ÐµÑÑŒ Ð¿Ð¾ÑÐ»Ðµ Ð¿ÐµÑ€Ð²Ð¾Ð¹ Ð·Ð°Ñ€ÐµÐ³Ð¸ÑÑ‚Ñ€Ð¸Ñ€Ð¾Ð²Ð°Ð½Ð½Ð¾Ð¹ ÑÐ¾Ñ€ÐµÐ²Ð½Ð¾Ð²Ð°Ñ‚ÐµÐ»ÑŒÐ½Ð¾Ð¹ Ð¸Ð³Ñ€Ñ‹.','YOUR PROFILE':'Ð¢Ð’ÐžÐ™ ÐŸÐ ÐžÐ¤Ð˜Ð›Ð¬','Your RE:STRIKE account information.':'Ð˜Ð½Ñ„Ð¾Ñ€Ð¼Ð°Ñ†Ð¸Ñ Ñ‚Ð²Ð¾ÐµÐ³Ð¾ Ð°ÐºÐºÐ°ÑƒÐ½Ñ‚Ð° RE:STRIKE.','ACCOUNT ACTIVE':'ÐÐšÐšÐÐ£ÐÐ¢ ÐÐšÐ¢Ð˜Ð’Ð•Ð','Discord identity will appear after Discord login.':'Ð”Ð°Ð½Ð½Ñ‹Ðµ Discord Ð¿Ð¾ÑÐ²ÑÑ‚ÑÑ Ð¿Ð¾ÑÐ»Ðµ Ð²Ñ…Ð¾Ð´Ð° Ñ‡ÐµÑ€ÐµÐ· Discord.','Discord username and avatar are loaded from authenticated provider metadata when available.':'Ð˜Ð¼Ñ Ð¿Ð¾Ð»ÑŒÐ·Ð¾Ð²Ð°Ñ‚ÐµÐ»Ñ Ð¸ Ð°Ð²Ð°Ñ‚Ð°Ñ€ Discord Ð·Ð°Ð³Ñ€ÑƒÐ¶Ð°ÑŽÑ‚ÑÑ Ð¸Ð· Ð´Ð°Ð½Ð½Ñ‹Ñ… Ð¿Ñ€Ð¾Ð²Ð°Ð¹Ð´ÐµÑ€Ð° Ð¿Ð¾ÑÐ»Ðµ Ð°Ð²Ñ‚Ð¾Ñ€Ð¸Ð·Ð°Ñ†Ð¸Ð¸.','UNOFFICIAL COMMUNITY PROJECT Â· NOT AFFILIATED WITH FACEIT':'ÐÐ•ÐžÐ¤Ð˜Ð¦Ð˜ÐÐ›Ð¬ÐÐ«Ð™ ÐŸÐ ÐžÐ•ÐšÐ¢ Ð¡ÐžÐžÐ‘Ð©Ð•Ð¡Ð¢Ð’Ð Â· ÐÐ• Ð¡Ð’Ð¯Ð—ÐÐ Ð¡ FACEIT','Log in to your RE:STRIKE player account.':'Ð’Ð¾Ð¹Ð´Ð¸ Ð² Ð°ÐºÐºÐ°ÑƒÐ½Ñ‚ Ð¸Ð³Ñ€Ð¾ÐºÐ° RE:STRIKE.','Create your player account to enter the competitive arena.':'Ð¡Ð¾Ð·Ð´Ð°Ð¹ Ð°ÐºÐºÐ°ÑƒÐ½Ñ‚ Ð¸Ð³Ñ€Ð¾ÐºÐ°, Ñ‡Ñ‚Ð¾Ð±Ñ‹ Ð¿Ð¾Ð¿Ð°ÑÑ‚ÑŒ Ð½Ð° ÑÐ¾Ñ€ÐµÐ²Ð½Ð¾Ð²Ð°Ñ‚ÐµÐ»ÑŒÐ½ÑƒÑŽ Ð°Ñ€ÐµÐ½Ñƒ.','CONTINUE WITH DISCORD':'ÐŸÐ ÐžÐ”ÐžÐ›Ð–Ð˜Ð¢Ð¬ Ð§Ð•Ð Ð•Ð— DISCORD','DISCORD ONLY':'Ð¢ÐžÐ›Ð¬ÐšÐž DISCORD','PLAYER NICKNAME':'Ð˜Ð“Ð ÐžÐ’ÐžÐ™ ÐÐ˜Ðš','EMAIL ADDRESS':'Ð­Ð›Ð•ÐšÐ¢Ð ÐžÐÐÐÐ¯ ÐŸÐžÐ§Ð¢Ð','PASSWORD':'ÐŸÐÐ ÐžÐ›Ð¬','At least 8 characters':'ÐÐµ Ð¼ÐµÐ½ÐµÐµ 8 ÑÐ¸Ð¼Ð²Ð¾Ð»Ð¾Ð²','LOG IN':'Ð’ÐžÐ™Ð¢Ð˜','CREATE ACCOUNT':'Ð¡ÐžÐ—Ð”ÐÐ¢Ð¬ ÐÐšÐšÐÐ£ÐÐ¢','Your in-game name':'Ð¢Ð²Ð¾Ñ‘ Ð¸Ð³Ñ€Ð¾Ð²Ð¾Ðµ Ð¸Ð¼Ñ','you@example.com':'you@example.com','Could not load rankings: ':'ÐÐµ ÑƒÐ´Ð°Ð»Ð¾ÑÑŒ Ð·Ð°Ð³Ñ€ÑƒÐ·Ð¸Ñ‚ÑŒ Ñ€ÐµÐ¹Ñ‚Ð¸Ð½Ð³: ','Check profiles table access and ELO columns.':'ÐŸÑ€Ð¾Ð²ÐµÑ€ÑŒ Ð´Ð¾ÑÑ‚ÑƒÐ¿ Ðº Ñ‚Ð°Ð±Ð»Ð¸Ñ†Ðµ profiles Ð¸ ÑÑ‚Ð¾Ð»Ð±Ñ†Ð°Ð¼ ELO.','Queue service is not connected yet. Match Lobby will appear only after the server confirms all 10 players have accepted.':'Ð¡ÐµÑ€Ð²Ð¸Ñ Ð¾Ñ‡ÐµÑ€ÐµÐ´Ð¸ ÐµÑ‰Ñ‘ Ð½Ðµ Ð¿Ð¾Ð´ÐºÐ»ÑŽÑ‡Ñ‘Ð½. Ð›Ð¾Ð±Ð±Ð¸ Ð¼Ð°Ñ‚Ñ‡Ð° Ð¿Ð¾ÑÐ²Ð¸Ñ‚ÑÑ Ñ‚Ð¾Ð»ÑŒÐºÐ¾ Ð¿Ð¾ÑÐ»Ðµ Ð¿Ð¾Ð´Ñ‚Ð²ÐµÑ€Ð¶Ð´ÐµÐ½Ð¸Ñ ÑÐµÑ€Ð²ÐµÑ€Ð¾Ð¼, Ñ‡Ñ‚Ð¾ Ð²ÑÐµ 10 Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð² Ð¿Ñ€Ð¸Ð½ÑÐ»Ð¸ Ð¼Ð°Ñ‚Ñ‡.','No screenshots selected.':'Ð¡ÐºÑ€Ð¸Ð½ÑˆÐ¾Ñ‚Ñ‹ Ð½Ðµ Ð²Ñ‹Ð±Ñ€Ð°Ð½Ñ‹.','Selected scoreboard screenshot':'Ð’Ñ‹Ð±Ñ€Ð°Ð½Ð½Ñ‹Ð¹ ÑÐºÑ€Ð¸Ð½ÑˆÐ¾Ñ‚ Ñ‚Ð°Ð±Ð»Ð¸Ñ†Ñ‹ Ñ€ÐµÐ·ÑƒÐ»ÑŒÑ‚Ð°Ñ‚Ð¾Ð²'

    ,
      "NOTIFICATIONS":"Ð£Ð’Ð•Ð”ÐžÐœÐ›Ð•ÐÐ˜Ð¯",
      "YOUR UPDATES":"Ð’ÐÐ¨Ð˜ ÐžÐ‘ÐÐžÐ’Ð›Ð•ÐÐ˜Ð¯",
      "RECENT NOTIFICATIONS":"ÐŸÐžÐ¡Ð›Ð•Ð”ÐÐ˜Ð• Ð£Ð’Ð•Ð”ÐžÐœÐ›Ð•ÐÐ˜Ð¯",
      "Friend requests, party invites and ELO changes.":"Ð—Ð°ÑÐ²ÐºÐ¸ Ð² Ð´Ñ€ÑƒÐ·ÑŒÑ, Ð¿Ñ€Ð¸Ð³Ð»Ð°ÑˆÐµÐ½Ð¸Ñ Ð² Ð³Ñ€ÑƒÐ¿Ð¿Ñƒ Ð¸ Ð¸Ð·Ð¼ÐµÐ½ÐµÐ½Ð¸Ñ ELO.",
      "REFRESH â†»":"ÐžÐ‘ÐÐžÐ’Ð˜Ð¢Ð¬ â†»",
      "MARK ALL READ":"ÐžÐ¢ÐœÐ•Ð¢Ð˜Ð¢Ð¬ Ð’Ð¡Ð ÐŸÐ ÐžÐ§Ð˜Ð¢ÐÐÐÐ«Ðœ",
      "MARK READ":"ÐŸÐ ÐžÐ§Ð˜Ð¢ÐÐÐž",
      "Loading notificationsâ€¦":"Ð—Ð°Ð³Ñ€ÑƒÐ·ÐºÐ° ÑƒÐ²ÐµÐ´Ð¾Ð¼Ð»ÐµÐ½Ð¸Ð¹â€¦",
      "You have no notifications yet.":"Ð£ Ð²Ð°Ñ Ð¿Ð¾ÐºÐ° Ð½ÐµÑ‚ ÑƒÐ²ÐµÐ´Ð¾Ð¼Ð»ÐµÐ½Ð¸Ð¹.",
      "A player":"Ð˜Ð³Ñ€Ð¾Ðº",
      " sent you a friend request.":" Ð¾Ñ‚Ð¿Ñ€Ð°Ð²Ð¸Ð» Ð²Ð°Ð¼ Ð·Ð°ÑÐ²ÐºÑƒ Ð² Ð´Ñ€ÑƒÐ·ÑŒÑ.",
      " accepted your friend request.":" Ð¿Ñ€Ð¸Ð½ÑÐ» Ð²Ð°ÑˆÑƒ Ð·Ð°ÑÐ²ÐºÑƒ Ð² Ð´Ñ€ÑƒÐ·ÑŒÑ.",
      " invited you to a party.":" Ð¿Ñ€Ð¸Ð³Ð»Ð°ÑÐ¸Ð» Ð²Ð°Ñ Ð² Ð³Ñ€ÑƒÐ¿Ð¿Ñƒ.",
      "A match is ready. Open matchmaking to respond.":"ÐœÐ°Ñ‚Ñ‡ Ð³Ð¾Ñ‚Ð¾Ð². ÐžÑ‚ÐºÑ€Ð¾Ð¹Ñ‚Ðµ Ð¿Ð¾Ð´Ð±Ð¾Ñ€ Ð¸Ð³Ñ€Ð¾ÐºÐ¾Ð², Ñ‡Ñ‚Ð¾Ð±Ñ‹ Ð¾Ñ‚Ð²ÐµÑ‚Ð¸Ñ‚ÑŒ.",
      "Your match result has been confirmed.":"Ð ÐµÐ·ÑƒÐ»ÑŒÑ‚Ð°Ñ‚ Ð²Ð°ÑˆÐµÐ³Ð¾ Ð¼Ð°Ñ‚Ñ‡Ð° Ð¿Ð¾Ð´Ñ‚Ð²ÐµÑ€Ð¶Ð´Ñ‘Ð½.",
      "Your ELO changed by ":"Ð’Ð°Ñˆ ELO Ð¸Ð·Ð¼ÐµÐ½Ð¸Ð»ÑÑ Ð½Ð° ",
      " total).":", Ð²ÑÐµÐ³Ð¾).",
      "PLAYER":"Ð˜Ð“Ð ÐžÐš",
      "OVERVIEW":"ÐžÐ‘Ð—ÐžÐ ",
      "READY TO COMPETE?":"Ð“ÐžÐ¢ÐžÐ’ Ðš Ð¡ÐžÐ Ð•Ð’ÐÐžÐ’ÐÐÐ˜Ð®?",
      "QUICK PLAY":"Ð‘Ð«Ð¡Ð¢Ð ÐÐ¯ Ð˜Ð“Ð Ð",
      "RATING":"Ð Ð•Ð™Ð¢Ð˜ÐÐ“",
      "WIN RATE":"ÐŸÐ ÐžÐ¦Ð•ÐÐ¢ ÐŸÐžÐ‘Ð•Ð”",
      "MATCHES":"ÐœÐÐ¢Ð§Ð˜",
      "ELO points":"ÐžÑ‡ÐºÐ¸ ELO",
      "YOUR PARTY":"Ð¢Ð’ÐžÐ¯ Ð“Ð Ð£ÐŸÐŸÐ",
      "ADMIN PANEL":"ÐŸÐÐÐ•Ð›Ð¬ ÐÐ”ÐœÐ˜ÐÐ˜Ð¡Ð¢Ð ÐÐ¢ÐžÐ Ð",
      "STAFF TOOLS":"Ð˜ÐÐ¡Ð¢Ð Ð£ÐœÐ•ÐÐ¢Ð« ÐŸÐ•Ð Ð¡ÐžÐÐÐ›Ð",
      "MEMBER LIST":"Ð¡ÐŸÐ˜Ð¡ÐžÐš Ð£Ð§ÐÐ¡Ð¢ÐÐ˜ÐšÐžÐ’",
      "Search nickname or Player ID":"ÐŸÐ¾Ð¸ÑÐº Ð¿Ð¾ Ð½Ð¸ÐºÑƒ Ð¸Ð»Ð¸ ID Ð¸Ð³Ñ€Ð¾ÐºÐ°"
    },
    tr:{
      'HOME':'ANA SAYFA','LEADERBOARD':'SIRALAMA','HOW TO PLAY':'NASIL OYNANIR','LANG':'DÄ°L',
      'Overview':'Genel BakÄ±ÅŸ','Play 5v5':'5e5 Oyna','Party / Lobby':'TakÄ±m / Lobi','Friends':'ArkadaÅŸlar','Rankings':'SÄ±ralama','Match history':'MaÃ§ GeÃ§miÅŸi','Profile':'Profil','Tournaments':'Turnuvalar','Achievements':'BaÅŸarÄ±mlar','Chat':'Sohbet','Settings':'Ayarlar','Admin Panel':'YÃ¶netici Paneli',
      'COMPETE':'REKABET ET','YOUR PROGRESS':'Ä°LERLEMEN','COMMUNITY':'TOPLULUK',
      'PLAYER OVERVIEW':'OYUNCU GENEL BAKIÅž','COMPETITIVE MATCHMAKING':'REKABETÃ‡Ä° EÅžLEÅžTÄ°RME','MATCH LOBBY':'MAÃ‡ LOBÄ°SÄ°','PARTY / LOBBY':'TAKIM / LOBÄ°','PLAYER FRIENDS':'OYUNCU ARKADAÅžLARI','GLOBAL RANKINGS':'GLOBAL SIRALAMA','MATCH HISTORY':'MAÃ‡ GEÃ‡MÄ°ÅžÄ°','PLAYER PROFILE':'OYUNCU PROFÄ°LÄ°','TOURNAMENTS':'TURNUVALAR','ACHIEVEMENTS':'BAÅžARIMLAR','COMMUNITY CHAT':'TOPLULUK SOHBETÄ°','PLAYER SETTINGS':'OYUNCU AYARLARI','ADMIN PANEL':'YÃ–NETÄ°CÄ° PANELÄ°',
      'STAFF TOOLS':'YÃ–NETÄ°M ARAÃ‡LARI','ADMIN ':'YÃ–NETÄ°CÄ° ',' PANEL':' PANELÄ°','Manage registered members and community roles.':'KayÄ±tlÄ± Ã¼yeleri ve topluluk rollerini yÃ¶netin.',
      'MEMBER LIST':'ÃœYE LÄ°STESÄ°','â€” MEMBERS':'â€” ÃœYE','Search nickname or Player ID':'Takma ad veya Oyuncu ID ara','SEARCH':'ARA','Loading membersâ€¦':'Ãœyeler yÃ¼kleniyorâ€¦','Role updated.':'Rol gÃ¼ncellendi.','Showing ':'GÃ¶sterilen ',' registered members.':' kayÄ±tlÄ± Ã¼ye.','Could not update role: ':'Rol gÃ¼ncellenemedi: ',
      'YOUR PARTY':'TAKIMIN','INVITE A FRIEND':'ARKADAÅž DAVET ET','PARTY CHAT':'TAKIM SOHBETÄ°','CREATE PARTY':'TAKIM OLUÅžTUR','SEND INVITE':'DAVET GÃ–NDER','No pending invitations':'Bekleyen davet yok','Join a party to use chat.':'Sohbet iÃ§in bir takÄ±ma katÄ±l.','Loading your partyâ€¦':'TakÄ±mÄ±n yÃ¼kleniyorâ€¦','SOLO':'TEK','PLAY TOGETHER':'BÄ°RLÄ°KTE OYNA',
      'ACCOUNT':'HESAP','LANGUAGE':'DÄ°L','ACCOUNT SECURITY':'HESAP GÃœVENLÄ°ÄžÄ°','English Â· Ð ÑƒÑÑÐºÐ¸Ð¹ Â· TÃ¼rkÃ§e':'Ä°ngilizce Â· RusÃ§a Â· TÃ¼rkÃ§e','Discord authentication and Supabase account security.':'Discord kimlik doÄŸrulamasÄ± ve Supabase hesap gÃ¼venliÄŸi.',
      'NO MATCHES YET':'HENÃœZ MAÃ‡ YOK','Your match history will appear here after your first recorded competitive game.':'Ä°lk rekabetÃ§i maÃ§Ä±ndan sonra maÃ§ geÃ§miÅŸin burada gÃ¶rÃ¼necek.',
      'PLAYER IDENTITY':'OYUNCU KÄ°MLÄ°ÄžÄ°','YOUR ':'SENÄ°N ','PROFILE':'PROFÄ°L','Your RE:STRIKE account information.':'RE:STRIKE hesap bilgilerin.','ACCOUNT ACTIVE':'HESAP AKTÄ°F','MEMBER':'ÃœYE','SERVER LEADER':'SUNUCU LÄ°DERÄ°','MODERATOR':'MODERATÃ–R','STAFF':'EKÄ°P','SUPPORT':'DESTEK',
      'COMPETE TOGETHER':'BÄ°RLÄ°KTE YARIÅž','COMMUNITY TOURNAMENTS':'TOPLULUK TURNUVALARI','TOURNAMENTS COMING SOON':'TURNUVALAR YAKINDA','Upcoming brackets and registrations will appear here.':'YaklaÅŸan turnuva tablolarÄ± ve kayÄ±tlar burada gÃ¶rÃ¼necek.',
      'YOUR MILESTONES':'KÄ°LOMETRE TAÅžLARIN','ACHIEVEMENTS & ':'BAÅžARIMLAR VE ','MEDALS':'MADALYALAR','NO MEDALS YET':'HENÃœZ MADALYA YOK','Achievements unlock as verified matches are recorded.':'OnaylanmÄ±ÅŸ maÃ§lar kaydedildikÃ§e baÅŸarÄ±mlar aÃ§Ä±lÄ±r.',
      'GLOBAL CHAT':'GENEL SOHBET','CHAT SERVICE NOT CONNECTED':'SOHBET HÄ°ZMETÄ° BAÄžLI DEÄžÄ°L','Global, party and private match chat will be permission-protected.':'Genel, takÄ±m ve Ã¶zel maÃ§ sohbetleri izinlerle korunacaktÄ±r.',
      'YOUR COMPETITIVE RECORD':'REKABETÃ‡Ä° KAYDIN','MATCH ':'MAÃ‡ ','Review your previous games and performance.':'Ã–nceki oyunlarÄ±nÄ± ve performansÄ±nÄ± incele.',
      'TEAM LINEUP':'TAKIM KADROSU','COUNTER-TERRORISTS':'ANTI-TERÃ–RÄ°STLER','TERRORISTS':'TERÃ–RÄ°STLER','5 players Â· CT side':'5 oyuncu Â· CT tarafÄ±','5 players Â· T side':'5 oyuncu Â· T tarafÄ±','READY':'HAZIR',
      'SCREENSHOT SUBMISSION':'EKRAN GÃ–RÃœNTÃœSÃœ GÃ–NDER','POST-MATCH':'MAÃ‡ SONRASI','RESULT & ELO':'SONUÃ‡ VE ELO','ï¼‹ UPLOAD SCOREBOARD SCREENSHOT':'ï¼‹ SKOR TABLOSU GÃ–RÃœNTÃœSÃœ YÃœKLE','No screenshots submitted. Automated verification service is not connected yet.':'HenÃ¼z ekran gÃ¶rÃ¼ntÃ¼sÃ¼ gÃ¶nderilmedi. Otomatik doÄŸrulama hizmeti baÄŸlÄ± deÄŸil.'
,

      'PROVE YOUR SKILL.':'BECERÄ°NÄ° KANITLA.','Queue up. Face the best. Climb the ranks. Every match is a chance to make your mark.':'SÄ±raya gir, en iyilerle karÅŸÄ±laÅŸ ve sÄ±ralamada yÃ¼ksel. Her maÃ§ kendini kanÄ±tlamak iÃ§in bir fÄ±rsat.','START PLAYING â†—':'OYNAMAYA BAÅžLA â†—','VIEW RANKINGS â†’':'SIRALAMAYI GÃ–R â†’','COMPETITIVE':'REKABETÃ‡Ä°','QUEUE ACCESS':'SIRA ERÄ°ÅžÄ°MÄ°','RANKED SYSTEM':'SIRALAMA SÄ°STEMÄ°','TOP PLAYERS':'EN Ä°YÄ° OYUNCULAR','FULL LEADERBOARD â†—':'TÃœM SIRALAMA â†—','RANK':'RÃœTBE','PLAYER':'OYUNCU','WINS':'GALÄ°BÄ°YET','WIN RATE':'KAZANMA ORANI','DEMO DATA â€” live player rankings will appear when real match data is available.':'DEMO VERÄ°SÄ° â€” gerÃ§ek maÃ§ verileri geldiÄŸinde oyuncu sÄ±ralamasÄ± gÃ¶rÃ¼ntÃ¼lenecek.','THREE STEPS. ONE GOAL.':'ÃœÃ‡ ADIM. TEK HEDEF.','CREATE ACCOUNT':'HESAP OLUÅžTUR','Set up your player identity and get ready to compete.':'Oyuncu profilini oluÅŸtur ve rekabete hazÄ±rlan.','FIND YOUR MATCH':'MAÃ‡INI BUL','Join the queue and get matched with players at your level.':'SÄ±raya katÄ±l ve seviyene uygun oyuncularla eÅŸleÅŸ.','CLIMB THE RANKS':'SIRALAMADA YÃœKSEL','Win matches, earn ELO and make your name known.':'MaÃ§larÄ± kazan, ELO kazan ve adÄ±nÄ± duyur.','PLAYER OVERVIEW':'OYUNCU GENEL BAKIÅžI','SIGNED IN':'OTURUM AÃ‡ILDI','WELCOME TO THE ARENA':'ARENAYA HOÅž GELDÄ°N','READY TO COMPETE?':'REKABETE HAZIR MISIN?','Your next match starts with one click. Build your team, enter the queue and climb the ladder.':'Bir sonraki maÃ§Ä±n tek tÄ±kla baÅŸlar. TakÄ±mÄ±nÄ± kur, sÄ±raya gir ve sÄ±ralamada yÃ¼ksel.','FIND A MATCH â†—':'MAÃ‡ BUL â†—','YOUR CURRENT RANK':'MEVCUT RÃœTBEN','UNRANKED':'RÃœTBESÄ°Z','Play placement matches to earn your first ELO.':'Ä°lk ELO puanlarÄ±nÄ± kazanmak iÃ§in yerleÅŸtirme maÃ§larÄ± oyna.','0 / 10 placement matches':'0 / 10 yerleÅŸtirme maÃ§Ä±','RATING':'PUAN','ELO points':'ELO puanÄ±','After first match':'Ä°lk maÃ§tan sonra','MATCHES':'MAÃ‡LAR','Played':'OYNANDI','W / L':'G / M','Win / Loss':'Galibiyet / MaÄŸlubiyet','QUICK PLAY':'HIZLI OYUN','Join the competitive queue and get matched with players.':'RekabetÃ§i sÄ±raya katÄ±l ve oyuncularla eÅŸleÅŸ.','OPEN MATCHMAKING â†—':'EÅžLEÅžTÄ°RMEYÄ° AÃ‡ â†—','YOUR PARTY':'TAKIMIN','NOT IN PARTY':'TAKIMDA DEÄžÄ°L','Invite friends and build your five-player squad.':'ArkadaÅŸlarÄ±nÄ± davet et ve beÅŸ kiÅŸilik takÄ±mÄ±nÄ± kur.','OPEN PARTY':'TAKIMI AÃ‡','Your account is connected. Competitive stats will populate when match and player-result services are connected.':'HesabÄ±n baÄŸlÄ±. Rekabet istatistikleri maÃ§ ve oyuncu sonuÃ§ servisleri baÄŸlandÄ±ÄŸÄ±nda gÃ¶rÃ¼ntÃ¼lenecek.','FIND YOUR NEXT GAME':'SONRAKÄ° OYUNUNU BUL','MATCHMAKING':'EÅžLEÅžTÄ°RME','Choose your queue and prepare to compete.':'SÄ±ranÄ± seÃ§ ve rekabete hazÄ±rlan.','COMPETITIVE MODE':'REKABETÃ‡Ä° MOD','QUEUE AVAILABLE':'SIRA KULLANILABÄ°LÄ°R','STANDARD 5V5':'STANDART 5E5','Two teams. Five players each. Play to win and earn your place on the leaderboard.':'Ä°ki takÄ±m, her takÄ±mda beÅŸ oyuncu. Kazan ve sÄ±ralamada yerini al.','MODE':'MOD','REGION':'BÃ–LGE','EUROPE':'AVRUPA','MAPS':'HARÄ°TALAR','4 MAP POOL':'4 HARÄ°TALIK HAVUZ','JOIN QUEUE â†—':'SIRAYA KATIL â†—','Live matchmaking requires the server-side queue service.':'CanlÄ± eÅŸleÅŸtirme iÃ§in sunucu tarafÄ± sÄ±ra hizmeti gerekir.','MAP VOTE POOL':'HARÄ°TA OYLAMA HAVUZU','4 MAPS':'4 HARÄ°TA','POPULAR CLASSIC':'POPÃœLER KLASÄ°K','TACTICAL':'TAKTÄ°KSEL','CONTROL':'KONTROL','Map voting opens after all 10 players accept the match.':'Harita oylamasÄ± 10 oyuncunun tamamÄ± maÃ§Ä± kabul ettikten sonra aÃ§Ä±lÄ±r.','MATCH FLOW':'MAÃ‡ AKIÅžI','Join queue':'SÄ±raya katÄ±l','10 players accept':'10 oyuncu kabul eder','Map & side vote':'Harita ve taraf oylamasÄ±','Private lobby':'Ã–zel lobi','HOW MATCHMAKING WORKS':'EÅžLEÅžTÄ°RME NASIL Ã‡ALIÅžIR','Find 10 players':'10 oyuncu bul','Confirm match':'MaÃ§Ä± onayla','Play & earn ELO':'Oyna ve ELO kazan','PARTY LOBBY':'TAKIM LOBÄ°SÄ°','Invite friends and queue together. Party members stay on the same team.':'ArkadaÅŸlarÄ±nÄ± davet et ve birlikte sÄ±raya gir. TakÄ±m Ã¼yeleri aynÄ± tarafta kalÄ±r.','SOLO':'TEK','Loading your partyâ€¦':'TakÄ±mÄ±n yÃ¼kleniyorâ€¦','CREATE PARTY':'TAKIM OLUÅžTUR','LEAVE PARTY':'TAKIMDAN AYRIL','Party size limit: 5 players.':'TakÄ±m en fazla 5 oyuncudan oluÅŸabilir.','INVITE A FRIEND':'ARKADAÅž DAVET ET','SEND INVITE':'DAVET GÃ–NDER','No pending invitations.':'Bekleyen davet yok.','SEND':'GÃ–NDER','Join a party to use chat.':'Sohbeti kullanmak iÃ§in bir takÄ±ma katÄ±l.','PLAYER FRIENDS':'OYUNCU ARKADAÅžLARI','Find players, send requests and build your squad.':'OyuncularÄ± bul, arkadaÅŸlÄ±k isteÄŸi gÃ¶nder ve takÄ±mÄ±nÄ± kur.','FIND PLAYERS':'OYUNCU BUL','Search by exact or partial nickname.':'Tam veya kÄ±smi takma adla ara.','FRIEND REQUESTS':'ARKADAÅžLIK Ä°STEKLERÄ°','Loading requestsâ€¦':'Ä°stekler yÃ¼kleniyorâ€¦','YOUR FRIENDS':'ARKADAÅžLARIN','Loading friendsâ€¦':'ArkadaÅŸlar yÃ¼kleniyorâ€¦','GLOBAL RANKINGS':'GENEL SIRALAMA','Top RE:STRIKE competitors.':'En iyi RE:STRIKE oyuncularÄ±.','REFRESH â†»':'YENÄ°LE â†»','COUNTRY':'ÃœLKE','Loading leaderboardâ€¦':'SÄ±ralama yÃ¼kleniyorâ€¦','No ranked players yet.':'HenÃ¼z sÄ±ralanmÄ±ÅŸ oyuncu yok.','Rankings update when player ELO is recorded.':'Oyuncu ELO puanlarÄ± kaydedildiÄŸinde sÄ±ralama gÃ¼ncellenir.','YOUR CURRENT GAME':'MEVCUT MAÃ‡IN','Match room, team details and result verification.':'MaÃ§ odasÄ±, takÄ±m ayrÄ±ntÄ±larÄ± ve sonuÃ§ doÄŸrulamasÄ±.','TEAM LINEUP':'TAKIM KADROSU','5V5':'5E5','COUNTER-TERRORISTS':'ANTI-TERÃ–RÄ°STLER','TERRORISTS':'TERÃ–RÄ°STLER','5 players Â· CT side':'5 oyuncu Â· CT tarafÄ±','5 players Â· T side':'5 oyuncu Â· T tarafÄ±','SCREENSHOT SUBMISSION':'EKRAN GÃ–RÃœNTÃœSÃœ GÃ–NDERÄ°MÄ°','POST-MATCH':'MAÃ‡ SONRASI','After the game, upload the final scoreboard screenshot here. The verification service will compare player names, teams, kills, deaths, ADR and result.':'Oyun bittikten sonra son skor tablosunun ekran gÃ¶rÃ¼ntÃ¼sÃ¼nÃ¼ buraya yÃ¼kle. DoÄŸrulama servisi oyuncu adlarÄ±nÄ±, takÄ±mlarÄ±, Ã¶ldÃ¼rmeleri, Ã¶lÃ¼mleri, ADR ve sonucu karÅŸÄ±laÅŸtÄ±rÄ±r.','ï¼‹ UPLOAD SCOREBOARD SCREENSHOT':'ï¼‹ SKOR TABLOSU EKRAN GÃ–RÃœNTÃœSÃœ YÃœKLE','PNG, JPG or WEBP Â· Match result verification':'PNG, JPG veya WEBP Â· MaÃ§ sonucu doÄŸrulamasÄ±','No screenshots submitted. Automated verification service is not connected yet.':'HenÃ¼z ekran gÃ¶rÃ¼ntÃ¼sÃ¼ gÃ¶nderilmedi. Otomatik doÄŸrulama servisi henÃ¼z baÄŸlÄ± deÄŸil.','RESULT & ELO':'SONUÃ‡ VE ELO','ELO changes only after the match result is verified and finalized once by the server.':'ELO yalnÄ±zca maÃ§ sonucu doÄŸrulanÄ±p sunucu tarafÄ±ndan bir kez kesinleÅŸtirildikten sonra deÄŸiÅŸir.','COMMUNITY TOURNAMENTS':'TOPLULUK TURNUVALARI','TOURNAMENTS COMING SOON':'TURNUVALAR YAKINDA','Upcoming brackets and registrations will appear here.':'YaklaÅŸan turnuva tablolarÄ± ve kayÄ±tlar burada gÃ¶rÃ¼ntÃ¼lenecek.','ACHIEVEMENTS & MEDALS':'BAÅžARIMLAR VE MADALYALAR','NO MEDALS YET':'HENÃœZ MADALYA YOK','Achievements unlock as verified matches are recorded.':'DoÄŸrulanmÄ±ÅŸ maÃ§lar kaydedildikÃ§e baÅŸarÄ±mlar aÃ§Ä±lÄ±r.','GLOBAL CHAT':'GENEL SOHBET','CHAT SERVICE NOT CONNECTED':'SOHBET HÄ°ZMETÄ° BAÄžLI DEÄžÄ°L','Global, party and private match chat will be permission-protected.':'Genel, takÄ±m ve Ã¶zel maÃ§ sohbetleri izinlerle korunacaktÄ±r.','PLAYER SETTINGS':'OYUNCU AYARLARI','English Â· Ð ÑƒÑÑÐºÐ¸Ð¹ Â· TÃ¼rkÃ§e':'Ä°ngilizce Â· RusÃ§a Â· TÃ¼rkÃ§e','Discord authentication and Supabase account security.':'Discord kimlik doÄŸrulamasÄ± ve Supabase hesap gÃ¼venliÄŸi.','ADMIN PANEL':'YÃ–NETÄ°CÄ° PANELÄ°','RESTRICTED AREA':'KISITLI ALAN','Admin access and role permissions must be enforced by server-side policies before this panel is enabled.':'Bu panel etkinleÅŸtirilmeden Ã¶nce yÃ¶netici eriÅŸimi ve rol izinleri sunucu politikalarÄ±yla uygulanmalÄ±dÄ±r.','MATCH HISTORY':'MAÃ‡ GEÃ‡MÄ°ÅžÄ°','Review your previous games and performance.':'Ã–nceki maÃ§larÄ±nÄ± ve performansÄ±nÄ± incele.','NO MATCHES YET':'HENÃœZ MAÃ‡ YOK','Your match history will appear here after your first recorded competitive game.':'Ä°lk rekabetÃ§i maÃ§Ä±n kaydedildikten sonra maÃ§ geÃ§miÅŸin burada gÃ¶rÃ¼necek.','YOUR PROFILE':'PROFÄ°LÄ°N','Your RE:STRIKE account information.':'RE:STRIKE hesap bilgilerin.','ACCOUNT ACTIVE':'HESAP AKTÄ°F','Discord identity will appear after Discord login.':'Discord bilgilerin Discord ile giriÅŸ yaptÄ±ktan sonra gÃ¶rÃ¼ntÃ¼lenir.','Discord username and avatar are loaded from authenticated provider metadata when available.':'Discord kullanÄ±cÄ± adÄ± ve avatarÄ±, mevcut olduÄŸunda doÄŸrulanmÄ±ÅŸ saÄŸlayÄ±cÄ± bilgilerinden yÃ¼klenir.','UNOFFICIAL COMMUNITY PROJECT Â· NOT AFFILIATED WITH FACEIT':'RESMÃŽ OLMAYAN TOPLULUK PROJESÄ° Â· FACEIT Ä°LE BAÄžLANTILI DEÄžÄ°LDÄ°R','Log in to your RE:STRIKE player account.':'RE:STRIKE oyuncu hesabÄ±na giriÅŸ yap.','Create your player account to enter the competitive arena.':'RekabetÃ§i arenaya girmek iÃ§in oyuncu hesabÄ±nÄ± oluÅŸtur.','CONTINUE WITH DISCORD':'DISCORD Ä°LE DEVAM ET','DISCORD ONLY':'YALNIZCA DISCORD','PLAYER NICKNAME':'OYUNCU TAKMA ADI','EMAIL ADDRESS':'E-POSTA ADRESÄ°','PASSWORD':'ÅžÄ°FRE','At least 8 characters':'En az 8 karakter','LOG IN':'GÄ°RÄ°Åž YAP','CREATE ACCOUNT':'HESAP OLUÅžTUR','Your in-game name':'Oyun iÃ§i adÄ±n','you@example.com':'you@example.com','Could not load rankings: ':'SÄ±ralama yÃ¼klenemedi: ','Check profiles table access and ELO columns.':'profiles tablosu eriÅŸimini ve ELO sÃ¼tunlarÄ±nÄ± kontrol et.','Queue service is not connected yet. Match Lobby will appear only after the server confirms all 10 players have accepted.':'SÄ±ra hizmeti henÃ¼z baÄŸlÄ± deÄŸil. MaÃ§ lobisi yalnÄ±zca sunucu 10 oyuncunun tamamÄ±nÄ±n kabul ettiÄŸini doÄŸruladÄ±ÄŸÄ±nda aÃ§Ä±lÄ±r.','No screenshots selected.':'Ekran gÃ¶rÃ¼ntÃ¼sÃ¼ seÃ§ilmedi.','Selected scoreboard screenshot':'SeÃ§ilen skor tablosu ekran gÃ¶rÃ¼ntÃ¼sÃ¼'

    ,
      "NOTIFICATIONS":"BÄ°LDÄ°RÄ°MLER",
      "YOUR UPDATES":"GÃœNCELLEMELERÄ°N",
      "RECENT NOTIFICATIONS":"SON BÄ°LDÄ°RÄ°MLER",
      "Friend requests, party invites and ELO changes.":"ArkadaÅŸlÄ±k istekleri, takÄ±m davetleri ve ELO deÄŸiÅŸiklikleri.",
      "REFRESH â†»":"YENÄ°LE â†»",
      "MARK ALL READ":"TÃœMÃœNÃœ OKUNDU Ä°ÅžARETLE",
      "MARK READ":"OKUNDU Ä°ÅžARETLE",
      "Loading notificationsâ€¦":"Bildirimler yÃ¼kleniyorâ€¦",
      "You have no notifications yet.":"HenÃ¼z bildirimin yok.",
      "A player":"Bir oyuncu",
      " sent you a friend request.":" sana arkadaÅŸlÄ±k isteÄŸi gÃ¶nderdi.",
      " accepted your friend request.":" arkadaÅŸlÄ±k isteÄŸini kabul etti.",
      " invited you to a party.":" seni takÄ±ma davet etti.",
      "A match is ready. Open matchmaking to respond.":"MaÃ§ hazÄ±r. YanÄ±t vermek iÃ§in eÅŸleÅŸtirmeyi aÃ§.",
      "Your match result has been confirmed.":"MaÃ§ sonucun onaylandÄ±.",
      "Your ELO changed by ":"ELO puanÄ±n ÅŸu kadar deÄŸiÅŸti: ",
      " total).":", toplam).",
      "PLAYER":"OYUNCU",
      "OVERVIEW":"GENEL BAKIÅž",
      "READY TO COMPETE?":"REKABETE HAZIR MISIN?",
      "QUICK PLAY":"HIZLI OYUN",
      "RATING":"PUAN",
      "WIN RATE":"KAZANMA ORANI",
      "MATCHES":"MAÃ‡LAR",
      "ELO points":"ELO puanÄ±",
      "YOUR PARTY":"TAKIMIN",
      "ADMIN PANEL":"YÃ–NETÄ°CÄ° PANELÄ°",
      "STAFF TOOLS":"EKÄ°P ARAÃ‡LARI",
      "MEMBER LIST":"ÃœYE LÄ°STESÄ°",
      "Search nickname or Player ID":"Takma ad veya Oyuncu ID ara"
    }
  };
  const originalTextNodes=new WeakMap();
  const originalAttributes=new WeakMap();
  const originalElementText=new WeakMap();
  function applyLanguage(lang){
    const dict=languageDictionaries[lang]||{};
    const translateText=(value)=>{
      const raw=value;
      const trimmed=raw.trim();
      if(!trimmed)return raw;
      if(dict[raw])return dict[raw];
      if(dict[trimmed])return raw.replace(trimmed,dict[trimmed]);
      // Translate dynamic phrases while preserving player names, counts and error details.
      let partial=raw;
      Object.keys(dict).filter(k=>k.length>=6&&(k.endsWith(' ')||k.startsWith(' '))).sort((a,b)=>b.length-a.length).forEach(k=>{if(partial.includes(k))partial=partial.split(k).join(dict[k]);});
      if(partial!==raw)return partial;
      // Translate simple dynamic count/status strings without disturbing numbers.
      if(lang==='ru'&&/^Showing \d+ registered members\.$/.test(trimmed))return trimmed.replace(/^Showing (\d+) registered members\.$/,'Показано $1 зарегистрированных участников.');
      if(lang==='tr'&&/^Showing \d+ registered members\.$/.test(trimmed))return trimmed.replace(/^Showing (\d+) registered members\.$/,'$1 kayıtlı üye gösteriliyor.');
      return raw;
    };
    const walk=()=>{
      // Capture the original UI labels before translating text nodes. WeakMap is used
      // for DOM elements; attributes use Map because their keys are element/attribute pairs.
      document.querySelectorAll('h1,h2,h3,.eyebrow,button,a,th,label').forEach(el=>{
        if(!originalElementText.has(el))originalElementText.set(el,el.textContent.replace(/\s+/g,' ').trim());
      });
      const walker=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
      const nodes=[];while(walker.nextNode())nodes.push(walker.currentNode);
      nodes.forEach(node=>{if(!originalTextNodes.has(node))originalTextNodes.set(node,node.nodeValue);const translated=translateText(originalTextNodes.get(node));if(node.nodeValue!==translated)node.nodeValue=translated;});
      // Headings often split their English phrase across nested <em> tags; translate the full phrase.
      document.querySelectorAll('h1,h2,h3,.eyebrow,button,a,th,label').forEach(el=>{
        const source=originalElementText.get(el), translated=dict[source];
        if(translated && el.children.length===0 && el.textContent.trim()!==translated)el.textContent=translated;
      });
      document.querySelectorAll('input[placeholder],textarea[placeholder]').forEach(el=>{if(!originalAttributes.has(el))originalAttributes.set(el+'|placeholder',el.getAttribute('placeholder'));const key=originalAttributes.get(el+'|placeholder');if(key)el.setAttribute('placeholder',dict[key]||key);});
      document.querySelectorAll('[aria-label], [title], img[alt]').forEach(el=>['aria-label','title','alt'].forEach(attr=>{if(!el.hasAttribute(attr))return;let attrs=originalAttributes.get(el);if(!attrs){attrs={};originalAttributes.set(el,attrs);}if(!(attr in attrs))attrs[attr]=el.getAttribute(attr);const key=attrs[attr];if(key)el.setAttribute(attr,dict[key]||key);}));
      const pageTitle=document.querySelector('title');if(pageTitle){let attrs=originalAttributes.get(pageTitle);if(!attrs){attrs={};originalAttributes.set(pageTitle,attrs);}if(!('text' in attrs))attrs.text=pageTitle.textContent;const key=attrs.text;pageTitle.textContent=dict[key]||key;}
    };
    walk();
  }
  const languageSelect=$('#languageSelect');
  if(languageSelect){
    const savedLanguage=localStorage.getItem('rs-faceit-language')||'en';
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
      localStorage.setItem('rs-faceit-language',lang);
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
