'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import gsap from 'gsap';
import { createArchitecturalTextures } from './proceduralTextures';

export interface SceneStageInfo {
  sceneIndex: number; // 0..5
  progress: number; // 0..1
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
      renderer.setSize(container.clientWidth, container.clientHeight);
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.92;
      container.appendChild(renderer.domElement);
    } catch {
      onWebGLUnavailable();
      return;
    }

    const isMobile = window.innerWidth < 768;
    const textures = createArchitecturalTextures();

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#1c1915', 0.0052);

    const camera = new THREE.PerspectiveCamera(
      38,
      container.clientWidth / container.clientHeight,
      0.25,
      360,
    );
    camera.position.set(42, 28, 46);
    const cameraTarget = new THREE.Vector3(0, 1.5, 0);

    // ─── PHYSICALLY-BASED ATMOSPHERIC SKY + IBL REFLECTIONS ───────────────────
    const sky = new Sky();
    sky.scale.setScalar(400);
    scene.add(sky);

    const skyUniforms = sky.material.uniforms;
    skyUniforms['turbidity'].value = 6.5;
    skyUniforms['rayleigh'].value = 1.65;
    skyUniforms['mieCoefficient'].value = 0.0045;
    skyUniforms['mieDirectionalG'].value = 0.84;

    const sunVec = new THREE.Vector3();
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    pmremGenerator.compileEquirectangularShader();
    let envRT: THREE.WebGLRenderTarget | null = null;

    const updateSkyAndEnv = (elevationDeg: number, azimuthDeg: number, rebuildEnv: boolean) => {
      const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
      const theta = THREE.MathUtils.degToRad(azimuthDeg);
      sunVec.setFromSphericalCoords(1, phi, theta);
      skyUniforms['sunPosition'].value.copy(sunVec);
      if (rebuildEnv) {
        envRT?.dispose();
        envRT = pmremGenerator.fromScene(sky as unknown as THREE.Scene, 0.04);
        scene.environment = envRT.texture;
      }
    };
    updateSkyAndEnv(28, 138, true);

    // ─── POST-PROCESSING PIPELINE (STUDIO BLOOM + ACES OUTPUT) ────────────────
    const composer = new EffectComposer(renderer);
    const renderPass = new RenderPass(scene, camera);
    composer.addPass(renderPass);

    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(container.clientWidth, container.clientHeight),
      isMobile ? 0.22 : 0.34,
      0.55,
      0.86,
    );
    composer.addPass(bloomPass);
    composer.addPass(new OutputPass());

    // ─── LIGHTING ──────────────────────────────────────────────────────────────
    const hemiLight = new THREE.HemisphereLight('#f6efe3', '#453b30', 0.45);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff0d4', 2.6);
    sunLight.position.copy(sunVec).multiplyScalar(60);
    sunLight.castShadow = true;
    const shadowSize = isMobile ? 1024 : 2048;
    sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    sunLight.shadow.camera.near = 4;
    sunLight.shadow.camera.far = 140;
    sunLight.shadow.camera.left = -32;
    sunLight.shadow.camera.right = 32;
    sunLight.shadow.camera.top = 32;
    sunLight.shadow.camera.bottom = -32;
    sunLight.shadow.bias = -0.0004;
    scene.add(sunLight);

    // Scene 01 Golden Sweep
    const sweepLight = new THREE.SpotLight('#e5be6d', 0, 110, Math.PI / 6, 0.75, 1.1);
    sweepLight.position.set(-36, 20, 20);
    sweepLight.target.position.set(0, 0, 0);
    scene.add(sweepLight, sweepLight.target);

    // Warm Architectural Interior & Landscape Point Lights
    const interiorGlow = new THREE.PointLight('#ffbf6b', 0, 26, 1.4);
    interiorGlow.position.set(0, 6.0, 0.5);
    scene.add(interiorGlow);

    const lobbyGlow = new THREE.PointLight('#ffd08a', 0, 18, 1.5);
    lobbyGlow.position.set(0, 2.2, 6.2);
    scene.add(lobbyGlow);

    const poolGlow = new THREE.PointLight('#4dd4d9', 0, 16, 1.7);
    poolGlow.position.set(4.5, 0.9, 9.6);
    scene.add(poolGlow);

    // ─── STUDIO PBR MATERIALS ──────────────────────────────────────────────────
    const soilMat = new THREE.MeshStandardMaterial({
      map: textures.soil,
      bumpMap: textures.soilBump,
      bumpScale: 0.14,
      roughness: 0.95,
      metalness: 0.02,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      map: textures.concrete,
      bumpMap: textures.concreteBump,
      bumpScale: 0.06,
      roughness: 0.82,
      metalness: 0.05,
    });
    const rebarMat = new THREE.MeshStandardMaterial({
      color: '#4e3528',
      roughness: 0.42,
      metalness: 0.85,
    });
    const travertineMat = new THREE.MeshStandardMaterial({
      map: textures.travertine,
      bumpMap: textures.travertineBump,
      bumpScale: 0.04,
      roughness: 0.46,
      metalness: 0.03,
      envMapIntensity: 0.75,
      transparent: true,
      opacity: 0,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      map: textures.walnut,
      roughness: 0.55,
      metalness: 0.05,
      transparent: true,
      opacity: 0,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#2e271e',
      roughness: 0.26,
      metalness: 0.88,
      envMapIntensity: 1.35,
      transparent: true,
      opacity: 0,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#d8e7ec',
      roughness: 0.05,
      metalness: 0.08,
      reflectivity: 0.96,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.8,
      transparent: true,
      opacity: 0,
    });
    const ledCoveMat = new THREE.MeshStandardMaterial({
      color: '#ffe8b8',
      emissive: '#ffbe63',
      emissiveIntensity: 0,
      roughness: 0.2,
      transparent: true,
      opacity: 0,
    });
    const interiorRoomMat = new THREE.MeshStandardMaterial({
      color: '#ffdfaa',
      emissive: '#e69d45',
      emissiveIntensity: 0,
      roughness: 0.5,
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
      color: '#a88c55',
      roughness: 0.36,
      metalness: 0.72,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      color: '#344d31',
      bumpMap: textures.soilBump,
      bumpScale: 0.05,
      roughness: 0.9,
      transparent: true,
      opacity: 0,
    });
    const waterMat = new THREE.MeshPhysicalMaterial({
      color: '#226d75',
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughness: 0.04,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 2.0,
      transparent: true,
      opacity: 0,
    });

    // ─── SCENE 01: CONTOURED DESERT TERRAIN, BOULEVARDS & CAIRO SKYLINE ───────
    const envGroup = new THREE.Group();
    scene.add(envGroup);

    const terrainGeo = new THREE.PlaneGeometry(280, 280, 56, 56);
    terrainGeo.rotateX(-Math.PI / 2);
    const posAttr = terrainGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vz = posAttr.getZ(i);
      const dist = Math.hypot(vx, vz);
      // Keep central building & boulevard zone flat, gently undulate outer desert dunes
      const fade = Math.min(1, Math.max(0, (dist - 28) / 35));
      const height =
        fade *
        (Math.sin(vx * 0.05) * Math.cos(vz * 0.04) * 2.8 +
          Math.sin(vx * 0.11 + vz * 0.08) * 1.1);
      posAttr.setY(i, height - 0.06);
    }
    terrainGeo.computeVertexNormals();
    const outerTerrain = new THREE.Mesh(terrainGeo, soilMat);
    outerTerrain.receiveShadow = true;
    envGroup.add(outerTerrain);

    // Asphalt Boulevards & Granite Curbstones
    const roadMat = new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.85 });
    const curbMat = new THREE.MeshStandardMaterial({ color: '#aba396', roughness: 0.78 });

    const roadFront = new THREE.Mesh(new THREE.BoxGeometry(100, 0.14, 6.8), roadMat);
    roadFront.position.set(0, 0.01, 19.5);
    roadFront.receiveShadow = true;
    const curbFront = new THREE.Mesh(new THREE.BoxGeometry(100, 0.24, 0.35), curbMat);
    curbFront.position.set(0, 0.06, 16.0);
    envGroup.add(roadFront, curbFront);

    const roadSide = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.14, 100), roadMat);
    roadSide.position.set(-22.5, 0.01, 0);
    roadSide.receiveShadow = true;
    const curbSide = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.24, 100), curbMat);
    curbSide.position.set(-19.0, 0.06, 0);
    envGroup.add(roadSide, curbSide);

    const dashMat = new THREE.MeshStandardMaterial({ color: '#ddd6c7', roughness: 0.7 });
    for (let x = -42; x <= 42; x += 5) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.14), dashMat);
      dash.position.set(x, 0.02, 19.5);
      envGroup.add(dash);
    }

    // Distant Cairo Architectural Skyline
    const skylineMat = new THREE.MeshStandardMaterial({ color: '#514b42', roughness: 0.85 });
    for (let i = 0; i < 32; i++) {
      const w = 3.5 + ((i * 7) % 6);
      const h = 7 + ((i * 13) % 24);
      const d = 3.5 + ((i * 5) % 5);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), skylineMat);
      const angle = (i / 32) * Math.PI * 1.45 - Math.PI * 0.95;
      const dist = 88 + (i % 5) * 9;
      tower.position.set(Math.cos(angle) * dist, h / 2 - 0.5, Math.sin(angle) * dist);
      envGroup.add(tower);
    }

    // Survey boundary beacons on empty plot (disappear once construction starts)
    const surveyGroup = new THREE.Group();
    const pegMat = new THREE.MeshStandardMaterial({
      color: '#b69a62',
      emissive: '#b69a62',
      emissiveIntensity: 0.8,
    });
    [
      [-10.5, 0.4, -8.5],
      [10.5, 0.4, -8.5],
      [-10.5, 0.4, 8.5],
      [10.5, 0.4, 8.5],
    ].forEach(([px, py, pz]) => {
      const peg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.8, 8), pegMat);
      peg.position.set(px, py, pz);
      surveyGroup.add(peg);
    });
    scene.add(surveyGroup);

    // Virgin Topsoil Pad (lowers away into excavation)
    const virginPlot = new THREE.Mesh(new THREE.BoxGeometry(22, 0.45, 18), soilMat);
    virginPlot.position.set(0, 0.12, 0);
    virginPlot.receiveShadow = true;
    virginPlot.castShadow = true;
    scene.add(virginPlot);

    // ─── SCENE 02: SHORED EXCAVATION PIT, REBAR CAGES & CONCRETE POUR ─────────
    const excavationGroup = new THREE.Group();
    scene.add(excavationGroup);

    const pitFloor = new THREE.Mesh(
      new THREE.BoxGeometry(19.2, 0.35, 15.2),
      new THREE.MeshStandardMaterial({ map: textures.soil, color: '#6b5a46', roughness: 0.95 }),
    );
    pitFloor.position.set(0, -1.9, 0);
    pitFloor.receiveShadow = true;
    excavationGroup.add(pitFloor);

    // Secant Concrete Shoring Piles around pit perimeter
    for (let x = -9.2; x <= 9.2; x += 0.95) {
      const pileFront = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.2, 10), concreteMat);
      pileFront.position.set(x, -0.85, 7.5);
      const pileBack = pileFront.clone();
      pileBack.position.z = -7.5;
      excavationGroup.add(pileFront, pileBack);
    }
    for (let z = -6.8; z <= 6.8; z += 0.95) {
      const pileLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 2.2, 10), concreteMat);
      pileLeft.position.set(-9.4, -0.85, z);
      const pileRight = pileLeft.clone();
      pileRight.position.x = 9.4;
      excavationGroup.add(pileLeft, pileRight);
    }

    // Steel Waler Beams & Raker Struts bracing the pit
    const walerMat = new THREE.MeshStandardMaterial({ color: '#45484c', roughness: 0.4, metalness: 0.8 });
    const walerF = new THREE.Mesh(new THREE.BoxGeometry(19, 0.25, 0.25), walerMat);
    walerF.position.set(0, -0.45, 7.1);
    const walerB = walerF.clone();
    walerB.position.z = -7.1;
    excavationGroup.add(walerF, walerB);
    excavationGroup.position.y = -2.6;
    excavationGroup.visible = false;

    // Excavated earth berms
    const soilMounds = new THREE.Group();
    [
      [-14.5, 0.45, -7.5, 2.9, 0.95],
      [-14.0, 0.4, 7.8, 2.4, 0.85],
    ].forEach(([x, y, z, r, sy]) => {
      const mound = new THREE.Mesh(new THREE.ConeGeometry(r, r * 1.4, 12), soilMat);
      mound.scale.set(1.4, sy, 1.15);
      mound.position.set(x, y, z);
      mound.castShadow = true;
      soilMounds.add(mound);
    });
    soilMounds.scale.set(1, 0.01, 1);
    soilMounds.visible = false;
    scene.add(soilMounds);

    // Two-Layer Steel Reinforcement Rebar Grid + Column Starter Dowels
    const rebarGroup = new THREE.Group();
    for (let x = -7.8; x <= 7.8; x += 0.9) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 12.6, 6), rebarMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(x, -1.5, 0);
      rebarGroup.add(bar);
    }
    for (let z = -5.8; z <= 5.8; z += 0.9) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 16.0, 6), rebarMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, -1.44, z);
      rebarGroup.add(bar);
    }
    // Vertical starter dowel cages
    [-6.2, 0, 6.2].forEach((dx) => {
      [-4.2, 4.2].forEach((dz) => {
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

    // Poured Foundation Raft Slab + Plinth
    const foundationSlab = new THREE.Mesh(new THREE.BoxGeometry(17.2, 1.55, 13.4), concreteMat);
    foundationSlab.position.set(0, -0.82, 0);
    foundationSlab.castShadow = true;
    foundationSlab.receiveShadow = true;
    foundationSlab.scale.set(1, 0.01, 1);
    foundationSlab.visible = false;
    scene.add(foundationSlab);

    // ─── SCENE 03 & 04: CANTILEVERED MODERNIST RESIDENCE ──────────────────────
    const structureGroup = new THREE.Group();
    scene.add(structureGroup);

    // Asymmetric cantilevered proportions (offset X creates genuine architectural massing!)
    const floorSpecs: { w: number; d: number; xOff: number; zOff: number; yBase: number; h: number }[] = [
      { w: 15.8, d: 11.4, xOff: 0, zOff: 0, yBase: 0, h: 3.1 },
      { w: 15.2, d: 10.6, xOff: -0.6, zOff: 0.35, yBase: 3.1, h: 2.9 },
      { w: 14.2, d: 9.8, xOff: 0.85, zOff: 0.5, yBase: 6.0, h: 2.9 },
      { w: 12.6, d: 8.8, xOff: -0.5, zOff: 0.25, yBase: 8.9, h: 2.85 },
      { w: 9.2, d: 7.0, xOff: 1.1, zOff: -0.2, yBase: 11.75, h: 2.75 },
    ];

    interface FloorLevelObjects {
      columns: THREE.Group;
      beams: THREE.Group;
      slab: THREE.Mesh;
      stairs: THREE.Group;
      facade: THREE.Group;
      glass: THREE.Group;
      interior: THREE.Group;
    }

    const floorObjects: FloorLevelObjects[] = [];

    floorSpecs.forEach((spec, idx) => {
      const { w, d, xOff, zOff, yBase, h } = spec;

      // Structural Columns
      const columns = new THREE.Group();
      const xs = [-w / 2 + 0.5, -w / 6, w / 6, w / 2 - 0.5];
      const zs = [-d / 2 + 0.5, 0, d / 2 - 0.5];
      xs.forEach((cx) => {
        zs.forEach((cz) => {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.38, h, 0.38), concreteMat);
          col.position.set(xOff + cx, yBase + h / 2, zOff + cz);
          col.castShadow = true;
          col.receiveShadow = true;
          columns.add(col);
        });
      });
      columns.scale.set(1, 0.001, 1);
      columns.visible = false;
      structureGroup.add(columns);

      // Edge Beams
      const beams = new THREE.Group();
      const bF = new THREE.Mesh(new THREE.BoxGeometry(w, 0.3, 0.32), concreteMat);
      bF.position.set(xOff, yBase + h - 0.15, zOff + d / 2 - 0.45);
      const bB = bF.clone();
      bB.position.z = zOff - d / 2 + 0.45;
      beams.add(bF, bB);
      beams.scale.set(0.001, 1, 1);
      beams.visible = false;
      structureGroup.add(beams);

      // Structural Slab
      const slab = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.32, d + 1.8), concreteMat);
      slab.position.set(xOff, yBase + h, zOff + 0.45);
      slab.castShadow = true;
      slab.receiveShadow = true;
      slab.scale.set(0.001, 1, 0.001);
      slab.visible = false;
      structureGroup.add(slab);

      // Core Staircase Flights
      const stairs = new THREE.Group();
      for (let s = 0; s < 7; s++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.2, 0.42), concreteMat);
        step.position.set(
          -1.8 + (idx % 2) * 0.5,
          yBase + 0.2 + s * (h / 7.2),
          -1.0 + s * 0.34,
        );
        stairs.add(step);
      }
      stairs.visible = false;
      structureGroup.add(stairs);

      // Scene 04: Travertine Architectural Cladding, Walnut Soffits, Cove LEDs & Glass Balustrades
      const facade = new THREE.Group();
      // Left & Right Sculptural Travertine Wing Walls
      const wingL = new THREE.Mesh(new THREE.BoxGeometry(0.52, h, d * 0.72), travertineMat);
      wingL.position.set(xOff - w / 2 + 0.12, yBase + h / 2, zOff - d * 0.08);
      wingL.castShadow = true;
      wingL.receiveShadow = true;
      const wingR = wingL.clone();
      wingR.position.x = xOff + w / 2 - 0.12;

      // Travertine Slab Coping Fascia
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(w + 1.55, 0.38, d + 1.95), travertineMat);
      fascia.position.set(xOff, yBase + h, zOff + 0.45);
      fascia.castShadow = true;

      // Warm Walnut Wood Soffit under Cantilevered Terrace
      const soffit = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.08, d + 1.6), walnutMat);
      soffit.position.set(xOff, yBase + h - 0.18, zOff + 0.45);

      // Recessed Linear Warm LED Strip along Terrace Edge
      const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.8, 0.05, 0.08), ledCoveMat);
      ledStrip.position.set(xOff, yBase + h - 0.19, zOff + d / 2 + 1.22);

      // Frameless Glass Terrace Balustrade + Bronze Cap
      const balGlass = new THREE.Mesh(new THREE.BoxGeometry(w + 1.2, 0.92, 0.06), glassMat);
      balGlass.position.set(xOff, yBase + h + 0.62, zOff + d / 2 + 1.3);
      const balCap = new THREE.Mesh(new THREE.BoxGeometry(w + 1.24, 0.06, 0.1), bronzeMat);
      balCap.position.set(xOff, yBase + h + 1.09, zOff + d / 2 + 1.3);

      facade.add(wingL, wingR, fascia, soffit, ledStrip, balGlass, balCap);
      facade.visible = false;
      structureGroup.add(facade);

      // Curtain Wall Glazing & Anodized Bronze Mullions
      const glass = new THREE.Group();
      const paneF = new THREE.Mesh(new THREE.BoxGeometry(w - 0.7, h - 0.3, 0.09), glassMat);
      paneF.position.set(xOff, yBase + h / 2, zOff + d / 2 - 0.25);
      const paneB = paneF.clone();
      paneB.position.z = zOff - d / 2 + 0.25;
      glass.add(paneF, paneB);

      for (let mx = -w / 2 + 1.2; mx <= w / 2 - 1.2; mx += 2.0) {
        const mullionF = new THREE.Mesh(new THREE.BoxGeometry(0.09, h - 0.15, 0.18), bronzeMat);
        mullionF.position.set(xOff + mx, yBase + h / 2, zOff + d / 2 - 0.24);
        const mullionB = mullionF.clone();
        mullionB.position.z = zOff - d / 2 + 0.24;
        glass.add(mullionF, mullionB);
      }
      glass.visible = false;
      structureGroup.add(glass);

      // Real Interior Details Visible Behind Glass (Warm Walnut Core + Glowing Ceiling Plane)
      const interior = new THREE.Group();
      const hearthWall = new THREE.Mesh(new THREE.BoxGeometry(3.6, h - 0.4, 0.45), travertineMat);
      hearthWall.position.set(xOff + 1.2, yBase + h / 2, zOff - 0.4);
      const warmCore = new THREE.Mesh(
        new THREE.BoxGeometry(w - 2.2, h - 0.65, d - 2.2),
        interiorRoomMat,
      );
      warmCore.position.set(xOff, yBase + h / 2, zOff);
      interior.add(hearthWall, warmCore);
      interior.visible = false;
      structureGroup.add(interior);

      floorObjects.push({ columns, beams, slab, stairs, facade, glass, interior });
    });

    // Architectural Rooftop Pergola Louvers & Double-Height Entrance Canopy
    const roofCrown = new THREE.Group();
    for (let px = -3.8; px <= 5.8; px += 0.75) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 7.6), bronzeMat);
      louver.position.set(px, 14.8, -0.2);
      louver.castShadow = true;
      roofCrown.add(louver);
    }
    const entranceCanopy = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.28, 3.6), travertineMat);
    entranceCanopy.position.set(0, 3.25, 7.2);
    entranceCanopy.castShadow = true;
    const canopyLed = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.05, 0.12), ledCoveMat);
    canopyLed.position.set(0, 3.09, 8.75);
    roofCrown.add(entranceCanopy, canopyLed);
    roofCrown.visible = false;
    structureGroup.add(roofCrown);

    // ─── DETAILED LATTICE TOWER CRANE & SCAFFOLDING ──────────────────────────
    const scaffoldingGroup = new THREE.Group();
    for (let sx = -8.4; sx <= 8.4; sx += 2.4) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 13.5, 6), steelMat);
      pole.position.set(sx, 6.7, 6.7);
      scaffoldingGroup.add(pole);
    }
    for (let sy = 2.6; sy <= 12.2; sy += 2.9) {
      const deck = new THREE.Mesh(new THREE.BoxGeometry(17.0, 0.07, 0.65), steelMat);
      deck.position.set(0, sy, 6.7);
      scaffoldingGroup.add(deck);
    }
    scaffoldingGroup.visible = false;
    scene.add(scaffoldingGroup);

    // Lattice Truss Tower Crane
    const craneGroup = new THREE.Group();
    craneGroup.position.set(-12.2, 0, -5.8);
    // 4 Corner Mast Chords + Diagonal Lattice Bracing
    const chordOffsets: [number, number][] = [
      [-0.45, -0.45],
      [0.45, -0.45],
      [-0.45, 0.45],
      [0.45, 0.45],
    ];
    chordOffsets.forEach(([ox, oz]) => {
      const chord = new THREE.Mesh(new THREE.BoxGeometry(0.11, 22.5, 0.11), craneGoldMat);
      chord.position.set(ox, 11.25, oz);
      chord.castShadow = true;
      craneGroup.add(chord);
    });
    for (let my = 1.5; my < 22; my += 2.0) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.09, 1.0), craneGoldMat);
      collar.position.y = my;
      craneGroup.add(collar);
    }

    const craneJibPivot = new THREE.Group();
    craneJibPivot.position.y = 22.6;
    // Operator Cab
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 1.1), craneGoldMat);
    cab.position.set(0.8, 0.4, 0.8);
    // Cat-head A-Frame Peak
    const peak = new THREE.Mesh(new THREE.ConeGeometry(0.6, 3.2, 4), craneGoldMat);
    peak.position.y = 1.9;
    // Jib Boom & Counter-Jib
    const jibBoom = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.55, 0.65), craneGoldMat);
    jibBoom.position.x = 6.8;
    jibBoom.castShadow = true;
    const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.3, 1.5), concreteMat);
    counterWeight.position.x = -3.8;
    // Tension Stay Rods
    const stayFront = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 13.5, 6), steelMat);
    stayFront.rotation.z = Math.PI / 2.3;
    stayFront.position.set(6.2, 1.8, 0);
    // Hoist Cable & Suspended Steel Beam
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 7.0, 6), steelMat);
    cable.position.set(12.2, -3.6, 0);
    const hookLoad = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.3, 0.4), rebarMat);
    hookLoad.position.set(12.2, -7.1, 0);
    craneJibPivot.add(cab, peak, jibBoom, counterWeight, stayFront, cable, hookLoad);
    craneGroup.add(craneJibPivot);
    craneGroup.scale.set(1, 0.001, 1);
    craneGroup.visible = false;
    scene.add(craneGroup);

    // ─── SCENE 05: BOTANICAL PALMS, OLIVE TREES, STEPPING-STONE INFINITY POOL ─
    const landscapeGroup = new THREE.Group();
    scene.add(landscapeGroup);

    const lawn = new THREE.Mesh(new THREE.BoxGeometry(30, 0.14, 24), grassMat);
    lawn.position.set(0, 0.04, 1.2);
    lawn.receiveShadow = true;
    landscapeGroup.add(lawn);

    const stoneDeck = new THREE.Mesh(new THREE.BoxGeometry(20.5, 0.22, 17.5), travertineMat);
    stoneDeck.position.set(0, 0.12, 1.8);
    stoneDeck.receiveShadow = true;
    landscapeGroup.add(stoneDeck);

    // Infinity Pool + Underwater Cove Strip + Stepping Stones
    const poolBasin = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.3, 4.8), travertineMat);
    poolBasin.position.set(4.5, 0.15, 9.8);
    const poolWater = new THREE.Mesh(new THREE.BoxGeometry(10.0, 0.33, 4.2), waterMat);
    poolWater.position.set(4.5, 0.2, 9.8);
    const poolCove = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.06, 0.08), ledCoveMat);
    poolCove.position.set(4.5, 0.22, 7.75);
    landscapeGroup.add(poolBasin, poolWater, poolCove);

    // Floating Travertine Stepping Stones across Pool Edge
    [-1.2, 0.4, 2.0].forEach((sx) => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.36, 1.3), travertineMat);
      pad.position.set(sx, 0.2, 9.8);
      pad.castShadow = true;
      landscapeGroup.add(pad);
    });

    // Sculpted Mediterranean Palms & Organic Multi-Branch Trees
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3b2b', roughness: 0.92 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#3f5a38',
      roughness: 0.78,
      transparent: true,
      opacity: 0,
    });

    const treesGroup = new THREE.Group();
    const palmSpots: [number, number, number][] = [
      [-11.2, 0, 9.2],
      [-11.8, 0, 2.2],
      [11.4, 0, 7.6],
      [11.6, 0, -3.0],
    ];
    palmSpots.forEach(([px, py, pz], pIdx) => {
      const palm = new THREE.Group();
      const trunkH = 5.4 + (pIdx % 2) * 0.9;
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.26, trunkH, 8), trunkMat);
      trunk.position.y = trunkH / 2;
      trunk.rotation.z = pIdx % 2 === 0 ? 0.06 : -0.05;
      trunk.castShadow = true;
      palm.add(trunk);

      // 8 Arched Fronds radiating from crown
      for (let f = 0; f < 8; f++) {
        const frondGroup = new THREE.Group();
        frondGroup.position.set(pIdx % 2 === 0 ? -0.15 : 0.15, trunkH, 0);
        frondGroup.rotation.y = (f / 8) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.55), leafMat);
        frond.position.set(1.05, 0.15, 0);
        frond.rotation.z = -0.28;
        frond.castShadow = true;
        frondGroup.add(frond);
        palm.add(frondGroup);
      }
      palm.position.set(px, py, pz);
      treesGroup.add(palm);
    });

    // Low Manicured Garden Hedges along Entryway
    [
      [-6.5, 0.45, 11.4, 4.2, 0.85, 0.9],
      [11.2, 0.45, 2.0, 1.0, 0.85, 7.5],
    ].forEach(([hx, hy, hz, hw, hh, hd]) => {
      const hedge = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, hd), leafMat);
      hedge.position.set(hx, hy, hz);
      hedge.castShadow = true;
      treesGroup.add(hedge);
    });

    treesGroup.scale.set(1, 0.01, 1);
    landscapeGroup.add(treesGroup);

    // Warm Brass Pathway Bollard Lights
    const bollardBodyMat = new THREE.MeshStandardMaterial({ color: '#2b2824', roughness: 0.4 });
    [-4.6, -2.1, 2.1, 4.6].forEach((bx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.14), bollardBodyMat);
      post.position.set(bx, 0.35, 13.4);
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.16), ledCoveMat);
      lens.position.set(bx, 0.58, 13.4);
      landscapeGroup.add(post, lens);
    });
    landscapeGroup.visible = false;

    // ─── GSAP MASTER CINEMATIC TIMELINE (~20.5s) ──────────────────────────────
    const camState = {
      angle: 0.72,
      radius: 50,
      height: 28,
      targetX: 0,
      targetY: 0.6,
      targetZ: 0,
      elevationDeg: 28,
      azimuthDeg: 138,
      darkFade: 1, // 1=pitch dark veil -> 0=open
    };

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
    tl.to(camState, { darkFade: 0, duration: 1.4, ease: 'power2.out' }, 0)
      .to(sweepLight, { intensity: 140, duration: 1.4, ease: 'power2.inOut' }, 0.3)
      .to(sweepLight.position, { x: 30, z: -14, duration: 2.8, ease: 'sine.inOut' }, 0.3)
      .to(sweepLight, { intensity: 0, duration: 0.7 }, 2.5)
      .to(camState, { angle: 0.95, radius: 36, height: 17, duration: 3.3, ease: 'power1.inOut' }, 0);

    // SCENE 02: Excavation, Shoring Piles, Rebar & Concrete Pour (3.3 -> 6.6s)
    tl.call(() => {
      surveyGroup.visible = false;
      excavationGroup.visible = true;
      soilMounds.visible = true;
      rebarGroup.visible = true;
      foundationSlab.visible = true;
    }, undefined, 3.3)
      .to(virginPlot.position, { y: -2.8, duration: 1.2, ease: 'power2.inOut' }, 3.3)
      .to(virginPlot.scale, { x: 0.78, z: 0.74, duration: 1.1 }, 3.3)
      .to(excavationGroup.position, { y: 0, duration: 1.1, ease: 'power2.out' }, 3.35)
      .to(soilMounds.scale, { y: 1, duration: 1.1, ease: 'power2.out' }, 3.55)
      .to(rebarGroup.scale, { x: 1, z: 1, duration: 1.1, ease: 'power3.out' }, 4.35)
      .to(foundationSlab.scale, { y: 1, duration: 1.3, ease: 'power2.out' }, 5.15)
      .to(camState, { angle: 1.42, radius: 27, height: 10.5, targetY: 1.2, duration: 3.3, ease: 'sine.inOut' }, 3.3);

    // SCENE 03: Structural Concrete Skeleton + Lattice Crane + Scaffolding (6.6 -> 11.2s)
    tl.call(() => {
      craneGroup.visible = true;
      scaffoldingGroup.visible = true;
    }, undefined, 6.6)
      .to(craneGroup.scale, { y: 1, duration: 0.9, ease: 'power3.out' }, 6.6)
      .to(steelMat, { opacity: 0.9, duration: 0.7 }, 6.8)
      .to(craneJibPivot.rotation, { y: Math.PI * 1.25, duration: 4.6, ease: 'sine.inOut' }, 6.9)
      .to(camState, { angle: 2.48, radius: 31, height: 14.5, targetY: 6.4, duration: 4.6, ease: 'sine.inOut' }, 6.6);

    floorObjects.forEach((fl, idx) => {
      const startAt = 6.8 + idx * 0.78;
      tl.call(() => {
        fl.columns.visible = true;
        fl.beams.visible = true;
        fl.slab.visible = true;
        fl.stairs.visible = true;
      }, undefined, startAt)
        .to(fl.columns.scale, { y: 1, duration: 0.42, ease: 'power2.out' }, startAt)
        .to(fl.beams.scale, { x: 1, duration: 0.35, ease: 'power2.out' }, startAt + 0.18)
        .to(fl.slab.scale, { x: 1, z: 1, duration: 0.45, ease: 'power2.out' }, startAt + 0.28);
    });

    // SCENE 04: Architectural Facade, Walnut Soffits, Glass & Warm Cove Glow (11.2 -> 14.8s)
    tl.to(steelMat, { opacity: 0, duration: 0.9 }, 11.2)
      .to(craneGroup.position, { y: -25, duration: 1.4, ease: 'power2.in' }, 11.3)
      .call(() => {
        scaffoldingGroup.visible = false;
        craneGroup.visible = false;
        roofCrown.visible = true;
        floorObjects.forEach((fl) => {
          fl.facade.visible = true;
          fl.glass.visible = true;
          fl.interior.visible = true;
        });
      }, undefined, 11.35)
      .to(travertineMat, { opacity: 1, duration: 1.5, ease: 'power2.out' }, 11.4)
      .to(walnutMat, { opacity: 1, duration: 1.4, ease: 'power2.out' }, 11.5)
      .to(bronzeMat, { opacity: 1, duration: 1.3, ease: 'power2.out' }, 11.6)
      .to(glassMat, { opacity: 0.78, duration: 1.5, ease: 'power2.out' }, 11.8)
      .to(interiorRoomMat, { opacity: 0.36, emissiveIntensity: 1.05, duration: 1.5 }, 12.4)
      .to(ledCoveMat, { opacity: 1, emissiveIntensity: 2.2, duration: 1.4 }, 12.5)
      .to(interiorGlow, { intensity: 42, duration: 1.5 }, 12.4)
      .to(lobbyGlow, { intensity: 26, duration: 1.5 }, 12.5)
      .to(camState, { angle: 3.65, radius: 29, height: 11.2, targetY: 5.8, duration: 3.6, ease: 'sine.inOut' }, 11.2);

    // SCENE 05: Botanical Landscape, Infinity Pool & Golden-Hour Twilight (14.8 -> 18.2s)
    tl.call(() => {
      landscapeGroup.visible = true;
    }, undefined, 14.8)
      .to(soilMounds.scale, { y: 0.001, duration: 0.7 }, 14.8)
      .to(grassMat, { opacity: 1, duration: 1.1 }, 14.9)
      .to(waterMat, { opacity: 0.92, duration: 1.1 }, 15.0)
      .to(leafMat, { opacity: 1, duration: 1.0 }, 15.0)
      .to(treesGroup.scale, { y: 1, duration: 1.3, ease: 'back.out(1.2)' }, 15.0)
      .to(poolGlow, { intensity: 22, duration: 1.4 }, 15.4)
      .to(camState, {
        elevationDeg: 3.2,
        azimuthDeg: 192,
        duration: 3.2,
        ease: 'power1.inOut',
        onUpdate: () => {
          updateSkyAndEnv(camState.elevationDeg, camState.azimuthDeg, false);
          sunLight.position.copy(sunVec).multiplyScalar(60);
          sunLight.color.set('#fff0d4').lerp(
            new THREE.Color('#e69c4f'),
            Math.min(1, (28 - camState.elevationDeg) / 24),
          );
        },
        onComplete: () => {
          updateSkyAndEnv(camState.elevationDeg, camState.azimuthDeg, true);
        },
      }, 14.9)
      .to(camState, { angle: 5.65, radius: 30, height: 9.2, targetY: 5.2, duration: 3.4, ease: 'sine.inOut' }, 14.8);

    // SCENE 06: Heroic Low-Angle Push-In Over Infinity Pool Reflections (18.2 -> 20.8s)
    tl.to(camState, {
      angle: 6.18,
      radius: 23.5,
      height: 5.8,
      targetY: 5.8,
      duration: 2.6,
      ease: 'power2.out',
    }, 18.2);

    // ─── RENDER LOOP ───────────────────────────────────────────────────────────
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      textures.waterNormal.offset.x = elapsed * 0.025;
      textures.waterNormal.offset.y = Math.sin(elapsed * 0.45) * 0.018;

      renderer.toneMappingExposure = Math.max(0.02, 0.92 * (1 - camState.darkFade));
      const subtleBreath = Math.sin(elapsed * 0.42) * 0.16;

      camera.position.set(
        Math.sin(camState.angle) * camState.radius,
        camState.height + subtleBreath,
        Math.cos(camState.angle) * camState.radius,
      );
      cameraTarget.set(camState.targetX, camState.targetY, camState.targetZ);
      camera.lookAt(cameraTarget);

      composer.render();
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      composer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(rafId);
      tl.kill();
      envRT?.dispose();
      pmremGenerator.dispose();
      composer.dispose();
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
