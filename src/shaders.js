const names = [
  'common.glsl',
  'sky.frag',
  'terrain.vert',
  'terrain.frag',
  'tree.vert',
  'tree.frag',
  'far-tree.vert',
  'far-tree.frag',
  'prop.vert',
  'prop.frag',
  'hands.frag',
  'composite.frag',
  'temporal.frag',
  'flake.vert',
  'flake.frag',
  'powder.vert',
  'powder.frag',
  'bloom.frag',
  'final.frag',
];
async function load(name) {
  const res = await fetch(new URL('../shaders/' + name, import.meta.url));
  if (!res.ok) throw new Error('Could not load ' + name);
  return [name, await res.text()];
}
export const source = Object.fromEntries(await Promise.all(names.map(load)));
