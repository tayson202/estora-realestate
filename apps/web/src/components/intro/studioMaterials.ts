import * as THREE from 'three';

function hash2D(x: number, y: number): number {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123;
  return n - Math.floor(n);
}

function tileableNoise(u: number, v: number, freq: number): number {
  const x = u * freq;
  const y = v * freq;
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);

  const a = hash2D(ix % freq, iy % freq);
  const b = hash2D((ix + 1) % freq, iy % freq);
  const c = hash2D(ix % freq, (iy + 1) % freq);
  const d = hash2D((ix + 1) % freq, (iy + 1) % freq);

  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function fbmTileable(u: number, v: number, baseFreq = 8): number {
  return (
    tileableNoise(u, v, baseFreq) * 0.55 +
    tileableNoise(u, v, baseFreq * 2) * 0.3 +
    tileableNoise(u, v, baseFreq * 4) * 0.15
  );
}

function makeCanvas(size = 512): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  return [canvas, canvas.getContext('2d')!];
}

export interface StudioTextureSet {
  soil: THREE.CanvasTexture;
  grass: THREE.CanvasTexture;
  concrete: THREE.CanvasTexture;
  concreteBump: THREE.CanvasTexture;
  travertine: THREE.CanvasTexture;
  travertineBump: THREE.CanvasTexture;
  walnut: THREE.CanvasTexture;
  waterNormal: THREE.CanvasTexture;
  dispose: () => void;
}

export function createStudioTextures(): StudioTextureSet {
  const size = 256;

  // 1. Seamless Natural Earth & Soil (FBM noise, zero grid seams)
  const [soilC, sCtx] = makeCanvas(size);
  const sImg = sCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbmTileable(x / size, y / size, 6);
      const idx = (y * size + x) * 4;
      sImg.data[idx] = Math.floor(118 + n * 38);
      sImg.data[idx + 1] = Math.floor(104 + n * 32);
      sImg.data[idx + 2] = Math.floor(86 + n * 26);
      sImg.data[idx + 3] = 255;
    }
  }
  sCtx.putImageData(sImg, 0, 0);
  const soil = new THREE.CanvasTexture(soilC);
  soil.wrapS = soil.wrapT = THREE.RepeatWrapping;
  soil.repeat.set(6, 6);
  soil.colorSpace = THREE.SRGBColorSpace;

  // 2. Seamless Natural Grass Variation (deep olive/meadow greens, zero artificial neon)
  const [grassC, gCtx] = makeCanvas(size);
  const gImg = gCtx.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbmTileable(x / size, y / size, 8);
      const fine = hash2D(x * 0.7, y * 0.7);
      const idx = (y * size + x) * 4;
      gImg.data[idx] = Math.floor(78 + n * 28 + fine * 10);
      gImg.data[idx + 1] = Math.floor(96 + n * 30 + fine * 10);
      gImg.data[idx + 2] = Math.floor(66 + n * 18 + fine * 8);
      gImg.data[idx + 3] = 255;
    }
  }
  gCtx.putImageData(gImg, 0, 0);
  const grass = new THREE.CanvasTexture(grassC);
  grass.wrapS = grass.wrapT = THREE.RepeatWrapping;
  grass.repeat.set(16, 16);
  grass.colorSpace = THREE.SRGBColorSpace;

  // 3. Exposed Architectural Concrete (rich mid-grey with subtle pores & panel joints)
  const [concC, cCtx] = makeCanvas(512);
  const [concBumpC, cbCtx] = makeCanvas(512);
  const cImg = cCtx.createImageData(512, 512);
  const cbImg = cbCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      const n = fbmTileable(x / 512, y / 512, 10);
      const pore = hash2D(x, y) > 0.985 ? -18 : 0;
      const idx = (y * 512 + x) * 4;
      const base = Math.floor(124 + n * 24 + pore);
      cImg.data[idx] = base;
      cImg.data[idx + 1] = base - 3;
      cImg.data[idx + 2] = base - 8;
      cImg.data[idx + 3] = 255;

      const b = Math.floor(128 + (n - 0.5) * 40 + pore);
      cbImg.data[idx] = b;
      cbImg.data[idx + 1] = b;
      cbImg.data[idx + 2] = b;
      cbImg.data[idx + 3] = 255;
    }
  }
  cCtx.putImageData(cImg, 0, 0);
  cbCtx.putImageData(cbImg, 0, 0);
  // Subtle architectural formwork seams
  cCtx.fillStyle = 'rgba(72, 68, 62, 0.25)';
  cbCtx.fillStyle = '#555555';
  for (let p = 0; p < 512; p += 128) {
    cCtx.fillRect(0, p, 512, 1.5);
    cbCtx.fillRect(0, p, 512, 1.5);
  }
  const concrete = new THREE.CanvasTexture(concC);
  concrete.wrapS = concrete.wrapT = THREE.RepeatWrapping;
  concrete.repeat.set(2, 2);
  concrete.colorSpace = THREE.SRGBColorSpace;
  const concreteBump = new THREE.CanvasTexture(concBumpC);
  concreteBump.wrapS = concreteBump.wrapT = THREE.RepeatWrapping;
  concreteBump.repeat.set(2, 2);

  // 4. Honed Natural Limestone / Travertine Cladding
  const [travC, tCtx] = makeCanvas(512);
  const [travBumpC, tbCtx] = makeCanvas(512);
  const tImg = tCtx.createImageData(512, 512);
  const tbImg = tbCtx.createImageData(512, 512);
  for (let y = 0; y < 512; y++) {
    for (let x = 0; x < 512; x++) {
      // Sedimentary horizontal stone grain
      const vein = fbmTileable(x / 512, (y * 2.5) / 512, 6);
      const idx = (y * 512 + x) * 4;
      tImg.data[idx] = Math.floor(218 + vein * 24);
      tImg.data[idx + 1] = Math.floor(208 + vein * 22);
      tImg.data[idx + 2] = Math.floor(191 + vein * 20);
      tImg.data[idx + 3] = 255;

      const b = Math.floor(128 + (vein - 0.5) * 35);
      tbImg.data[idx] = b;
      tbImg.data[idx + 1] = b;
      tbImg.data[idx + 2] = b;
      tbImg.data[idx + 3] = 255;
    }
  }
  tCtx.putImageData(tImg, 0, 0);
  tbCtx.putImageData(tbImg, 0, 0);
  for (let row = 0; row < 8; row++) {
    const y = row * 64;
    tCtx.fillStyle = 'rgba(112,102,88,0.28)';
    tCtx.fillRect(0, y, 512, 1.5);
    tbCtx.fillStyle = '#484848';
    tbCtx.fillRect(0, y, 512, 1.5);
    const off = (row % 2) * 128;
    for (let x = off; x < 512; x += 256) {
      tCtx.fillRect(x, y, 1.5, 64);
      tbCtx.fillRect(x, y, 1.5, 64);
    }
  }
  const travertine = new THREE.CanvasTexture(travC);
  travertine.wrapS = travertine.wrapT = THREE.RepeatWrapping;
  travertine.repeat.set(2, 2);
  travertine.colorSpace = THREE.SRGBColorSpace;
  const travertineBump = new THREE.CanvasTexture(travBumpC);
  travertineBump.wrapS = travertineBump.wrapT = THREE.RepeatWrapping;
  travertineBump.repeat.set(2, 2);

  // 5. Walnut Architectural Timber
  const [walC, wCtx] = makeCanvas(256);
  wCtx.fillStyle = '#533927';
  wCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 12) {
    wCtx.fillStyle = 'rgba(26,16,10,0.45)';
    wCtx.fillRect(x, 0, 1.5, 256);
    wCtx.fillStyle = 'rgba(130,90,62,0.14)';
    wCtx.fillRect(x + 3, 0, 5, 256);
  }
  const walnut = new THREE.CanvasTexture(walC);
  walnut.wrapS = walnut.wrapT = THREE.RepeatWrapping;
  walnut.repeat.set(3, 3);
  walnut.colorSpace = THREE.SRGBColorSpace;

  // 6. Calm Isotropic Water Micro-Ripples Normal Map (zero diagonal striping)
  const [watC, wnCtx] = makeCanvas(256);
  const wImg = wnCtx.createImageData(256, 256);
  const eps = 1 / 256;
  for (let y = 0; y < 256; y++) {
    for (let x = 0; x < 256; x++) {
      const u = x / 256;
      const v = y / 256;
      const dx = fbmTileable(u + eps, v, 10) - fbmTileable(u - eps, v, 10);
      const dy = fbmTileable(u, v + eps, 10) - fbmTileable(u, v - eps, 10);
      const idx = (y * 256 + x) * 4;
      wImg.data[idx] = Math.max(0, Math.min(255, Math.floor((dx * 2.2 + 0.5) * 255)));
      wImg.data[idx + 1] = Math.max(0, Math.min(255, Math.floor((dy * 2.2 + 0.5) * 255)));
      wImg.data[idx + 2] = 248;
      wImg.data[idx + 3] = 255;
    }
  }
  wnCtx.putImageData(wImg, 0, 0);
  const waterNormal = new THREE.CanvasTexture(watC);
  waterNormal.wrapS = waterNormal.wrapT = THREE.RepeatWrapping;
  waterNormal.repeat.set(4, 3);

  return {
    soil,
    grass,
    concrete,
    concreteBump,
    travertine,
    travertineBump,
    walnut,
    waterNormal,
    dispose: () => {
      soil.dispose();
      grass.dispose();
      concrete.dispose();
      concreteBump.dispose();
      travertine.dispose();
      travertineBump.dispose();
      walnut.dispose();
      waterNormal.dispose();
    },
  };
}

export function buildStudioEnvironment(
  renderer: THREE.WebGLRenderer,
  topHex: string,
  horizonHex: string,
  bottomHex: string,
): THREE.WebGLRenderTarget | null {
  try {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envScene = new THREE.Scene();
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      uniforms: {
        uTop: { value: new THREE.Color(topHex) },
        uHorizon: { value: new THREE.Color(horizonHex) },
        uBottom: { value: new THREE.Color(bottomHex) },
      },
      vertexShader: `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uBottom;
        varying vec3 vDir;
        void main() {
          float y = vDir.y;
          vec3 col = y >= 0.0
            ? mix(uHorizon, uTop, pow(y, 0.55))
            : mix(uHorizon, uBottom, pow(-y, 0.55));
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    envScene.add(new THREE.Mesh(new THREE.SphereGeometry(40, 24, 16), mat));
    const rt = pmrem.fromScene(envScene, 0.04);
    mat.dispose();
    pmrem.dispose();
    return rt;
  } catch {
    return null;
  }
}
