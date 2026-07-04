// ============================================================
// EchoDocs AI – Auth Logic (Email + Phone)
// ============================================================

// ---- Email Login ----
async function handleLogin(e) {
  e.preventDefault();
  const email    = document.getElementById('loginEmail')?.value?.trim();
  const password = document.getElementById('loginPassword')?.value;

  if (!email) {
    setFieldInvalid(document.getElementById('loginEmail'), 'loginEmailHint', 'Email is required');
    return;
  }
  if (!password) {
    showHint('loginPasswordHint', 'Password is required', 'error');
    return;
  }

  setBtnLoading('loginBtnContent', true, 'Signing in...');
  hideBanner('loginBanner');

  try {
    const data = await authAPI.login(email, password);
    setToken(data.token);
    showToast('Welcome back! 🎉', 'success');
    setTimeout(() => { window.location.href = '/dashboard'; }, 500);
  } catch (err) {
    showBanner('loginBanner', 'loginBannerText', err.message);
    setBtnLoading('loginBtnContent', false, 'Sign In →');
  }
}

// ---- Email Register ----
async function handleRegister(e) {
  e.preventDefault();
  const name     = document.getElementById('regName')?.value?.trim();
  const email    = document.getElementById('regEmail')?.value?.trim();
  const password = document.getElementById('regPassword')?.value;

  let valid = true;
  if (!name || name.length < 2) {
    setFieldInvalid(document.getElementById('regName'), 'regNameHint', 'Enter your full name');
    valid = false;
  }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    setFieldInvalid(document.getElementById('regEmail'), 'regEmailHint', 'Enter a valid email');
    valid = false;
  }
  if (!password || password.length < 6) {
    showToast('Password must be at least 6 characters', 'warning');
    valid = false;
  }
  if (!valid) return;

  setBtnLoading('registerBtnContent', true, 'Creating account...');
  hideBanner('registerBanner');

  try {
    const data = await authAPI.register(name, email, password);
    setToken(data.token);
    showToast('Account created! Welcome 🎉', 'success');
    setTimeout(() => { window.location.href = '/dashboard'; }, 600);
  } catch (err) {
    showBanner('registerBanner', 'registerBannerText', err.message);
    setBtnLoading('registerBtnContent', false, 'Create Free Account →');
  }
}

// ---- Helpers ----
function showBanner(bannerId, textId, msg, type = 'error') {
  const el   = document.getElementById(bannerId);
  const text = document.getElementById(textId);
  if (!el) return;
  el.className = `auth-banner ${type}`;
  if (text) text.textContent = msg;
}

function hideBanner(id) {
  const el = document.getElementById(id);
  if (el) el.classList.add('hidden');
}

function setBtnLoading(contentId, loading, text) {
  const el = document.getElementById(contentId);
  if (!el) return;
  const btn = el.closest('button');
  if (btn) btn.disabled = loading;
  el.innerHTML = loading
    ? `<span class="btn-spinner"></span> ${text}`
    : text;
}

function setFieldInvalid(input, hintId, msg) {
  if (!input) return;
  input.classList.add('is-invalid'); input.classList.remove('is-valid');
  const hint = document.getElementById(hintId);
  if (hint) { hint.textContent = msg; hint.className = 'input-hint error'; }
}

function showHint(id, msg, type) {
  const el = document.getElementById(id);
  if (el) { el.textContent = msg; el.className = `input-hint ${type}`; }
}

function togglePwd(inputId, btn) {
  const input = document.getElementById(inputId);
  if (!input) return;
  const isText = input.type === 'text';
  input.type = isText ? 'password' : 'text';
  btn.querySelector('svg').innerHTML = isText
    ? `<path stroke-linecap="round" stroke-linejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"/>`
    : `<path stroke-linecap="round" stroke-linejoin="round" d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"/>`;
}

// ---- Redirect if already logged in ----
document.addEventListener('DOMContentLoaded', () => {
  if (isLoggedIn()) window.location.href = '/dashboard';
});
