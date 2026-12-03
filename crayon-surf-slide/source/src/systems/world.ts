import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { BOARDS } from '../boards';
import { BoardId } from '../types';
import { PostFXPipeline } from './postfx';
import { EndlessWaveMesh, PLAYABLE_MAX_X, PLAYABLE_MIN_X, sampleWave } from './wave';

export interface WorldEntity {
  id: number;
  kind: 'ring' | 'star' | 'buoy' | 'whirlpool';
  x: number;
  z: number; // relative to surfer (spawns around -130, moves toward +14)
  radius: number;
  pullRadius?: number;
  triggered: boolean;
  mesh: THREE.Object3D;
  phase: number;
}

interface ShoreProp {
  mesh: THREE.Object3D;
  x: number;
  z: number;
}

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

export class SurfWorld {
  public readonly scene = new THREE.Scene();
  public readonly camera: THREE.PerspectiveCamera;
  public readonly renderer: THREE.WebGLRenderer;
  public readonly postfx: PostFXPipeline;

  private waveMesh!: EndlessWaveMesh;
  private sunLight!: THREE.DirectionalLight;

  private playerRoot = new THREE.Group();
  private boardMount = new THREE.Group();
  private surferMount = new THREE.Group();
  private surferRig: {
    torso?: THREE.Object3D;
    head?: THREE.Object3D;
    armL?: THREE.Object3D;
    armR?: THREE.Object3D;
    legL?: THREE.Object3D;
    legR?: THREE.Object3D;
  } = {};

  private boardTemplates = new Map<BoardId, THREE.Object3D>();
  private currentBoardMesh: THREE.Object3D | null = null;
  private buoyTemplate: THREE.Object3D | null = null;
  private ringTemplate: THREE.Object3D | null = null;
  private starTemplate: THREE.Object3D | null = null;
  private whirlpoolTex!: THREE.Texture;

  public entities: WorldEntity[] = [];
  private nextEntityId = 1;
  private shoreProps: ShoreProp[] = [];

  // Particle system for water spray & pickup sparkles
  private readonly maxParticles = 260;
  private particles: Particle[] = [];
  private particleGeo!: THREE.BufferGeometry;
  private particlePoints!: THREE.Points;

  private contextLost = false;
  private currentBoardId: BoardId = 'shortboard';
  private cameraPos = new THREE.Vector3(0, 5.5, 11);
  private cameraLook = new THREE.Vector3(0, 2.5, -14);

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const w = canvas.clientWidth || window.innerWidth || 1280;
    const h = canvas.clientHeight || window.innerHeight || 720;
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.2, 260);

    this.scene.background = new THREE.Color(0x9be0ff);
    this.scene.fog = new THREE.Fog(0xb6e8ff, 58, 155);

    this.postfx = new PostFXPipeline(this.renderer, this.scene, this.camera);
    this.resize(w, h);

    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.contextLost = true;
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.contextLost = false;
    });

    this.setupLighting();
    this.setupParticles();
  }

  private setupLighting(): void {
    const hemi = new THREE.HemisphereLight(0xfffbe8, 0x3b9ce0, 1.55);
    this.scene.add(hemi);

    this.sunLight = new THREE.DirectionalLight(0xfff4d6, 2.45);
    this.sunLight.position.set(-18, 28, 16);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 90;
    const d = 22;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0008;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
  }

  private setupParticles(): void {
    this.particleGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(this.maxParticles * 3);
    const colors = new Float32Array(this.maxParticles * 3);
    this.particleGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.particleGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.34,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
    });
    this.particlePoints = new THREE.Points(this.particleGeo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
  }

  public async loadAssets(): Promise<void> {
    const texLoader = new THREE.TextureLoader();
    const gltfLoader = new GLTFLoader();

    const loadTex = (url: string, srgb = true) =>
      new Promise<THREE.Texture>((resolve, reject) => {
        texLoader.load(
          url,
          (t) => {
            if (srgb) t.colorSpace = THREE.SRGBColorSpace;
            resolve(t);
          },
          undefined,
          reject
        );
      });

    const [
      waveTex,
      foamTex,
      skyTex,
      sandTex,
      whirlpoolTex,
      surferRedTex,
      surferFaceTex,
      boardShortTex,
      boardFishTex,
      boardLongTex,
      buoyTex,
      goldTex,
      surferGltf,
      shortGltf,
      fishGltf,
      longGltf,
      buoyGltf,
      ringGltf,
      starGltf,
    ] = await Promise.all([
      loadTex('assets/textures/wave_crayon.png'),
      loadTex('assets/textures/foam_crayon.png'),
      loadTex('assets/textures/sky_crayon.png'),
      loadTex('assets/textures/sand_crayon.png'),
      loadTex('assets/textures/whirlpool_crayon.png'),
      loadTex('assets/textures/surfer_red_crayon.png'),
      loadTex('assets/textures/surfer_face_crayon.png'),
      loadTex('assets/textures/board_short_crayon.png'),
      loadTex('assets/textures/board_fish_crayon.png'),
      loadTex('assets/textures/board_long_crayon.png'),
      loadTex('assets/textures/buoy_crayon.png'),
      loadTex('assets/textures/gold_crayon.png'),
      gltfLoader.loadAsync('assets/models/surfer.glb'),
      gltfLoader.loadAsync('assets/models/board_shortboard.glb'),
      gltfLoader.loadAsync('assets/models/board_fish.glb'),
      gltfLoader.loadAsync('assets/models/board_longboard.glb'),
      gltfLoader.loadAsync('assets/models/buoy.glb'),
      gltfLoader.loadAsync('assets/models/boost_ring.glb'),
      gltfLoader.loadAsync('assets/models/star_pickup.glb'),
    ]);

    this.whirlpoolTex = whirlpoolTex;
    this.whirlpoolTex.center.set(0.5, 0.5);
    surferFaceTex.flipY = false;

    // 1. Sky Dome + Crayon Sun
    const skyGeo = new THREE.SphereGeometry(195, 24, 14);
    const skyMat = new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(skyDome);

    const sunGeo = new THREE.CircleGeometry(10, 24);
    const sunMat = new THREE.MeshBasicMaterial({ color: 0xffe042, fog: false });
    const sun = new THREE.Mesh(sunGeo, sunMat);
    sun.position.set(-48, 42, -135);
    this.scene.add(sun);

    // 2. Endless Curling Wave
    this.waveMesh = new EndlessWaveMesh(waveTex, foamTex);
    this.scene.add(this.waveMesh.group);

    // 3. Distant Sandy Crayon Beach Strip on Left (-X)
    sandTex.wrapS = THREE.RepeatWrapping;
    sandTex.wrapT = THREE.RepeatWrapping;
    sandTex.repeat.set(2.4, 16);
    const shoreGeo = new THREE.PlaneGeometry(28, 190);
    shoreGeo.rotateX(-Math.PI / 2);
    const shoreMat = new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.9 });
    const shore = new THREE.Mesh(shoreGeo, shoreMat);
    shore.position.set(-26.5, -0.32, -68);
    this.scene.add(shore);

    this.populateShoreProps();

    // 4. Player Root + Surfer + Boards
    this.scene.add(this.playerRoot);
    this.playerRoot.add(this.boardMount);
    this.playerRoot.add(this.surferMount);

    const applyCrayonTextures = (root: THREE.Object3D, tex: THREE.Texture, headTex?: THREE.Texture) => {
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          if (m.name.includes('Outline')) return;
          m.castShadow = true;
          m.receiveShadow = true;
          const useTex = headTex && m.name === 'Head' ? headTex : tex;
          if (!m.name.startsWith('Fin')) {
            m.material = new THREE.MeshStandardMaterial({
              map: useTex,
              roughness: 0.72,
              metalness: 0.02,
            });
          }
        }
      });
    };

    applyCrayonTextures(surferGltf.scene, surferRedTex, surferFaceTex);
    this.surferMount.add(surferGltf.scene);
    this.surferRig = {
      torso: surferGltf.scene.getObjectByName('TorsoPivot'),
      head: surferGltf.scene.getObjectByName('HeadPivot'),
      armL: surferGltf.scene.getObjectByName('ArmLPivot'),
      armR: surferGltf.scene.getObjectByName('ArmRPivot'),
      legL: surferGltf.scene.getObjectByName('LegLPivot'),
      legR: surferGltf.scene.getObjectByName('LegRPivot'),
    };
    this.surferMount.position.y = 0.08;

    applyCrayonTextures(shortGltf.scene, boardShortTex);
    applyCrayonTextures(fishGltf.scene, boardFishTex);
    applyCrayonTextures(longGltf.scene, boardLongTex);
    this.boardTemplates.set('shortboard', shortGltf.scene);
    this.boardTemplates.set('fish', fishGltf.scene);
    this.boardTemplates.set('longboard', longGltf.scene);

    this.setBoardModel(this.currentBoardId);

    applyCrayonTextures(buoyGltf.scene, buoyTex);
    this.buoyTemplate = buoyGltf.scene;
    this.buoyTemplate.scale.setScalar(1.15);

    applyCrayonTextures(ringGltf.scene, goldTex);
    this.ringTemplate = ringGltf.scene;
    this.ringTemplate.scale.setScalar(1.12);

    applyCrayonTextures(starGltf.scene, goldTex);
    this.starTemplate = starGltf.scene;
    this.starTemplate.scale.setScalar(1.25);
  }

  private populateShoreProps(): void {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0xb67238, roughness: 0.9 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x3eb858, roughness: 0.85, side: THREE.DoubleSide });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xe84438, roughness: 0.8 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xffd13b, roughness: 0.8 });

    for (let i = 0; i < 12; i++) {
      const z = -150 + i * 15;
      const g = new THREE.Group();
      if (i % 2 === 0) {
        // Stylized crayon palm tree
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.44, 5.2, 8), trunkMat);
        trunk.position.y = 2.6;
        trunk.rotation.z = -0.14;
        g.add(trunk);
        for (let k = 0; k < 5; k++) {
          const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.5, 4), leafMat);
          leaf.position.set(0.35, 5.1, 0);
          leaf.rotation.z = Math.PI * 0.62;
          leaf.rotation.y = (k / 5) * Math.PI * 2;
          g.add(leaf);
        }
      } else {
        // Crayon beach umbrella
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 2.8, 8), yellowMat);
        pole.position.y = 1.4;
        g.add(pole);
        const top = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.9, 8), i % 4 === 1 ? redMat : yellowMat);
        top.position.y = 2.7;
        g.add(top);
      }
      const x = -19 - (i % 3) * 3.5;
      g.position.set(x, -0.3, z);
      this.scene.add(g);
      this.shoreProps.push({ mesh: g, x, z });
    }
  }

  public setBoardModel(boardId: BoardId): void {
    this.currentBoardId = boardId;
    if (this.currentBoardMesh) {
      this.boardMount.remove(this.currentBoardMesh);
      this.currentBoardMesh = null;
    }
    const tpl = this.boardTemplates.get(boardId);
    if (tpl) {
      this.currentBoardMesh = tpl.clone();
      this.boardMount.add(this.currentBoardMesh);
    }
  }

  public clearEntities(): void {
    for (const ent of this.entities) {
      this.scene.remove(ent.mesh);
    }
    this.entities = [];
  }

  public spawnEntity(kind: WorldEntity['kind'], x: number, z: number): void {
    let mesh: THREE.Object3D | null = null;
    let radius = 1.0;
    let pullRadius: number | undefined;

    if (kind === 'buoy' && this.buoyTemplate) {
      mesh = this.buoyTemplate.clone();
      radius = 1.05;
    } else if (kind === 'ring' && this.ringTemplate) {
      mesh = this.ringTemplate.clone();
      radius = 2.05;
    } else if (kind === 'star' && this.starTemplate) {
      mesh = this.starTemplate.clone();
      radius = 1.25;
    } else if (kind === 'whirlpool') {
      // Subdivided disc plane that hugs the curved crayon wave surface!
      const geo = new THREE.PlaneGeometry(7.2, 7.2, 10, 10);
      geo.rotateX(-Math.PI / 2);
      const mat = new THREE.MeshBasicMaterial({
        map: this.whirlpoolTex,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
      });
      mesh = new THREE.Mesh(geo, mat);
      radius = 1.05;     // inner capture eye
      pullRadius = 4.65; // outer suction zone
    }

    if (!mesh) return;
    this.scene.add(mesh);
    this.entities.push({
      id: this.nextEntityId++,
      kind,
      x,
      z,
      radius,
      pullRadius,
      triggered: false,
      mesh,
      phase: Math.random() * Math.PI * 2,
    });
  }

  public emitSpray(x: number, y: number, z: number, count: number, colorType: 'water' | 'gold' | 'wipeout'): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const spd = colorType === 'wipeout' ? 3 + Math.random() * 8 : 1.5 + Math.random() * 4.5;
      let r = 0.92;
      let g = 0.98;
      let b = 1.0;
      if (colorType === 'water' && Math.random() < 0.45) {
        r = 0.32; g = 0.78; b = 1.0;
      } else if (colorType === 'gold') {
        r = 1.0; g = 0.84; b = 0.22;
      }
      this.particles.push({
        x: x + (Math.random() - 0.5) * 0.5,
        y: y + 0.15 + Math.random() * 0.3,
        z: z + 0.5 + (Math.random() - 0.5) * 0.5,
        vx: Math.cos(angle) * spd * 0.6,
        vy: 1.8 + Math.random() * (colorType === 'wipeout' ? 6.5 : 3.2),
        vz: 2.5 + Math.random() * 5.0,
        life: 0,
        maxLife: colorType === 'wipeout' ? 0.85 : 0.48,
        r,
        g,
        b,
      });
    }
  }

  public updateVisuals(params: {
    dt: number;
    time: number;
    worldDist: number;
    speed: number;
    playerX: number;
    playerVx: number;
    lean: number;
    boostIntensity: number;
    inWhirlpool: boolean;
    invulnTimer: number;
    isTitle: boolean;
    isGameOver: boolean;
    wipeoutSpin: number;
  }): void {
    const {
      dt,
      time,
      worldDist,
      speed,
      playerX,
      lean,
      boostIntensity,
      inWhirlpool,
      invulnTimer,
      isTitle,
      isGameOver,
      wipeoutSpin,
    } = params;

    // 1. Scroll & deform endless wave
    if (this.waveMesh) {
      this.waveMesh.update(time, worldDist);
    }

    // 2. Scroll distant sandy beach props
    for (const prop of this.shoreProps) {
      prop.z += speed * dt;
      if (prop.z > 20) prop.z -= 180;
      prop.mesh.position.set(prop.x, -0.3, prop.z);
    }

    // 3. Spin whirlpool texture
    if (this.whirlpoolTex) {
      this.whirlpoolTex.rotation -= dt * 3.6;
    }

    // 4. Update obstacles, rings, stars, whirlpools on wave surface
    for (const ent of this.entities) {
      const wSample = sampleWave(ent.x, ent.z, time, worldDist);
      if (ent.kind === 'whirlpool') {
        const mesh = ent.mesh as THREE.Mesh;
        mesh.position.set(ent.x, 0, ent.z);
        const geo = mesh.geometry as THREE.PlaneGeometry;
        const pos = geo.attributes.position as THREE.BufferAttribute;
        for (let i = 0; i < pos.count; i++) {
          const lx = pos.getX(i);
          const lz = pos.getZ(i);
          const s = sampleWave(ent.x + lx, ent.z + lz, time, worldDist);
          pos.setY(i, s.y + 0.1);
        }
        pos.needsUpdate = true;
      } else if (ent.kind === 'ring') {
        ent.mesh.position.set(ent.x, wSample.y + 0.2, ent.z);
        ent.mesh.rotation.z = -Math.atan(wSample.slopeX) * 0.45 + Math.sin(time * 3 + ent.phase) * 0.08;
      } else if (ent.kind === 'star') {
        ent.mesh.position.set(ent.x, wSample.y + 1.05 + Math.sin(time * 4.5 + ent.phase) * 0.18, ent.z);
        ent.mesh.rotation.y += dt * 2.8;
      } else if (ent.kind === 'buoy') {
        ent.mesh.position.set(ent.x, wSample.y - 0.12, ent.z);
        ent.mesh.rotation.z = Math.sin(time * 3.2 + ent.phase) * 0.14 - Math.atan(wSample.slopeX) * 0.35;
        ent.mesh.rotation.x = Math.cos(time * 2.5 + ent.phase) * 0.09;
      }
    }

    // 5. Position & animate surfer + surfboard on wave
    const pWave = sampleWave(playerX, 0, time, worldDist);
    const waveTiltZ = Math.atan(pWave.slopeX); // positive slope -> tilted up on right

    this.playerRoot.position.set(playerX, pWave.y + 0.16, 0);
    // Align board with wave slope + carving bank lean!
    this.playerRoot.rotation.set(
      boostIntensity * -0.08 + (isGameOver ? wipeoutSpin * 0.7 : 0),
      -lean * 0.42 + (isGameOver ? wipeoutSpin * 1.4 : 0),
      waveTiltZ - lean * 0.65 + (isGameOver ? wipeoutSpin * 0.9 : 0)
    );

    // Invulnerability blink after buoy bump
    this.playerRoot.visible = invulnTimer <= 0 || Math.floor(invulnTimer * 14) % 2 === 0;

    // Articulated surfer pose animation
    if (this.surferRig.torso) {
      const crouch = boostIntensity * 0.32;
      this.surferRig.torso.rotation.x = -0.14 - crouch;
      this.surferRig.torso.rotation.z = -lean * 0.35;
    }
    if (this.surferRig.armL && this.surferRig.armR) {
      const panic = inWhirlpool ? Math.sin(time * 18) * 0.65 : 0;
      const sway = Math.sin(time * 4.2) * 0.12;
      this.surferRig.armL.rotation.z = -0.22 - lean * 0.55 + sway + panic;
      this.surferRig.armR.rotation.z = 0.22 - lean * 0.55 - sway - panic;
    }
    if (this.surferRig.head) {
      this.surferRig.head.rotation.y = -lean * 0.35 + (isTitle ? Math.sin(time * 1.6) * 0.15 : 0);
    }

    // Shadow light follows surfer cleanly
    this.sunLight.position.set(playerX - 16, pWave.y + 26, 14);
    this.sunLight.target.position.set(playerX, pWave.y, -10);

    // 6. Particle update
    const posAttr = this.particleGeo.attributes.position as THREE.BufferAttribute;
    const colAttr = this.particleGeo.attributes.color as THREE.BufferAttribute;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 9.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += (p.vz + speed * 0.35) * dt;
    }
    for (let i = 0; i < this.maxParticles; i++) {
      if (i < this.particles.length) {
        const p = this.particles[i];
        const fade = 1.0 - p.life / p.maxLife;
        posAttr.setXYZ(i, p.x, p.y, p.z);
        colAttr.setXYZ(i, p.r * fade, p.g * fade, p.b * fade);
      } else {
        posAttr.setXYZ(i, 0, -999, 0);
        colAttr.setXYZ(i, 0, 0, 0);
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;

    // 7. Camera framing (Title hero 3/4 view vs Third-Person Chase Cam)
    const targetFov = isTitle ? 54 : 62 + boostIntensity * 16;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, Math.min(1, dt * 8));
      this.camera.updateProjectionMatrix();
    }

    let desiredPos: THREE.Vector3;
    let desiredLook: THREE.Vector3;

    if (isTitle) {
      // Hero three-quarter view framing surfer cleanly on screen-left beside the right-aligned title card!
      desiredPos = new THREE.Vector3(playerX - 2.6, pWave.y + 2.35, -4.9);
      desiredLook = new THREE.Vector3(playerX - 2.3, pWave.y + 0.85, 0.2);
    } else {
      const shake = inWhirlpool ? Math.sin(time * 38) * 0.14 : 0;
      const camX = THREE.MathUtils.clamp(playerX * 0.72, PLAYABLE_MIN_X * 0.7, PLAYABLE_MAX_X * 0.7) + shake;
      const camY = pWave.y + 3.4 + (1.0 - boostIntensity * 0.3);
      const camZ = 8.9 - boostIntensity * 1.1;
      desiredPos = new THREE.Vector3(camX, camY, camZ);
      desiredLook = new THREE.Vector3(playerX * 0.84, pWave.y + 0.65, -16);
    }

    const camAlpha = Math.min(1, dt * 7.5);
    this.cameraPos.lerp(desiredPos, camAlpha);
    this.cameraLook.lerp(desiredLook, camAlpha);
    this.camera.position.copy(this.cameraPos);
    this.camera.lookAt(this.cameraLook);
  }

  public render(boostIntensity: number, dangerIntensity: number, time: number): void {
    if (this.contextLost) return;
    this.postfx.render(boostIntensity, dangerIntensity, time);
  }

  public resize(width: number, height: number): void {
    const w = Math.max(1, width);
    const h = Math.max(1, height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.postfx.setSize(w, h);
  }

  public getSelectedBoardSpec() {
    return BOARDS[this.currentBoardId];
  }
}
