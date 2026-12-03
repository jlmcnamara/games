import * as THREE from 'three';
import { BOARDS } from './boards';
import { loadPrefs, saveBestScore, saveMuted, saveSelectedBoard, setTouchControls } from './platform';
import { AudioSystem } from './systems/audio';
import { PLAYABLE_MAX_X, PLAYABLE_MIN_X, sampleWave } from './systems/wave';
import { SurfWorld } from './systems/world';
import { BoardId, GameStateSnapshot, ScreenState } from './types';
import { HudManager } from './ui/hud';
import { ControllerInput } from './controller';

class SurfGame {
  private canvas: HTMLCanvasElement;
  private world: SurfWorld;
  private audio: AudioSystem;
  private hud: HudManager;
  private controller: ControllerInput;
  private timer = new THREE.Timer();

  // Simulation state
  private screen: ScreenState = 'title';
  private boardId: BoardId = 'shortboard';
  private score = 0;
  private bestScore = 0;
  private distance = 0;
  private lives = 3;
  private speed = 24;
  private boostMeter = 50;
  private boostTimer = 0;
  private boostIntensity = 0;
  private inWhirlpool = false;
  private dangerIntensity = 0;
  private invulnTimer = 0;
  private wipeoutReason = '';
  private wipeoutSpin = 0;
  private elapsedTime = 0;

  private playerX = 0;
  private playerVx = 0;
  private lean = 0;

  // Spawner state
  private spawnAccumDist = 0;
  private patternIndex = 0;

  // Input state
  private keys = new Set<string>();
  private pointerDown = false;
  private pointerId: number | null = null;
  private pointerLastX = 0;
  private pointerSteer = 0;

  private rafId = 0;
  private resizeObserver: ResizeObserver | null = null;
  private onResizeBound: () => void;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    this.world = new SurfWorld(this.canvas);
    this.audio = new AudioSystem(false);

    this.hud = new HudManager({
      onStart: () => {
        this.audio.unlockAndStart();
        this.audio.playClick();
        this.startRun();
      },
      onRestart: () => {
        this.audio.unlockAndStart();
        this.audio.playClick();
        this.startRun();
      },
      onPauseToggle: () => {
        this.audio.playClick();
        if (this.screen === 'playing') this.pause();
        else if (this.screen === 'paused') this.resume();
      },
      onMuteToggle: () => {
        const next = !this.audio.isMuted();
        this.audio.setMuted(next);
        this.hud.setMutedLabel(next);
        saveMuted(next);
        if (!next) this.audio.playClick();
      },
      onSelectBoard: (id) => {
        this.audio.unlockAndStart();
        this.audio.playClick();
        this.setBoard(id);
      },
      onBoostClick: () => {
        this.audio.unlockAndStart();
        this.triggerBoost();
      },
    });

    this.controller = new ControllerInput({
      start: () => {
        this.audio.unlockAndStart();
        this.audio.playClick();
        this.startRun();
      },
      pause: () => this.pause(),
      resume: () => this.resume(),
      selectBoard: (id) => this.setBoard(id),
      toggleSound: () => {
        const muted = !this.audio.isMuted();
        this.audio.setMuted(muted);
        this.hud.setMutedLabel(muted);
        saveMuted(muted);
        if (!muted) this.audio.unlockAndStart();
      },
      cancel: () => {
        this.clearInput();
        this.pause();
      },
    });

    this.onResizeBound = () => this.handleResize();
    window.addEventListener('resize', this.onResizeBound);
    if (typeof ResizeObserver !== 'undefined' && this.canvas.parentElement) {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas.parentElement);
    }

    this.bindInputs();
    this.registerWindowGame();
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const w = parent ? parent.clientWidth : window.innerWidth;
    const h = parent ? parent.clientHeight : window.innerHeight;
    this.world.resize(w, h);
  }

  private bindInputs(): void {
    window.addEventListener('keydown', (e) => {
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
      this.keys.add(e.code);
      if (e.repeat) return;

      if (e.code === 'Space' || e.code === 'KeyW' || e.code === 'ArrowUp') {
        if (this.screen === 'playing') {
          this.audio.unlockAndStart();
          this.triggerBoost();
        } else if (this.screen === 'title' || this.screen === 'gameover') {
          this.audio.unlockAndStart();
          this.audio.playClick();
          this.startRun();
        }
      } else if (e.code === 'Enter') {
        if (this.screen === 'title' || this.screen === 'gameover') {
          this.audio.unlockAndStart();
          this.audio.playClick();
          this.startRun();
        }
      } else if (e.code === 'KeyP' || e.code === 'Escape') {
        if (this.screen === 'playing') this.pause();
        else if (this.screen === 'paused') this.resume();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.screen !== 'playing' || this.pointerId !== null) return;
      this.pointerDown = true;
      this.pointerId = e.pointerId;
      this.pointerLastX = e.clientX;
      try { this.canvas.setPointerCapture(e.pointerId); } catch { /* Optional browser support. */ }
      this.audio.unlockAndStart();
    });

    window.addEventListener('pointermove', (e) => {
      if (!this.pointerDown || e.pointerId !== this.pointerId || this.screen !== 'playing') return;
      const dx = e.clientX - this.pointerLastX;
      this.pointerLastX = e.clientX;
      this.pointerSteer = THREE.MathUtils.clamp(this.pointerSteer + dx * 0.018, -1, 1);
    });

    const releasePointer = (e: PointerEvent) => {
      if (e.pointerId !== this.pointerId) return;
      this.pointerDown = false;
      this.pointerId = null;
      this.pointerSteer = 0;
    };
    window.addEventListener('pointerup', releasePointer);
    window.addEventListener('pointercancel', releasePointer);
    this.canvas.addEventListener('lostpointercapture', releasePointer);
    const suspend = () => {
      this.clearInput();
      this.controller.setEnabled(false);
      this.pause();
    };
    window.addEventListener('blur', suspend);
    window.addEventListener('focus', () => this.controller.setEnabled(true));
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) suspend();
      else this.controller.setEnabled(true);
    });
  }

  private clearInput(): void {
    this.keys.clear();
    this.pointerDown = false;
    this.pointerId = null;
    this.pointerSteer = 0;
    this.controller.reset();
  }

  private getInputAxes(): { steer: number; tuck: number; boostPressed: boolean } {
    let steer = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) steer -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) steer += 1;

    let tuck = 0;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) tuck = -1;

    steer += this.controller.steer;
    if (this.controller.tuck) tuck = this.controller.tuck;
    const boostPressed = this.controller.boost;

    if (this.pointerDown && Math.abs(this.pointerSteer) > 0.04) {
      steer += this.pointerSteer;
    }

    return {
      steer: THREE.MathUtils.clamp(steer, -1, 1),
      tuck,
      boostPressed,
    };
  }

  public setBoard(id: BoardId): void {
    if (!BOARDS[id]) return;
    this.boardId = id;
    this.world.setBoardModel(id);
    saveSelectedBoard(id);
    this.hud.sync(this.getSnapshot());
  }

  public startRun(): void {
    const spec = BOARDS[this.boardId];
    this.screen = 'playing';
    this.clearInput();
    this.score = 0;
    this.distance = 0;
    this.lives = 3;
    this.speed = spec.baseSpeed;
    this.boostMeter = 50;
    this.boostTimer = 0;
    this.boostIntensity = 0;
    this.inWhirlpool = false;
    this.dangerIntensity = 0;
    this.invulnTimer = 0;
    this.wipeoutReason = '';
    this.wipeoutSpin = 0;
    this.playerX = 0;
    this.playerVx = 0;
    this.lean = 0;
    this.spawnAccumDist = 0;
    this.patternIndex = 0;

    this.world.clearEntities();
    // Seed an inviting opening wave line with a golden boost ring & stars ahead!
    this.world.spawnEntity('star', -1.8, -32);
    this.world.spawnEntity('star', -0.4, -38);
    this.world.spawnEntity('ring', 1.6, -46);
    this.world.spawnEntity('whirlpool', -3.6, -74);
    this.world.spawnEntity('star', 3.4, -76);
    this.world.spawnEntity('buoy', 1.2, -98);
    this.world.spawnEntity('ring', -2.4, -112);

    setTouchControls(true);
    this.hud.sync(this.getSnapshot());
  }

  public pause(): void {
    if (this.screen !== 'playing') return;
    this.screen = 'paused';
    this.clearInput();
    setTouchControls(false);
    this.hud.sync(this.getSnapshot());
  }

  public resume(): void {
    if (this.screen !== 'paused') return;
    this.screen = 'playing';
    this.clearInput();
    setTouchControls(true);
    this.hud.sync(this.getSnapshot());
  }

  public triggerBoost(): void {
    if (this.screen !== 'playing') return;
    if (this.boostMeter < 25 || this.boostTimer > 0.35) return;
    const spec = BOARDS[this.boardId];
    this.boostMeter = Math.max(0, this.boostMeter - 35);
    this.boostTimer = Math.max(this.boostTimer, spec.boostDuration * 0.72);
    this.audio.playBoost();
    // Instant surge nudge out of whirlpool suction
    if (this.inWhirlpool) {
      this.playerVx += (this.playerVx >= 0 ? 1 : -1) * 7.5;
    }
  }

  private triggerWipeout(reason: string): void {
    if (this.screen !== 'playing') return;
    this.screen = 'gameover';
    this.clearInput();
    this.wipeoutReason = reason;
    this.inWhirlpool = false;
    setTouchControls(false);

    const pWave = sampleWave(this.playerX, 0, this.elapsedTime, this.distance);
    this.world.emitSpray(this.playerX, pWave.y, 0, 48, 'wipeout');
    this.audio.playWipeout();

    const isNewBest = this.score > this.bestScore;
    if (isNewBest) {
      this.bestScore = Math.floor(this.score);
      saveBestScore(this.bestScore);
    }

    const snap = this.getSnapshot();
    this.hud.showGameOverSummary(snap, isNewBest);
    this.hud.sync(snap);
  }

  private spawnWaveSegment(): void {
    this.patternIndex++;
    const zBase = -132;
    const difficulty = Math.min(1, this.distance / 1800);
    const mod = this.patternIndex % 5;

    if (mod === 0) {
      // Golden Boost Ring high on the crest + buoys below
      const ringX = 2.0 + Math.random() * 4.2;
      this.world.spawnEntity('ring', ringX, zBase);
      this.world.spawnEntity('buoy', ringX - 5.5, zBase - 4);
      this.world.spawnEntity('star', ringX - 1.2, zBase + 10);
    } else if (mod === 1) {
      // Swirling Whirlpool trap with an escape star arc around it
      const wx = -4.0 + Math.random() * 7.8;
      this.world.spawnEntity('whirlpool', wx, zBase);
      const escapeSide = wx > 0 ? -4.4 : 4.4;
      this.world.spawnEntity('star', THREE.MathUtils.clamp(wx + escapeSide, PLAYABLE_MIN_X + 1, PLAYABLE_MAX_X - 1), zBase + 2);
      this.world.spawnEntity('star', THREE.MathUtils.clamp(wx + escapeSide, PLAYABLE_MIN_X + 1, PLAYABLE_MAX_X - 1), zBase - 6);
    } else if (mod === 2) {
      // Slalom buoy gates + star trail
      const bx = -4.5 + Math.random() * 9.0;
      this.world.spawnEntity('buoy', bx, zBase);
      if (difficulty > 0.25) {
        const bx2 = bx > 0 ? bx - 5.8 : bx + 5.8;
        this.world.spawnEntity('buoy', THREE.MathUtils.clamp(bx2, PLAYABLE_MIN_X + 1, PLAYABLE_MAX_X - 1), zBase - 12);
      }
      this.world.spawnEntity('star', THREE.MathUtils.clamp(-bx * 0.65, PLAYABLE_MIN_X + 1, PLAYABLE_MAX_X - 1), zBase - 5);
    } else if (mod === 3) {
      // High-crest boost ring + lower whirlpool risk/reward
      this.world.spawnEntity('ring', 3.8 + Math.random() * 2.5, zBase);
      this.world.spawnEntity('whirlpool', -2.8 - Math.random() * 3.0, zBase - 6);
    } else {
      // Fun S-carve star ribbon + buoy
      for (let i = 0; i < 3; i++) {
        const sx = Math.sin(i * 1.1 + this.patternIndex) * 4.8;
        this.world.spawnEntity('star', sx, zBase - i * 6);
      }
      this.world.spawnEntity('buoy', -3.5 + Math.random() * 7.0, zBase - 20);
    }
  }

  public stepSimulation(dt: number): void {
    this.controller.update(this.screen, this.boardId);
    this.elapsedTime += dt;
    const spec = BOARDS[this.boardId];

    if (this.screen === 'title') {
      // Gentle auto-carve demo behind the Title Screen
      this.speed = spec.baseSpeed * 0.72;
      this.distance += this.speed * dt;
      this.playerX = Math.sin(this.elapsedTime * 0.9) * 3.6;
      this.lean = Math.cos(this.elapsedTime * 0.9) * 0.35;
      this.boostIntensity = 0;
      this.dangerIntensity = 0;
      return;
    }

    if (this.screen === 'paused') {
      return;
    }

    if (this.screen === 'gameover') {
      this.speed = THREE.MathUtils.lerp(this.speed, 4.0, Math.min(1, dt * 3));
      this.distance += this.speed * dt;
      this.wipeoutSpin += dt * 4.2;
      this.boostIntensity = THREE.MathUtils.lerp(this.boostIntensity, 0, Math.min(1, dt * 5));
      this.dangerIntensity = THREE.MathUtils.lerp(this.dangerIntensity, 0, Math.min(1, dt * 5));
      return;
    }

    // --- ACTIVE GAMEPLAY ---
    const { steer, tuck, boostPressed } = this.getInputAxes();
    if (boostPressed) this.triggerBoost();

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);

    // Decay pointer drag smoothly
    this.pointerSteer = THREE.MathUtils.lerp(this.pointerSteer, 0, Math.min(1, dt * 5));

    // Lateral carving acceleration & wave slope gravity
    const waveSlopeFactor = (this.playerX / PLAYABLE_MAX_X) * 2.2;
    this.playerVx += steer * spec.turnAccel * dt;
    // Slight downward pull toward trough if high on the steep face (adds carving feel!)
    this.playerVx -= Math.max(0, waveSlopeFactor) * 3.2 * dt;
    this.playerVx *= Math.exp(-spec.turnDamping * dt);

    this.playerX += this.playerVx * dt;
    if (this.playerX < PLAYABLE_MIN_X) {
      this.playerX = PLAYABLE_MIN_X;
      this.playerVx = Math.max(0, this.playerVx);
    } else if (this.playerX > PLAYABLE_MAX_X) {
      this.playerX = PLAYABLE_MAX_X;
      this.playerVx = Math.min(0, this.playerVx);
    }

    this.lean = THREE.MathUtils.lerp(
      this.lean,
      THREE.MathUtils.clamp(this.playerVx / 13, -1, 1),
      Math.min(1, dt * 11)
    );

    // Carving builds Boost Meter & plays water spray
    const carveMag = Math.abs(this.playerVx) / 11;
    if (carveMag > 0.28) {
      this.boostMeter = Math.min(100, this.boostMeter + carveMag * 10.5 * dt);
      this.audio.maybePlayCarveSpray(this.elapsedTime, carveMag);
      if (Math.random() < 0.72) {
        const pWave = sampleWave(this.playerX, 0, this.elapsedTime, this.distance);
        this.world.emitSpray(this.playerX - this.lean * 0.4, pWave.y, 0.7, 2, 'water');
      }
    }

    // Forward speed progression + Crest sweet-spot bonus + Boost burst
    const crestBonus = THREE.MathUtils.clamp((this.playerX + 1) / 8.5, 0, 1) * 5.0;
    const distanceRamp = Math.min(10.5, this.distance * 0.006);
    const boostBonus = this.boostTimer > 0 ? spec.boostSpeedBonus : 0;
    const tuckOffset = tuck < 0 ? -4.5 : 0;
    const targetSpeed = THREE.MathUtils.clamp(
      spec.baseSpeed + crestBonus + distanceRamp + boostBonus + tuckOffset,
      14,
      spec.maxSpeed + spec.boostSpeedBonus
    );
    this.speed = THREE.MathUtils.lerp(this.speed, targetSpeed, Math.min(1, dt * 4.5));

    const targetBoostFx = this.boostTimer > 0 ? 1.0 : THREE.MathUtils.clamp((this.speed - spec.maxSpeed) / 14, 0, 0.5);
    this.boostIntensity = THREE.MathUtils.lerp(this.boostIntensity, targetBoostFx, Math.min(1, dt * 8));
    this.audio.setOceanIntensity((this.speed - 18) / 30);

    // Advance distance & score
    const stepDist = this.speed * dt;
    this.distance += stepDist;
    const crestScoreMult = this.playerX > 2.0 ? 1.35 : 1.0;
    this.score += stepDist * 1.8 * crestScoreMult;

    // Spawn endless wave patterns
    this.spawnAccumDist += stepDist;
    if (this.spawnAccumDist >= 26) {
      this.spawnAccumDist -= 26;
      this.spawnWaveSegment();
    }

    // Move & check collisions for all world entities
    let pullingNow = false;
    for (let i = this.world.entities.length - 1; i >= 0; i--) {
      const ent = this.world.entities[i];
      ent.z += stepDist;

      if (ent.z > 16) {
        this.world.scene.remove(ent.mesh);
        this.world.entities.splice(i, 1);
        continue;
      }

      const dx = ent.x - this.playerX;
      const dz = ent.z;
      const distSq = dx * dx + dz * dz;

      if (ent.kind === 'whirlpool') {
        const pullR = ent.pullRadius ?? 4.6;
        if (distSq < pullR * pullR) {
          pullingNow = true;
          const dist = Math.sqrt(distSq);
          // Pull surfer toward vortex eye (stronger when close, reduced during boost!)
          const boostResist = this.boostTimer > 0 ? 0.32 : 1.0;
          const pullStrength = (1.0 - dist / pullR) * 28.0 * boostResist;
          if (dist > 0.05) {
            this.playerVx += (dx / dist) * pullStrength * dt;
          }
          // Caught in inner eye -> Wipeout!
          if (dist < ent.radius && this.boostTimer <= 0.15) {
            this.triggerWipeout('Pulled into a swirling whirlpool!');
            return;
          }
        }
      } else if (!ent.triggered && distSq < ent.radius * ent.radius) {
        if (ent.kind === 'ring') {
          ent.triggered = true;
          this.score += 150;
          this.boostMeter = Math.min(100, this.boostMeter + 38);
          this.boostTimer = Math.max(this.boostTimer, spec.boostDuration);
          this.audio.playBoost();
          const pWave = sampleWave(this.playerX, 0, this.elapsedTime, this.distance);
          this.world.emitSpray(this.playerX, pWave.y + 0.6, 0, 20, 'gold');
        } else if (ent.kind === 'star') {
          ent.triggered = true;
          this.score += 50;
          this.boostMeter = Math.min(100, this.boostMeter + 18);
          this.audio.playPickup();
          const pWave = sampleWave(ent.x, ent.z, this.elapsedTime, this.distance);
          this.world.emitSpray(ent.x, pWave.y + 0.8, ent.z, 12, 'gold');
          this.world.scene.remove(ent.mesh);
          this.world.entities.splice(i, 1);
        } else if (ent.kind === 'buoy' && this.invulnTimer <= 0) {
          ent.triggered = true;
          this.lives -= 1;
          this.invulnTimer = 1.45;
          this.speed = Math.max(14, this.speed * 0.68);
          this.playerVx = (this.playerX >= ent.x ? 1 : -1) * 9.5;
          const pWave = sampleWave(this.playerX, 0, this.elapsedTime, this.distance);
          this.world.emitSpray(this.playerX, pWave.y + 0.4, 0, 22, 'wipeout');
          this.audio.playWipeout();
          if (this.lives <= 0) {
            this.triggerWipeout('Bumped too many buoys!');
            return;
          }
        }
      }
    }

    this.inWhirlpool = pullingNow;
    if (pullingNow) {
      this.audio.maybePlayWhirlpoolWarn(this.elapsedTime);
    }
    this.dangerIntensity = THREE.MathUtils.lerp(
      this.dangerIntensity,
      pullingNow ? 1.0 : 0.0,
      Math.min(1, dt * 8)
    );
  }

  public getSnapshot(): GameStateSnapshot {
    const pWave = sampleWave(this.playerX, 0, this.elapsedTime, this.distance);
    return {
      screen: this.screen,
      score: Math.floor(this.score),
      bestScore: Math.floor(Math.max(this.bestScore, this.score)),
      distance: Math.floor(this.distance),
      lives: this.lives,
      speed: Number(this.speed.toFixed(2)),
      boostMeter: Math.round(this.boostMeter),
      boostTimer: Number(this.boostTimer.toFixed(2)),
      inWhirlpool: this.inWhirlpool,
      boardId: this.boardId,
      wipeoutReason: this.wipeoutReason,
      player: {
        x: Number(this.playerX.toFixed(3)),
        y: Number(pWave.y.toFixed(3)),
        z: Number((-this.distance).toFixed(3)),
        vx: Number(this.playerVx.toFixed(3)),
        lean: Number(this.lean.toFixed(3)),
      },
    };
  }

  private registerWindowGame(): void {
    const self = this;
    window.game = {
      get state() {
        return self.getSnapshot();
      },
      sim(seconds: number) {
        const fixedDt = 1 / 60;
        const steps = Math.max(1, Math.round(seconds / fixedDt));
        for (let i = 0; i < steps; i++) {
          self.stepSimulation(fixedDt);
        }
        self.world.updateVisuals({
          dt: fixedDt,
          time: self.elapsedTime,
          worldDist: self.distance,
          speed: self.speed,
          playerX: self.playerX,
          playerVx: self.playerVx,
          lean: self.lean,
          boostIntensity: self.boostIntensity,
          inWhirlpool: self.inWhirlpool,
          invulnTimer: self.invulnTimer,
          isTitle: self.screen === 'title',
          isGameOver: self.screen === 'gameover',
          wipeoutSpin: self.wipeoutSpin,
        });
        self.hud.sync(self.getSnapshot());
      },
      pause: () => self.pause(),
      resume: () => self.resume(),
      startRun: () => self.startRun(),
      setBoard: (id: BoardId) => self.setBoard(id),
      triggerBoost: () => self.triggerBoost(),
    };
  }

  public async init(): Promise<void> {
    const [prefs] = await Promise.all([loadPrefs(), this.world.loadAssets()]);
    this.bestScore = prefs.bestScore;
    this.boardId = prefs.boardId;
    this.world.setBoardModel(this.boardId);
    this.audio.setMuted(prefs.muted);
    this.hud.setMutedLabel(prefs.muted);
    this.hud.sync(this.getSnapshot());

    this.timer.reset();
    const tick = (now: number) => {
      this.rafId = requestAnimationFrame(tick);
      this.timer.update(now);
      const dt = Math.min(this.timer.getDelta(), 0.05);
      this.stepSimulation(dt);
      this.world.updateVisuals({
        dt,
        time: this.elapsedTime,
        worldDist: this.distance,
        speed: this.speed,
        playerX: this.playerX,
        playerVx: this.playerVx,
        lean: this.lean,
        boostIntensity: this.boostIntensity,
        inWhirlpool: this.inWhirlpool,
        invulnTimer: this.invulnTimer,
        isTitle: this.screen === 'title',
        isGameOver: this.screen === 'gameover',
        wipeoutSpin: this.wipeoutSpin,
      });
      this.world.render(this.boostIntensity, this.dangerIntensity, this.elapsedTime);
      this.hud.sync(this.getSnapshot());
    };
    this.rafId = requestAnimationFrame(tick);
  }
}

const game = new SurfGame();
void game.init();
