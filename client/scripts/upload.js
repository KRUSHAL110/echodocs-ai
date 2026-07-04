// ============================================================
// EchoDocs AI – Upload Handler
// ============================================================

function triggerFileInput() {
  document.getElementById('fileInput').click();
}

function handleDragOver(e) {
  e.preventDefault();
  e.currentTarget.classList.add('drag-over');
}

function handleDragLeave(e) {
  e.currentTarget.classList.remove('drag-over');
}

function handleDrop(e) {
  e.preventDefault();
  e.currentTarget.classList.remove('drag-over');
  const files = Array.from(e.dataTransfer.files);
  if (files.length > 0) uploadFiles(files);
}

function handleFileSelect(fileList) {
  const files = Array.from(fileList);
  if (files.length > 0) uploadFiles(files);
}

async function uploadFiles(files) {
  const ALLOWED_EXTS = ['.pdf', '.docx', '.pptx', '.txt', '.jpg', '.jpeg', '.png', '.webp'];
  const MAX_SIZE = 100 * 1024 * 1024;

  const valid = files.filter(f => {
    const ext = '.' + f.name.split('.').pop().toLowerCase();
    if (!ALLOWED_EXTS.includes(ext)) {
      showToast(`${f.name}: unsupported file type`, 'error');
      return false;
    }
    if (f.size > MAX_SIZE) {
      showToast(`${f.name}: file too large (max 100MB)`, 'error');
      return false;
    }
    return true;
  });

  if (valid.length === 0) return;

  const listId = document.getElementById('uploadProgressList2') ? 'uploadProgressList2' : 'uploadProgressList';
  const list = document.getElementById(listId);
  if (list) list.classList.remove('hidden');

  for (const file of valid) {
    await uploadSingleFile(file, list);
  }

  // Refresh documents
  if (typeof loadDocuments === 'function') loadDocuments();
}

async function uploadSingleFile(file, listEl) {
  const itemId = `upload-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const item = document.createElement('div');
  item.id = itemId;
  item.className = 'upload-progress-item';
  item.innerHTML = `
    <div class="upload-file-icon">${fileTypeIcon(file.name)}</div>
    <div class="upload-file-info">
      <div class="upload-file-name">${file.name}</div>
      <div class="upload-file-size">${formatFileSize(file.size)}</div>
      <div class="progress-bar-wrap" style="margin-top:8px;">
        <div class="progress-bar" id="bar-${itemId}" style="width:0%"></div>
      </div>
    </div>
    <div class="upload-file-status" id="status-${itemId}" style="color:var(--warning);">Uploading...</div>
  `;
  if (listEl) listEl.appendChild(item);

  try {
    const data = await docsAPI.upload(file, (pct) => {
      const bar = document.getElementById(`bar-${itemId}`);
      if (bar) bar.style.width = pct + '%';
    });

    const statusEl = document.getElementById(`status-${itemId}`);
    if (statusEl) {
      statusEl.style.color = 'var(--warning)';
      statusEl.textContent = '⏳ Processing...';
    }

    // Poll for completion
    pollDocumentStatus(data.document._id, itemId);
    showToast(`${file.name} uploaded! Processing...`, 'success');

    // Reset file input
    const fi = document.getElementById('fileInput');
    if (fi) fi.value = '';

  } catch (err) {
    const statusEl = document.getElementById(`status-${itemId}`);
    if (statusEl) {
      statusEl.style.color = 'var(--error)';
      statusEl.textContent = '✗ Failed';
    }
    showToast(`Upload failed: ${err.message}`, 'error');
  }
}

function pollDocumentStatus(docId, itemId) {
  const interval = setInterval(async () => {
    try {
      const data = await docsAPI.status(docId);
      const statusEl = document.getElementById(`status-${itemId}`);
      const bar = document.getElementById(`bar-${itemId}`);

      if (data.status === 'completed') {
        clearInterval(interval);
        if (statusEl) { statusEl.textContent = '✓ Ready'; statusEl.style.color = 'var(--success)'; }
        if (bar) bar.style.width = '100%';
        showToast('Document processed successfully! 🎉', 'success');
        if (typeof loadDocuments === 'function') loadDocuments();
        setTimeout(() => {
          const item = document.getElementById(itemId);
          if (item) item.style.transition = 'opacity 0.5s'; item && (item.style.opacity = '0');
          setTimeout(() => item && item.remove(), 500);
        }, 3000);
      } else if (data.status === 'error') {
        clearInterval(interval);
        if (statusEl) { statusEl.textContent = '✗ Error'; statusEl.style.color = 'var(--error)'; }
        showToast('Processing failed for this document.', 'error');
      } else {
        // Calculate rough progress from steps
        const steps = data.steps || [];
        const done  = steps.filter(s => s.status === 'completed').length;
        const total = steps.length || 1;
        const pct   = Math.round((done / total) * 100);
        if (bar) bar.style.width = pct + '%';
      }
    } catch (e) {
      clearInterval(interval);
    }
  }, 2500);
}
