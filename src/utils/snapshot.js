import { playShutterSound } from './audio.js';

/**
 * Captures the current AR camera feed + Three.js WebGL overlay into a single PNG image.
 * Composites using object-cover geometry so the snapshot matches the live viewport.
 * @param {HTMLVideoElement} video
 * @param {HTMLCanvasElement} webglCanvas
 * @param {boolean} isMirrored
 * @param {() => void} [renderFrame]
 */
export function captureARSnapshot(video, webglCanvas, isMirrored = false, renderFrame = null) {
  if (!video || !webglCanvas) {
    console.warn('Cannot take snapshot: video or canvas is missing.');
    return null;
  }

  playShutterSound();

  // Ensure the WebGL drawing buffer has the latest frame before reading it
  if (typeof renderFrame === 'function') {
    renderFrame();
  }

  const width = webglCanvas.clientWidth || window.innerWidth;
  const height = webglCanvas.clientHeight || window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx.scale(dpr, dpr);

  // 1. Draw video background using cover fit matching MindAR's layout
  const vw = video.videoWidth || width;
  const vh = video.videoHeight || height;
  const videoAspect = vw / vh;
  const viewAspect = width / height;

  let drawW, drawH, offsetX, offsetY;
  if (videoAspect > viewAspect) {
    drawH = height;
    drawW = height * videoAspect;
  } else {
    drawW = width;
    drawH = width / videoAspect;
  }
  offsetX = -(drawW - width) / 2;
  offsetY = -(drawH - height) / 2;

  ctx.save();
  if (isMirrored) {
    ctx.translate(width, 0);
    ctx.scale(-1, 1);
  }
  ctx.drawImage(video, offsetX, offsetY, drawW, drawH);
  ctx.restore();

  // 2. Draw WebGL layer on top
  ctx.drawImage(webglCanvas, 0, 0, width, height);

  // 3. Add watermark
  ctx.save();
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 6;
  ctx.fillText('MindAR & Three.js', 18, height - 20);
  ctx.restore();

  const dataURL = canvas.toDataURL('image/png');
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const downloadLink = document.createElement('a');
  downloadLink.href = dataURL;
  downloadLink.download = `web-ar-snapshot-${timestamp}.png`;
  document.body.appendChild(downloadLink);
  downloadLink.click();
  document.body.removeChild(downloadLink);

  return dataURL;
}
