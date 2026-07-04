// ============================================================
// EchoDocs AI – Audio Player
// ============================================================

const Player = (() => {
  let audio = null;
  let currentAudioFile = null;
  let isMinimized = false;

  function init() {
    audio = new Audio();
    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onMetadata);
    audio.addEventListener('ended', onEnded);
    audio.addEventListener('error', onError);
  }

  function play(audioFile, docName) {
    if (!audio) init();
    currentAudioFile = audioFile;

    audio.src = audioFile.url;
    audio.load();
    audio.play().catch(() => showToast('Audio playback failed', 'error'));

    // Update player UI
    document.getElementById('playerDocName').textContent = docName || audioFile.fileName || 'Audio';
    document.getElementById('playerDocVoice').textContent = `${audioFile.voice || 'alloy'} · ${audioFile.speed || 1}×`;
    document.getElementById('playerPlayBtn').textContent = '⏸';

    const downloadBtn = document.getElementById('playerDownloadBtn');
    if (downloadBtn) { downloadBtn.href = audioFile.url; downloadBtn.download = audioFile.fileName || 'audio.mp3'; }

    showPlayer();
    if (audioFile._id) audioAPI.trackPlay(audioFile._id).catch(() => {});
  }

  function togglePlayPause() {
    if (!audio) return;
    if (audio.paused) {
      audio.play();
      document.getElementById('playerPlayBtn').textContent = '⏸';
    } else {
      audio.pause();
      document.getElementById('playerPlayBtn').textContent = '▶';
    }
  }

  function seekAudio(value) {
    if (!audio || !audio.duration) return;
    audio.currentTime = (value / 100) * audio.duration;
  }

  function changeSpeed(speed) {
    if (!audio) return;
    audio.playbackRate = parseFloat(speed);
  }

  function changeVolume(value) {
    if (!audio) return;
    audio.volume = value / 100;
    const icon = document.getElementById('volumeIcon');
    if (icon) icon.textContent = value == 0 ? '🔇' : value < 50 ? '🔉' : '🔊';
  }

  function skipTime(seconds) {
    if (!audio) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration || 0, audio.currentTime + seconds));
  }

  function onTimeUpdate() {
    if (!audio) return;
    const pct = audio.duration ? (audio.currentTime / audio.duration) * 100 : 0;
    const seekEl = document.getElementById('playerSeek');
    if (seekEl) seekEl.value = pct;
    const curEl = document.getElementById('playerCurrentTime');
    if (curEl) curEl.textContent = formatTime(audio.currentTime);
  }

  function onMetadata() {
    const durEl = document.getElementById('playerDuration');
    if (durEl) durEl.textContent = formatTime(audio.duration);
  }

  function onEnded() {
    document.getElementById('playerPlayBtn').textContent = '▶';
  }

  function onError() {
    showToast('Failed to load audio file', 'error');
    document.getElementById('playerPlayBtn').textContent = '▶';
  }

  function showPlayer() {
    const player = document.getElementById('audioPlayer');
    if (player) { player.classList.add('visible'); isMinimized = false; }
  }

  function closePlayer() {
    const player = document.getElementById('audioPlayer');
    if (player) player.classList.remove('visible');
    if (audio) { audio.pause(); audio.src = ''; }
  }

  function toggleMinimize() {
    const player = document.getElementById('audioPlayer');
    if (!player) return;
    isMinimized = !isMinimized;
    player.classList.toggle('minimized', isMinimized);
  }

  return { init, play, togglePlayPause, seekAudio, changeSpeed, changeVolume, skipTime, closePlayer, toggleMinimize };
})();

// Global functions called from HTML
function togglePlayPause()     { Player.togglePlayPause(); }
function seekAudio(v)          { Player.seekAudio(v); }
function changeSpeed(v)        { Player.changeSpeed(v); }
function changeVolume(v)       { Player.changeVolume(v); }
function skipTime(s)           { Player.skipTime(s); }
function closePlayer()         { Player.closePlayer(); }
function toggleMinimizePlayer(){ Player.toggleMinimize(); }
function nextTrack()           {}
function prevTrack()           {}

function playAudioFile(audioFile, docName) {
  Player.play(audioFile, docName);
}

// Init on load
document.addEventListener('DOMContentLoaded', () => Player.init());
