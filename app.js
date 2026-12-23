const modal = document.getElementById('authModal');
const modalTitle = document.getElementById('modalTitle');
const formMessage = document.getElementById('formMessage');
function openAuth(mode) {
  modal.hidden = false;
  modalTitle.innerHTML = mode === 'login' ? 'WELCOME <em>BACK.</em>' : 'CREATE YOUR <em>ACCOUNT.</em>';
  formMessage.textContent = 'Demo interface only — account services are not connected yet.';
}
document.querySelectorAll('[data-open-auth]').forEach(button => button.addEventListener('click', () => openAuth(button.dataset.openAuth)));
document.getElementById('closeModal').addEventListener('click', () => { modal.hidden = true; });
modal.addEventListener('click', event => { if (event.target === modal) modal.hidden = true; });
document.addEventListener('keydown', event => { if (event.key === 'Escape') modal.hidden = true; });
document.getElementById('authForm').addEventListener('submit', event => {
  event.preventDefault();
  formMessage.textContent = 'UI preview complete. Backend registration will be added next.';
});
document.getElementById('mobileMenu').addEventListener('click', () => document.getElementById('mainNav').classList.toggle('open'));
document.querySelectorAll('#mainNav a').forEach(link => link.addEventListener('click', () => document.getElementById('mainNav').classList.remove('open')));
