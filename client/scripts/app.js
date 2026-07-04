// ============================================================
// EchoDocs AI – Global App Utilities
// ============================================================

// ---- Theme ----
const THEME_KEY = 'echodocs_theme';

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const theme = saved || (prefersDark ? 'dark' : 'light');
  applyTheme(theme);
}

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
  const icons = document.querySelectorAll('.theme-toggle, #themeToggle, #mobileThemeToggle');
  icons.forEach(el => { el.textContent = theme === 'dark' ? '☀️' : '🌙'; });
  const themeIcon = document.getElementById('themeIcon');
  if (themeIcon) themeIcon.textContent = theme === 'dark' ? '☀️' : '🌙';
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(current === 'dark' ? 'light' : 'dark');
}

// Attach to all toggle buttons
document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  document.querySelectorAll('.theme-toggle, #themeToggle, #mobileThemeToggle').forEach(btn => {
    btn.addEventListener('click', toggleTheme);
  });
  addRippleToButtons();
});

// ---- Toast Notifications ----
function showToast(message, type = 'info', duration = 3500) {
  const container = document.getElementById('toast-container');
  if (!container) return;

  const icons = { success: '✅', error: '❌', warning: '⚠️', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-icon">${icons[type] || icons.info}</span>
    <span class="toast-message">${message}</span>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.classList.add('removing');
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ---- Ripple Effect ----
function addRippleToButtons() {
  document.querySelectorAll('.btn-ripple').forEach(btn => {
    btn.addEventListener('click', function(e) {
      const rect = this.getBoundingClientRect();
      const ripple = document.createElement('span');
      const size = Math.max(rect.width, rect.height);
      ripple.className = 'ripple';
      ripple.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX-rect.left-size/2}px;top:${e.clientY-rect.top-size/2}px`;
      this.appendChild(ripple);
      setTimeout(() => ripple.remove(), 600);
    });
  });
}

// ---- Format Helpers ----
function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatTime(seconds) {
  if (!seconds || isNaN(seconds)) return '0:00';
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
}

function fileTypeIcon(name) {
  const ext = (name || '').split('.').pop().toLowerCase();
  const map = { pdf: '📕', docx: '📘', doc: '📘', pptx: '📙', ppt: '📙', txt: '📄', jpg: '🖼️', jpeg: '🖼️', png: '🖼️', webp: '🖼️' };
  return map[ext] || '📄';
}

function fileHeaderClass(name) {
  const ext = (name || '').split('.').pop().toLowerCase();
  const map = { pdf: 'doc-card-header-pdf', docx: 'doc-card-header-docx', doc: 'doc-card-header-docx', pptx: 'doc-card-header-pptx', ppt: 'doc-card-header-pptx', txt: 'doc-card-header-txt' };
  return map[ext] || 'doc-card-header-image';
}

function statusBadge(status) {
  const map = {
    completed:  '<span class="badge badge-success">✓ Ready</span>',
    processing: '<span class="badge badge-warning animate-pulse">⏳ Processing</span>',
    uploading:  '<span class="badge badge-warning animate-pulse">⬆ Uploading</span>',
    error:      '<span class="badge badge-error">✗ Error</span>'
  };
  return map[status] || '<span class="badge">Unknown</span>';
}

// ---- Auth Token ----
function getToken() { return localStorage.getItem('echodocs_token'); }
function setToken(t) { localStorage.setItem('echodocs_token', t); }
function clearToken() { localStorage.removeItem('echodocs_token'); }
function isLoggedIn() { return !!getToken(); }
