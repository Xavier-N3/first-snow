# First snow

A snow playground in the browser, made for a friend who has never seen snow.

![A snowman in the clearing](docs/snowman.jpg)

| | | |
|---|---|---|
| ![](docs/footprints.jpg) | ![](docs/sunset.jpg) | ![](docs/night.jpg) |

- Walk through deep powder that keeps every footprint until falling snow buries it
- Pack and throw snowballs, dig, and toss powder
- Roll balls that grow as they pick up snow, then stack a snowman
- Shake snow off the trees, or lie down and make a snow angel
- Slide the time of day from sunrise to moonlight, and the snowfall from clear to storm

## Controls

| | |
|---|---|
| W A S D | Walk. Shift runs, Space jumps |
| Left click | Pack a snowball, then hold and let go to throw |
| Right click | Dig and toss powder |
| E | Roll a ball, stack a snowman, shake a tree |
| C | Snow angel |
| Scroll | Move the sun |

There are touch controls on phones.

## How it works

Plain JavaScript and WebGL2. No engine, no libraries, no build step, and no image or sound files: the trees, textures and sounds are all generated when the page loads.

**Snow.** An 80 m square height map with about 2 cm per texel. Boots, hands and rolling balls press into it, and anything steeper than powder can hold slides back down.

**Light.** The sky is calculated from how sunlight scatters through the atmosphere, with the sun and moon where they'd be on a winter day at 47° north. Shadows inside footprints, from snowballs and from your own body are ray traced in the shaders, and so are the light shafts. Tree and hill shadows use a shadow map, because tracing every branch is too slow.

**Speed.** About 13 ms a frame at the default quality in a 1080p window on integrated Intel Arc graphics. Lots of tracks cost more, so it lowers its own resolution when frames get slow.

## Run it

Browsers don't load JavaScript modules from a double-clicked file, so it needs a local server:

```
npx serve
```

To host it, put the folder on GitHub Pages, Vercel, Netlify or any static host. There's nothing to build.

`node test/play.mjs` plays through it in headless Edge and checks the results. It needs Node 22 or newer.
