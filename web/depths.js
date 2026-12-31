// The Depths as your Lightroots have lit them, drawn the way the game's own map does it (depthsreveal.py gives the
// spots). The numbers and steps are those of the game's shaders (minus_field_map_mask; the map screen's P_Mask_00 and
// P_Grid_00). No page in here: just the arithmetic, so the tests can run it on its own.
const DepthsMask = (() => {
  // The mask: 500 x 400 pixels of 20 m, x -5000..5000, z -4000..4000. Past its sides its outermost pixels go on.
  const W = 500, H = 400, PX = 20, LEFT = -5000, TOP = -4000;
  const PEAK = 1.09, EDGE = 0.5;       // a spot's strength in its middle, and at its radius
  const TILE = 1000, NEAR = 3;         // a part of the map counts the spots up to 3 tiles away
  // The mask's second colour, a faint light around lit Lightroots: its settings (RadiusForPearlDark in 100 m,
  // CorrelationDarkPearl, PearlDarkDumpRate), its strength in a spot's middle, and from where to where it grows
  const PEARL = 3, CORRELATION = .6, DUMP = .6;
  const GLOW = EDGE / PEAK * Math.exp(PEARL / 2), FROM = .2, FULL = GLOW * Math.exp(-PEARL * DUMP / 2);
  const glowRadius = r => 100 * (PEARL / 2 + CORRELATION * (r / 200 - PEARL / 2));
  const clamp = v => v < 0 ? 0 : v > 1 ? 1 : v;
  const tileOf = (v, low, n) => Math.min(n - 1, Math.max(0, Math.floor((v - low) / TILE)));

  // Keeps its sums, so one more Lightroot only costs that one's part
  function create() {
    const lit = new Float64Array(W * H), dark = new Float64Array(W * H), light = new Float64Array(W * H);
    const open = new Float32Array(W * H), glow = new Float32Array(W * H);
    let spots = new Map();

    // kind: 0 covers, 1 a lit Lightroot, 2 one of the game's extra spots (no light of its own)
    function add([x, z, radius, kind], sign) {
      const to = kind ? lit : dark, k = Math.log(PEAK / EDGE) / radius;
      const kLight = kind === 1 ? Math.log(PEAK / EDGE) / glowRadius(radius) : 0;
      const c = tileOf(x, LEFT, W * PX / TILE), r = tileOf(z, TOP, H * PX / TILE), n = TILE / PX;
      const x0 = Math.max(0, (c - NEAR) * n), x1 = Math.min(W, (c + NEAR + 1) * n);
      const y0 = Math.max(0, (r - NEAR) * n), y1 = Math.min(H, (r + NEAR + 1) * n);
      for (let j = y0; j < y1; j++) {
        const dz = TOP + (j + .5) * PX - z;
        for (let i = x0; i < x1; i++) {
          const dx = LEFT + (i + .5) * PX - x;
          const away = Math.sqrt(dx * dx + dz * dz), p = j * W + i;
          to[p] += sign * PEAK * Math.exp(-k * away);
          if (kLight) light[p] += sign * GLOW * Math.exp(-kLight * away);
        }
      }
    }
    function set(list) {
      const next = new Map(list.map(s => [s.join(), s]));
      for (const [key, s] of spots) if (!next.has(key)) add(s, -1);
      for (const [key, s] of next) if (!spots.has(key)) add(s, 1);
      spots = next;
      for (let j = 0, p = 0; j < H; j++) {
        const ez = clamp((Math.abs(TOP + (j + .5) * PX) / 1000 - 3.3) / .7);
        for (let i = 0; i < W; i++, p++) {
          const ex = clamp((Math.abs(LEFT + (i + .5) * PX) / 1000 - 4.3) / .7);
          const border = Math.min(.5 * Math.sqrt(ex * ex + ez * ez), .5);
          const o = clamp(3 * (clamp(lit[p] + border - EDGE) - dark[p] * dark[p]));
          open[p] = o;
          glow[p] = o * clamp((light[p] - FROM) / (FULL - FROM));
        }
      }
    }
    return { set, open, glow };
  }

  // The mask's pixels a square of the map takes its values from: [first column, last, first row, last]
  function reach(x, z, size) {
    const at = (v, low, n) => Math.min(n - 1, Math.max(0, Math.floor((v - low) / PX - .5)));
    return [at(x, LEFT, W), at(x + size + PX, LEFT, W), at(z, TOP, H), at(z + size + PX, TOP, H)];
  }

  // What a square (its corner and size in metres) shows: 'open', 'dark', or for one with an edge in it a key that
  // changes with what it shows
  function look(mask, x, z, size) {
    const [x0, x1, y0, y1] = reach(x, z, size);
    let low = 1, high = 0, hash = 0;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const v = mask.open[j * W + i];
      if (v < low) low = v;
      if (v > high) high = v;
      hash = (Math.imul(hash, 31) + Math.round(v * 4095) * 4096 + Math.round(mask.glow[j * W + i] * 4095)) | 0;
    }
    return high < 1 / 512 ? 'dark' : low > 1 - 1 / 512 ? 'open' : 'edge' + hash;
  }

  // The game mixes light, not the numbers of a picture's colours (sRGB)
  const LIGHT = Float32Array.from({ length: 256 }, (_, v) => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
  const SHOWN = Uint8ClampedArray.from({ length: 4097 }, (_, v) => 255 * ((v /= 4096) <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055));
  const COVER = [0, 4 / 255, 8 / 255], TINT = [0, 20 / 255, 25 / 255];   // of light

  // Draws a square of `px` x `px` pixels into `out` (RGBA). `map`: the map tile's pixels, or null where all is dark;
  // `grid`: the grid's, colours above opacity (depthsreveal.draw_grid)
  function paint(out, map, grid, px, mask, x, z, size) {
    const below = px * px * 4, step = size / px / PX;
    const u0 = (x - LEFT) / PX + step / 2 - .5, v0 = (z - TOP) / PX + step / 2 - .5;
    const side = (v, n) => Math.min(n - 1, Math.max(0, v));
    for (let j = 0, p = 0; j < px; j++) {
      const v = v0 + j * step, jv = Math.floor(v), fv = v - jv, a = side(jv, H) * W, b = side(jv + 1, H) * W;
      for (let i = 0; i < px; i++, p += 4) {
        let open = 0, glow = 0;
        if (map) {
          const u = u0 + i * step, iu = Math.floor(u), fu = u - iu, l = side(iu, W), r = side(iu + 1, W);
          const wa = (1 - fv) * (1 - fu), wb = (1 - fv) * fu, wc = fv * (1 - fu), wd = fv * fu;
          open = mask.open[a + l] * wa + mask.open[a + r] * wb + mask.open[b + l] * wc + mask.open[b + r] * wd;
          glow = mask.glow[a + l] * wa + mask.glow[a + r] * wb + mask.glow[b + l] * wc + mask.glow[b + r] * wd;
        }
        const line = (1 - open) * grid[below + p] / 255;
        for (let c = 0; c < 3; c++) {
          const under = (map ? LIGHT[map[p + c]] * open : 0) + COVER[c] * (1 - open);
          const over = Math.min(1, LIGHT[grid[p + c]] + TINT[c] + (c === 0 ? open : c === 1 ? glow : 0));
          out[p + c] = SHOWN[(under * (1 - line) + over * line) * 4096 + .5 | 0];
        }
        out[p + 3] = 255;
      }
    }
  }
  return { W, H, PX, LEFT, TOP, create, look, paint };
})();
if (typeof module !== 'undefined') module.exports = DepthsMask;
