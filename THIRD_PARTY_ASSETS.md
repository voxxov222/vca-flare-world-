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
| `asphalt-diff.jpg`, `asphalt-normal.jpg`, `asphalt-rough.jpg` | Poly Haven “Asphalt 04”, 1K: https://polyhaven.com/a/asphalt_04 | CC0 |
| `concrete-diff.jpg`, `concrete-normal.jpg`, `concrete-rough.jpg` | Poly Haven “Concrete Panels”, 1K: https://polyhaven.com/a/concrete_panels | CC0 |
| `brick-diff.jpg`, `brick-normal.jpg`, `brick-rough.jpg` | Poly Haven “Brick Wall 006”, 1K: https://polyhaven.com/a/brick_wall_006 | CC0 |
| `metal-diff.jpg`, `metal-normal.jpg` | Poly Haven “Metal Plate 02”, 1K: https://polyhaven.com/a/metal_plate_02 | CC0 |
| `bark-diff.jpg`, `bark-normal.jpg`, `bark-rough.jpg` | Poly Haven “Bark Brown 02”, 1K: https://polyhaven.com/a/bark_brown_02 | CC0 |
| `grass-diff.jpg`, `grass-rough.jpg` | Poly Haven “Grass Ground”, 1K: https://polyhaven.com/a/grass_ground | CC0 |
| `rock-diff.jpg`, `rock-normal.jpg`, `rock-rough.jpg` | Poly Haven “Rock Wall 02”, 1K: https://polyhaven.com/a/rock_wall_02 | CC0 |
| `leaves-color.jpg`, `leaves-opacity.jpg` | ambientCG “Leaf Set 001”, 1K color and opacity: https://ambientcg.com/a/LeafSet001 | CC0 |
| `blades-color.jpg`, `blades-opacity.jpg` | ambientCG “Foliage 004”, 1K color and opacity: https://ambientcg.com/a/Foliage004 | CC0 |
| `sky-day.hdr` | Poly Haven “Kloofendal 48d Partly Cloudy (Pure Sky)”, 1K HDR: https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky | CC0 |
| `sky-dusk.hdr` | Poly Haven “Venice Sunset”, 1K HDR: https://polyhaven.com/a/venice_sunset | CC0 |
| `sky-night.hdr` | Poly Haven “Dikhololo Night”, 1K HDR: https://polyhaven.com/a/dikhololo_night | CC0 |
| Poly Haven license page | https://polyhaven.com/license | CC0 |
| ambientCG license | https://ambientcg.com/about (assets are CC0) | CC0 |

The daytime, dusk, and night photographs are the visible sky and the light on the buildings (image-based lighting). A simple procedural room probe is used until the file for the current time of day has loaded. Moving cloud cards sit in front of the photograph. Window glass uses an original interior-room shader on top of these photographs; it is not a downloaded image.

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
| `audio/bed-wind.ogg` | OpenGameArt “Wind”, WolfTech, CC0: https://opengameart.org/content/wind | Quiet wind bed |
| `audio/bed-crowd.ogg` | OpenGameArt “Crowd Shouting/Speaking Ambience”, StarNinjas, CC0: https://opengameart.org/content/crowd-shoutingspeaking-ambience | Low chatter when someone is nearby |
| `audio/greet.ogg` | OpenGameArt “h-Hello?”, AuraVoice, CC0: https://opengameart.org/content/h-hello | Spoken hello when you talk to a citizen |
| `audio/bed-city.ogg` | OpenGameArt “City at Night”, tcarisland, CC-BY 4.0: https://opengameart.org/content/city-at-night | Quiet city bed. Credit tcarisland. |
| `audio/bed-traffic.ogg` | OpenGameArt “Metro City”, tcarisland, CC-BY 4.0: https://opengameart.org/content/metro-city | Distant traffic. Credit tcarisland. |

Current quiet soundscape: the bundled audio inventory above is retained for attribution, but the mixer no longer plays the sci-fi engine, computer hum, metal impacts, bell, crowd shouting or canned greeting. It uses filtered, crossfaded wind and city recordings, one distant traffic source, concrete footstep samples triggered by actual grounded movement, and quiet door cues. Train rolling ambience is a filtered version of the existing Metro City recording (not a dedicated train recording). No generated noise replaces missing recordings. The speech synthesis arrival announcement is opt-in and follows the train/master volume. Sound starts after a click, tap or key press; the collapsible Sound panel exposes master, ambience, traffic, train and footsteps controls.

## What was considered and not added

Cesium and MapLibre can draw real-world terrain. This city is a fictional circular business district in a Three.js scene, not a geographic map. Replacing the renderer with Cesium would throw away the districts, the skytrain, and the walking controls. The existing transit globe stays as the schematic world map. Real terrain is a separate project, not a fit for this architecture.

KTX2/Basis texture compression and Draco or meshopt geometry compression were not applied. The new surfaces are 1K JPEGs, which browsers decode without an extra WASM transcoder. Shipping the Basis transcoder would add a large script and a startup decode step that does not pay for itself on this set. The light-rail file is already about one megabyte. Textures use JPEG with mipmaps.

Quaternius, MakeHuman, and three-vrm were not imported. The people walking the streets are the project’s existing articulated citizens, with a small bag and a breathing motion added. Swapping them for a new character pipeline would be a separate art pass.

## City transit preview

The Sky Line, Street Line, and Metro (rails, platforms, stairs, tunnels, trains, signs, and interiors) are original geometry built for this project. They use the city’s existing lights, post-processing, and CC0 environment images. No new downloaded model was added for them. Station and carriage text says “Preview” because the service is fictional.

## Original work

Streets layout, district building masses, the skytrain interior, the elevated loop, street signs, and the shore rocks’ placement are original to this repository. Tree leaves and grass blades use the CC0 atlases above. The hills, the harbour ring, and the building window rooms are original geometry and shaders. The city bed and traffic bed are the CC-BY recordings credited above.
