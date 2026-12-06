'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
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

    // WebGL availability check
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
      renderer.toneMappingExposure = 1.05;
      container.appendChild(renderer.domElement);
    } catch {
      onWebGLUnavailable();
      return;
    }

    const isMobile = window.innerWidth < 768;
    const textures = createArchitecturalTextures();

    const scene = new THREE.Scene();
    const skyDayColor = new THREE.Color('#d7cbb8');
    const skyGoldenColor = new THREE.Color('#251d16');
    const skyDarkColor = new THREE.Color('#090908');
    scene.background = skyDarkColor.clone();
    scene.fog = new THREE.FogExp2('#090908', 0.0085);

    const camera = new THREE.PerspectiveCamera(
      44,
      container.clientWidth / container.clientHeight,
      0.2,
      280,
    );
    camera.position.set(36, 28, 42);
    const cameraTarget = new THREE.Vector3(0, 1.5, 0);

    // ─── LIGHTING ──────────────────────────────────────────────────────────────
    const hemiLight = new THREE.HemisphereLight('#f6f3ed', '#5b4f41', 0.35);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff2da', 2.2);
    sunLight.position.set(28, 36, 22);
    sunLight.castShadow = true;
    const shadowSize = isMobile ? 1024 : 2048;
    sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 110;
    sunLight.shadow.camera.left = -28;
    sunLight.shadow.camera.right = 28;
    sunLight.shadow.camera.top = 28;
    sunLight.shadow.camera.bottom = -28;
    sunLight.shadow.bias = -0.0005;
    scene.add(sunLight);

    // Golden sweep spotlight for Scene 01
    const sweepLight = new THREE.SpotLight('#e2be76', 0, 90, Math.PI / 5, 0.65, 1.2);
    sweepLight.position.set(-32, 22, 18);
    sweepLight.target.position.set(0, 0, 0);
    scene.add(sweepLight);
    scene.add(sweepLight.target);

    // Warm architectural interior light & pool glow
    const interiorGlow = new THREE.PointLight('#ffbe6b', 0, 24, 1.6);
    interiorGlow.position.set(0, 5.5, 0);
    scene.add(interiorGlow);

    const poolGlow = new THREE.PointLight('#4cc3c9', 0, 16, 1.8);
    poolGlow.position.set(7.5, 0.8, 7.5);
    scene.add(poolGlow);

    // ─── SHARED MATERIALS ──────────────────────────────────────────────────────
    const soilMat = new THREE.MeshStandardMaterial({
      map: textures.soil,
      roughness: 0.94,
      metalness: 0.02,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      map: textures.concrete,
      roughness: 0.85,
      metalness: 0.05,
    });
    const rebarMat = new THREE.MeshStandardMaterial({
      color: '#5a3d2e',
      roughness: 0.55,
      metalness: 0.78,
    });
    const travertineMat = new THREE.MeshStandardMaterial({
      map: textures.travertine,
      roughness: 0.52,
      metalness: 0.04,
      transparent: true,
      opacity: 0,
    });
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: '#3b3226',
      roughness: 0.32,
      metalness: 0.82,
      transparent: true,
      opacity: 0,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#cfe2e8',
      roughness: 0.08,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.08,
      transparent: true,
      opacity: 0,
    });
    const interiorLitMat = new THREE.MeshStandardMaterial({
      color: '#ffe0a8',
      emissive: '#ffb85c',
      emissiveIntensity: 0,
      roughness: 0.4,
      transparent: true,
      opacity: 0,
    });
    const scaffoldMat = new THREE.MeshStandardMaterial({
      color: '#8f897e',
      roughness: 0.45,
      metalness: 0.65,
      transparent: true,
      opacity: 0,
    });
    const craneMat = new THREE.MeshStandardMaterial({
      color: '#b69a62',
      roughness: 0.4,
      metalness: 0.6,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      color: '#3f5a3c',
      roughness: 0.9,
      transparent: true,
      opacity: 0,
    });
    const waterMat = new THREE.MeshPhysicalMaterial({
      map: textures.water,
      color: '#2e8b92',
      roughness: 0.08,
      metalness: 0.15,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0,
    });

    // ─── SCENE 01: TERRAIN, ROADS & DISTANT SKYLINE ────────────────────────────
    const envGroup = new THREE.Group();
    scene.add(envGroup);

    // Vast surrounding terrain
    const outerTerrain = new THREE.Mesh(new THREE.PlaneGeometry(240, 240), soilMat);
    outerTerrain.rotation.x = -Math.PI / 2;
    outerTerrain.position.y = -0.05;
    outerTerrain.receiveShadow = true;
    envGroup.add(outerTerrain);

    // Asphalt roads bordering the luxury plot
    const roadMat = new THREE.MeshStandardMaterial({ map: textures.asphalt, roughness: 0.88 });
    const roadFront = new THREE.Mesh(new THREE.BoxGeometry(80, 0.12, 6), roadMat);
    roadFront.position.set(0, 0.01, 18);
    roadFront.receiveShadow = true;
    envGroup.add(roadFront);

    const roadSide = new THREE.Mesh(new THREE.BoxGeometry(6, 0.12, 80), roadMat);
    roadSide.position.set(-20, 0.01, 0);
    roadSide.receiveShadow = true;
    envGroup.add(roadSide);

    // Road lane dashes
    const dashMat = new THREE.MeshStandardMaterial({ color: '#d8d2c6', roughness: 0.7 });
    for (let x = -34; x <= 34; x += 4.5) {
      const dash = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 0.16), dashMat);
      dash.position.set(x, 0.02, 18);
      envGroup.add(dash);
    }

    // Distant Cairo skyline silhouettes
    const skylineMat = new THREE.MeshStandardMaterial({ color: '#585249', roughness: 0.9 });
    for (let i = 0; i < 24; i++) {
      const w = 3 + ((i * 7) % 5);
      const h = 6 + ((i * 13) % 18);
      const d = 3 + ((i * 5) % 4);
      const tower = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), skylineMat);
      const angle = (i / 24) * Math.PI * 1.4 - Math.PI * 0.95;
      const dist = 78 + (i % 4) * 8;
      tower.position.set(Math.cos(angle) * dist, h / 2 - 0.1, Math.sin(angle) * dist);
      envGroup.add(tower);
    }

    // Virgin Plot Topsoil cap (lowers away during excavation)
    const virginPlot = new THREE.Mesh(new THREE.BoxGeometry(24, 0.4, 20), soilMat);
    virginPlot.position.set(0, 0.1, 0);
    virginPlot.receiveShadow = true;
    virginPlot.castShadow = true;
    scene.add(virginPlot);

    // ─── SCENE 02: EXCAVATION PIT, REBAR & FOUNDATION ──────────────────────────
    const excavationGroup = new THREE.Group();
    scene.add(excavationGroup);

    // Retaining pit walls & dark excavated earth floor
    const pitFloor = new THREE.Mesh(
      new THREE.BoxGeometry(18, 0.3, 14),
      new THREE.MeshStandardMaterial({ color: '#5e4e3d', roughness: 0.95 }),
    );
    pitFloor.position.set(0, -1.6, 0);
    pitFloor.receiveShadow = true;
    excavationGroup.add(pitFloor);

    const wallConfigs: [number, number, number, number, number, number][] = [
      [18.4, 1.8, 0.4, 0, -0.8, -7.2],
      [18.4, 1.8, 0.4, 0, -0.8, 7.2],
      [0.4, 1.8, 14.4, -9.2, -0.8, 0],
      [0.4, 1.8, 14.4, 9.2, -0.8, 0],
    ];
    wallConfigs.forEach(([w, h, d, x, y, z]) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), soilMat);
      wall.position.set(x, y, z);
      wall.receiveShadow = true;
      excavationGroup.add(wall);
    });
    excavationGroup.position.y = -2.2;
    excavationGroup.visible = false;

    // Excavated soil mounds on site perimeter
    const soilMounds = new THREE.Group();
    [
      [-14, 0.5, -8, 2.8, 1.1],
      [-13.5, 0.4, 7.5, 2.2, 0.85],
    ].forEach(([x, y, z, r, sy]) => {
      const mound = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), soilMat);
      mound.scale.set(1.4, sy, 1.1);
      mound.position.set(x, y, z);
      mound.castShadow = true;
      soilMounds.add(mound);
    });
    soilMounds.scale.set(1, 0.01, 1);
    soilMounds.visible = false;
    scene.add(soilMounds);

    // Reinforcement Rebar Grid
    const rebarGroup = new THREE.Group();
    for (let x = -7.2; x <= 7.2; x += 1.2) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 11.5, 6), rebarMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(x, -1.25, 0);
      rebarGroup.add(bar);
    }
    for (let z = -5.4; z <= 5.4; z += 1.2) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 14.8, 6), rebarMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, -1.2, z);
      rebarGroup.add(bar);
    }
    rebarGroup.scale.set(0.01, 1, 0.01);
    rebarGroup.visible = false;
    scene.add(rebarGroup);

    // Foundation Concrete Slab + Footing Piers
    const foundationSlab = new THREE.Mesh(new THREE.BoxGeometry(16, 1.35, 12.2), concreteMat);
    foundationSlab.position.set(0, -0.75, 0);
    foundationSlab.castShadow = true;
    foundationSlab.receiveShadow = true;
    foundationSlab.scale.set(1, 0.01, 1);
    foundationSlab.visible = false;
    scene.add(foundationSlab);

    // ─── SCENE 03: STRUCTURAL BUILDING FLOORS + CRANE + SCAFFOLDING ───────────
    const structureGroup = new THREE.Group();
    scene.add(structureGroup);

    const floorDimensions: [number, number, number, number][] = [
      [15.2, 11.2, 0.0, 2.8], // Ground Podium
      [14.4, 10.4, 2.8, 2.7], // Floor 1
      [13.6, 9.8, 5.5, 2.7], // Floor 2
      [12.2, 8.8, 8.2, 2.7], // Floor 3
      [9.4, 7.2, 10.9, 2.6], // Penthouse Crown
    ];

    interface FloorLevelObjects {
      columns: THREE.Group;
      slab: THREE.Mesh;
      beams: THREE.Group;
      stairs: THREE.Group;
      facade: THREE.Group;
      glass: THREE.Group;
      interiorGlowMesh: THREE.Mesh;
    }

    const floorObjects: FloorLevelObjects[] = [];

    floorDimensions.forEach(([w, d, yBase, height], idx) => {
      const columns = new THREE.Group();
      const colPositions: [number, number][] = [
        [-w / 2 + 0.4, -d / 2 + 0.4],
        [0, -d / 2 + 0.4],
        [w / 2 - 0.4, -d / 2 + 0.4],
        [-w / 2 + 0.4, 0],
        [w / 2 - 0.4, 0],
        [-w / 2 + 0.4, d / 2 - 0.4],
        [0, d / 2 - 0.4],
        [w / 2 - 0.4, d / 2 - 0.4],
      ];
      colPositions.forEach(([cx, cz]) => {
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, height, 0.42), concreteMat);
        col.position.set(cx, yBase + height / 2, cz);
        col.castShadow = true;
        col.receiveShadow = true;
        columns.add(col);
      });
      columns.scale.set(1, 0.001, 1);
      columns.visible = false;
      structureGroup.add(columns);

      // Structural Beams
      const beams = new THREE.Group();
      const bFront = new THREE.Mesh(new THREE.BoxGeometry(w, 0.32, 0.35), concreteMat);
      bFront.position.set(0, yBase + height - 0.16, d / 2 - 0.35);
      const bBack = bFront.clone();
      bBack.position.z = -d / 2 + 0.35;
      beams.add(bFront, bBack);
      beams.scale.set(0.001, 1, 1);
      beams.visible = false;
      structureGroup.add(beams);

      // Floor Slab + Cantilevered Terrace
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(w + 1.1, 0.34, d + 1.4),
        concreteMat,
      );
      slab.position.set(0, yBase + height, 0.25);
      slab.castShadow = true;
      slab.receiveShadow = true;
      slab.scale.set(0.001, 1, 0.001);
      slab.visible = false;
      structureGroup.add(slab);

      // Architectural Staircase Flight inside core
      const stairs = new THREE.Group();
      for (let s = 0; s < 6; s++) {
        const step = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 0.45), concreteMat);
        step.position.set(-1.5 + (idx % 2) * 0.4, yBase + 0.25 + s * 0.4, -0.8 + s * 0.35);
        stairs.add(step);
      }
      stairs.visible = false;
      structureGroup.add(stairs);

      // Scene 04: Finished Facade Cladding & Balconies
      const facade = new THREE.Group();
      // Travertine side piers & cornice fascia
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, height, d * 0.55), travertineMat);
      leftWall.position.set(-w / 2 + 0.15, yBase + height / 2, -d * 0.15);
      leftWall.castShadow = true;
      const rightWall = leftWall.clone();
      rightWall.position.x = w / 2 - 0.15;
      const slabFascia = new THREE.Mesh(new THREE.BoxGeometry(w + 1.25, 0.42, d + 1.55), travertineMat);
      slabFascia.position.set(0, yBase + height, 0.25);
      facade.add(leftWall, rightWall, slabFascia);

      // Balcony glass balustrade
      const rail = new THREE.Mesh(new THREE.BoxGeometry(w + 1.0, 0.95, 0.08), glassMat);
      rail.position.set(0, yBase + height + 0.62, d / 2 + 0.82);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(w + 1.05, 0.08, 0.12), bronzeMat);
      topRail.position.set(0, yBase + height + 1.1, d / 2 + 0.82);
      facade.add(rail, topRail);
      facade.visible = false;
      structureGroup.add(facade);

      // Curtain Wall Glazing & Bronze Mullions
      const glass = new THREE.Group();
      const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, height - 0.35, 0.12), glassMat);
      frontGlass.position.set(0, yBase + height / 2, d / 2 - 0.25);
      const backGlass = frontGlass.clone();
      backGlass.position.z = -d / 2 + 0.25;
      glass.add(frontGlass, backGlass);

      for (let mx = -w / 2 + 1.4; mx <= w / 2 - 1.4; mx += 2.2) {
        const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, height - 0.2, 0.2), bronzeMat);
        mullion.position.set(mx, yBase + height / 2, d / 2 - 0.24);
        glass.add(mullion);
      }
      glass.visible = false;
      structureGroup.add(glass);

      // Warm Interior Lighting Volume
      const interiorGlowMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w - 1.6, height - 0.6, d - 1.6),
        interiorLitMat,
      );
      interiorGlowMesh.position.set(0, yBase + height / 2, 0);
      interiorGlowMesh.visible = false;
      structureGroup.add(interiorGlowMesh);

      floorObjects.push({
        columns,
        slab,
        beams,
        stairs,
        facade,
        glass,
        interiorGlowMesh,
      });
    });

    // Architectural Roof Pergola & Double-Height Entrance Canopy
    const roofCrown = new THREE.Group();
    for (let px = -4.2; px <= 4.2; px += 0.85) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 8.2), bronzeMat);
      slat.position.set(px, 13.7, 0.3);
      roofCrown.add(slat);
    }
    const canopy = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.28, 3.2), travertineMat);
    canopy.position.set(0, 3.1, 6.9);
    roofCrown.add(canopy);
    roofCrown.visible = false;
    structureGroup.add(roofCrown);

    // Scaffolding Frame around building
    const scaffoldingGroup = new THREE.Group();
    for (let sx = -8.2; sx <= 8.2; sx += 2.7) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 12.5, 6), scaffoldMat);
      pole.position.set(sx, 6.2, 6.4);
      scaffoldingGroup.add(pole);
    }
    for (let sy = 2.6; sy <= 11.5; sy += 2.8) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(16.6, 0.08, 0.7), scaffoldMat);
      plank.position.set(0, sy, 6.4);
      scaffoldingGroup.add(plank);
    }
    scaffoldingGroup.visible = false;
    scene.add(scaffoldingGroup);

    // Tower Crane
    const craneGroup = new THREE.Group();
    craneGroup.position.set(-11.5, 0, -5.5);
    const mast = new THREE.Mesh(new THREE.BoxGeometry(0.95, 22, 0.95), craneMat);
    mast.position.y = 11;
    mast.castShadow = true;
    craneGroup.add(mast);

    const craneJibPivot = new THREE.Group();
    craneJibPivot.position.y = 21.8;
    const jib = new THREE.Mesh(new THREE.BoxGeometry(19, 0.7, 0.75), craneMat);
    jib.position.x = 6.2;
    jib.castShadow = true;
    const counterWeight = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 1.6), concreteMat);
    counterWeight.position.x = -3.4;
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 6.5, 6), scaffoldMat);
    cable.position.set(11.5, -3.4, 0);
    const hookLoad = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.35, 0.9), concreteMat);
    hookLoad.position.set(11.5, -6.7, 0);
    craneJibPivot.add(jib, counterWeight, cable, hookLoad);
    craneGroup.add(craneJibPivot);
    craneGroup.scale.set(1, 0.001, 1);
    craneGroup.visible = false;
    scene.add(craneGroup);

    // Miniature Construction Workers & Site Barriers
    const siteDetailsGroup = new THREE.Group();
    const vestMat = new THREE.MeshStandardMaterial({ color: '#e6a82e', roughness: 0.5 });
    [
      [-5.5, 0.45, 7.6],
      [4.2, 0.45, 8.2],
      [1.2, 3.15, 5.2],
    ].forEach(([wx, wy, wz]) => {
      const worker = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.55, 4, 8), vestMat);
      worker.position.set(wx, wy, wz);
      siteDetailsGroup.add(worker);
    });
    siteDetailsGroup.visible = false;
    scene.add(siteDetailsGroup);

    // ─── SCENE 05: LANDSCAPE, INFINITY POOL & TREES ────────────────────────────
    const landscapeGroup = new THREE.Group();
    scene.add(landscapeGroup);

    const lawn = new THREE.Mesh(new THREE.BoxGeometry(28, 0.16, 23), grassMat);
    lawn.position.set(0, 0.04, 0.8);
    lawn.receiveShadow = true;
    landscapeGroup.add(lawn);

    const stoneDeck = new THREE.Mesh(new THREE.BoxGeometry(19, 0.22, 16), travertineMat);
    stoneDeck.position.set(0, 0.12, 1.5);
    stoneDeck.receiveShadow = true;
    landscapeGroup.add(stoneDeck);

    // Infinity Pool
    const poolBasin = new THREE.Mesh(new THREE.BoxGeometry(9.5, 0.3, 4.4), travertineMat);
    poolBasin.position.set(4.8, 0.15, 9.2);
    const poolWater = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.32, 3.8), waterMat);
    poolWater.position.set(4.8, 0.2, 9.2);
    landscapeGroup.add(poolBasin, poolWater);

    // Mediterranean Olive & Cypress Trees
    const trunkMat = new THREE.MeshStandardMaterial({ color: '#4d3c2d', roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#4c6642',
      roughness: 0.82,
      transparent: true,
      opacity: 0,
    });
    const treesGroup = new THREE.Group();
    const treePositions: [number, number, number][] = [
      [-10.5, 0, 8.5],
      [-11.2, 0, 2.5],
      [-10.2, 0, -5.0],
      [10.8, 0, -3.5],
      [11.4, 0, 5.2],
      [2.2, 0, -8.5],
    ];
    treePositions.forEach(([tx, ty, tz], idx) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 2.2, 7), trunkMat);
      trunk.position.y = 1.1;
      trunk.castShadow = true;
      const canopy1 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.15 + (idx % 2) * 0.25, 1), leafMat);
      canopy1.position.y = 2.6;
      canopy1.castShadow = true;
      const canopy2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.85, 1), leafMat);
      canopy2.position.set(0.4, 2.2, 0.3);
      tree.add(trunk, canopy1, canopy2);
      tree.position.set(tx, ty, tz);
      treesGroup.add(tree);
    });
    treesGroup.scale.set(1, 0.01, 1);
    landscapeGroup.add(treesGroup);

    // Warm Pathway Bollard Lights
    const bollardMat = new THREE.MeshStandardMaterial({
      color: '#ffd891',
      emissive: '#ffb84d',
      emissiveIntensity: 0,
      transparent: true,
      opacity: 0,
    });
    [-4.2, -1.8, 1.8, 4.2].forEach((bx) => {
      const bollard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.55, 0.14), bollardMat);
      bollard.position.set(bx, 0.35, 12.6);
      landscapeGroup.add(bollard);
    });
    landscapeGroup.visible = false;

    // ─── GSAP MASTER ORCHESTRATION TIMELINE (~19.5s) ───────────────────────────
    const camState = {
      angle: 0.72,
      radius: 48,
      height: 29,
      targetY: 0.5,
      skyMix: 0, // 0=dark -> 1=daylight -> 2=golden hour
      orbitSpin: 0,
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

    // SCENE 01: Empty Land Reveal + Golden Sweep (0s -> 3.2s)
    tl.to(camState, {
      skyMix: 1,
      duration: 1.6,
      ease: 'power2.out',
    }, 0)
      .to(sweepLight, { intensity: 110, duration: 1.4, ease: 'power2.inOut' }, 0.3)
      .to(sweepLight.position, { x: 26, z: -12, duration: 2.6, ease: 'sine.inOut' }, 0.4)
      .to(sweepLight, { intensity: 0, duration: 0.8 }, 2.4)
      .to(camState, { angle: 0.92, radius: 34, height: 17, duration: 3.2, ease: 'power1.inOut' }, 0);

    // SCENE 02: Excavation & Foundation (3.2s -> 6.5s)
    tl.call(() => {
      excavationGroup.visible = true;
      soilMounds.visible = true;
      rebarGroup.visible = true;
      foundationSlab.visible = true;
    }, undefined, 3.2)
      .to(virginPlot.position, { y: -2.5, duration: 1.2, ease: 'power2.inOut' }, 3.2)
      .to(virginPlot.scale, { x: 0.76, z: 0.72, duration: 1.1 }, 3.2)
      .to(excavationGroup.position, { y: 0, duration: 1.1, ease: 'power2.out' }, 3.3)
      .to(soilMounds.scale, { y: 1, duration: 1.2, ease: 'power2.out' }, 3.5)
      .to(rebarGroup.scale, { x: 1, z: 1, duration: 1.1, ease: 'power3.out' }, 4.3)
      .to(foundationSlab.scale, { y: 1, duration: 1.3, ease: 'power2.out' }, 5.1)
      .to(camState, { angle: 1.38, radius: 26, height: 10.5, targetY: 1.2, duration: 3.3, ease: 'sine.inOut' }, 3.2);

    // SCENE 03: Structural Construction (6.5s -> 11.0s)
    tl.call(() => {
      craneGroup.visible = true;
      scaffoldingGroup.visible = true;
      siteDetailsGroup.visible = true;
    }, undefined, 6.5)
      .to(craneGroup.scale, { y: 1, duration: 0.9, ease: 'power3.out' }, 6.5)
      .to(scaffoldMat, { opacity: 0.85, duration: 0.7 }, 6.8)
      .to(craneJibPivot.rotation, { y: Math.PI * 1.15, duration: 4.5, ease: 'sine.inOut' }, 6.8)
      .to(camState, { angle: 2.35, radius: 30, height: 14, targetY: 6.2, duration: 4.5, ease: 'sine.inOut' }, 6.5);

    floorObjects.forEach((fl, idx) => {
      const startAt = 6.7 + idx * 0.75;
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

    // SCENE 04: Architectural Transformation (11.0s -> 14.5s)
    tl.to(scaffoldMat, { opacity: 0, duration: 0.9 }, 11.0)
      .to(craneGroup.position, { y: -24, duration: 1.4, ease: 'power2.in' }, 11.1)
      .call(() => {
        scaffoldingGroup.visible = false;
        siteDetailsGroup.visible = false;
        craneGroup.visible = false;
        roofCrown.visible = true;
        floorObjects.forEach((fl) => {
          fl.facade.visible = true;
          fl.glass.visible = true;
          fl.interiorGlowMesh.visible = true;
        });
      }, undefined, 11.15)
      .to(travertineMat, { opacity: 1, duration: 1.5, ease: 'power2.out' }, 11.2)
      .to(bronzeMat, { opacity: 1, duration: 1.3, ease: 'power2.out' }, 11.5)
      .to(glassMat, { opacity: 0.72, duration: 1.5, ease: 'power2.out' }, 11.7)
      .to(interiorLitMat, { opacity: 0.42, emissiveIntensity: 0.9, duration: 1.6 }, 12.2)
      .to(interiorGlow, { intensity: 38, duration: 1.6 }, 12.2)
      .to(camState, { angle: 3.45, radius: 28, height: 11.5, targetY: 5.8, duration: 3.5, ease: 'sine.inOut' }, 11.0);

    // SCENE 05: Landscape, Pool & Golden-Hour Orbit (14.5s -> 17.8s)
    tl.call(() => {
      landscapeGroup.visible = true;
    }, undefined, 14.5)
      .to(soilMounds.scale, { y: 0.001, duration: 0.7 }, 14.5)
      .to(grassMat, { opacity: 1, duration: 1.1 }, 14.6)
      .to(waterMat, { opacity: 0.88, duration: 1.1 }, 14.8)
      .to(leafMat, { opacity: 1, duration: 1.0 }, 14.8)
      .to(treesGroup.scale, { y: 1, duration: 1.3, ease: 'back.out(1.2)' }, 14.8)
      .to(bollardMat, { opacity: 1, emissiveIntensity: 1.8, duration: 1.2 }, 15.3)
      .to(poolGlow, { intensity: 18, duration: 1.4 }, 15.2)
      .to(camState, { skyMix: 2, duration: 2.8, ease: 'power1.inOut' }, 14.7)
      .to(camState, { angle: 5.55, radius: 29, height: 10.0, targetY: 5.2, duration: 3.3, ease: 'sine.inOut' }, 14.5);

    // SCENE 06: Final Brand Approach & Hold (17.8s -> 20.4s)
    tl.to(camState, {
      angle: 6.22,
      radius: 23.5,
      height: 7.4,
      targetY: 5.4,
      duration: 2.6,
      ease: 'power2.out',
    }, 17.8);

    // ─── RENDER LOOP ───────────────────────────────────────────────────────────
    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const elapsed = clock.getElapsedTime();

      // Gentle water ripple offset
      textures.water.offset.x = elapsed * 0.02;
      textures.water.offset.y = Math.sin(elapsed * 0.4) * 0.015;

      // Sky & Sun interpolation (0=dark -> 1=daylight -> 2=golden-hour)
      if (camState.skyMix <= 1) {
        scene.background = skyDarkColor.clone().lerp(skyDayColor, camState.skyMix);
        (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);
        sunLight.intensity = 0.25 + camState.skyMix * 2.1;
        hemiLight.intensity = 0.1 + camState.skyMix * 0.5;
      } else {
        const tGold = camState.skyMix - 1;
        scene.background = skyDayColor.clone().lerp(skyGoldenColor, tGold);
        (scene.fog as THREE.FogExp2).color.copy(scene.background as THREE.Color);
        sunLight.color.set('#fff2da').lerp(new THREE.Color('#e6aa61'), tGold);
        sunLight.position.set(28 - tGold * 10, 36 - tGold * 24, 22 - tGold * 8);
        sunLight.intensity = 2.35 - tGold * 0.55;
      }

      const subtleBreath = Math.sin(elapsed * 0.45) * 0.18;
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
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(rafId);
      tl.kill();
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
