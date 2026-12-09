# VCA City asset and repository research

| Area | Source | Application to VCA City |
|---|---|---|
| Globe imagery | [three-globe](https://github.com/vasturiano/three-globe), [pinned Blue Marble image](https://cdn.jsdelivr.net/npm/three-globe@2.27.4/example/img/earth-blue-marble.jpg) | The map renders the Earth image using orthographic projection and overlays fictional VCA districts. The city coordinates determine the station markers. |
| Street materials | [Concrete Pavement](https://polyhaven.com/a/concrete_pavement), [Poly Haven license](https://polyhaven.com/license) | The city uses the 1K diffuse and OpenGL normal maps. Both ship with the build. Poly Haven publishes the assets under CC0. |
| Full globe engines | [CesiumJS](https://github.com/CesiumGS/cesium), [MapLibre GL JS](https://github.com/maplibre/maplibre-gl-js) | Candidates for real geographic terrain and tile layers if geographic navigation becomes a requirement. Imagery and terrain providers have their own terms and operating costs. |
| Street construction | [3DStreet](https://github.com/3DStreet/3dstreet) | Reference for assembling roads and streets by cross section. Review each asset's provenance before importing models. |
| Human customization | [MakeHuman](https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md), [three-vrm](https://github.com/pixiv/three-vrm) | Candidate pipeline for a rigged mesh with clothing, morph targets, and facial expressions. MakeHuman core exported assets are CC0. Check clothing and avatars acquired separately. This release maps a local portrait onto the current avatar. |
| Touch | [NippleJS](https://github.com/yoannmoinet/nipplejs) | Alternative for dynamic joystick placement. VCA uses pointer capture with separate movement and camera contacts. |
| Rail vehicles and track | [Open Rails](https://github.com/openrails/openrails), [Kenney Train Kit](https://kenney.nl/assets/train-kit) | Open Rails is a desktop simulator and a reference for rolling-stock behavior. Kenney provides CC0 low-poly rail vehicles and modular tracks. A detailed train will need a suitable exterior, cab, bogies and reduced-detail meshes with a documented model license. The VCA stations use original shelters and guideways. |

The playable vehicle uses [Innerscene’s CC0 two-section light rail vehicle](https://www.innerscene.com/tools/library/3d-parts/light-rail-vehicle-2-sections-on-ballasted-track-52769f3d). The build separates the stationary ballast, rails and sleepers from the moving model. Doors, interior seating, glazing, roof equipment and bogies travel with the train.

To populate the image assets locally, run `node scripts/world-assets.mjs`. The development and production build scripts include this step.
