import * as THREE from 'three';

const LONG_PRESS_MS = 500;
const TAP_MOVE_THRESHOLD = 12;
const DOUBLE_TAP_MS = 350;

export class InputHandler {
  constructor(canvas, cubeMesh, callbacks) {
    this.canvas = canvas;
    this.cubeMesh = cubeMesh;
    this.callbacks = callbacks;

    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();

    this.longPressTimer = null;
    this.longPressFired = false;
    this.touchStart = null;
    this.lastTapTime = 0;
    this.lastTapIndex = -1;

    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointerup', this.onPointerUp);
    canvas.addEventListener('pointercancel', this.onPointerCancel);
    canvas.addEventListener('auxclick', this.onAuxClick);
    canvas.addEventListener('dblclick', this.onDoubleClick);
    canvas.addEventListener('contextmenu', this.onContextMenu);

    canvas.addEventListener('touchstart', this.onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', this.onTouchMove, { passive: true });
    canvas.addEventListener('touchend', this.onTouchEnd, { passive: false });
    canvas.addEventListener('touchcancel', this.onTouchCancel);
  }

  onContextMenu = (event) => {
    event.preventDefault();
  };

  updatePointerFromClient(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  updatePointer(event) {
    this.updatePointerFromClient(event.clientX, event.clientY);
  }

  setCubeMesh(cubeMesh) {
    this.cubeMesh = cubeMesh;
  }

  getInstanceIndexAt(clientX, clientY) {
    this.updatePointerFromClient(clientX, clientY);
    this.raycaster.setFromCamera(this.pointer, this.callbacks.getCamera());
    const hits = this.raycaster.intersectObject(this.cubeMesh, false);

    if (hits.length === 0) return -1;

    const hit = hits[0];
    if (hit.instanceId === undefined) return -1;

    const matrix = new THREE.Matrix4();
    this.cubeMesh.getMatrixAt(hit.instanceId, matrix);
    if (matrix.elements[0] === 0) return -1;

    return hit.instanceId;
  }

  getInstanceIndex(event) {
    return this.getInstanceIndexAt(event.clientX, event.clientY);
  }

  clearLongPressTimer() {
    if (this.longPressTimer !== null) {
      clearTimeout(this.longPressTimer);
      this.longPressTimer = null;
    }
  }

  startLongPress(clientX, clientY) {
    this.clearLongPressTimer();
    this.longPressFired = false;
    this.touchStart = { x: clientX, y: clientY };

    this.longPressTimer = setTimeout(() => {
      this.longPressFired = true;
      const index = this.getInstanceIndexAt(clientX, clientY);
      if (index >= 0) {
        this.callbacks.onRightClick(index);
      }
    }, LONG_PRESS_MS);
  }

  handleReveal(index) {
    if (index < 0) return;
    this.callbacks.onLeftClick(index);
  }

  handleChord(index) {
    if (index < 0) return;
    if (this.callbacks.onQuickOpen) {
      this.callbacks.onQuickOpen(index);
    }
  }

  handleFlag(index) {
    if (index < 0) return;
    this.callbacks.onRightClick(index);
  }

  onPointerDown = (event) => {
    if (event.pointerType === 'touch') return;

    if (event.button === 0) {
      const index = this.getInstanceIndex(event);
      if (index >= 0) {
        this.handleReveal(index);
      }
      return;
    }

    if (event.button === 2) {
      const index = this.getInstanceIndex(event);
      if (index >= 0) {
        if (this.callbacks.isRevealed?.(index)) {
          this.handleChord(index);
        } else {
          this.handleFlag(index);
        }
      }
    }
  };

  onPointerUp = () => {};

  onPointerCancel = () => {
    this.clearLongPressTimer();
  };

  onAuxClick = (event) => {
    if (event.button !== 1) return;
    event.preventDefault();
    const index = this.getInstanceIndex(event);
    if (index >= 0 && this.callbacks.isRevealed?.(index)) {
      this.handleChord(index);
    }
  };

  onDoubleClick = (event) => {
    event.preventDefault();
    const index = this.getInstanceIndex(event);
    if (index >= 0 && this.callbacks.isRevealed?.(index)) {
      this.handleChord(index);
    }
  };

  onTouchStart = (event) => {
    if (event.touches.length !== 1) {
      this.clearLongPressTimer();
      return;
    }

    const touch = event.touches[0];
    this.startLongPress(touch.clientX, touch.clientY);
  };

  onTouchMove = (event) => {
    if (!this.touchStart || event.touches.length !== 1) return;

    const touch = event.touches[0];
    const dx = touch.clientX - this.touchStart.x;
    const dy = touch.clientY - this.touchStart.y;
    if (Math.hypot(dx, dy) > TAP_MOVE_THRESHOLD) {
      this.clearLongPressTimer();
    }
  };

  onTouchEnd = (event) => {
    const touch = event.changedTouches[0];
    if (!touch) return;

    this.clearLongPressTimer();

    if (this.longPressFired) {
      this.longPressFired = false;
      this.touchStart = null;
      return;
    }

    const index = this.getInstanceIndexAt(touch.clientX, touch.clientY);
    const now = Date.now();

    if (
      index >= 0 &&
      index === this.lastTapIndex &&
      now - this.lastTapTime < DOUBLE_TAP_MS &&
      this.callbacks.isRevealed?.(index)
    ) {
      this.handleChord(index);
      this.lastTapTime = 0;
      this.lastTapIndex = -1;
    } else if (index >= 0) {
      this.handleReveal(index);
      this.lastTapTime = now;
      this.lastTapIndex = index;
    }

    this.touchStart = null;
    event.preventDefault();
  };

  onTouchCancel = () => {
    this.clearLongPressTimer();
    this.touchStart = null;
    this.longPressFired = false;
  };

  dispose() {
    this.clearLongPressTimer();
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointerup', this.onPointerUp);
    this.canvas.removeEventListener('pointercancel', this.onPointerCancel);
    this.canvas.removeEventListener('auxclick', this.onAuxClick);
    this.canvas.removeEventListener('dblclick', this.onDoubleClick);
    this.canvas.removeEventListener('contextmenu', this.onContextMenu);
    this.canvas.removeEventListener('touchstart', this.onTouchStart);
    this.canvas.removeEventListener('touchmove', this.onTouchMove);
    this.canvas.removeEventListener('touchend', this.onTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.onTouchCancel);
  }
}
