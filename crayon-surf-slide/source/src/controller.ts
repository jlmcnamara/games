import { BoardId, ScreenState } from './types';

interface ControllerActions {
  start(): void;
  pause(): void;
  resume(): void;
  selectBoard(board: BoardId): void;
  toggleSound(): void;
  cancel(): void;
}

/** Standard Gamepad API positions; unknown raw layouts are never guessed. */
export class ControllerInput {
  public steer = 0;
  public tuck = 0;
  public boost = false;
  private padIndex: number | null = null;
  private previous: boolean[] = [];
  private previousDirection = 0;
  private needsNeutral = true;
  private enabled = true;
  private pauseChoice = 0;
  private restartPending = false;
  private hint = '';

  constructor(private actions: ControllerActions) {
    window.addEventListener('gamepaddisconnected', event => {
      if (event.gamepad.index !== this.padIndex) return;
      this.padIndex = null;
      this.reset();
      this.actions.cancel();
    });
  }

  public reset(): void {
    this.steer = 0;
    this.tuck = 0;
    this.boost = false;
    this.previous = [];
    this.previousDirection = 0;
    this.needsNeutral = true;
    this.pauseChoice = 0;
    this.restartPending = false;
    document.getElementById('pause-restart-btn')!.textContent = 'NEW RUN';
    document.querySelectorAll('.controller-focused').forEach(el => el.classList.remove('controller-focused'));
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.reset();
  }

  private setHint(message: string, identity = ''): void {
    if (message === this.hint) return;
    this.hint = message;
    document.querySelectorAll<HTMLElement>('.controller-hint').forEach(el => {
      el.textContent = message;
      el.title = identity;
    });
  }

  private focusPauseChoice(): void {
    const ids = ['resume-btn', 'pause-restart-btn'];
    ids.forEach((id, index) => document.getElementById(id)!.classList.toggle('controller-focused', index === this.pauseChoice));
  }

  public update(screen: ScreenState, board: BoardId): void {
    this.steer = 0;
    this.tuck = 0;
    this.boost = false;
    let pads: (Gamepad | null)[] = [];
    try { pads = Array.from(navigator.getGamepads?.() ?? []); } catch { /* Restricted iframe. */ }
    const available = pads.filter((pad): pad is Gamepad => !!pad && pad.connected !== false);
    const standard = available.filter(pad => pad.mapping === 'standard');
    const pad = standard.find(p => p.index === this.padIndex) ?? standard[0];
    if (!pad) {
      if (this.padIndex !== null) {
        this.padIndex = null;
        this.reset();
        this.actions.cancel();
      }
      this.setHint(available.length
        ? 'Controller layout not mapped by this browser. Touch and keyboard are available.'
        : 'Controller: stick / D-pad steer · bottom button start / boost · Start pause');
      return;
    }
    if (pad.index !== this.padIndex) {
      this.padIndex = pad.index;
      this.reset();
    }
    const nintendo = /nintendo|joy-con|pro controller/i.test(pad.id);
    const playstation = /dualshock|dualsense|playstation|054c/i.test(pad.id);
    const primary = nintendo ? 'B' : playstation ? 'Cross' : /xbox|xinput/i.test(pad.id) ? 'A' : 'bottom button';
    const sound = nintendo ? 'Y' : playstation ? 'Square' : /xbox|xinput/i.test(pad.id) ? 'X' : 'left button';
    const menu = nintendo ? '+' : playstation ? 'Options' : 'Start';
    const down = pad.buttons.map(button => button.pressed || button.value > 0.5);
    const axisX = pad.axes[0] ?? 0;
    const axisY = pad.axes[1] ?? 0;
    if (!this.enabled) {
      this.setHint('Controller paused while this page is inactive.', pad.id);
      return;
    }
    if (screen === 'paused') this.focusPauseChoice();
    if (this.needsNeutral) {
      if (down.some(Boolean) || Math.abs(axisX) > 0.25 || Math.abs(axisY) > 0.25) {
        this.setHint('Release the controller buttons and center the stick to continue.', pad.id);
        return;
      }
      this.needsNeutral = false;
      this.previous = down;
      this.previousDirection = 0;
    }
    const pressed = (index: number) => down[index] && !this.previous[index];
    const confirm = pressed(0);
    const pause = pressed(9);
    const back = pressed(1);
    const mute = pressed(2);
    this.previous = down;
    if (mute) this.actions.toggleSound();

    if (screen === 'playing') {
      if (pause) { this.actions.pause(); return; }
      this.steer = Math.max(-1, Math.min(1, (Math.abs(axisX) > 0.18 ? axisX : 0) + (down[15] ? 1 : 0) - (down[14] ? 1 : 0)));
      this.tuck = down[13] || axisY > 0.5 ? -1 : 0;
      this.boost = !!(down[0] || down[7]);
      this.setHint(`Stick / D-pad steer · ${primary} / right trigger boost · ${menu} pause · ${sound} sound`, pad.id);
      return;
    }
    if (screen === 'paused') {
      if (pause || back) { this.actions.resume(); return; }
      const direction = down[13] || down[15] || axisY > 0.5 || axisX > 0.5 ? 1
        : down[12] || down[14] || axisY < -0.5 || axisX < -0.5 ? -1 : 0;
      if (direction && direction !== this.previousDirection) {
        this.pauseChoice = 1 - this.pauseChoice;
        this.restartPending = false;
        document.getElementById('pause-restart-btn')!.textContent = 'NEW RUN';
      }
      this.previousDirection = direction;
      this.focusPauseChoice();
      if (confirm) {
        if (this.pauseChoice === 0) { this.actions.resume(); return; }
        if (this.restartPending) { this.actions.start(); return; }
        this.restartPending = true;
        document.getElementById('pause-restart-btn')!.textContent = 'CONFIRM NEW RUN';
      }
      this.setHint(this.restartPending
        ? `Press ${primary} again to restart, or ${menu} to keep surfing.`
        : `Stick / D-pad choose · ${primary} select · ${menu} resume · ${sound} sound`, pad.id);
      return;
    }
    const direction = down[15] || axisX > 0.5 ? 1 : down[14] || axisX < -0.5 ? -1 : 0;
    if (direction && direction !== this.previousDirection) {
      const boards: BoardId[] = ['shortboard', 'fish', 'longboard'];
      this.actions.selectBoard(boards[(boards.indexOf(board) + direction + boards.length) % boards.length]);
    }
    this.previousDirection = direction;
    this.setHint(`Left / right choose a board · ${primary} / ${menu} ${screen === 'gameover' ? 'surf again' : 'start'} · ${sound} sound`, pad.id);
    if (confirm || pause) this.actions.start();
  }
}
