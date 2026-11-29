// TUMBLEYARD input.js — shared input for every TUMBLEYARD build
// Logical stage is 1280x720; logical coords map from CSS-rect coords.

const LOGICAL_W = 1280;
const LOGICAL_H = 720;

export function createInput(canvas) {
  // --- state ---
  const keys = {};          // held key names
  const pressed = new Set(); // keys pressed this frame
  const mouse = { x: 0, y: 0, down: false, rdown: false, moveX: 0, moveY: 0, dragging: false, dragX: 0, dragY: 0 };
  const actions = [];        // queued tool actions, drained by world.js

  // --- coordinate mapping ---
  function logical(e) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    return {
      x: (e.clientX - rect.left) * (LOGICAL_W / rect.width),
      y: (e.clientY - rect.top) * (LOGICAL_H / rect.height)
    };
  }

  // --- key actions (mouse move is the only tracked key) ---
  function handleKey(code, type) {
    if (type === 'keydown') {
      if (keys[code]) return; // ignore repeat
      keys[code] = true;
      pressed.add(code);
      if (code >= 'Digit1' && code <= 'Digit8') {
        const n = +code.slice(5);
        actions.push({ type: 'select', part: n });
      } else if (code === 'KeyE') {
        actions.push({ type: 'eraseMode' });
      } else if (code === 'KeyR') {
        actions.push({ type: 'rotateStart' });
      } else if (code === 'KeyG') {
        actions.push({ type: 'toggleGrid' });
      } else if (code === 'KeyC') {
        actions.push({ type: 'clear' });
      } else if (code === 'KeyF (gravity flip)') {
        actions.push({ type: 'flipGravity' });
      } else if (code === 'KeyW') {
        actions.push({ type: 'toggleWind' });
      } else if (code === 'BracketLeft') {
        actions.push({ type: 'windDelta', value: -1 });
      } else if (code === 'BracketRight') {
        actions.push({ type: 'windDelta', value: 1 });
      } else if (code === 'Space') {
        actions.push({ type: 'playPause' });
      } else if (code === 'Enter') {
        actions.push({ type: 'confirm' });
      } else if (code === 'Escape') {
        actions.push({ type: 'pause' });
      } else if (code === 'KeyM') {
        actions.push({ type: 'mute' });
      }
    } else {
      keys[code] = false;
      if (code === 'KeyR') actions.push({ type: 'rotateStop' });
    }
  }

  function onKey(type) {
    return e => {
      if (e.metaKey || e.ctrlKey) return;
      if (e.code === 'Space') e.preventDefault();
      handleKey(e.code, type);
    };
  }

  function onMouseMove(e) {
    const p = logical(e);
    mouse.moveX = p.x;
    mouse.moveY = p.y;
    mouse.x = p.x;
    mouse.y = p.y;
    if (mouse.down) {
      mouse.dragging = true;
      mouse.dragX = p.x;
      mouse.dragY = p.y;
    }
  }

  function onMouseDown(e) {
    const p = logical(e);
    mouse.x = p.x;
    mouse.y = p.y;
    if (e.button === 0) {
      mouse.down = true;
      mouse.dragX = p.x;
      mouse.dragY = p.y;
      actions.push({ type: 'placeStart', x: p.x, y: p.y });
    } else if (e.button === 2) {
      mouse.rdown = true;
      actions.push({ type: 'rightClick', x: p.x, y: p.y });
    }
  }

  function onMouseUp(e) {
    const p = logical(e);
    if (e.button === 0) {
      if (mouse.down) {
        actions.push({ type: 'placeEnd', x: p.x, y: p.y });
      }
      mouse.down = false;
      mouse.dragging = false;
    } else if (e.button === 2) {
      mouse.rdown = false;
    }
  }

  function onContext(e) { e.preventDefault(); }

  // --- mount ---
  canvas.addEventListener('keydown', onKey('keydown'));
  canvas.addEventListener('keyup', onKey('keyup'));
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);
  canvas.addEventListener('contextmenu', onContext);

  // --- public API ---
  return {
    keys,
    mouse,
    // drain queued tool actions (caller owns the list)
    drainActions() { return actions.splice(0, actions.length); },
    // keys pressed since last frame
    consumePressed() { const p = [...pressed]; pressed.clear(); return p; },
    destroy() {
      canvas.removeEventListener('keydown', onKey('keydown'));
      canvas.removeEventListener('keyup', onKey('keyup'));
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
      canvas.removeEventListener('contextmenu', onContext);
    }
  };
}
