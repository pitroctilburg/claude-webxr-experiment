// Renderer, scene, camera and the player rig (dolly); lights.
import * as THREE from 'three';
import { VRButton } from 'three/addons/webxr/VRButton.js';

// ---------- Renderer, scene, camera ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.xr.enabled = true;
renderer.xr.setReferenceSpaceType('local-floor');
renderer.xr.setFoveation(1);
document.body.appendChild(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer));

const scene = new THREE.Scene();
const skyColor = 0xa8c8e0;
scene.background = new THREE.Color(skyColor);
scene.fog = new THREE.Fog(skyColor, 15, 55);

const EYE_HEIGHT = 1.6;
const camera = new THREE.PerspectiveCamera(70, window.innerWidth / window.innerHeight, 0.05, 200);
camera.position.set(0, EYE_HEIGHT, 0);

// The "dolly" is the player: we move/turn it, the camera (head) sits inside it.
const dolly = new THREE.Group();
dolly.position.set(0, 0, 4);
dolly.add(camera);
scene.add(dolly);

// ---------- Lights ----------
scene.add(new THREE.HemisphereLight(0xdfefff, 0x3a4a2a, 1.4));
const sun = new THREE.DirectionalLight(0xfff2dd, 2.2);
sun.position.set(20, 30, 10);
scene.add(sun);

export {
  camera, dolly, EYE_HEIGHT, renderer, scene
};
