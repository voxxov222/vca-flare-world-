# Realistic environment pass

The city is still the same circular business district: the same nine buildings, the same streets, the same skytrain, and the same walking controls. This pass changes how that city is drawn.

## What you see

- Photographic daylight, sunset, and night skies light the streets. The sky you see is that photograph, with a thin layer of moving cloud in front of it.
- Building faces are concrete, brick, or metal, with glass that reflects the sky and shows a simple room behind each window. Some windows are lit after dusk.
- Avenues are asphalt with pale lane paint, concrete sidewalks, and curbs. Street lamps near the camera cast a warm pool of light at dusk and at night.
- Trees use photographed leaves and bark. Grass blades are a photographed atlas and bend in the wind. Both thin out with distance.
- Outside the built-up streets there is a grass field, a harbour ring of water, and a ridgeline. A ring of collision keeps people on the shore.
- The picture is graded with AgX tone mapping, a light vignette, bloom on the bright windows, SMAA smoothing on the higher settings, and ambient occlusion on the highest setting.

## Quality

Low skips the heavy picture processing, the mid-rise blocks, and the grass. Medium keeps the materials and a smaller grass count. High adds smoothing and bloom. Ultra adds ambient occlusion and a larger sun shadow. If the frame rate stays under 30, the city steps down a setting on its own.

## Release checks

1. Run the existing frozen-lockfile CI install, lint, and build.
2. Compare plaza day, street level, dusk skyline, night, and the skytrain cab window.
3. Confirm every district is still clickable and that people can still walk the avenues.
4. Read the browser console for shader errors.
