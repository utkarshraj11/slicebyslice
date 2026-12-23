# Slice by Slice: NYC + Hoboken pizza review map

A personal pizza-review site. It shows a pixel-art, isometric 3D map of New York City and Hoboken, in the style of isometriccities.com's landmark dioramas: one connected little city on a floating diorama plate, Hoboken across the Hudson on the west, Manhattan in the middle, Brooklyn across the East River on the east. Each pizzeria the owner visited is a storefront with a pin. Clicking a pin opens a review card with a rating, a written review and two photos.

It's a **Vite + React + TypeScript + three.js** app. (It started as a single SVG `index.html`, in git history. A later SVG engine built from real NYC tax-lot / OpenStreetMap data, with real street layouts, is in git history (commit `81a990c`, before the rewrite); the three.js rewrite replaced it on `main` in Nov 2026.) The only outside resource is Google Fonts (Fraunces and DM Sans), and the page falls back to system fonts without it.

```bash
pnpm install
pnpm dev        # dev server on https (vite-plugin-mkcert), also on the LAN IP for phones on the same Wi-Fi
pnpm build      # typecheck + production build to dist/ (static, base './', host anywhere)
pnpm typecheck
```

```
index.html                 Vite entry (fonts + #root)
src/data/places.ts         RATING_MAX, PLACES, HOODS, HOOD_ORDER: the content
src/data/rows.ts           each pizzeria and the buildings either side of it as they stand: widths, storeys, facades read off photos
src/data/real.json         real footprints, heights, addresses and storeys around each pizzeria (from tools/fetch-real.mjs)
src/world/compass.ts       Dir, quarter-turn view rotation (thetaOf, visibleAt, rotShowing)
src/world/kit.ts           class World: the builder (land, road, building, pizza, house, tree, car, boat…), pixel facade textures, seeded RNG
src/world/layout.ts        buildWorld(): the whole map, hand-placed, one commented section per neighbourhood + landmarks
src/world/map.ts           createMap(): renderer + render passes, lighting/time of day, camera framing and swings, input, DOM pins/labels, cutaway
src/world/sketch.ts        SketchPass: the "Sketch" render style (hand-drawn ink outlines, watercolour wash)
src/store.ts               UI state + actions (openPlace, focusHood, list, rotation) + hash routing
src/street/                the realistic street outside a pizzeria (Joe's so far), loaded only when opened; see "Street scene"
src/components/*.tsx       MapView, StreetView, ReviewCard, ListPanel, HoodBar, Compass, Grain, icons
src/styles.css             all CSS
public/photos/             put review photos here (empty for now)
tools/preview.mjs          headless-Chrome screenshot/smoke-test script (Playwright, software WebGL)
tools/fetch-real.mjs       one-off: real footprints, heights, addresses, storeys and aerial roof colours around each pizzeria, and which
                           buildings are its neighbours -> src/data/real.json + public/real/<id>.png (DEBUG=<dir> draws them on the aerial)
tools/fetch-street.mjs     one-off: real buildings and street trees around a pizzeria -> src/street/<id>.json
tools/street-assets.mjs    one-off: downloaded ambientCG / Poly Haven files -> public/street/
tools/street-shots.mjs     stills from the street scene on the real GPU
tools/street-photos.mjs    a pizzeria's row in street photos (Mapillary, Wikimedia Commons) on one sheet, to read facades from
```

**React vs. engine split.** React renders only the chrome (header, buttons, card, list, hood bar) plus an empty `#map` host and `.overlay` div. `createMap()` (in a `MapView` effect) owns the canvas and puts the pins and neighbourhood labels into the overlay as real `<button>`s, re-projected every frame. State lives in `store.ts` (a tiny external store read with `useSyncExternalStore`), so the camera can read which panels are open synchronously when it refits. The map reports taps through callbacks, and the store calls `map.refit()`, `setActivePin()`, `setOverview()`, `setRotation()` and `pan()` (arrow keys); `MapView` calls `setTime()`, `setStyle()` and `zoomBy()`. `buildWorld()` reseeds the RNG, so builds are deterministic (and React StrictMode's double mount is harmless; `destroy()` disposes the renderer).

---

## Current state and open items

- All 13 places are on the map with **empty `rating`, `review` and `photos`**. The card shows "coming soon" placeholders. The owner still needs to supply this content.
- Ratings are assumed to be **out of 10** (`RATING_MAX`). The owner hasn't confirmed this scale.
- The owner said prices are hard to recall, so **prices were left out on purpose**.
- A previous version is published as a claude.ai artifact. That copy won't update automatically. Host `dist/` anywhere static, such as GitHub Pages, Netlify or Vercel.
- **Pixel-diorama rewrite (Nov 2026, merged to `main`)**, asked for by the owner after the SVG map "didn't look great": matching real scale was hurting the design, so the map is now hand-placed and shortened, with one or two famous landmarks per neighbourhood, but still one connected map in real geography ("hoboken to left of manhattan, dumbo and brooklyn to the right"). Each pizzeria is on its real street and side, checked against the tax records in Nov 2026: seven had been on the wrong side and moved across with the owner's OK (Benny's to the west side of Washington St, Basile's to the east side at the Newark St corner, Panello to the west side of Monroe St at the plate's west edge, Mama's Too and John's across Bleecker, Grimaldi's to the north side of Front St on Ignazio's block, Upside to the south side of Wall St). The owner's other asks still hold: Benny Tudino's across Washington St from Basile's, Panello on Monroe St, a basketball court across the road from Joe's. The riverfront that was "behind Benny's" is now behind Basile's; the owner agreed to that when approving the move.
- Landmarks: the Weehawken cliffs (the Palisades: a rock plateau north of Hoboken, its east face broken into basalt columns that you see when looking from the north-east; Boulevard East with houses on top; River Road, the riverside walkway and the Port Imperial ferry terminal below); Newport, Jersey City, south of the rail yards (glass towers along Washington Blvd, the mall and its parking lot, the Hudson River Waterfront Walkway with railing, lamps and benches, a marina; its docks stop clear of the Hudson ferry lane at x −34); the Lackawanna rail yards south of the Terminal (ten tracks, platforms under green canopies, signal gantries, parked NJ Transit-style trains, two trains shunting back and forth: movers with `bounce`); the Greenpoint / North Williamsburg waterfront north of DUMBO (Newtown Creek along the top edge and the wastewater plant's silver digester eggs, Greenpoint Landing towers, a riverside walkway and Kent Ave, four piers: Transmitter Park, a pier shed, a NYC Ferry stop with a moored ferry, benches; lofts and rowhouses, Bushwick Inlet Park, the old Domino refinery and smokestack, without its sign; piers stop at x 18, clear of the East River ferry lane at x 17); Hoboken Terminal and clock tower; Central Park, Columbus Circle, Hearst Tower, Port Authority, Times Square billboards (brand-free), the Empire State Building; Hudson River Park and Pier 45, Washington Square and its arch, the West 4th St courts; the Stock Exchange, Federal Hall, the Battery and Castle Clinton; the Brooklyn Bridge; Brooklyn Bridge Park and the carousel, the DUMBO clock tower building; Prospect Park; the B/Q cut and Avenue J station; the Statue of Liberty.
- Brooklyn between DUMBO and Midwood is hand-placed with the same detailed buildings as the neighbourhoods (`fillBlock`), each area anchored by landmarks: Downtown Brooklyn (Borough Hall and its cupola, the tall dark tower, the savings bank clock tower with its gold dome, the rust-coloured arena), Brooklyn Heights / Prospect Heights brownstones, Prospect Park and its lake, Grand Army Plaza's arch and fountain, the library, Park Slope, and Green-Wood Cemetery (headstones, Gothic gate). The owner found the earlier pale `World.context` filler there "soulless". The land added to fill the rectangle (Jersey shore north and south of Hoboken, Greenpoint/LIC) is plain ground apart from hand-placed landmarks (the Weehawken cliffs, the Lackawanna yards, Newport, the Greenpoint waterfront): the owner found it "soulless" filled with repeated context blocks, so don't fill it that way again.
- **Real rows (Nov 2026)**, asked for by the owner ("the building next to Benny Tudino's should be exactly how it is in real life"): each pizzeria and the buildings either side of it are built as they stand, in Pixel and Sketch: true frontage widths and storeys from the tax records (NYC PLUTO and Building Footprints, NJ MOD-IV parcels, OpenStreetMap), walls, windows, cornices, shopfronts, awnings, fire escapes and roof colours read off street photos (Mapillary 2018–2026, Wikimedia Commons) and the aerials, in `src/data/rows.ts`. Towers are compressed like the rest of the skyline (`unitsOf`). The map's blocks are shorter than real ones, so `realRow` keeps the pizzeria whole where it can and crops neighbours' far ends at the block's ends. Where the block is too short: Pop's tower is cropped to its 2.4-unit block and its neighbour, 4 Columbus Circle, has no room (the map has no 58th St); Ignazio's and Grimaldi's buildings are cropped. Not read off a photo (no usable one): L'Industrie's three buildings and Lazzara's own facade (storeys and widths are real; colours are guesses); Pop's and Upside's storefront colours. The owner should check those.
- **Rotation** is free: drag left/right to turn (asked for by the owner, like Pocket City). The store still keeps the nearest quarter view (`state.rot`) for Q/E, the compass buttons and auto-rotating to a storefront, which swing smoothly to exact quarter views.
- Performance (quality-pass branch): each building is one mesh with one atlas material (facades, roof and cornice packed into one canvas), its rooftop things merged into one vertex-coloured child, and low flat-colour scenery merged into two meshes in `finish()`. About 1,100 draws per pass and ~3,250 per frame (colour + outlines + shadows), down from ~11,750 on main before the pass. Not yet measured on a real phone.


### The owner's preferences (learned the hard way; follow them)

- **Character over filler.** Repeated generic blocks read as "soulless": fill space with hand-placed landmarks and the detailed `fillBlock` buildings, or leave it as plain ground. Never bring back pale repeated filler.
- **Design over scale.** Real geography and each pizzeria's real street and side matter; true distances and sizes don't. Shorten freely.
- **Pocket City (april-zhu.com/pocketcity) and isometriccities.com are the visual references.** Match their techniques with our own models; never copy their images.
- Pixel art at 3 CSS px per pixel was "too pixelated": keep `PIXEL_CSS` around 1.5.
- Controls are **orbit style** (drag turns, click to travel), chosen over drag-to-pan.
- Labels must never cover a pin. No guided tour. The card links to Google Maps.
- The owner reviews visually: after any change to the map, screenshot it (see "Previewing and testing") and look before reporting it done.

## Editing content (the most common task)

The review data is in `src/data/places.ts`, under the comment `YOUR REVIEWS LIVE HERE`:

```ts
export const RATING_MAX = 10;
export const PLACES: Place[] = [
  {id:'joes', hood:'village', name:"Joe's Pizza", address:"7 Carmine St, New York, NY 10014",
   rating:null, review:"", photos:[null,null]},
  ...
];
```

- `rating`: a number such as `8.5`, or `null`. Once it's set, the pin shows the number instead of the slice icon, the card fills in the slice meter, and "By rating" in the list ranks the place.
- `review`: plain text. Line breaks are kept (`white-space: pre-line`).
- `photos`: up to two image sources. Put files in `public/photos/` and use relative paths like `"photos/joes-1.jpg"` (resolved against the app's base URL by `photoSrc`), or `data:` URLs. Resize photos to about 1200px wide and under 300KB each.
- `id` is also the deep link. `#joes` opens that review directly. `#village`, `#dumbo` and the other neighborhood ids open a neighborhood.
- `hood` must be a key of `HOODS`: `hoboken`, `midtown`, `village`, `fidi`, `dumbo` or `midwood`.
- The order of `PLACES` is the order the card's Prev/Next buttons follow.

### Verified places (confirmed from web sources, Nov 2026)

| id | Name | Address | Neighborhood |
|---|---|---|---|
| bennys | Benny Tudino's | 622 Washington St, Hoboken, NJ 07030 | hoboken |
| basiles | Basile's Pizza | 89 Washington St, Hoboken, NJ 07030 (owner confirmed) | hoboken |
| panello | Panello | 720 Monroe St, Hoboken, NJ 07030 (Monroe Center) | hoboken |
| pops | Pop's Pizza | 975 8th Ave, New York, NY 10019 (not "Famous Pop's" at 840 8th Ave) | midtown |
| lazzaras | Lazzara's Pizza Cafe | 221 W 38th St, 2nd floor, New York, NY 10018 | midtown |
| lindustrie | L'Industrie Pizzeria | 104 Christopher St, New York, NY 10014 | village |
| mamas | Mama's Too | 325 Bleecker St, New York, NY 10014 (West Village location, not the Upper West Side original) | village |
| johns | John's of Bleecker Street | 278 Bleecker St, New York, NY 10014 | village |
| joes | Joe's Pizza | 7 Carmine St, New York, NY 10014 | village |
| upside | Upside Pizza | 65 Wall St, New York, NY 10005 | fidi |
| ignazios | Ignazio's Pizza | 4 Water St, Brooklyn, NY 11201 | dumbo |
| grimaldis | Grimaldi's Pizzeria | 1 Front St, Brooklyn, NY 11201 | dumbo |
| difara | Di Fara Pizza | 1424 Avenue J, Brooklyn, NY 11230 | midwood |

The owner's original list had misspellings (for example "Di Farra" and "Carmaine St"). The table above shows the corrected names.

---

## Architecture

1. **Data** (`src/data/places.ts`): `RATING_MAX`, `PLACES`, `HOODS` (name, subtitle, dot color), `HOOD_ORDER` (order of the list's neighborhood groups).
2. **Builder kit** (`world/kit.ts`): `World` collects meshes into `root`, plus `pins`, `hoods` (bounds), `movers`, `windows` (materials lit at night) and `glow` (always lit).
3. **The map** (`world/layout.ts`): one hand-placed section per neighbourhood. They read like a layout script; keep it that way.
4. **Live map** (`world/map.ts`): rendering, camera, input, overlay.
5. **UI** (`src/store.ts`, `src/App.tsx`, `src/components/`): review card (with an "Open in Google Maps" link built from name + address), list panel, neighborhood bar, hash routing, keyboard. The guided tour was removed at the owner's request (Nov 2026).

### World coordinates

- **x = east, z = south, y = up.** 1 unit ≈ 4 m ≈ one storey; a block is ~6 units, a street 2–4. Shortened everywhere: the scale bar is only true within a block.
- **The plate is exactly the land's bounding rectangle** (x −76..68, z −74..76; the owner asked for the water's boundary to touch the edges of Hoboken, Manhattan and Brooklyn), cut like a map tile: landmasses run to the edges wherever they continue in life and show an earth cross-section there (`W.land` boxes go down to the plate's bottom); the rivers run off the top edge. Landmasses: New Jersey x −76..−38 (the whole west edge: Weehawken, Hoboken, Jersey City); Manhattan x −30..12 (Central Park z −74..−62, Midtown −60..−24, Village −22..12, FiDi 14..40, the Battery to 46); Brooklyn x 22..68 (the whole east edge: Greenpoint/LIC to the north, DUMBO z 8..32, Midwood x 44..68, z 50..76); Liberty Island x −24..−14, z 56..66. Water is the gaps: the Hudson x −38..−30, the East River x 12..22, the harbour south of the Battery. The plate is inset 0.02 so the land's cut faces don't z-fight with it.
- The Brooklyn Bridge runs along x at z 19.6..24 from the FiDi anchorage (x 2..8) to the DUMBO one (x 30..35), towers in the river at x 13.2 and 19.2.
- Hoboken's bounds reach the plate's west edge (x −76) because Panello's row stands on the west side of Monroe St.
- Neighbourhood bounds (`hood(id, x0, z0, x1, z1, y1)` in layout.ts) are what the camera frames and what a tap on the map resolves to; `y1` is the tallest thing in it.

### Builder API (`World`, all coordinates are min corners)

Ground (flat slabs, no shadow): `land`, `pave`, `park`, `slab(…, colour, top)`, `road(x0, z0, w, d)` (dashed centre line when ≥ 2.6 wide). Slab heights stack: pave 0.05 < park 0.08 < road 0.1.

Objects: `building(x0, z0, w, d, floors, wall, {fronts, shop, glass, tank, roof, cornice, y0})` (pixel facade textures at 8 px per unit, styled by the wall colour: brick with lintels, sills and fire escapes, brownstone with pale trims, limestone with string courses, glass curtain wall with mullions; shopfronts get a coloured sign band; roofs get gravel, AC units and skylights; `fronts` get a shopfront when `shop`; roofs vary by the seeded RNG: masonry of 10+ storeys often steps back for its top 2–3, mid-rises sometimes get a roof garden with small trees, others a stair bulkhead), `pizza(id, x0, z0, w, d, floors, wall, front, {sign, awn, glass, tank})` (building + awning + name sign + a glowing double-faced rooftop sign with a slice + a short queue + **registers the pin**; every place id needs exactly one; with a real row it only says where: its street, facing and spot along the block), `realRow(id, row)` (run after the layout: rebuilds the pizzeria and its neighbours from `src/data/rows.ts` at true width, its shopfront where the hand-made one was, pushed against the cross street at a `corner`, cropped where the block is short, no deeper than 4.2 units or half a two-sided block; removes the hand-made pizzeria and its queue and any hand-placed building, tree or person in the way; party walls are blank; marks the row `userData.row` so the cutaway leaves it; sets `pin.row`), `building(…, {look, blank, hip})` (`look`: a facade as it stands, see `Look` in kit.ts: style, bays, rows, trim, sign bands, frame, fire escape colour, window awnings; `blank`: windowless sides; `hip`: a pyramid roof of that colour), `storefront`, `house` (gabled frame house with porch), `tree(x, z, s, y0, forest)` (a soft cluster of four blobs; all trees are `InstancedMesh`es built in `finish()`, so the cutaway skips them), `forest(x0, z0, x1, z1, step)` (a dense forest on a darker floor, detail RNG, low-detail crowns; the inland Brooklyn east of the Greenpoint waterfront, asked for by the owner), `person` (instanced), `lamp`, `box`, `cyl`, `prism`, `at(mesh, x, y, z, ry)`. Layout helpers: `fillBlock` / `grid` (rows of buildings 0.8 back from the kerb on both long sides of each block, skipping reserved rects), `temple`, `billboard`, `trees`.

Zebra crossings are automatic: `finish()` puts them on every arm of every place two `road`s cross.

**Two RNGs.** `rnd` is the layout's stream; texture and rooftop detail use `trnd`, a separate stream, so adding detail never re-rolls the approved layout. `burnLegacyDraws` keeps `rnd` consuming exactly what the old 4-px facades did. Never draw layout decisions from `trnd`, and never add `rnd` calls to detail code. The real rows and patches run last in `buildWorld()` (nothing after them uses `rnd`), and `detailState()` puts `trnd` back after them, so editing `rows.ts` changes nothing else on the map. Moving a pizzeria: change only its `pizza(...)` position and facing (that keeps `rnd` where it was), leave the old skip rect, and fill the old spot in the late section of layout.ts.

Movers: `car(axis, a, b, c, speed, colour, {bus, y})` loops from a to b along `axis` at the other coordinate c (a `Mover` with `bounce: true` goes back and forth instead, like the shunting trains); `boat(...)` the same on the water.


### Rendering and look

- `WebGLRenderer` at the device pixel ratio (max 2) → `RenderPixelatedPass` (one art pixel = `PIXEL_CSS` = 1.5 CSS px; the owner found 3 too pixelated; outlines from depth and normal edges) → `OutputPass`. Textures are tiny canvases with `NearestFilter`: 4 px per unit, windows 1×2 px, some lit (an emissive mask).
- **Two render styles**, switched by the "Pixel / Sketch" button (`map.setStyle(k)`), independent of the time of day:
  - **Pixel** (default): `RenderPixelatedPass`, as above.
  - **Every screen opens in Pixel, Day** (the owner tried Sketch as the phone default and went back); the buttons switch. Sketch is not cheaper to draw than Pixel (full resolution, 4× MSAA, a second render for the outlines).
  - **Real buildings in Sketch.** Around each pizzeria, Sketch shows real buildings (after Pocket City's field notes): NYC Building Footprints (NYC Open Data) or OpenStreetMap for Hoboken, roof heights from the data, roofs textured from NYS ITS 2022 / NJOGIS 2020 aerial photos with each roof's median colour mixed in. `tools/fetch-real.mjs` fetches them once (geocoding by name, the frontage pointed at the street named in the address); `World.realPatch` turns them so the real street side faces the storefront, lines the real facade up with the pizzeria, clips them to the pizzeria's map block around its real row (the row's own buildings, `self` and `side` in real.json, are built by `realRow` in both styles), and hides (`pixelOnly`) only the hand-placed buildings a real one stands on. The aerials load the first time Sketch is switched on (`loadAerials`). Seven places (Joe's, Panello, Pop's, Lazzara's, Mama's Too, Upside, Grimaldi's) have no room for real buildings around their row, so `public/real/` holds only the other six; if a layout change makes room, fetch that place's again. A credit line shows in both styles (OSM's licence requires it; it also credits the street photos), with the aerials added in Sketch.
  - **Sketch** (`world/sketch.ts`, `SketchPass`), after Pocket City's illustrated look, which the owner asked for as an option: full resolution with 4× MSAA, ink outlines from a second render of normals + depth (depth jumps = silhouettes, normal changes = creases), wobbled by low-frequency noise and uneven in pressure so they read as hand-drawn, and colours a little more saturated, lightly washed toward the paper, with pigment grain. Ink and paper tones follow `TIMES` (`setTones`). Tuning knobs are the constants in the shader (edge thresholds, wobble 2.2 px, wash .1).
- Light: hemisphere + one shadow-casting sun (`BasicShadowMap`, 2048², covers the whole plate). `TIMES` in map.ts: day / dusk / night set background, light colours, water colour, and how bright the lit windows and the glowing things are. The "Day / Dusk / Night" button calls `map.setTime(k)`.
- Palette: cream paper `#f3efe5` around the plate, teal water, brick / brownstone / limestone / glass building palettes in kit.ts, tomato accent `#d9473a`. Keep new things blocky and low-poly: boxes, cylinders, prisms, soft round tree clusters.
- **Don't draw** real brand logos, copyrighted characters or copies of public artworks (no Charging Bull; Times Square billboards are abstract). Restaurant names on their own signs are fine. Don't copy isometriccities.com's images; match the technique, make our own models.

### Camera, input, overlay (`map.ts`)

- Orthographic camera at the true isometric tilt, looking at `target` (on the ground) from azimuth `theta` (`thetaOf(k)`: k = 0 from the south-west, 1 north-west, 2 north-east, 3 south-east); `viewH` is the visible height in world units.
- `fit(bounds, theta)` frames a box minus the screen areas covered by the header, panel and hood bar (`avail()`); `refit()` frames the open place (±11 units), else the neighbourhood, else the whole map (phones: Manhattan and Brooklyn). `flyTo` eases target, zoom (with a slight zoom-out bump) and theta together; `setRotation(k)` swings the short way round.
- Scrolling over a pin or label zooms the map too (the overlay forwards `wheel` to the map).
- Input, **orbit style** (the owner chose it over Google-Maps-style drag-to-pan): the camera orbits whatever is framed and travelling is done by clicking (a neighbourhood, a pin or building, the hood bar, "Whole map"), which flies there.
  - **Left-drag turns** freely (`TURN` rad/px, content follows the cursor). A flick coasts a little (`SPIN_MAX`, `SPIN_DECAY`: at most ~30°); a drag that stopped before release doesn't. `keepTheta` makes later framing keep the user's angle until a quarter turn is asked for (Q/E, compass buttons, auto-rotating to a storefront).
  - Wheel: a mouse wheel zooms at the cursor; a trackpad **pinch** (wheel + `ctrlKey`) zooms; a trackpad **two-finger swipe** pans. Browsers don't label the device, so `onWheel` guesses (pixel mode with sideways, fractional or small steps = trackpad): a `shortcut:` comment marks it.
  - Moving by hand is secondary: two-finger swipe, right/Shift-drag, arrow keys (when no card is open; ←/→ step between reviews when one is), two fingers on touch (pinch-zoom + pan). One finger on touch turns.
  - Zoom out stops just past the "Whole map" framing for the screen (`ZOOM_OUT_GIVE`; on phones that is the phone overview), zoom in at 10 units. Panning is clamped per screen axis (`clampTarget`, also after turns): where the view is wider than the island, the island stays near the middle (it may drift 15 % of the half-view); where narrower, the screen edge may pass the island's edge only a little (`PAN_GIVE`). The owner asked for this after zooming out and panning left the island in a corner on bare paper.
  - **Idle drift**: on the whole-map view with no panel open, after `IDLE` s without input the map turns slowly (`DRIFT` rad/s); any input stops it. Off with `prefers-reduced-motion` (as is the flick momentum).
  - The loop keeps the store's `state.rot` at the nearest quarter view (`onRotate`) whenever the angle crosses one.
- Taps: a pizzeria's projected outline on screen opens its review even when a nearer building hides it (its pin is always on top); otherwise the first *visible* raycast hit decides (raycasting ignores `.visible`, and the cutaway hides buildings): a pizzeria's meshes (`userData.place`, set in `pizza()` and `realRow()`) or the pavement in front of it open the review, anything else resolves to a neighbourhood by its bounds.
- The compass needle follows the camera continuously: `apply()` writes the screen angle of north to the CSS variable `--north`.
- **Cutaway**: when a card is open, after the camera settles, every building between the camera and the open storefront whose screen box overlaps it is hidden (`cutaway()`), so layouts can stay true to life. The open place's own row stays: its neighbours stand flush with the storefront, so they never hide it. Opening a place also auto-rotates so the storefront faces the camera (`rotShowing` in the store).
- Pins and labels are DOM buttons in `.overlay`, projected each frame; tags show when zoomed in (`.near`), labels only in the overview (`.ov`). A tag sits right of its pin, else left (`.tagleft`), else hides (`.tagless`, shown on hover) so tags never cover each other or a pin; the open place's tag always shows. Each label tries spots around its neighbourhood (under the side nearest the camera, centred or shifted; above the far side; off either side; each spot is where a line from the centre crosses the edge, so it moves smoothly with the view) and takes the first that covers no pin and no label already placed. If none is clear (crowded phone screens) it hides (`.crowded`) rather than cover a pin.
- `prefers-reduced-motion` freezes movers and makes camera moves instant, and the loop then draws only when `dirty` (or `cutDirty`) is set: any new code that changes the picture must set it.
- Without WebGL `createMap` throws; `MapView` shows a message and the list and cards keep working.


## Street scene (branch `street-level`, Dec 2026)

The owner finds the pixel map unimpressive and wants the realistic look of bikearoundnyc.com for the map itself. Agreed order: (1) Joe's block at street level, as the test of whether we can reach that standard; (2) the city from the air in the same style; (3) the other 12 pizzerias. The pixel map stays until the owner says to switch.

- "Step onto the street" on the card (`STREETS` in store.ts) or `#joes/street`. `StreetView` imports `src/street/street.ts` on demand; the pixel map stops drawing meanwhile (`pause`).
- **Two fixed viewpoints, no walking and no flight down** (the owner's choice, Dec 2026, to cut the work): you start across the street from Joe's and look around (drag or arrow keys); clicking Joe's or "Step inside" glides through the door to one spot inside, where you look around; clicking the front from inside or "Step outside" goes back. `SPOTS`, `PATH` and `FRONT` (the clickable front) in `joes.ts`. Only what shows from those two spots needs detail.
- Coordinates: metres, x along Carmine St toward Sixth Ave, z from the shopfronts toward Father Demo Square, y up; at true scale, unlike the pixel map.
- `kit.ts` `Batch` (one mesh per material; a `Frame` is a local right/up/out system) and materials (textures are divided by their mean, so a vertex colour is the final colour; `room` ray-traces a room behind each window); `buildings.ts` facades from footprints; `joes.ts` the hand-placed block, the square, the church, the viewpoints; `shop.ts` Joe's shopfront and interior, with its own materials (`userData.inside`: lit by a capture of the room, not the sky), and its own 2048² picture canvas; `trees.ts`, `cars.ts`, `signs.ts` (one lettering atlas); `street.ts` renderer, light, input, the way in and out.
- Light: sun aligned with the photographed sky, then a cube capture of the street itself for reflections. Shadows are drawn once (static). The loop skips a frame while the GPU is busy and lowers the pixel ratio when slow.
- Real (city data): footprints, heights, tree positions, kerb widths, storeys. Read off photos (Dec 2026): Joe's sign and awning wording, black front with ATM / door / window, tin ceiling, tiled counter, green panelling, photo walls; the Carmine row and Bleecker corner facades, the church front, the fountain, the bike dock; the Sixth Ave bike lane from city sources. Guessed: sizes and positions inside Joe's, its floor, poster wording ("Since 1975"), the church's Bleecker side, bed layout, everything further off. Other shops' names are invented; the framed photos are drawn and faceless; cars carry no badges.
- Joe's stands where it does in life (Commons photos, 2018 and 2022): the last shop at the right-hand end of its building, the flats' door left of it, the neighbour's door right of it (`Style.door`). It is still about 1.5 m wider than in photos. Moving it means moving `SPOTS`, `PATH`, `FRONT`, the stand-up tables and the light capture in street.ts.
- `carGlass` is see-through (cars have cabins); use `darkGlass` for a pane with nothing built behind it. About 14k triangles per car.
- `pnpm build && pnpm preview`, then `node tools/street-shots.mjs s -4,10.4,-0.39,0.1` (x,z,yaw,pitch) writes `shots/s_0.jpg`. Playwright's own page screenshots stall on this scene; the tool reads the canvas.

## Previewing and testing

```bash
pnpm exec playwright install chromium            # once
pnpm build && pnpm shots             # whole map + every neighborhood, desktop (serves dist/)
pnpm shots --mobile                  # same at 390×844
pnpm shots --place joes              # opens a review card
pnpm shots --url http://localhost:5173   # shoot the running dev server instead
pnpm shots --hood dumbo --zoom 6 [--at x,y]   # zoom in N wheel steps at 2x
```

Street photos for reading facades: `node tools/street-photos.mjs <id> [since]` puts Mapillary views of the pizzeria and each neighbour (360° photos flattened toward the facade) and nearby Commons photos on `shots/photos/<id>.jpg`. It needs a Mapillary client token in `~/.mapillary-token` (never in the repo).

`pnpm shots` (desktop) also runs regression checks and exits 1 when one fails: compass reset, a drag released over a pin, Back closing the card, `#joes/street` not rewriting its address, the page without WebGL. The Pages workflow runs it (`--hood village --place joes`) before every deploy.

Screenshots go to `shots/`. Navigation in the script uses the URL hash. Headless Chrome runs WebGL in software (SwiftShader), so the printed frame rate is far below a real GPU's (on an Apple M5 via `chromium.launch({ channel: 'chrome', args: ['--use-angle=metal'] })` it holds 60 fps), and "GPU stall due to ReadPixels" warnings come from taking screenshots. Look at the screenshots after **any** layout change, from more than one rotation (press `q` in the page, or open a place to trigger auto-rotation).
