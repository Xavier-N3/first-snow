// Things several modules read and change.
export const state = { time: 0, playing: false, mouseDown: false, skyDirty: true };

export const weather = {
  hour: 15.75,
  snowfall: 0.3,
};

export const camera = [0, 0, 0];

export const view = {
  forward: [0, 0, -1],
  right: [1, 0, 0],
  up: [0, 1, 0],
  tanX: 1,
  tanY: 1,
};

export const gust = [0, 0];
