import { ImageARExperience } from './ar/image-ar.js';
import { FaceARExperience } from './ar/face-ar.js';
import { captureARSnapshot } from './utils/snapshot.js';
import { toggleAudio } from './utils/audio.js';
import './style.css';

// Image Targets Configuration
const TARGET_CONFIGS = {
  idcard: {
    label: 'CIH Native ID Card Target',
    mindSrc: '/assets/targets.mind',
    imageSrc: '/assets/idcard.jpg',
    dimsText: '960 × 1280 · 3:4',
    aspectRatio: 1280 / 960
  },
  demo: {
    label: 'Sample Demo Card Target',
    mindSrc: '/assets/card.mind',
    imageSrc: '/assets/card.png',
    dimsText: '1024 × 640 · 16:10',
    aspectRatio: 0.625
  }
};

// DOM Elements
const backdropFx = document.querySelector('#backdrop-fx');
const arContainer = document.querySelector('#ar-container');
const startScreen = document.querySelector('#start-screen');
const liveControls = document.querySelector('#live-controls');
const statusBadge = document.querySelector('#status-badge');
const statusText = document.querySelector('#status-text');
const soundBtn = document.querySelector('#sound-btn');
const soundOnIcon = soundBtn.querySelector('.sound-on-icon');
const soundOffIcon = soundBtn.querySelector('.sound-off-icon');
const toastEl = document.querySelector('#toast');
const presetStrip = document.querySelector('#preset-strip');
const scanReticle = document.querySelector('#scan-reticle');
const reticleFrame = scanReticle.querySelector('.reticle-frame');
const errorBanner = document.querySelector('#error-banner');

// Start Screen Tabs & Buttons
const tabImage = document.querySelector('#tab-image-mode');
const tabFace = document.querySelector('#tab-face-mode');
const imageDesc = document.querySelector('#image-mode-desc');
const faceDesc = document.querySelector('#face-mode-desc');
const targetSelect = document.querySelector('#target-select');
const previewThumbImg = document.querySelector('#preview-thumb-img');
const targetDimsChip = document.querySelector('#target-dims-chip');
const startBtn = document.querySelector('#start-btn');
const startBtnLabel = document.querySelector('#start-btn-label');

// Live Action Buttons
const flipCameraBtn = document.querySelector('#flip-camera-btn');
const liveTargetBtn = document.querySelector('#live-target-btn');
const snapshotBtn = document.querySelector('#snapshot-btn');
const switchModeBtn = document.querySelector('#switch-mode-btn');
const stopBtn = document.querySelector('#stop-btn');

// Target Modal
const viewTargetBtn = document.querySelector('#view-target-btn');
const closeModalBtn = document.querySelector('#close-modal-btn');
const targetModal = document.querySelector('#target-modal');
const modalTargetTitle = document.querySelector('#modal-target-title');
const modalTargetImg = document.querySelector('#modal-target-img');
const modalTargetLink = document.querySelector('#modal-target-link');

// Application State
let selectedMode = 'image'; // 'image' | 'face'
let selectedTargetKey = 'idcard';
let activeExperience = null;
let toastTimeout = null;

// --- Toast Feedback Helper ---
function showToast(message, duration = 2200) {
  if (toastTimeout) clearTimeout(toastTimeout);
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  toastTimeout = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, duration);
}

// --- Status Badge Helper ---
function updateStatus(text, badgeClass = 'idle') {
  statusText.textContent = text;
  statusBadge.className = `badge ${badgeClass}`;
}

function showError(message) {
  errorBanner.textContent = message;
  errorBanner.classList.remove('hidden');
}

function clearError() {
  errorBanner.textContent = '';
  errorBanner.classList.add('hidden');
}

// --- Scanning Reticle State ---
function setReticleVisible(visible) {
  if (visible && selectedMode === 'image') {
    const cfg = TARGET_CONFIGS[selectedTargetKey] || TARGET_CONFIGS.idcard;
    reticleFrame.style.aspectRatio = cfg.aspectRatio < 1 ? '16 / 10' : '3 / 4';
    scanReticle.classList.remove('hidden');
  } else {
    scanReticle.classList.add('hidden');
  }
}

// --- Sync Target Preview & Modal with Selected Target ---
function syncTargetUI() {
  const cfg = TARGET_CONFIGS[selectedTargetKey] || TARGET_CONFIGS.idcard;
  previewThumbImg.src = cfg.imageSrc;
  targetDimsChip.textContent = cfg.dimsText;
  modalTargetTitle.textContent = cfg.label;
  modalTargetImg.src = cfg.imageSrc;
  modalTargetLink.href = cfg.imageSrc;
}

targetSelect.addEventListener('change', (e) => {
  selectedTargetKey = e.target.value;
  syncTargetUI();
});

// --- Target Modal Handlers ---
function openTargetModal() {
  syncTargetUI();
  targetModal.classList.remove('hidden');
}

viewTargetBtn.addEventListener('click', openTargetModal);
liveTargetBtn.addEventListener('click', openTargetModal);

closeModalBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  targetModal.classList.add('hidden');
});

targetModal.addEventListener('click', (e) => {
  if (e.target === targetModal) {
    targetModal.classList.add('hidden');
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !targetModal.classList.contains('hidden')) {
    targetModal.classList.add('hidden');
  }
});

// --- Sound Toggle ---
soundBtn.addEventListener('click', () => {
  const enabled = toggleAudio();
  soundOnIcon.classList.toggle('hidden', !enabled);
  soundOffIcon.classList.toggle('hidden', enabled);
  soundBtn.setAttribute('aria-pressed', String(enabled));
  showToast(enabled ? 'Sound Enabled' : 'Sound Muted');
});

// --- Mode Tab Selection ---
function selectMode(mode) {
  selectedMode = mode;
  clearError();
  const isImage = mode === 'image';
  tabImage.classList.toggle('active', isImage);
  tabFace.classList.toggle('active', !isImage);
  tabImage.setAttribute('aria-selected', String(isImage));
  tabFace.setAttribute('aria-selected', String(!isImage));
  imageDesc.classList.toggle('hidden', !isImage);
  faceDesc.classList.toggle('hidden', isImage);
}

tabImage.addEventListener('click', () => selectMode('image'));
tabFace.addEventListener('click', () => selectMode('face'));

// --- Dynamic Preset / Accessory Strip ---
function renderControlStrip() {
  presetStrip.innerHTML = '';

  if (selectedMode === 'image') {
    const presets = [
      { id: 'card', label: '3D ID Card' },
      { id: 'knot', label: 'Cyber Knot' },
      { id: 'crystal', label: 'Holo Crystal' }
    ];

    presets.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.className = `strip-item ${idx === 0 ? 'active' : ''}`;
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        presetStrip.querySelectorAll('.strip-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (activeExperience && activeExperience.setPreset) {
          activeExperience.setPreset(p.id);
          showToast(`Switched to ${p.label}`);
        }
      });
      presetStrip.appendChild(btn);
    });
  } else {
    const accessories = [
      { id: 'glasses', label: 'Sunglasses' },
      { id: 'crown', label: 'Neon Crown' },
      { id: 'visor', label: 'Sci-Fi Visor' }
    ];

    accessories.forEach((a, idx) => {
      const btn = document.createElement('button');
      btn.className = `strip-item ${idx === 0 ? 'active' : ''}`;
      btn.textContent = a.label;
      btn.addEventListener('click', () => {
        presetStrip.querySelectorAll('.strip-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (activeExperience && activeExperience.setAccessory) {
          activeExperience.setAccessory(a.id);
          showToast(`Wearing ${a.label}`);
        }
      });
      presetStrip.appendChild(btn);
    });
  }
}

// --- Start AR Experience ---
async function startAR() {
  try {
    clearError();
    startBtn.disabled = true;
    startBtnLabel.textContent = 'Starting Camera...';

    if (activeExperience) {
      activeExperience.stop();
      activeExperience = null;
    }

    if (selectedMode === 'image') {
      const targetCfg = TARGET_CONFIGS[selectedTargetKey] || TARGET_CONFIGS.idcard;
      activeExperience = new ImageARExperience({
        container: arContainer,
        targetSrc: targetCfg.mindSrc,
        aspectRatio: targetCfg.aspectRatio,
        onStatusChange: updateStatus,
        onTargetStateChange: (found) => setReticleVisible(!found)
      });
    } else {
      activeExperience = new FaceARExperience({
        container: arContainer,
        onStatusChange: updateStatus
      });
    }

    await activeExperience.start();

    backdropFx.classList.add('hidden');
    startScreen.classList.add('hidden');
    liveControls.classList.remove('hidden');
    liveTargetBtn.classList.toggle('hidden', selectedMode !== 'image');
    setReticleVisible(selectedMode === 'image');
    renderControlStrip();

    showToast(selectedMode === 'image' ? 'Image AR Ready: Scan your target!' : 'Face AR Ready: Look at camera!');
  } catch (err) {
    console.error('AR initialization error:', err);
    if (activeExperience) {
      activeExperience.stop();
      activeExperience = null;
    }
    backdropFx.classList.remove('hidden');
    setReticleVisible(false);
    updateStatus('Camera Blocked', 'idle');
    const detail = err && err.message ? err.message : 'Camera permission denied or unavailable';
    showError(`Unable to start AR: ${detail}. Allow camera access and ensure you are on localhost or HTTPS.`);
    showToast('Could not start camera');
  } finally {
    startBtn.disabled = false;
    startBtnLabel.textContent = 'Launch AR Camera';
  }
}

// --- Stop AR Experience ---
function stopAR() {
  if (activeExperience) {
    activeExperience.stop();
    activeExperience = null;
  }
  setReticleVisible(false);
  liveControls.classList.add('hidden');
  backdropFx.classList.remove('hidden');
  startScreen.classList.remove('hidden');
  updateStatus('Ready', 'idle');
  showToast('AR Session Stopped');
}

// --- Snapshot Capture ---
snapshotBtn.addEventListener('click', () => {
  if (!activeExperience) return;
  const video = activeExperience.getVideoElement();
  const canvas = activeExperience.getCanvasElement();
  const isMirrored = selectedMode === 'face';

  const snapshotURL = captureARSnapshot(
    video,
    canvas,
    isMirrored,
    () => activeExperience.renderFrame()
  );
  if (snapshotURL) {
    showToast('Snapshot saved to downloads!');
  } else {
    showToast('Snapshot failed. Check permissions.');
  }
});

// --- Flip Camera ---
flipCameraBtn.addEventListener('click', () => {
  if (activeExperience && activeExperience.switchCamera) {
    activeExperience.switchCamera();
    showToast('Switching camera...');
  }
});

// --- Switch Mode from Live HUD ---
switchModeBtn.addEventListener('click', () => {
  stopAR();
  selectMode(selectedMode === 'image' ? 'face' : 'image');
  startAR();
});

// --- Event Listeners ---
startBtn.addEventListener('click', startAR);
stopBtn.addEventListener('click', stopAR);
syncTargetUI();
