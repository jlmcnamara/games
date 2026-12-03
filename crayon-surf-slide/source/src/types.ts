export type ScreenState = 'title' | 'playing' | 'paused' | 'gameover';

export type BoardId = 'shortboard' | 'fish' | 'longboard';

export interface BoardSpec {
  id: BoardId;
  name: string;
  tagline: string;
  modelPath: string;
  swatchColor: string;
  accentColor: string;
  speedStat: number; // 1..5
  turnStat: number;  // 1..5
  boostStat: number; // 1..5
  baseSpeed: number;
  maxSpeed: number;
  turnAccel: number;
  turnDamping: number;
  boostSpeedBonus: number;
  boostDuration: number;
}

export interface GameStateSnapshot {
  screen: ScreenState;
  score: number;
  bestScore: number;
  distance: number;
  lives: number;
  speed: number;
  boostMeter: number; // 0..100
  boostTimer: number;
  inWhirlpool: boolean;
  boardId: BoardId;
  wipeoutReason: string;
  player: {
    x: number;
    y: number;
    z: number;
    vx: number;
    lean: number;
  };
}

export interface GameHandle {
  state: GameStateSnapshot;
  sim(seconds: number): void;
  pause(): void;
  resume(): void;
  startRun(): void;
  setBoard(id: BoardId): void;
  triggerBoost(): void;
}

declare global {
  interface Window {
    game?: GameHandle;
    pillowfort?: {
      storage?: {
        get<T = unknown>(key: string, defaultValue?: T): Promise<T | null>;
        set<T>(key: string, value: T): Promise<T>;
        delete(key: string): Promise<void>;
        onAutoSave?(cb: (reason: string) => Record<string, unknown> | void, opts?: { intervalMs?: number }): () => void;
      };
      gamepad?: {
        setControls(controls: {
          dpad?: true | 'arrows' | 'wasd';
          a?: true | string | { label: string; key: string };
          b?: true | string | { label: string; key: string };
        } | null): void;
      };
    };
  }
}
