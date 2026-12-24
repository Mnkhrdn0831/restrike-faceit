/* RE:STRIKE — Supabase Auth (browser client)
   Uses the public publishable key only. Never put a service_role key in browser code. */
(() => {
  'use strict';

  const SUPABASE_URL = 'https://ovltyxxpmheapiuxmqcn.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_4HrPgBUiHO7u8gvO8jqTaw_WMQEQICE';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
  const modal = $('#authModal');
  const form = $('#authForm');
  const message = $('#formMessage');
  const title = $('#modalTitle');
  const copy = $('.modal-copy');
  const closeButton = $('#closeModal');
  const forgotPassword = $('#forgotPassword');
  const mobileMenu = $('#mobileMenu');
  const mainNav = $('#mainNav');

  if (!modal || !form || !message || !title || !closeButton) {
    console.error('RE:STRIKE: required auth elements are missing from index.html.');
    return;
  }

  const nicknameInput = $('input[placeholder="Your in-game name"]', form) || $('input[name="nickname"]', form) || $('input[autocomplete="nickname"]', form);
  const emailInput = $('input[type="email"]', form);
  const passwordInput = $('input[type="password"]', form);
  const submitButton = $('button[type="submit"]', form);
  if (!emailInput || !passwordInput || !submitButton) {
    console.error('RE:STRIKE: email, password, or submit field is missing.');
    return;
  }

  let supabaseClient = null;
  let authMode = 'register';

  function setMessage(text, isError = false) {
    message.textContent = text;
    message.style.color = isError ? '#ff6b6b' : '';
  }

  function getNicknameLabel() {
    return nicknameInput?.closest('label') || null;
  }

  function setMode(mode) {
    authMode = mode === 'login' ? 'login' : 'register';
    const login = authMode === 'login';
    modal.hidden = false;
    title.innerHTML = login ? 'WELCOME <em>BACK.</em>' : 'CREATE YOUR <em>ACCOUNT.</em>';
    if (copy) copy.textContent = login
      ? 'Log in to your RE:STRIKE player account.'
      : 'Create your player account to enter the competitive arena.';
    const nicknameLabel = getNicknameLabel();
    if (nicknameLabel) nicknameLabel.hidden = login;
    if (nicknameInput) nicknameInput.required = !login;
    submitButton.innerHTML = login ? 'LOG IN <span>↗</span>' : 'CREATE ACCOUNT <span>↗</span>';
    if (forgotPassword) forgotPassword.hidden = !login;
    setMessage('');
    form.reset();
    (login ? emailInput : nicknameInput || emailInput).focus();
  }

  function closeModal() { modal.hidden = true; }

  function showAuthButtons(session) {
    const signedIn = Boolean(session?.user);
    $$('[data-open-auth="login"]').forEach(button => {
      button.textContent = signedIn ? 'ACCOUNT' : 'LOG IN';
      button.dataset.openAuth = signedIn ? 'account' : 'login';
    });
    $$('[data-open-auth="register"]').forEach(button => {
      if (signedIn) button.textContent = 'SIGNED IN';
    });
  }

  function openAccount() {
    if (!supabaseClient) return;
    supabaseClient.auth.getUser().then(({ data, error }) => {
      if (error) return setMessage(error.message, true);
      const user = data.user;
      if (!user) return setMode('login');
      setMode('login');
      setMessage(`Signed in as ${user.email || 'your account'}.`);
      modal.hidden = false;
      submitButton.textContent = 'LOG OUT';
      submitButton.onclick = async event => {
        event.preventDefault();
        submitButton.disabled = true;
        const { error: signOutError } = await supabaseClient.auth.signOut();
        submitButton.disabled = false;
        submitButton.onclick = null;
        if (signOutError) return setMessage(signOutError.message, true);
        setMessage('You have been logged out.');
        showAuthButtons(null);
        setTimeout(closeModal, 700);
      };
    });
  }

  // Supabase CDN must be loaded before app.js in index.html.
  if (!window.supabase?.createClient) {
    setMessage('Supabase library did not load. Check the Supabase CDN script in index.html and refresh.', true);
    console.error('RE:STRIKE: window.supabase is unavailable.');
  } else {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
    });

    supabaseClient.auth.getSession().then(({ data, error }) => {
      if (error) console.error('RE:STRIKE session check:', error.message);
      showAuthButtons(data?.session);
    });

    supabaseClient.auth.onAuthStateChange((_event, session) => showAuthButtons(session));
  }

  $$('[data-open-auth]').forEach(button => {
    button.addEventListener('click', () => {
      if (mainNav) { mainNav.classList.remove('open'); mobileMenu?.setAttribute('aria-expanded', 'false'); }
      if (button.dataset.openAuth === 'account') openAccount();
      else if (button.dataset.openAuth !== 'account') setMode(button.dataset.openAuth);
    });
  });

  closeButton.addEventListener('click', closeModal);
  modal.addEventListener('click', event => { if (event.target === modal) closeModal(); });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !modal.hidden) closeModal(); });

  if (forgotPassword) {
    forgotPassword.addEventListener('click', async () => {
      if (!supabaseClient) return setMessage('Supabase холболт ачаалагдсангүй. Refresh хийгээд дахин оролдоно уу.', true);
      const email = emailInput.value.trim();
      if (!email) { setMessage('Нууц үг сэргээх имэйл хаягаа эхлээд оруулна уу.', true); emailInput.focus(); return; }
      forgotPassword.disabled = true;
      setMessage('Password reset email илгээж байна…');
      try {
        const { error } = await supabaseClient.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin });
        if (error) throw error;
        setMessage('Нууц үг сэргээх холбоосыг имэйл рүү илгээлээ. Inbox болон Spam хавтсаа шалгана уу.');
      } catch (error) { setMessage(error.message || 'Password reset илгээж чадсангүй.', true); }
      finally { forgotPassword.disabled = false; }
    });
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!supabaseClient) {
      setMessage('Supabase холболт ачаалагдсангүй. Хуудсаа refresh хийгээд дахин оролдоно уу.', true);
      return;
    }
    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const nickname = nicknameInput?.value.trim() || '';
    if (authMode === 'register' && nickname.length < 3) {
      setMessage('Nickname must be at least 3 characters.', true);
      nicknameInput?.focus();
      return;
    }

    submitButton.disabled = true;
    submitButton.textContent = authMode === 'login' ? 'LOGGING IN…' : 'CREATING ACCOUNT…';
    setMessage('Connecting securely to Supabase…');

    try {
      if (authMode === 'register') {
        const { data, error } = await supabaseClient.auth.signUp({
          email,
          password,
          options: { data: { nickname, username: nickname, display_name: nickname } }
        });
        if (error) throw error;
        if (data.session) {
          setMessage('Account created successfully. You are now signed in.');
          showAuthButtons(data.session);
        } else {
          setMessage('Registration received. Check your email and confirm your account, then log in.');
        }
      } else {
        const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;
        setMessage('Login successful. Welcome back!');
        showAuthButtons(data.session);
        setTimeout(closeModal, 900);
      }
    } catch (error) {
      console.error('RE:STRIKE authentication error:', error);
      setMessage(error.message || 'Authentication failed. Please try again.', true);
    } finally {
      submitButton.disabled = false;
      submitButton.onclick = null;
      submitButton.innerHTML = authMode === 'login' ? 'LOG IN <span>↗</span>' : 'CREATE ACCOUNT <span>↗</span>';
    }
  });

  if (mobileMenu && mainNav) {
    mobileMenu.addEventListener('click', () => {
      const isOpen = mainNav.classList.toggle('open');
      mobileMenu.setAttribute('aria-expanded', String(isOpen));
    });
    $$('a', mainNav).forEach(link => link.addEventListener('click', () => {
      mainNav.classList.remove('open');
      mobileMenu.setAttribute('aria-expanded', 'false');
    }));
  }
})();
