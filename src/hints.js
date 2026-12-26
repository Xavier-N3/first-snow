import { $, IS_TOUCH } from './page.js';
import { state } from './state.js';
import { hand, player } from './player.js';
import { balls, grabbable, shakeable, shots, stackSpot, undressed } from './snowballs.js';

const hintEl = $('hint');
let hintAt = 0;
export let learned = {};

export function updateHints() {
  if (state.time < hintAt) return;
  hintAt = state.time + 0.15;
  let h = '';
  const k = (key, t) => (IS_TOUCH ? t : `<b>${key}</b> ${t}`);
  if (state.playing) {
    if (player.mode == 'angel')
      h =
        player.modeTime < 1
          ? ''
          : (player.sweep || 0) < 4
            ? k('W', 'Hold to sweep your arms and legs')
            : k('C', 'Stand up and look at it');
    else if (player.mode == 'walk') {
      if (player.pushing)
        h = stackSpot()
          ? k('E', 'Lift it on top')
          : player.pushing.r < 0.2
            ? 'Walk to roll it bigger'
            : learned.roll
              ? ''
              : k('E', 'Let go of the ball');
      else if (undressed()) h = k('E', 'Give it a face');
      else if (grabbable()) h = k('E', 'Roll this ball');
      else if (!hand.ball && shakeable()) h = k('E', 'Shake the snow off');
      else if (hand.ball && !learned.throw)
        h = IS_TOUCH ? 'Tap to throw' : 'Hold <b>Left click</b> then let go to throw';
      else if (!learned.scoop && state.time > learned.t + 9)
        h = IS_TOUCH ? 'Tap to pack a snowball' : '<b>Left click</b> Pack a snowball';
    }
    if (shots.length) learned.throw = 1;
    if (hand.ball) learned.scoop = 1;
    if (balls.length > 1) learned.roll = 1;
  }
  if (hintEl.innerHTML != h) hintEl.innerHTML = h;
}
