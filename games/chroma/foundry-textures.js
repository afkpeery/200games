import * as T from './three.js';

// All artwork stays local. A fixed seed keeps the old paint and the damp
// patches in the same places across rounds and split-screen views.
export const lime = '#cdff49',
  orange = '#ff6531';
const colors = [lime, orange, '#16c9db', '#cb4187', '#ffb422'];
const { sin, cos, PI } = Math,
  TAU = PI * 2;

export function randomSource(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

function sheet(w, h, paint) {
  const card = document.createElement('canvas');
  card.width = w;
  card.height = h;
  paint(card.getContext('2d'), w, h);
  return card;
}
export function texture(card, repeat = false) {
  const map = new T.CanvasTexture(card);
  map.colorSpace = T.SRGBColorSpace;
  map.anisotropy = 4;
  if (repeat) map.wrapS = map.wrapT = T.RepeatWrapping;
  return map;
}

// Periodic multiscale aggregate. The fine channel provides the rough edge
// of the concrete, the coarse channel drives wetness and mineral stains.
function aggregate(rand) {
  const size = 512;
  const grain = new Float32Array(size * size);
  for (const scale of [4, 8, 16, 32, 64, 128, 256]) {
    const values = Float32Array.from({ length: scale * scale }, () => rand() - 0.5);
    const force = scale > 50 ? 0.21 : 0.43;
    for (let y = 0; y < size; y++) {
      const y0 = (y * scale) / size;
      const a = Math.floor(y0) * scale,
        b = (a + scale) % values.length;
      const v = y0 % 1;
      for (let x = 0; x < size; x++) {
        const x0 = (x * scale) / size;
        const i = Math.floor(x0),
          j = (i + 1) % scale;
        const u = x0 % 1;
        const low = values[a + i] + u * (values[a + j] - values[a + i]);
        const high = values[b + i] + u * (values[b + j] - values[b + i]);
        grain[y * size + x] += (low + v * (high - low)) * force;
      }
    }
  }
  return sheet(size, size, (ctx) => {
    const data = ctx.createImageData(size, size);
    for (let i = 0; i < grain.length; i++) {
      const base = 131 + grain[i] * 168;
      const v = base + (rand() - 0.5) * 74 + (rand() < 0.038 ? -54 : 0);
      data.data.set([v, v, v, 255], i * 4);
    }
    ctx.putImageData(data, 0, 0);
  });
}

function oval(ctx, x, y, w, h, tint, rotation = 0) {
  ctx.fillStyle = tint;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, rotation, 0, TAU);
  ctx.fill();
}

function radial(ctx, x, y, w, h, tint) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(w, h);
  const g = ctx.createRadialGradient(0, 0, 0.05, 0, 0, 1);
  g.addColorStop(0, tint);
  g.addColorStop(1, 'transparent');
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function lettering(ctx, text, x, y, width, height, tint) {
  ctx.save();
  ctx.translate(x, y);
  ctx.font = '900 120px "Arial Black", "DejaVu Sans", sans-serif';
  const metrics = ctx.measureText(text);
  ctx.scale(width / metrics.width, height / Math.max(1, metrics.actualBoundingBoxAscent));
  ctx.fillStyle = tint;
  ctx.textAlign = 'center';
  ctx.fillText(text, 0, 0);
  ctx.restore();
}

function grit(ctx, material, w, h, opacity = 0.25) {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.globalCompositeOperation = 'overlay';
  ctx.fillStyle = ctx.createPattern(material, 'repeat');
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function stripes(ctx, x, y, w, h) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.fillStyle = '#171b1c';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = '#fcb735';
  for (let a = x - h; a < x + w + h; a += h * 1.82) {
    ctx.beginPath();
    ctx.moveTo(a, y + h);
    ctx.lineTo(a + h * 0.94, y + h);
    ctx.lineTo(a + h * 1.62, y);
    ctx.lineTo(a + h * 0.68, y);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function splash(ctx, rand, x, y, r, color, drips = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.fillStyle = color;
  const lobes = 18 + Math.floor(14 * rand()),
    rot = rand() * TAU;
  ctx.beginPath();
  for (let i = 0; i <= lobes; i++) {
    const a = rot + (TAU * i) / lobes;
    const span = 0.72 + rand() * 0.4,
      tail = span + 0.13 + rand() ** 3 * 1.27;
    ctx.lineTo(cos(a - 0.1) * span, sin(a - 0.1) * span);
    ctx.quadraticCurveTo(
      cos(a + 0.07) * span * 0.88,
      sin(a + 0.07) * span * 0.88,
      cos(a) * tail,
      sin(a) * tail,
    );
    ctx.lineTo(cos(a + 0.04) * span, sin(a + 0.04) * span);
  }
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 34; i++) {
    const a = rand() * TAU,
      d = 0.91 + rand() ** 2 * 1.9;
    const size = 0.019 + rand() ** 3 * 0.106;
    oval(ctx, cos(a) * d, sin(a) * d, size * (1 + rand()), size, color, a);
  }
  if (drips)
    for (let i = 0; i < 3; i++) {
      const offset = (rand() - 0.5) * 1.36,
        end = 1 + rand() ** 2 * 2.62,
        thick = 0.017 + 0.054 * rand();
      ctx.fillStyle = color;
      ctx.fillRect(offset, 0.41, thick, end - 0.41);
      oval(ctx, offset + thick * 0.5, end, thick * 0.68, thick * 1.46, color);
    }
  oval(ctx, -0.38, -0.31, 0.2, 0.051, '#ffffff55', -0.6);
  oval(ctx, -0.61, -0.04, 0.064, 0.065, '#ffffff77');
  ctx.restore();
}

function panel(rand, grain, index, width) {
  const w = Math.round(width * 165),
    h = 228;
  return texture(
    sheet(w, h, (ctx) => {
      ctx.fillStyle = '#84847a';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'multiply';
      ctx.drawImage(grain, 0, 0, w, h);
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = '#acb6b26a';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 140; i++) {
        ctx.fillStyle = rand() < 0.5 ? '#5a43361c' : '#10130f12';
        ctx.fillRect(rand() * w, 0, 0.8 + rand() * 4, rand() * h);
      }
      for (let i = 1; i < Math.ceil(width); i++) {
        const x = Math.round((i * w) / Math.ceil(width));
        ctx.fillStyle = '#41505574';
        ctx.fillRect(x, 0, 2, h);
        ctx.fillStyle = '#c8c7b668';
        ctx.fillRect(x + 2, 0, 1, h);
      }
      ctx.fillStyle = '#252e33';
      ctx.fillRect(0, 0, w, 13);
      stripes(ctx, 0, 15, w, 39);
      ctx.fillStyle = '#2d3338';
      ctx.fillRect(0, 54, w, 3);
      ctx.fillRect(0, h - 13, w, 13);
      const primary = index >= 2 && index < 6 ? (index >= 4 ? lime : orange) : index % 2 ? orange : lime;
      ctx.fillStyle = primary;
      ctx.fillRect(0, h - 21, w, 5);
      for (const x of [8, w - 23]) {
        ctx.fillStyle = '#27333a';
        ctx.fillRect(x, 0, 15, h);
        ctx.fillStyle = '#92a1a2';
        ctx.fillRect(x, 1, 1.6, h - 3);
        for (const y of [9, 64, h - 46, h - 11]) {
          oval(ctx, x + 7, y + 1, 4, 4, '#141818');
          oval(ctx, x + 7, y, 3, 3, '#8e9489');
        }
      }
      for (let i = 0; i < 3; i++) {
        const x = Math.round(0.08 * w + i * 0.412 * w);
        for (const y of [76, 190]) {
          oval(ctx, x, y + 1, 3.7, 3.7, '#a7a9a1');
          oval(ctx, x, y, 3.5, 3.5, '#313c3d');
        }
      }
      if (index === 0 || index === 1) {
        ctx.fillStyle = '#26343a';
        ctx.fillRect(w * 0.29, 77, w * 0.42, 106);
        lettering(ctx, '07', w * 0.5, 164, w * 0.306, 68, '#e8e7dd');
        for (const s of [-1, 1])
          for (let i = 0; i < 2; i++) {
            const x = w * (0.5 + s * (0.25 + 0.056 * i));
            ctx.beginPath();
            for (const [dx, dy] of [
              [0, -24],
              [9, -24],
              [24, 0],
              [9, 24],
              [0, 24],
              [15, 0],
            ])
              ctx.lineTo(x + s * dx, 131 + dy);
            ctx.closePath();
            ctx.fillStyle = '#dde6d8';
            ctx.fill();
          }
      } else if (width > 2) {
        ctx.fillStyle = '#28373b';
        ctx.fillRect(w * 0.167, 81, w * 0.333, 119);
        lettering(
          ctx,
          index === 8 ? 'E5' : index === 10 ? 'F6' : ['A1', 'B2', 'C3', 'D4'][index - 2],
          w * 0.333,
          164,
          w * 0.273,
          64,
          '#e1ded2',
        );
        lettering(ctx, 'BARRICADE', w * 0.327, 188, w * 0.247, 11, '#c5cac3');
      } else {
        ctx.fillStyle = '#243235';
        for (let i = 0; i < 3; i++) {
          const x = w * 0.5 + i * 29 - 29;
          ctx.beginPath();
          ctx.moveTo(x - 15, 105);
          ctx.lineTo(x, 105);
          ctx.lineTo(x + 18, 154);
          ctx.lineTo(x + 3, 154);
          ctx.fill();
        }
      }
      for (let i = 0; i < w * 1.37; i++) {
        ctx.fillStyle = i % 3 ? '#161f2373' : '#ebe1c675';
        ctx.fillRect(rand() * w, rand() * h, 0.6 + rand() ** 5 * 10, 0.3 + rand() * 1.34);
      }
      // Smears and flecks at the tape edge leave each cover recognisable.
      for (let i = 0; i < 13; i++) {
        let x = rand() * w;
        if (index < 2 && Math.abs(x / w - 0.5) < 0.17) x += w * (x < w * 0.5 ? -0.17 : 0.17);
        const size = rand() ** 3 * 21 + 4;
        const tint = colors[(i + index) % colors.length];
        splash(ctx, rand, x, 35 + rand() * 181, size, tint);
      }
      for (let i = 0; i < 3; i++) {
        const x = w * [0.12, 0.84, 0.958][i] + rand() * 13 - 8;
        splash(ctx, rand, x, 61 + rand() * 105, 17 + rand() * 19, colors[(index + i) % 3]);
      }
      grit(ctx, grain, w, h, 0.54);
      const gradient = ctx.createLinearGradient(0, 0, 0, h);
      gradient.addColorStop(0, '#0a111a91');
      gradient.addColorStop(0.13, '#1c222800');
      gradient.addColorStop(0.55, '#121b1c09');
      gradient.addColorStop(1, '#090f1988');
      ctx.fillStyle = gradient;
      ctx.fillRect(0, 0, w, h);
    }),
  );
}

function castContact(ctx, x, z, w, d) {
  const scale = 64;
  ctx.save();
  ctx.shadowColor = '#03090cd9';
  ctx.shadowBlur = scale * 0.46;
  ctx.fillStyle = '#060a0f';
  const args = [x - w / 2, z - d / 2, w, d];
  ctx.fillRect(...args);
  ctx.shadowBlur = scale * 0.153;
  ctx.fillRect(...args);
  ctx.restore();
}

function court(rand, grain, obstacles) {
  const atlas = sheet(1536, 1408, (ctx, w, h) => {
    ctx.fillStyle = '#39484f';
    ctx.fillRect(0, 0, w, h);
    grit(ctx, grain, w, h, 0.332);
    ctx.save();
    ctx.scale(64, 64);
    ctx.translate(12, 11);
    for (let i = 0; i < 7; i++) {
      const x = -12 + i * 4;
      ctx.fillStyle = '#cbd8d341';
      ctx.fillRect(x - 0.024, -11, 0.028, 22);
      ctx.fillStyle = '#0e2026ba';
      ctx.fillRect(x, -11, 0.037, 22);
    }
    for (let i = -10; i <= 10; i += 4) {
      ctx.fillStyle = '#cbd8d341';
      ctx.fillRect(-12, i - 0.027, 24, 0.028);
      ctx.fillStyle = '#132025cb';
      ctx.fillRect(-12, i, 24, 0.035);
      for (let x = -11.91; x < 12; x += 4)
        for (const dx of [0, 3.84]) {
          for (const dz of [-0.094, 0.094]) oval(ctx, x + dx, i + dz, 0.032, 0.032, '#142329ba');
        }
    }
    // Runoff trenches and painted lanes. The central path stays open.
    for (const s of [-1, 1]) {
      ctx.fillStyle = '#182a30';
      ctx.fillRect(9.32 * s - 0.14, -11, 0.28, 22);
      ctx.fillStyle = '#788c89';
      for (let z = -11; z < 11; z += 0.091) ctx.fillRect(9.32 * s - 0.125, z, 0.25, 0.033);
      ctx.fillStyle = '#e6deb175';
      ctx.fillRect(s * 10.19 - 0.045, -11, 0.09, 22);
      ctx.fillRect(s * 2.19 - 0.052, -11, 0.104, 22);
      ctx.fillRect(s * 2.42 - 0.016, -11, 0.032, 22);
      for (let i = -10; i <= 10; i += 1) ctx.fillRect(s * 2.74 - 0.053, i, 0.106, 0.43);
      ctx.fillStyle = '#e2c875c5';
      ctx.fillRect(-11.5, s * 8.8 - 0.056, 23, 0.112);
      ctx.fillStyle = '#ddd7b582';
      ctx.fillRect(-12, s * 1.96 - 0.035, 24, 0.07);
      ctx.save();
      ctx.translate(0, s * 6.35);
      if (s < 0) ctx.rotate(PI);
      const color = s > 0 ? lime : orange;
      ctx.globalAlpha = 0.78;
      ctx.strokeStyle = color;
      ctx.lineWidth = 0.12;
      ctx.beginPath();
      ctx.moveTo(-0.89, -0.57);
      ctx.lineTo(0, -1.23);
      ctx.lineTo(0.89, -0.57);
      ctx.stroke();
      for (let j = 0; j < 3; j++) {
        for (const dx of [-1.5, 1.5]) {
          ctx.fillStyle = color;
          ctx.fillRect(dx - 0.09, j * 0.32 - 0.6, 0.18, 0.18);
        }
      }
      ctx.fillStyle = color;
      ctx.fillRect(-2.25, 1.827, 4.5, 0.109);
      ctx.restore();
      for (const x of [-7.28, 7.28]) {
        radial(ctx, x, 6.34 * s, 5, 4, s * x > 0 ? '#ff9a557e' : '#55c1e378');
        radial(ctx, x * 0.65, 1.74 * s, 4, 3.53, s * x > 0 ? '#cf613961' : '#2ba3cd50');
        radial(ctx, x, 6.34 * s, 2.14, 2.73, s * x > 0 ? '#ffbd6856' : '#70e4ff52');
      }
      radial(ctx, 0, s * 9.42, 5, 2.6, s > 0 ? '#b0ea374e' : '#ff623f7a');
      ctx.fillStyle = '#28343a';
      ctx.fillRect(-12, s > 0 ? 10.5 : -11, 24, 0.5);
    }
    ctx.lineWidth = 0.073;
    ctx.strokeStyle = '#e4dabbcc';
    ctx.beginPath();
    ctx.arc(0, 0, 2.24, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 0.033;
    ctx.strokeStyle = '#e4dabb78';
    ctx.beginPath();
    ctx.arc(0, 0, 2.38, 0, TAU);
    ctx.stroke();
    for (let i = 0; i < 98; i++) {
      const x = rand() * 24 - 12,
        z = rand() * 22 - 11;
      ctx.save();
      ctx.translate(x, z);
      ctx.rotate(rand() * TAU);
      ctx.scale(0.012, 0.012);
      splash(ctx, rand, 0, 0, 2 + rand() ** 2 * 28, colors[i % 5], false);
      ctx.restore();
    }
    // Large old spills echo each team's colour without masking the sights.
    for (const s of [-1, 1]) {
      const x = s * -1.27,
        z = s * 4.56;
      splash(ctx, rand, x, z, 0.266, s > 0 ? lime : orange, false);
      splash(ctx, rand, -x, s * 3.87, 0.148, '#17b6cf', false);
    }
    for (let i = 0; i < 115; i++) {
      let x = rand() * 24 - 12,
        z = rand() * 22 - 11;
      ctx.lineWidth = 0.009;
      ctx.strokeStyle = '#12232a9c';
      ctx.beginPath();
      ctx.moveTo(x, z);
      const course = rand() * TAU;
      for (let j = 0; j < 12; j++) {
        x += cos(course) * 0.07 + rand() * 0.13 - 0.065;
        z += sin(course) * 0.07 + rand() * 0.13 - 0.065;
        ctx.lineTo(x, z);
      }
      ctx.stroke();
    }
    for (const [x, z, width, depth] of obstacles) castContact(ctx, x, z, width, depth);
    for (const s of [-1, 1]) {
      castContact(ctx, 12 * s, 0, 0.62, 23);
      castContact(ctx, 0, 11 * s, 24, 0.62);
    }
    ctx.restore();
    grit(ctx, grain, w, h, 0.16);
  });
  return texture(atlas);
}

function masonry(rand, grain) {
  return texture(
    sheet(768, 512, (ctx, w, h) => {
      ctx.fillStyle = '#778384';
      ctx.fillRect(0, 0, w, h);
      grit(ctx, grain, w, h, 0.853);
      for (let i = 0; i < 160; i++) {
        ctx.fillStyle = i % 2 ? '#aab0b019' : '#19190b13';
        ctx.fillRect(rand() * w, 0, 1 + rand() ** 2 * 12, rand() * h);
      }
      for (let i = 0; i < 5000; i++) {
        const x = rand() * w,
          y = rand() * h,
          r = rand() ** 4 * 1.76;
        ctx.fillStyle = '#d6cdb270';
        ctx.fillRect(x, y + 1, r, r);
        ctx.fillStyle = '#19212788';
        ctx.fillRect(x, y, r, r);
      }
      for (let j = 0; j <= 3; j++) {
        const x = (j * w) / 3;
        ctx.fillStyle = '#172226bf';
        ctx.fillRect(x - 3, 0, 3, h);
        ctx.fillStyle = '#a9a08f';
        ctx.fillRect(x + 1, 0, 1.5, h);
        for (let y = 53; y < h; y += 137) {
          oval(ctx, x + 30, y, 5, 5, '#b5c0b5');
          oval(ctx, x + 30, y - 1, 4.7, 4.9, '#252828');
        }
      }
      const shade = ctx.createLinearGradient(0, 0, 0, h);
      shade.addColorStop(0, '#121c2286');
      shade.addColorStop(0.18, '#0c151a03');
      shade.addColorStop(0.76, '#09111924');
      shade.addColorStop(1, '#0d1118c9');
      ctx.fillStyle = shade;
      ctx.fillRect(0, 0, w, h);
    }),
    true,
  );
}

function letteringBoard(rand, grain, id) {
  const wide = id === 'FOUNDRY';
  return texture(
    sheet(wide ? 1024 : 512, wide ? 196 : 448, (ctx, w, h) => {
      const orangeSide = id !== '01';
      ctx.fillStyle = wide ? '#183138' : orangeSide ? '#b23919' : '#94ae35';
      ctx.fillRect(0, 0, w, h);
      const tint = wide ? '#ffefcb' : orangeSide ? '#ffdfbc' : '#223728';
      if (wide) {
        ctx.strokeStyle = '#c77844';
        ctx.lineWidth = 4;
        ctx.strokeRect(9, 9, w - 18, h - 18);
        lettering(ctx, id, w * 0.5, 154, 839, 114, tint);
        for (const x of [37, w - 63]) {
          ctx.fillStyle = '#ec9745';
          for (let i = 0; i < 5; i++) ctx.fillRect(x, 43 + i * 22, 26, 12);
        }
      } else {
        ctx.fillStyle = '#151f21';
        ctx.fillRect(0, 0, w, 72);
        lettering(
          ctx,
          id === '07' ? 'S E C T O R' : id === '01' ? 'V I P E R' : 'G H O S T',
          w * 0.5,
          55,
          w * 0.76,
          33,
          '#ebe7d6',
        );
        lettering(ctx, id, w * 0.488, 350, w * 0.84, 244, tint);
        stripes(ctx, 0, 407, 512, 41);
      }
      for (let i = 0; i < 915; i++) {
        ctx.fillStyle = rand() < 0.6 ? '#14222051' : '#faf8de40';
        ctx.fillRect(rand() * w, rand() * h, rand() * 7, 0.3 + rand() * 2);
      }
      grit(ctx, grain, w, h, 0.317);
    }),
  );
}

function factoryGlass(grain) {
  return texture(
    sheet(96, 128, (ctx, w, h) => {
      const face = ctx.createLinearGradient(0, 0, 22, h);
      for (const [stop, color] of [
        [0, '#695e54'],
        [0.21, '#a39784'],
        [0.68, '#f6ffeb'],
        [0.96, '#d7e6e0'],
        [1, '#657778'],
      ])
        face.addColorStop(stop, color);
      ctx.fillStyle = face;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#151a2153';
      ctx.fillRect(0, 0, 7, h);
      ctx.fillRect(0, 0, w, 6);
      for (let i = 0; i < w; i += 7) {
        ctx.fillStyle = '#54483829';
        ctx.fillRect(i, 0, 4, h);
      }
      grit(ctx, grain, w, h, 0.64);
    }),
  );
}

function steam(grain) {
  return texture(
    sheet(256, 256, (ctx, w, h) => {
      for (const [x, y, rx, ry] of [
        [65, 251, 23, 64],
        [78, 187, 62, 57],
        [112, 144, 75, 78],
        [165, 98, 79, 107],
      ]) {
        radial(ctx, x, y, rx, ry, '#aeccdd99');
      }
      ctx.globalCompositeOperation = 'destination-in';
      const mask = ctx.createLinearGradient(0, 0, 0, h);
      mask.addColorStop(0, 'transparent');
      mask.addColorStop(0.57, 'white');
      mask.addColorStop(1, '#ffffff8c');
      ctx.fillStyle = mask;
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = 0.7;
      ctx.drawImage(grain, 0, 0, w, h);
    }),
  );
}

export function foundrySurfaces(obstacles) {
  const rand = randomSource(75260),
    grain = aggregate(rand);
  const gritMap = texture(grain, true);
  gritMap.colorSpace = T.NoColorSpace;
  gritMap.anisotropy = 1;
  const concrete = masonry(rand, grain);
  const packs = [3, 3, 4, 4, 4, 4, 1.4, 1.5, 3, 2];
  const panels = packs.map((width, i) => panel(rand, grain, i, width));
  const signs = Object.fromEntries(
    ['FOUNDRY', '07', '01', '02'].map((id) => [id, letteringBoard(rand, grain, id)]),
  );
  const ground = court(rand, grain, obstacles);
  panels.push(panel(rand, grain, 10, 3));
  return { gritMap, concrete, panels, signs, ground, glass: factoryGlass(grain), steam: steam(grain) };
}
