# Slice by Slice

A pizza-review map of New York City and Hoboken: 13 pizzerias in a realistic little 3D city you can fly around. Each one is a storefront with a pin, and clicking it opens a card for my rating, review and photos.

**[Open the map →](https://utkarshraj11.github.io/slicebyslice/)**

[![The whole map: Hoboken, Manhattan and Brooklyn from the air](docs/overview.jpg)](https://utkarshraj11.github.io/slicebyslice/)

> The ratings, reviews and photos are still to come, so the cards say "coming soon" for now.

## What's on it

- **One connected city.** Hoboken, Manhattan and Brooklyn are in their real places, with distances shortened to fit. Clouds cover everything without a pizzeria, like the locked part of a game map. Landmarks include the Brooklyn Bridge, the Empire State Building, Central Park, Prospect Park, Hoboken Terminal and the Statue of Liberty.
- **Real storefront rows.** Each pizzeria is on its real street and side. It and its neighbours are modelled on public building records and street photos, though a few facades are still guesses.
- **Day and dusk.** Switch the light; at dusk the windows and street lamps come on. Traffic, trains and ferries keep moving.
- **A street to stand on.** At Joe's you can step onto Carmine St, look around, and go inside. The other pizzerias don't have this yet.
- **A link for every place.** [`#joes`](https://utkarshraj11.github.io/slicebyslice/#joes) opens a pizzeria and [`#village`](https://utkarshraj11.github.io/slicebyslice/#village) opens a neighborhood.

| Hoboken | Joe's Pizza | Dusk |
|---|---|---|
| ![Hoboken, its terminal and the Hudson](docs/hoboken.jpg) | ![Joe's Pizza with its review card open](docs/joes.jpg) | ![The Financial District at dusk](docs/dusk.jpg) |

## The pizzerias

| Neighborhood | Spots |
|---|---|
| Hoboken | Benny Tudino's, Basile's Pizza, Panello |
| Midtown West | Pop's Pizza, Lazzara's Pizza Cafe |
| West Village | L'Industrie Pizzeria, Mama's Too, John's of Bleecker Street, Joe's Pizza |
| Financial District | Upside Pizza |
| DUMBO | Ignazio's Pizza, Grimaldi's Pizzeria |
| Midwood | Di Fara Pizza |

## Controls

| | Mouse / trackpad | Touch | Keyboard |
|---|---|---|---|
| Turn | drag | one finger | <kbd>Q</kbd> / <kbd>E</kbd> |
| Zoom | scroll wheel or pinch | pinch | |
| Move | two-finger swipe or right-drag | two fingers | arrow keys |
| Open a place | click a pin or building | tap | <kbd>←</kbd> / <kbd>→</kbd> for previous / next |
| Go back | Whole map button | Whole map button | <kbd>Esc</kbd> |

## Run it locally

You need [pnpm](https://pnpm.io) and Node 22.12 or newer.

```bash
pnpm install
pnpm dev      # https dev server, also reachable from phones on the same Wi-Fi
pnpm build    # typecheck + static build in dist/
```

The dev server makes a local https certificate with mkcert, so the first run may ask for your password.

To take screenshots of the built site and check it for errors:

```bash
pnpm exec playwright install chromium   # once
pnpm build && pnpm shots                # saved to shots/
```

Every push to `main` deploys to GitHub Pages. The build uses relative paths, so `dist/` works on any static host.

## Add a review

Reviews live in [`src/data/places.ts`](src/data/places.ts). Put photos in `public/photos/` and fill in the place's entry:

```ts
rating: 8.5,                                        // out of 10
review: 'Thin, crisp, worth the line.',
photos: ['photos/joes-1.jpg', 'photos/joes-2.jpg'], // up to two
```

## How it works

Built with React, TypeScript, Vite and [three.js](https://threejs.org). There is no backend. React draws the interface, and three.js draws the map from code: there are no 3D model files.

| Path | What it does |
|---|---|
| `src/data/` | Places, the real storefront rows, building data |
| `src/air/plan.ts` | The street plan of every neighborhood |
| `src/air/city.ts` | Turns the plan into buildings, streets, traffic and trees |
| `src/air/landmarks.ts`, the files named after each area, `shores.ts`, `clouds.ts` | Landmarks, the land across the rivers, and the clouds where the map ends |
| `src/air/air.ts`, `mats.ts` | Rendering, light, camera, input, pins, materials |
| `src/street/` | The street outside Joe's |
| `src/components/`, `src/store.ts` | Review card, list, buttons and app state |
| `tools/` | Screenshots, and the scripts that fetched the building data and photos |

[`CLAUDE.md`](CLAUDE.md) has the full design and architecture notes.

## Credits

- Building data: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, NYC Open Data, NJGIN
- Street photos used as reference: Mapillary, Wikimedia Commons
- Roof colors read from aerial photos: NYS ITS, NJOGIS
- 3D models: the Statue of Liberty by Gravity Jack, a cruise ship, a yacht, sailing boats, a helicopter and a jet by five others (CC BY 4.0), walkers from Microsoft Rocketbox (MIT). Authors, links and what was changed: [`public/models/CREDITS.txt`](public/models/CREDITS.txt)
- Textures and sky: [ambientCG](https://ambientcg.com) and [Poly Haven](https://polyhaven.com) (CC0)
- Visual inspiration: [Bike Around NYC](http://bikearoundnyc.com)
