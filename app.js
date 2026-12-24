// RE:STRIKE — Supabase Authentication
// Use only the browser-safe publishable key here. Never expose service_role.

const SUPABASE_URL = 'https://ovltyxxpmheapiuxmqcn.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_4HrPgBUiHO7u8gvO8jqTaw_WMQEQICE';

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY);

const modal = document.getElementById('authModal');
const modalTitle = document.getElementById('modalTitle');
const formMessage = document.getElementById('formMessage');
const modalCopy = document.querySelector('.modal-copy');
const authForm = document.getElementById('authForm');
const nicknameField = authForm.querySelector('input[placeholder="Your in-game name"]');
const emailField = authForm.querySelector('input[type="email"]');
const passwordField = authForm.querySelector('input[type="password"]');
const submitButton = authForm.querySelector('button[type="submit"]');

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
  nicknameField.closest('label').hidden = isLogin;
  nicknameField.required = !isLogin;
  submitButton.innerHTML = isLogin ? 'LOG IN <span>↗</span>' : 'CREATE ACCOUNT <span>↗</span>';
  setMessage('');
}

document.querySelectorAll('[data-open-auth]').forEach(button => {
  button.addEventListener('click', () => openAuth(button.dataset.openAuth));
});

document.getElementById('closeModal').addEventListener('click', () => { modal.hidden = true; });
modal.addEventListener('click', event => { if (event.target === modal) modal.hidden = true; });
document.addEventListener('keydown', event => { if (event.key === 'Escape') modal.hidden = true; });

authForm.addEventListener('submit', async event => {
  event.preventDefault();
  setMessage('');

  const email = emailField.value.trim();
  const password = passwordField.value;
  const nickname = nicknameField.value.trim();

  submitButton.disabled = true;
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
      setTimeout(() => { modal.hidden = true; }, 900);
    }
  } catch (error) {
    setMessage(error.message || 'Something went wrong. Please try again.', true);
  } finally {
    submitButton.disabled = false;
    submitButton.innerHTML = authMode === 'login'
      ? 'LOG IN <span>↗</span>'
      : 'CREATE ACCOUNT <span>↗</span>';
  }
});

document.getElementById('mobileMenu').addEventListener('click', () => {
  document.getElementById('mainNav').classList.toggle('open');
});
document.querySelectorAll('#mainNav a').forEach(link => {
  link.addEventListener('click', () => document.getElementById('mainNav').classList.remove('open'));
});

supabaseClient.auth.getSession().then(({ data, error }) => {
  if (error) console.error('Supabase session check failed:', error.message);
  else console.log('RE:STRIKE auth ready. Signed in:', Boolean(data.session));
});
