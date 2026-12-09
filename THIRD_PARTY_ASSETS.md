# Third-party assets and libraries

This city uses only licenses that allow shipping the work in this project: CC0, MIT, and public domain. Nothing here is a paid asset, a scraped commercial model, or a “demo only” placeholder.

The build downloads the large image and model files when you run `bun run build` or `bun run dev` (`scripts/world-assets.mjs` and `scripts/refresh-skytrain.mjs`). The short sound files are stored in the repository under `public/world-assets/audio/` so the skytrain still has sound if the Kenney download site is unavailable.

## Code libraries

| What | Source | License |
|---|---|---|
| three.js, including loaders and post-processing used by the city | https://github.com/mrdoob/three.js | MIT |
| React and the other packages in `package.json` | See each package’s own repository; versions are pinned in `bun.lock` | MIT or other terms listed in that package |

## Images and lighting

| File | Source | License |
|---|---|---|
| `earth.jpg` | NASA Blue Marble photograph distributed with the three-globe examples: https://cdn.jsdelivr.net/npm/three-globe@2.27.4/example/img/earth-blue-marble.jpg | Public domain (NASA) |
| `pavement.jpg`, `pavement-normal.jpg`, `pavement-ao.jpg`, `pavement-rough.jpg` | Poly Haven “Concrete Pavement”, 1K: https://polyhaven.com/a/concrete_pavement | CC0 |
| `sky-day.hdr` | Poly Haven “Kloofendal 48d Partly Cloudy (Pure Sky)”, 1K HDR: https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | CC0 |
| `sky-dusk.hdr` | Poly Haven “Venice Sunset”, 1K HDR: https://polyhaven.com/a/venice_sunset | CC0 |
| `sky-night.hdr` | Poly Haven “Dikhololo Night”, 1K HDR: https://polyhaven.com/a/dikhololo_night | CC0 |
| Poly Haven license page | https://polyhaven.com/license | CC0 |

The daytime, dusk, and night sky probes light the buildings and streets (image-based lighting). A simple procedural room probe is used until the file for the current time of day has loaded.

## Train model

| File | Source | License |
|---|---|---|
| `light-rail.glb` | Innerscene, “Light rail vehicle, 2 sections on ballasted track”: https://www.innerscene.com/tools/library/3d-parts/light-rail-vehicle-2-sections-on-ballasted-track-52769f3d | CC0 |

The build keeps the moving vehicle and leaves the ballast, sleepers, and static rails behind, because this city already has its own guideway. Doors, seats, poles, windows, and the route display inside the cab are original geometry built for this project, fitted around that vehicle.

## Sound

Kenney audio is CC0. Pack pages:

- Interface Sounds: https://kenney.nl/assets/interface-sounds
- Impact Sounds: https://kenney.nl/assets/impact-sounds
- Sci-fi Sounds: https://kenney.nl/assets/sci-fi-sounds
- Kenney’s general license: https://kenney.nl/support (assets are CC0)

| File in this repo | Taken from | Used for |
|---|---|---|
| `audio/engine.ogg` | Sci-fi Sounds `engineCircular_001.ogg` | Train motor, pitch follows speed |
| `audio/engine-low.ogg` | Sci-fi Sounds `spaceEngineLow_001.ogg` | Deeper motor layer |
| `audio/hum.ogg` | Sci-fi Sounds `computerNoise_000.ogg` | Quiet cab electrical hum |
| `audio/door-open.ogg` | Sci-fi Sounds `doorOpen_001.ogg` | Doors opening |
| `audio/door-close.ogg` | Sci-fi Sounds `doorClose_001.ogg` | Doors closing |
| `audio/chime.ogg` | Impact Sounds `impactBell_heavy_000.ogg` | Station chime |
| `audio/metal-0.ogg` … `metal-3.ogg` | Sci-fi Sounds `impactMetal_000` … `003` | Wheel and rail hits, faster as the train speeds up |
| `audio/step-0.ogg` … `step-4.ogg` | Impact Sounds `footstep_concrete_000` … `004` | Crowd footsteps near the plaza |

Wind, distant traffic, and the broad city bed are generated in the browser from filtered noise. Kenney’s packs are one-shots and short loops, not long city recordings, so those three layers are original synthesis rather than a redistributed sample. Station names are spoken with the browser’s built-in `speechSynthesis` voice. No paid voice service is used.

Sound starts after the first click or tap, which is what browsers require. Volume and mute are on the left side of the city view and again inside the world map.

## What was considered and not added

Cesium and MapLibre can draw real-world terrain. This city is a fictional circular business district in a Three.js scene, not a geographic map. Replacing the renderer with Cesium would throw away the districts, the skytrain, and the walking controls. The existing transit globe stays as the schematic world map. Real terrain is a separate project, not a fit for this architecture.

KTX2/Basis texture compression and Draco or meshopt geometry compression were not applied. The project does not include those encoders, and the light-rail file is already about one megabyte. Textures use JPEG with mipmaps. Adding a decoder just to shrink that one model would cost extra download and startup time on phones.

Quaternius, MakeHuman, and three-vrm were not imported. The people walking the streets are the project’s existing articulated citizens, with a small bag and a breathing motion added. Swapping them for a new character pipeline would be a separate art pass.

## Original work

Streets, district buildings, trees, grass cards, the skytrain interior, the guideway, and the synthesized ambience beds are original to this repository.
