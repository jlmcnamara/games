import { BOARD_LIST } from '../boards';
import { BoardId, GameStateSnapshot, ScreenState } from '../types';

export interface HudCallbacks {
  onStart: () => void;
  onRestart: () => void;
  onPauseToggle: () => void;
  onMuteToggle: () => void;
  onSelectBoard: (id: BoardId) => void;
  onBoostClick: () => void;
}

export class HudManager {
  private uiLayer = document.getElementById('ui-layer')!;
  private titleScreen = document.getElementById('title-screen')!;
  private pauseScreen = document.getElementById('pause-screen')!;
  private gameoverScreen = document.getElementById('gameover-screen')!;

  private hudScore = document.getElementById('hud-score')!;
  private hudDistance = document.getElementById('hud-distance')!;
  private hudBest = document.getElementById('hud-best')!;
  private hudHearts = document.getElementById('hud-hearts')!;
  private hudBoostFill = document.getElementById('hud-boost-fill')!;
  private hudBoostHint = document.getElementById('hud-boost-hint')!;
  private alertWhirlpool = document.getElementById('alert-whirlpool')!;
  private alertBoost = document.getElementById('alert-boost')!;

  private btnMute = document.getElementById('btn-mute')!;
  private btnPause = document.getElementById('btn-pause')!;
  private startBtn = document.getElementById('start-btn')!;
  private resumeBtn = document.getElementById('resume-btn')!;
  private pauseRestartBtn = document.getElementById('pause-restart-btn')!;
  private restartBtn = document.getElementById('restart-btn')!;
  private boostBtn = document.getElementById('hud-boost-btn')!;

  private titleBestBadge = document.getElementById('title-best-badge')!;
  private titleBoardGrid = document.getElementById('title-board-grid')!;
  private gameoverBoardGrid = document.getElementById('gameover-board-grid')!;
  private goNewBest = document.getElementById('go-new-best')!;
  private goReason = document.getElementById('go-reason')!;
  private goScore = document.getElementById('go-score')!;
  private goDistance = document.getElementById('go-distance')!;
  private goBest = document.getElementById('go-best')!;

  private lastScreen: ScreenState | null = null;
  private lastBoardId: BoardId | null = null;
  private coarsePointer = window.matchMedia('(pointer: coarse)');

  constructor(private cb: HudCallbacks) {
    this.startBtn.addEventListener('click', () => cb.onStart());
    this.restartBtn.addEventListener('click', () => cb.onRestart());
    this.pauseRestartBtn.addEventListener('click', () => cb.onRestart());
    this.resumeBtn.addEventListener('click', () => cb.onPauseToggle());
    this.btnPause.addEventListener('click', () => cb.onPauseToggle());
    this.btnMute.addEventListener('click', () => cb.onMuteToggle());
    // A browser can suppress the compatibility click after a touch drag or
    // during a second simultaneous touch. Activate this gameplay control from
    // its own pointer release, while retaining normal mouse/keyboard clicks.
    let boostPointer: { id: number; x: number; y: number } | null = null;
    let lastTouchBoost = -Infinity;
    this.boostBtn.addEventListener('pointerdown', event => {
      if (event.pointerType !== 'touch' && event.pointerType !== 'pen') return;
      boostPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    });
    this.boostBtn.addEventListener('pointerup', event => {
      if (boostPointer?.id !== event.pointerId) return;
      const moved = Math.hypot(event.clientX - boostPointer.x, event.clientY - boostPointer.y);
      boostPointer = null;
      if (moved > 18) return;
      event.preventDefault();
      lastTouchBoost = performance.now();
      cb.onBoostClick();
    });
    const cancelBoostPointer = () => { boostPointer = null; };
    this.boostBtn.addEventListener('pointercancel', cancelBoostPointer);
    this.boostBtn.addEventListener('lostpointercapture', cancelBoostPointer);
    this.boostBtn.addEventListener('click', event => {
      const pointerType = (event as PointerEvent).pointerType;
      if (pointerType === 'touch' || pointerType === 'pen') return;
      if (event.detail > 0 && performance.now() - lastTouchBoost < 700) return;
      cb.onBoostClick();
    });

    this.renderBoardGrid(this.titleBoardGrid, 'shortboard');
    this.renderBoardGrid(this.gameoverBoardGrid, 'shortboard');
  }

  private renderPips(count: number): string {
    let html = '<div class="pips">';
    for (let i = 1; i <= 5; i++) {
      html += `<span class="pip ${i <= count ? 'on' : ''}"></span>`;
    }
    html += '</div>';
    return html;
  }

  private renderBoardGrid(container: HTMLElement, selected: BoardId): void {
    container.innerHTML = '';
    for (const board of BOARD_LIST) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `board-card ${board.id === selected ? 'selected' : ''}`;
      btn.dataset.boardId = board.id;
      btn.innerHTML = `
        <div class="board-head">
          <span class="board-swatch" style="background:${board.swatchColor}; box-shadow: inset 0 -4px 0 ${board.accentColor};"></span>
          <span class="board-name">${board.name}</span>
        </div>
        <div class="board-tag">${board.tagline}</div>
        <div class="stat-bars">
          <div class="stat-bar-row"><span>Speed</span>${this.renderPips(board.speedStat)}</div>
          <div class="stat-bar-row"><span>Carve</span>${this.renderPips(board.turnStat)}</div>
          <div class="stat-bar-row"><span>Boost</span>${this.renderPips(board.boostStat)}</div>
        </div>
      `;
      btn.addEventListener('click', () => {
        this.cb.onSelectBoard(board.id);
      });
      container.appendChild(btn);
    }
  }

  public setMutedLabel(muted: boolean): void {
    this.btnMute.textContent = muted ? 'Sound: OFF' : 'Sound: ON';
  }

  public showGameOverSummary(state: GameStateSnapshot, isNewBest: boolean): void {
    this.goScore.textContent = Math.floor(state.score).toLocaleString();
    this.goDistance.textContent = `${Math.floor(state.distance)}m`;
    this.goBest.textContent = Math.floor(state.bestScore).toLocaleString();
    this.goReason.textContent = state.wipeoutReason || 'Wiped out on the wave!';
    if (isNewBest && state.score > 0) {
      this.goNewBest.classList.remove('hidden');
    } else {
      this.goNewBest.classList.add('hidden');
    }
  }

  public sync(state: GameStateSnapshot): void {
    if (state.boardId !== this.lastBoardId) {
      this.lastBoardId = state.boardId;
      this.renderBoardGrid(this.titleBoardGrid, state.boardId);
      this.renderBoardGrid(this.gameoverBoardGrid, state.boardId);
    }

    if (state.bestScore > 0) {
      this.titleBestBadge.textContent = `BEST SCORE: ${Math.floor(state.bestScore).toLocaleString()}`;
      this.titleBestBadge.classList.remove('hidden');
    }

    if (state.screen !== this.lastScreen) {
      this.lastScreen = state.screen;
      this.titleScreen.classList.toggle('hidden', state.screen !== 'title');
      this.pauseScreen.classList.toggle('hidden', state.screen !== 'paused');
      this.gameoverScreen.classList.toggle('hidden', state.screen !== 'gameover');
      this.uiLayer.classList.toggle('hidden', state.screen === 'title' || state.screen === 'gameover');
    }

    if (state.screen === 'playing' || state.screen === 'paused') {
      this.hudScore.textContent = Math.floor(state.score).toLocaleString();
      this.hudDistance.textContent = `${Math.floor(state.distance)}m`;
      this.hudBest.textContent = Math.floor(Math.max(state.bestScore, state.score)).toLocaleString();

      const pips = this.hudHearts.children;
      for (let i = 0; i < pips.length; i++) {
        pips[i].classList.toggle('lost', i >= state.lives);
      }

      const pct = Math.max(0, Math.min(100, state.boostMeter));
      this.hudBoostFill.style.width = `${pct}%`;
      if (state.boostTimer > 0.05) {
        this.hudBoostHint.textContent = 'SURGING!';
      } else if (pct >= 25) {
        this.hudBoostHint.textContent = this.coarsePointer.matches ? 'READY! TAP' : 'READY! [SPACE]';
      } else {
        this.hudBoostHint.textContent = 'CARVE TO FILL';
      }

      this.alertWhirlpool.style.display = state.inWhirlpool ? 'block' : 'none';
      this.alertBoost.style.display = state.boostTimer > 0.08 && !state.inWhirlpool ? 'block' : 'none';
    }
  }
}
