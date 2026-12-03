import { BoardId } from './types';

const memStore = new Map<string, unknown>();

export interface PersistedPrefs {
  bestScore: number;
  boardId: BoardId;
  muted: boolean;
}

const DEFAULT_PREFS: PersistedPrefs = {
  bestScore: 0,
  boardId: 'shortboard',
  muted: false,
};

function safeLocalGet<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) return JSON.parse(raw) as T;
  } catch {
    // Sandboxed iframe: ignore SecurityError
  }
  return memStore.has(key) ? (memStore.get(key) as T) : fallback;
}

function safeLocalSet<T>(key: string, value: T): void {
  memStore.set(key, value);
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Sandboxed iframe: ignore SecurityError
  }
}

export async function loadPrefs(): Promise<PersistedPrefs> {
  const storage = window.pillowfort?.storage;
  if (!storage) {
    const best = Number(safeLocalGet('crayon_surf_best', 0));
    const board = safeLocalGet<BoardId>('crayon_surf_board', 'shortboard');
    return {
      bestScore: Number.isFinite(best) ? Math.max(0, best) : 0,
      boardId: board === 'shortboard' || board === 'fish' || board === 'longboard' ? board : 'shortboard',
      muted: Boolean(safeLocalGet('crayon_surf_muted', false)),
    };
  }
  try {
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 500));
    const fetched = Promise.all([
      storage.get<number>('crayon_surf_best', 0),
      storage.get<BoardId>('crayon_surf_board', 'shortboard'),
      storage.get<boolean>('crayon_surf_muted', false),
    ]);
    const res = await Promise.race([fetched, timeout]);
    if (!res) return { ...DEFAULT_PREFS };
    const [best, board, muted] = res;
    const validBoard: BoardId =
      board === 'shortboard' || board === 'fish' || board === 'longboard'
        ? board
        : 'shortboard';
    return {
      bestScore: typeof best === 'number' && Number.isFinite(best) ? best : 0,
      boardId: validBoard,
      muted: Boolean(muted),
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function saveBestScore(bestScore: number): void {
  const clean = Math.max(0, Math.floor(bestScore));
  const storage = window.pillowfort?.storage;
  if (storage) {
    void storage.set('crayon_surf_best', clean).catch(() => {});
  } else {
    safeLocalSet('crayon_surf_best', clean);
  }
}

export function saveSelectedBoard(boardId: BoardId): void {
  const storage = window.pillowfort?.storage;
  if (storage) {
    void storage.set('crayon_surf_board', boardId).catch(() => {});
  } else {
    safeLocalSet('crayon_surf_board', boardId);
  }
}

export function saveMuted(muted: boolean): void {
  const storage = window.pillowfort?.storage;
  if (storage) {
    void storage.set('crayon_surf_muted', muted).catch(() => {});
  } else {
    safeLocalSet('crayon_surf_muted', muted);
  }
}

export function setTouchControls(active: boolean): void {
  try {
    if (!window.pillowfort?.gamepad) return;
    if (active) {
      window.pillowfort.gamepad.setControls({
        dpad: 'arrows',
        a: { label: 'BOOST', key: 'Space' },
      });
    } else {
      window.pillowfort.gamepad.setControls(null);
    }
  } catch {
    // Ignore if unavailable
  }
}
