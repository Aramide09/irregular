import * as THREE from 'three';
import { MindARThree } from 'mind-ar/dist/mindar-face-three.prod.js';
import { playTargetFound, playTargetLost, playTapSound } from '../utils/audio.js';

export class FaceARExperience {
  constructor({ container, onStatusChange }) {
    this.container = container;
    this.onStatusChange = onStatusChange || (() => {});

    this.mindarThree = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;

    this.activeAccessory = 'glasses'; // 'glasses' | 'crown' | 'visor'
    this.accessories = {};
    this.isRunning = false;
    this.clock = new THREE.Clock();
  }

  async start() {
    this.onStatusChange('Starting Face AR...', 'scanning');

    // 1. Initialize MindAR Face Tracking
    this.mindarThree = new MindARThree({
      container: this.container,
      uiLoading: 'no',
      uiScanning: 'no'
    });

    this.renderer = this.mindarThree.renderer;
    this.scene = this.mindarThree.scene;
    this.camera = this.mindarThree.camera;

    // 2. Setup Lighting
    const ambientLight = new THREE.AmbientLight(0xffffff, 1.5);
    this.scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 2.0);
    dirLight.position.set(0, 5, 5);
    this.scene.add(dirLight);

    // 3. Setup Face Anchors
    // Landmark 168: Midpoint between eyes / nose bridge
    this.eyeAnchor = this.mindarThree.addAnchor(168);
    // Landmark 10: Top of forehead
    this.foreheadAnchor = this.mindarThree.addAnchor(10);

    // 4. Build 3D Face Accessories
    this._buildAccessories();

    // 5. Start camera and MediaPipe vision pipeline
    await this.mindarThree.start();
    this.isRunning = true;
    this.onStatusChange('Tracking Face...', 'detected');
    playTargetFound();

    // 6. Animation render loop
    this.renderer.setAnimationLoop(() => {
      this._update();
    });
  }

  _buildAccessories() {
    // --- 1. Stylish 3D Sunglasses (Attached to Landmark 168) ---
    const glassesGroup = new THREE.Group();
    glassesGroup.scale.set(0.08, 0.08, 0.08);

    // Dark tinted lens material
    const lensMat = new THREE.MeshPhysicalMaterial({
      color: 0x111111,
      metalness: 0.9,
      roughness: 0.1,
      transmission: 0.3,
      reflectivity: 0.9
    });

    // Gold / chrome frame material
    const frameMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      metalness: 0.95,
      roughness: 0.2
    });

    // Left & Right Lenses
    const lensGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.04, 32);
    lensGeo.rotateX(Math.PI / 2);

    const leftLens = new THREE.Mesh(lensGeo, lensMat);
    leftLens.position.set(-0.45, 0, 0.1);
    glassesGroup.add(leftLens);

    const rightLens = new THREE.Mesh(lensGeo, lensMat);
    rightLens.position.set(0.45, 0, 0.1);
    glassesGroup.add(rightLens);

    // Frames (Torus rims)
    const rimGeo = new THREE.TorusGeometry(0.36, 0.03, 16, 32);
    const leftRim = new THREE.Mesh(rimGeo, frameMat);
    leftRim.position.copy(leftLens.position);
    glassesGroup.add(leftRim);

    const rightRim = new THREE.Mesh(rimGeo, frameMat);
    rightRim.position.copy(rightLens.position);
    glassesGroup.add(rightRim);

    // Bridge
    const bridgeGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.3, 16);
    bridgeGeo.rotateZ(Math.PI / 2);
    const bridge = new THREE.Mesh(bridgeGeo, frameMat);
    bridge.position.set(0, 0.08, 0.1);
    glassesGroup.add(bridge);

    this.eyeAnchor.group.add(glassesGroup);
    this.accessories['glasses'] = glassesGroup;

    // --- 2. Cyberpunk Halo / Crown (Attached to Landmark 10) ---
    const crownGroup = new THREE.Group();
    crownGroup.scale.set(0.1, 0.1, 0.1);
    crownGroup.position.set(0, 0.2, 0);
    crownGroup.visible = false;

    const haloGeo = new THREE.TorusGeometry(0.65, 0.03, 16, 64);
    haloGeo.rotateX(Math.PI / 2.2);
    const haloMat = new THREE.MeshStandardMaterial({
      color: 0x00ffff,
      emissive: 0x00e5ff,
      emissiveIntensity: 0.8,
      metalness: 0.5,
      roughness: 0.2
    });
    const haloMesh = new THREE.Mesh(haloGeo, haloMat);
    crownGroup.add(haloMesh);
    this.haloMesh = haloMesh;

    // Orbiting gems on the crown
    const gemGeo = new THREE.OctahedronGeometry(0.08, 0);
    const gemMat = new THREE.MeshStandardMaterial({
      color: 0xff0077,
      emissive: 0xff0055,
      emissiveIntensity: 0.7
    });
    const gem = new THREE.Mesh(gemGeo, gemMat);
    gem.position.set(0, 0.2, 0.65);
    crownGroup.add(gem);

    this.foreheadAnchor.group.add(crownGroup);
    this.accessories['crown'] = crownGroup;

    // --- 3. Futuristic Sci-Fi Visor (Attached to Landmark 168) ---
    const visorGroup = new THREE.Group();
    visorGroup.scale.set(0.08, 0.08, 0.08);
    visorGroup.visible = false;

    const visorGeo = new THREE.CylinderGeometry(0.85, 0.85, 0.28, 32, 1, false, 0, Math.PI);
    visorGeo.rotateZ(Math.PI / 2);
    visorGeo.rotateY(Math.PI / 2);
    const visorMat = new THREE.MeshPhysicalMaterial({
      color: 0x00ff88,
      emissive: 0x00aa44,
      emissiveIntensity: 0.6,
      transparent: true,
      opacity: 0.75,
      metalness: 0.8,
      roughness: 0.1
    });
    const visorMesh = new THREE.Mesh(visorGeo, visorMat);
    visorMesh.position.set(0, 0.05, 0.15);
    visorGroup.add(visorMesh);

    this.eyeAnchor.group.add(visorGroup);
    this.accessories['visor'] = visorGroup;
  }

  setAccessory(accessoryName) {
    if (!this.accessories[accessoryName]) return;
    playTapSound();
    this.activeAccessory = accessoryName;
    Object.keys(this.accessories).forEach((key) => {
      this.accessories[key].visible = key === accessoryName;
    });
  }

  _update() {
    if (!this.isRunning) return;
    const delta = this.clock.getDelta();

    // Rotate Crown / Halo
    if (this.haloMesh && this.accessories['crown'].visible) {
      this.haloMesh.rotation.z += 1.2 * delta;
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
    if (this.renderer) {
      this.renderer.setAnimationLoop(null);
    }
    if (this.mindarThree) {
      try {
        this.mindarThree.stop();
      } catch (e) {
        console.warn('MindAR Face stop warning:', e);
      }
    }
    this.container.innerHTML = '';
    this.onStatusChange('Stopped', 'idle');
    playTargetLost();
  }
}
