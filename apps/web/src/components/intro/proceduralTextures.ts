import * as THREE from 'three';

function makeCanvas(size = 1024): [HTMLCanvasElement, CanvasRenderingContext2D] {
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
  // 1. Desert Limestone Soil + Bump
  const [soilC, sCtx] = makeCanvas(512);
  const [soilBumpC, sbCtx] = makeCanvas(512);
  sCtx.fillStyle = '#9c886e';
  sCtx.fillRect(0, 0, 512, 512);
  sbCtx.fillStyle = '#808080';
  sbCtx.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 14000; i++) {
    const x = (i * 73 + (i % 19) * 11) % 512;
    const y = (i * 139 + (i % 23) * 13) % 512;
    const w = (i % 4) + 1;
    const h = (i % 3) + 1;
    const bright = i % 7;
    sCtx.fillStyle =
      bright > 4
        ? 'rgba(222,206,178,0.22)'
        : bright < 2
          ? 'rgba(68,54,39,0.22)'
          : 'rgba(138,118,92,0.16)';
    sCtx.fillRect(x, y, w, h);

    sbCtx.fillStyle = bright > 3 ? 'rgba(210,210,210,0.25)' : 'rgba(50,50,50,0.25)';
    sbCtx.fillRect(x, y, w, h);
  }
  const soil = new THREE.CanvasTexture(soilC);
  soil.wrapS = soil.wrapT = THREE.RepeatWrapping;
  soil.repeat.set(10, 10);
  soil.colorSpace = THREE.SRGBColorSpace;

  const soilBump = new THREE.CanvasTexture(soilBumpC);
  soilBump.wrapS = soilBump.wrapT = THREE.RepeatWrapping;
  soilBump.repeat.set(10, 10);

  // 2. Board-Formed Architectural Concrete + Bump
  const [concC, cCtx] = makeCanvas(512);
  const [concBumpC, cbCtx] = makeCanvas(512);
  cCtx.fillStyle = '#8e8b84';
  cCtx.fillRect(0, 0, 512, 512);
  cbCtx.fillStyle = '#808080';
  cbCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 64) {
    const shade = (y / 64) % 2 === 0 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.05)';
    cCtx.fillStyle = shade;
    cCtx.fillRect(0, y, 512, 62);
    cCtx.fillStyle = 'rgba(30,30,28,0.28)';
    cCtx.fillRect(0, y + 62, 512, 2);
    cbCtx.fillStyle = '#383838';
    cbCtx.fillRect(0, y + 62, 512, 2);
  }
  for (let i = 0; i < 6000; i++) {
    const x = (i * 97) % 512;
    const y = (i * 53) % 512;
    cCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(18,18,16,0.07)';
    cCtx.fillRect(x, y, 2, 2);
    cbCtx.fillStyle = i % 2 === 0 ? 'rgba(200,200,200,0.12)' : 'rgba(60,60,60,0.12)';
    cbCtx.fillRect(x, y, 2, 2);
  }
  // Formwork tie-rod holes
  [128, 384].forEach((tx) => {
    [96, 224, 352, 480].forEach((ty) => {
      cCtx.fillStyle = 'rgba(38,37,34,0.65)';
      cCtx.beginPath();
      cCtx.arc(tx, ty, 3.5, 0, Math.PI * 2);
      cCtx.fill();
      cbCtx.fillStyle = '#181818';
      cbCtx.beginPath();
      cbCtx.arc(tx, ty, 3.5, 0, Math.PI * 2);
      cbCtx.fill();
    });
  });

  const concrete = new THREE.CanvasTexture(concC);
  concrete.wrapS = concrete.wrapT = THREE.RepeatWrapping;
  concrete.repeat.set(3, 3);
  concrete.colorSpace = THREE.SRGBColorSpace;

  const concreteBump = new THREE.CanvasTexture(concBumpC);
  concreteBump.wrapS = concreteBump.wrapT = THREE.RepeatWrapping;
  concreteBump.repeat.set(3, 3);

  // 3. Honed Egyptian Travertine Cladding + Ashlar Joint Bump
  const [travC, tCtx] = makeCanvas(512);
  const [travBumpC, tbCtx] = makeCanvas(512);
  tCtx.fillStyle = '#eae2d3';
  tCtx.fillRect(0, 0, 512, 512);
  tbCtx.fillStyle = '#909090';
  tbCtx.fillRect(0, 0, 512, 512);

  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    const toneShift = (row % 3) * 0.03;
    tCtx.fillStyle = `rgba(218,205,184,${0.12 + toneShift})`;
    tCtx.fillRect(0, y, 512, 62);
    // Horizontal stone joint
    tCtx.fillStyle = 'rgba(110,104,94,0.34)';
    tCtx.fillRect(0, y + 62, 512, 2);
    tbCtx.fillStyle = '#2a2a2a';
    tbCtx.fillRect(0, y + 62, 512, 2);

    // Staggered vertical stone joints
    const offset = row % 2 === 0 ? 0 : 128;
    for (let x = offset; x < 512; x += 256) {
      tCtx.fillStyle = 'rgba(110,104,94,0.28)';
      tCtx.fillRect(x, y, 2, 64);
      tbCtx.fillStyle = '#333333';
      tbCtx.fillRect(x, y, 2, 64);
    }
  }
  // Natural travertine mineral veins
  for (let i = 0; i < 950; i++) {
    const x = (i * 89) % 512;
    const y = (i * 41) % 512;
    tCtx.fillStyle = i % 3 === 0 ? 'rgba(182,154,98,0.13)' : 'rgba(255,252,246,0.24)';
    tCtx.fillRect(x, y, 22 + (i % 34), 1.5);
  }

  const travertine = new THREE.CanvasTexture(travC);
  travertine.wrapS = travertine.wrapT = THREE.RepeatWrapping;
  travertine.repeat.set(2.5, 2.5);
  travertine.colorSpace = THREE.SRGBColorSpace;

  const travertineBump = new THREE.CanvasTexture(travBumpC);
  travertineBump.wrapS = travertineBump.wrapT = THREE.RepeatWrapping;
  travertineBump.repeat.set(2.5, 2.5);

  // 4. Architectural Walnut Timber Soffit
  const [walC, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#4e3523';
  wCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 16) {
    wCtx.fillStyle = 'rgba(24,15,9,0.55)';
    wCtx.fillRect(x, 0, 2, 256);
    wCtx.fillStyle = 'rgba(128,88,58,0.16)';
    wCtx.fillRect(x + 4, 0, 6, 256);
  }
  const walnut = new THREE.CanvasTexture(walC);
  walnut.wrapS = walnut.wrapT = THREE.RepeatWrapping;
  walnut.repeat.set(4, 4);
  walnut.colorSpace = THREE.SRGBColorSpace;

  // 5. Asphalt Roadway
  const [asphC, aCtx] = makeCanvas(256);
  aCtx.fillStyle = '#20201e';
  aCtx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    aCtx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.22)';
    aCtx.fillRect((i * 31) % 256, (i * 71) % 256, 2, 2);
  }
  const asphalt = new THREE.CanvasTexture(asphC);
  asphalt.wrapS = asphalt.wrapT = THREE.RepeatWrapping;
  asphalt.repeat.set(16, 2);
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
        Math.cos(u * 4 + v * 2) * 0.35 +
        Math.cos(u * 9 - v * 5) * 0.2 +
        Math.sin(u * 14 + v * 11) * 0.12;
      const dy =
        Math.sin(v * 5 + u * 3) * 0.35 +
        Math.cos(v * 8 + u * 6) * 0.2 +
        Math.sin(v * 13 - u * 9) * 0.12;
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
