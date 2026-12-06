'use client';

import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { createStudioTextures, buildStudioEnvironment } from './studioMaterials';
import { createOrganicOliveTree } from './organicFoliage';

export interface FilmStageInfo {
  phaseIndex: number; // 0..6
  progress: number; // 0..1
}

export function StudioConstructionFilm({
  onStageUpdate,
  onFilmComplete,
  onWebGLUnavailable,
}: {
  onStageUpdate: (info: FilmStageInfo) => void;
  onFilmComplete: () => void;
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
        antialias: true,
        powerPreference: 'high-performance',
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
      renderer.setSize(
        container.clientWidth || window.innerWidth,
        container.clientHeight || window.innerHeight,
      );
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.0;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      container.appendChild(renderer.domElement);
    } catch {
      onWebGLUnavailable();
      return;
    }

    const isMobile = window.innerWidth < 768;
    const textures = createStudioTextures();

    // Clean, quiet architectural studio cyclorama (ZERO city skyline, ZERO highways, ZERO desert)
    const scene = new THREE.Scene();
    const dayBg = new THREE.Color('#e6dfd5');
    const lateAfternoonBg = new THREE.Color('#d8cab6');
    const duskBg = new THREE.Color('#191714');
    scene.background = dayBg.clone();
    scene.fog = new THREE.FogExp2('#e6dfd5', 0.011);

    const dayEnv = buildStudioEnvironment(renderer, '#c8d4e0', '#efe8dc', '#8c8376');
    const goldenEnv = buildStudioEnvironment(renderer, '#3c4554', '#dfba8a', '#302922');
    if (dayEnv) scene.environment = dayEnv.texture;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(34, w / h, 0.25, 180);
    camera.position.set(22, 13, 24);
    const camTarget = new THREE.Vector3(0, 1.5, 0);

    // ─── NATURAL ARCHITECTURAL LIGHTING ────────────────────────────────────────
    const hemiLight = new THREE.HemisphereLight('#f8f5ef', '#7a7165', 0.85);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight('#fff5e6', 2.2);
    sunLight.position.set(22, 26, 18);
    sunLight.castShadow = true;
    const sSize = isMobile ? 1024 : 2048;
    sunLight.shadow.mapSize.set(sSize, sSize);
    sunLight.shadow.camera.near = 2;
    sunLight.shadow.camera.far = 85;
    sunLight.shadow.camera.left = -18;
    sunLight.shadow.camera.right = 18;
    sunLight.shadow.camera.top = 18;
    sunLight.shadow.camera.bottom = -18;
    sunLight.shadow.bias = -0.0004;
    sunLight.shadow.normalBias = 0.02;
    scene.add(sunLight);

    // Subtle soft fill bounce from opposite side (like architectural photography reflector)
    const bounceLight = new THREE.DirectionalLight('#dfe7ef', 0.45);
    bounceLight.position.set(-18, 10, -14);
    scene.add(bounceLight);

    // Restrained warm interior architectural lights (turn on gently in Phase 04-06)
    const interiorLight1 = new THREE.PointLight('#ffdca8', 0, 16, 1.6);
    interiorLight1.position.set(-1.5, 2.2, 1.2);
    const interiorLight2 = new THREE.PointLight('#ffdca8', 0, 14, 1.6);
    interiorLight2.position.set(2.2, 5.4, 0.8);
    scene.add(interiorLight1, interiorLight2);

    // ─── PHYSICALLY ACCURATE ARCHITECTURAL MATERIALS ───────────────────────────
    const soilMat = new THREE.MeshStandardMaterial({
      map: textures.soil,
      roughness: 0.94,
      metalness: 0.0,
    });
    const grassMat = new THREE.MeshStandardMaterial({
      map: textures.grass,
      roughness: 0.92,
      metalness: 0.0,
    });
    const concreteMat = new THREE.MeshStandardMaterial({
      map: textures.concrete,
      bumpMap: textures.concreteBump,
      bumpScale: 0.035,
      roughness: 0.84,
      metalness: 0.03,
    });
    const rebarMat = new THREE.MeshStandardMaterial({
      color: '#5a4334',
      roughness: 0.42,
      metalness: 0.85,
    });
    const formworkMat = new THREE.MeshStandardMaterial({
      color: '#73583c',
      roughness: 0.86,
      transparent: true,
      opacity: 0,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      map: textures.travertine,
      bumpMap: textures.travertineBump,
      bumpScale: 0.035,
      roughness: 0.54,
      metalness: 0.02,
      envMapIntensity: 0.65,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: '#201d19',
      roughness: 0.28,
      metalness: 0.86,
      envMapIntensity: 1.25,
    });
    const walnutMat = new THREE.MeshStandardMaterial({
      map: textures.walnut,
      roughness: 0.56,
      metalness: 0.04,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: '#192429',
      roughness: 0.07,
      metalness: 0.72,
      envMapIntensity: 1.8,
      transparent: true,
      opacity: 0.42,
    });
    const interiorLitMat = new THREE.MeshStandardMaterial({
      color: '#d8c2a0',
      emissive: '#eba957',
      emissiveIntensity: 0,
      roughness: 0.75,
    });
    const interiorDarkFloorMat = new THREE.MeshStandardMaterial({
      color: '#342e27',
      roughness: 0.68,
      metalness: 0.05,
    });
    const waterMat = new THREE.MeshStandardMaterial({
      color: '#1e3c40',
      normalMap: textures.waterNormal,
      normalScale: new THREE.Vector2(0.055, 0.055),
      roughness: 0.04,
      metalness: 0.48,
      envMapIntensity: 1.85,
    });
    const trunkMat = new THREE.MeshStandardMaterial({
      color: '#524436',
      roughness: 0.92,
    });
    const leafMat = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      roughness: 0.78,
      side: THREE.DoubleSide,
    });

    // ─── CLEAN QUIET ARCHITECTURAL GROUND (WITH EXCAVATION OPENING) ───────────
    const lawnShape = new THREE.Shape();
    lawnShape.absarc(0, 0, 95, 0, Math.PI * 2, false);
    const pitHole = new THREE.Path();
    pitHole.moveTo(-7.2, -5.2);
    pitHole.lineTo(7.2, -5.2);
    pitHole.lineTo(7.2, 5.2);
    pitHole.lineTo(-7.2, 5.2);
    pitHole.closePath();
    lawnShape.holes.push(pitHole);
    const lawnGeo = new THREE.ShapeGeometry(lawnShape, 48);
    // Remap ShapeGeometry UVs so world-space grass tiling matches neatly
    const lawnPos = lawnGeo.attributes.position;
    const lawnUvs = new Float32Array(lawnPos.count * 2);
    for (let i = 0; i < lawnPos.count; i++) {
      lawnUvs[i * 2] = (lawnPos.getX(i) + 95) / 190;
      lawnUvs[i * 2 + 1] = (lawnPos.getY(i) + 95) / 190;
    }
    lawnGeo.setAttribute('uv', new THREE.BufferAttribute(lawnUvs, 2));
    const outerLawn = new THREE.Mesh(lawnGeo, grassMat);
    outerLawn.rotation.x = -Math.PI / 2;
    outerLawn.position.y = -0.02;
    outerLawn.receiveShadow = true;
    scene.add(outerLawn);

    // Phase 01: Clean empty construction plot pad + subtle surveyor lines
    const plotPad = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.12, 10.4), soilMat);
    plotPad.position.set(0, -0.03, 0);
    plotPad.receiveShadow = true;
    scene.add(plotPad);

    const surveyLines = new THREE.Group();
    const lineMat = new THREE.MeshBasicMaterial({ color: '#b69a62', transparent: true, opacity: 0.85 });
    [
      [14.2, 0.02, 0.05, 0, 0.04, -5.2],
      [14.2, 0.02, 0.05, 0, 0.04, 5.2],
      [0.05, 0.02, 10.4, -7.1, 0.04, 0],
      [0.05, 0.02, 10.4, 7.1, 0.04, 0],
    ].forEach(([lw, lh, ld, lx, ly, lz]) => {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(lw, lh, ld), lineMat);
      bar.position.set(lx, ly, lz);
      surveyLines.add(bar);
    });
    scene.add(surveyLines);

    // ─── PHASE 02: EXCAVATION, REBAR GRID, FORMWORK & FOUNDATION SLAB ──────────
    const foundationGroup = new THREE.Group();
    scene.add(foundationGroup);

    const pitFloor = new THREE.Mesh(new THREE.BoxGeometry(14.4, 0.15, 10.6), soilMat);
    pitFloor.position.set(0, -0.95, 0);
    pitFloor.receiveShadow = true;
    foundationGroup.add(pitFloor);

    // Concrete retaining edges
    [
      [14.8, 1.0, 0.35, 0, -0.45, -5.4],
      [14.8, 1.0, 0.35, 0, -0.45, 5.4],
      [0.35, 1.0, 11.1, -7.4, -0.45, 0],
      [0.35, 1.0, 11.1, 7.4, -0.45, 0],
    ].forEach(([w0, h0, d0, x0, y0, z0]) => {
      const wMesh = new THREE.Mesh(new THREE.BoxGeometry(w0, h0, d0), concreteMat);
      wMesh.position.set(x0, y0, z0);
      wMesh.receiveShadow = true;
      foundationGroup.add(wMesh);
    });
    foundationGroup.position.y = -1.2;
    foundationGroup.visible = false;

    // Steel Rebar Reinforcement Mat (sits cleanly above pit floor before pour)
    const rebarGroup = new THREE.Group();
    for (let x = -6.4; x <= 6.4; x += 0.65) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 9.6, 6), rebarMat);
      bar.rotation.x = Math.PI / 2;
      bar.position.set(x, -0.68, 0);
      rebarGroup.add(bar);
    }
    for (let z = -4.6; z <= 4.6; z += 0.65) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 13.0, 6), rebarMat);
      bar.rotation.z = Math.PI / 2;
      bar.position.set(0, -0.63, z);
      rebarGroup.add(bar);
    }
    rebarGroup.scale.set(0.01, 1, 0.01);
    rebarGroup.visible = false;
    scene.add(rebarGroup);

    // Timber Perimeter Formwork
    const formworkGroup = new THREE.Group();
    [
      [13.6, 0.85, 0.14, 0, -0.42, 4.9],
      [13.6, 0.85, 0.14, 0, -0.42, -4.9],
      [0.14, 0.85, 9.8, -6.8, -0.42, 0],
      [0.14, 0.85, 9.8, 6.8, -0.42, 0],
    ].forEach(([fw, fh, fd, fx, fy, fz]) => {
      const board = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, fd), formworkMat);
      board.position.set(fx, fy, fz);
      formworkGroup.add(board);
    });
    formworkGroup.visible = false;
    scene.add(formworkGroup);

    // Poured Foundation Slab (anchored at bottom y = -0.88 so pour rises cleanly over rebar)
    const fSlabGeo = new THREE.BoxGeometry(14.0, 0.94, 10.2);
    fSlabGeo.translate(0, 0.47, 0);
    const foundationSlab = new THREE.Mesh(fSlabGeo, concreteMat);
    foundationSlab.position.set(0, -0.88, 0);
    foundationSlab.castShadow = true;
    foundationSlab.receiveShadow = true;
    foundationSlab.scale.set(1, 0.001, 1);
    foundationSlab.visible = false;
    scene.add(foundationSlab);

    // ─── ONE CONSISTENT ARCHITECTURAL MASTERPIECE (3-LEVEL CONTEMPORARY RESIDENCE)
    const buildingGroup = new THREE.Group();
    scene.add(buildingGroup);

    // Define 3 balanced, buildable architectural levels
    const levelConfigs = [
      { w: 13.2, d: 8.6, x: 0, y: 0.06, h: 3.3, z: -0.4, cantileverZ: 1.1 },
      { w: 12.6, d: 8.0, x: -0.4, y: 3.36, h: 3.1, z: -0.1, cantileverZ: 1.5 },
      { w: 8.8, d: 6.4, x: 1.1, y: 6.46, h: 2.9, z: -0.6, cantileverZ: 1.2 },
    ];

    interface LevelParts {
      columns: THREE.Group;
      beams: THREE.Group;
      slab: THREE.Mesh;
      stairs: THREE.Group;
      stoneCladding: THREE.Group;
      glazing: THREE.Group;
      balcony: THREE.Group;
      interior: THREE.Group;
    }

    const levels: LevelParts[] = [];

    levelConfigs.forEach((cfg, idx) => {
      // 1. Concrete Columns (anchored at exact base cfg.y so scale.y grows UPWARD cleanly)
      const columns = new THREE.Group();
      columns.position.set(0, cfg.y, 0);
      const colXs = [-cfg.w / 2 + 0.35, -cfg.w / 6, cfg.w / 6, cfg.w / 2 - 0.35];
      const colZs = [-cfg.d / 2 + 0.35, cfg.d / 2 - 0.35];
      colXs.forEach((cx) => {
        colZs.forEach((cz) => {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.34, cfg.h, 0.34), concreteMat);
          col.position.set(cfg.x + cx, cfg.h / 2, cfg.z + cz);
          col.castShadow = true;
          col.receiveShadow = true;
          columns.add(col);
        });
      });
      columns.scale.set(1, 0.001, 1);
      columns.visible = false;
      buildingGroup.add(columns);

      // 2. Structural Concrete Beams
      const beams = new THREE.Group();
      const bF = new THREE.Mesh(new THREE.BoxGeometry(cfg.w, 0.28, 0.32), concreteMat);
      bF.position.set(cfg.x, cfg.y + cfg.h - 0.14, cfg.z + cfg.d / 2 - 0.35);
      const bB = bF.clone();
      bB.position.z = cfg.z - cfg.d / 2 + 0.35;
      beams.add(bF, bB);
      beams.scale.set(0.001, 1, 1);
      beams.visible = false;
      buildingGroup.add(beams);

      // 3. Structural Floor/Roof Slab
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + 0.8, 0.28, cfg.d + cfg.cantileverZ),
        concreteMat,
      );
      slab.position.set(cfg.x, cfg.y + cfg.h, cfg.z + cfg.cantileverZ * 0.35);
      slab.castShadow = true;
      slab.receiveShadow = true;
      slab.scale.set(0.001, 1, 0.001);
      slab.visible = false;
      buildingGroup.add(slab);

      // 4. Architectural Core Staircase with structural stringer
      const stairs = new THREE.Group();
      if (idx < 2) {
        for (let s = 0; s < 8; s++) {
          const step = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.14, 0.36), concreteMat);
          step.position.set(
            -1.4 + idx * 0.5,
            cfg.y + 0.2 + s * (cfg.h / 8.2),
            cfg.z - 0.8 + s * 0.32,
          );
          step.castShadow = true;
          stairs.add(step);
        }
        const stringer = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 3.6), concreteMat);
        stringer.position.set(-1.4 + idx * 0.5, cfg.y + cfg.h * 0.48, cfg.z + 0.32);
        stringer.rotation.x = -Math.atan2(cfg.h * 0.88, 2.6);
        stringer.castShadow = true;
        stairs.add(stringer);
      }
      stairs.visible = false;
      buildingGroup.add(stairs);

      // 5. Phase 04: Honed Limestone Cladding + Walnut Soffits + Metal Coping (anchored at cfg.y)
      const stoneCladding = new THREE.Group();
      stoneCladding.position.set(0, cfg.y, 0);
      // Left & Right Stone Wing Walls
      const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, cfg.h, cfg.d * 0.78), stoneMat);
      leftWall.position.set(cfg.x - cfg.w / 2 + 0.15, cfg.h / 2, cfg.z - 0.15);
      leftWall.castShadow = true;
      leftWall.receiveShadow = true;

      const rightWall = leftWall.clone();
      rightWall.position.x = cfg.x + cfg.w / 2 - 0.15;

      // Solid Rear Architectural Stone Wall
      const rearWall = new THREE.Mesh(new THREE.BoxGeometry(cfg.w * 0.72, cfg.h, 0.42), stoneMat);
      rearWall.position.set(cfg.x - cfg.w * 0.08, cfg.h / 2, cfg.z - cfg.d / 2 + 0.2);
      rearWall.castShadow = true;

      // Limestone Fascia Band + Walnut Timber Soffit underneath cantilever
      const fascia = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + 0.92, 0.34, cfg.d + cfg.cantileverZ + 0.14),
        stoneMat,
      );
      fascia.position.set(cfg.x, cfg.h, cfg.z + cfg.cantileverZ * 0.35);
      fascia.castShadow = true;

      const soffit = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + 0.72, 0.06, cfg.d + cfg.cantileverZ - 0.05),
        walnutMat,
      );
      soffit.position.set(cfg.x, cfg.h - 0.18, cfg.z + cfg.cantileverZ * 0.35);

      // Dark bronze coping trim
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w + 0.96, 0.05, cfg.d + cfg.cantileverZ + 0.18),
        metalMat,
      );
      trim.position.set(cfg.x, cfg.h + 0.18, cfg.z + cfg.cantileverZ * 0.35);

      stoneCladding.add(leftWall, rightWall, rearWall, fascia, soffit, trim);
      stoneCladding.scale.set(1, 0.001, 1);
      stoneCladding.visible = false;
      buildingGroup.add(stoneCladding);

      // 6. Floor-to-Ceiling Glass Windows & Dark Bronze Mullions
      const glazing = new THREE.Group();
      glazing.position.set(0, cfg.y, 0);
      const glassFront = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w - 0.7, cfg.h - 0.28, 0.07),
        glassMat,
      );
      glassFront.position.set(cfg.x, cfg.h / 2, cfg.z + cfg.d / 2 - 0.22);
      glazing.add(glassFront);

      for (let mx = -cfg.w / 2 + 0.9; mx <= cfg.w / 2 - 0.9; mx += 1.9) {
        const mullion = new THREE.Mesh(
          new THREE.BoxGeometry(0.07, cfg.h - 0.16, 0.14),
          metalMat,
        );
        mullion.position.set(cfg.x + mx, cfg.h / 2, cfg.z + cfg.d / 2 - 0.21);
        glazing.add(mullion);
      }
      glazing.scale.set(1, 0.001, 1);
      glazing.visible = false;
      buildingGroup.add(glazing);

      // 7. Sculptural Balcony Glass Balustrades & Bronze Top Rails
      const balcony = new THREE.Group();
      balcony.position.set(0, cfg.y + cfg.h, 0);
      if (idx < 2) {
        const bZ = cfg.z + cfg.cantileverZ * 0.35 + (cfg.d + cfg.cantileverZ) / 2 - 0.06;
        const bGlass = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.65, 0.9, 0.05), glassMat);
        bGlass.position.set(cfg.x, 0.58, bZ);
        const bRail = new THREE.Mesh(new THREE.BoxGeometry(cfg.w + 0.7, 0.05, 0.09), metalMat);
        bRail.position.set(cfg.x, 1.04, bZ);
        balcony.add(bGlass, bRail);
      }
      balcony.scale.set(1, 0.001, 1);
      balcony.visible = false;
      buildingGroup.add(balcony);

      // 8. Recessed Interior Architecture (Floor + Rear Feature Wall + Ceiling Cove Light)
      const interior = new THREE.Group();
      const innerFloor = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w - 1.0, 0.08, cfg.d - 0.9),
        interiorDarkFloorMat,
      );
      innerFloor.position.set(cfg.x, cfg.y + 0.06, cfg.z - 0.1);
      const innerFeatureWall = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w - 2.2, cfg.h - 0.35, 0.18),
        walnutMat,
      );
      innerFeatureWall.position.set(cfg.x, cfg.y + cfg.h / 2, cfg.z - cfg.d * 0.22);
      const innerCoveCeiling = new THREE.Mesh(
        new THREE.BoxGeometry(cfg.w - 1.4, 0.08, cfg.d * 0.55),
        interiorLitMat,
      );
      innerCoveCeiling.position.set(cfg.x, cfg.y + cfg.h - 0.2, cfg.z);
      interior.add(innerFloor, innerFeatureWall, innerCoveCeiling);
      interior.visible = false;
      buildingGroup.add(interior);

      levels.push({
        columns,
        beams,
        slab,
        stairs,
        stoneCladding,
        glazing,
        balcony,
        interior,
      });
    });

    // Sculptural Double-Height Entrance Canopy + Bronze Pivot Door
    const entranceGroup = new THREE.Group();
    const entranceCanopy = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 2.4), stoneMat);
    entranceCanopy.position.set(-2.2, 3.25, 4.9);
    entranceCanopy.castShadow = true;
    const pivotDoor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.9, 0.12), walnutMat);
    pivotDoor.position.set(-2.2, 1.55, 3.94);
    const doorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.75, 3.0, 0.14), metalMat);
    doorFrame.position.set(-2.2, 1.55, 3.88);
    entranceGroup.add(entranceCanopy, pivotDoor, doorFrame);
    entranceGroup.visible = false;
    buildingGroup.add(entranceGroup);

    // ─── PHASE 05: NATURAL LANDSCAPING, STONE WALKWAY, REFLECTING POOL & TREES
    const environmentGroup = new THREE.Group();
    scene.add(environmentGroup);

    // Natural limestone terrace & stepping walkway to entrance
    const terrace = new THREE.Mesh(new THREE.BoxGeometry(15.2, 0.18, 11.8), stoneMat);
    terrace.position.set(0, 0.08, 0.4);
    terrace.receiveShadow = true;
    environmentGroup.add(terrace);

    [5.8, 7.2, 8.6, 10.0].forEach((wz) => {
      const paver = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.1, 1.05), stoneMat);
      paver.position.set(-2.2, 0.04, wz);
      paver.receiveShadow = true;
      environmentGroup.add(paver);
    });

    // Calm Architectural Reflecting Pool beside entrance walkway
    const poolEdge = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.22, 3.8), stoneMat);
    poolEdge.position.set(3.2, 0.11, 5.4);
    const poolWater = new THREE.Mesh(new THREE.BoxGeometry(5.9, 0.24, 3.3), waterMat);
    poolWater.position.set(3.2, 0.13, 5.4);
    environmentGroup.add(poolEdge, poolWater);

    // Irregularly spaced, non-duplicated organic olive trees
    const treesGroup = new THREE.Group();
    const treePlacements: { x: number; z: number; seed: number; scale: number }[] = [
      { x: -9.4, z: 3.6, seed: 101, scale: 1.15 },
      { x: -8.2, z: -4.2, seed: 237, scale: 0.92 },
      { x: 9.2, z: 2.1, seed: 419, scale: 1.08 },
      { x: 8.6, z: -5.4, seed: 613, scale: 1.25 },
    ];
    treePlacements.forEach((tp) => {
      const tree = createOrganicOliveTree({
        seed: tp.seed,
        heightScale: tp.scale,
        trunkMat,
        leafMat,
      });
      tree.position.set(tp.x, 0, tp.z);
      treesGroup.add(tree);
    });
    treesGroup.scale.set(1, 0.01, 1);
    environmentGroup.add(treesGroup);
    environmentGroup.visible = false;

    // Clamp per-frame delta on lag spikes so no construction phase is ever skipped on slower GPUs
    gsap.ticker.lagSmoothing(250, 120);

    // ─── GSAP 7-PHASE CONTINUOUS CHOREOGRAPHY (~21.2s) ─────────────────────────
    const camState = {
      angle: 0.65,
      radius: 28,
      height: 14,
      targetX: 0,
      targetY: 0.8,
      targetZ: 0,
      lateAfternoonMix: 0,
      duskDarkMix: 0,
    };

    const tl = gsap.timeline({
      paused: true,
      onUpdate: () => {
        const p = tl.progress();
        let phase = 0;
        if (p < 0.13) phase = 0;
        else if (p < 0.29) phase = 1;
        else if (p < 0.48) phase = 2;
        else if (p < 0.66) phase = 3;
        else if (p < 0.81) phase = 4;
        else if (p < 0.92) phase = 5;
        else phase = 6;
        onStageUpdate({ phaseIndex: phase, progress: p });
      },
      onComplete: () => {
        onFilmComplete();
      },
    });

    // PHASE 01 — THE VISION (0.0 -> 2.7s): Slow aerial push-in on clean empty plot
    tl.to(camState, {
      angle: 0.78,
      radius: 21.5,
      height: 8.8,
      targetY: 0.6,
      duration: 2.7,
      ease: 'power1.inOut',
    }, 0);

    // PHASE 02 — THE FOUNDATION (2.7 -> 6.1s): Excavation, Rebar Grid, Formwork, Concrete Slab
    tl.call(() => {
      surveyLines.visible = false;
      foundationGroup.visible = true;
      rebarGroup.visible = true;
      formworkGroup.visible = true;
    }, undefined, 2.7)
      .to(plotPad.position, { y: -1.4, duration: 0.85, ease: 'power2.inOut' }, 2.7)
      .to(foundationGroup.position, { y: 0, duration: 0.85, ease: 'power2.out' }, 2.75)
      .to(rebarGroup.scale, { x: 1, z: 1, duration: 0.95, ease: 'power2.out' }, 3.1)
      .to(formworkMat, { opacity: 1, duration: 0.65 }, 3.45)
      .call(() => {
        foundationSlab.visible = true;
      }, undefined, 4.55)
      .to(foundationSlab.scale, { y: 1, duration: 1.15, ease: 'power2.out' }, 4.55)
      .to(formworkMat, { opacity: 0, duration: 0.5 }, 5.55)
      .to(camState, {
        angle: 1.18,
        radius: 17.5,
        height: 4.8,
        targetY: 0.8,
        duration: 3.4,
        ease: 'sine.inOut',
      }, 2.7);

    // PHASE 03 — THE STRUCTURE (6.1 -> 10.1s): Progressive Floor-by-Floor Concrete Frame
    tl.call(() => {
      formworkGroup.visible = false;
    }, undefined, 6.1)
      .to(camState, {
        angle: 0.42,
        radius: 24.5,
        height: 8.2,
        targetY: 4.2,
        duration: 4.0,
        ease: 'sine.inOut',
      }, 6.1);

    levels.forEach((lv, idx) => {
      const tStart = 6.2 + idx * 1.15;
      tl.call(() => {
        lv.columns.visible = true;
        lv.beams.visible = true;
        lv.slab.visible = true;
        lv.stairs.visible = true;
      }, undefined, tStart)
        .to(lv.columns.scale, { y: 1, duration: 0.45, ease: 'power2.out' }, tStart)
        .to(lv.beams.scale, { x: 1, duration: 0.35, ease: 'power2.out' }, tStart + 0.22)
        .to(lv.slab.scale, { x: 1, z: 1, duration: 0.48, ease: 'power2.out' }, tStart + 0.36);
    });

    // PHASE 04 — THE ARCHITECTURE (10.1 -> 13.9s): Limestone, Bronze, Glazing & Balconies
    tl.call(() => {
      entranceGroup.visible = true;
      levels.forEach((lv) => {
        lv.stoneCladding.visible = true;
        lv.glazing.visible = true;
        lv.balcony.visible = true;
        lv.interior.visible = true;
      });
    }, undefined, 10.1);
    levels.forEach((lv, idx) => {
      const tClad = 10.15 + idx * 0.45;
      tl.to(lv.stoneCladding.scale, { y: 1, duration: 0.7, ease: 'power2.out' }, tClad)
        .to(lv.glazing.scale, { y: 1, duration: 0.65, ease: 'power2.out' }, tClad + 0.25)
        .to(lv.balcony.scale, { y: 1, duration: 0.55, ease: 'power2.out' }, tClad + 0.45);
    });
    tl.to(interiorLitMat, { emissiveIntensity: 0.85, duration: 1.4 }, 11.4)
      .to(interiorLight1, { intensity: 18, duration: 1.4 }, 11.4)
      .to(interiorLight2, { intensity: 16, duration: 1.4 }, 11.5)
      .to(camState, {
        angle: -0.42,
        radius: 22.5,
        height: 6.4,
        targetY: 4.0,
        duration: 3.8,
        ease: 'sine.inOut',
      }, 10.1);

    // PHASE 05 — THE LIVING ENVIRONMENT (13.9 -> 17.0s): Natural Trees, Walkways & Reflecting Pool
    tl.call(() => {
      environmentGroup.visible = true;
    }, undefined, 13.9)
      .to(treesGroup.scale, { y: 1, duration: 1.4, ease: 'power2.out' }, 14.0)
      .to(camState, {
        lateAfternoonMix: 1.0,
        duration: 2.8,
        ease: 'power1.inOut',
        onComplete: () => {
          if (goldenEnv) scene.environment = goldenEnv.texture;
        },
      }, 14.2)
      .to(camState, {
        angle: 0.35,
        radius: 23.0,
        height: 5.0,
        targetY: 3.6,
        duration: 3.1,
        ease: 'sine.inOut',
      }, 13.9);

    // PHASE 06 — THE MASTERPIECE (17.0 -> 19.3s): Full Hero Architectural Reveal
    tl.to(camState, {
      angle: 0.28,
      radius: 26.8,
      height: 5.0,
      targetY: 4.1,
      duration: 2.3,
      ease: 'power2.out',
    }, 17.0);

    // PHASE 07 — ESTORA BRAND COMPOSITION (19.3 -> 21.2s): Iconic Silhouetted Dusk Pull-Back
    tl.to(camState, {
      duskDarkMix: 1.0,
      angle: 0.16,
      radius: 28.5,
      height: 4.4,
      targetY: 4.2,
      duration: 1.9,
      ease: 'power2.inOut',
    }, 19.3);

    // ─── RENDER LOOP ───────────────────────────────────────────────────────────
    let rafId = 0;
    let warmupFrames = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      // Warm up WebGL shader pipelines for 2 frames before starting the timeline at exact 0.00s
      if (warmupFrames < 2) {
        warmupFrames += 1;
        if (warmupFrames === 2) {
          tl.play(0);
        }
      }
      const elapsed = clock.getElapsedTime();

      textures.waterNormal.offset.x = elapsed * 0.015;
      textures.waterNormal.offset.y = Math.sin(elapsed * 0.35) * 0.01;

      const bgCol = dayBg
        .clone()
        .lerp(lateAfternoonBg, camState.lateAfternoonMix)
        .lerp(duskBg, camState.duskDarkMix * 0.85);
      scene.background = bgCol;
      (scene.fog as THREE.FogExp2).color.copy(bgCol);

      // Soft natural daylight -> warm late-afternoon architectural sunlight
      sunLight.color
        .set('#fff5e6')
        .lerp(new THREE.Color('#f2c894'), camState.lateAfternoonMix);
      sunLight.intensity =
        (2.2 - camState.lateAfternoonMix * 0.35) * (1 - camState.duskDarkMix * 0.72);
      sunLight.position.set(
        22 - camState.lateAfternoonMix * 8,
        26 - camState.lateAfternoonMix * 12,
        18,
      );
      hemiLight.intensity =
        (0.85 - camState.lateAfternoonMix * 0.15) * (1 - camState.duskDarkMix * 0.65);

      const floatY = Math.sin(elapsed * 0.4) * 0.08;
      camera.position.set(
        Math.sin(camState.angle) * camState.radius,
        camState.height + floatY,
        Math.cos(camState.angle) * camState.radius,
      );
      camTarget.set(camState.targetX, camState.targetY, camState.targetZ);
      camera.lookAt(camTarget);

      renderer.render(scene, camera);
    };
    animate();

    const handleResize = () => {
      if (!container) return;
      const nw = container.clientWidth || window.innerWidth;
      const nh = container.clientHeight || window.innerHeight;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(rafId);
      tl.kill();
      dayEnv?.dispose();
      goldenEnv?.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) {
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
  }, [onStageUpdate, onFilmComplete, onWebGLUnavailable]);

  return <div ref={mountRef} className="absolute inset-0 w-full h-full" />;
}
