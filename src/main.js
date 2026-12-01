import { ImageARExperience } from './ar/image-ar.js';
import { FaceARExperience } from './ar/face-ar.js';
import { captureARSnapshot } from './utils/snapshot.js';
import { toggleAudio } from './utils/audio.js';
import './style.css';

// Experience Configurations
const EXPERIENCES = {
  idcard: {
    mode: 'image',
    title: 'CIH Native Card',
    modalTitle: 'CIH Native ID Card Target',
    mindSrc: '/assets/targets.mind',
    imageSrc: '/assets/idcard.jpg',
    metaText: '960 × 1280 · targets.mind',
    aspectRatio: 1280 / 960,
    chips: ['3D ID Overlay', 'Cyber Knot', 'Holo Crystal']
  },
  demo: {
    mode: 'image',
    title: 'Demo AR Card',
    modalTitle: 'Sample Demo Card Target',
    mindSrc: '/assets/card.mind',
    imageSrc: '/assets/card.png',
    metaText: '1024 × 640 · card.mind',
    aspectRatio: 0.625,
    chips: ['3D Card', 'Cyber Knot', 'Holo Crystal']
  },
  face: {
    mode: 'face',
    title: 'Face Mesh AR',
    modalTitle: '468-Point Face Tracking',
    imageSrc: '/assets/idcard.jpg',
    metaText: '468-Point Facial Mesh',
    aspectRatio: 1,
    chips: ['Sunglasses', 'Neon Crown', 'Sci-Fi Visor']
  }
};

// DOM Elements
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

// Discover Screen Controls
const filterPills = Array.from(document.querySelectorAll('.filter-pill'));
const dockBtns = Array.from(document.querySelectorAll('.dock-btn[data-dock]'));
const dockPreviewBtn = document.querySelector('#dock-preview-btn');
const stagePreviewBtn = document.querySelector('#stage-preview-btn');
const stageTargetImg = document.querySelector('#stage-target-img');
const stageFaceVisual = document.querySelector('#stage-face-visual');
const stageChips = document.querySelector('#stage-chips');
const previewThumbImg = document.querySelector('#preview-thumb-img');
const previewFaceGraphic = document.querySelector('#preview-face-graphic');
const featuredTitle = document.querySelector('#featured-title');
const targetDimsChip = document.querySelector('#target-dims-chip');
const viewMoreLabel = document.querySelector('#view-more-label');
const startBtn = document.querySelector('#start-btn');
const startBtnLabel = document.querySelector('#start-btn-label');

// Live HUD Elements
const flipCameraBtn = document.querySelector('#flip-camera-btn');
const liveTargetBtn = document.querySelector('#live-target-btn');
const snapshotBtn = document.querySelector('#snapshot-btn');
const switchModeBtn = document.querySelector('#switch-mode-btn');
const switchModeLabel = document.querySelector('#switch-mode-label');
const stopBtn = document.querySelector('#stop-btn');
const liveInfoCard = document.querySelector('#live-info-card');
const liveCardThumb = document.querySelector('#live-card-thumb');
const liveFaceGraphic = document.querySelector('#live-face-graphic');
const liveCardTitle = document.querySelector('#live-card-title');
const liveStatusText = document.querySelector('#live-status-text');
const livePresetText = document.querySelector('#live-preset-text');
const dismissLiveCardBtn = document.querySelector('#dismiss-live-card-btn');

// Target Modal
const viewTargetBtn = document.querySelector('#view-target-btn');
const closeModalBtn = document.querySelector('#close-modal-btn');
const targetModal = document.querySelector('#target-modal');
const modalTargetTitle = document.querySelector('#modal-target-title');
const modalTargetImg = document.querySelector('#modal-target-img');
const modalTargetLink = document.querySelector('#modal-target-link');

// Application State
let selectedKey = 'idcard'; // 'idcard' | 'demo' | 'face'
let activeExperience = null;
let toastTimeout = null;

function showToast(message, duration = 2200) {
  if (toastTimeout) clearTimeout(toastTimeout);
  toastEl.textContent = message;
  toastEl.classList.remove('hidden');
  toastTimeout = setTimeout(() => {
    toastEl.classList.add('hidden');
  }, duration);
}

function updateStatus(text, badgeClass = 'idle') {
  statusText.textContent = text;
  statusBadge.className = `status-pill ${badgeClass}`;
  if (liveStatusText) {
    liveStatusText.textContent = text;
  }
}

function showError(message) {
  errorBanner.textContent = message;
  errorBanner.classList.remove('hidden');
}

function clearError() {
  errorBanner.textContent = '';
  errorBanner.classList.add('hidden');
}

function setReticleVisible(visible) {
  const cfg = EXPERIENCES[selectedKey] || EXPERIENCES.idcard;
  if (visible && cfg.mode === 'image') {
    reticleFrame.style.aspectRatio = cfg.aspectRatio < 1 ? '16 / 10' : '3 / 4';
    scanReticle.classList.remove('hidden');
  } else {
    scanReticle.classList.add('hidden');
  }
}

function selectExperience(key) {
  if (!EXPERIENCES[key]) return;
  selectedKey = key;
  clearError();

  const cfg = EXPERIENCES[key];
  const isImage = cfg.mode === 'image';

  // Update Hero Showcase Stage
  stageTargetImg.src = cfg.imageSrc;
  stagePreviewBtn.classList.toggle('hidden', !isImage);
  stageFaceVisual.classList.toggle('hidden', isImage);
  stageChips.innerHTML = cfg.chips
    .map((chip) => `<span class="stage-chip">${chip}</span>`)
    .join('');

  // Update Featured Card
  featuredTitle.textContent = cfg.title;
  targetDimsChip.textContent = cfg.metaText;
  previewThumbImg.src = cfg.imageSrc;
  previewThumbImg.classList.toggle('hidden', !isImage);
  previewFaceGraphic.classList.toggle('hidden', isImage);
  viewMoreLabel.textContent = isImage ? 'View target image' : '468-Point Face Mesh';

  // Sync filter pills
  filterPills.forEach((pill) => {
    const isActive = pill.dataset.experience === key;
    pill.classList.toggle('active', isActive);
    pill.setAttribute('aria-selected', String(isActive));
  });

  // Sync dock active button
  dockBtns.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.dock === key);
  });

  // Sync modal
  modalTargetTitle.textContent = cfg.modalTitle;
  modalTargetImg.src = cfg.imageSrc;
  modalTargetLink.href = cfg.imageSrc;
}

// --- Modal Handlers ---
function openTargetModal() {
  const cfg = EXPERIENCES[selectedKey] || EXPERIENCES.idcard;
  if (cfg.mode !== 'image') {
    showToast('Face AR tracks your face live — no card needed');
    return;
  }
  modalTargetTitle.textContent = cfg.modalTitle;
  modalTargetImg.src = cfg.imageSrc;
  modalTargetLink.href = cfg.imageSrc;
  targetModal.classList.remove('hidden');
}

viewTargetBtn.addEventListener('click', openTargetModal);
stagePreviewBtn.addEventListener('click', openTargetModal);
dockPreviewBtn.addEventListener('click', openTargetModal);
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

// --- Filter Pills & Dock Listeners ---
filterPills.forEach((pill) => {
  pill.addEventListener('click', () => selectExperience(pill.dataset.experience));
});

dockBtns.forEach((btn) => {
  btn.addEventListener('click', () => selectExperience(btn.dataset.dock));
});

// --- Dynamic Preset / Accessory Strip ---
function renderControlStrip() {
  presetStrip.innerHTML = '';
  const cfg = EXPERIENCES[selectedKey] || EXPERIENCES.idcard;

  if (cfg.mode === 'image') {
    const presets = [
      { id: 'card', label: '3D ID Card' },
      { id: 'knot', label: 'Cyber Knot' },
      { id: 'crystal', label: 'Holo Crystal' }
    ];
    livePresetText.textContent = presets[0].label;

    presets.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.className = `strip-item ${idx === 0 ? 'active' : ''}`;
      btn.textContent = p.label;
      btn.addEventListener('click', () => {
        presetStrip.querySelectorAll('.strip-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        livePresetText.textContent = p.label;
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
    livePresetText.textContent = accessories[0].label;

    accessories.forEach((a, idx) => {
      const btn = document.createElement('button');
      btn.className = `strip-item ${idx === 0 ? 'active' : ''}`;
      btn.textContent = a.label;
      btn.addEventListener('click', () => {
        presetStrip.querySelectorAll('.strip-item').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        livePresetText.textContent = a.label;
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
  const cfg = EXPERIENCES[selectedKey] || EXPERIENCES.idcard;
  try {
    clearError();
    startBtn.disabled = true;
    startBtnLabel.textContent = 'Starting...';

    if (activeExperience) {
      activeExperience.stop();
      activeExperience = null;
    }

    if (cfg.mode === 'image') {
      activeExperience = new ImageARExperience({
        container: arContainer,
        targetSrc: cfg.mindSrc,
        aspectRatio: cfg.aspectRatio,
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

    arContainer.classList.add('live-framed');
    startScreen.classList.add('hidden');
    liveControls.classList.remove('hidden');
    liveInfoCard.classList.remove('hidden');
    liveCardTitle.textContent = cfg.title;
    liveCardThumb.src = cfg.imageSrc;
    liveCardThumb.classList.toggle('hidden', cfg.mode !== 'image');
    liveFaceGraphic.classList.toggle('hidden', cfg.mode === 'image');
    liveTargetBtn.classList.toggle('hidden', cfg.mode !== 'image');
    switchModeLabel.textContent = cfg.mode === 'image' ? 'Switch to Face AR' : 'Switch to Card AR';
    setReticleVisible(cfg.mode === 'image');
    renderControlStrip();

    showToast(cfg.mode === 'image' ? 'Point camera at target card' : 'Face tracking active');
  } catch (err) {
    console.error('AR initialization error:', err);
    if (activeExperience) {
      activeExperience.stop();
      activeExperience = null;
    }
    arContainer.classList.remove('live-framed');
    setReticleVisible(false);
    updateStatus('Camera Blocked', 'idle');
    const detail = err && err.message ? err.message : 'Camera permission denied or unavailable';
    showError(`Unable to start AR: ${detail}. Allow camera access and use localhost or HTTPS.`);
    showToast('Could not start camera');
  } finally {
    startBtn.disabled = false;
    startBtnLabel.textContent = 'Start AR';
  }
}

// --- Stop AR Experience ---
function stopAR() {
  if (activeExperience) {
    activeExperience.stop();
    activeExperience = null;
  }
  arContainer.classList.remove('live-framed');
  setReticleVisible(false);
  liveControls.classList.add('hidden');
  startScreen.classList.remove('hidden');
  updateStatus('Ready', 'idle');
}

// --- Live HUD Actions ---
dismissLiveCardBtn.addEventListener('click', () => {
  liveInfoCard.classList.add('hidden');
});

snapshotBtn.addEventListener('click', () => {
  if (!activeExperience) return;
  const cfg = EXPERIENCES[selectedKey] || EXPERIENCES.idcard;
  const video = activeExperience.getVideoElement();
  const canvas = activeExperience.getCanvasElement();
  const isMirrored = cfg.mode === 'face';

  const snapshotURL = captureARSnapshot(
    video,
    canvas,
    isMirrored,
    () => activeExperience.renderFrame()
  );
  if (snapshotURL) {
    showToast('Snapshot saved to downloads');
  } else {
    showToast('Snapshot failed');
  }
});

flipCameraBtn.addEventListener('click', () => {
  if (activeExperience && activeExperience.switchCamera) {
    activeExperience.switchCamera();
    showToast('Switching camera...');
  }
});

switchModeBtn.addEventListener('click', () => {
  const cfg = EXPERIENCES[selectedKey] || EXPERIENCES.idcard;
  const nextKey = cfg.mode === 'image' ? 'face' : 'idcard';
  stopAR();
  selectExperience(nextKey);
  startAR();
});

startBtn.addEventListener('click', startAR);
stopBtn.addEventListener('click', stopAR);
selectExperience('idcard');
