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
  soilBump: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  travertine: THREE.CanvasTexture;
  travertineBump: THREE.CanvasTexture;
  walnut: THREE.CanvasTexture;
  asphalt: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  dispose: () => void;
}

export function createArchitecturalTextures(): EstoraTextureSet {
  // 1. Seamless Desert Limestone & Sand (zero tiling grid seams)
  const [soilC, sCtx] = makeCanvas(512);
  const [soilBumpC, sbCtx] = makeCanvas(512);
  sCtx.fillStyle = '#9a876d';
  sCtx.fillRect(0, 0, 512, 512);

  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 512, 512);

  // Seamless periodic wind ripples (sinusoidal period = 512px)
  for (let y = 0; y < 512; y += 2) {
    const wave = Math.sin((y / 512) * Math.PI * 2 * 8);
    const alpha = Math.abs(wave) * 0.04;
    sCtx.fillStyle = wave > 0 ? `rgba(226,210,185,${alpha})` : `rgba(68,55,40,${alpha})`;
    sCtx.fillRect(0, y, 512, 2);
    const bVal = Math.floor(128 + wave * 18);
    sbCtx.fillStyle = `rgb(${bVal},${bVal},${bVal})`;
    sbCtx.fillRect(0, y, 512, 2);
  }
  for (let i = 0; i < 4500; i++) {
    const x = (i * 173 + (i % 29) * 17) % 512;
    const y = (i * 211 + (i % 31) * 13) % 512;
    sCtx.fillStyle = i % 2 === 0 ? 'rgba(232,218,194,0.05)' : 'rgba(65,52,38,0.05)';
    sCtx.fillRect(x, y, 3, 2);
  }

  const soil = new THREE.CanvasTexture(soilC);
  soil.wrapS = soil.wrapT = THREE.RepeatWrapping;
  soil.repeat.set(14, 14);
  soil.colorSpace = THREE.SRGBColorSpace;

  const soilBump = new THREE.CanvasTexture(soilBumpC);
  soilBump.wrapS = soilBump.wrapT = THREE.RepeatWrapping;
  soilBump.repeat.set(14, 14);

  // 2. Smooth Architectural Cast Concrete
  const [concC, cCtx] = makeCanvas(512);
  const [concBumpC, cbCtx] = makeCanvas(512);
  cCtx.fillStyle = '#97948d';
  cCtx.fillRect(0, 0, 512, 512);
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 128) {
    cCtx.fillStyle = (y / 128) % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.025)';
    cCtx.fillRect(0, y, 512, 126);
    cCtx.fillStyle = 'rgba(45,44,40,0.18)';
    cCtx.fillRect(0, y + 126, 512, 2);
    cbCtx.fillStyle = '#555555';
    cbCtx.fillRect(0, y + 126, 512, 2);
  }
  [128, 384].forEach((tx) => {
    [64, 192, 320, 448].forEach((ty) => {
      cCtx.fillStyle = 'rgba(42,40,36,0.45)';
      cCtx.beginPath();
      cCtx.arc(tx, ty, 3, 0, Math.PI * 2);
      cCtx.fill();
    });
  });

  const concrete = new THREE.CanvasTexture(concC);
  concrete.wrapS = concrete.wrapT = THREE.RepeatWrapping;
  concrete.repeat.set(2, 2);
  concrete.colorSpace = THREE.SRGBColorSpace;

  const concreteBump = new THREE.CanvasTexture(concBumpC);
  concreteBump.wrapS = concreteBump.wrapT = THREE.RepeatWrapping;
  concreteBump.repeat.set(2, 2);

  // 3. Honed Egyptian Travertine Cladding
  const [travC, tCtx] = makeCanvas(512);
  const [travBumpC, tbCtx] = makeCanvas(512);
  tCtx.fillStyle = '#ece4d5';
  tCtx.fillRect(0, 0, 512, 512);
  tbCtx.fillStyle = '#8a8a8a';
  tbCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    tCtx.fillStyle = `rgba(218,204,180,${0.09 + (row % 3) * 0.03})`;
    tCtx.fillRect(0, y, 512, 62);
    tCtx.fillStyle = 'rgba(115,108,96,0.28)';
    tCtx.fillRect(0, y + 62, 512, 2);
    tbCtx.fillStyle = '#3c3c3c';
    tbCtx.fillRect(0, y + 62, 512, 2);

    const offset = row % 2 === 0 ? 0 : 128;
    for (let x = offset; x < 512; x += 256) {
      tCtx.fillStyle = 'rgba(115,108,96,0.22)';
      tCtx.fillRect(x, y, 2, 64);
      tbCtx.fillStyle = '#444444';
      tbCtx.fillRect(x, y, 2, 64);
    }
  }
  for (let i = 0; i < 800; i++) {
    const x = (i * 89) % 512;
    const y = (i * 41) % 512;
    tCtx.fillStyle = i % 3 === 0 ? 'rgba(182,154,98,0.10)' : 'rgba(255,252,246,0.18)';
    tCtx.fillRect(x, y, 24 + (i % 28), 1.2);
  }

  const travertine = new THREE.CanvasTexture(travC);
  travertine.wrapS = travertine.wrapT = THREE.RepeatWrapping;
  travertine.repeat.set(2, 2);
  travertine.colorSpace = THREE.SRGBColorSpace;

  const travertineBump = new THREE.CanvasTexture(travBumpC);
  travertineBump.wrapS = travertineBump.wrapT = THREE.RepeatWrapping;
  travertineBump.repeat.set(2, 2);

  // 4. Walnut Timber Soffit
  const [walC, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#523826';
  wCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    wCtx.fillStyle = 'rgba(24,15,9,0.5)';
    wCtx.fillRect(x, 0, 2, 256);
    wCtx.fillStyle = 'rgba(138,94,62,0.16)';
    wCtx.fillRect(x + 4, 0, 6, 256);
  }
  const walnut = new THREE.CanvasTexture(walC);
  walnut.wrapS = walnut.wrapT = THREE.RepeatWrapping;
  walnut.repeat.set(4, 4);
  walnut.colorSpace = THREE.SRGBColorSpace;

  // 5. Smooth Asphalt Roadway
  const [asphC, aCtx] = makeCanvas(256);
  aCtx.fillStyle = '#222220';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 2500; i++) {
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.025)' : 'rgba(0,0,0,0.15)';
    aCtx.fillRect((i * 31) % 256, (i * 71) % 256, 2, 2);
  }
  const asphalt = new THREE.CanvasTexture(asphC);
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(32, 2);
  asphalt.colorSpace = THREE.SRGBColorSpace;

  // 6. Optical Pool Water Normal Map
  const [watNormC, wnCtx] = makeCanvas(256);
  const imgData = wnCtx.createImageData(256, 256);
  const data = imgData.data;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = (x / 256) * Math.PI * 2;
      const v = (y / 256) * Math.PI * 2;
      const dx =
        Math.cos(u * 4 + v * 2) * 0.32 +
        Math.cos(u * 9 - v * 5) * 0.18 +
        Math.sin(u * 14 + v * 11) * 0.1;
      const dy =
        Math.sin(v * 5 + u * 3) * 0.32 +
        Math.cos(v * 8 + u * 6) * 0.18 +
        Math.sin(v * 13 - u * 9) * 0.1;
      const idx = (y * 256 + x) * 4;
      data[idx] = Math.floor((dx * 0.5 + 0.5) * 255);
      data[idx + 1] = Math.floor((dy * 0.5 + 0.5) * 255);
      data[idx + 2] = 240;
      data[idx + 3] = 255;
    }
  }
  wnCtx.putImageData(imgData, 0, 0);
  const waterNormal = new THREE.CanvasTexture(watNormC);
  waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.repeat.set(4, 3);

  return {
    soil,
    soilBump,
    concrete,
    concreteBump,
    travertine,
    travertineBump,
    walnut,
    asphalt,
    waterNormal,
    dispose: () => {
      soil.dispose();
      soilBump.dispose();
      concrete.dispose();
      concreteBump.dispose();
      travertine.dispose();
      travertineBump.dispose();
      walnut.dispose();
      asphalt.dispose();
      waterNormal.dispose();
    },
  };
}
