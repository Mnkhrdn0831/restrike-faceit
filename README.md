<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="theme-color" content="#090a0d" />
  <meta name="description" content="RE:STRIKE — community competitive arena. Queue up, compete, and climb the ranks." />
  <title>RS-FACEIT — Competitive Arena</title>

  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800;900&family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="styles.css" />
</head>
<body>
  <div class="ambient ambient-one"></div>
  <div class="ambient ambient-two"></div>

  <header class="topbar">
    <a class="brand" href="#home" aria-label="RE STRIKE home">
      <span class="brand-mark">R<span>:</span></span>
      <span>RS-FACEIT</span>
    </a>

    <button class="mobile-menu" id="mobileMenu" type="button" aria-label="Toggle navigation" aria-controls="mainNav" aria-expanded="false">☰</button>

    <nav id="mainNav">
      <a class="active" href="#home">HOME</a>
      <a href="#leaderboard">LEADERBOARD</a>
      <a href="#how">HOW TO PLAY</a>
    </nav>

    <div class="top-actions"><label class="language-picker" aria-label="Language"><span>LANG</span><select id="languageSelect"><option value="en">🇬🇧 EN</option><option value="ru">🇷🇺 RU</option><option value="tr">🇹🇷 TR</option></select></label>
      <button class="btn btn-ghost" type="button" data-open-auth="login">LOG IN</button>
      <button class="btn btn-primary" type="button" data-open-auth="register">PLAY NOW <span>↗</span></button>
    </div>
  </header>

  <main id="home">
    <section class="hero">
      <div class="hero-copy">
        <div class="eyebrow"><i></i> THE COMPETITIVE ARENA FOR RE:STRIKE</div>
        <h1>PROVE<br>YOUR <em>SKILL.</em></h1>
        <p>Queue up. Face the best. Climb the ranks.<br>Every match is a chance to make your mark.</p>

        <div class="hero-actions">
          <button class="btn btn-primary btn-large" type="button" data-open-auth="register">START PLAYING <span>↗</span></button>
          <a class="text-link" href="#leaderboard">VIEW RANKINGS <span>→</span></a>
        </div>

        <div class="hero-stats">
          <div><strong>5v5</strong><small>COMPETITIVE</small></div>
          <div><strong>24/7</strong><small>QUEUE ACCESS</small></div>
          <div><strong>ELO</strong><small>RANKED SYSTEM</small></div>
        </div>
      </div>

      <div class="hero-visual">
        <div class="visual-grid"></div>
        <div class="arena-label"><span class="live-dot"></span> ARENA // ONLINE</div>
        <div class="hero-emblem">R<span>:</span>S</div>
        <div class="visual-bottom">
          <span>RE:STRIKE ARENA</span>
          <span>01 — COMPETITIVE</span>
        </div>
      </div>

      <div class="hero-index">01 <span>/</span> 03</div>
    </section>

    <section class="section leaderboard" id="leaderboard">
      <div class="section-head">
        <div>
          <div class="eyebrow">THE CLIMB STARTS HERE</div>
          <h2>TOP <em>PLAYERS</em></h2>
        </div>
        <a class="text-link" href="#leaderboard">FULL LEADERBOARD ↗</a>
      </div>

      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>RANK</th>
              <th>PLAYER</th>
              <th>WINS</th>
              <th>WIN RATE</th>
              <th>ELO</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><span class="rank rank-gold">01</span></td>
              <td><span class="avatar">V</span><b>VEXOR</b><small class="country">EU</small></td>
              <td>128</td><td>78%</td><td class="elo">2,480</td>
            </tr>
            <tr>
              <td><span class="rank rank-silver">02</span></td>
              <td><span class="avatar avatar-two">N</span><b>N0VAA</b><small class="country">EU</small></td>
              <td>116</td><td>74%</td><td class="elo">2,365</td>
            </tr>
            <tr>
              <td><span class="rank rank-bronze">03</span></td>
              <td><span class="avatar avatar-three">K</span><b>KRYPT</b><small class="country">EU</small></td>
              <td>103</td><td>71%</td><td class="elo">2,290</td>
            </tr>
            <tr>
              <td><span class="rank">04</span></td>
              <td><span class="avatar avatar-four">R</span><b>RAVEN</b><small class="country">EU</small></td>
              <td>97</td><td>69%</td><td class="elo">2,210</td>
            </tr>
            <tr>
              <td><span class="rank">05</span></td>
              <td><span class="avatar avatar-five">Z</span><b>Z3RO</b><small class="country">EU</small></td>
              <td>91</td><td>67%</td><td class="elo">2,175</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p class="demo-note">DEMO DATA — live player rankings will appear when real match data is available.</p>
    </section>

    <section class="section steps" id="how">
      <div class="eyebrow">YOUR NEXT MATCH IS WAITING</div>
      <h2>THREE STEPS.<br><em>ONE GOAL.</em></h2>

      <div class="step-grid">
        <article>
          <span>01</span>
          <h3>CREATE ACCOUNT</h3>
          <p>Set up your player identity and get ready to compete.</p>
        </article>
        <article>
          <span>02</span>
          <h3>FIND YOUR MATCH</h3>
          <p>Join the queue and get matched with players at your level.</p>
        </article>
        <article>
          <span>03</span>
          <h3>CLIMB THE RANKS</h3>
          <p>Win matches, earn ELO and make your name known.</p>
        </article>
      </div>
    </section>
  </main>


  <main id="dashboard" class="dashboard-shell" hidden>
    <div class="dash-sidebar-backdrop" id="dashSidebarBackdrop" aria-hidden="true"></div><aside class="dash-sidebar" id="dashSidebar" aria-label="Player navigation">
      <div class="dash-user">
        <div class="dash-avatar" id="dashAvatar">R</div>
        <div><strong id="dashNickname">PLAYER</strong><small>RS-FACEIT MEMBER</small></div>
      </div>
      <div class="dash-nav-label">COMPETE</div>
      <button class="dash-nav active" data-dash-view="overview"><span>▦</span> Overview</button>
      <button class="dash-nav" data-dash-view="play"><span>⚔</span> Play 5v5</button>
      <button class="dash-nav" data-dash-view="lobby" id="matchLobbyNav" hidden><span>▣</span> Match Lobby</button>
      <button class="dash-nav" data-dash-view="party"><span>♟</span> Party / Lobby</button>
      <button class="dash-nav" data-dash-view="friends"><span>♧</span> Friends</button>
      <button class="dash-nav notification-nav" data-dash-view="notifications"><span>♢</span> Notifications <b id="notificationBadge" class="notification-badge" hidden>0</b></button>
      <div class="dash-nav-label">YOUR PROGRESS</div>
      <button class="dash-nav" data-dash-view="ranking"><span>♛</span> Rankings</button>
      <button class="dash-nav" data-dash-view="matches"><span>◷</span> Match history</button>
      <button class="dash-nav" data-dash-view="profile"><span>◎</span> Profile</button>
      <div class="dash-nav-label">COMMUNITY</div>
      <button class="dash-nav" data-dash-view="tournaments"><span>♜</span> Tournaments</button>
      <button class="dash-nav" data-dash-view="achievements"><span>✦</span> Achievements</button>
      <button class="dash-nav" data-dash-view="chat"><span>▤</span> Chat</button>
      <button class="dash-nav" data-dash-view="settings"><span>⚙</span> Settings</button>
      <button class="dash-nav" data-dash-view="admin"><span>⬡</span> Admin Panel</button>
      <div class="dash-sidebar-bottom">
        <span class="online-indicator"></span> SYSTEM ONLINE
        <button id="dashLogout" class="dash-logout">LOG OUT ↗</button>
      </div>
    </aside>

    <section class="dash-main">
      <div class="dash-topline"><button class="dash-menu-toggle" id="dashMenuToggle" type="button" aria-label="Open player menu" aria-controls="dashSidebar" aria-expanded="false">☰</button>
        <div><span class="eyebrow"><i></i> RS-FACEIT COMPETITIVE</span><h1 id="dashPageTitle">PLAYER OVERVIEW</h1></div>
        <div class="dash-top-user"><span class="online-indicator"></span><span id="dashEmail">SIGNED IN</span></div>
      </div>

      <section class="dash-view overview-view" data-view="overview">
        <div class="dash-welcome">
          <div><p class="dash-kicker">YOUR COMPETITIVE HUB</p><h2>READY TO <em>COMPETE?</em></h2><p>Find your five. Enter the arena. Win your matches. Build your rank and make every round count.</p>
            <button class="btn btn-primary btn-large" data-go-view="play">PLAY 5V5 NOW ↗</button>
          </div>
          <div class="dash-rank-card"><span>YOUR CURRENT RANK</span><strong>UNRANKED</strong><small>Play placement matches to earn your first ELO.</small><div class="rank-progress"><i></i></div><small>0 / 10 placement matches</small></div>
        </div>
        <div class="dash-stat-grid">
          <article><span>RATING</span><strong>—</strong><small>ELO points</small></article>
          <article><span>WIN RATE</span><strong>—</strong><small>After first match</small></article>
          <article><span>MATCHES</span><strong>0</strong><small>Played</small></article>
          <article><span>W / L</span><strong>0 / 0</strong><small>Win / Loss</small></article>
        </div>
        <div class="dash-columns">
          <article class="dash-panel"><div class="dash-panel-head"><h3>QUICK PLAY</h3><span class="tag-live">5V5</span></div><p>Join the competitive queue and get matched with players.</p><button class="btn btn-primary" data-go-view="play">OPEN MATCHMAKING ↗</button></article>
          <article class="dash-panel"><div class="dash-panel-head"><h3>YOUR PARTY</h3><span class="tag-muted">NOT IN PARTY</span></div><p>Invite friends and build your five-player squad.</p><button class="btn btn-ghost" data-go-view="party">OPEN PARTY</button></article>
        </div>
        <p class="dash-note">Your account is connected. Competitive stats will populate when match and player-result services are connected.</p>
      </section>

      <section class="dash-view" data-view="play" hidden>
        <div class="dash-section-intro"><span class="eyebrow">FIND YOUR NEXT GAME</span><h2>COMPETITIVE <em>MATCHMAKING</em></h2><p>Choose your queue and prepare to compete.</p></div>
        <div class="queue-card">
          <div class="queue-art"><span>RE:</span><strong>5V5</strong><small>COMPETITIVE MODE</small></div>
          <div class="queue-info"><span class="tag-live">● QUEUE AVAILABLE</span><h3>STANDARD 5V5</h3><p>Two teams. Five players each. Play to win and earn your place on the leaderboard.</p><div class="queue-meta"><span>MODE <b>5 vs 5</b></span><span>REGION <b>EUROPE</b></span><span>MAPS <b>4 MAP POOL</b></span></div><button id="queueButton" class="btn btn-primary btn-large">JOIN QUEUE ↗</button><p id="queueMessage" class="queue-message" aria-live="polite">Live matchmaking requires the server-side queue service.</p></div>
        </div>
        <div class="dash-panel map-vote-panel"><div class="dash-panel-head"><h3>MAP VOTE POOL</h3><span class="tag-muted">4 MAPS</span></div><div class="map-grid">
          <button class="map-choice" data-map="Dust 2"><img src="https://placehold.co/640x360/17131c/ff8bc7?text=DUST+2" alt="Dust 2 map preview"><strong>DUST 2</strong><small>POPULAR CLASSIC</small></button>
          <button class="map-choice" data-map="Mirage"><img src="https://placehold.co/640x360/17131c/ff8bc7?text=MIRAGE" alt="Mirage map preview"><strong>MIRAGE</strong><small>TACTICAL</small></button>
          <button class="map-choice" data-map="Anubis"><img src="https://placehold.co/640x360/17131c/ff8bc7?text=ANUBIS" alt="Anubis map preview"><strong>ANUBIS</strong><small>CONTROL</small></button>
          <button class="map-choice" data-map="Cobblestone"><img src="https://placehold.co/640x360/17131c/ff8bc7?text=COBBLESTONE" alt="Cobblestone map preview"><strong>COBBLESTONE</strong><small>CLASSIC</small></button>
        </div><p id="mapVoteMessage" class="dash-note">Map voting opens after all 10 players accept the match.</p></div>
        <div class="dash-panel"><h3>MATCH FLOW</h3><div class="mini-steps"><span><b>01</b> Join queue</span><span><b>02</b> 10 players accept</span><span><b>03</b> Map & side vote</span><span><b>04</b> Private lobby</span></div></div>
        <div class="dash-panel"><h3>HOW MATCHMAKING WORKS</h3><div class="mini-steps"><span><b>01</b> Join queue</span><span><b>02</b> Find 10 players</span><span><b>03</b> Confirm match</span><span><b>04</b> Play & earn ELO</span></div></div>
      </section>

      <section class="dash-view" data-view="party" hidden>
        <div class="dash-section-intro"><span class="eyebrow">PLAY TOGETHER</span><h2>PARTY <em>LOBBY</em></h2><p>Invite friends and queue together. Party members stay on the same team.</p></div>
        <div class="social-grid">
          <div class="dash-panel">
            <div class="dash-panel-head"><h3>YOUR PARTY</h3><span class="tag-muted" id="partyStatus">SOLO</span></div>
            <div class="party-slots" id="partySlots"><div class="party-slot"><b>01</b><span>Loading your party…</span><em>—</em></div></div>
            <div class="social-actions"><button class="btn btn-primary" id="createPartyButton">CREATE PARTY</button><button class="btn btn-ghost" id="leavePartyButton" hidden>LEAVE PARTY</button></div>
            <p class="dash-note" id="partyMessage" aria-live="polite">Party size limit: 5 players.</p>
          </div>
          <div class="dash-panel">
            <h3>INVITE A FRIEND</h3><form id="partyInviteForm" class="social-form"><input id="partyInviteName" placeholder="Search by player nickname" autocomplete="off"><button class="btn btn-primary" type="submit">SEND INVITE</button></form>
            <div class="social-subhead">PENDING PARTY INVITES</div><div id="partyInvitesList" class="social-list"><p class="dash-note">No pending invitations.</p></div>
          </div>
          <div class="dash-panel social-chat-panel"><h3>PARTY CHAT</h3><div id="partyChatMessages" class="social-chat"><p class="dash-note">Join a party to use chat.</p></div><form id="partyChatForm" class="social-form"><input id="partyChatInput" maxlength="1000" placeholder="Write a message…"><button class="btn btn-primary" type="submit">SEND</button></form></div>
        </div>
      </section>

      <section class="dash-view" data-view="friends" hidden>
        <div class="dash-section-intro"><span class="eyebrow">YOUR COMMUNITY</span><h2>PLAYER <em>FRIENDS</em></h2><p>Find players, send requests and build your squad.</p></div>
        <div class="social-grid">
          <div class="dash-panel"><h3>FIND PLAYERS</h3><form id="friendSearchForm" class="social-form"><input id="friendSearchInput" placeholder="Enter player nickname" autocomplete="off"><button class="btn btn-primary" type="submit">SEARCH</button></form><div id="friendSearchResults" class="social-list"><p class="dash-note">Search by exact or partial nickname.</p></div></div>
          <div class="dash-panel"><h3>FRIEND REQUESTS</h3><div id="friendRequestsList" class="social-list"><p class="dash-note">Loading requests…</p></div></div>
          <div class="dash-panel"><h3>YOUR FRIENDS</h3><div id="friendsList" class="social-list"><p class="dash-note">Loading friends…</p></div></div>
        </div>
      </section>

      <section class="dash-view" data-view="notifications" hidden>
        <div class="dash-section-intro"><span class="eyebrow">YOUR UPDATES</span><h2>NOTIFICATIONS</h2><p>Friend requests, party invites and ELO changes.</p></div>
        <div class="dash-panel">
          <div class="dash-panel-head"><h3>RECENT NOTIFICATIONS</h3><div class="notification-actions"><button class="btn btn-ghost social-small" id="refreshNotifications" type="button">REFRESH ↻</button><button class="btn btn-primary social-small" id="markAllNotificationsRead" type="button">MARK ALL READ</button></div></div>
          <p class="dash-note" id="notificationsMessage" aria-live="polite">Loading notifications…</p>
          <div id="notificationsList" class="social-list notification-list"></div>
        </div>
      </section>

      <section class="dash-view" data-view="ranking" hidden>
        <div class="dash-section-intro"><span class="eyebrow">THE CLIMB STARTS HERE</span><h2>GLOBAL <em>RANKINGS</em></h2><p>Top RE:STRIKE competitors.</p></div>
        <div class="dash-panel leaderboard-panel">
          <div class="leaderboard-toolbar"><span>TOP PLAYERS</span><button class="btn btn-ghost social-small" id="refreshLeaderboard" type="button">REFRESH ↻</button></div>
          <div id="leaderboardMessage" class="dash-note" aria-live="polite">Loading global rankings…</div>
          <div class="leaderboard-table-wrap">
            <table class="leaderboard-table">
              <thead><tr><th>#</th><th>PLAYER</th><th>RANK</th><th>ELO</th><th>COUNTRY</th></tr></thead>
              <tbody id="leaderboardRows"><tr><td colspan="5">Loading leaderboard…</td></tr></tbody>
            </table>
          </div>
        </div>
      </section>

      <section class="dash-view" data-view="lobby" hidden aria-live="polite">
        <div class="dash-section-intro"><span class="eyebrow">YOUR CURRENT GAME</span><h2>MATCH <em>LOBBY</em></h2><p>Match room, team details and result verification.</p></div>
        <div class="dash-panel"><div class="dash-panel-head"><h3>TEAM LINEUP</h3><span class="tag-muted">5V5</span></div><div class="lobby-teams"><div class="lobby-team ct-team"><h3>COUNTER-TERRORISTS</h3><p>5 players · CT side</p><div class="lobby-player">Player 1 <b>READY</b></div><div class="lobby-player">Player 2 <b>READY</b></div><div class="lobby-player">Player 3 <b>READY</b></div><div class="lobby-player">Player 4 <b>READY</b></div><div class="lobby-player">Player 5 <b>READY</b></div></div><div class="lobby-team t-team"><h3>TERRORISTS</h3><p>5 players · T side</p><div class="lobby-player">Player 6 <b>READY</b></div><div class="lobby-player">Player 7 <b>READY</b></div><div class="lobby-player">Player 8 <b>READY</b></div><div class="lobby-player">Player 9 <b>READY</b></div><div class="lobby-player">Player 10 <b>READY</b></div></div></div></div>
        <div class="dash-panel screenshot-panel"><div class="dash-panel-head"><h3>SCREENSHOT SUBMISSION</h3><span class="tag-muted">POST-MATCH</span></div><p>After the game, upload the final scoreboard screenshot here. The verification service will compare player names, teams, kills, deaths, ADR and result.</p><label class="upload-drop" for="scoreboardUpload"><strong>＋ UPLOAD SCOREBOARD SCREENSHOT</strong><small>PNG, JPG or WEBP · Match result verification</small><input id="scoreboardUpload" type="file" accept="image/png,image/jpeg,image/webp" multiple hidden></label><div id="screenshotPreview" class="screenshot-preview"></div><p class="dash-note" id="verificationStatus">No screenshots submitted. Automated verification service is not connected yet.</p></div>
        <div class="dash-panel"><h3>RESULT & ELO</h3><p class="dash-note">ELO changes only after the match result is verified and finalized once by the server.</p></div>
      </section>
      <section class="dash-view" data-view="tournaments" hidden><div class="dash-section-intro"><span class="eyebrow">COMPETE TOGETHER</span><h2>COMMUNITY <em>TOURNAMENTS</em></h2></div><div class="dash-panel ranking-empty"><strong>TOURNAMENTS COMING SOON</strong><p>Upcoming brackets and registrations will appear here.</p></div></section>
      <section class="dash-view" data-view="achievements" hidden><div class="dash-section-intro"><span class="eyebrow">YOUR MILESTONES</span><h2>ACHIEVEMENTS & <em>MEDALS</em></h2></div><div class="dash-panel ranking-empty"><strong>NO MEDALS YET</strong><p>Achievements unlock as verified matches are recorded.</p></div></section>
      <section class="dash-view" data-view="chat" hidden><div class="dash-section-intro"><span class="eyebrow">COMMUNITY</span><h2>GLOBAL <em>CHAT</em></h2></div><div class="dash-panel ranking-empty"><strong>CHAT SERVICE NOT CONNECTED</strong><p>Global, party and private match chat will be permission-protected.</p></div></section>
      <section class="dash-view" data-view="settings" hidden><div class="dash-section-intro"><span class="eyebrow">ACCOUNT</span><h2>PLAYER <em>SETTINGS</em></h2></div><div class="dash-panel"><h3>LANGUAGE</h3><p class="dash-note">English · Русский · Türkçe</p><h3>ACCOUNT SECURITY</h3><p class="dash-note">Discord authentication and Supabase account security.</p></div></section>
      <section class="dash-view" data-view="admin" hidden>
        <div class="dash-section-intro"><span class="eyebrow">STAFF TOOLS</span><h2>ADMIN <em>PANEL</em></h2><p>Manage registered members and community roles.</p></div>
        <div class="dash-panel"><div class="dash-panel-head"><h3>MEMBER LIST</h3><span class="tag-muted" id="memberCount">— MEMBERS</span></div>
          <form id="memberSearchForm" class="social-form"><input id="memberSearchInput" placeholder="Search nickname or Player ID" autocomplete="off"><button class="btn btn-primary" type="submit">SEARCH</button></form>
          <p class="dash-note" id="memberListMessage" aria-live="polite">Loading members…</p><div id="memberList" class="social-list"></div>
        </div>
      </section>

      <section class="dash-view" data-view="matches" hidden>
        <div class="dash-section-intro"><span class="eyebrow">YOUR COMPETITIVE RECORD</span><h2>MATCH <em>HISTORY</em></h2><p>Review your previous games and performance.</p></div>
        <div class="dash-panel"><div class="ranking-empty"><strong>NO MATCHES YET</strong><p>Your match history will appear here after your first recorded competitive game.</p></div></div>
      </section>

      <section class="dash-view" data-view="profile" hidden>
        <div class="dash-section-intro"><span class="eyebrow">PLAYER IDENTITY</span><h2>YOUR <em>PROFILE</em></h2><p>Your RE:STRIKE account information.</p></div>
        <div class="dash-panel profile-panel"><div class="dash-avatar profile-avatar" id="profileAvatar">R</div><div class="profile-identity"><span class="tag-live">ACCOUNT ACTIVE</span><h3 id="profileNickname">PLAYER</h3><div id="profileRoleBadge" class="role-badge role-member"><span class="role-badge-icon">✓</span><span>MEMBER</span></div><p id="profileEmail">—</p><p id="discordIdentity" class="dash-note">Discord identity will appear after Discord login.</p><small>Discord username and avatar are loaded from authenticated provider metadata when available.</small></div></div>
        <div class="dash-panel edit-profile-panel"><div class="dash-panel-head"><h3>EDIT FACEIT PROFILE</h3><span class="tag-muted">PUBLIC PLAYER NAME</span></div><form id="editProfileForm" class="profile-edit-form"><label>FACEIT NAME<input id="faceitNameInput" name="faceitName" minlength="3" maxlength="16" pattern="[A-Za-z0-9_]+" autocomplete="off" placeholder="Choose a unique name" required></label><label>DISPLAY NAME<input id="displayNameInput" name="displayName" minlength="2" maxlength="24" autocomplete="nickname" placeholder="Your display name" required></label><button class="btn btn-primary" type="submit" id="saveProfileButton">SAVE PROFILE</button></form><p id="profileEditMessage" class="dash-note" aria-live="polite">Your Discord login stays connected. You can change your public FACEIT name here.</p></div>
      </section>
    </section>
  </main>

  <footer>
    <a class="brand" href="#home">
      <span class="brand-mark">R<span>:</span></span>
      <span>RS-FACEIT</span>
    </a>
    <span>UNOFFICIAL COMMUNITY PROJECT · NOT AFFILIATED WITH FACEIT</span>
    <span>© 2026 RS-FACEIT</span>
  </footer>

  <div class="modal-backdrop" id="authModal" hidden>
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
      <button class="modal-close" id="closeModal" type="button" aria-label="Close">×</button>
      <div class="eyebrow">ENTER THE ARENA</div>
      <h2 id="modalTitle">CREATE YOUR <em>ACCOUNT.</em></h2>
      <p class="modal-copy">Create your player account to enter the competitive arena.</p>

      <button class="btn btn-ghost btn-large discord-auth-button" id="discordLoginButton" type="button">CONTINUE WITH DISCORD</button>
      <div class="auth-divider" hidden><span>DISCORD ONLY</span></div>
      <form id="authForm" hidden>
        <label>
          PLAYER NICKNAME
          <input required minlength="3" maxlength="20" placeholder="Your in-game name" autocomplete="nickname">
        </label>
        <label>
          EMAIL ADDRESS
          <input required type="email" placeholder="you@example.com" autocomplete="email">
        </label>
        <label>
          PASSWORD
          <input required type="password" minlength="8" placeholder="At least 8 characters" autocomplete="new-password">
        </label>
        <button class="btn btn-primary btn-large" type="submit">CREATE ACCOUNT <span>↗</span></button>
      </form>

      <p class="form-message" id="formMessage" aria-live="polite"></p>
    </section>
  </div>

  <!-- Load Supabase before app.js. Keep this order. -->
  <script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2"></script>
  <script src="app.js"></script>
</body>
</html>
