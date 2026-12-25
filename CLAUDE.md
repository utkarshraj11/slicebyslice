# Slice by Slice: NYC + Hoboken pizza review map

A personal pizza-review site. It shows a realistic 3D New York City and Hoboken from the air: Hoboken and a bit of Newport across the Hudson on the west, Manhattan in the middle, and in Brooklyn DUMBO, Prospect Park and Midwood across the East River. Clouds cover the rest of New Jersey, Brooklyn and Queens, like the locked part of a game's map. Each of the 13 pizzerias the owner visited is a storefront with a pin. Clicking a pin flies down to its front and opens a review card with a rating, a written review and two photos. You can also step inside every one of them.

It's a **Vite + React + TypeScript + three.js** app. The interface is set in Inter, self-hosted in `public/fonts`. The only outside resource is Google Fonts (Fraunces and DM Sans, for the shop signs painted in the 3D scenes); without it the signs fall back to system fonts. Earlier maps are in git history: a single SVG page, an SVG engine from real tax-lot data (`81a990c`), and the pixel-art diorama with its Sketch style (`src/world/`, removed in Dec 2026 when the realistic city replaced it).

```bash
pnpm install
pnpm dev        # dev server on https (vite-plugin-mkcert), also on the LAN IP for phones on the same Wi-Fi
pnpm build      # typecheck + production build to dist/ (static, base './', host anywhere)
pnpm typecheck  # tsc -b; plain `tsc --noEmit -p .` checks nothing (project references)
```

```
index.html                 Vite entry (fonts + #root)
src/data/places.ts         RATING_MAX, PLACES, HOODS, HOOD_ORDER: the content
src/data/rows.ts           each pizzeria and the buildings either side of it as they stand: widths, storeys, facades read off photos
src/data/real.json         real footprints, heights, addresses and storeys around each pizzeria (from tools/fetch-real.mjs); used by the tools
src/compass.ts             Dir, quarter-turn view rotation (thetaOf, visibleAt, rotShowing)
src/air/plan.ts            the street plan: grids, islands, blocks cut by streets, lots()
src/air/city.ts            buildCity(): the plan turned into buildings, streets, traffic, trees and the 13 real rows (FRONTS)
src/air/roads.ts           lanes, crosswalks, stop lines, bike and bus lanes; the riverside road's crossings
src/air/landmarks.ts       modern landmarks of Manhattan, its parks, the bridges, Governors Island
src/air/piers.ts           Manhattan's piers and ferry terminals, the ships at them, where people stroll by the water (STROLL)
src/air/brooklyn-bridge.ts  the Brooklyn Bridge and the traffic on it
src/air/boats.ts            hulls, the routes they sail (ROUTES, FLEET) and their wakes
src/air/vehicles.ts         cars, buses and lorries as seen from the air
src/air/historic.ts        Manhattan's historic buildings, Trinity Church to St Patrick's
src/air/liberty.ts         the Statue of Liberty's pedestal and fort (the figure is a ready-made model), Liberty Island, Ellis Island
src/air/models.ts          loads the ready-made models: the Statue, ships, helicopter, jets, walkers
src/air/towns.ts           landmarks of Midtown's west side
src/air/central.ts         Central Park: its real water, lawns, drives and paths, and its buildings
src/air/uptown.ts          what stands round Central Park, 59th to 96th St: apartment houses, brownstones, the landmarks there, the Plaza
src/data/central.json      Central Park's outlines on the map's ground (from tools/fetch-park.mjs)
src/air/dumbo.ts           DUMBO, the north end of Brooklyn Heights, their river edge (BROOKLYN = Brooklyn's ground)
src/air/prospect.ts        downtown Brooklyn, Flatbush Ave, Grand Army Plaza, Prospect Park and the streets beside it
src/air/midwood.ts         Midwood: Avenue J, the Brighton Line, the houses between it and the park
src/air/hoboken.ts         the town of Hoboken: City Hall, the college, parks
src/air/newport.ts         Hoboken Terminal and its rail yard, and Newport
src/air/riverwalk.ts       New Jersey's river edge: the coast, the walkway, piers and parks
src/air/props.ts           small pieces those files share (frames, woods, decks, rails, lamps, boats at berths)
src/air/shores.ts          the ground across the rivers, and Governors Island
src/air/clouds.ts          the banks of cloud over New Jersey, Brooklyn and Queens
src/air/mats.ts            materials seen from the air, water, sky, haze, lights at dusk
src/air/air.ts             createAir(): renderer, light (TIMES), camera, input, pins and labels; loaded on demand
src/air/shopfronts.ts      shopfronts and buildings drawn by hand for the map (every pizzeria's but Joe's), used by rows.ts through `Shop.own` and `Piece.own`
src/street/                inside a pizzeria and its street outside the window (joes.ts + shop.ts, johns.ts, bennys.ts, basiles.ts, panello.ts, ignazios.ts, grimaldis.ts, difara.ts, pops.ts, lazzaras.ts, lindustrie.ts, mamas.ts, upside.ts), loaded only when opened; outside.ts is the street most of them look out on; its kit builds the city too
src/store.ts               UI state + actions (openPlace, focusHood, list, rotation) + hash routing
src/components/*.tsx       MapView, StreetView, ReviewCard, ListPanel, HoodBar, Grain, icons
src/styles.css             all CSS
public/photos/             put review photos here (empty for now)
public/fonts/              Inter 4.1 and its licence (rsms.me/inter)
public/street/             textures and sky (ambientCG, Poly Haven, CC0)
public/models/             ready-made 3D models by others (1 MB) and CREDITS.txt, which their licences require
docs/                      README pictures (from pnpm shots --gpu, inside-* from street-shots.mjs)
tools/preview.mjs          `pnpm shots`: screenshots + regression checks; runs before every deploy
tools/roads.mjs            checks every crosswalk of the plan (under a second, no browser): run it after changing streets or blocks
tools/boats.mjs            sails the harbour's whole lap: no boat may touch land or another boat; draws a chart of the water
tools/air-shots.mjs        stills of the city from any angle on the real GPU
tools/street-shots.mjs     stills from inside a shop and its street on the real GPU (PLACE=johns)
tools/fetch-real.mjs       one-off: real footprints, heights, addresses, storeys and aerial roof colours around each pizzeria, and which
                           buildings are its neighbours -> src/data/real.json (DEBUG=<dir> draws them on the aerial)
tools/fetch-street.mjs     one-off: real buildings and street trees around a pizzeria -> src/street/<id>.json
tools/street-assets.mjs    one-off: downloaded ambientCG / Poly Haven files -> public/street/
tools/fetch-park.mjs       one-off: Central Park from OpenStreetMap -> src/data/central.json
tools/models.mjs           one-off: downloaded GLB models -> public/models/ (simplified, pictures turned into plain colours)
tools/people.mjs           one-off: Microsoft Rocketbox avatars and a recorded walk -> public/models/people.glb
tools/street-photos.mjs    a pizzeria's row in street photos (Mapillary, Wikimedia Commons) on one sheet, to read facades from
```

**React vs. engine split.** React renders only the chrome (header, buttons, card, list, hood bar) plus an empty `#map` host and `.overlay` div. `MapView` loads `air.ts` on demand; `createAir()` owns the canvas and puts the pins and neighbourhood labels into the overlay as real `<button>`s, re-projected every frame. State lives in `store.ts` (a tiny external store read with `useSyncExternalStore`), so the camera can read which panels are open synchronously when it refits. The map reports taps through `MapCallbacks`; the store drives it through `MapHandle` (`refit()`, `setActivePin()`, `setOverview()`, `setRotation()`, `pan()`), and `MapView` calls `setTime()` and `zoomBy()`. The map attaches a few seconds after the page: until then store actions only change state, and `MapView` applies that state when the city is ready. A link straight into a shop (`#joes/inside`) builds the city only once you leave it.

---

## Current state and open items

- All 13 places are on the map with **empty `rating`, `review` and `photos`**. The card shows "coming soon" placeholders. The owner still needs to supply this content.
- Ratings are assumed to be **out of 10** (`RATING_MAX`). The owner hasn't confirmed this scale.
- The owner said prices are hard to recall, so **prices were left out on purpose**.
- A previous version is published as a claude.ai artifact. That copy won't update automatically. Host `dist/` anywhere static, such as GitHub Pages, Netlify or Vercel.
- **Realistic city (Dec 2026)**: the owner found the pixel map unimpressive, saw a test from the West Village to Wall Street, said "that looks good, lets implement this", and with that retired Pixel and Sketch. Built on branch `realistic-city`.
- **Clouds instead of filler (Dec 2026)**: the owner didn't want the whole of New Jersey drawn, only Hoboken and a bit of Newport, with the rest under cloud "like a game map that is not unlocked". Brooklyn and Queens followed the same day ("yes lets do brooklyn that way"): DUMBO and Midwood stay clear with Prospect Park as the green link between them.
- **Brooklyn built the same way (Dec 2026)**: street order, outlines and heights from OpenStreetMap, the 2022 state aerials and tax records, looks from Commons and Mapillary photos. Guessed: looks of the newer DUMBO and downtown towers, facades of the plaza's apartment houses, every ordinary row house, where each Victorian house stands, shops on Coney Island Ave, flats on Ocean and Flatbush Ave. Not as in life: the Manhattan Bridge's tower stands off Main St, not Washington St; Flatbush Ave enters the plaza from the north-east; Ocean Ave swings round Midwood's north side; the Brighton Line runs straight into the clouds instead of along the park. Left out for room: Boerum Hill, Avenue H, E 12th, E 18th and E 19th St, most of Park Slope's cross streets; under cloud: the Avenue M studio, Green-Wood.
- **New Jersey checked against real sources (Dec 2026)**: Hoboken, the terminal and Newport, and the river edge were rebuilt from OpenStreetMap, the state's 2020 aerials and Commons / Mapillary photos. The owner asked for Parkside East (30 Newport Parkway, 34 storeys, red-brown brick, cream top with a half disc over each bay); its twin Parkside West stands beside it. Guessed: the lab buildings and two new towers at Stevens, colours of a few converted factories and the Tea building, two newer parks in the west; heights of 75 Park Lane, Newport Tower, the hotel and two unnamed Newport towers, colours of The Beach and Bisby, progress of 20 Long Slip; Newport's marina, the terminal plaza, vent tower heights. Ordinary houses are invented in character. Left out: some cross streets, the 14th St viaduct, public sculptures; the dry dock is drawn as it was before Maritime Park's works; the ferry house is not turned 30° as in life; 14 of the terminal's 18 tracks.
- **Landmarks checked against real sources (Dec 2026)**: Manhattan's historic buildings and the harbour were rebuilt from Commons photos, the city's building footprints and OpenStreetMap: Trinity, Federal Hall, the Stock Exchange, 14 and 40 Wall, 70 Pine, Woolworth, City Hall, the Municipal Building, Castle Clinton, Our Lady of Pompeii, Jefferson Market, the Washington Square arch, the Flatiron, Madison Square and the MetLife tower, the Empire State, Chrysler, Grand Central and the tower behind it, the Public Library and Bryant Park, St Patrick's, 30 Rock, Castle Williams and Fort Jay, the Statue and Ellis Island. Low ones are near true size, towers follow `tall()`. Not as in life: Liberty and Ellis Islands are drawn small and stand nearer; the Library, St Patrick's and Grand Central are cut down to fit the map's blocks; Broadway beside the Flatiron is a paved plaza; sculpture (pediments, the arch, the clock on Grand Central, the Chrysler's eagles) is kept to plain masses. From memory, not photos: most of St Patrick's, 14 Wall, the backs of nearly all of them, Governors Island's buildings; the two buildings east of the Flatiron are invented.
- **Brooklyn Bridge rebuilt from published dimensions, Commons and HAER photos (Dec 2026)**, at about 3/4 size. Not as in life: shorter spans, so fewer hangers and stays; the Manhattan anchorage stands about 43 m nearer the river, clear of the riverside road; the Manhattan approach has arches only where the streets leave room. Guessed: exact stone and steel colours, the spacing of the lamps and their glow at dusk.
- **Manhattan's piers checked against real sources (Dec 2026)**: order, outlines and what lies on them from OpenStreetMap and the state's 2022 aerials, looks from Commons photos: Pier A, the ferry landing at Battery Park City, Piers 25, 26, 34, 40, 45, 46, 51, Gansevoort, Little Island, 57, Chelsea Piers, 62, 64, 66, the W 30th St heliport, 76, 79, 83, 84, the aircraft carrier museum with Pier 86, the cruise terminal, 97, 98, 99; on the East River Whitehall and the Battery Maritime Building, the downtown heliport, Piers 11, 15, 16, 17, 35 and 36. At about 0.6 of their size and closer together. Guessed: backs and roofs, planting, which boats lie where, the look of Piers 98 and 99. Left out: Piers 13, 14, 49, 63, 78, 81 and 94 to 96, the old piles of 28 to 32, the river edge above the Manhattan Bridge past Pier 36, the artwork at Gansevoort, company names.
- **Roads redrawn (Dec 2026)** after the owner found odd zebra crossings: see `roads.ts` below. West St and South St are one ring road with invented lane counts; no turn arrows or traffic lights. Sands and Tillary St in Brooklyn are one boulevard, because on the map they lay side by side.
- **Central Park rebuilt (Dec 2026)** from OpenStreetMap and Commons photos; no usable ready-made model exists. It runs from 59th to 96th St at about a third of its size, the Reservoir pressed together further. Buildings stand where they do in life, larger than the ground's scale: Bethesda Terrace, Bow, Gapstow and Balcony Bridge, the boathouse, Belvedere Castle, the Delacorte, the museum on Fifth Ave, the obelisk, the bandshell, carousel, Dairy, rink, Tavern on the Green, the Arsenal, the zoo. Not as in life: flat ground (the transverse roads cross at grade), the terrace is one low storey. From memory, not photos: Belvedere's back, Bethesda, Gapstow Bridge, the rink house, the tavern, the Arsenal, the zoo, the gate houses. Statues are plain masses.
- **Round Central Park rebuilt (Dec 2026)** after the owner found the roads and buildings there soulless. Pre-war apartment houses on the park, the river and Park Ave (with its planted middle), shops on Columbus and Madison Ave, brownstones with stoops and gardens in the side streets; usual heights and widths from the city's building footprints. 37 real cross streets are drawn as 10 rows, so the landmarks keep their order and street, near true size. From Commons photos: the Century, Majestic, Dakota, San Remo, Beresford, Eldorado, Ansonia, the natural history museum, the opera house, the Frick, the Carlyle and the dark granite museum beside it, the armory, the Plaza. From memory, not photos: Temple Emanu-El, the Sherry-Netherland, the Pierre, the Carnegie mansion, the Guggenheim's outside, Lincoln Center's two side halls, all backs. Invented: every ordinary house, the four churches. Left out: Broadway above Columbus Circle, the New-York Historical Society, Riverside Park's slope (a belt of trees stands for it).
- **Ready-made models on trial (Dec 2026)**: the owner asked to try them for the Statue, walkers, planes and ships; they decide from the result whether they stay. The jets are all one type, an F-14, in different paint.
- You can step inside all 13 (Dec 2026). The owner has few interior photos and said to take the layout from Google Maps: look at its photos for layout, colours and fittings only, and never save or redraw them.
- **John's of Bleecker Street (Dec 2026)**. Outside: 272 to 278 with its cut corner, stone trims and fire escape, the red panelled front, awning, neon and hanging sign, 280, 282, 284 to 286 and the houses across Bleecker St are read off photos; Jones St now ends opposite John's, Morton and Commerce St no longer cut its block. Guessed: 275 (behind scaffolding in every photo), the colours of 285 to 289, the shops of 268 and 270, the Morton St side and the backs. Left out: the red dining shed. Inside: the room with the coal oven, from Google Maps photos of 2025 and 2026: yellow star walls, carved panelling and booths, white tables, red and cream floor, the two arches and mosaic round the street door, the kitchen with its round sign. Guessed: all sizes, the left wall and what stands left of the oven. Not as in life: the second dining room with the mural is not built (its opening is a wall with two booths), every picture is our own, the board carries no brands or prices.
- **The three in Hoboken (Dec 2026)**, outside from Google Street View of Nov 2026, inside from Google Maps photos (Benny's 2017 to 2026, Basile's 2021 to 2026, Panello 2017 to 2026); all three were open under the same name. All room sizes and exact positions are guessed, wall pictures are our own and neighbours' shop names invented.
  - Benny Tudino's: the block from 6th to 7th St and the east side across it. Left out: 608, 634, 636, 642; 640 and 644 are narrowed; Washington St's green bike lanes show only from inside. No glass slice case, because no photo shows one. No "cash only" notice: the owner says it is gone. The depth of 625 (19.5) keeps its random roof free of a water tank in front of the pin's view.
  - Basile's: the row from First St to the corner and the Newark St side, stretched about 6% to fill the block. On the map the rail yard lies where the pharmacy and 1 Newark St stand, so those two show only from inside. 97's bay window is missing.
  - Panello: the south-east corner of the Monroe Center's brick loft, doors on the court. Both lofts, the court, the glass link, 727 Monroe, the flats behind and the empty lot at 8th St replaced plain boxes. The Monroe St door sits further along the wall than in life; backs of buildings and most houses further along Monroe St are guessed.
- **The three in Brooklyn (Dec 2026)**, outside from Street View and Google Maps photos, inside from Google Maps photos up to Dec 2026. All room sizes and exact positions are guessed, wall pictures are our own and neighbours' shop names invented. 19 Old Fulton St is a rival pizzeria in life and carries an invented name.
  - Ignazio's: three storeys with a black timber front, not six as before; across Water St the paved forecourt with the brick stand replaced a green square. Not as in life: it stands free on the corner instead of joining 1 Old Fulton St; the bridge outside its windows is a simple one, set further off so that the tower shows; the dining shed at the kerb (there in 2022 and May 2026, not in Jan 2026) shows only from inside; the mirrors hold one fixed picture that is right only from the viewpoint. Guessed: kitchen, back and side walls.
  - Grimaldi's: the white bank of 1869 on both streets, 5 Front St, 15, 17 and 19 Old Fulton St, the planted triangle across Front St, the Eagle Warehouse's slanted end. Left out: 1 to 13 Old Fulton St (no room), the dining room upstairs. The yard beside the bank is 3 m wide, not 11. The floor inside is raised, so its stills need an eye height of 2.03. The name on the blinds reads backwards from inside, as in life. `yard` in dumbo.ts keeps invented houses out of the space behind both shops.
  - Di Fara: the corner house and the row to E 14th St, the rows across Avenue J and E 15th St; the block is 52 m long instead of 61. Inside it is the dark green room of 2024 to 2026 (yellow, then orange before). No portraits: the founder's memorial banner shows only its landscape. Guessed: backs, roofs, exact colours.
- **The last five in Manhattan (Dec 2026)**, outside from Street View and Google Maps photos, inside from Google Maps photos sorted by latest. All room sizes and exact positions are guessed, kitchens and backs mostly too; wall pictures are our own, neighbours' shop names invented, drinks unbranded, no prices.
  - Pop's: 4 Columbus Circle, narrowed from 38 to 12.6 m because the map has no 58th St; the Hearst Tower's old stone foot beside it (`towns.ts`; its columns and urns from memory), 3 Columbus Circle as plain glass. Guessed: the 57th St side. Christmas decorations left out.
  - Lazzara's: the second floor of 221 W 38th St; the bar room mostly from photos of 2018 to 2024. The lofts across 38th and 39th St are simplified; the street in its windows ignores fronts drawn by hand.
  - L'Industrie: only photos of the Christopher St shop were used, not of the one in Williamsburg. The block is shortened: 112 to 120 and 109 to 111 left out, 106 to 110 half as wide. Guessed: 95 Christopher St's crown, height and backs, the wine bar's front, labels and shirts, the back wall.
  - Mama's Too: 317 to 321 are 25 m wide instead of 22; the Christopher St corner is a fenced empty lot (since April 2026), what lies in it invented; 333, 315 and 310 simplified, the big building behind 329 left out. Guessed: the wording on the tip box, which pies lie where.
  - Upside: 63 and 67 are narrowed (29.5 and 15.5 m), 55 Wall St is 22 m wide with six columns a row instead of twelve, Hanover St was added. 60 Wall St, really opposite, shows only from inside (`arcade60`), because 70 Pine stands there on the map. The tomato on the counter is a plain one in place of the shop's mascot. The mirror is right only from the viewpoint.
- Not tested on a real phone. Joe's shop is about 1.5 m too wide.
- **Real rows**: each pizzeria and the buildings either side of it are built as they stand: true frontage widths and storeys from the tax records (NYC PLUTO and Building Footprints, NJ MOD-IV parcels, OpenStreetMap), walls, windows, cornices, shopfronts, sign colours, awnings and fire escapes read off street photos (Mapillary 2018–2026, Wikimedia Commons), roof colours off the aerials. Each stands on its real street and side, checked against the tax records in Nov 2026. The neighbours' shop names are invented.

### The owner's preferences (learned the hard way; follow them)

- **Character over filler.** Repeated generic blocks read as "soulless": anchor each area with hand-placed landmarks and give districts their own kind of building (brick rows, frame houses, lofts, sheds, towers). Never pale repeated boxes.
- **Show only where the pizzerias are.** Land with no pin on it goes under the clouds rather than being filled with houses.
- **Design over scale.** Real geography and each pizzeria's real street and side matter; true distances and sizes don't. Shorten freely.
- **bikearoundnyc.com is the visual reference** for realism. Match the technique with our own models; never use its files.
- Controls are **orbit style** (drag turns, click to travel), chosen over drag-to-pan.
- **Minimal chrome** (Dec 2026): the owner found the outlined cream pills with hard shadows, coloured dots, orange and spaced capitals "very AI". Everything over the map now has one style: plain white, soft shadow, 7 px corners, Inter in sentence case, no outlines. Dark (`--ink`) marks what is selected or open, and one main action per screen (`.btn.primary`); pizza red is only for the pins and the card's slice meter. Parts still missing from a review get one quiet line, no boxes. The compass was removed at the owner's request.
- **Nothing flies over the city**: a circling helicopter and an airliner were tried and taken out (Dec 2026).
- Labels must never cover a pin. No guided tour. The card links to Google Maps.
- **Don't draw** real brand logos, copyrighted characters or copies of public artworks (no Charging Bull; Times Square's boards are abstract). Restaurant names on their own signs are fine.
- The owner reviews visually: after any change to the map, screenshot it (see "Previewing and testing"), from more than one angle, and look before reporting it done.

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
| upside | Upside Pizza | 63 Wall St, New York, NY 10005 (as on Google Maps, owner confirmed) | fidi |
| ignazios | Ignazio's Pizza | 4 Water St, Brooklyn, NY 11201 | dumbo |
| grimaldis | Grimaldi's Pizzeria | 1 Front St, Brooklyn, NY 11201 | dumbo |
| difara | Di Fara Pizza | 1424 Avenue J, Brooklyn, NY 11230 | midwood |

The owner's original list had misspellings (for example "Di Farra" and "Carmaine St"). The table above shows the corrected names.

---

## Architecture of the city (`src/air/`)

Read in this order: `plan.ts` (where streets and blocks are) → `roads.ts` (what is painted on them) → `city.ts` (what stands there) → `landmarks.ts` / `piers.ts` / `historic.ts` / `liberty.ts` / `towns.ts` / `dumbo.ts` / `prospect.ts` / `midwood.ts` / `hoboken.ts` / `newport.ts` / `riverwalk.ts` / `shores.ts` / `clouds.ts` / `central.ts` / `uptown.ts` → `air.ts`.

### Coordinates and plan

- Metres, **x = east, z = south, y = up**. Blocks and buildings are near true size, distances between places are shortened (14th St to the Battery is about 1.3 km), towers above 60 m are compressed by `tall()`.
- A `Grid` is an origin and a direction: `VIL` (West Village), `BWY`, `WALL`, `BRIDGE`, `HOB` (Washington St, Hoboken; origin at Newark St), `NEW` (Newport's waterfront; inland is below 0), `DUM` (Water St; origin at Old Fulton St), `HTS` (Brooklyn Heights' river edge), `PRK` (Grand Army Plaza, down Prospect Park toward Midwood; `FLN`, `FLS`, `PPW`, `EPK`, `WASH` are the avenues round it), `OCEAN`, `FLATBUSH`, `MWD` (E 15th St; origin at Avenue J). `on(grid, along, out)` gives a point; `rect(grid, a0, a1, o0, o1)` a polygon.
- Polygons (`Poly`, points `{x, z, s}`) have positive shoelace area; `s` says what an edge is: 1 street, 0 party wall, 2 back. `contains()` is for **convex** polygons only; use `inside()` (street/buildings.ts) for coastlines. Up-facing quads run counter-clockwise from above: a wrong winding shows as a missing or inside-out face.
- `plan()` cuts the island and each of `TOWNS` into blocks by their streets; `mark()` reserves a block for a park or a landmark. Midtown's rows are 68 m apart, so 34th, 42nd and 57th St sit close together.
- `SITES` (one in each area's file, joined in landmarks.ts) are footprints ordinary buildings leave free. The ground is flat everywhere: the owner had the Palisades, the light rail and its tunnel removed (Dec 2026). `built` (city.ts) lists hand-placed New Jersey buildings that reach a planted kerb or lawn, so no tree is drawn inside them: add a footprint there when a new one does.

### Buildings

- `Row.around` (rows.ts) holds more rows of real buildings near a pizzeria, across the street for example; `FRONTS[id].around` places them in the same order, and `fit` trims the blocks to what is left. All but Joe's, Pop's and Upside have them. A `Piece` with `own` is drawn by hand in full, all sides and roof (the Monroe Center).
- `FRONTS` (city.ts) places the 13 rows: `at` = the left end of the street front as seen from the street, `r` = the direction it runs, `look` = the camera's angle off straight-on, `w` = narrower widths where the block is short, `clear` = how wide an angle in front is kept open.
- What would hide a pizzeria's front (`hides()`) is batched on its own (`city.cut`, keyed by id; ids joined by `+` when it hides several) and sinks into the ground when its pin opens. `pnpm shots` checks that every sign is clear.
- Ordinary lots come from `lots()`; `storeys()`, `WALLS` and the zone decide what stands there. `house()` draws detailed fronts near the pins and plain ones further off; `tower()` does the rest. Zone `uptown` is skipped there and built by `uptown.ts`: `COLUMNS` says what lines each avenue, `OWN` which blocks or block ends belong to a landmark (keys = column + row + end; a key that matches no block throws).
- **Clouds** (`clouds.ts`): drawn in a pass of their own (`cloudPass`) after the scene and the contact shadows, before bloom. For each time of day their height and light are worked out once into one picture of the whole land (`HEIGHT`, `LIGHT`; colours in `LOOK`); every pixel under the lid (the mesh named `cloud`) then walks through that and a small 3D noise (`MARCH`, `N` steps, fewer on phones). `BANKS` is the land they lie on and `CLEAR` the parts they leave open (rectangles on a grid): change those two to lock or unlock an area, and trim the land (`COAST` in riverwalk.ts, `BROOKLYN` in dumbo.ts) to match. Nothing is built further in than about 45 m, except roads and rails that run into them. `cover(x, z)` is how far inside a bank a point lies; `above(x, z)` keeps the camera over them. Known weak spots: thin dark lines behind far crests at very low angles.
- `Batch` (street/kit.ts) makes one mesh per material and district. Materials `far` and `tower` draw windows in the shader from `ex` = seed, kind, width, height; `build()` throws when some vertices lack it, because the GPU would silently drop the whole mesh. `far` kinds 5 and 6 are a pre-war apartment house's street front, with its limestone foot, and its other sides.
- **Pavements**: each block's street edges get a 3 m band of `flag` (kerb, concrete flags; uv = metres along and in from the road), mitred at the corners; corners are rounded (`round()`); tree pits are `paint2` strips.
- **Street markings** (`roads.ts`): `roads()` cuts each street into stretches between junctions (junctions under 20 m apart count as one) and ends each at a crosswalk that runs from block corner to block corner; one that would be too slanted is drawn straight, one that would run over a block is left out. Where streets join at a slant a crosswalk runs on to the far kerb, and of two over the same roadway (`clash()`) the shorter stays. A street side without a block gets a pavement of its own (`sidewalks`, `pave()`); cars stand only where `kerb()` finds one. `paint()` draws bars, red pads, stop lines, lanes (white between lanes of one direction, double yellow between directions), green bike lanes on wide one-way avenues, red bus lanes, and returns where cars may park. `RIVERSIDE` holds the riverside road's lanes, `toRiver()` its crossings to the promenade. Traffic takes its lanes from the same `road()`.
- Park Ave above 59th St has a planted middle (`Road.mid`, half its width): lanes start beyond it. `paint()` also lays the dark patches and manholes, seeded by the street's place.
- **Boats** (`boats.ts`): each follows a closed route of points, slows down for its landings, and its place follows from the time alone (`fleet()` returns the function that puts all of them, and the wake each leaves along its own path, where they belong). Every lap divides 1800 s, so the harbour repeats and can be checked in full. After changing a route, a `late` or the shore, run `node tools/boats.mjs` (with `pnpm preview` running). Routes and landings are invented to suit the map. Trains still run on straight lines (`movers`).
- **Central Park** (`central.ts`): `spot(along, across)` takes real metres from Columbus Circle, up Central Park West and toward Fifth Ave. `ground` is a map in 1 m cells of what is water, lawn or taken; trees and rocks go only where it is free, so `mark()` or `keep()` whatever you add before the trees are planted at the end. `WALKS` sends walkers along the Mall and straight paths.
- Whatever moves casts no shadow: shadows are drawn once and would stay behind.
- **Brooklyn Bridge** (`brooklyn-bridge.ts`): `arcade()` also builds the Brooklyn approach in dumbo.ts. Its cars run on a straight line that the shader (`RIDE`) lays over the deck and round the bend; it repeats the formula of `deck()` and `DOWN` in GLSL, so change them together. Thin bars (stays, hangers) use the material `wire`: strips that face the camera, never thinner than about a pixel, fading instead of flickering.
- **Cars** (`vehicles.ts`, material `car`): one shape holds a saloon and a tall body, picked by the car's number; taxis (yellow paint) always get the tall one and a roof light; lamps of moving cars glow at dusk. All cars of one lane drive at one speed, so they keep their distance. They still pass through cross traffic at junctions: there are no traffic lights.
- **Trees**: `cityTree()` (street/trees.ts, sprays of leaves on a trunk) near the camera, `crown()` lumps further off, `plantTrees()` next to the pins. `nearFar()` keeps both versions in map cells (`city.lod`); `NEAR` in air.ts is where they switch, for parked cars too. `crown()` and the colours in `M.crown` are matched to the leafy trees so that the switch doesn't show: change them together.
- **Walkers** (`crowd()` in city.ts, material `folk`): six people, each in a detailed version within `CLOSE` (170 m) of the camera and a plain one beyond. Eight poses of one recorded stride sit in a texture that the vertex shader reads by the distance walked, so feet don't slide. They keep to runs of pavement and are drawn only with `city.low`.
- **Ready-made models** (`models.ts`): `k.models.<name>(B, frame, scale, paint)` adds one to a district like anything drawn by hand; bow, nose or face toward +x, `y` = waterline or ground. Used for the Statue, the cruise ship, yachts, sailing boats, helicopters and the carrier's jets; ferries, tugs, the carrier, Concorde and the submarine are our own. Before adding one, read its page: only CC0, CC BY or MIT, no brand marks, and nothing taken out of a game (one "free" jet was). Then add it to `MODELS` in tools/models.mjs, `NAMES` in models.ts and CREDITS.txt.
- Shop signs share one lettering atlas (`Signs`), 2048 wide; it throws when full. The city's is 4096 tall and used down to row 3579 (Dec 2026), and many phones stop at 4096, so draw small and share. `draw()` fills the gaps beside earlier drawings: large ones first. For letters straight on glass or a lit board use the material `signGlow`; `signLit` shows its plate.
- `randomFor(polygon)` seeds each block on its own, so changing one block leaves the others as they are.

### Rendering

- Render target with 4× MSAA → contact shadows (GTAO, below 1.9 km camera distance) → bloom → ACES output. `TIMES` in air.ts: day and dusk (sun, sky, haze, exposure; night was removed in Dec 2026, the owner didn't like it); `uniforms.night` (0.6 at dusk) lights windows, signs and street lamps.
- Haze starts at `uniforms.clear`, which follows the camera's distance, so the whole view stays clear and near views fade out behind.
- Shadows are drawn once per zoom level and place, not every frame.
- `size()` wipes the canvas, so it is only called where a draw follows in the same frame; anywhere else the map blinks.
- **Budget**: about 16 ms a frame at 2× on an Apple M5 for the whole view, 13–17 ms elsewhere (the walkers are under 1 ms of it) (`__air.cost(ratio)` with `?debug` measures it). Trees are the main cost. `city.low` (detailed trees, trim, shop interiors) shows only below 1350 m, `city.high` stands in for it above. Trees, cars and houses are split into map cells so off-screen ones are skipped. The pixel ratio drops by itself when frames are slow.
- Phones skip contact shadows, get a smaller shadow map and fewer trees. Without a GPU (`soft`: SwiftShader, llvmpipe) the city drops shadows, smoothing and half the resolution.

### Camera, input, overlay (`air.ts`)

- `WHOLE`, `UPRIGHT` (tall screens: from the south-east, where the pins take the least width) and `HOOD` are the framed views; a place is framed from its `theta`. `frame()` fits a view into the screen area the header, panel and hood bar leave free (`avail()`).
- **Orbit style**: left-drag turns and tilts, a flick coasts a little; wheel and pinch zoom at the cursor; two-finger swipe, right- or Shift-drag and arrow keys move (←/→ step between reviews when a card is open). Travelling is done by clicking a neighbourhood, a pin or a building. `REACH` limits how far the view may wander.
- The store keeps the nearest quarter view (`state.rot`) for Q/E; the loop reports it through `onRotate`. `keep` holds the user's angle until a quarter turn is asked for. "Whole map", Esc and Back to the whole map fly to the opening view (`home()`: place, zoom and angle; `rot` and `aside` of `WHOLE` / `UPRIGHT`). On the whole map the button shows only while the view is `away()` from that, so it is how a turned map is straightened; the idle drift doesn't count (`drift`).
- On the whole map with no panel open the view drifts slowly after `IDLE` s without input.
- Pins are always on top. Name tags show below 900 m camera distance: right of the pin, else left, else hidden. Neighbourhood labels show only on the whole map, beside their own pins; one that would cover a pin or another label hides (`.crowded`). A label or tag keeps its spot while that is free, slides off the screen with its pins, and fades in where it has to move; pins behind the camera are left out, because they project to mirrored places far away.
- `prefers-reduced-motion` freezes traffic and makes camera moves instant, and the loop then draws only when `dirty` is set: new code that changes the picture must set it.
- Without WebGL `MapView` shows a message and the list and cards keep working.


## Inside a pizzeria (`src/street/`)

The shop, with the realistic block outside its window, for all 13. Each is a `Room` (street.ts): `spot` (where you stand), where light is captured, and `build()`. A new one goes into `ROOMS` (street.ts) and `STREETS` (store.ts); `wares()` and `fittings()` in shop.ts hold the materials, frames, shakers, pies, boxes, chairs and lamps they share, `mirror()` a mirror that is right from `spot`; `outside()` (outside.ts) builds the street in the window from the map's own rows.

- "Step inside" on the card (`STREETS` in store.ts) or `#joes/inside` (the older `#joes/street` works too). `StreetView` imports `src/street/street.ts` on demand; the map stops drawing meanwhile (`pause`).
- **One fixed viewpoint, no walking**: you stand before the counter and look around (drag or arrow keys): `spot`. The owner had the viewpoint across the street and the way in through the door removed (Dec 2026), because the map's own close-up already shows the front. The block is still built whole, for the view out of the window, the light and the reflections; its facades beside and above Joe's no longer show, so don't polish them.
- Coordinates: metres, x along the shopfront, z out to the street, y up; at true scale, unlike the map. Joe's: x along Carmine St toward Sixth Ave, z toward Father Demo Square. John's: x along Bleecker St toward Seventh Ave.
- John's (`johns.ts`): the room with its own patterns (`materials()`), then `outside()`, which reuses the map's rows across Bleecker St; little of it shows through the door and the two small windows.
- `kit.ts` `Batch` (one mesh per material; a `Frame` is a local right/up/out system) and materials (textures are divided by their mean, so a vertex colour is the final colour; `room` ray-traces a room behind each window); `buildings.ts` facades from footprints; `joes.ts` the hand-placed block, the square, the church, the viewpoint; `shop.ts` Joe's shopfront and interior, with its own materials (`userData.inside`: lit by a capture of the room, not the sky), and its own 2048² picture canvas; `trees.ts`, `cars.ts`, `signs.ts` (one lettering atlas); `street.ts` renderer, light, input.
- Light: sun aligned with the photographed sky, then a cube capture of the street itself for reflections. Shadows are drawn once (static). The loop skips a frame while the GPU is busy and lowers the pixel ratio when slow.
- Real (city data): footprints, heights, tree positions, kerb widths, storeys. Read off photos (Dec 2026): Joe's sign and awning wording, black front with ATM / door / window, tin ceiling, tiled counter, green panelling, photo walls; the Carmine row and Bleecker corner facades, the church front, the fountain, the bike dock; the Sixth Ave bike lane from city sources. Guessed: sizes and positions inside Joe's, its floor, poster wording ("Since 1975"), the church's Bleecker side, bed layout, everything further off. Other shops' names are invented; the framed photos are drawn and faceless; cars carry no badges.
- Joe's stands where it does in life (Commons photos, 2018 and 2022): the last shop at the right-hand end of its building, the flats' door left of it, the neighbour's door right of it (`Style.door`). It is still about 1.5 m wider than in photos. Moving it means moving `spot`, the stand-up tables and the light capture in street.ts.
- `carGlass` is see-through (cars have cabins); use `darkGlass` for a pane with nothing built behind it. About 14k triangles per car.
- `pnpm build && pnpm preview`, then `node tools/street-shots.mjs s -0.4,-1.5,0,0.02` (x,z,yaw,pitch) writes `shots/s_0.jpg`. Playwright's own page screenshots stall on this scene; the tool reads the canvas.

## Previewing and testing

```bash
pnpm exec playwright install chromium   # once
pnpm build && pnpm shots                # whole map + every neighborhood + the checks (serves dist/)
pnpm shots --mobile                     # same at 390×844
pnpm shots --place joes                 # also opens a review card
pnpm shots --gpu                        # on this computer's GPU (Google Chrome): the full picture; use it to judge looks
pnpm shots --url https://localhost:5173 # shoot the running dev server instead
pnpm shots --hood dumbo --zoom 6 [--at x,y]   # zoom in N wheel steps at 2x
```

`pnpm shots` exits 1 when a check fails: 13 pins, all on screen in the opening view; no pizzeria's sign hidden; dragging turns the map, and Q then E or "Whole map" bring back the opening view; neighbourhood labels keeping their spots through a turn; a drag released over a pin; Back closing the card; `#joes/inside` not rewriting its address, a link from one shop straight to another, and the city building when you leave it; the page without WebGL. The Pages workflow runs it (`--hood village --place joes`) before every deploy. It uses software WebGL and reduced motion: about half a minute here, longer on GitHub.

Stills from any angle, with `pnpm preview` running (or `URL=https://localhost:5173`): `node tools/air-shots.mjs a joes johns` writes `shots/a_N.jpg` of the view each pin opens and fails when something hides a sign; free views are `x,z,distance,theta,pitch[,place[,time[,y]]]`, where theta 0 looks north and `time` is 0 day, 1 dusk.

Street photos for reading facades: `node tools/street-photos.mjs <id> [since]` puts Mapillary views of the pizzeria and each neighbour (360° photos flattened toward the facade) and nearby Commons photos on `shots/photos/<id>.jpg`. It needs a Mapillary client token in `~/.mapillary-token` (never in the repo).

`node tools/boats.mjs` (with `pnpm preview` running) checks the boats and writes `shots/water.png`, a chart to plan routes on.

Screenshots go to `shots/`. Look at them after **any** change to the map, from more than one side.
