import { Howl, Howler } from 'howler';

export class AudioSystem {
  private unlocked = false;
  private muted = false;
  private bgm: Howl | null = null;
  private ocean: Howl | null = null;
  private carveSpray: Howl | null = null;
  private boostWhoosh: Howl | null = null;
  private pickupStar: Howl | null = null;
  private whirlpoolWarn: Howl | null = null;
  private wipeoutSplash: Howl | null = null;
  private uiClick: Howl | null = null;

  private lastCarveTime = 0;
  private lastWarnTime = 0;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
    Howler.mute(this.muted);
  }

  public unlockAndStart(): void {
    if (this.unlocked) {
      if (this.bgm && !this.bgm.playing()) this.bgm.play();
      if (this.ocean && !this.ocean.playing()) this.ocean.play();
      return;
    }
    this.unlocked = true;

    this.bgm = new Howl({
      src: ['assets/audio/surf_bgm.mp3'],
      loop: true,
      volume: 0.36,
    });
    this.ocean = new Howl({
      src: ['assets/audio/ocean_ambience.wav'],
      loop: true,
      volume: 0.24,
    });
    this.carveSpray = new Howl({
      src: ['assets/audio/carve_spray.wav'],
      volume: 0.34,
    });
    this.boostWhoosh = new Howl({
      src: ['assets/audio/boost_whoosh.wav'],
      volume: 0.52,
    });
    this.pickupStar = new Howl({
      src: ['assets/audio/pickup_star.wav'],
      volume: 0.48,
    });
    this.whirlpoolWarn = new Howl({
      src: ['assets/audio/whirlpool_warn.wav'],
      volume: 0.45,
    });
    this.wipeoutSplash = new Howl({
      src: ['assets/audio/wipeout_splash.wav'],
      volume: 0.62,
    });
    this.uiClick = new Howl({
      src: ['assets/audio/ui_click.wav'],
      volume: 0.45,
    });

    this.bgm.play();
    this.ocean.play();
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    Howler.mute(m);
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public playClick(): void {
    if (!this.unlocked) this.unlockAndStart();
    this.uiClick?.play();
  }

  public playBoost(): void {
    if (!this.unlocked) return;
    this.boostWhoosh?.play();
  }

  public playPickup(): void {
    if (!this.unlocked) return;
    this.pickupStar?.play();
  }

  public playWipeout(): void {
    if (!this.unlocked) return;
    this.wipeoutSplash?.play();
  }

  public maybePlayCarveSpray(nowSec: number, carveStrength: number): void {
    if (!this.unlocked || carveStrength < 0.45) return;
    if (nowSec - this.lastCarveTime > 0.34) {
      this.lastCarveTime = nowSec;
      this.carveSpray?.volume(Math.min(0.42, 0.16 + carveStrength * 0.22));
      this.carveSpray?.play();
    }
  }

  public maybePlayWhirlpoolWarn(nowSec: number): void {
    if (!this.unlocked) return;
    if (nowSec - this.lastWarnTime > 0.68) {
      this.lastWarnTime = nowSec;
      this.whirlpoolWarn?.play();
    }
  }

  public setOceanIntensity(speedRatio: number): void {
    if (!this.ocean) return;
    this.ocean.volume(0.18 + Math.min(1, Math.max(0, speedRatio)) * 0.22);
  }
}
