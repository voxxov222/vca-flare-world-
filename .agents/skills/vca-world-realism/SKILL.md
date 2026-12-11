---
name: vca-world-realism
description: Use when improving VCA Genesis city realism, character models, transit stations, interiors, globe views, rendering or importing 3D assets. Preserve existing gameplay and web integrations.
---

# VCA world realism workflow

## Baseline
- Extend the existing React/Vite/TypeScript/Three.js project. Do not replace its runtime or existing wallet, Flare, news, physics, or persistence integrations without explicit approval.
- Inspect the current scene, renderer, collision, controls and asset scripts before changing them. Work on a feature branch and preview before merge.
- Prefer authored architectural meshes and real-world-scale materials over primitive building shapes. A realistic exterior alone is not a walkable interior.

## Tool selection
- Blender with https://github.com/ahujasid/mcp-for-blender is an optional local authoring workflow. Unity with https://github.com/CoplayDev/unity-mcp is an optional editor workflow; Unity glTFast (com.unity.cloud.gltfast) can export compatible geometry/materials, not arbitrary Unity scripts or shaders.
- These MCP servers require an authorized running editor and compatible client; do not claim they are installed or connected without verifying.
- Prefer CC0 assets from https://polyhaven.com and https://ambientcg.com; consider MakeHuman/MPFB core CC0 character assets. Verify each model's actual license and redistribution rights, especially for browser delivery. Do not commit restricted asset-store binaries to a public repository.
- For globe-scale content consider https://github.com/NASA-AMMOS/3DTilesRendererJS and https://github.com/CesiumGS/cesiumjs-skills; any commercial imagery/tiles require approved terms, credentials and usage budget. Do not expose private keys.

## Asset integration
1. Choose a small test district (VCANEWS plaza and its transit station). Record current desktop/mobile screenshots and actual performance measurements before changes.
2. Source or author game-ready meshes for buildings, storefronts, sidewalks, signs, seating, escalators/stairs, station platforms, rail vehicles and human NPCs. Verify scale, origin, material quality, and collision geometry.
3. Export glTF/GLB with PBR materials; use https://gltf-transform.dev to inspect, deduplicate and optimize. Use Meshopt/Draco and KTX2 only with corresponding tested loaders. Add LOD, instancing and lazy district loading where warranted.
4. Use daylight HDRI, material roughness/normal maps, contact shadows and coherent lighting; avoid excessive bloom and uniformly reflective facades. Keep accessible mobile graphics settings.
5. Wire animation, doors, stairs, elevators, pedestrian movement and transit boarding to real interactions. Preserve the full-length ride and skip option. Subway presentation screens must work with real pitch content and user-controlled narration.
6. Track actual imported assets in THIRD_PARTY_ASSETS.md and LICENSES.md (source URL, author, license/version, modification and attribution). Never use a scraped preview as an asset or invent a license.
7. Run npm run lint and npm run build where supported, then existing gameplay tests. Check mobile touch, camera and menu collapse, wallet connection, interior navigation, map and train regressions. Measure actual frame time/FPS, load size and memory on available devices; label untested devices.

## Release standard
- First deliver a playable high-detail district as a visual benchmark, then extend the pipeline to remaining districts.
- Show before/after screenshots from the running build, not concept art presented as implementation.
- Do not merge failing or unverified work. State clearly what was built, measured, blocked, and what remains.
