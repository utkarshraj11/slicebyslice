/* Each pizzeria and the buildings either side of it, as they stand, left to right as seen from the street in front.
   Frontage, depth (metres) and storeys come from the tax records and footprints (NYC PLUTO and Building Footprints, NJ
   MOD-IV parcels and OpenStreetMap: `node tools/fetch-real.mjs` prints them); walls, windows, shopfronts and awnings are
   read off street photos (Mapillary and Wikimedia Commons, CC BY-SA). The map (src/air/city.ts) builds them true to
   width and storeys, towers compressed like the rest of the skyline; FRONTS there narrows a row where the map's block is
   shorter than the real one. Roof colours are the aerial photo's (src/data/real.json).

   look: style brick (lintels, sills) | brown (pale trims) | stone (string courses) | glass; bays = windows across a
   storey; band = shopfront sign band(s), one per shop; escape = fire escape iron; winAwn = awnings over the windows. */
import { bakery, basiles, basilesSide, bennys, bennysBays, difara, difaraSide, glassFoot, greenRoom, ignazios, johns, monroe, monroeFlats, smokehouse, tiledBay } from '../air/shopfronts';
import { archRow, bankYard, frontFive, granitePosts, grimaldis, lowBrick, lowShop, pops } from '../air/shopfronts';
import { court95, fencedLot, gardenLoft, lazzaras, lindustrie, mamas, postOffice, stoneFoot, wall63, wall67, whiteCorner, yardGate } from '../air/shopfronts';
import type { Style } from '../street/buildings';
import type { Batch, Frame } from '../street/kit';
import type { Signs } from '../street/signs';

/** A facade as it stands. */
export interface Look {
  /** brick: lintels and sills; brown: pale trims; stone: string courses; glass: curtain wall */
  style?: 'brick' | 'brown' | 'stone' | 'glass';
  /** windows across each upper storey */
  bays?: number;
  /** lintels, sills and string courses */
  trim?: string;
  /** shopfront sign band(s), one per shop across the ground floor */
  band?: string | string[];
  /** shopfront frame */
  frame?: string;
  /** fire escape, in its iron's colour */
  escape?: string;
  /** a little awning over each upper window */
  winAwn?: string;
}
/** One building: frontage and depth in metres, storeys, wall colour, and its Look. */
export interface Piece {
  addr: string; w: number; d: number; storeys: number; wall: string; look?: Look;
  /** its storeys are taller than usual (cast iron, lofts) */
  tall?: boolean;
  cornice?: string | null; roof?: string; /** a pyramid roof of this colour */ hip?: string;
  /** awning stripes over its shopfronts (none if absent) */
  awn?: [string, string] | null;
  /** which end stands on a street corner, and how much of that corner is cut off (left end only) */
  corner?: 'L' | 'R'; cant?: number;
  /** whatever `look` can't say: the front in detail, and what is different on its other street sides */
  style?: Partial<Style>; side?: Partial<Style>;
  /** drawn by hand in full, all sides and roof, in the frame of its street front, w wide */
  own?: (f: Frame, w: number, B: Batch, S: Signs) => void;
}
/** A pizzeria and the buildings either side of it, as seen from the street (nearest first on each side). */
export interface Row {
  left: Piece[];
  self: Piece & { sign: string; awn: [string, string] | null; signBg?: string; signFg?: string; /** the pizzeria's own shopfront, metres from the building's left end */ shopAt?: [number, number] };
  right: Piece[];
  /** the rows across the street and beyond the corners, left to right; FRONTS in city.ts places them in this order */
  around?: Piece[][];
}


const DELI = { name: 'GROCERY · DELI', bg: '#1f6a43', fg: '#fff5dc', awn: '#2c7a4c', goods: 'produce' } as const;
export const ROWS: Record<string, Row> = {
  // Washington St, west side, from 6th St to 7th St, and the east side across it (Google Street View, Nov 2026; Google Maps photos to Dec 2026). Left out for room: 608, 634, 636 and 642
  bennys: {
    left: [
      { addr: '610 Washington St', w: 5.8, d: 18, storeys: 3, wall: '#c4694a', roof: '#d0d3c7', cornice: '#26272a', corner: 'L', look: { trim: '#e9dccb', frame: '#3a3d40' },
        style: { bays: 3, win: 0.86, tops: ['hood', 'hood'], shops: [{ name: 'Barber Shop', bg: '#1f2022', fg: '#f1ece0', font: '600 serif', lamps: true, frame: '#2a2b2d' }] }, side: { bays: 5 } }, // orange-red brick, black cornice
      { addr: '612 Washington St', w: 5.6, d: 18, storeys: 3, wall: '#e9e7e1', roof: '#dfe5d6', cornice: '#2b2c2f', look: { trim: '#d2cfc7', frame: '#2f3033' },
        style: { bays: 3, win: 0.8, tops: ['round', 'round'], shops: [{ name: 'SKIN BAR', bg: '#1c1d1f', fg: '#e9e6de', lamps: true, awn: '#232427', frame: '#c5563f' }] } }, // painted white, round-headed windows
      { addr: '614 Washington St', w: 6.2, d: 18, storeys: 3, wall: '#b4453f', roof: '#acaa93', cornice: '#2b2a2c', look: { trim: '#e6d9cc', frame: '#d9d4ca' },
        style: { bays: 3, win: 0.9, shops: [{ name: 'Tobacco & Gifts', bg: '#8a6a43', fg: '#f3e6c4', font: '600 serif', lamps: true, frame: '#6f5434' }] } }, // painted red, a brown timber shop
      { addr: '616 Washington St', w: 6.8, d: 18, storeys: 3, wall: '#e5e1d7', roof: '#b9c0b0', cornice: null, look: { trim: '#cfcabe', frame: '#33302e' },
        style: { mat: 'plaster', bays: 3, win: 0.9, shops: [{ name: 'BIRYANI & KEBAB', bg: '#1d1e20', fg: '#e2483a', awn: '#222326', frame: '#2a2a2c' }] } }, // plain white front
      { addr: '618 Washington St', w: 13.4, d: 18, storeys: 3, wall: '#dedbd2', roof: '#b4bcaf', cornice: null, look: { trim: '#c9c1b1', frame: '#4b3a34' },
        style: { mat: 'plaster', at: [4.6, 6, 7.4, 8.8], win: 0.9, ac: 0.4, door: 1, shops: [{ name: '', bg: '', fg: '', w: 0.01, own: bennysBays, bare: true }, { name: 'SUSHI BAR', bg: '#1d1e21', fg: '#f3efe6', awn: '#232428', frame: '#e6e4de' }, { name: 'Fruit & Juice', bg: '#26272a', fg: '#e58c9a', awn: '#2a2b2e', frame: '#232426' }] } }], // cream stone with a bay window up either end, two black shop signs
    self: { addr: '622 Washington St', w: 6.9, d: 22, storeys: 3, wall: '#b4604f', roof: '#a7aea1', cornice: null,
      look: { bays: 3, winAwn: '#23533a', trim: '#b4604f', frame: '#5a4a40' }, // red brick, green awnings on every window
      sign: "BENNY TUDINO'S", awn: null, shopAt: [0, 6.9],
      style: { win: 1.05, ac: 0, door: 9, shops: [{ name: '', bg: '', fg: '', w: 6.3, own: bennys, bare: true }] } },
    right: [
      { addr: '624 Washington St', w: 4.7, d: 18, storeys: 3, wall: '#eceae5', roof: '#74786e', cornice: '#2e3432', look: { trim: '#d9d6ce', frame: '#26282a' },
        style: { mat: 'plaster', bays: 2, win: 1, shops: [{ name: 'LOCK & KEY SUPPLY', bg: '#26282a', fg: '#f4f2ec', awn: '#2a2c2e', frame: '#2a2c2e' }] } }, // white, a black bracketed cornice, a black awning
      { addr: '626 Washington St', w: 4.6, d: 18, storeys: 3, wall: '#e8e2da', roof: '#b0b6a6', cornice: null, look: { trim: '#c9bfb2', frame: '#f0eee9' },
        style: { mat: 'plaster', at: [2.3], win: 2, shops: [{ name: 'Fish Market', bg: '#e6e3dc', fg: '#33363a', font: '600 serif', awn: '#8fb5a6', frame: '#5f6664' }] } }, // white, one wide window a floor
      { addr: '630 Washington St', w: 8.4, d: 18, storeys: 3, wall: '#e9e6de', roof: '#919787', cornice: '#7f9a7c', look: { trim: '#8aa386', frame: '#dfe3da' },
        style: { mat: 'plaster', bays: 4, win: 0.95, shops: [{ name: 'Dress Shop', bg: '#e9e6de', fg: '#5d7a62', font: '600 serif', frame: '#dcd8cf' }] } }, // white with pale green trims and a stepped top
      { addr: '632 Washington St', w: 4.8, d: 18, storeys: 3, wall: '#c4847a', roof: '#dfe8da', cornice: '#eceae4', look: { trim: '#e9e3d9', frame: '#e9e6df' },
        style: { bays: 2, win: 0.95, shops: [{ name: 'Flower Room', bg: '#2a2b2b', fg: '#f0ece2', font: '600 serif', frame: '#3a3532', goods: 'flowers' }] } }, // pink brick, white cornice
      { addr: '638 Washington St', w: 4.4, d: 18, storeys: 3, wall: '#c27a58', roof: '#717670', cornice: '#2c2d30', look: { trim: '#33332f', frame: '#2f3032' },
        style: { bays: 2, win: 0.95, shops: [{ name: 'STATIONERY', bg: '#ece8df', fg: '#b04a3a', frame: '#7a4a34' }] } }, // orange brick, dark window frames
      { addr: '640 Washington St', w: 5.5, d: 18, storeys: 3, wall: '#eeedea', roof: '#cfd2c8', cornice: '#8b8f92', look: { trim: '#9a9da0', frame: '#6c7074' },
        style: { mat: 'plaster', bays: 3, win: 0.85, tops: ['hood', 'hood'], shops: [{ name: 'PET CLINIC', bg: '#2c6799', fg: '#f3e9c9', font: '600 serif', lamps: true, frame: '#2c6799' }] } }, // white over a bright blue shopfront
      { addr: '644 Washington St', w: 5, d: 18, storeys: 3, wall: '#c98a78', roof: '#8f8f88', cornice: '#56524e', corner: 'R', look: { trim: '#a9705f', frame: '#d9d4ca' },
        style: { bays: 3, win: 0.85, tops: ['round', 'round'], shops: [{ name: 'Barber Supply', bg: '#3a3633', fg: '#e8dfcc', font: '600 serif', frame: '#33302e' }] }, side: { bays: 5 } }], // pink brick on the 7th St corner
    around: [
      [ // across Washington St, from 7th St south
        { addr: '635 Washington St', w: 6.5, d: 20, storeys: 3, wall: '#8f4038', cornice: '#1f2422', corner: 'L', look: { trim: '#2b2f2d', frame: '#26292a' },
          style: { bays: 3, win: 0.9, tops: ['hood', 'hood'], shops: [{ name: 'Funeral Home', bg: '#e6dfd0', fg: '#5b2027', font: '600 serif', awn: '#6d1f2c', frame: '#e6dfd0' }] }, side: { bays: 5 } },
        { addr: '631 Washington St', w: 6, d: 20, storeys: 3, wall: '#ebe9e3', cornice: '#1f3a34', look: { trim: '#d5d1c7', frame: '#26292a' }, style: { mat: 'plaster', at: [1.2, 3.5, 4.6], win: 1, shops: [{ name: 'Gallery', bg: '#ebe9e3', fg: '#33363a', font: '600 serif', frame: '#33363a' }] } }, // white, dark green cornice
        { addr: '627 Washington St', w: 6.5, d: 21, storeys: 5, wall: '#a64a34', cornice: null, look: { trim: '#3a3f42', frame: '#22272a' }, style: { ground: 'home', bays: 3, win: 0.95, belts: [2], tops: ['hood', 'hood', 'hood', 'hood'], heads: '#4a5054', parapet: '#8f3f2e' } }, // five storeys of red brick, dark hoods
        { addr: '625 Washington St', w: 15, d: 19.5, storeys: 4, wall: '#7a5546', cornice: null, look: { trim: '#d8ccb8', frame: '#eceae4' },
          style: { at: [1.8, 2.9, 6, 7.9, 11.6, 12.7], win: 0.95, ac: 0.4, parapet: '#8a6352', shops: [{ name: 'Accountants', bg: '#8a6352', fg: '#efe6d6', w: 9.5, awn: '#1c5a41', frame: '#cfc3ae' }, { name: '', bg: '', fg: '', blank: true }] } }, // brown brick with white paired windows and a green awning (depth seeds its roof: 19.5 gives no water tank before the pin's view)
        { addr: '621 Washington St', w: 18.5, d: 24, storeys: 2, wall: '#a39b91', cornice: null, look: { trim: '#8f877d', frame: '#1f2325' },
          style: { mat: 'plaster', at: Array.from({ length: 10 }, (_, i) => 1.35 + i * 1.755), win: 1.66, ac: 0, foot: { mat: 'brick', wall: '#96745f', h: 0.3 }, door: 9, shops: [{ name: '', bg: '', fg: '', blank: true, w: 1 }, { name: 'SAVINGS', bg: '#26427a', fg: '#f3f3ee', w: 3.2, frame: '#1f2325' }, { name: '', bg: '', fg: '', blank: true }] } }, // the bank opposite: a low concrete box with one long band of windows
        { addr: '615 Washington St', w: 13.5, d: 24, storeys: 2, wall: '#a58d74', cornice: '#cfc3ac', look: { trim: '#cfc3ac', frame: '#dfe2e2' },
          style: { at: [1.9, 3.2, 6.1, 7.4, 10.3, 11.6], win: 1.24, ac: 0, foot: { mat: 'plaster', wall: '#cfc3ac', h: 0.3 }, door: 9, shops: [{ name: 'Gas & Light', bg: '#ddd6c6', fg: '#3a3d40', w: 6.2, frame: '#26282a' }, { name: 'CUSTOMER SERVICE', bg: '#ddd6c6', fg: '#6c6a62', w: 6.2, frame: '#26282a' }] } }, // buff brick and limestone, wide windows in threes
        { addr: '609 Washington St', w: 15, d: 24, storeys: 2, wall: '#866253', cornice: null, corner: 'R', look: { trim: '#6f5145', frame: '#2a2c2e' },
          style: { at: [1.6, 3, 4.4, 8, 9.4, 13.2], win: 0.8, ac: 0, door: 9, shops: [{ name: 'WALK-IN CLINIC', bg: '#866253', fg: '#f0ebe0', w: 6, frame: '#6f5145' }, { name: 'Dentist', bg: '#866253', fg: '#f0ebe0', w: 3.4, awn: '#2546a8', frame: '#33302e' }, { name: '', bg: '', fg: '', blank: true }] }, side: { bays: 6 } }, // plain brown brick
      ],
    ],
  },
  // Washington St, east side, First St to Newark St (Google Street View, Nov 2026; widths and storeys from the footprints); painted brick, so smooth; 3.8 storeys = four, below the height that gets a water tower
  basiles: {
    left: [
      { addr: '99 Washington St', w: 8.6, d: 16, storeys: 3, wall: '#e4dfd2', roof: '#b9b7ae', cornice: '#33291f', corner: 'L', look: { trim: '#8d8175', frame: '#34302c' },
        style: { mat: 'plaster', bays: 3, shops: [{ name: 'MOBILE & REPAIR', bg: '#1f4a38', fg: '#f4f1e6', awn: '#1f4a38', frame: '#1f2b26' }] }, side: { bays: 5, ground: 'shop', shops: [{ name: '', bg: '', fg: '', blank: true }, { name: 'MOBILE & REPAIR', bg: '#1f4a38', fg: '#f4f1e6', awn: '#1f4a38', frame: '#1f2b26', w: 4.5 }] } }, // painted white, bracketed cornice
      { addr: '97 Washington St', w: 7.6, d: 20, storeys: 3, wall: '#a8402f', roof: '#c4c2ba', cornice: '#b59a6c', look: { trim: '#c9b48c', frame: '#4a2a1e' },
        style: { bays: 3, shops: [{ name: 'GREEN MARKET', bg: '#1c4737', fg: '#f4f1e6', awn: '#1c4737', frame: '#22302a', goods: 'flowers' }], door: 5 } }, // red paint, flowers on the pavement
      { addr: '95 Washington St', w: 8, d: 24, storeys: 3.8, wall: '#dccb9c', roof: '#cfcabd', cornice: '#6b2228', look: { trim: '#9a8794', frame: '#4b3d45' },
        style: { mat: 'plaster', storeys: 4, bays: 3, tops: ['none', 'plain', 'plain'], shops: [{ name: '', bg: '', fg: '', w: 7.9, own: bakery, bare: true }], door: 5 } }, // buff brick with mauve window frames, a bakery on two floors
      { addr: '93 Washington St', w: 7.7, d: 24, storeys: 3, wall: '#a63f38', roof: '#aeb1a8', cornice: '#2a2624', look: { trim: '#cdbfa8', frame: '#232021' },
        style: { mat: 'plaster', bays: 3, shops: [{ name: 'PHONES', bg: '#f1efe9', fg: '#d0261f', frame: '#b9b4a6' }], door: 0 } }, // red paint, a pale old shopfront
      { addr: '91 Washington St', w: 8.2, d: 20, storeys: 3.8, wall: '#a9463c', roof: '#bec1b6', cornice: '#2b2523', look: { trim: '#d8cfbd', frame: '#2a2224' },
        style: { mat: 'plaster', storeys: 4, bays: 4, tops: ['none', 'round', 'plain'], shops: [{ name: '', bg: '', fg: '', w: 8.1, own: tiledBay, bare: true }], door: 5 } }, // the tiled canopy and bay window
    ],
    self: { addr: '89 Washington St', w: 8.2, d: 12.6, storeys: 3, wall: '#b1443a', roof: '#e2e8da', cornice: '#35413c', corner: 'R', // painted red brick, one long house down Newark St; its other half is in `around`
      look: { trim: '#cfc6b4', frame: '#1f4a38' }, sign: "BASILE'S", awn: null, shopAt: [1.5, 8],
      style: { mat: 'plaster', bays: 3, tops: ['none', 'plain'], shops: [{ name: '', bg: '', fg: '', w: 7.9, own: basiles, bare: true }], door: 5 },
      side: { at: [1.35, 3.35, 5.35, 7.35, 9.35, 11.35], win: 1, tops: ['none', 'plain'], ground: 'shop', shops: [{ name: '', bg: '', fg: '', w: 12, own: basilesSide, bare: true }], door: 5 } },
    right: [],
    around: [[ // the rest of the house on Newark St
      { addr: '60-64 Newark St', w: 19, d: 8.5, storeys: 3, wall: '#b1443a', roof: '#d8dccf', cornice: '#35413c', corner: 'R', look: { trim: '#cfc6b4', frame: '#1f4a38' },
        style: { mat: 'plaster', bays: 10, win: 0.95, tops: ['none', 'plain'], door: 0, shops: [{ name: '', bg: '', fg: '', w: 7.6, own: greenRoom, bare: true }, { name: 'SOUVLAKI', bg: '#1c2438', fg: '#d8b56a', font: '600 serif', frame: '#1c2438', lamps: true }, { name: 'Jeweler', bg: '#1c2438', fg: '#e8e6df', font: '600 serif', frame: '#1c2438' }] } },
    ]],
  },
  // Monroe St, west side, 7th to 8th St: the Monroe Center, two old lofts with a court and a glass link between them (Google Street View, Nov 2026); the south loft is 61 m long in life
  panello: {
    left: [
      { addr: '720 Monroe St, south loft', w: 38, d: 24, storeys: 5, wall: '#5f5c55', own: monroe.south },
      { addr: '720 Monroe St, court and glass link', w: 16, d: 24, storeys: 5, wall: '#8a4a38', own: monroe.court },
    ],
    self: { addr: '720 Monroe St, brick loft', w: 28, d: 24, storeys: 5, wall: '#a05f49', sign: 'PANELLO', awn: null, shopAt: [-1, 2.2], own: monroe.north },
    right: [],
    around: [[{ addr: '727 Monroe St', w: 20, d: 12, storeys: 4, wall: '#9c4e3d', own: monroeFlats }]], // across the street
  },
  // 8th Ave, west side, from W 57th St: the foot of Central Park Place and 4 Columbus Circle (Street View, Apr 2026; Google Maps, Dec 2026)
  pops: {
    left: [],
    self: { addr: '301 W 57th St (975 8th Ave)', w: 29.3, d: 30, storeys: 56, wall: '#83908d', own: pops, sign: "POP'S PIZZA", awn: null, shopAt: [16.3, 20.5] },
    // its real width is 38 m: the map's block ends where Columbus Circle begins, because the map has no 58th St
    right: [{ addr: '4 Columbus Circle', w: 12.6, d: 24, storeys: 8, wall: '#8a7766', roof: '#a9a59c', cornice: null, look: { style: 'stone', trim: '#9a8877', frame: '#23282b' },
      style: { mat: 'plaster', bays: 4, win: 2.15, ac: 0, tops: Array(7).fill('none'), shops: [{ name: 'SALADS', bg: '#2a2b2c', fg: '#efeadf', lamps: true, frame: '#2a2b2c' }, { name: 'PITA GRILL', bg: '#5a4a3c', fg: '#f0e2c6', lamps: true, frame: '#2a2b2c' }] } }],
  },
  // W 38th St, north side, between 7th and 8th, and the lofts across it (Google Street View, Jul 2021 to Apr 2026)
  lazzaras: {
    left: [{ addr: '223 W 38th St (post office)', w: 28.2, d: 27, storeys: 2, wall: '#d9d6cb', own: postOffice }],
    self: { addr: '221 W 38th St', w: 6.4, d: 16, storeys: 5, wall: '#74503f', roof: '#324452', cornice: '#5d4033', look: { style: 'brown' }, sign: "LAZZARA'S", awn: null,
      style: { mat: 'plaster', trim: '#83604e', heads: '#7d5a49', frame: '#e6e2d8', at: [1.2, 3.3, 5.3], win: 0.95, tops: ['none', 'hood', 'hood', 'hood'], ac: 0.3, door: 9, shops: [{ w: 5.8, name: '', bg: '', fg: '', bare: true, own: lazzaras }] } },
    right: [{ addr: '209 W 38th St', w: 34.4, d: 27, storeys: 12, wall: '#a88f68', own: gardenLoft }],
    around: [[
      { addr: '220 W 38th St', w: 37, d: 24, corner: 'L', storeys: 14, wall: '#8d857b', roof: '#77787a', cornice: null, look: { style: 'stone', trim: '#cbc4b6', frame: '#3a3d3f' }, style: { mat: 'brick', bays: 13, belts: [2], win: 1.5, ac: 0.05,
        shops: [{ name: 'TRIMMINGS & BUTTONS', bg: '#2a2b2d', fg: '#e9e6dd', goods: 'board', frame: '#2a2b2d' }, { name: 'ZIPPERS · LACE', bg: '#7b2a26', fg: '#f3ead4', goods: 'board', frame: '#2a2b2d' }, { name: 'FABRICS', bg: '#24425e', fg: '#f7f7f2', goods: 'board', frame: '#2a2b2d' }, { w: 5, name: 'TRUCKS', bg: '#2e2c2a', fg: '#d8d4c8', frame: '#d7a52a' }] } },
      { addr: '230 W 38th St', w: 6.4, d: 20, storeys: 4, wall: '#cfc8ba', roof: '#8d8a83', cornice: '#bdb6a7', look: { style: 'brick', trim: '#ddd7ca', frame: '#4b4a47' }, style: { mat: 'plaster', bays: 3, win: 1.5, ac: 0.3, shops: [{ name: 'LEASING OFFICE', bg: '#3a5f86', fg: '#e8e26a', frame: '#555856' }] } },
      { addr: '234 W 38th St', w: 26, d: 24, storeys: 13, wall: '#a79d90', roof: '#6d6c69', cornice: null, look: { style: 'stone', trim: '#ddd6c8', frame: '#2f3234' }, style: { mat: 'plaster', bays: 8, win: 1.9, ac: 0.04, tops: ['none', 'none', 'none', 'none'] } },
    ], [ // on 39th St; their backs stand over the post office's roof
      { addr: '222 W 39th St', w: 24, d: 24, storeys: 13, wall: '#8f7a62', roof: '#6b7679', look: { style: 'stone', bays: 8, trim: '#b9aa90', band: '#3a3a3a' } }, { addr: '230 W 39th St', w: 20, d: 24, storeys: 16, wall: '#a58c6c', roof: '#6b7679', look: { style: 'stone', bays: 7, trim: '#cdbf9f', band: '#4a3a2c' } },
      { addr: '234 W 39th St', w: 18, d: 24, storeys: 10, wall: '#b8a88c', roof: '#c9bda9', cornice: '#8d7f68', look: { bays: 7, trim: '#d8ccb0', band: '#2f3a48' } },
    ]],
  },
  // Christopher St, south side, Bleecker to Bedford St, and the side across it (Google Street View, Apr 2026)
  lindustrie: {
    left: [
      { addr: '328 Bleecker St', w: 13, d: 19, storeys: 4, wall: '#9d3a36', roof: '#8c8a8a', cornice: '#5a2623', corner: 'L', look: { trim: '#6d2f2b', frame: '#3a2a27', escape: '#2c2826' },
        style: { bays: 5, heads: '#6d2f2b', tops: ['hood', 'hood', 'hood'], ac: 0.3, door: 1, shops: [{ name: 'ESPRESSO', bg: '#23302b', fg: '#e9e4d6', awn: '#25332e', frame: '#23302b', goods: 'cafe', w: 5.4 }, { name: 'Optician', bg: '#54231f', fg: '#efe2cc', font: '600 serif', frame: '#54231f' }] },
        side: { bays: 7, ground: 'shop', escape: [4, 5], door: 9, shops: [{ name: 'ESPRESSO', bg: '#23302b', fg: '#e9e4d6', awn: '#25332e', frame: '#23302b', goods: 'cafe' }, { name: 'ESPRESSO', bg: '#23302b', fg: '#e9e4d6', awn: '#25332e', frame: '#23302b' }, { name: 'Leather Goods', bg: '#54231f', fg: '#efe2cc', frame: '#54231f', goods: 'board' }] } }, // red all round the corner, dark awnings
      { addr: '94-96 Christopher St', w: 9.8, d: 21, storeys: 4, wall: '#983735', roof: '#7a7f80', cornice: '#5a2623', look: { trim: '#6d2f2b', frame: '#4a302b', escape: '#4b2f29' },
        style: { bays: 6, win: 0.78, heads: '#6d2f2b', tops: ['hood', 'hood', 'hood'], escape: [2, 3], ac: 0.3, shops: [{ name: 'Cards & Coins', bg: '#4d2320', fg: '#e8c98a', frame: '#4d2320', goods: 'board' }, { name: 'NEWS', bg: '#4d2320', fg: '#e8c98a', awn: '#2c4a3a', frame: '#4d2320' }] } },
      { addr: '98 Christopher St', w: 8.3, d: 16, storeys: 6, wall: '#a8482f', roof: '#636c73', cornice: '#2f2926', look: { trim: '#2e2927', frame: '#2b2927', escape: '#26272a' },
        style: { bays: 4, heads: '#2e2927', tops: ['hood', 'hood', 'hood', 'hood', 'hood'], escape: [1, 2], ac: 0.45, shops: [{ name: 'DELI', bg: '#1f1f1e', fg: '#ff6a4a', frame: '#1f1f1e' }, { name: 'Wine & Spirits', bg: '#1f1f1e', fg: '#e9e4d6', frame: '#1f1f1e', goods: 'board' }] } }], // orange-red brick, black iron
    self: { addr: '100-104 Christopher St', w: 21.4, d: 20, storeys: 6, wall: '#dfc592', roof: '#c5c5c3', cornice: '#4b4138', look: { trim: '#d6c8a4', frame: '#6a645b', escape: '#2f5747' },
      style: { at: [1.35, 3.15, 5.25, 6.1, 8.3, 10.3, 11.15, 13.2, 15.2, 16.05, 18.2, 20.05], win: 0.86, heads: '#c9ae7c', tops: ['plain', 'plain', 'plain', 'plain', 'plain'], belts: [5], ac: 0.22, escape: [[0, 1], [10, 11]], door: 9, shops: [{ w: 20.8, name: '', bg: '', fg: '', bare: true, own: lindustrie }] },
      sign: "L'INDUSTRIE", awn: null, shopAt: [12.4, 20.4] }, // cream brick, green fire escapes, one black front along the whole ground floor
    right: [{ addr: '106-110 Christopher St', w: 9.5, d: 22, storeys: 5, wall: '#8a4637', roof: '#c1c1c0', cornice: '#4f7466', corner: 'R', look: { trim: '#d5cab1', frame: '#2c2a28', escape: '#26272a' },
      style: { bays: 4, stone: true, tops: ['frame', 'frame', 'frame', 'frame'], belts: [2], escape: [1, 2], ac: 0.3, door: 9, shops: [{ w: 8.9, name: '', bg: '', fg: '', bare: true, own: stoneFoot }] }, side: { bays: 7, stone: true } }],
    around: [[ // across the street, Bedford to Bleecker St
      { addr: '113-115 Christopher St', w: 11.4, d: 20, storeys: 5, wall: '#8d6c62', roof: '#77787a', cornice: '#4d3a35', corner: 'L', look: { trim: '#7b5c53', frame: '#25282a', escape: '#24292b' },
        style: { mat: 'plaster', bays: 8, win: 0.78, heads: '#6f5249', tops: ['hood', 'hood', 'hood', 'hood'], escape: [[1, 2], [5, 6]], ac: 0.4, shops: [{ name: 'Moon & Mineral', bg: '#222325', fg: '#d8f0ee', frame: '#222325', goods: 'flowers' }, { name: 'Curios', bg: '#222325', fg: '#e6a7a0', frame: '#222325', goods: 'board' }] }, side: { mat: 'plaster', bays: 7 } }, // brown stucco, black shops
      { addr: '107 Christopher St', w: 8.4, d: 20, storeys: 5, wall: '#8b4334', roof: '#8a8987', cornice: '#3d2a26', look: { trim: '#a89c8d', frame: '#e6e1d5', escape: '#d9d3c5' },
        style: { bays: 4, heads: '#4d3730', tops: ['pediment', 'hood', 'hood', 'hood'], belts: [2], escape: [1, 2], shops: [{ name: '', bg: '#481d20', fg: '#481d20', frame: '#481d20', goods: 'cafe' }] } }, // white fire escape, oxblood front
      { addr: '103 Christopher St', w: 2.6, d: 24, storeys: 1, wall: '#7d7a74', own: yardGate },
      { addr: '95 Christopher St', w: 39.3, d: 24, storeys: 14, wall: '#9f8767', own: court95 },
    ]],
  },
  // Bleecker St, east side, Christopher to Grove St (Google Street View, Apr 2026; photos on Google Maps up to Dec 2026)
  mamas: {
    left: [{ addr: '327-331 Bleecker St', w: 15, d: 19, storeys: 1, wall: '#2f7a4d', corner: 'L', own: fencedLot }], // pulled down, fenced
    self: { addr: '323-325 Bleecker St', w: 11.7, d: 19, storeys: 6, wall: '#c9a271', roof: '#b3aeab', cornice: '#77797a', look: { trim: '#d8c39a', frame: '#33503f', escape: '#232527' },
      style: { at: [0.95, 2.7, 4.75, 6.6, 8.8, 10.65], heads: '#c4ad84', tops: ['plain', 'plain', 'plain', 'plain', 'round'], stripes: 1, belts: [2, 5], quoins: 'LR', escape: [2, 3], ac: 0.35, door: 9, shops: [{ w: 11.1, name: '', bg: '', fg: '', bare: true, own: mamas }] },
      sign: "MAMA'S TOO", awn: null, shopAt: [4.7, 11.7] }, // buff brick with striped courses, black fire escape
    right: [{ addr: '317-321 Bleecker St', w: 25, d: 22, storeys: 6, wall: '#d59c58', roof: '#9e9b9a', cornice: '#a08a62', corner: 'R', look: { trim: '#d8c49a', frame: '#3b463f', escape: '#4f9a5d' },
      style: { bays: 10, win: 0.98, stone: true, tops: ['frame', 'pediment', 'frame', 'pediment', 'frame'], belts: [2, 5], escape: [[1, 2], [6, 7]], ac: 0.35, door: 0, foot: { mat: 'plaster', wall: '#8d897f', h: 0.1 },
        shops: [{ name: 'Lash & Brow', bg: '#3a4d9c', fg: '#f4d9e6', frame: '#d9d6cf', w: 4.6 }, { name: 'NAILS', bg: '#b3262c', fg: '#fff1e6', frame: '#b3262c', w: 4.2 }, { name: 'Knitwear', bg: '#1f3d52', fg: '#efeee8', font: '600 serif', frame: '#1f2123', goods: 'board' }, { name: 'Knitwear', bg: '#1f2123', fg: '#efeee8', font: '600 serif', frame: '#1f2123' }] },
      side: { bays: 7, stone: true, ground: 'shop', door: 9, shops: [{ name: 'Knitwear', bg: '#1f2123', fg: '#efeee8', font: '600 serif', frame: '#1f2123' }, { name: 'Osteria', bg: '#2b2e33', fg: '#efe6d0', font: '600 serif', awn: '#3a3d42', frame: '#2b2e33', goods: 'cafe' }, { name: '', bg: '', fg: '', blank: true }] } }], // yellow brick, green iron
    around: [
      [ // across Bleecker St, Grove St back to the red corner house that L'Industrie's row has
        { addr: '316 Bleecker St', w: 9.2, d: 16, storeys: 4, wall: '#a3543a', roof: '#8a8987', cornice: '#c9b48c', corner: 'L', look: { trim: '#6f4a3c', frame: '#cfc3a4' },
          style: { bays: 3, win: 1.2, heads: '#6f4a3c', tops: ['hood', 'hood', 'hood'], ac: 0, door: 9, shops: [{ name: 'Ranger & Sons', bg: '#5a4338', fg: '#d9cdb4', font: '600 serif', frame: '#3c4650', goods: 'board' }] }, side: { bays: 5, ground: 'shop', door: 9, shops: [{ name: 'Ranger & Sons', bg: '#5a4338', fg: '#d9cdb4', font: '600 serif', frame: '#3c4650' }, { name: '', bg: '', fg: '', blank: true }] } }, // tall first-floor windows
        { addr: '318-322 Bleecker St', w: 16, d: 16, storeys: 4, wall: '#e2d8c0', roof: '#77787a', cornice: '#6d5d50', look: { trim: '#cbbfa5', frame: '#3b3632', escape: '#2b2927' },
          style: { bays: 8, win: 0.95, escape: [4, 5], ac: 0.3, foot: { mat: 'brick', wall: '#99503a', h: 0.35 }, door: 2, shops: [{ name: 'Moss', bg: '#1d1d1e', fg: '#efeee8', awn: '#1d1d1e', frame: '#26282a' }, { name: 'SHOE REPAIR', bg: '#4a2f28', fg: '#f0e3c8', frame: '#4a2f28', goods: 'board', w: 5 }, { name: 'Outfitters', bg: '#e9e5da', fg: '#2a2826', awn: '#1d1d1e', frame: '#26282a' }] } }, // cream paint over a red brick foot
        { addr: '324 Bleecker St', w: 7.5, d: 12.5, storeys: 4, wall: '#b3573c', roof: '#8c8a8a', cornice: '#2c3a34', look: { trim: '#7d4a36', frame: '#1f3a34' }, style: { bays: 3, win: 1.15, heads: '#7d4a36', tops: ['hood', 'hood', 'hood'], ac: 0, door: 9, shops: [{ name: 'Blue Nile Beads', bg: '#1f3f8f', fg: '#efeee8', awn: '#2348a8', frame: '#6d4a3c' }] } }, // blue awning
      ],
      [ // beyond Christopher St
        { addr: '333 Bleecker St', w: 6.6, d: 13, storeys: 3, wall: '#a65b44', roof: '#8a8987', cornice: '#8c8273', look: { trim: '#e4ddcd', frame: '#e8e4da' }, style: { bays: 2, win: 1.1, ac: 0, shops: [{ name: 'Felicity', bg: '#2b2f36', fg: '#efeee8', awn: '#2744a0', frame: '#e4e2dc' }] } },
        { addr: '329 Bleecker St', w: 10.4, d: 13, storeys: 3, wall: '#a2563f', roof: '#77787a', cornice: null, corner: 'R', look: { trim: '#e4ddcd', frame: '#e8e4da', escape: '#2b2927' }, style: { bays: 3, win: 1.25, tops: ['plain', 'round'], escape: [1, 2], ac: 0.3, parapet: '#d8d0c0', door: 9, shops: [{ w: 9.8, name: '', bg: '', fg: '', bare: true, own: whiteCorner }] }, side: { bays: 4, ground: 'home' } }, // round-headed top windows, white corner shop
      ],
      [{ addr: '315 Bleecker St', w: 13, d: 16, storeys: 3, wall: '#7d2f33', roof: '#8a8987', cornice: null, corner: 'L', look: { trim: '#9a6a52', frame: '#2b2927' }, style: { bays: 4, win: 1.2, ac: 0.3, parapet: '#7d2f33', door: 9, shops: [{ name: 'Coffee Bar', bg: '#2a2c2e', fg: '#efeee8', frame: '#3c4650', goods: 'cafe' }, { name: 'Perfumery', bg: '#5f2428', fg: '#f0e3c8', font: '600 serif', frame: '#5f2428' }] }, side: { bays: 5 } }], // beyond Grove St, painted dark red
      [{ addr: '310 Bleecker St', w: 12, d: 16, storeys: 4, wall: '#7e4d41', roof: '#8c8a8a', cornice: '#5a4038', corner: 'R', look: { trim: '#6a4238', frame: '#2b2927' }, style: { bays: 5, heads: '#5f3c33', ac: 0.3, door: 9, shops: [{ name: 'Tailor', bg: '#33281f', fg: '#efe2cc', awn: '#23221f', frame: '#efece4' }, { name: 'The Corner', bg: '#241c18', fg: '#e8c98a', font: '600 serif', frame: '#241c18' }] }, side: { bays: 5 } }],
    ],
  },
  // Bleecker St, west side, between Morton and Jones (Commons 2021 to 2024, Google Maps Sept 2024 and Nov 2026)
  johns: {
    left: [],
    self: { addr: '272-278 Bleecker St', w: 22.4, d: 15.2, storeys: 6, wall: '#8a4639', roof: '#c0c2c2', cornice: null, corner: 'L', cant: 1.9,
      look: { trim: '#c6b69c', frame: '#4a2a22', escape: '#2b2724' },
      sign: "JOHN'S", awn: null, shopAt: [13.2, 22.1],
      style: { at: [1.4, 3.6, 6, 8.3, 13.3, 16, 18.8], slot: 10.9, tops: ['frame', 'pediment', 'hood', 'pediment', 'plain'], belts: [2, 5], stripes: 5, quoins: 'LR', parapet: '#6b382e', foot: { mat: 'plaster', wall: '#c9b796', h: 0.62 }, escape: [2, 3], door: 1,
        shops: [{ ...DELI, w: 4.4 }, { name: 'Atelier', bg: '#ece8df', fg: '#2a2826', font: '600 serif', lamps: true, frame: '#ece8df' }, { name: '', bg: '', fg: '', w: 8.9, own: johns, bare: true }] },
      side: { bays: 6, ground: 'shop', door: 0, shops: [{ name: '', bg: '', fg: '', blank: true }, { ...DELI, w: 4 }], escape: [2, 3], stripes: 5 } }, // dark red brick, pale stone, the corner cut off at Morton St
    right: [
      { addr: '280 Bleecker St', w: 7.9, d: 19, storeys: 4, wall: '#e6e1d6', roof: '#5f686d', cornice: '#7d2a2a', look: { trim: '#d3ccbf', frame: '#3a3634', escape: '#7d2a2a' },
        style: { mat: 'plaster', bays: 3, escape: [0, 1], shops: [{ name: 'TAP ROOM', bg: '#1b1a1a', fg: '#e2483a', awn: '#1f1e1e', frame: '#1b1a1a' }], door: -1 } }, // painted white, red cornice and fire escape
      { addr: '282 Bleecker St', w: 6.4, d: 22, storeys: 3, wall: '#c3a06e', roof: '#77787a', cornice: '#4b3428', look: { trim: '#b08d5f', frame: '#2f2a26' },
        style: { bays: 3, shops: [{ name: 'Enoteca', bg: '#2b4a38', fg: '#efe6d0', font: '600 serif', awn: '#2f5a42', frame: '#33261f', goods: 'cafe' }] } }, // buff brick
      { addr: '284-286 Bleecker St', w: 14.3, d: 21, storeys: 3, wall: '#b8603f', roof: '#8b8a88', cornice: null, corner: 'R', look: { trim: '#a9553a', frame: '#2c2622' },
        style: { at: [1.6, 4.6, 5.8, 8.6, 11.4, 12.6], parapet: '#a5543a', foot: { mat: 'plaster', wall: '#9c4a34', h: 0.5 }, shops: [{ name: 'CANTINA', bg: '#9c4a34', fg: '#f3e3c4', frame: '#3a211a' }, { name: 'Bar & Kitchen', bg: '#9c4a34', fg: '#f3e3c4', frame: '#3a211a', goods: 'cafe' }] },
        side: { ground: 'shop', shops: [{ name: 'CANTINA', bg: '#9c4a34', fg: '#f3e3c4', frame: '#3a211a' }, { name: 'Bar & Kitchen', bg: '#9c4a34', fg: '#f3e3c4', frame: '#3a211a' }] } }], // the tip that Seventh Ave cuts off
    around: [
      [ // across Bleecker St, from Jones St south
        { addr: '277 Bleecker St', w: 9.2, d: 24, storeys: 6, wall: '#b59a76', cornice: '#9c8260', corner: 'L', look: { trim: '#a98c64', frame: '#2b2724', escape: '#b9ab92' },
          style: { bays: 4, tops: ['round', 'plain', 'plain', 'round', 'plain'], belts: [1, 2, 4], foot: { mat: 'brick', wall: '#87452f', h: 0.35 }, escape: [1, 2], shops: [{ name: 'Sugar & Rose', bg: '#d98a9d', fg: '#fff4ee', font: '600 serif', frame: '#231d1c' }, { name: 'FLOWERS', bg: '#87452f', fg: '#f4e6d2', frame: '#2c2521', goods: 'flowers' }] },
          side: { bays: 8, tops: ['round', 'plain', 'plain', 'round', 'plain'], belts: [1, 2, 4] } }, // tan brick, round-headed windows
        { addr: '275 Bleecker St', w: 7, d: 24, storeys: 4, wall: '#8d5140', cornice: '#4a3a30', look: { trim: '#b39c80', frame: '#2b2724', escape: '#2b2724' }, style: { bays: 3, escape: [0, 1], shops: [{ name: 'Herbs & Teas', bg: '#3f8f74', fg: '#f3f4e8', frame: '#4b5250' }], door: -1 } },
        { addr: '273 Bleecker St', w: 7.7, d: 24, storeys: 3, wall: '#5f342a', cornice: null, look: { trim: '#4c2a22', frame: '#1f1c1b' }, style: { at: [1.15, 1.95, 2.75, 4.95, 5.75, 6.55], win: 0.74, shops: [{ name: 'MUSIC', bg: '#22374f', fg: '#f1ead9', awn: '#2b4a6d', frame: '#1f1c1b' }] } }, // dark brick, wide windows in three
        { addr: '271 Bleecker St', w: 3.9, d: 13, storeys: 3, wall: '#b4603f', cornice: '#22302a', look: { trim: '#c9b496', frame: '#22302a' }, style: { bays: 2, shops: [{ name: 'Tailor', bg: '#6d7072', fg: '#f4f1ea', awn: '#8a8d8e', frame: '#22302a' }] } },
        { addr: '269 Bleecker St', w: 3.7, d: 11, storeys: 3, wall: '#9c4a38', cornice: '#e8e4da', look: { trim: '#e2dccf', frame: '#e8e4da' }, style: { bays: 2, shops: [{ name: 'Gelato', bg: '#efece4', fg: '#8c3a4a', font: '600 serif', frame: '#efece4' }] } },
        { addr: '265 Bleecker St', w: 7.3, d: 24, storeys: 3, wall: '#93472f', cornice: null, look: { trim: '#8a4530', frame: '#e3ded2' }, style: { bays: 4, shops: [{ name: 'Barber', bg: '#3aa79c', fg: '#ffffff', frame: '#e9e6de' }] } },
        { addr: '259 Bleecker St', w: 15, d: 24, storeys: 6, wall: '#a24b38', cornice: '#7a4032', look: { trim: '#d9cfba', frame: '#2b2724', escape: '#22252a' }, style: { bays: 7, tops: ['frame', 'hood', 'frame', 'round', 'plain'], belts: [2], courses: true, escape: [[1, 2], [5, 6]], shops: [{ name: 'SHOES', bg: '#f0ebdc', fg: '#a8261f', frame: '#efe9da' }, { name: 'Skin & Bath', bg: '#7fa9a8', fg: '#f7f7f2', frame: '#dfe5e2' }, { name: 'Osteria', bg: '#1f1e1e', fg: '#e24a36', awn: '#232426', frame: '#4a2f20', goods: 'cafe' }], door: 1 } }, // red brick, white stone frames
      ],
      [ // across Bleecker St, north of Jones St
        { addr: '289 Bleecker St', w: 8.6, d: 22, storeys: 6, wall: '#8f4a3a', cornice: '#3d342d', look: { trim: '#bba88e', frame: '#2b2724', escape: '#2b2724' }, style: { bays: 4, escape: [1, 2], shops: [{ name: 'Wine & Cheese', bg: '#3b1f2b', fg: '#e9d6b0', font: '600 serif' }] } },
        { addr: '287 Bleecker St', w: 7.5, d: 20, storeys: 5, wall: '#a0563f', cornice: '#5b3a2f', look: { trim: '#cbb79a', frame: '#2b2724' }, style: { bays: 4, shops: [{ name: 'Tea House', bg: '#36523f', fg: '#f3ead2', awn: '#3f6048' }] } },
        { addr: '285 Bleecker St', w: 7.6, d: 20, storeys: 5, wall: '#7f3f31', cornice: '#3a2f29', look: { trim: '#a8937a', frame: '#2b2724', escape: '#2b2724' }, style: { bays: 4, escape: [1, 2], shops: [{ name: 'Bistro', bg: '#5b2420', fg: '#f0dcb8', font: '600 serif', frame: '#5b2420' }], door: -1 } },
        { addr: '283 Bleecker St', w: 7.6, d: 20, storeys: 5, wall: '#dcd4c3', cornice: '#6b4431', look: { style: 'stone', trim: '#6b4431', frame: '#26221f', escape: '#6b4431' }, style: { courses: false, bays: 4, tops: ['hood', 'hood', 'hood', 'hood'], escape: [1, 2], shops: [{ name: 'Curry House', bg: '#6b2430', fg: '#f3e9da', frame: '#5f3524' }, { name: 'COOKIES', bg: '#4b3a66', fg: '#f3f0f6', frame: '#c9c4bd' }] } }, // cream plaster, brown hoods and fire escape
        { addr: '281 Bleecker St', w: 7.6, d: 11.4, storeys: 4, wall: '#c08f74', cornice: '#4f3b30', corner: 'R', look: { trim: '#6b4a3a', frame: '#2b2724', escape: '#a8968a' }, style: { bays: 3, escape: [1, 2], shops: [{ name: 'ALE HOUSE', bg: '#1b1b1c', fg: '#d9d5cc', awn: '#1f1f20', frame: '#1b1b1c' }] },
          side: { bays: 3, ground: 'shop', shops: [{ name: 'ALE HOUSE', bg: '#1b1b1c', fg: '#d9d5cc', awn: '#1f1f20', frame: '#1b1b1c' }] } }, // peach-coloured brick, black awnings
      ],
      [ // past Morton St, toward the church
        { addr: '268 Bleecker St', w: 5.2, d: 16, storeys: 4, wall: '#9a5341', cornice: '#e2dccf', look: { trim: '#d9d0bf', frame: '#2b2724' }, style: { bays: 3, shops: [{ name: 'Bakery', bg: '#c9a35c', fg: '#3a2413', font: '600 serif', awn: '#7a4b23' }] } },
        { addr: '270 Bleecker St', w: 5.2, d: 16.5, storeys: 4, wall: '#b3a996', cornice: '#8d8371', corner: 'R', look: { style: 'stone', trim: '#cfc6b4', frame: '#2b2724' }, style: { bays: 2, courses: false, shops: [{ name: 'Pasticceria', bg: '#8c2f25', fg: '#f6ead2', font: '600 serif', awn: '#8c2f25' }] }, side: { bays: 5 } }, // grey plaster on the Morton St corner
      ],
    ],
  },
  // Carmine St, north side, by Sixth Ave (Commons, 2022; Mapillary 2014)
  joes: {
    left: [{ addr: '11 Carmine St', w: 7.5, d: 27, storeys: 5, wall: '#c29a6c', roof: '#bbbbbd', cornice: '#7d6448',
      look: { bays: 3, trim: '#e8dcc4', band: '#3a3a3d' } }], // buff brick
    self: { addr: '7 Carmine St', w: 13.2, d: 26, storeys: 5, wall: '#8d4b39', roof: '#7b797c', cornice: '#4a3830',
      look: { bays: 5, band: ['#f3eee4', '#3f6e8c'], frame: '#2e2b29', escape: '#2b2724' },
      sign: "JOE'S PIZZA", signFg: '#c0302a', awn: ['#6d2a2c', '#6d2a2c'], shopAt: [2.5, 8] },
    right: [{ addr: '301 Sixth Ave', w: 11, d: 15.5, storeys: 3, wall: '#c8a26b', roof: '#7e838d', cornice: null, hip: '#7fa392',
      look: { bays: 4, band: '#1f4f8a' } }], // yellow brick, green copper roof, on the Sixth Ave corner
  },
  // Wall St, south side, between Pearl and Hanover: the foot of 63 Wall St (Commons, 2025 and 2026)
  upside: {
    left: [{ addr: '67 Wall St', w: 43.9, d: 40, storeys: 25, wall: '#a48c70', roof: '#6d6b66', cornice: null, corner: 'L', own: wall67 }],
    // the shop is the fourth of the six bays
    self: { addr: '63 Wall St', w: 34.3, d: 40, storeys: 37, wall: '#a18a6e', roof: '#8b857a', cornice: null, corner: 'R', own: wall63, sign: 'UPSIDE PIZZA', awn: null, shopAt: [15.2, 18.9] },
    right: [],
  },
  // Water St, south side, at the Old Fulton St corner, under the Brooklyn Bridge (Google Maps photos Jan, Jun and Dec 2026)
  ignazios: {
    left: [],
    self: { addr: '4 Water St', w: 19.5, d: 15, storeys: 3, wall: '#b85d44', own: ignazios, sign: "IGNAZIO'S", awn: null, shopAt: [6.5, 19.5] },
    right: [],
    around: [[{ addr: '9 Water St', w: 10, d: 6.6, storeys: 1, wall: '#9a5440', own: smokehouse }]],
  },
  // Front St, north side, at the Old Fulton St corner: the Long Island Safe Deposit Co. building of 1869, white all over, and Old Fulton St from there to the river (Google Street View, Sep 2026; Front St also Jul 2014)
  grimaldis: {
    left: [],
    self: { addr: '1 Front St', w: 11, d: 11.1, storeys: 2, tall: true, wall: '#efede6', sign: "GRIMALDI'S", awn: null, shopAt: [0, 2.6], corner: 'L', own: grimaldis }, // its door is across the corner
    right: [{ addr: '5 Front St', w: 8.7, d: 20, storeys: 3, wall: '#9c4a38', roof: '#717980', cornice: '#d9d1c1', look: { trim: '#ddd6c8', frame: '#d9d5ca' },
      style: { bays: 5, win: 0.9, ac: 0, tops: ['plain', 'plain'], door: 9, shops: [{ name: '', bg: '', fg: '', w: 8.1, own: frontFive, bare: true }] } }], // red brick of 1834 on granite posts, doors up black steps
    around: [[ // Old Fulton St, the bank's side, from the river's end; Nos. 1 to 13 are left out for want of room
      { addr: '15 Old Fulton St', w: 5.6, d: 11.5, storeys: 4, wall: '#94533f', roof: '#a9a9a4', cornice: '#cdc4b2', look: { trim: '#d3cab9', frame: '#e6e1d5' }, style: { bays: 3, win: 0.92, ac: 0, tops: ['plain', 'plain', 'plain'], door: 9, shops: [{ name: '', bg: '', fg: '', w: 5, own: granitePosts, bare: true }] } }, // green doors between granite posts
      { addr: '17 Old Fulton St', w: 5.7, d: 11.5, storeys: 4, wall: '#a5302a', roof: '#c6c3bd', cornice: '#85796a', look: { trim: '#ddd6ca', frame: '#dcd7cc' }, style: { bays: 3, win: 0.92, ac: 0.3, tops: ['plain', 'plain', 'plain'], escape: [0, 1], escCol: '#1d1b1a', door: 1, shops: [{ name: 'BURGER COUNTER', bg: '#1c1b1c', fg: '#c8372c', awn: '#98262b', frame: '#1c1b1c' }] } }, // painted red, a black fire escape
      { addr: '19 Old Fulton St', w: 5.3, d: 11.5, storeys: 1, wall: '#55555a', own: lowShop }, { addr: 'the yard beside the bank', w: 3.2, d: 11.5, storeys: 0, wall: '#8f8c85', own: bankYard },
    ], [{ addr: '8 Old Fulton St', w: 15, d: 12, storeys: 1, wall: '#a4543c', own: archRow }], [ // across the street, either side of the Eagle Warehouse
      { addr: '50 Old Fulton St', w: 13.5, d: 14, storeys: 1, wall: '#8c4434', own: lowBrick },
      { addr: '44 Old Fulton St', w: 14.5, d: 14, storeys: 4, wall: '#9b988f', roof: '#8c8a84', cornice: '#a8a59c', look: { trim: '#a8a59c', frame: '#26282b' }, style: { mat: 'plaster', bays: 5, win: 1.3, ac: 0.1, tops: ['none', 'none', 'round'], shops: [{ name: 'ALIMENTARI ROSSI', bg: '#1b1b1c', fg: '#eee9dd', awn: '#1f1f21', frame: '#1c1b1c' }, { name: 'WINE BAR', bg: '#26282a', fg: '#eee9dd', frame: '#1c1b1c' }] } }, // grey, round-headed windows at the top
    ]],
  },
  // Avenue J, south side, E 15th to E 14th St, and what faces it (Google Street View, Oct 2024 and Sep 2019; Google Maps to Dec 2026); true widths here, FRONTS narrows them; the rows in `around` are already narrowed to the map's blocks
  difara: {
    left: [],
    self: { addr: '1424 Avenue J', w: 6, d: 22, storeys: 4, wall: '#a9694a', roof: '#cacbca', cornice: null, corner: 'L',
      look: { trim: '#b9ab95', frame: '#3b3431', escape: '#1b1918' }, sign: 'DI FARA', awn: null, shopAt: [0, 6],
      style: { bays: 3, win: 0.86, escape: [1, 2], quoins: 'LR', parapet: '#b58a78', ac: 0.2, door: 5, shops: [{ name: '', bg: '', fg: '', w: 5.4, own: difara, bare: true }] },
      side: { wall: '#b5764f', at: [2.6, 8.9, 11, 17.9, 20.4], win: 1, ac: 0.5, ground: 'shop', door: 5, shops: [{ name: '', bg: '', fg: '', w: 21.4, own: difaraSide, bare: true }] } }, // orange brick, bays and battlements down E 15th St
    right: [
      { addr: '1422 Avenue J', w: 6, d: 19, storeys: 3, wall: '#a8613f', roof: '#d9d7d5', cornice: '#5b4a3c', look: { trim: '#b7a68e', frame: '#d6d2c8' },
        style: { at: [1, 1.95, 2.9, 4.6], win: 0.84, quoins: 'LR', ac: 0.4, shops: [{ name: 'HARDWARE', bg: '#2a3a9c', fg: '#f0c64a', awn: '#2a3a9c', frame: '#8b8d8f' }] } }, // brick, a bracketed cornice, a bright blue awning
      { addr: '1418 Avenue J', w: 8, d: 19, storeys: 1, wall: '#6f6a62', roof: '#a5a19a', cornice: null, look: { trim: '#8b867c', frame: '#2a2c2c' },
        style: { door: 5, shops: [{ name: 'BOOKS & GIFTS', bg: '#1c5f48', fg: '#efece0', awn: '#1c5f48' }, { name: 'FALAFEL', bg: '#2b322d', fg: '#d9dccf', awn: '#2b322d' }] } }, // one low storey, two green awnings
      { addr: '1416 Avenue J', w: 6, d: 19, storeys: 3, wall: '#242528', roof: '#8d8a84', cornice: '#1b1c1e', look: { trim: '#3a3b3e', frame: '#8f8b83' },
        style: { mat: 'plaster', at: [1, 2.7, 4.4], win: 0.82, ac: 0.4, shops: [{ name: 'KEBAB HOUSE', bg: '#d2355a', fg: '#fbf4ee', awn: '#d2355a', frame: '#1a1a1c' }] } }, // black boards from the roof down, a pink awning
      { addr: '1412 Avenue J', w: 12.5, d: 20, storeys: 3.85, wall: '#cdc1aa', roof: '#b9b7b1', cornice: null, look: { trim: '#b3a68d', frame: '#e4e2dc' },
        style: { mat: 'plaster', storeys: 4, at: [1.5, 2.45, 3.4, 7.6, 8.55, 9.5], win: 0.92, ac: 0, tops: ['none', 'none', 'none'], shops: [{ name: 'BUTCHER', bg: '#d8cfbd', fg: '#c03a2c', awn: '#7a3b30', frame: '#2a2622' }, { name: 'DELI & CATERING', bg: '#a58f72', fg: '#3a2c22', awn: '#54613c', frame: '#2a2622' }] } }, // cream render, windows in threes; 3.85 storeys = four, just below the height that gets a water tower
      { addr: '1410 Avenue J', w: 6, d: 19, storeys: 3, wall: '#7d7067', roof: '#9d9890', cornice: null, look: { trim: '#a9a297', frame: '#e0ddd6' },
        style: { at: [1, 2.2, 3.9], win: 0.9, parapet: '#8f8d86', shops: [{ name: 'DONUTS', bg: '#3a2b36', fg: '#f1a24e', awn: '#3a2b36', frame: '#c46a2c' }] } }, // grey-brown brick
      { addr: '1408 Avenue J', w: 6, d: 19, storeys: 3, wall: '#c6aa82', roof: '#c9c6bf', cornice: null, look: { trim: '#a98d68', frame: '#33302d' },
        style: { mat: 'plaster', at: [1, 1.9, 2.8, 4.1], win: 0.8, tops: ['none', 'none'], shops: [{ name: 'PHARMACY', bg: '#2c57b4', fg: '#eef2f6', awn: '#2c57b4', frame: '#8f9396' }] } }, // tan render
      { addr: '1402 Avenue J', w: 12.5, d: 19, storeys: 2, wall: '#9c6047', roof: '#c3c1bb', cornice: null, corner: 'R', look: { trim: '#c9b99e', frame: '#2f3133' },
        style: { bays: 4, shops: [{ name: 'SAVINGS BANK', bg: '#24508f', fg: '#f4f4f0', frame: '#b5b8ba' }] }, side: { bays: 6 } }], // low brick on the E 14th St corner
    around: [
      [ // across the avenue, E 14th to E 15th St
        { addr: '995 E 14th St', w: 6.6, d: 18, storeys: 2, wall: '#dfddd6', hip: '#2b3138', cornice: null, corner: 'L', look: { trim: '#c4c2ba', frame: '#3a3d40' },
          style: { mat: 'plaster', bays: 3, shops: [{ name: 'OPTICAL', bg: '#eeece6', fg: '#2a4fae', awn: '#2a4fae', frame: '#4a4d50' }] }, side: { bays: 6 } }, // white, a dark pointed roof (wider, and its flat top would show in copper green)
        { addr: '1405 Avenue J', w: 16.4, d: 19, storeys: 3, wall: '#dcd9d0', roof: '#cfccc4', cornice: null, look: { trim: '#a08674', frame: '#5b5f61' },
          style: { mat: 'plaster', storeys: 1, foot: { mat: 'brick', wall: '#8f5c48', h: 0.3 }, door: 5, shops: [0, 1, 2].map(() => ({ name: '', bg: '#8f5c48', fg: '#8f5c48', awn: '#b6252d', frame: '#5b5f61' })) } }, // a blank white wall over brick and red awnings
        { addr: '1413 Avenue J', w: 11, d: 19, storeys: 3, wall: '#8c5743', roof: '#b1aea7', cornice: null, look: { trim: '#8a2f2c', frame: '#ebe9e3' },
          style: { bays: 4, win: 1.15, tops: ['frame', 'frame'], ac: 0, parapet: '#cfc4b4', door: 5, shops: [{ name: 'SUPERMARKET', bg: '#2b83c2', fg: '#f4f7f7', awn: '#2b83c2', goods: 'produce', frame: '#6a6d6e' }] } }, // brick with red timber round the windows, fruit on the pavement
        { addr: '1417 Avenue J', w: 5, d: 17, storeys: 7, wall: '#cfa67f', roof: '#c9c7c2', cornice: null, look: { trim: '#b58c66', frame: '#23272c' },
          style: { mat: 'plaster', at: [1.4, 3.6], win: 1.4, ac: 0, tops: ['none', 'none', 'none', 'none', 'none', 'none'], shops: [{ name: '', bg: '', fg: '', w: 4.4, own: glassFoot, bare: true }] } },
        { addr: '1419 Avenue J', w: 5.5, d: 15.5, storeys: 6, wall: '#eae8e3', roof: '#d6d4cf', cornice: null, look: { trim: '#c39a78', frame: '#23272c' },
          style: { mat: 'plaster', at: [1.5, 4], win: 1.5, ac: 0, courses: true, tops: ['none', 'none', 'none', 'none', 'none'], shops: [{ name: '', bg: '', fg: '', w: 4.9, own: glassFoot, bare: true }] } }, // new flats, tan and white, over dark glass
        { addr: '992 E 15th St', w: 7.5, d: 22, storeys: 3.85, wall: '#8d7461', roof: '#a19c93', cornice: null, corner: 'R', look: { trim: '#b9a88f', frame: '#3a3633', escape: '#262422' },
          style: { storeys: 4, bays: 3, escape: undefined, parapet: '#a27a5c', shops: [{ name: 'JUICE BAR', bg: '#d9d2c2', fg: '#4a7a3c', frame: '#8f9294' }] }, side: { bays: 8, escape: [5, 6] } }, // grey-brown flats on the corner
      ],
      [ // the avenue's south side past E 15th St, from the station
        { addr: '1510 Avenue J', w: 5.4, d: 19, storeys: 3, wall: '#a4583e', roof: '#b1aea7', cornice: null, look: { trim: '#c2b299', frame: '#d9d6ce' },
          style: { at: [1, 2, 4], win: 0.88, parapet: '#8f5442', shops: [{ name: 'NEWS & NUTS', bg: '#e0b52c', fg: '#7a2530', awn: '#e0b52c', frame: '#2a2c2e' }] } },
        { addr: '1506 Avenue J', w: 6.4, d: 19, storeys: 3, wall: '#a4583e', roof: '#c6c5c0', cornice: '#6b5a49', look: { trim: '#c2b299', frame: '#e6e3dc' },
          style: { at: [1.4, 2.4, 4.8], win: 0.9, quoins: 'LR', shops: [{ name: 'FOOD MARKET', bg: '#e9e6dc', fg: '#2c3f9c', frame: '#3a3d40', goods: 'produce' }] } },
        { addr: '1504 Avenue J', w: 5.7, d: 19, storeys: 3, wall: '#a4583e', roof: '#9d9890', cornice: '#6b5a49', look: { trim: '#c2b299', frame: '#e6e3dc' },
          style: { at: [1.2, 2.2, 4.4], win: 0.9, quoins: 'LR', shops: [{ name: 'GOURMET DELI', bg: '#6e1a2a', fg: '#f3ead9', awn: '#6e1a2a', frame: '#2a2626' }] } },
        { addr: '1502 Avenue J', w: 5.5, d: 19, storeys: 3, wall: '#a4583e', roof: '#c6c5c0', cornice: '#8a7a5e', corner: 'R', look: { trim: '#c2b299', frame: '#2f2c2a' },
          style: { at: [1.2, 2.2, 4.3], win: 0.9, quoins: 'LR', shops: [{ name: 'FLORIST', bg: '#1b1c20', fg: '#d9d3e6', font: '600 serif', awn: '#1b1c20', frame: '#26282a', goods: 'flowers' }] },
          side: { bays: 6, win: 0.9, ground: 'shop', door: 1, foot: { mat: 'brick', wall: '#cdc8bd', h: 0.2 }, shops: [{ name: '', bg: '', fg: '', blank: true, w: 4 }, { name: 'FLORIST', bg: '#1b1c20', fg: '#d9d3e6', font: '600 serif', awn: '#1b1c20', frame: '#26282a', w: 5, goods: 'flowers' }, { name: '', bg: '', fg: '', blank: true }] } }, // orange brick in bands under a heavy cornice; the florist's plants round the corner
      ],
    ],
  },
};
