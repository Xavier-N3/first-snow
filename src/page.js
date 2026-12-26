export const $ = (id) => document.getElementById(id);
export const canvas = $('view');
export const IS_TOUCH = matchMedia('(pointer:coarse)').matches;
export const REDUCED_MOTION = matchMedia('(prefers-reduced-motion:reduce)').matches;
