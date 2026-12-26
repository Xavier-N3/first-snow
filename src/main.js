import './textures.js';
import { gust, state, weather } from './state.js';
import { noise2 } from './noise.js';
import { uniforms } from './gl.js';
import { move } from './movement.js';
import { updateHands } from './hands.js';
import { player } from './player.js';
import { updateWorld } from './snowballs.js';
import { updateCamera } from './camera.js';
import { updatePowder } from './powder.js';
import { refill } from './snow.js';
import { sounds } from './sound.js';
import { adaptResolution, draw } from './render.js';
import { updateHints } from './hints.js';
import { setHour } from './controls.js';
import { $ } from './page.js';

let lastTime = 0;

export function update(dt) {
  state.time += dt;
  const g = 0.55 + 0.45 * noise2(state.time * 0.11, 3) + weather.snowfall * 1.3;
  uniforms.uWind = [g * 0.85, g * 0.38 + 0.2 * noise2(state.time * 0.17, 9)];
  gust[0] += uniforms.uWind[0] * dt * 1.1;
  gust[1] += uniforms.uWind[1] * dt * 1.1;
  if (state.playing) {
    move(dt);
    updateHands(dt);
  } else {
    player.yaw = -1.05 + Math.sin(state.time * 0.05) * 0.12;
  }
  updateWorld(dt);
  updateCamera();
  updatePowder(dt);
  refill();
  if (sounds.windG) {
    sounds.windG.gain.value = 0.05 + 0.1 * g * (0.4 + weather.snowfall);
    sounds.windF.frequency.value = 260 + 260 * g;
  }
}

function loop(t) {
  const ms = Math.min(t - lastTime, 250);
  lastTime = t;
  update(Math.min(ms / 1000, 0.05));
  draw();
  updateHints();
  if (state.playing && document.hasFocus() && !state.skyDirty) adaptResolution(ms);
  requestAnimationFrame(loop);
}

setHour(weather.hour);

updateCamera();

requestAnimationFrame((t) => {
  lastTime = t;
  loop(t);
  $('go').disabled = false;
  $('go').textContent = 'Step outside';
});
