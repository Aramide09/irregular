import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const gltfLoader = new GLTFLoader();

/**
 * Loads a GLTF / GLB model and normalizes its scale to fit inside targetSize.
 * @param {string} url - Path or URL to .gltf / .glb model
 * @param {number} targetSize - Desired bounding box max dimension in AR units (default: 0.6)
 * @returns {Promise<{model: THREE.Group, mixer: THREE.AnimationMixer|null, gltf: object}>}
 */
export async function loadGLTF(url, targetSize = 0.6) {
  return new Promise((resolve, reject) => {
    gltfLoader.load(
      url,
      (gltf) => {
        const model = gltf.scene;

        // Auto-center and normalize scale to fit nicely on the target
        const box = new THREE.Box3().setFromObject(model);
        const size = box.getSize(new THREE.Vector3());
        const center = box.getCenter(new THREE.Vector3());

        const maxDim = Math.max(size.x, size.y, size.z);
        if (maxDim > 0) {
          const scale = targetSize / maxDim;
          model.scale.setScalar(scale);
          model.position.x = -center.x * scale;
          model.position.y = -center.y * scale;
          model.position.z = -center.z * scale;
        }

        // Enable shadows and environmental reflections
        model.traverse((child) => {
          if (child.isMesh) {
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });

        // Setup AnimationMixer if animations are present
        let mixer = null;
        if (gltf.animations && gltf.animations.length > 0) {
          mixer = new THREE.AnimationMixer(model);
          const action = mixer.clipAction(gltf.animations[0]);
          action.play();
        }

        resolve({ model, mixer, gltf });
      },
      (xhr) => {
        if (xhr.lengthComputable) {
          const percent = Math.round((xhr.loaded / xhr.total) * 100);
          console.log(`Loading 3D model: ${percent}%`);
        }
      },
      (error) => {
        console.error('Error loading GLTF model:', error);
        reject(error);
      }
    );
  });
}
