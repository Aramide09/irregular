import * as THREE from 'three';
import { MindARThree } from 'mind-ar/dist/mindar-image-three.prod.js';
import { playTargetFound, playTargetLost, playTapSound } from '../utils/audio.js';

const THEME_COLORS = [
  { hex: 0x38bdf8, css: '#38bdf8', emissive: 0x0369a1, name: 'Cyan' },
  { hex: 0x10b981, css: '#10b981', emissive: 0x047857, name: 'Emerald' },
  { hex: 0xf59e0b, css: '#f59e0b', emissive: 0xb45309, name: 'Amber' },
  { hex: 0xa855f7, css: '#a855f7', emissive: 0x6b21a8, name: 'Violet' }
];

export class ImageARExperience {
  constructor({
    container,
    targetSrc = '/assets/targets.mind',
    aspectRatio = 1280 / 960, // Default 3:4 portrait aspect ratio matching targets.mind
    onStatusChange,
    onTargetStateChange
  }) {
    this.container = container;
    this.targetSrc = targetSrc;
    this.aspectRatio = aspectRatio;
    this.onStatusChange = onStatusChange || (() => {});
    this.onTargetStateChange = onTargetStateChange || (() => {});

    this.mindarThree = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.anchor = null;

    // Interactive 3D objects
    this.activePreset = 'card'; // 'card' | 'knot' | 'crystal'
    this.themeIndex = 0;
    this.showingInfoPanel = false;
    this.modelGroups = {};
    this.interactiveObjects = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.isRunning = false;
    this.clock = new THREE.Clock();

    this._onPointerDown = this._handlePointerDown.bind(this);
  }

  async start() {
    this.onStatusChange('Loading AR Engine...', 'scanning');

    // 1. Initialize MindARThree
    this.mindarThree = new MindARThree({
      container: this.container,
      imageTargetSrc: this.targetSrc,
      filterMinCF: 0.001,
      filterBeta: 1000,
      warmupTolerance: 5,
      missTolerance: 5,
      uiLoading: 'no',
      uiScanning: 'no'
    });

    this.renderer = this.mindarThree.renderer;
    this.scene = this.mindarThree.scene;
    this.camera = this.mindarThree.camera;

    // 2. Setup Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.4);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.5);
    dirLight.position.set(2, 4, 3);
    this.scene.add(dirLight);

    const pointLight = new THREE.PointLight(0x38bdf8, 3.0, 10);
    pointLight.position.set(0, 0, 1.5);
    this.scene.add(pointLight);
    this.pointLight = pointLight;

    // 3. Anchor Setup (Index 0 is first image in the .mind file)
    this.anchor = this.mindarThree.addAnchor(0);

    // Build 3D Models matched to target aspect ratio
    this._buildSceneContent();

    // 4. Tracking event hooks
    this.anchor.onTargetFound = () => {
      playTargetFound();
      this.onStatusChange('Target Locked', 'detected');
      this.onTargetStateChange(true);
    };

    this.anchor.onTargetLost = () => {
      playTargetLost();
      this.onStatusChange('Scanning target...', 'scanning');
      this.onTargetStateChange(false);
    };

    // 5. Start camera and vision engine
    await this.mindarThree.start();
    this.isRunning = true;
    this.onStatusChange('Scanning target...', 'scanning');
    this.onTargetStateChange(false);

    // 6. Listen for touch / click interactions on 3D elements
    this.container.addEventListener('pointerdown', this._onPointerDown);

    // 7. Render Loop
    this.renderer.setAnimationLoop(() => {
      this._update();
    });
  }

  _createPanelTexture({ title, lines = [], accentColor = '#38bdf8', bgColor = 'rgba(13, 25, 48, 0.92)' }) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = accentColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, canvas.width - 12, canvas.height - 12);

    ctx.fillStyle = accentColor;
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(title, canvas.width / 2, lines.length > 1 ? 66 : 95);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = lines.length > 1 ? '21px system-ui, -apple-system, sans-serif' : '24px system-ui, -apple-system, sans-serif';
    lines.forEach((line, i) => {
      const y = lines.length > 1 ? 122 + i * 38 : 155;
      ctx.fillText(line, canvas.width / 2, y);
    });

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  _createButtonTexture(label, bgHex = '#2563eb') {
    const canvas = document.createElement('canvas');
    canvas.width = 384;
    canvas.height = 112;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = bgHex;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 34px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, canvas.width / 2, canvas.height / 2);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }

  _buildCornerBrackets(width, height, color = 0x38bdf8) {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide });
    const armLen = 0.14;
    const thick = 0.018;
    const halfW = width / 2;
    const halfH = height / 2;

    const corners = [
      [-1, 1],
      [1, 1],
      [-1, -1],
      [1, -1]
    ];

    corners.forEach(([sx, sy]) => {
      const hBar = new THREE.Mesh(new THREE.PlaneGeometry(armLen, thick), mat);
      hBar.position.set(sx * (halfW - armLen / 2), sy * halfH, 0.01);
      group.add(hBar);

      const vBar = new THREE.Mesh(new THREE.PlaneGeometry(thick, armLen), mat);
      vBar.position.set(sx * halfW, sy * (halfH - armLen / 2), 0.01);
      group.add(vBar);
    });

    this.cornerMat = mat;
    return group;
  }

  _buildSceneContent() {
    this.contentGroup = new THREE.Group();
    this.anchor.group.add(this.contentGroup);

    const targetW = 1;
    const targetH = this.aspectRatio;

    // Glowing AR corner brackets framing the card
    const brackets = this._buildCornerBrackets(targetW, targetH, THEME_COLORS[0].hex);
    this.contentGroup.add(brackets);

    // --- Preset 1: 3D AR Identity Overlay (Default for CIH Native ID Card) ---
    const cardGroup = new THREE.Group();

    const holoPlaneGeo = new THREE.PlaneGeometry(targetW * 0.92, targetH * 0.92);
    const holoPlaneMat = new THREE.MeshStandardMaterial({
      color: 0x0a192f,
      metalness: 0.85,
      roughness: 0.25,
      transparent: true,
      opacity: 0.45
    });
    const holoPlane = new THREE.Mesh(holoPlaneGeo, holoPlaneMat);
    holoPlane.position.set(0, 0, 0.012);
    cardGroup.add(holoPlane);

    // Header Badge
    const badgeGeo = new THREE.PlaneGeometry(0.84, 0.42);
    const badgeMat = new THREE.MeshBasicMaterial({
      map: this._createPanelTexture({
        title: 'CIH NATIVE PASS',
        lines: ['ENTRY: 10AM  •  EXIT: 4PM'],
        accentColor: THEME_COLORS[0].css
      }),
      transparent: true
    });
    const badgeMesh = new THREE.Mesh(badgeGeo, badgeMat);
    badgeMesh.position.set(0, targetH * 0.24, 0.08);
    badgeMesh.userData = { name: 'ID Header', action: 'toggle-info' };
    cardGroup.add(badgeMesh);
    this.badgeMesh = badgeMesh;
    this.interactiveObjects.push(badgeMesh);

    // Floating Return Info Plaque (toggled via Return Info button)
    const infoGeo = new THREE.PlaneGeometry(0.88, 0.44);
    const infoMat = new THREE.MeshBasicMaterial({
      map: this._createPanelTexture({
        title: 'RETURN ADDRESS',
        lines: [
          'Plot 504, Adjacent Elibel School',
          '5th Ave, Abesan Estate, Ipaja-Lagos'
        ],
        accentColor: '#10b981',
        bgColor: 'rgba(6, 32, 27, 0.95)'
      }),
      transparent: true
    });
    const infoMesh = new THREE.Mesh(infoGeo, infoMat);
    infoMesh.position.set(0, -targetH * 0.02, 0.14);
    infoMesh.visible = false;
    cardGroup.add(infoMesh);
    this.infoMesh = infoMesh;

    // 3D Floating Emblem
    const avatarGeo = new THREE.OctahedronGeometry(0.14, 1);
    const avatarMat = new THREE.MeshStandardMaterial({
      color: THEME_COLORS[0].hex,
      emissive: THEME_COLORS[0].emissive,
      emissiveIntensity: 0.6,
      metalness: 0.85,
      roughness: 0.15
    });
    const avatar = new THREE.Mesh(avatarGeo, avatarMat);
    avatar.position.set(0, -targetH * 0.03, 0.16);
    avatar.userData = { name: 'AR Emblem', type: 'preset-object' };
    cardGroup.add(avatar);
    this.avatar = avatar;
    this.interactiveObjects.push(avatar);

    // Labeled Interactive 3D Action Buttons
    const btnGeo = new THREE.BoxGeometry(0.42, 0.12, 0.04);

    const btn1SideMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.3 });
    const btn1FrontMat = new THREE.MeshBasicMaterial({ map: this._createButtonTexture('RETURN INFO', '#2563eb') });
    const btn1 = new THREE.Mesh(btnGeo, [
      btn1SideMat, btn1SideMat, btn1SideMat, btn1SideMat, btn1FrontMat, btn1SideMat
    ]);
    btn1.position.set(-0.23, -targetH * 0.31, 0.07);
    btn1.userData = { name: 'Return Info', action: 'toggle-info' };
    cardGroup.add(btn1);
    this.interactiveObjects.push(btn1);

    const btn2SideMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.3 });
    const btn2FrontMat = new THREE.MeshBasicMaterial({ map: this._createButtonTexture('CYCLE GLOW', '#10b981') });
    const btn2 = new THREE.Mesh(btnGeo, [
      btn2SideMat, btn2SideMat, btn2SideMat, btn2SideMat, btn2FrontMat, btn2SideMat
    ]);
    btn2.position.set(0.23, -targetH * 0.31, 0.07);
    btn2.userData = { name: 'Cycle Glow', action: 'color' };
    cardGroup.add(btn2);
    this.interactiveObjects.push(btn2);

    this.modelGroups['card'] = cardGroup;
    this.contentGroup.add(cardGroup);

    // --- Preset 2: Animated Torus Knot ---
    const knotGroup = new THREE.Group();
    knotGroup.visible = false;
    const knotGeo = new THREE.TorusKnotGeometry(0.22, 0.06, 128, 32);
    const knotMat = new THREE.MeshStandardMaterial({
      color: 0x00f0ff,
      metalness: 0.85,
      roughness: 0.15,
      emissive: 0x003366,
      emissiveIntensity: 0.5
    });
    const knotMesh = new THREE.Mesh(knotGeo, knotMat);
    knotMesh.position.set(0, 0, 0.22);
    knotMesh.userData = { name: 'Cyber Knot', type: 'preset-object' };
    knotGroup.add(knotMesh);
    this.knotMesh = knotMesh;
    this.modelGroups['knot'] = knotGroup;
    this.interactiveObjects.push(knotMesh);
    this.contentGroup.add(knotGroup);

    // --- Preset 3: Holographic Floating Crystal ---
    const crystalGroup = new THREE.Group();
    crystalGroup.visible = false;
    const crystalGeo = new THREE.OctahedronGeometry(0.25, 0);
    const crystalMat = new THREE.MeshPhysicalMaterial({
      color: 0xff007f,
      emissive: 0x440022,
      emissiveIntensity: 0.4,
      roughness: 0.1,
      metalness: 0.1,
      transmission: 0.6,
      thickness: 0.5
    });
    const crystalMesh = new THREE.Mesh(crystalGeo, crystalMat);
    crystalMesh.position.set(0, 0, 0.24);
    crystalMesh.userData = { name: 'Holo Crystal', type: 'preset-object' };
    crystalGroup.add(crystalMesh);
    this.crystalMesh = crystalMesh;

    const ringGeo = new THREE.TorusGeometry(0.34, 0.016, 16, 64);
    const ringMat = new THREE.MeshStandardMaterial({ color: 0xffe600, metalness: 0.9, roughness: 0.1 });
    const ringMesh1 = new THREE.Mesh(ringGeo, ringMat);
    ringMesh1.position.copy(crystalMesh.position);
    ringMesh1.rotation.x = Math.PI / 3;
    crystalGroup.add(ringMesh1);
    this.ringMesh1 = ringMesh1;

    this.modelGroups['crystal'] = crystalGroup;
    this.interactiveObjects.push(crystalMesh);
    this.contentGroup.add(crystalGroup);
  }

  setPreset(presetName) {
    if (!this.modelGroups[presetName]) return;
    this.activePreset = presetName;
    Object.keys(this.modelGroups).forEach((key) => {
      this.modelGroups[key].visible = key === presetName;
    });
  }

  _cycleTheme() {
    this.themeIndex = (this.themeIndex + 1) % THEME_COLORS.length;
    const theme = THEME_COLORS[this.themeIndex];

    if (this.cornerMat) this.cornerMat.color.setHex(theme.hex);
    if (this.pointLight) this.pointLight.color.setHex(theme.hex);
    if (this.avatar) {
      this.avatar.material.color.setHex(theme.hex);
      this.avatar.material.emissive.setHex(theme.emissive);
    }
    if (this.knotMesh) this.knotMesh.material.color.setHex(theme.hex);
    if (this.crystalMesh) this.crystalMesh.material.color.setHex(theme.hex);
  }

  _handlePointerDown(e) {
    if (!this.renderer || !this.camera) return;

    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    this.raycaster.setFromCamera(this.pointer, this.camera);
    const intersects = this.raycaster.intersectObjects(this.interactiveObjects, true);

    if (intersects.length > 0) {
      const hit = intersects[0].object;
      playTapSound();

      const origScale = hit.scale.clone();
      hit.scale.multiplyScalar(1.25);
      setTimeout(() => {
        hit.scale.copy(origScale);
      }, 150);

      if (hit.userData.action === 'toggle-info' && this.infoMesh) {
        this.showingInfoPanel = !this.showingInfoPanel;
        this.infoMesh.visible = this.showingInfoPanel;
        if (this.avatar) this.avatar.visible = !this.showingInfoPanel;
      } else if (hit.userData.action === 'color') {
        this._cycleTheme();
      } else if (hit.material && !Array.isArray(hit.material) && hit.material.color && !hit.material.map) {
        const randColor = Math.floor(Math.random() * 0xffffff);
        hit.material.color.setHex(randColor);
      }
    }
  }

  _update() {
    if (!this.isRunning) return;
    const delta = this.clock.getDelta();
    const elapsedTime = this.clock.getElapsedTime();

    if (this.knotMesh && this.modelGroups['knot'].visible) {
      this.knotMesh.rotation.x += 1.3 * delta;
      this.knotMesh.rotation.y += 1.8 * delta;
    }

    if (this.crystalMesh && this.modelGroups['crystal'].visible) {
      this.crystalMesh.rotation.y += 1.5 * delta;
      this.crystalMesh.rotation.z += 0.8 * delta;
      if (this.ringMesh1) {
        this.ringMesh1.rotation.z -= 2.2 * delta;
      }
    }

    if (this.avatar && this.modelGroups['card'].visible && this.avatar.visible) {
      this.avatar.rotation.y += 1.6 * delta;
      this.avatar.position.z = 0.16 + Math.sin(elapsedTime * 3) * 0.03;
    }

    if (this.pointLight) {
      this.pointLight.position.x = Math.sin(elapsedTime * 2) * 0.4;
      this.pointLight.position.y = Math.cos(elapsedTime * 2) * 0.4;
    }

    this.renderer.render(this.scene, this.camera);
  }

  renderFrame() {
    if (this.renderer && this.scene && this.camera) {
      this.renderer.render(this.scene, this.camera);
    }
  }

  getVideoElement() {
    return this.mindarThree ? this.mindarThree.video : null;
  }

  getCanvasElement() {
    return this.renderer ? this.renderer.domElement : null;
  }

  switchCamera() {
    if (this.mindarThree) {
      this.mindarThree.switchCamera();
    }
  }

  stop() {
    this.isRunning = false;
    this.container.removeEventListener('pointerdown', this._onPointerDown);
    if (this.renderer) {
      this.renderer.setAnimationLoop(null);
    }
    if (this.mindarThree) {
      try {
        this.mindarThree.stop();
      } catch (e) {
        console.warn('MindAR stop warning:', e);
      }
    }
    this.container.innerHTML = '';
    this.onTargetStateChange(false);
    this.onStatusChange('Stopped', 'idle');
  }
}
