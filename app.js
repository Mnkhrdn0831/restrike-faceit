// RE:STRIKE — Supabase browser authentication
// Only the publishable key belongs in browser code. Never expose service_role.

(() => {
  'use strict';

  const SUPABASE_URL = 'https://ovltyxxpmheapiuxmqcn.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_4HrPgBUiHO7u8gvO8jqTaw_WMQEQICE';

  const $ = (id) => document.getElementById(id);
  const modal = $('authModal');
  const title = $('modalTitle');
  const message = $('formMessage');
  const copy = document.querySelector('.modal-copy');
  const form = $('authForm');
  const close = $('closeModal');
  const mobileMenu = $('mobileMenu');
  const nav = $('mainNav');

  if (!modal || !title || !message || !copy || !form) {
    console.error('[RE:STRIKE] Auth markup is incomplete. Check index.html IDs.');
    return;
  }

  if (!window.supabase?.createClient) {
    message.textContent = 'Could not load the authentication library. Refresh and try again.';
    message.style.color = '#ff6b6b';
    console.error('[RE:STRIKE] Supabase JS CDN did not load.');
    return;
  }

  const nickname = form.querySelector('input[placeholder="Your in-game name"]');
  const email = form.querySelector('input[type="email"]');
  const password = form.querySelector('input[type="password"]');
  const submit = form.querySelector('button[type="submit"]');

  if (!nickname || !email || !password || !submit) {
    console.error('[RE:STRIKE] Missing one or more auth form fields.');
    return;
  }

  const client = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);
  let mode = 'register';

  function showMessage(text, isError = false) {
    message.textContent = text;
    message.style.color = isError ? '#ff6b6b' : '';
  }

  function setMode(nextMode) {
    mode = nextMode === 'login' ? 'login' : 'register';
    const loggingIn = mode === 'login';
    modal.hidden = false;
    title.innerHTML = loggingIn ? 'WELCOME <em>BACK.</em>' : 'CREATE YOUR <em>ACCOUNT.</em>';
    copy.textContent = loggingIn
      ? 'Log in to your RE:STRIKE player account.'
      : 'Create your player account to enter the competitive arena.';
    const nicknameLabel = nickname.closest('label');
    if (nicknameLabel) nicknameLabel.hidden = loggingIn;
    nickname.required = !loggingIn;
    password.autocomplete = loggingIn ? 'current-password' : 'new-password';
    submit.innerHTML = loggingIn ? 'LOG IN <span>↗</span>' : 'CREATE ACCOUNT <span>↗</span>';
    showMessage('');
  }

  document.querySelectorAll('[data-open-auth]').forEach((button) => {
    button.addEventListener('click', () => setMode(button.dataset.openAuth));
  });

  close?.addEventListener('click', () => { modal.hidden = true; });
  modal.addEventListener('click', (event) => {
    if (event.target === modal) modal.hidden = true;
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') modal.hidden = true;
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    showMessage('');

    const emailValue = email.value.trim();
    const passwordValue = password.value;
    const nicknameValue = nickname.value.trim();

    if (!emailValue || !passwordValue || (mode === 'register' && nicknameValue.length < 3)) {
      showMessage('Enter a valid email, password, and a nickname of at least 3 characters.', true);
      return;
    }

    submit.disabled = true;
    submit.textContent = 'PLEASE WAIT...';

    try {
      if (mode === 'register') {
        const { data, error } = await client.auth.signUp({
          email: emailValue,
          password: passwordValue,
          options: { data: { nickname: nicknameValue } }
        });
        if (error) throw error;

        showMessage(data.session
          ? 'Account created. You are signed in.'
          : 'Registration received. Check your email to confirm, then log in.');
      } else {
        const { error } = await client.auth.signInWithPassword({
          email: emailValue,
          password: passwordValue
        });
        if (error) throw error;
        showMessage('Login successful. Welcome back!');
        window.setTimeout(() => { modal.hidden = true; }, 900);
      }
    } catch (error) {
      showMessage(error?.message || 'Authentication failed. Please try again.', true);
    } finally {
      submit.disabled = false;
      submit.innerHTML = mode === 'login' ? 'LOG IN <span>↗</span>' : 'CREATE ACCOUNT <span>↗</span>';
    }
  });

  mobileMenu?.addEventListener('click', () => {
    const isOpen = nav?.classList.toggle('open') ?? false;
    mobileMenu.setAttribute('aria-expanded', String(isOpen));
  });

  document.querySelectorAll('#mainNav a').forEach((link) => {
    link.addEventListener('click', () => {
      nav?.classList.remove('open');
      mobileMenu?.setAttribute('aria-expanded', 'false');
    });
  });

  client.auth.getSession().then(({ data, error }) => {
    if (error) console.error('[RE:STRIKE] Session check:', error.message);
    else console.info('[RE:STRIKE] Supabase initialized. Signed in:', Boolean(data.session));
  });
})();
