import { Compiler } from 'mind-ar/dist/mindar-image.prod.js';

/**
 * Compiles an image element or image URL into MindAR binary target data (.mind).
 * @param {HTMLImageElement|string} imageSource - An image element or URL string
 * @param {function(number): void} onProgress - Callback receiving progress percentage (0 - 100)
 * @returns {Promise<{blobUrl: string, buffer: Uint8Array, dimensions: [number, number]}>}
 */
export async function compileTargetImage(imageSource, onProgress = () => {}) {
  let img;
  if (typeof imageSource === 'string') {
    img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = imageSource;
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error(`Failed to load target image from ${imageSource}`));
    });
  } else {
    img = imageSource;
  }

  const compiler = new Compiler();
  await compiler.compileImageTargets([img], (percent) => {
    onProgress(Math.round(percent));
  });

  const buffer = compiler.exportData();
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  const blobUrl = URL.createObjectURL(blob);

  return {
    blobUrl,
    buffer,
    width: img.width,
    height: img.height
  };
}
