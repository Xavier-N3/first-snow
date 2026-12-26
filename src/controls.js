import { $, IS_TOUCH, canvas } from './page.js';
import { state, weather } from './state.js';
import { pauseSound, play, sounds, startSound, toggleSound } from './sound.js';
import { hand, keys, player, reachPoint, stick } from './player.js';
import { learned } from './hints.js';
import { clamp } from './math.js';
import { angelKey, press, release, useKey } from './actions.js';
import { newBall } from './snowballs.js';

const clock = $('clock');
const hourSlider = $('tod');
const snowSlider = $('fall');

export function setHour(h) {
  weather.hour = ((h % 24) + 24) % 24;
  hourSlider.value = weather.hour;
  clock.textContent = new Date(
    2026,
    0,
    1,
    Math.floor(weather.hour),
    Math.floor((weather.hour % 1) * 60),
  ).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
  hourSlider.setAttribute('aria-valuetext', clock.textContent);
  state.skyDirty = true;
}

hourSlider.oninput = () => setHour(+hourSlider.value === 24 ? 23.99 : +hourSlider.value);

snowSlider.oninput = () => {
  weather.snowfall = +snowSlider.value;
  state.skyDirty = true;
};

$('sound').onclick = (e) => {
  const on = toggleSound();
  e.target.textContent = on ? 'Sound on' : 'Sound off';
  e.target.setAttribute('aria-pressed', on);
};

let canLock = false;
const mouseLocked = () => document.pointerLockElement === canvas;

document.addEventListener('pointerlockchange', () => {
  if (mouseLocked()) canLock = true;
  else {
    state.mouseDown = hand.digging = false;
  }
});

document.addEventListener('visibilitychange', () => {
  pauseSound(document.hidden);
});

// some embedded pages refuse the lock; dragging still looks around
const lockMouse = () => {
  if (!IS_TOUCH)
    try {
      canvas.requestPointerLock()?.catch?.(() => {});
    } catch {}
};

$('go').onclick = () => {
  startSound();
  pauseSound(false);
  state.playing = true;
  learned.t = state.time;
  $('intro').hidden = true;
  $('aim').hidden = false;
  $('pad').classList.add('on');
  canvas.focus();
  lockMouse();
};

const turn = (dx, dy, k) => {
  if (player.mode == 'rise') return;
  player.yaw += dx * k;
  player.pitch = clamp(player.pitch - dy * k, -1.45, 1.45);
};

addEventListener('keydown', (e) => {
  if (
    !state.playing ||
    (e.target.matches?.('input,button') && /^(Arrow|Space|Enter|Home|End|Page|Tab)/.test(e.code))
  )
    return;
  if (/^(Arrow|Space)/.test(e.code)) e.preventDefault();
  if (!e.repeat) {
    if (e.code == 'KeyE') useKey();
    if (e.code == 'KeyC') angelKey();
  }
  keys.add(e.code);
});

addEventListener('keyup', (e) => keys.delete(e.code));

addEventListener('blur', () => {
  keys.clear();
  state.mouseDown = false;
  hand.digging = false;
});

addEventListener('mousemove', (e) => {
  if (mouseLocked()) turn(clamp(e.movementX, -300, 300), clamp(e.movementY, -300, 300), 0.0021);
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

const fingers = new Map();

canvas.addEventListener('pointerdown', (e) => {
  if (!state.playing) return;
  canvas.focus();
  if (e.pointerType != 'touch') {
    if (e.button == 2) {
      if (hand.ball && hand.mode == 'idle') {
        const [x, z] = reachPoint();
        hand.ball = 0;
        newBall(x, z, 0.07);
        play(sounds.crunch, 0.3);
      } else hand.digging = true;
      return;
    }
    if (mouseLocked()) {
      state.mouseDown = true;
      press();
    } else {
      lockMouse();
      fingers.set(e.pointerId, {
        x: e.clientX,
        y: e.clientY,
        d: 0,
        look: true,
        mouse: true,
      });
    }
    return;
  }
  fingers.set(e.pointerId, {
    x: e.clientX,
    y: e.clientY,
    x0: e.clientX,
    y0: e.clientY,
    d: 0,
    look: e.clientX > innerWidth * 0.42,
  });
});

addEventListener('pointermove', (e) => {
  const f = fingers.get(e.pointerId);
  if (!f || mouseLocked()) return;
  const dx = e.clientX - f.x,
    dy = e.clientY - f.y;
  f.x = e.clientX;
  f.y = e.clientY;
  f.d += Math.abs(dx) + Math.abs(dy);
  if (f.look) turn(-dx, -dy, -0.0042);
  else {
    const a = (f.x - f.x0) / 55,
      b = (f.y0 - f.y) / 55,
      l = Math.max(1, Math.hypot(a, b));
    stick.x = a / l;
    stick.y = b / l;
    stick.run = Math.hypot(a, b) > 1.7;
  }
});

const pointerUp = (e) => {
  if (e.button == 2) hand.digging = false;
  const f = fingers.get(e.pointerId);
  fingers.delete(e.pointerId);
  if (f && !f.look) stick.x = stick.y = stick.run = 0;
  if (f && f.look && f.d < 8 && state.playing && !mouseLocked() && !(f.mouse && canLock)) {
    press();
    if (hand.mode == 'charge') {
      hand.t = 0.45;
      release();
    }
  } else if (!f) {
    state.mouseDown = false;
    release();
  }
};

addEventListener('pointerup', pointerUp);

addEventListener('pointercancel', pointerUp);

canvas.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    setHour(weather.hour + (clamp(e.deltaY, -120, 120) / 120) * 0.2);
  },
  {
    passive: false,
  },
);

for (const b of document.querySelectorAll('#pad button')) {
  const c = b.dataset.k;
  b.onpointerdown = (e) => {
    e.preventDefault();
    if (c == 'KeyE') useKey();
    else if (c == 'KeyC') angelKey();
    else if (c == 'dig') hand.digging = true;
    else keys.add(c);
  };
  b.onpointerup =
    b.onpointercancel =
    b.onpointerleave =
      () => {
        keys.delete(c);
        if (c == 'dig') hand.digging = false;
      };
}
