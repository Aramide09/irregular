# Web AR Studio (MindAR & Three.js)

An interactive Web Augmented Reality studio scaffolded with **Vite (Vanilla JavaScript)**, powered by **MindAR** and **Three.js**.

---

## Features

- **Dual AR Tracking Modes**:
  - **Image Tracking**: Real-time planar image tracking against compiled `.mind` target files (preconfigured with your **CIH Native ID Card** `targets.mind` and the sample `card.mind`).
  - **Face Tracking**: Real-time 3D facial landmark tracking and virtual try-on accessories.
- **Interactive 3D Experiences**:
  - **3D ID Card Overlay**: Portrait-aligned holographic pass (`CIH NATIVE PASS`, `ENTRY: 10AM • EXIT: 4PM`), animated 3D emblem, and interactive 3D buttons.
  - **Cyber Knot**: Animated metallic torus knot with emissive glow.
  - **Holo Crystal**: Multi-faceted refraction crystal with orbiting planetary ring.
  - **Face Accessories**: 3D Tinted Sunglasses (nose bridge anchor), Cyberpunk Neon Crown (forehead anchor), and Sci-Fi Visor.
- **Touch & Click Raycasting**:
  - Tap or click on 3D elements in AR to trigger bounce animations, color cycling, links, and sound chimes.
- **Camera Snapshot Tool**:
  - Real-time photo capture combining the camera video feed with the Three.js WebGL overlay into a PNG download.
- **Zero-Dependency Web Audio Synthesizer**:
  - Synthesized audio feedback for target detection, target loss, taps, and shutter clicks.
- **HTTPS Dev Server**:
  - Configured with `@vitejs/plugin-basic-ssl` for camera access on desktop and mobile over Wi-Fi.

---

## Quick Start

### 1. Run the Development Server

For desktop (`http://localhost:5173/`):
```bash
npm run dev
```

For mobile devices over local Wi-Fi (requires HTTPS for camera access):
```bash
npm run dev:https
```

The console will display:
- **Local:** `http://localhost:5173/` (or `https://localhost:5173/` with `dev:https`)
- **Network:** `https://<your-ip>:5173/` (for mobile testing over Wi-Fi when running `npm run dev:https`)

> [!TIP]
> When testing on mobile devices, open the Network URL on your phone's browser. Accept the local self-signed HTTPS certificate prompt to allow camera access.

### 2. Testing Image Tracking
1. Select **Image Tracking** on the start screen.
2. Choose **CIH Native ID Card (targets.mind)** (default) or **Sample Demo Card (card.mind)**.
3. Click **View Target Image** to preview [`public/assets/idcard.jpg`](public/assets/idcard.jpg) (or point your camera at your physical card).
4. Click **Launch AR Camera**, grant camera permission, and aim at the card.

### 3. Testing Face Tracking
1. Select **Face Tracking** on the start screen.
2. Click **Launch AR Camera** and switch between **Sunglasses**, **Neon Crown**, and **Sci-Fi Visor** from the live control strip.

---

## Project Architecture

```text
├── public/
│   ├── assets/
│   │   ├── targets.mind       # Compiled MindAR target for CIH Native ID Card (960x1280)
│   │   ├── idcard.jpg         # CIH Native ID Card target image
│   │   ├── card.mind          # Sample MindAR demo target
│   │   └── card.png           # Sample demo target image
│   └── favicon.svg
├── src/
│   ├── ar/
│   │   ├── compiler.js        # Browser-side .mind target compiler utility
│   │   ├── face-ar.js         # Face Tracking controller & 3D accessories
│   │   └── image-ar.js        # Image Tracking controller, 3D presets & raycaster
│   ├── utils/
│   │   ├── audio.js           # Web Audio synthesized sound effects
│   │   └── snapshot.js        # AR photo composite & PNG downloader
│   ├── loaders.js             # Three.js GLTFLoader helper for custom .glb models
│   ├── main.js                # Application orchestrator & UI manager
│   └── style.css              # Responsive glassmorphism HUD & mobile layout
├── index.html                 # Main viewport, HUD overlays, modals
├── vite.config.js             # Vite configuration with HTTPS & network host
└── package.json               # Project scripts & dependencies
```

---

## Adding Custom 3D Models (.glb / .gltf)

Load custom 3D models using [`src/loaders.js`](src/loaders.js):

```javascript
import { loadGLTF } from '../loaders.js';

const { model, mixer } = await loadGLTF('/models/my-character.glb', 0.6);
this.anchor.group.add(model);
```

---

## Production Build

```bash
npm run build
npm run preview
```

---

## Deploying to Vercel

This repository is preconfigured for Vercel via [`vercel.json`](vercel.json):
- **Framework Preset:** Vite (`dist` output directory)
- **Install Command:** `npm ci --ignore-scripts` (skips native `canvas` compilation used only for MindAR's Node offline compiler)
- **Node.js Version:** `22.x` (configured in [`package.json`](package.json))
- **Headers:** `Permissions-Policy: camera=(self)` and `application/octet-stream` for `.mind` target files over Vercel's automatic HTTPS

To deploy:
1. Import `Aramide09/irregular` in [Vercel](https://vercel.com/new) (or run `npx vercel --prod` from the project directory).
2. Vercel will automatically detect `vercel.json` and deploy with HTTPS enabled for mobile and desktop Web AR cameras.
