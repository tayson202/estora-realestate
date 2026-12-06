import * as THREE from 'three';

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export interface EstoraTextureSet {
  soil: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  travertine: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  water: THREE.CanvasTexture;
  dispose: () => void;
}

export function createArchitecturalTextures(): EstoraTextureSet {
  // 1. Desert Limestone Soil
  const [soilCanvas, sCtx] = makeCanvas(512);
  sCtx.fillStyle = '#9b876c';
  sCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 6500; i++) {
    const x = (i * 73) % 512;
    const y = (i * 139 + (i % 17) * 7) % 512;
    const shade = (i % 5) - 2;
    sCtx.fillStyle = shade > 0 ? 'rgba(215,198,168,0.22)' : 'rgba(72,58,42,0.18)';
    sCtx.fillRect(x, y, (i % 4) + 1, (i % 3) + 1);
  }
  const soil = new THREE.CanvasTexture(soilCanvas);
  soil.wrapS = soil.wrapT = THREE.RepeatWrapping;
  soil.repeat.set(6, 6);
  soil.colorSpace = THREE.SRGBColorSpace;

  // 2. Cast Architectural Concrete
  const [concCanvas, cCtx] = makeCanvas(512);
  cCtx.fillStyle = '#9a9892';
  cCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 4000; i++) {
    const x = (i * 97) % 512;
    const y = (i * 53) % 512;
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(20,20,18,0.07)';
    cCtx.fillRect(x, y, 2, 2);
  }
  // Formwork panel seams
  cCtx.strokeStyle = 'rgba(40,40,38,0.22)';
  cCtx.lineWidth = 2;
  for (let p = 0; p < 512; p += 128) {
    cCtx.beginPath();
    cCtx.moveTo(0, p);
    cCtx.lineTo(512, p);
    cCtx.stroke();
    cCtx.beginPath();
    cCtx.moveTo(p, 0);
    cCtx.lineTo(p, 512);
    cCtx.stroke();
  }
  const concrete = new THREE.CanvasTexture(concCanvas);
  concrete.wrapS = concrete.wrapT = THREE.RepeatWrapping;
  concrete.repeat.set(3, 3);
  concrete.colorSpace = THREE.SRGBColorSpace;

  // 3. Warm Egyptian Travertine Limestone Cladding
  const [travCanvas, tCtx] = makeCanvas(512);
  tCtx.fillStyle = '#ece5d8';
  tCtx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 64) {
    tCtx.fillStyle = y % 128 === 0 ? 'rgba(214,202,182,0.28)' : 'rgba(246,243,237,0.35)';
    tCtx.fillRect(0, y, 512, 62);
    tCtx.fillStyle = 'rgba(137,134,127,0.28)';
    tCtx.fillRect(0, y + 62, 512, 2);
  }
  for (let i = 0; i < 600; i++) {
    const x = (i * 89) % 512;
    const y = (i * 41) % 512;
    tCtx.fillStyle = 'rgba(182,154,98,0.12)';
    tCtx.fillRect(x, y, 18 + (i % 24), 1.5);
  }
  const travertine = new THREE.CanvasTexture(travCanvas);
  travertine.wrapS = travertine.wrapT = THREE.RepeatWrapping;
  travertine.repeat.set(2, 2);
  travertine.colorSpace = THREE.SRGBColorSpace;

  // 4. Asphalt Boulevard
  const [asphCanvas, aCtx] = makeCanvas(256);
  aCtx.fillStyle = '#252523';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2400; i++) {
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.18)';
    aCtx.fillRect((i * 31) % 256, (i * 71) % 256, 2, 2);
  }
  const asphalt = new THREE.CanvasTexture(asphCanvas);
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(12, 2);
  asphalt.colorSpace = THREE.SRGBColorSpace;

  // 5. Turquoise Pool Caustics
  const [watCanvas, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#2e7d82';
  wCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    const x = (i * 59) % 256;
    const y = (i * 83) % 256;
    wCtx.strokeStyle = 'rgba(220,250,252,0.18)';
    wCtx.lineWidth = 1.5;
    wCtx.beginPath();
    wCtx.ellipse(x, y, 18, 8, (i % 6) * 0.4, 0, Math.PI * 2);
    wCtx.stroke();
  }
  const water = new THREE.CanvasTexture(watCanvas);
  water.wrapS = water.wrapT = THREE.RepeatWrapping;
  water.repeat.set(2, 2);
  water.colorSpace = THREE.SRGBColorSpace;

  return {
    soil,
    concrete,
    travertine,
    asphalt,
    water,
    dispose: () => {
      soil.dispose();
      concrete.dispose();
      travertine.dispose();
      asphalt.dispose();
      water.dispose();
    },
  };
}
