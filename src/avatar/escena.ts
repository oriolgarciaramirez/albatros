import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export function creaEscena(canvas: HTMLCanvasElement, vinil: boolean) {
  const r = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true, powerPreference: 'low-power' });
  r.toneMapping = T.NeutralToneMapping; r.toneMappingExposure = 0.92; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap;
  const s = new T.Scene(), pm = new T.PMREMGenerator(r), amb = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
  s.environment = amb; s.environmentIntensity = vinil ? 0.44 : 0.5;
  const clau = new T.DirectionalLight('#fff3e2', 2.35); clau.position.set(-13, 34, 26); clau.target.position.set(0, 10, 0); clau.castShadow = true; clau.shadow.mapSize.set(1024, 1024); clau.shadow.radius = 5; clau.shadow.bias = -0.0006; clau.shadow.normalBias = 0.06;
  Object.assign(clau.shadow.camera, { left: -20, right: 20, top: 20, bottom: -16, near: 1, far: 80 });
  const contra = new T.DirectionalLight('#d8e8ff', 1.0); contra.position.set(12, 14, -14); contra.target.position.set(0, 9, 0);
  const cara = new T.DirectionalLight('#ffffff', 0.62); cara.position.set(4, 7, 24); cara.target.position.set(0, 10, 0);
  s.add(cara, cara.target, clau, clau.target, contra, contra.target, new T.HemisphereLight('#eaf4ff', '#5d7a55', 0.35));
  const terra = new T.Mesh(new T.CircleGeometry(60, 48), new T.ShadowMaterial({ opacity: 0.28 })); terra.rotation.x = -Math.PI / 2; terra.receiveShadow = true; s.add(terra);
  const c = new T.PerspectiveCamera(26, 1, 1, 200);
  return { r, s, c, llenca: () => { amb.dispose(); terra.geometry.dispose(); (terra.material as T.Material).dispose(); r.dispose(); } };
}
