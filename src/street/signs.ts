/* One canvas for everything lettered or drawn in the street scene (shop signs, menus, street signs, plates). */
import * as THREE from 'three';
import { Batch, canvasTex, type Frame } from './kit';

export type Uv = [number, number, number, number]; // u0, v0, u1, v1
export class Signs {
  /** What is still free: the open end of the sheet, and the rests of rows beside and under a drawing. */
  private free: { x: number; y: number; w: number; h: number }[]; private seen = new Map<string, Uv>();
  readonly size = 2048; /* its width */ readonly g: CanvasRenderingContext2D; readonly tex: THREE.CanvasTexture;
  constructor(readonly tall = 2048) { let g!: CanvasRenderingContext2D; this.tex = canvasTex(this.size, tall, c => (g = c)); this.g = g; this.free = [{ x: 0, y: 0, w: this.size, h: tall }]; }
  /** Reserve w × h px and draw into it with the origin at its corner. */
  draw(w: number, h: number, fn: (g: CanvasRenderingContext2D) => void): Uv {
    const { g, size: s, tall: t, free } = this, r = free.filter(f => f.w >= w && f.h >= h).sort((a, b) => a.h - b.h)[0]; if (!r) throw new Error(`sign sheet is full: no room for ${w} × ${h}`);
    const X = r.x, Y = r.y; g.save(); g.beginPath(); g.rect(X, Y, w, h); g.clip(); g.translate(X, Y); fn(g); g.restore();
    // at the open end a drawing starts a row as tall as itself; inside a row it leaves what lies under it
    if (Y + r.h === t && r.w === s) { free.push({ x: w + 2, y: Y, w: s - w - 2, h }); r.y += h + 2; r.h -= h + 2; } else { free.push({ x: X, y: Y + h + 2, w, h: r.h - h - 2 }); r.x += w + 2; r.w -= w + 2; }
    return [(X + 0.5) / s, 1 - (Y + h - 0.5) / t, (X + w - 0.5) / s, 1 - (Y + 0.5) / t];
  }
  /** A line of lettering on a plain ground, fitted to an aspect ratio. font: weight, or "weight serif". */
  text(t: string, bg: string, fg: string, aspect: number, font = '700', fill = 0.66): Uv {
    aspect = aspect > 4 ? Math.round(aspect / 3) * 3 : aspect; // shared between shops of about the same width
    const key = [t, bg, fg, aspect.toFixed(1), font, fill].join('|'), had = this.seen.get(key); if (had) return had;
    const h = Math.min(64, Math.round(900 / aspect)), w = Math.round(h * aspect), [wt, fam] = font.split(' ');
    const uv = this.draw(w, h, g => {
      g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
      let px = h * fill; const F = () => (g.font = `${wt} ${px}px ${fam === 'serif' ? 'Fraunces, Georgia, serif' : "'DM Sans', Helvetica, Arial, sans-serif"}`); F();
      const m = g.measureText(t).width; if (m > w * 0.92) { px *= (w * 0.92) / m; F(); } g.fillText(t, w / 2, h * 0.53);
    });
    this.seen.set(key, uv); return uv;
  }
  face(B: Batch, f: Frame, x0: number, y0: number, x1: number, y1: number, z: number, [a, b, c, d]: Uv, mat = 'sign', k = 1) {
    B.face(mat, f, x0, y0, x1, y1, z, [k, k, k], [a, b, c, b, c, d, a, d]);
  }
}
