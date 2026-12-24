// RE:STRIKE â€” Supabase Authentication
// This is the browser-safe publishable key. Never put a service_role key here.

(() => {
  'use strict';

  const SUPABASE_URL = 'https://ovltyxxpmheapiuxmqcn.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_4HrPgBUiHO7u8gvO8jqTaw_WMQEQICE';

  const byId = (id) => document.getElementById(id);
  const modal = byId('authModal');
  const modalTitle = byId('modalTitle');
  const formMessage = byId('formMessage');
  const modalCopy = document.querySelector('.modal-copy');
  const authForm = byId('authForm');
  const mobileMenu = byId('mobileMenu');
  const mainNav = byId('mainNav');

  if (!modal || !modalTitle || !formMessage || !modalCopy || !authForm) {
    console.error('RE:STRIKE: required authentication HTML elements are missing.');
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    console.error('RE:STRIKE: Supabase library did not load. Check the internet connection/CDN.');
    formMessage.textContent = 'Authentication library could not load. Refresh the page and try again.';
    return;
  }

  const nicknameField = authForm.querySelector('input[placeholder="Your in-game name"]');
  const emailField = authForm.querySelector('input[type="email"]');
  const passwordField = authForm.querySelector('input[type="password"]');
  const submitButton = authForm.querySelector('button[type="submit"]');

  if (!nicknameField || !emailField || !passwordField || !submitButton) {
    console.error('RE:STRIKE: one or more authentication form fields are missing.');
    return;
  }

  const supabaseClient = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
  );

  let authMode = 'register';

  function setMessage(message, isError = false) {
    formMessage.textContent = message;
    formMessage.style.color = isError ? '#ff6b6b' : '';
  }

  function openAuth(mode) {
    authMode = mode === 'login' ? 'login' : 'register';
    const isLogin = authMode === 'login';

    modal.hidden = false;
    modalTitle.innerHTML = isLogin ? 'WELCOME <em>BACK.</em>' : 'CREATE YOUR <em>ACCOUNT.</em>';
    modalCopy.textContent = isLogin
      ? 'Log in to your RE:STRIKE player account.'
      : 'Create your player account to enter the competitive arena.';

    const nicknameLabel = nicknameField.closest('label');
    if (nicknameLabel) nicknameLabel.hidden = isLogin;
    nicknameField.required = !isLogin;
    passwordField.autocomplete = isLogin ? 'current-password' : 'new-password';

    submitButton.innerHTML = isLogin
      ? 'LOG IN <span>â†—</span>'
      : 'CREATE ACCOUNT <span>â†—</span>';

    setMessage('');
  }

  document.querySelectorAll('[data-open-auth]').forEach((button) => {
    button.addEventListener('click', () => openAuth(button.dataset.openAuth));
  });

  byId('closeModal')?.addEventListener('click', () => {
    modal.hidden = true;
  });

  modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.hidden = true;
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') modal.hidden = true;
  });

  authForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    setMessage('');

    const email = emailField.value.trim();
    const password = passwordField.value;
    const nickname = nicknameField.value.trim();

    if (!email || !password || (authMode === 'register' && nickname.length < 3)) {
      setMessage('Please complete all required fields. Nickname must be at least 3 characters.', true);
      return;
    }

    submitButton.disabled = true;
    const originalText = authMode === 'login' ? 'LOG IN <span>â†—</span>' : 'CREATE ACCOUNT <span>â†—</span>';
    submitButton.textContent = 'PLEASE WAIT...';

    try {
      if (authMode === 'register') {
        const { data, error } = await supabaseClient.auth.signUp({
          email,
          password,
          options: { data: { nickname } }
        });

        if (error) throw error;

        setMessage(data.session
          ? 'Account created successfully. You are now logged in.'
          : 'Registration received. Check your email to confirm your account, then log in.');
      } else {
        const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
        if (error) throw error;

        setMessage('Login successful. Welcome back!');
        window.setTimeout(() => { modal.hidden = true; }, 1000);
      }
    } catch (error) {
      setMessage(error?.message || 'Something went wrong. Please try again.', true);
    } finally {
      submitButton.disabled = false;
      submitButton.innerHTML = originalText;
    }
  });

  mobileMenu?.addEventListener('click', () => {
    mainNav?.classList.toggle('open');
  });

  document.querySelectorAll('#mainNav a').forEach((link) => {
    link.addEventListener('click', () => mainNav?.classList.remove('open'));
  });

  supabaseClient.auth.getSession().then(({ data, error }) => {
    if (error) console.error('RE:STRIKE session check failed:', error.message);
    else console.log('RE:STRIKE auth ready. Signed in:', Boolean(data.session));
  });
})();
