'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { createArchitecturalTextures } from './proceduralTextures';

export interface SceneStageInfo {
  sceneIndex: number; // 0..5
  progress: number; // 0..1
}

function buildSkyEnvScene(zenithHex: string, horizonHex: string, groundHex: string): THREE.Scene {
  const envScene = new THREE.Scene();
  const skyGeo = new THREE.SphereGeometry(50, 24, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      uTop: { value: new THREE.Color(zenithHex) },
      uHorizon: { value: new THREE.Color(horizonHex) },
      uBottom: { value: new THREE.Color(groundHex) },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      uniform vec3 uBottom;
      varying vec3 vWorldPos;
      void main() {
        float h = normalize(vWorldPos).y;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uTop, pow(h, 0.55))
          : mix(uHorizon, uBottom, pow(-h, 0.5));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  envScene.add(new THREE.Mesh(skyGeo, skyMat));
  return envScene;
}

export function ArchitecturalSceneCanvas({
  onStageUpdate,
  onTimelineComplete,
  onWebGLUnavailable,
}: {
  onStageUpdate: (info: SceneStageInfo) => void;
  onTimelineComplete: () => void;
  onWebGLUnavailable: () => void;
}) {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      const testCanvas = document.createElement('canvas');
      const gl = testCanvas.getContext('webgl2') || testCanvas.getContext('webgl');
      if (!gl) {
        onWebGLUnavailable();
        return;
      }
      const isMobile = window.innerWidth < 768;
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
      renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.appendChild(renderer.domElement);
    } catch {
      onWebGLUnavailable();
      return;
    }

    const isMobile = window.innerWidth < 768;
    const textures = createArchitecturalTextures();

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#c6b8a3', 0.0045);

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(38, width / height, 0.25, 360);
    camera.position.set(42, 26, 44);
    const cameraTarget = new THREE.Vector3(0, 1.5, 0);

    // ─── SAFE CLAMPED ATMOSPHERIC SKY DOME + PMREM ENVIRONMENT ─────────────────
    const skyUniforms = {
      uZenith: { value: new THREE.Color('#6c86a3') },
      uHorizon: { value: new THREE.Color('#e2d2bc') },
      uSunGlow: { value: new THREE.Color('#ffcf87') },
      uSunDir: { value: new THREE.Vector3(0.6, 0.45, 0.5).normalize() },
      uDarkness: { value: 1.0 }, // 1=dark intro start -> 0=lit
    };
    const skyDome = new THREE.Mesh(
      new THREE.SphereGeometry(220, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: skyUniforms,
        vertexShader: `
          varying vec3 vDir;
          void main() {
            vDir = normalize(position);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform vec3 uZenith;
          uniform vec3 uHorizon;
          uniform vec3 uSunGlow;
          uniform vec3 uSunDir;
          uniform float uDarkness;
          varying vec3 vDir;
          void main() {
            float h = clamp(vDir.y, 0.0, 1.0);
            vec3 base = mix(uHorizon, uZenith, pow(h, 0.55));
            float sunAmt = max(dot(normalize(vDir), normalize(uSunDir)), 0.0);
            vec3 col = base + uSunGlow * (pow(sunAmt, 14.0) * 0.42 + pow(sunAmt, 90.0) * 0.65);
            col = mix(col, vec3(0.035, 0.035, 0.03), uDarkness);
            gl_FragColor = vec4(col, 1.0);
          }
        `,
      }),
    );
    scene.add(skyDome);

    // Proper Scene passed to PMREMGenerator for crisp metallic/glass reflections
    let pmremGenerator: THREE.PMREMGenerator | null = null;
    let dayEnvRT: THREE.WebGLRenderTarget | null = null;
    let duskEnvRT: THREE.WebGLRenderTarget | null = null;
    try {
      pmremGenerator = new THREE.PMREMGenerator(renderer);
      const dayEnvScene = buildSkyEnvScene('#7c96b2', '#eadcc7', '#4a4034');
      dayEnvRT = pmremGenerator.fromScene(dayEnvScene, 0.04);
      const duskEnvScene = buildSkyEnvScene('#1a2030', '#c77f46', '#211c17');
      duskEnvRT = pmremGenerator.fromScene(duskEnvScene, 0.04);
      scene.environment = dayEnvRT.texture;
    } catch {
      // Fallback safely if PMREM not supported on host GPU
    }

    // ─── LIGHTING ──────────────────────────────────────────────────────────────
    const hemiLight = new THREE.HemisphereLight('#f5ecde', '#4f4335', 0.65);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff0d4', 2.4);
    sunLight.position.set(34, 28, 26);
    sunLight.castShadow = true;
    const shadowSize = isMobile ? 1024 : 2048;
    sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.camera.left = -32;
    sunLight.shadow.camera.right = 32;
    sunLight.shadow.camera.top = 32;
    sunLight.shadow.camera.bottom = -32;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // Golden light sweep for Scene 01
    const sweepLight = new THREE.SpotLight('#e5be6d', 0, 120, Math.PI / 5, 0.7, 1.1);
    sweepLight.position.set(-34, 20, 18);
    sweepLight.target.position.set(0, 0, 0);
    scene.add(sweepLight, sweepLight.target);

    // Architectural interior, cantilever & pool lights
    const mainInteriorLight = new THREE.PointLight('#ffbf6b', 0, 26, 1.4);
    mainInteriorLight.position.set(-2.5, 2.6, 2.5);
    scene.add(mainInteriorLight);

    const upperInteriorLight = new THREE.PointLight('#ffca7a', 0, 22, 1.4);
    upperInteriorLight.position.set(4.5, 6.2, 4.0);
    scene.add(upperInteriorLight);

    const poolGlow = new THREE.PointLight('#4dd4d9', 0, 16, 1.6);
    poolGlow.position.set(-2.8, 0.9, 6.8);
    scene.add(poolGlow);

    // ─── STUDIO PBR MATERIALS ──────────────────────────────────────────────────
    const soilMat = new THREE.MeshStandardMaterial({
      map: textures.soil,
      bumpMap: textures.soilBump,
      bumpScale: 0.14,
      roughness: 0.94,
      metalness: 0.02,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      map: textures.concrete,
      bumpMap: textures.concreteBump,
      bumpScale: 0.06,
      roughness: 0.84,
      metalness: 0.05,
    });
    const rebarMat = new THREE.MeshStandardMaterial({
      color: '#5a3d2e',
      roughness: 0.42,
      metalness: 0.85,
    });
    const travertineMat = new THREE.MeshStandardMaterial({
      map: textures.travertine,
      bumpMap: textures.travertineBump,
      bumpScale: 0.045,
      roughness: 0.46,
      metalness: 0.03,
      envMapIntensity: 0.75,
      transparent: true,
      opacity: 0,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      map: textures.walnut,
      roughness: 0.56,
      metalness: 0.05,
      transparent: true,
      opacity: 0,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#2c251c',
      roughness: 0.25,
      metalness: 0.88,
      envMapIntensity: 1.3,
      transparent: true,
      opacity: 0,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#cde0e6',
      roughness: 0.05,
      metalness: 0.08,
      reflectivity: 0.95,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.6,
      transparent: true,
      opacity: 0,
    });
    const ledCoveMat = new THREE.MeshStandardMaterial({
      color: '#ffebbf',
      emissive: '#ffbe63',
      emissiveIntensity: 0,
      roughness: 0.2,
      transparent: true,
      opacity: 0,
    });
    const interiorRoomMat = new THREE.MeshStandardMaterial({
      color: '#ffe0ad',
      emissive: '#e0963f',
      emissiveIntensity: 0,
      roughness: 0.45,
      transparent: true,
      opacity: 0,
    });
    const steelMat = new THREE.MeshStandardMaterial({
      color: '#76726a',
      roughness: 0.38,
      metalness: 0.82,
      transparent: true,
      opacity: 0,
    });
    const craneGoldMat = new THREE.MeshStandardMaterial({
      color: '#b69a62',
      roughness: 0.36,
      metalness: 0.7,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      color: '#344f30',
      bumpMap: textures.soilBump,
      bumpScale: 0.05,
      roughness: 0.9,
      transparent: true,
      opacity: 0,
    });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: '#236e76',
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.05,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.8,
      transparent: true,
      opacity: 0,
    });

    // ─── SCENE 01: CONTOURED DESERT TERRAIN, BOULEVARDS & SKYLINE ──────────────
    const envGroup = new THREE.Group();
    scene.add(envGroup);

    const terrainGeo = new THREE.PlaneGeometry(280, 280, 56, 56);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const dist = Math.hypot(vx, vz);
      const fade = Math.min(1, Math.max(0, (dist - 30) / 35));
      const h =
        fade *
        (Math.sin(vx * 0.05) * Math.cos(vz * 0.04) * 2.8 +
          Math.sin(vx * 0.11 + vz * 0.08) * 1.1);
      posAttr.setY(i, h - 0.06);
    }
    terrainGeo.computeVertexNormals();
    const outerTerrain = new THREE.Mesh(terrainGeo, soilMat);
    outerTerrain.receiveShadow = true;
    envGroup.add(outerTerrain);

    const roadMat = new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.85 });
    const curbMat = new THREE.MeshStandardMaterial({ color: '#b4ac9e', roughness: 0.78 });

    const roadFront = new THREE.Mesh(new THREE.BoxGeometry(260, 0.14, 7.2), roadMat);
    roadFront.position.set(0, 0.01, 20.5);
    roadFront.receiveShadow = true;
    const curbFront = new THREE.Mesh(new THREE.BoxGeometry(260, 0.24, 0.35), curbMat);
    curbFront.position.set(0, 0.06, 16.8);
    envGroup.add(roadFront, curbFront);

    const roadSide = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.14, 260), roadMat);
    roadSide.position.set(-23.5, 0.01, 0);
    roadSide.receiveShadow = true;
    const curbSide = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.24, 260), curbMat);
    curbSide.position.set(-19.8, 0.06, 0);
    envGroup.add(roadSide, curbSide);

    const dashMat = new THREE.MeshStandardMaterial({ color: '#ded7c8', roughness: 0.7 });
    for (let x = -110; x <= 110; x += 5) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.14), dashMat);
      dash.position.set(x, 0.02, 20.5);
      envGroup.add(dash);
    }
    for (let z = -110; z <= 110; z += 5) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.16, 2.0), dashMat);
      dash.position.set(-23.5, 0.02, z);
      envGroup.add(dash);
    }

    const skylineMat = new THREE.MeshStandardMaterial({ color: '#585147', roughness: 0.86 });
    for (let i = 0; i < 30; i++) {
      const w = 3.5 + ((i * 7) % 6);
      const h = 7 + ((i * 13) % 22);
      const d = 3.5 + ((i * 5) % 5);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), skylineMat);
      const angle = (i / 30) * Math.PI * 1.45 - Math.PI * 0.95;
      const dist = 88 + (i % 5) * 9;
      tower.position.set(Math.cos(angle) * dist, h / 2 - 0.5, Math.sin(angle) * dist);
      envGroup.add(tower);
    }

    // Survey boundary beacons on empty plot
    const surveyGroup = new THREE.Group();
    const pegMat = new THREE.MeshStandardMaterial({
      color: '#b69a62',
      emissive: '#b69a62',
      emissiveIntensity: 0.85,
    });
    [
      [-12, 0.4, -10],
      [12, 0.4, -10],
      [-12, 0.4, 10],
      [12, 0.4, 10],
    ].forEach(([px, py, pz]) => {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8), pegMat);
      peg.position.set(px, py, pz);
      surveyGroup.add(peg);
    });
    scene.add(surveyGroup);

    const virginPlot = new THREE.Mesh(new THREE.BoxGeometry(26, 0.45, 22), soilMat);
    virginPlot.position.set(0, 0.12, 0);
    virginPlot.receiveShadow = true;
    virginPlot.castShadow = true;
    scene.add(virginPlot);

    // ─── SCENE 02: EXCAVATION PIT, SHORING PILES, REBAR & FOUNDATION ─────────
    const excavationGroup = new THREE.Group();
    scene.add(excavationGroup);

    const pitFloor = new THREE.Mesh(
      new THREE.BoxGeometry(23, 0.35, 18.5),
      new THREE.MeshStandardMaterial({ map: textures.soil, color: '#6b5a46', roughness: 0.95 }),
    );
    pitFloor.position.set(0, -1.9, 0);
    pitFloor.receiveShadow = true;
    excavationGroup.add(pitFloor);

    for (let x = -11.0; x <= 11.0; x += 1.05) {
      const pileF = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.2, 10), concreteMat);
      pileF.position.set(x, -0.85, 9.1);
      const pileB = pileF.clone();
      pileB.position.z = -9.1;
      excavationGroup.add(pileF, pileB);
    }
    for (let z = -8.4; z <= 8.4; z += 1.05) {
      const pileL = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.2, 10), concreteMat);
      pileL.position.set(-11.2, -0.85, z);
      const pileR = pileL.clone();
      pileR.position.x = 11.2;
      excavationGroup.add(pileL, pileR);
    }
    excavationGroup.position.y = -2.6;
    excavationGroup.visible = false;

    const soilMounds = new THREE.Group();
    [
      [-15.8, -0.1, -8.5, 3.4, 0.38],
      [-15.0, -0.1, 8.8, 2.8, 0.34],
    ].forEach(([x, y, z, r, sy]) => {
      const mound = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), soilMat);
      mound.scale.set(1.4, sy, 1.15);
      mound.position.set(x, y, z);
      mound.castShadow = true;
      soilMounds.add(mound);
    });
    soilMounds.scale.set(1, 0.01, 1);
    soilMounds.visible = false;
    scene.add(soilMounds);

    // Rebar Grid
    const rebarGroup = new THREE.Group();
    for (let x = -9.8; x <= 9.8; x += 1.0) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 16.0, 6), rebarMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(x, -1.5, 0);
      rebarGroup.add(bar);
    }
    for (let z = -7.6; z <= 7.6; z += 1.0) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 20.0, 6), rebarMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, -1.44, z);
      rebarGroup.add(bar);
    }
    [-8, -2, 4, 9].forEach((dx) => {
      [-6, 0, 5].forEach((dz) => {
        for (let k = 0; k < 4; k++) {
          const dowel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.8, 6), rebarMat);
          dowel.position.set(dx + (k % 2 === 0 ? -0.15 : 0.15), -0.65, dz + (k < 2 ? -0.15 : 0.15));
          rebarGroup.add(dowel);
        }
      });
    });
    rebarGroup.scale.set(0.01, 1, 0.01);
    rebarGroup.visible = false;
    scene.add(rebarGroup);

    // Foundation Plinth
    const foundationSlab = new THREE.Mesh(new THREE.BoxGeometry(21.4, 1.55, 17.0), concreteMat);
    foundationSlab.position.set(0, -0.82, 0);
    foundationSlab.castShadow = true;
    foundationSlab.receiveShadow = true;
    foundationSlab.scale.set(1, 0.01, 1);
    foundationSlab.visible = false;
    scene.add(foundationSlab);

    // ─── NEW ARCHITECTURAL STRUCTURE: ICONIC L-SHAPED CANTILEVERED PAVILION ───
    // Designed as a bold two-wing modern Egyptian estate rather than stacked boxes!
    const structureGroup = new THREE.Group();
    scene.add(structureGroup);

    // Helper to build a modular architectural wing (structural concrete + finished envelope)
    function createArchitecturalWing(cfg: {
      w: number;
      d: number;
      h: number;
      x: number;
      y: number;
      z: number;
      overhangZ?: number;
      overhangX?: number;
      hasUpperDeck?: boolean;
    }) {
      const overhangZ = cfg.overhangZ ?? 1.6;
      const overhangX = cfg.overhangX ?? 1.2;

      const columns = new THREE.Group();
      const xs = [-cfg.w / 2 + 0.45, 0, cfg.w / 2 - 0.45];
      const zs = [-cfg.d / 2 + 0.45, cfg.d / 2 - 0.45];
      xs.forEach((cx) => {
        zs.forEach((cz) => {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, cfg.h, 0.42), concreteMat);
          col.position.set(cfg.x + cx, cfg.y + cfg.h / 2, cfg.z + cz);
          col.castShadow = true;
          col.receiveShadow = true;
          columns.add(col);
        });
      });
      columns.scale.set(1, 0.001, 1);
      columns.visible = false;
      structureGroup.add(columns);

      const beams = new THREE.Group();
      const bF = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 0.34, 0.36), concreteMat);
      bF.position.set(cfg.x, cfg.y + cfg.h - 0.17, cfg.z + cfg.d / 2 - 0.45);
      const bB = bF.clone();
      bB.position.z = cfg.z - cfg.d / 2 + 0.45;
      beams.add(bF, bB);
      beams.scale.set(0.001, 1, 1);
      beams.visible = false;
      structureGroup.add(beams);

      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + overhangX, 0.38, cfg.d + overhangZ),
        concreteMat,
      );
      slab.position.set(cfg.x, cfg.y + cfg.h, cfg.z + overhangZ * 0.25);
      slab.castShadow = true;
      slab.receiveShadow = true;
      slab.scale.set(0.001, 1, 0.001);
      slab.visible = false;
      structureGroup.add(slab);

      // Finished Travertine + Walnut Soffit + Glass Curtain Wall + Bronze Mullions + LED Coves
      const facade = new THREE.Group();
      const wallBack = new THREE.Mesh(new THREE.BoxGeometry(cfg.w * 0.65, cfg.h, 0.45), travertineMat);
      wallBack.position.set(cfg.x - cfg.w * 0.12, cfg.y + cfg.h / 2, cfg.z - cfg.d / 2 + 0.25);
      wallBack.castShadow = true;

      const wingSide = new THREE.Mesh(new THREE.BoxGeometry(0.55, cfg.h, cfg.d * 0.85), travertineMat);
      wingSide.position.set(cfg.x - cfg.w / 2 + 0.2, cfg.y + cfg.h / 2, cfg.z);
      wingSide.castShadow = true;

      const roofFascia = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + overhangX + 0.2, 0.44, cfg.d + overhangZ + 0.2),
        travertineMat,
      );
      roofFascia.position.set(cfg.x, cfg.y + cfg.h, cfg.z + overhangZ * 0.25);
      roofFascia.castShadow = true;

      const soffit = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + overhangX - 0.1, 0.08, cfg.d + overhangZ - 0.1),
        walnutMat,
      );
      soffit.position.set(cfg.x, cfg.y + cfg.h - 0.22, cfg.z + overhangZ * 0.25);

      const coveLed = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + overhangX - 0.5, 0.06, 0.1),
        ledCoveMat,
      );
      coveLed.position.set(
        cfg.x,
        cfg.y + cfg.h - 0.22,
        cfg.z + overhangZ * 0.25 + (cfg.d + overhangZ) / 2 - 0.2,
      );

      facade.add(wallBack, wingSide, roofFascia, soffit, coveLed);

      if (cfg.hasUpperDeck) {
        const railG = new THREE.Mesh(
          new THREE.BoxGeometry(cfg.w + overhangX, 0.95, 0.06),
          glassMat,
        );
        railG.position.set(
          cfg.x,
          cfg.y + cfg.h + 0.65,
          cfg.z + overhangZ * 0.25 + (cfg.d + overhangZ) / 2 - 0.1,
        );
        const railCap = new THREE.Mesh(
          new THREE.BoxGeometry(cfg.w + overhangX + 0.06, 0.06, 0.1),
          bronzeMat,
        );
        railCap.position.set(
          cfg.x,
          cfg.y + cfg.h + 1.14,
          cfg.z + overhangZ * 0.25 + (cfg.d + overhangZ) / 2 - 0.1,
        );
        facade.add(railG, railCap);
      }

      facade.visible = false;
      structureGroup.add(facade);

      // Curtain Wall Glazing + Slim Bronze Mullions
      const glass = new THREE.Group();
      const paneF = new THREE.Mesh(new THREE.BoxGeometry(cfg.w - 0.8, cfg.h - 0.35, 0.08), glassMat);
      paneF.position.set(cfg.x, cfg.y + cfg.h / 2, cfg.z + cfg.d / 2 - 0.28);
      const paneR = new THREE.Mesh(new THREE.BoxGeometry(0.08, cfg.h - 0.35, cfg.d - 0.8), glassMat);
      paneR.position.set(cfg.x + cfg.w / 2 - 0.28, cfg.y + cfg.h / 2, cfg.z);
      glass.add(paneF, paneR);

      for (let mx = -cfg.w / 2 + 1.2; mx <= cfg.w / 2 - 1.2; mx += 2.2) {
        const mul = new THREE.Mesh(new THREE.BoxGeometry(0.08, cfg.h - 0.2, 0.16), bronzeMat);
        mul.position.set(cfg.x + mx, cfg.y + cfg.h / 2, cfg.z + cfg.d / 2 - 0.27);
        glass.add(mul);
      }
      glass.visible = false;
      structureGroup.add(glass);

      // Warm Interior Architecture (Hearth Feature Wall + Ambient Core)
      const interior = new THREE.Group();
      const hearth = new THREE.Mesh(new THREE.BoxGeometry(3.2, cfg.h - 0.4, 0.55), travertineMat);
      hearth.position.set(cfg.x + cfg.w * 0.15, cfg.y + cfg.h / 2, cfg.z - cfg.d * 0.1);
      const coreGlowMesh = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w - 2.4, cfg.h - 0.7, cfg.d - 2.4),
        interiorRoomMat,
      );
      coreGlowMesh.position.set(cfg.x, cfg.y + cfg.h / 2, cfg.z);
      interior.add(hearth, coreGlowMesh);
      interior.visible = false;
      structureGroup.add(interior);

      return { columns, beams, slab, facade, glass, interior };
    }

    // 1. Grand Ground Living Wing (East-West horizontal sweep, double-height presence)
    const wingGroundMain = createArchitecturalWing({
      w: 17.5,
      d: 8.2,
      h: 3.9,
      x: -1.5,
      y: 0,
      z: -3.2,
      overhangZ: 2.2,
      overhangX: 1.8,
      hasUpperDeck: true,
    });

    // 2. Ground North-South Gallery Pavilion (forms L-shape enclosing the courtyard pool)
    const wingGroundGallery = createArchitecturalWing({
      w: 7.4,
      d: 10.6,
      h: 3.9,
      x: 5.6,
      y: 0,
      z: 2.2,
      overhangZ: 1.4,
      overhangX: 1.4,
      hasUpperDeck: false,
    });

    // 3. Dramatic Cantilevered Upper Master Suite (projects 4.8m forward over the courtyard!)
    const wingUpperCantilever = createArchitecturalWing({
      w: 10.2,
      d: 13.4,
      h: 3.5,
      x: 3.6,
      y: 3.9,
      z: 1.6,
      overhangZ: 2.6,
      overhangX: 1.8,
      hasUpperDeck: true,
    });

    // 4. Elevated Penthouse Sky Lounge Crown
    const wingSkyCrown = createArchitecturalWing({
      w: 9.8,
      d: 6.2,
      h: 3.1,
      x: -2.4,
      y: 7.4,
      z: -3.4,
      overhangZ: 2.0,
      overhangX: 1.6,
      hasUpperDeck: false,
    });

    const wings = [wingGroundMain, wingGroundGallery, wingUpperCantilever, wingSkyCrown];

    // Exterior Floating Architectural Staircase connecting Courtyard to Upper Terrace
    const exteriorStairs = new THREE.Group();
    for (let s = 0; s < 10; s++) {
      const tread = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.16, 0.48), concreteMat);
      tread.position.set(-7.8, 0.25 + s * 0.38, 2.8 - s * 0.42);
      tread.castShadow = true;
      exteriorStairs.add(tread);
    }
    exteriorStairs.visible = false;
    structureGroup.add(exteriorStairs);

    // Rooftop Brise-Soleil Pergola Louvers + Sculptural Entrance Colonnade
    const roofCrown = new THREE.Group();
    for (let px = -7.2; px <= 2.4; px += 0.72) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 7.6), bronzeMat);
      louver.position.set(px, 10.72, -3.1);
      louver.castShadow = true;
      roofCrown.add(louver);
    }
    // Cantilevered Brise-Soleil Pergola over Upper Master Terrace
    for (let pz = 3.8; pz <= 8.8; pz += 0.7) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.16, 0.12), bronzeMat);
      slat.position.set(3.6, 7.65, pz);
      roofCrown.add(slat);
    }
    roofCrown.visible = false;
    structureGroup.add(roofCrown);

    // ─── LATTICE TOWER CRANE & SCAFFOLDING ────────────────────────────────────
    const scaffoldingGroup = new THREE.Group();
    for (let sx = -1.2; sx <= 8.6; sx += 2.4) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 8.2, 6), steelMat);
      pole.position.set(sx, 4.1, 8.8);
      scaffoldingGroup.add(pole);
    }
    for (let sy = 2.6; sy <= 7.2; sy += 2.4) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.07, 0.65), steelMat);
      deck.position.set(3.7, sy, 8.8);
      scaffoldingGroup.add(deck);
    }
    scaffoldingGroup.visible = false;
    scene.add(scaffoldingGroup);

    const craneGroup = new THREE.Group();
    craneGroup.position.set(-12.5, 0, -7.2);
    [
      [-0.4, -0.4],
      [0.4, -0.4],
      [-0.4, 0.4],
      [0.4, 0.4],
    ].forEach(([ox, oz]) => {
      const chord = new THREE.Mesh(new THREE.BoxGeometry(0.11, 15.5, 0.11), craneGoldMat);
      chord.position.set(ox, 7.75, oz);
      chord.castShadow = true;
      craneGroup.add(chord);
    });
    for (let my = 1.5; my < 15.2; my += 1.8) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.08, 0.92), craneGoldMat);
      collar.position.y = my;
      craneGroup.add(collar);
    }

    const craneJibPivot = new THREE.Group();
    craneJibPivot.position.y = 15.6;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.2, 1.0), craneGoldMat);
    cab.position.set(0.7, 0.35, 0.7);
    const peak = new THREE.Mesh(new THREE.ConeGeometry(0.5, 2.4, 4), craneGoldMat);
    peak.position.y = 1.45;
    const jibBoom = new THREE.Mesh(new THREE.BoxGeometry(20.0, 0.5, 0.6), craneGoldMat);
    jibBoom.position.x = 6.8;
    jibBoom.castShadow = true;
    const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 1.4), concreteMat);
    counterWeight.position.x = -3.6;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 5.2, 6), steelMat);
    cable.position.set(12.2, -2.7, 0);
    const hookLoad = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.28, 0.42), rebarMat);
    hookLoad.position.set(12.2, -5.3, 0);
    craneJibPivot.add(cab, peak, jibBoom, counterWeight, cable, hookLoad);
    craneGroup.add(craneJibPivot);
    craneGroup.scale.set(1, 0.001, 1);
    craneGroup.visible = false;
    scene.add(craneGroup);

    // ─── SCENE 05: COURTYARD INFINITY POOL, STEPPING PADS, PALMS & BOLLARDS ───
    const landscapeGroup = new THREE.Group();
    scene.add(landscapeGroup);

    const lawn = new THREE.Mesh(new THREE.BoxGeometry(34, 0.14, 26), grassMat);
    lawn.position.set(0, 0.04, 1.5);
    lawn.receiveShadow = true;
    landscapeGroup.add(lawn);

    const stoneDeck = new THREE.Mesh(new THREE.BoxGeometry(23.5, 0.22, 19.5), travertineMat);
    stoneDeck.position.set(-0.2, 0.12, 1.8);
    stoneDeck.receiveShadow = true;
    landscapeGroup.add(stoneDeck);

    // Courtyard Infinity Pool nestled in the L-wing junction!
    const poolBasin = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.3, 6.4), travertineMat);
    poolBasin.position.set(-3.0, 0.15, 6.0);
    const poolWater = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.33, 5.7), waterMat);
    poolWater.position.set(-3.0, 0.2, 6.0);
    const poolCove = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.06, 0.08), ledCoveMat);
    poolCove.position.set(-3.0, 0.23, 3.25);
    landscapeGroup.add(poolBasin, poolWater, poolCove);

    // Floating Travertine Stepping Pads & Poolside Teak Loungers
    [-6.2, -4.4, -2.6].forEach((sx) => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.37, 1.35), travertineMat);
      pad.position.set(sx, 0.2, 9.8);
      pad.castShadow = true;
      landscapeGroup.add(pad);
    });
    [-0.2, 1.2].forEach((lx) => {
      const lounger = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.28, 2.0), walnutMat);
      lounger.position.set(lx, 0.34, 10.6);
      lounger.castShadow = true;
      landscapeGroup.add(lounger);
    });

    // Sculpted Date Palms & Hedges
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3b2b', roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#3f5a38',
      roughness: 0.78,
      transparent: true,
      opacity: 0,
    });
    const treesGroup = new THREE.Group();
    const palmSpots: [number, number, number][] = [
      [-12.8, 0, 9.6],
      [-13.4, 0, 1.2],
      [11.8, 0, 8.8],
      [12.2, 0, -4.5],
    ];
    palmSpots.forEach(([px, py, pz], pIdx) => {
      const palm = new THREE.Group();
      const trunkH = 5.6 + (pIdx % 2) * 1.1;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, trunkH, 8), trunkMat);
      trunk.position.y = trunkH / 2;
      trunk.rotation.z = pIdx % 2 === 0 ? 0.06 : -0.05;
      trunk.castShadow = true;
      palm.add(trunk);

      for (let f = 0; f < 9; f++) {
        const frondGroup = new THREE.Group();
        frondGroup.position.set(pIdx % 2 === 0 ? -0.15 : 0.15, trunkH, 0);
        frondGroup.rotation.y = (f / 9) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.06, 0.52), leafMat);
        frond.position.set(1.1, 0.15, 0);
        frond.rotation.z = -0.28;
        frond.castShadow = true;
        frondGroup.add(frond);
        palm.add(frondGroup);
      }
      palm.position.set(px, py, pz);
      treesGroup.add(palm);
    });
    treesGroup.scale.set(1, 0.01, 1);
    landscapeGroup.add(treesGroup);

    // Pathway Bollard Lights
    const bollardBodyMat = new THREE.MeshStandardMaterial({ color: '#2b2824', roughness: 0.4 });
    [-7.8, -5.0, -2.2, 0.6].forEach((bx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.14), bollardBodyMat);
      post.position.set(bx, 0.35, 13.6);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), ledCoveMat);
      lens.position.set(bx, 0.58, 13.6);
      landscapeGroup.add(post, lens);
    });
    landscapeGroup.visible = false;

    // ─── GSAP MASTER CINEMATIC TIMELINE (~20.5s) ──────────────────────────────
    const camState = {
      angle: 0.72,
      radius: 52,
      height: 27,
      targetY: 0.6,
      skyDarkness: 1.0,
      sunsetMix: 0.0,
    };

    const dayZenith = new THREE.Color('#6c86a3');
    const duskZenith = new THREE.Color('#181f2c');
    const dayHorizon = new THREE.Color('#e2d2bc');
    const duskHorizon = new THREE.Color('#c97d42');
    const dayFog = new THREE.Color('#c6b8a3');
    const duskFog = new THREE.Color('#2a2018');

    const tl = gsap.timeline({
      onUpdate: () => {
        const p = tl.progress();
        let sceneIdx = 0;
        if (p < 0.16) sceneIdx = 0;
        else if (p < 0.33) sceneIdx = 1;
        else if (p < 0.56) sceneIdx = 2;
        else if (p < 0.74) sceneIdx = 3;
        else if (p < 0.90) sceneIdx = 4;
        else sceneIdx = 5;
        onStageUpdate({ sceneIndex: sceneIdx, progress: p });
      },
      onComplete: () => {
        onTimelineComplete();
      },
    });

    // SCENE 01: Dark Open -> Aerial Plot + Golden Sun Sweep (0 -> 3.3s)
    tl.to(camState, { skyDarkness: 0, duration: 1.4, ease: 'power2.out' }, 0)
      .to(sweepLight, { intensity: 140, duration: 1.3, ease: 'power2.inOut' }, 0.3)
      .to(sweepLight.position, { x: 32, z: -14, duration: 2.8, ease: 'sine.inOut' }, 0.3)
      .to(sweepLight, { intensity: 0, duration: 0.7 }, 2.5)
      .to(camState, { angle: 0.96, radius: 37, height: 17, duration: 3.3, ease: 'power1.inOut' }, 0);

    // SCENE 02: Excavation, Shoring Piles, Rebar & Concrete Pour (3.3 -> 6.6s)
    tl.call(() => {
      surveyGroup.visible = false;
      excavationGroup.visible = true;
      soilMounds.visible = true;
      rebarGroup.visible = true;
      foundationSlab.visible = true;
    }, undefined, 3.3)
      .to(virginPlot.position, { y: -2.8, duration: 1.2, ease: 'power2.inOut' }, 3.3)
      .to(virginPlot.scale, { x: 0.82, z: 0.78, duration: 1.1 }, 3.3)
      .to(excavationGroup.position, { y: 0, duration: 1.1, ease: 'power2.out' }, 3.35)
      .to(soilMounds.scale, { y: 1, duration: 1.1, ease: 'power2.out' }, 3.55)
      .to(rebarGroup.scale, { x: 1, z: 1, duration: 1.1, ease: 'power3.out' }, 4.35)
      .to(foundationSlab.scale, { y: 1, duration: 1.3, ease: 'power2.out' }, 5.15)
      .to(camState, { angle: 1.44, radius: 29, height: 11, targetY: 1.2, duration: 3.3, ease: 'sine.inOut' }, 3.3);

    // SCENE 03: L-Shaped Structural Frame + Lattice Crane + Scaffolding (6.6 -> 11.2s)
    tl.call(() => {
      craneGroup.visible = true;
      scaffoldingGroup.visible = true;
      exteriorStairs.visible = true;
    }, undefined, 6.6)
      .to(craneGroup.scale, { y: 1, duration: 0.9, ease: 'power3.out' }, 6.6)
      .to(steelMat, { opacity: 0.9, duration: 0.7 }, 6.8)
      .to(craneJibPivot.rotation, { y: Math.PI * 1.15, duration: 4.6, ease: 'sine.inOut' }, 6.9)
      .to(camState, { angle: 2.25, radius: 40, height: 18.5, targetY: 5.5, duration: 4.6, ease: 'sine.inOut' }, 6.6);

    wings.forEach((wing, idx) => {
      const startAt = 6.8 + idx * 0.95;
      tl.call(() => {
        wing.columns.visible = true;
        wing.beams.visible = true;
        wing.slab.visible = true;
      }, undefined, startAt)
        .to(wing.columns.scale, { y: 1, duration: 0.45, ease: 'power2.out' }, startAt)
        .to(wing.beams.scale, { x: 1, duration: 0.38, ease: 'power2.out' }, startAt + 0.18)
        .to(wing.slab.scale, { x: 1, z: 1, duration: 0.48, ease: 'power2.out' }, startAt + 0.30);
    });

    // SCENE 04: Architectural Transformation (Travertine, Walnut Soffits, Glass & Cove LEDs) (11.2 -> 14.8s)
    tl.to(steelMat, { opacity: 0, duration: 0.9 }, 11.2)
      .to(craneGroup.position, { y: -25, duration: 1.4, ease: 'power2.in' }, 11.3)
      .call(() => {
        scaffoldingGroup.visible = false;
        craneGroup.visible = false;
        roofCrown.visible = true;
        wings.forEach((wing) => {
          wing.facade.visible = true;
          wing.glass.visible = true;
          wing.interior.visible = true;
        });
      }, undefined, 11.35)
      .to(travertineMat, { opacity: 1, duration: 1.5, ease: 'power2.out' }, 11.4)
      .to(walnutMat, { opacity: 1, duration: 1.4, ease: 'power2.out' }, 11.5)
      .to(bronzeMat, { opacity: 1, duration: 1.3, ease: 'power2.out' }, 11.6)
      .to(glassMat, { opacity: 0.72, duration: 1.5, ease: 'power2.out' }, 11.8)
      .to(interiorRoomMat, { opacity: 0.42, emissiveIntensity: 1.1, duration: 1.5 }, 12.4)
      .to(ledCoveMat, { opacity: 1, emissiveIntensity: 1.9, duration: 1.4 }, 12.5)
      .to(mainInteriorLight, { intensity: 36, duration: 1.5 }, 12.4)
      .to(upperInteriorLight, { intensity: 30, duration: 1.5 }, 12.5)
      .to(camState, { angle: 3.75, radius: 31, height: 11.5, targetY: 4.5, duration: 3.6, ease: 'sine.inOut' }, 11.2);

    // SCENE 05: Landscape, Courtyard Pool, Palms & Golden-Hour Dusk Transition (14.8 -> 18.2s)
    tl.call(() => {
      landscapeGroup.visible = true;
    }, undefined, 14.8)
      .to(soilMounds.scale, { y: 0.001, duration: 0.7 }, 14.8)
      .to(grassMat, { opacity: 1, duration: 1.1 }, 14.9)
      .to(waterMat, { opacity: 0.9, duration: 1.1 }, 15.0)
      .to(leafMat, { opacity: 1, duration: 1.0 }, 15.0)
      .to(treesGroup.scale, { y: 1, duration: 1.3, ease: 'back.out(1.2)' }, 15.0)
      .to(poolGlow, { intensity: 24, duration: 1.4 }, 15.4)
      .to(camState, {
        sunsetMix: 1.0,
        duration: 3.2,
        ease: 'power1.inOut',
        onComplete: () => {
          if (duskEnvRT) scene.environment = duskEnvRT.texture;
        },
      }, 14.9)
      .to(camState, { angle: 5.65, radius: 31, height: 9.0, targetY: 4.2, duration: 3.4, ease: 'sine.inOut' }, 14.8);

    // SCENE 06: Heroic Low-Angle Push-In Across Courtyard Pool (18.2 -> 20.8s)
    tl.to(camState, {
      angle: 6.14,
      radius: 25.0,
      height: 5.4,
      targetY: 4.6,
      duration: 2.6,
      ease: 'power2.out',
    }, 18.2);

    // ─── RENDER LOOP ───────────────────────────────────────────────────────────
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      textures.waterNormal.offset.x = elapsed * 0.024;
      textures.waterNormal.offset.y = Math.sin(elapsed * 0.45) * 0.018;

      skyUniforms.uDarkness.value = camState.skyDarkness;
      skyUniforms.uZenith.value.copy(dayZenith).lerp(duskZenith, camState.sunsetMix);
      skyUniforms.uHorizon.value.copy(dayHorizon).lerp(duskHorizon, camState.sunsetMix);
      (scene.fog as THREE.FogExp2).color.copy(dayFog).lerp(duskFog, camState.sunsetMix);

      sunLight.intensity = (1 - camState.skyDarkness) * (2.4 - camState.sunsetMix * 0.75);
      sunLight.color.set('#fff0d4').lerp(new THREE.Color('#e69c4f'), camState.sunsetMix);
      sunLight.position.set(34 - camState.sunsetMix * 16, 28 - camState.sunsetMix * 20, 26 - camState.sunsetMix * 8);
      hemiLight.intensity = (1 - camState.skyDarkness) * (0.65 - camState.sunsetMix * 0.25);

      const subtleBreath = Math.sin(elapsed * 0.42) * 0.15;
      camera.position.set(
        Math.sin(camState.angle) * camState.radius,
        camState.height + subtleBreath,
        Math.cos(camState.angle) * camState.radius,
      );
      cameraTarget.set(0, camState.targetY, 0);
      camera.lookAt(cameraTarget);

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(rafId);
      tl.kill();
      dayEnvRT?.dispose();
      duskEnvRT?.dispose();
      pmremGenerator?.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
      textures.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [onStageUpdate, onTimelineComplete, onWebGLUnavailable]);

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" />;
}
