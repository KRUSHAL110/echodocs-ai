// ============================================================
// EchoDocs AI – Dashboard Logic
// ============================================================

let currentUser = null;
let allDocuments = [];
let currentDocId = null;
let currentDoc = null;

// ---- Init ----
document.addEventListener('DOMContentLoaded', async () => {
  if (!isLoggedIn()) { window.location.href = '/login'; return; }
  try {
    await loadUser();
    await loadDocuments();
  } catch (err) {
    showToast('Failed to load dashboard', 'error');
  }

  // Mobile sidebar toggle
  const toggle = document.getElementById('sidebarToggle');
  if (window.innerWidth <= 768 && toggle) toggle.style.display = 'flex';
  window.addEventListener('resize', () => {
    if (toggle) toggle.style.display = window.innerWidth <= 768 ? 'flex' : 'none';
  });
});

async function loadUser() {
  const data = await authAPI.me();
  currentUser = data.user;

  const letter = (currentUser.name || '?')[0].toUpperCase();
  const nameEl  = document.getElementById('sidebarUserName');
  const planEl  = document.getElementById('sidebarUserPlan');
  const avatarEl = document.getElementById('sidebarAvatarLetter');
  if (nameEl)   nameEl.textContent  = currentUser.name || 'User';
  if (planEl)   planEl.textContent  = (currentUser.subscription?.plan || 'free').charAt(0).toUpperCase() + (currentUser.subscription?.plan || 'free').slice(1) + ' Plan';
  if (avatarEl) avatarEl.textContent = letter;

  // Profile view
  const pname = document.getElementById('profileNameInput');
  const pemail = document.getElementById('profileEmail');
  const pnameDisp = document.getElementById('profileName');
  const pavatar = document.getElementById('profileAvatarBig');
  const pplan = document.getElementById('profilePlan');
  if (pname)     pname.value       = currentUser.name || '';
  if (pemail)    pemail.textContent = currentUser.email || '';
  if (pnameDisp) pnameDisp.textContent = currentUser.name || '';
  if (pavatar)   pavatar.textContent  = letter;
  if (pplan)     pplan.textContent    = currentUser.subscription?.plan || 'free';

  const pvEl = document.getElementById('profileVoice');
  const plEl = document.getElementById('profileLanguage');
  if (pvEl && currentUser.preferences?.defaultVoice) pvEl.value = currentUser.preferences.defaultVoice;
  if (plEl && currentUser.preferences?.defaultLanguage) plEl.value = currentUser.preferences.defaultLanguage;

  // Stats
  const s = currentUser.stats || {};
  setEl('statDocs',  s.documentsUploaded || 0);
  setEl('statAudio', s.audioGenerated || 0);
  setEl('statTime',  ((s.totalListeningTime || 0) / 3600).toFixed(1) + 'h');
}

async function loadDocuments() {
  try {
    const data = await docsAPI.list({ limit: 20 });
    allDocuments = data.documents || [];
    renderDocuments(allDocuments, 'recentDocumentsGrid');
    renderDocuments(allDocuments, 'allDocumentsGrid');
    renderStarred();
    const badge = document.getElementById('docCountBadge');
    if (badge) badge.textContent = data.total || 0;
    setEl('statDocs', data.total || 0);
  } catch (err) {
    console.error('Load documents error:', err);
  }
}

function renderDocuments(docs, gridId) {
  const grid = document.getElementById(gridId);
  if (!grid) return;

  if (!docs || docs.length === 0) {
    grid.innerHTML = `
      <div class="card" style="padding:60px;text-align:center;color:var(--text-secondary,#475569);grid-column:1/-1;">
        <div style="font-size:3rem;margin-bottom:12px;">📂</div>
        <p>No documents yet. Upload your first one!</p>
      </div>`;
    return;
  }

  grid.innerHTML = docs.map(doc => `
    <div class="card document-card" onclick="openDocument('${doc._id}')">
      <div class="doc-card-header ${fileHeaderClass(doc.originalName)}">
        <span>${fileTypeIcon(doc.originalName)}</span>
        <div class="doc-card-actions">
          <button class="doc-action-btn" onclick="event.stopPropagation();starDocument('${doc._id}',${!doc.isStarred})" title="${doc.isStarred ? 'Unstar' : 'Star'}">${doc.isStarred ? '⭐' : '☆'}</button>
          <button class="doc-action-btn" onclick="event.stopPropagation();deleteDocument('${doc._id}')" title="Delete">🗑️</button>
        </div>
      </div>
      <div class="doc-card-body">
        <div class="doc-card-name" title="${doc.originalName}">${doc.originalName}</div>
        <div class="doc-card-meta">${formatFileSize(doc.fileSize)} · ${formatDate(doc.createdAt)} · ${doc.wordCount || 0} words</div>
        <div class="doc-card-status">
          ${statusBadge(doc.status)}
          ${doc.audioFiles?.length ? `<span style="font-size:0.78rem;color:var(--accent)">🎙 ${doc.audioFiles.length} audio</span>` : ''}
        </div>
      </div>
    </div>
  `).join('');
}

function renderStarred() {
  const starred = allDocuments.filter(d => d.isStarred);
  renderDocuments(starred, 'starredGrid');
  setEl('statStarred', starred.length);
}

async function openDocument(docId) {
  currentDocId = docId;
  const modal = document.getElementById('docDetailModal');
  if (!modal) return;
  modal.classList.remove('hidden');

  // Show processing panel or content
  document.getElementById('processingPanel').classList.add('hidden');
  document.getElementById('contentPanel').classList.remove('hidden');

  try {
    const data = await docsAPI.get(docId);
    currentDoc = data.document;

    document.getElementById('modalDocTitle').textContent = currentDoc.originalName;
    document.getElementById('modalDocMeta').textContent =
      `${formatFileSize(currentDoc.fileSize)} · ${currentDoc.wordCount || 0} words · ${currentDoc.pageCount || 1} pages · ${formatDate(currentDoc.createdAt)}`;

    if (currentDoc.status === 'processing' || currentDoc.status === 'uploading') {
      document.getElementById('processingPanel').classList.remove('hidden');
      document.getElementById('contentPanel').classList.add('hidden');
      showProcessingSteps(currentDoc.processingSteps || []);
      pollProcessing(docId);
    } else {
      populateDocumentContent(currentDoc);
    }
  } catch (err) {
    showToast('Failed to load document', 'error');
  }
}

function showProcessingSteps(steps) {
  const container = document.getElementById('processingStepsList');
  if (!container) return;
  const labels = {
    upload_complete: '⬆ Upload Complete',
    extracting_text: '📝 Extracting Text',
    running_ocr:     '🔍 Running OCR',
    understanding_content: '🧠 Understanding Content',
    generating_summary: '📋 Generating Summary',
    completed: '✅ Completed'
  };
  container.innerHTML = steps.map(s => `
    <div class="processing-step ${s.status === 'completed' ? 'done' : s.status === 'processing' ? 'active' : ''}">
      <div class="step-icon step-icon-${s.status === 'completed' ? 'done' : s.status === 'processing' ? 'active' : 'pending'}">
        ${s.status === 'completed' ? '✓' : s.status === 'processing' ? '⏳' : '○'}
      </div>
      <div class="step-text-wrap">
        <div class="step-name">${labels[s.step] || s.step}</div>
        <div class="step-status-text">${s.status}</div>
      </div>
    </div>
  `).join('');
  const done  = steps.filter(s => s.status === 'completed').length;
  const total = steps.length || 1;
  const bar   = document.getElementById('processingProgressBar');
  if (bar) bar.style.width = Math.round((done / total) * 100) + '%';
}

async function pollProcessing(docId) {
  const interval = setInterval(async () => {
    try {
      const data = await docsAPI.status(docId);
      showProcessingSteps(data.steps || []);
      if (data.status === 'completed') {
        clearInterval(interval);
        const full = await docsAPI.get(docId);
        currentDoc = full.document;
        document.getElementById('processingPanel').classList.add('hidden');
        document.getElementById('contentPanel').classList.remove('hidden');
        populateDocumentContent(currentDoc);
        showToast('Processing complete! 🎉', 'success');
      } else if (data.status === 'error') {
        clearInterval(interval);
        showToast('Processing failed', 'error');
      }
    } catch {
      clearInterval(interval);
    }
  }, 3000);
}

function populateDocumentContent(doc) {
  setEl('originalTextContent', doc.extractedText || 'No text could be extracted from this document.');
  setEl('summaryContent', doc.aiContent?.summary || 'Summary not available. The document may still be processing.');

  const kpList = document.getElementById('keyPointsList');
  if (kpList) {
    const points = doc.aiContent?.keyPoints || [];
    kpList.innerHTML = points.length
      ? points.map((p, i) => `
          <div class="key-point-item">
            <div class="key-point-bullet">${i + 1}</div>
            <div class="key-point-text">${p}</div>
          </div>`).join('')
      : '<p style="color:var(--text-secondary,#475569);">Key points not yet generated.</p>';
  }

  const kwCloud = document.getElementById('keywordsCloud');
  if (kwCloud) {
    const kws = doc.aiContent?.keywords || [];
    kwCloud.innerHTML = kws.length
      ? kws.map(k => `<span class="keyword-tag">${k}</span>`).join('')
      : '<p style="color:var(--text-secondary,#475569);">No keywords extracted yet.</p>';
  }

  const qaList = document.getElementById('qaList');
  if (qaList) {
    const qa = doc.aiContent?.questions || [];
    qaList.innerHTML = qa.length
      ? qa.map(q => `
          <div class="qa-item">
            <div class="qa-question">❓ ${q.question}</div>
            <div class="qa-answer">${q.answer}</div>
          </div>`).join('')
      : '<p style="color:var(--text-secondary,#475569);">Q&A not yet generated.</p>';
  }

  const fcGrid = document.getElementById('flashcardGrid');
  if (fcGrid) {
    const cards = doc.aiContent?.flashcards || [];
    fcGrid.innerHTML = cards.length
      ? cards.map(c => `
          <div class="flashcard" onclick="this.classList.toggle('flipped')">
            <div class="flashcard-front"><strong>${c.front}</strong></div>
            <div class="flashcard-back">${c.back}</div>
          </div>`).join('')
      : '<p style="color:var(--text-secondary,#475569);">Flashcards not yet generated.</p>';
  }

  renderAudioTab(doc);
}

function renderAudioTab(doc) {
  const container = document.getElementById('audioTabContent');
  if (!container) return;

  container.innerHTML = `
    <div class="generate-audio-panel">
      <div class="generate-panel-title">🎙️ Generate Audio</div>
      <div class="generate-settings">
        <div>
          <div class="setting-label">Voice</div>
          <select class="setting-select" id="audioVoice">
            <option value="alloy">Alloy (Neutral)</option>
            <option value="echo">Echo (Male)</option>
            <option value="fable">Fable (British)</option>
            <option value="onyx">Onyx (Deep Male)</option>
            <option value="nova">Nova (Female)</option>
            <option value="shimmer">Shimmer (Soft)</option>
          </select>
        </div>
        <div>
          <div class="setting-label">Speed</div>
          <select class="setting-select" id="audioSpeed">
            <option value="0.75">0.75×</option>
            <option value="1" selected>1×</option>
            <option value="1.25">1.25×</option>
            <option value="1.5">1.5×</option>
          </select>
        </div>
        <div>
          <div class="setting-label">Content to narrate</div>
          <select class="setting-select" id="audioTextType">
            <option value="original">Full Document</option>
            <option value="summary">AI Summary Only</option>
            <option value="explanation">AI Explanation</option>
            <option value="keypoints">Key Points</option>
          </select>
        </div>
        <div>
          <div class="setting-label">Reading Mode</div>
          <select class="setting-select" id="audioReadingMode">
            <option value="full">Full Read</option>
            <option value="summary">Summary</option>
          </select>
        </div>
      </div>
      <button class="btn btn-primary" onclick="generateAudio('${doc._id}')" id="generateAudioBtn">
        🎙️ Generate Audio
      </button>
    </div>
    <div id="audioFilesList" class="audio-files-list"></div>
  `;

  // Set default voice from user prefs
  if (currentUser?.preferences?.defaultVoice) {
    const v = document.getElementById('audioVoice');
    if (v) v.value = currentUser.preferences.defaultVoice;
  }

  loadAudioFiles(doc._id);
}

async function generateAudio(docId) {
  const btn = document.getElementById('generateAudioBtn');
  if (btn) { btn.disabled = true; btn.textContent = '⏳ Generating...'; }

  const voice    = document.getElementById('audioVoice')?.value    || 'alloy';
  const speed    = parseFloat(document.getElementById('audioSpeed')?.value    || '1');
  const textType = document.getElementById('audioTextType')?.value || 'original';
  const readingMode = document.getElementById('audioReadingMode')?.value || 'full';

  try {
    const data = await audioAPI.generate(docId, { voice, speed, textType, readingMode });
    showToast('Audio generated successfully! 🎉', 'success');
    loadAudioFiles(docId);
    playAudioFile(data.audioFile, currentDoc?.originalName);
  } catch (err) {
    showToast(`Generation failed: ${err.message}`, 'error');
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = '🎙️ Generate Audio'; }
  }
}

async function loadAudioFiles(docId) {
  const list = document.getElementById('audioFilesList');
  if (!list) return;

  try {
    const data = await audioAPI.files(docId);
    const files = data.audioFiles || [];

    if (files.length === 0) {
      list.innerHTML = '<p style="color:var(--text-secondary,#475569);margin-top:16px;">No audio files yet. Generate one above!</p>';
      return;
    }

    list.innerHTML = files.map(af => `
      <div class="audio-file-item">
        <div class="audio-file-icon">🎵</div>
        <div class="audio-file-info">
          <div class="audio-file-name">${af.textType || 'full'} · ${af.voice} · ${af.speed}×</div>
          <div class="audio-file-meta">${formatFileSize(af.fileSize)} · ${formatDate(af.createdAt)}</div>
        </div>
        <div class="audio-file-actions">
          <button class="btn btn-primary btn-sm" onclick='playAudioFile(${JSON.stringify(af)}, "${currentDoc?.originalName || ''}")'>▶ Play</button>
          <a class="btn btn-ghost btn-sm" href="${af.url}" download title="Download">⬇</a>
          <button class="btn btn-ghost btn-sm" onclick="deleteAudioFile('${docId}','${af._id}')" title="Delete">🗑️</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    list.innerHTML = '<p style="color:var(--error);">Failed to load audio files</p>';
  }
}

async function deleteAudioFile(docId, audioId) {
  if (!confirm('Delete this audio file?')) return;
  try {
    await audioAPI.delete(docId, audioId);
    showToast('Audio deleted', 'success');
    loadAudioFiles(docId);
  } catch (err) {
    showToast('Delete failed: ' + err.message, 'error');
  }
}

// ---- Chat ----
async function sendChat() {
  const input = document.getElementById('chatInput');
  const msg   = input?.value?.trim();
  if (!msg || !currentDocId) return;

  input.value = '';
  appendChatMessage('user', msg);

  try {
    const data = await chatAPI.send(currentDocId, msg);
    appendChatMessage('ai', data.reply);
  } catch (err) {
    appendChatMessage('ai', '❌ ' + err.message);
  }
}

function appendChatMessage(role, content) {
  const messages = document.getElementById('chatMessages');
  if (!messages) return;

  const div = document.createElement('div');
  div.className = `chat-message ${role}`;
  div.innerHTML = `
    <div class="chat-avatar chat-avatar-${role === 'ai' ? 'ai' : 'user'}">${role === 'ai' ? '🤖' : '👤'}</div>
    <div class="chat-bubble">${escapeHtml(content)}</div>
  `;
  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;

  // Hide suggestions after first user message
  if (role === 'user') {
    const suggestions = document.getElementById('chatSuggestions');
    if (suggestions) suggestions.style.display = 'none';
  }
}

function handleChatKey(e) {
  if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendChat(); }
}

function sendChatSuggestion(btn) {
  const input = document.getElementById('chatInput');
  if (input) { input.value = btn.textContent.replace(/^[^\s]+\s/, ''); sendChat(); }
}

// ---- Explanation ----
let explanationCache = {};
async function loadExplanation() {
  const mode    = document.getElementById('explainMode')?.value || 'simple';
  const content = document.getElementById('explanationContent');
  if (!content || !currentDocId) return;

  if (explanationCache[mode]) { content.textContent = explanationCache[mode]; return; }

  content.textContent = '⏳ Generating explanation...';
  try {
    const data = await docsAPI.explain(currentDocId, mode);
    explanationCache[mode] = data.explanation;
    content.textContent = data.explanation;
  } catch (err) {
    content.textContent = 'Failed to generate explanation: ' + err.message;
  }
}

// ---- Tabs ----
function switchTab(tabId, btn) {
  document.querySelectorAll('.tab-content').forEach(t => t.classList.remove('active'));
  document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
  const tab = document.getElementById(`tab-${tabId}`);
  if (tab) tab.classList.add('active');
  if (btn) btn.classList.add('active');
}

// ---- View Routing ----
const viewTitles = {
  dashboard: 'Dashboard',
  documents: 'My Documents',
  upload: 'Upload Document',
  starred: 'Starred',
  history: 'History',
  downloads: 'Downloads',
  profile: 'Profile'
};

function showView(name) {
  document.querySelectorAll('[id^="view-"]').forEach(el => el.classList.add('hidden'));
  document.querySelectorAll('.sidebar-link').forEach(el => el.classList.remove('active'));

  const el = document.getElementById(`view-${name}`);
  if (el) el.classList.remove('hidden');

  const activeLink = document.querySelector(`.sidebar-link[onclick="showView('${name}')"]`);
  if (activeLink) activeLink.classList.add('active');

  const titleEl = document.getElementById('pageTitle');
  if (titleEl) titleEl.textContent = viewTitles[name] || name;

  // Load fresh data for specific views
  if (name === 'documents') loadDocuments();
  if (name === 'starred')   loadDocuments().then(renderStarred);

  // Close sidebar on mobile
  if (window.innerWidth <= 768) {
    document.getElementById('sidebar')?.classList.remove('open');
  }
}

function toggleSidebar() {
  document.getElementById('sidebar')?.classList.toggle('open');
}

// ---- Document Actions ----
async function starDocument(docId, star) {
  try {
    await docsAPI.update(docId, { isStarred: star });
    showToast(star ? '⭐ Starred!' : 'Unstarred', 'success');
    loadDocuments();
  } catch (err) {
    showToast('Failed: ' + err.message, 'error');
  }
}

async function deleteDocument(docId) {
  if (!confirm('Delete this document? This cannot be undone.')) return;
  try {
    await docsAPI.delete(docId);
    showToast('Document deleted', 'success');
    loadDocuments();
    closeDocModal();
  } catch (err) {
    showToast('Delete failed: ' + err.message, 'error');
  }
}

function closeDocModal(e) {
  if (e && e.target !== document.getElementById('docDetailModal')) return;
  document.getElementById('docDetailModal')?.classList.add('hidden');
  currentDocId = null;
  currentDoc   = null;
  explanationCache = {};
}

function filterDocuments(status, btn) {
  document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
  if (btn) btn.classList.add('active');
  const filtered = status === 'all' ? allDocuments : allDocuments.filter(d => d.status === status);
  renderDocuments(filtered, 'allDocumentsGrid');
}

function searchDocuments(query) {
  if (!query.trim()) { renderDocuments(allDocuments, 'recentDocumentsGrid'); return; }
  const q = query.toLowerCase();
  const results = allDocuments.filter(d =>
    (d.originalName || '').toLowerCase().includes(q) ||
    (d.tags || []).some(t => t.toLowerCase().includes(q))
  );
  renderDocuments(results, 'recentDocumentsGrid');
}

// ---- Profile ----
async function saveProfile() {
  const name = document.getElementById('profileNameInput')?.value?.trim();
  const voice = document.getElementById('profileVoice')?.value;
  const language = document.getElementById('profileLanguage')?.value;

  try {
    await authAPI.updateProfile({ name, preferences: { defaultVoice: voice, defaultLanguage: language } });
    showToast('Profile saved! ✓', 'success');
    loadUser();
  } catch (err) {
    showToast('Save failed: ' + err.message, 'error');
  }
}

function logout() {
  clearToken();
  window.location.href = '/';
}

// ---- Helpers ----
function setEl(id, val) {
  const el = document.getElementById(id);
  if (el) el.textContent = val;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\n/g, '<br>');
}
