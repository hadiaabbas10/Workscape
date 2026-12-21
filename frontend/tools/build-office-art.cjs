/* Original Workscape art. Run from frontend with node tools/build-office-art.cjs. */
const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const output = path.join(__dirname, "../public/office");
const T = 16,
  W = 76,
  H = 38;
let seed = 8071;
const random = (n) =>
  ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) >>> 16) % n;

class Art {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = Buffer.alloc(w * h * 4);
  }
  rect(x, y, w, h, color) {
    const rgb = Number.parseInt(color, 16);
    for (let py = Math.max(y, 0); py < Math.min(y + h, this.h); py++)
      for (let px = Math.max(x, 0); px < Math.min(x + w, this.w); px++) {
        const index = (py * this.w + px) * 4;
        this.data[index] = rgb >> 16;
        this.data[index + 1] = rgb >> 8;
        this.data[index + 2] = rgb;
        this.data[index + 3] = 255;
      }
  }
  oval(x, y, w, h, color) {
    for (let dy = 0; dy < h; dy++) {
      const row = (2 * (dy + 0.5)) / h - 1,
        inset = Math.round(((1 - Math.sqrt(1 - row * row)) * w) / 2);
      this.rect(x + inset, y + dy, w - 2 * inset, 1, color);
    }
  }
  line(x, y, x2, y2, color) {
    const n = Math.max(Math.abs(x2 - x), Math.abs(y2 - y), 1);
    for (let t = 0; t <= n; t++)
      this.rect(
        Math.round(x + ((x2 - x) * t) / n),
        Math.round(y + ((y2 - y) * t) / n),
        1,
        1,
        color,
      );
  }
  paste(src, x, y) {
    for (let py = 0; py < src.h; py++)
      for (let px = 0; px < src.w; px++) {
        const i = (py * src.w + px) * 4,
          j = ((py + y) * this.w + px + x) * 4;
        if (src.data[i + 3]) src.data.copy(this.data, j, i, i + 4);
      }
  }
  save(name) {
    return sharp(this.data, {
      raw: { width: this.w, height: this.h, channels: 4 },
    })
      .png()
      .toFile(path.join(output, name + ".png"));
  }
}
const paint = (w, h, draw) => {
  const a = new Art(w, h);
  draw(a);
  return a;
};
const shade = (s, n) =>
  [0, 2, 4]
    .map((i) =>
      Math.min(255, Math.max(0, parseInt(s.slice(i, i + 2), 16) + n))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const tiles = [];
function material(base, type) {
  const first = tiles.length + 1;
  for (let v = 0; v < 4; v++)
    tiles.push(
      paint(T, T, (a) => {
        const c = shade(base, v * 3 - 5);
        a.rect(0, 0, T, T, c);
        if (type === "wood") {
          for (let y = 0; y < 16; y += 4) {
            a.rect(0, y, 16, 1, shade(c, -18));
            a.rect(0, y + 1, 16, 1, shade(c, 10));
            const k = (y * 3 + v * 5) % 15;
            a.rect(k, y + 1, 1, 3, shade(c, -12));
            for (let i = 0; i < 4; i++)
              a.rect(
                random(13),
                y + 2 + random(2),
                2 + random(3),
                1,
                shade(c, random(14) - 7),
              );
          }
        } else {
          a.rect(0, 0, 16, 1, shade(c, -12));
          a.rect(0, 0, 1, 16, shade(c, -12));
          a.rect(1, 1, 14, 1, shade(c, 8));
          a.rect(1, 1, 1, 14, shade(c, 7));
          for (let i = 0; i < 23; i++)
            a.rect(
              random(14) + 1,
              random(14) + 1,
              1,
              1,
              shade(c, random(15) - 7),
            );
        }
      }),
    );
  return first;
}
const exterior = material("111923", "tile");
const hall = material("4a5367", "tile"),
  wood = material("8c6749", "wood"),
  meeting = material("60516a", "tile");
const blue = material("3e6069", "tile"),
  cafe = material("7f5c48", "tile"),
  quiet = material("465066", "tile");
const rug = material("385e62", "tile"),
  amber = material("9c7350", "wood"),
  entry = material("615b6e", "tile");
const wall = tiles.length + 1;
tiles.push(
  paint(16, 16, (a) => {
    a.rect(0, 0, 16, 16, "202632");
    a.rect(0, 1, 16, 3, "606879");
    a.rect(0, 4, 16, 1, "343d50");
    a.rect(0, 5, 16, 9, "34394a");
    a.rect(1, 6, 14, 1, "3c4355");
    a.rect(0, 13, 16, 1, "89674e");
    a.rect(0, 14, 16, 2, "1c2029");
    a.rect(15, 5, 1, 8, "2a2e3c");
  }),
);
const windowTile = tiles.length + 1;
tiles.push(
  paint(16, 16, (a) => {
    a.rect(0, 0, 16, 16, "202735");
    a.rect(0, 1, 16, 2, "636676");
    a.rect(2, 4, 12, 8, "43658a");
    a.rect(2, 4, 12, 4, "6489ab");
    a.line(2, 10, 9, 4, "8faec2");
    a.rect(6, 8, 5, 4, "365776");
    a.rect(8, 9, 1, 1, "bda774");
    a.rect(5, 10, 1, 1, "e5bd79");
    a.rect(1, 12, 14, 1, "b08766");
    a.rect(1, 7, 14, 1, "283647");
    a.rect(7, 4, 1, 8, "242d3e");
  }),
);
const sill = tiles.length + 1;
tiles.push(
  paint(16, 16, (a) => {
    a.rect(0, 0, 16, 16, "6e605d");
    a.rect(0, 1, 16, 2, "bb9b71");
    a.rect(0, 12, 16, 2, "ae8665");
    for (let x = 2; x < 16; x += 4) a.rect(x, 7, 2, 1, "c8a57a");
  }),
);
const border = tiles.length + 1;
tiles.push(
  paint(16, 16, (a) => {
    a.rect(0, 0, 16, 16, "364c5c");
    a.rect(0, 1, 16, 1, "65828a");
    a.rect(0, 14, 16, 2, "283c4c");
    for (let x = 1; x < 16; x += 4) a.rect(x, 5, 2, 5, "496675");
  }),
);

const art = new Map();
function sprite(name, w, h, draw) {
  art.set(name, paint(w, h, draw));
  return name;
}
const outline = "22212b",
  shadow = "292931",
  bronze = "916045",
  oak = "bf8b5c",
  light = "e8ba7b",
  screen = "6bc5c6";
function box(a, x, y, w, h, top, face, highlight) {
  a.rect(x + 2, y + h - 1, w, 3, shadow);
  a.rect(x, y, w, h, outline);
  a.rect(x + 1, y + 1, w - 2, h - 2, face);
  a.rect(x + 1, y + 1, w - 2, Math.max(2, h - 6), top);
  a.rect(x + 2, y + 1, w - 4, 1, highlight);
  a.rect(x + 3, y + h - 3, w - 6, 1, shade(face, 11));
}
function screenAt(a, x, y, tint = screen) {
  a.rect(x + 1, y + 1, 21, 14, shadow);
  a.rect(x, y, 20, 12, outline);
  a.rect(x + 2, y + 2, 16, 7, tint);
  a.rect(x + 3, y + 3, 7, 1, shade(tint, 28));
  a.rect(x + 3, y + 6, 9, 1, shade(tint, -27));
  a.rect(x + 13, y + 5, 4, 2, shade(tint, 12));
  a.rect(x + 9, y + 12, 4, 3, "3c4651");
  a.rect(x + 5, y + 15, 12, 1, "58636d");
}
function laptop(a, x, y) {
  a.rect(x, y, 13, 8, outline);
  a.rect(x + 2, y + 1, 9, 5, "6899a7");
  a.rect(x - 1, y + 8, 15, 3, "a5a4ac");
  a.rect(x + 2, y + 8, 8, 1, "5a6070");
}
function plant(a, x, y, large = false) {
  let size = large ? 2 : 1;
  a.oval(x + 3 * size, y + 10 * size, 12 * size, 5 * size, shadow);
  a.rect(x + 6 * size, y + 9 * size, 8 * size, 7 * size, "7a4e43");
  a.rect(x + 7 * size, y + 10 * size, 3 * size, 5 * size, "b4785a");
  a.rect(x + 5 * size, y + 8 * size, 10 * size, 3 * size, "422f3b");
  for (let k = 0; k < 6; k++) {
    const dx = (k % 3) * 5 * size,
      dy = (k < 3 ? 1 : 4) * size;
    a.oval(x + dx, y + dy, 8 * size, 5 * size, k % 2 ? "6a8656" : "3c6659");
    a.line(
      x + 9 * size,
      y + 9 * size,
      x + dx + 3 * size,
      y + dy + 2 * size,
      k % 2 ? "a3ab61" : "779055",
    );
  }
}
function seat(a, x, y, tone = "6a737d") {
  a.oval(x - 1, y + 6, 16, 9, shadow);
  box(a, x, y, 14, 12, tone, shade(tone, -32), shade(tone, 22));
  a.rect(x + 3, y + 9, 7, 2, shade(tone, -10));
  a.rect(x + 2, y + 11, 2, 3, outline);
  a.rect(x + 10, y + 11, 2, 3, outline);
}
function timber(a, x, y, w, h) {
  box(a, x, y, w, h, oak, bronze, light);
  for (let j = 0; j < 11; j++)
    a.rect(
      x + 2 + random(w - 10),
      y + 3 + random(h - 9),
      2 + random(6),
      1,
      random(2) ? "ab714c" : "d59d66",
    );
}
function papers(a, x, y) {
  a.rect(x, y, 9, 6, "b38565");
  a.rect(x + 1, y, 8, 5, "e4d4b1");
  a.rect(x + 2, y + 2, 5, 1, "857c83");
  a.rect(x + 2, y + 4, 4, 1, "aaa1a0");
}
function mug(a, x, y) {
  a.rect(x, y, 4, 4, "d4ae86");
  a.rect(x + 1, y, 2, 1, "533b36");
  a.rect(x + 4, y + 1, 1, 2, "d4ae86");
}
function lamp(a, x, y) {
  a.rect(x + 2, y + 14, 11, 2, outline);
  a.line(x + 7, y + 14, x + 7, y + 4, "8b6870");
  a.oval(x, y, 15, 8, "4f4755");
  a.rect(x + 1, y + 6, 13, 2, "f8c784");
  a.rect(x + 4, y + 8, 7, 1, "fee0a3");
}
for (const [i, tint] of ["79c5d2", "d9a466", "a9acd9", "86bc9a"].entries()) {
  sprite("desk-" + i, 59, 42, (a) => {
    a.oval(1, 29, 57, 10, shadow);
    timber(a, 1, 14, 56, 21);
    a.rect(4, 32, 3, 7, outline);
    a.rect(51, 32, 3, 7, outline);
    screenAt(a, 8, 4, tint);
    a.rect(6, 22, 26, 4, "384350");
    a.rect(8, 23, 20, 1, "89959a");
    papers(a, 43, 22);
    mug(a, 36, 20);
    a.rect(35, 26, 5, 3, "664954");
  });
}
sprite("chair", 16, 17, (a) => seat(a, 1, 1, "657783"));
sprite("desk-chair-back", 16, 17, (a) => {
  a.rect(2, 11, 12, 4, outline);
  a.rect(3, 12, 10, 2, "657783");
  a.rect(4, 12, 8, 1, "82939c");
});
sprite("plant", 22, 19, (a) => plant(a, 1, 1));
sprite("palm", 42, 36, (a) => plant(a, 0, 1, true));
sprite("lamp", 17, 19, (a) => lamp(a, 1, 0));
sprite("couch", 64, 34, (a) => {
  a.oval(1, 24, 62, 10, shadow);
  box(a, 1, 4, 62, 26, "90616a", "633f50", "bd7a70");
  a.rect(5, 8, 54, 7, "aa706f");
  for (let x = 7; x < 57; x += 17)
    box(a, x, 15, 16, 10, "ae766f", "754d5b", "c18a7c");
  box(a, 2, 12, 6, 15, "9b696c", "684454", "ae7e75");
  box(a, 56, 12, 6, 15, "9b696c", "684454", "ae7e75");
  box(a, 11, 11, 9, 8, "a88a63", "775864", "d0a775");
  box(a, 43, 10, 10, 8, "596f87", "45566e", "7893a4");
});
sprite("shelf", 58, 29, (a) => {
  box(a, 1, 2, 56, 25, "80563e", "5d413e", "c7976a");
  for (let y = 6; y < 24; y += 8) {
    a.rect(4, y, 50, 6, "382e3b");
    a.rect(4, y + 6, 50, 1, "b68e5d");
    for (let x = 6; x < 52; x += 3 + random(3)) {
      const h = 3 + random(3);
      a.rect(
        x,
        y + 6 - h,
        2 + random(2),
        h,
        ["a2665e", "71918a", "b09765", "6f7195", "be925d"][random(5)],
      );
    }
  }
});
sprite("meeting", 97, 53, (a) => {
  a.oval(1, 35, 94, 16, shadow);
  timber(a, 1, 7, 94, 37);
  for (let x = 9; x < 90; x += 30) {
    laptop(a, x, 17);
    mug(a, x + 15, 22);
  }
  a.rect(33, 32, 26, 4, "88655b");
  a.rect(35, 33, 22, 1, "c99a6a");
  a.rect(5, 42, 3, 7, outline);
  a.rect(88, 42, 3, 7, outline);
});
sprite("counter", 107, 47, (a) => {
  a.oval(0, 29, 103, 15, shadow);
  timber(a, 1, 15, 102, 23);
  a.rect(5, 29, 94, 5, "764741");
  for (let x = 9; x < 97; x += 9) a.rect(x, 30, 1, 6, "b97d56");
  box(a, 11, 8, 24, 17, "596c74", "343d51", "909ca0");
  a.rect(15, 15, 15, 2, "263040");
  mug(a, 18, 21);
  mug(a, 26, 21);
  papers(a, 46, 23);
  box(a, 66, 16, 27, 10, "a77554", "704d46", "d19563");
  for (let x = 69; x < 90; x += 5) a.oval(x, 15, 4, 4, "d8a76a");
});
sprite("reception", 92, 44, (a) => {
  a.oval(1, 27, 87, 13, shadow);
  timber(a, 1, 14, 86, 24);
  for (let x = 7; x < 81; x += 5) a.rect(x, 29, 2, 6, "d69762");
  screenAt(a, 48, 4, "7ca8bf");
  papers(a, 16, 20);
  mug(a, 76, 20);
  a.rect(26, 28, 25, 1, "ecc385");
  a.rect(31, 30, 15, 1, "dca771");
});
sprite("whiteboard", 73, 37, (a) => {
  a.rect(5, 25, 3, 10, outline);
  a.rect(64, 25, 3, 10, outline);
  box(a, 1, 2, 71, 27, "ded9bf", "5e6473", "fff1c8");
  for (let x = 8; x < 63; x += 14) {
    a.rect(x, 6, 11, 2, "a56961");
    a.rect(x, 10, 11, 11, "afa9a2");
    a.rect(x + 1, 11, 9, 8, "d3c9a5");
    for (let y = 12; y < 18; y += 2)
      a.rect(x + 2, y, 4 + random(3), 1, "77788a");
  }
});
sprite("coffee-table", 38, 32, (a) => {
  a.oval(2, 18, 35, 11, shadow);
  a.rect(15, 19, 8, 10, outline);
  a.oval(1, 2, 35, 21, bronze);
  a.oval(1, 1, 35, 18, oak);
  a.oval(5, 2, 25, 9, "ce9d65");
  mug(a, 23, 8);
  papers(a, 9, 9);
});
sprite("executive-desk", 94, 40, (a) => {
  a.oval(2, 28, 88, 10, shadow);
  timber(a, 3, 5, 87, 29);
  box(a, 6, 7, 81, 15, "986646", "533747", "c39766");
  a.rect(8, 23, 76, 3, "4b3542");
  a.rect(10, 26, 21, 6, "624558");
  a.rect(60, 26, 21, 6, "624558");
  a.rect(13, 28, 10, 1, "d8a963");
  a.rect(66, 28, 10, 1, "d8a963");
  screenAt(a, 42, 2, "8fbac8");
  papers(a, 17, 14);
  mug(a, 72, 13);
});
sprite("executive-briefing", 86, 50, (a) => {
  a.oval(3, 35, 80, 12, shadow);
  timber(a, 7, 5, 71, 37);
  box(a, 10, 8, 65, 23, "84594c", "4f343f", "b78863");
  a.rect(19, 12, 48, 11, "394b60");
  a.rect(20, 13, 46, 1, "6a7f88");
  for (const x of [15, 38, 62]) {
    papers(a, x, 24);
    mug(a, x, 13);
  }
  a.rect(23, 32, 39, 2, "c69559");
});
sprite("partition", 42, 34, (a) => {
  box(a, 1, 3, 39, 27, "577381", "41485d", "82909e");
  a.rect(4, 8, 33, 12, "647b89");
  a.rect(5, 9, 30, 1, "8995a1");
  for (let x = 7; x < 36; x += 4) a.rect(x, 11, 1, 11, "536677");
});
sprite("signpost", 24, 27, (a) => {
  a.oval(5, 21, 15, 5, shadow);
  a.rect(11, 10, 3, 14, "687384");
  box(a, 1, 1, 22, 14, "526578", "303849", "aec0c5");
  a.rect(5, 5, 14, 1, "dfb27d");
  for (let y = 7; y < 11; y += 2) a.rect(6, y, 12 - y + 4, 1, "aabbbe");
});
sprite("bench", 58, 26, (a) => {
  a.oval(2, 19, 54, 6, shadow);
  timber(a, 1, 5, 55, 15);
  a.rect(4, 17, 3, 6, outline);
  a.rect(49, 17, 3, 6, outline);
  box(a, 8, 6, 40, 8, "68818c", "495468", "84979c");
  a.rect(26, 7, 2, 5, "506778");
});
sprite("planter", 39, 23, (a) => {
  a.oval(1, 16, 37, 6, shadow);
  box(a, 1, 10, 36, 11, "694e55", "42384b", "b28570");
  for (let x = 3; x < 34; x += 6) {
    a.oval(x, 5 + random(3), 9, 7, "4f715d");
    a.oval(x + 1, 2 + random(3), 6, 8, "748653");
    a.rect(x + 3, 7, 2, 2, "98a56e");
  }
});
function cabinet(name, frame, lit, motif) {
  sprite(name, 26, 41, (a) => {
    a.oval(0, 34, 26, 7, shadow);
    a.rect(4, 3, 19, 33, outline);
    a.rect(2, 6, 20, 31, frame);
    a.rect(19, 7, 5, 29, outline);
    a.rect(19, 8, 2, 22, shade(frame, -25));
    a.rect(3, 6, 16, 3, lit);
    a.rect(4, 11, 14, 12, "202832");
    a.rect(5, 12, 12, 10, shade(lit, -86));
    motif(a, lit);
    a.rect(2, 23, 18, 5, shade(frame, 22));
    a.rect(5, 24, 2, 3, lit);
    a.rect(12, 25, 2, 1, "ecd9b1");
    a.rect(15, 25, 2, 1, "9fd7db");
    a.rect(4, 33, 14, 1, shade(frame, -22));
    a.rect(3, 36, 16, 2, outline);
  });
}
cabinet("arcade-memory", "8c5555", "ffc263", (a, lit) => {
  a.rect(7, 15, 3, 4, lit);
  a.rect(12, 15, 3, 4, "f3e0b9");
});
cabinet("arcade-garden", "4a7370", "a8c682", (a, lit) => {
  a.rect(10, 16, 2, 5, lit);
  a.rect(7, 14, 3, 2, lit);
  a.rect(12, 13, 3, 3, "efb08e");
});
cabinet("arcade-tic", "4c658b", "9ed7e8", (a, lit) => {
  for (const i of [9, 12]) a.rect(i, 13, 1, 8, lit);
  for (const i of [15, 18]) a.rect(7, i, 8, 1, lit);
});
function carpet(name, w, h, base) {
  return sprite(name, w, h, (a) => {
    const s = shade(base, -25),
      l = shade(base, 32);
    a.rect(0, 2, w, h - 4, s);
    a.rect(2, 0, w - 4, h, base);
    a.rect(3, 3, w - 6, h - 6, l);
    a.rect(5, 5, w - 10, h - 10, base);
    a.rect(8, 8, w - 16, h - 16, shade(base, 10));
    for (let x = 10; x < w - 12; x += 10)
      for (let y = 10; y < h - 12; y += 9) {
        a.rect(x, y, 5, 1, l);
        a.rect(x + 2, y - 2, 1, 5, l);
      }
    for (let x = 3; x < w - 3; x += 3) {
      a.rect(x, 0, 1, 3, l);
      a.rect(x, h - 3, 1, 3, l);
    }
  });
}
carpet("rug-brick", 110, 69, "704c59");
carpet("rug-blue", 112, 72, "446374");
carpet("rug-runner", 106, 27, "564b70");
carpet("rug-desk", 76, 58, "69525e");
carpet("rug-hall", 144, 26, "435362");

const zone = (name, x0, y0, x1, y1, floor, restricted = false) => ({
  name,
  x0,
  y0,
  x1,
  y1,
  floor,
  restricted,
});
const zones = [
  zone("Atlas meeting", 2, 3, 14, 11, meeting),
  zone("Focus library", 16, 3, 28, 11, quiet),
  zone("Collaboration studio", 30, 3, 59, 11, blue),
  zone("Café", 2, 17, 15, 34, cafe),
  zone("Main workspace", 17, 17, 44, 34, wood),
  zone("Reception", 46, 17, 59, 34, entry),
  zone("Management HQ", 61, 3, 73, 34, quiet),
];
const blank = () => Array(W * H).fill(0);
const floor = blank(),
  walls = blank(),
  overlays = blank();
const collisions = [],
  furnishings = [],
  stations = [],
  seats = [];
const sharedSeats = [];
const setTile = (target, x, y, tile) => {
  target[y * W + x] = tile;
};
for (let y = 0; y < H; y++)
  for (let x = 0; x < W; x++) {
    const inside = x > 1 && x < 74 && y > 2 && y < 35;
    const region = zones.find(
      (r) => x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1,
    );
    const color = region?.floor ?? (inside ? hall : exterior);
    setTile(floor, x, y, color + random(4));
    if (y === 36 && x > 1 && x < 74) setTile(overlays, x, y, border);
  }
function hit(name, x, y, w, h) {
  collisions.push({ name, x, y, width: w, height: h });
}
function wallAt(x, y, tile) {
  setTile(walls, x, y, tile);
  hit("Wall", x * T, y * T, T, T);
}
for (let x = 1; x <= 60; x++) {
  wallAt(x, 2, x % 14 < 10 && x % 14 > 2 ? windowTile : wall);
  wallAt(x, 35, x % 9 < 5 ? windowTile : wall);
  for (const y of [12, 16]) {
    const doors =
      y === 12
        ? [7, 8, 9, 21, 22, 23, 35, 36, 37, 50, 51, 52]
        : [6, 7, 8, 25, 26, 27, 38, 39, 40, 51, 52, 53];
    if (doors.includes(x)) setTile(overlays, x, y, sill);
    else wallAt(x, y, x % 7 < 3 ? windowTile : wall);
  }
}
for (let x = 61; x <= 74; x++) {
  wallAt(x, 2, x % 5 < 3 ? windowTile : wall);
  wallAt(x, 35, x % 7 < 4 ? windowTile : wall);
}
for (let y = 3; y < 35; y++) {
  wallAt(74, y, y % 7 < 4 ? windowTile : wall);
  if (y === 12 || y === 16) continue;
  wallAt(1, y, y % 7 < 4 ? windowTile : wall);
  if (y < 24 || y > 26) wallAt(60, y, y % 7 < 4 ? windowTile : wall);
  else setTile(overlays, 60, y, sill);
  for (const x of y <= 11 ? [15, 29] : y >= 17 ? [16, 45] : []) {
    if (y !== 24 && y !== 25 && y !== 26)
      wallAt(x, y, y % 7 < 3 ? windowTile : wall);
    else setTile(overlays, x, y, sill);
  }
}
for (const r of zones) {
  for (let x = r.x0 + 1; x <= r.x1 - 1; x++) {
    if ((x - r.x0) % 5 === 0 && r.y0 === 3)
      setTile(overlays, x, r.y0, rug + random(4));
  }
  if (r.name === "Main workspace") {
    for (let y = 18; y <= 33; y++)
      for (let x = 18; x <= 43; x++)
        if (x % 8 < 6 && y % 8 < 6 && y !== 25 && x !== 33)
          setTile(overlays, x, y, amber + random(4));
  }
}
const keys = [...art.keys()];
function place(asset, x, y, solid = true, ground = false, deskSeat = false) {
  const a = art.get(asset),
    px = Math.round(x * T),
    py = Math.round(y * T);
  furnishings.push({
    name: asset,
    gid: 1000 + keys.indexOf(asset),
    x: px,
    y: py + a.h,
    width: a.w,
    height: a.h,
    properties: [{ name: "ground", type: "bool", value: ground }],
  });
  if (solid)
    hit(
      asset,
      px + 2,
      py + Math.floor(a.h * 0.49),
      a.w - 4,
      Math.ceil(a.h * 0.51) - 2,
    );
  if (!deskSeat && ["chair", "couch", "bench"].includes(asset))
    sharedSeats.push({ asset, x: px, y: py, width: a.w, height: a.h });
}
function station(id, name, kind, x, y, detail) {
  stations.push({
    name,
    idTag: id,
    x: x * T,
    y: y * T,
    width: 0,
    height: 0,
    properties: [
      { name: "key", type: "string", value: id },
      { name: "kind", type: "string", value: kind },
      { name: "detail", type: "string", value: detail },
    ],
  });
}
// Northern rooms
place("rug-brick", 4.7, 5, false, true);
place("meeting", 5.1, 5.25);
for (const x of [5.4, 7.1, 8.8, 10.1]) {
  place("chair", x, 4.3);
  place("chair", x, 8.25);
}
place("shelf", 10.3, 3.4);
place("plant", 3.1, 4.5);
place("lamp", 12.9, 9.3, false);
station(
  "atlas",
  "Atlas meeting",
  "meeting",
  8.2,
  10.1,
  "Reserve Atlas or join a meeting whose host invited you.",
);
place("rug-blue", 19.2, 5.3, false, true);
place("shelf", 16.8, 3.4);
place("partition", 18.4, 5.1);
place("desk-2", 20.9, 4.9);
place("chair", 22.3, 7.55);
place("couch", 23.9, 8.15);
place("palm", 26.1, 3.55);
place("lamp", 17.1, 9, false);
place("plant", 27.25, 9);
station(
  "focus",
  "Focus library",
  "focus",
  21.8,
  9.8,
  "Set Focus availability from the quiet library.",
);
place("rug-runner", 34.1, 4.75, false, true);
place("whiteboard", 35, 3.45);
place("couch", 31.3, 7.25);
place("coffee-table", 36, 8.1);
place("chair", 39.2, 8.1);
place("palm", 41, 4.4);
place("shelf", 39.7, 3.05);
place("lamp", 32.4, 5.2, false);
station(
  "board",
  "Project whiteboard",
  "board",
  36.65,
  6.45,
  "The collaboration studio houses the shared project board.",
);
place("rug-blue", 48.4, 4.2, false, true);
place("couch", 48.65, 4.1);
place("coffee-table", 49.6, 7.2);
place("couch", 54.6, 7.9);
place("lamp", 47.5, 4.8, false);
place("palm", 57, 3.7);
place("shelf", 46, 3.45);
place("plant", 57, 9.3);
station(
  "studio-lounge",
  "Studio lounge",
  "chat",
  51.45,
  10.15,
  "Open conversations with your team.",
);
// Hall and café
for (const x of [11, 26, 40]) place("rug-hall", x, 13.32, false, true);
for (const [x, y] of [
  [3, 13.1],
  [14, 13.1],
  [29, 13.1],
  [44, 13.1],
  [58, 13.1],
])
  place("plant", x, y);
place("signpost", 47.35, 13.05, false);
place("counter", 3.75, 18.2);
place("shelf", 12, 17.5);
place("plant", 2.65, 20.5);
place("rug-brick", 8.25, 26.8, false, true);
place("couch", 10.3, 27.1);
place("coffee-table", 10.75, 30.1);
place("lamp", 14.5, 28, false);
for (const [x, y] of [
  [4, 25.5],
  [10.3, 23.65],
  [5.1, 30.15],
]) {
  place("coffee-table", x, y);
  place("chair", x - 0.85, y + 0.42);
  place("chair", x + 2.26, y + 0.6);
}
place("palm", 13.25, 31.8);
station(
  "cafe",
  "Café counter",
  "cafe",
  7.45,
  22.1,
  "Take a break, or choose a game in the café.",
);
place("arcade-memory", 3.1, 27.6);
station(
  "memory",
  "Memory cabinet",
  "memory",
  4.45,
  30.1,
  "Match a set of cards at your own pace.",
);
place("arcade-garden", 12.9, 21.1);
station(
  "garden",
  "Pixel garden",
  "garden",
  13.55,
  24,
  "Plant and water a pocket garden.",
);
place("arcade-tic", 9.25, 30.6);
station(
  "tic",
  "Tic-tac-toe",
  "tic",
  10.2,
  33.3,
  "Share a round with another employee in the café.",
);
// Desks and lobby
for (const [i, x, y] of [
  [0, 19.1, 18.45],
  [1, 28.25, 18.45],
  [2, 36.9, 18.45],
  [3, 19.1, 26.65],
  [0, 28.25, 26.65],
  [1, 36.9, 26.65],
]) {
  place("rug-desk", x - 0.55, y + 0.15, false, true);
  place("desk-" + i, x, y);
  const chairX = Math.round(x * T) + 10;
  const chairY = Math.round((y + 2.74) * T);
  place("chair", chairX / T, chairY / T, true, false, true);
  place("desk-chair-back", chairX / T, chairY / T, false);
  const desk =
    stations.filter((r) => r.name.startsWith("Workstation")).length + 1;
  station(
    "desk-" + desk,
    "Workstation " + desk,
    "desk",
    x + 2.75,
    y + 2.72,
    "Use the computer or take a seat.",
  );
  seats.push({
    name: "desk-" + desk,
    x: chairX + 8,
    y: chairY + 12,
    point: true,
    properties: [
      { name: "standX", type: "int", value: chairX + 27 },
      { name: "standY", type: "int", value: chairY + 12 },
    ],
  });
}
place("bench", 26.0, 22.95);
place("planter", 36.45, 23.0);
place("planter", 22.2, 32.9);
place("planter", 33.3, 32.9);
for (const [x, y] of [
  [17.6, 18],
  [24.1, 23.4],
  [33.0, 23.4],
  [42.1, 21],
  [17.7, 29.5],
  [42.2, 30.8],
])
  place("plant", x, y);
place("rug-runner", 27.3, 32.5, false, true);
place("shelf", 18.35, 32.4);
place("shelf", 37, 32.4);
place("reception", 50.3, 19.1);
place("shelf", 46.5, 17.5);
place("palm", 57.15, 17.5);
place("rug-blue", 49.65, 26, false, true);
place("couch", 49.5, 31.6);
place("coffee-table", 55.3, 31.15);
place("palm", 57.25, 30.8);
place("lamp", 47.5, 31.4, false);
place("signpost", 47.5, 23.0, false);
place("plant", 58.25, 24.4);
place("rug-blue", 64.5, 5, false, true);
place("whiteboard", 65.7, 4.8);
place("shelf", 61.6, 3.4);
place("palm", 71, 4);
place("executive-briefing", 65.4, 10.6);
for (const x of [65.9, 67.6, 69.3]) {
  place("chair", x, 9.9);
  place("chair", x, 13.9);
}
place("rug-hall", 63, 17.5, false, true);
place("whiteboard", 63.6, 16.2);
place("lamp", 71.2, 17, false);
place("rug-desk", 66, 21.6, false, true);
place("executive-desk", 66.4, 21.3);
place("chair", 67.2, 24, true, false, true);
place("desk-chair-back", 67.2, 24, false);
place("planter", 71, 22);
place("couch", 63, 29.5);
place("lamp", 62.5, 28.8, false);
place("coffee-table", 66.5, 30.3);
place("shelf", 70.3, 31.5);
place("palm", 71, 27.5);
station(
  "hq-operations",
  "Operations board",
  "board",
  68.3,
  7.3,
  "Review shared work, assignments and completed tasks.",
);
station(
  "hq-announcements",
  "Announcement board",
  "announcement",
  66.1,
  18.8,
  "Read and publish workspace announcements.",
);
station(
  "hq-briefing",
  "Executive meeting table",
  "meeting",
  68.9,
  15.25,
  "Open the workspace reservation schedule and send meeting invitations.",
);
station(
  "desk-executive",
  "Executive workstation",
  "desk",
  70.1,
  24.7,
  "Nauman Zafar’s private seat. Managers can open HQ controls from the computer.",
);
seats.push({
  name: "desk-executive",
  x: 1083,
  y: 396,
  point: true,
  properties: [
    { name: "standX", type: "int", value: 1105 },
    { name: "standY", type: "int", value: 396 },
  ],
});
station(
  "reception",
  "Reception desk",
  "welcome",
  53.3,
  23,
  "Find your way around, check who is online and open your workplace profile.",
);
for (const item of sharedSeats) {
  const offsets = item.asset === "couch" ? [15, 32, 49] : item.asset === "bench" ? [18, 39] : [8];
  for (const offset of offsets) {
    const x = item.x + offset;
    const y = item.y + item.height - (item.asset === "bench" ? 11 : 4);
    const insideRoom = (point, region) =>
      point.x >= region.x0 * T && point.x < (region.x1 + 1) * T &&
      point.y >= region.y0 * T && point.y < (region.y1 + 1) * T;
    const room = zones.find((region) => insideRoom({ x, y }, region));
    const exits = [
      { x, y: item.y + item.height + 7 }, { x, y: item.y - 7 },
      { x: item.x - 7, y }, { x: item.x + item.width + 7, y },
      { x: x - 9, y: item.y + item.height + 9 }, { x: x + 9, y: item.y + item.height + 9 },
    ];
    const exit = exits.find((point) => room && insideRoom(point, room) && !collisions.some((rect) =>
      point.x + 7 > rect.x && point.x - 7 < rect.x + rect.width &&
      point.y + 7 > rect.y && point.y - 7 < rect.y + rect.height,
    ));
    if (!exit) throw new Error(`No walkable exit for ${item.asset} at ${x},${y}`);
    const id = `seat-${seats.length + 1}`;
    station(id, {chair:"Chair", couch:"Sofa", bench:"Bench"}[item.asset], "seat", exit.x / T, exit.y / T, "");
    seats.push({ name: id, x, y, point: true, properties: [
      { name: "standX", type: "int", value: exit.x },
      { name: "standY", type: "int", value: exit.y },
      { name: "facing", type: "string", value: "down" },
    ] });
  }
}
// Non-geometry labels live in their own Tiled layer.
const labels = zones.map((r) => ({
  name: ({"Reception":"The Lobby", "Main workspace":"The Commons", "Management HQ":"Executive HQ", "Collaboration studio":"The Studio", "Atlas meeting":"Atlas", "Focus library":"The Library", "Café":"The Café"})[r.name],
  x: (r.x0 + 0.65) * T,
  y: (r.y0 + 0.32) * T,
}));
const spawn = [
  [51.5, 26.4],
  [55, 26.4],
  [52.5, 28.2],
  [55.75, 28.4],
  [49.85, 29.1],
  [53.2, 30.25],
];
function objects(name, data) {
  return {
    name,
    type: "objectgroup",
    draworder: "topdown",
    objects: data.map((o) => {
      const { idTag, ...entry } = o;
      return {
        id: next++,
        rotation: 0,
        visible: true,
        ...entry,
        ...(idTag ? { point: true } : {}),
      };
    }),
  };
}
let next = 1;
const tileLayer = (name, data) => ({
  name,
  type: "tilelayer",
  width: W,
  height: H,
  data,
  x: 0,
  y: 0,
});
const layers = [
  tileLayer("Floor", floor),
  tileLayer("Overlays", overlays),
  tileLayer("Walls", walls),
  objects("Furniture", furnishings),
  objects("Collision", collisions),
  objects(
    "Rooms",
    zones.map((r) => ({
      name: r.name,
      x: r.x0 * T,
      y: r.y0 * T,
      width: (r.x1 - r.x0 + 1) * T,
      height: (r.y1 - r.y0 + 1) * T,
      properties: [{ name: "restricted", type: "bool", value: r.restricted }],
    })),
  ),
  objects("Stations", stations),
  objects("Seats", seats),
  objects(
    "Labels",
    labels.map((label) => ({ ...label, point: true })),
  ),
  objects(
    "Spawn",
    spawn.map(([x, y]) => ({
      name: "Reception spawn",
      x: x * T,
      y: y * T,
      point: true,
    })),
  ),
].map((layer, i) => ({
  id: i + 1,
  opacity: 1,
  visible: !["Collision", "Rooms", "Seats"].includes(layer.name),
  x: 0,
  y: 0,
  ...layer,
}));
const map = {
  compressionlevel: -1,
  infinite: false,
  orientation: "orthogonal",
  renderorder: "right-down",
  tiledversion: "1.11.2",
  version: "1.10",
  type: "map",
  width: W,
  height: H,
  tilewidth: T,
  tileheight: T,
  nextlayerid: layers.length + 1,
  nextobjectid: next,
  layers,
  tilesets: [
    {
      name: "Workscape architecture",
      firstgid: 1,
      image: "architecture.png",
      imagewidth: 128,
      imageheight: Math.ceil(tiles.length / 8) * 16,
      columns: 8,
      tilewidth: T,
      tileheight: T,
      tilecount: tiles.length,
      margin: 0,
      spacing: 0,
    },
    {
      name: "Workscape furnishings",
      firstgid: 1000,
      columns: 0,
      margin: 0,
      spacing: 0,
      tilecount: keys.length,
      tilewidth: 112,
      tileheight: 72,
      grid: { orientation: "orthogonal", width: 1, height: 1 },
      tiles: keys.map((name, i) => ({
        id: i,
        image: name + ".png",
        imagewidth: art.get(name).w,
        imageheight: art.get(name).h,
      })),
    },
  ],
};
const atlas = new Art(128, Math.ceil(tiles.length / 8) * 16);
tiles.forEach((tile, i) =>
  atlas.paste(tile, (i % 8) * 16, Math.floor(i / 8) * 16),
);

const hues = [
  ["65aabe", "43687d", "e8b080", "43343e"],
  ["d5836a", "955960", "bd815f", "343144"],
  ["c7a85e", "8e704f", "e8ad86", "584036"],
  ["a39ac7", "6b6291", "8e634f", "242432"],
  ["76a18d", "496e6a", "c88c6d", "382c39"],
  ["4f6281", "28364c", "f2bd91", "49374a"],
  ["b688c6", "6c4f81", "9b684d", "282332"],
  ["8aa5cf", "454e78", "e8b588", "80614c"],
  ["c77a5b", "7d4d5b", "bf8563", "772f46"],
  ["97a574", "4b665c", "785440", "252531"],
  ["dbb372", "965e47", "e1ae82", "625c76"],
  ["76a4ad", "425e71", "a57557", "211d28"],
];

const cuts = [
  "long",
  "part",
  "bun",
  "curl",
  "fade",
  "sweep",
  "braid",
  "part",
  "long",
  "fade",
  "bun",
  "curl",
];
const clothes = [
  "jacket",
  "apron",
  "scarf",
  "hood",
  "tee",
  "executive",
  "vest",
  "scarf",
  "jacket",
  "hood",
  "apron",
  "tee",
];

function hairstyle(a, variant, y, back, side, facing) {
  const hair = hues[variant][3],
    tint = shade(hair, 27);
  switch (cuts[variant]) {
    case "long":
      a.rect(5, y + 5, 3, 12, hair);
      a.rect(16, y + 5, 3, 12, hair);
      if (back) a.rect(8, y + 9, 8, 8, hair);
      a.rect(6, y + 6, 1, 8, tint);
      a.rect(17, y + 7, 1, 8, tint);
      break;
    case "bun":
      a.oval(side && facing < 0 ? 14 : 6, y - 1, 8, 6, hair);
      a.rect(7, y + 7, 2, 5, hair);
      if (!back) a.rect(7, y + 12, 1, 2, "eec16a");
      break;
    case "braid":
      a.rect(14, y + 8, 4, 11, hair);
      a.rect(15, y + 10, 2, 7, tint);
      a.rect(15, y + 17, 2, 1, "d88782");
      break;
    case "curl":
      for (let x = 6; x <= 16; x += 3) {
        a.oval(x, y + 1 + (x % 2), 5, 6, hair);
        a.rect(x + 1, y + 3, 2, 1, tint);
      }
      break;
    case "fade":
      a.rect(8, y + 2, 9, 3, hair);
      a.rect(7, y + 7, 2, 3, shade(hair, 15));
      break;
    case "sweep":
      a.rect(7, y + 2, 9, 2, hair);
      a.rect(6, y + 4, 5, 2, hair);
      a.rect(9, y + 3, 6, 1, tint);
      break;
    case "part":
      a.line(8, y + 5, 15, y + 2, tint);
      break;
  }
}

function outfit(a, variant, y, back = false, side = false) {
  const [shirt, dark] = hues[variant];
  switch (clothes[variant]) {
    case "executive":
      a.rect(7, y + 3, 10, 7, dark);
      a.rect(8, y + 3, 8, 2, shade(shirt, 18));
      if (!back) {
        a.rect(10, y + 2, 4, 5, "efe6d3");
        a.rect(11, y + 4, 1, 5, "be895d");
        if (!side) a.rect(14, y + 6, 2, 1, "e3c491");
      } else a.rect(11, y + 5, 1, 5, shirt);
      break;
    case "jacket":
      a.rect(8, y + 4, 2, 6, dark);
      a.rect(14, y + 4, 2, 6, dark);
      break;
    case "apron":
      a.rect(9, y + 4, 6, 7, shade(shirt, 25));
      a.rect(10, y + 8, 4, 2, dark);
      break;
    case "scarf":
      a.rect(7, y + 1, 10, 2, "d39170");
      a.rect(14, y + 3, 3, 5, "ab6b62");
      break;
    case "hood":
      a.oval(7, y, 10, 6, dark);
      a.rect(10, y + 5, 4, 1, shade(shirt, 23));
      break;
    case "vest":
      a.rect(10, y + 3, 4, 7, "c8b493");
      a.rect(11, y + 3, 1, 5, dark);
      break;
    case "tee":
      a.rect(8, y + 5, 8, 2, shade(shirt, 24));
      break;
  }
}
function avatar(frame, dir, variant) {
  const [shirt, dark, skin, hair] = hues[variant];
  const bob = frame === 1 || frame === 3 ? -1 : 0,
    walking = frame < 4,
    swing = walking ? (frame % 2 === 0 ? 1 : -1) : 0;
  const offset = frame === 5 ? -1 : bob;
  return paint(24, 32, (a) => {
    a.oval(3, 26, 18, 5, "313442");
    const side = dir === 1 || dir === 2,
      back = dir === 3,
      facing = dir === 1 ? -1 : 1;
    a.rect(7 - swing, 22, 4, 6, "272b43");
    a.rect(13 + swing, 22, 4, 6, "30374d");
    a.rect(6 - swing, 27, 5, 2, "d0bdab");
    a.rect(13 + swing, 27, 5, 2, "cabaaa");
    const y = offset;
    a.rect(6, 13 + y, 12, 11, "252736");
    a.rect(7, 13 + y, 10, 9, shirt);
    a.rect(8, 14 + y, 8, 1, shade(shirt, 20));
    a.rect(7, 20 + y, 10, 2, dark);
    a.rect(4, 15 + y + swing, 3, 6, dark);
    a.rect(17, 15 + y - swing, 3, 6, dark);
    a.rect(4, 20 + y + swing, 2, 2, skin);
    a.rect(18, 20 + y - swing, 2, 2, skin);
    a.rect(6, 5 + y, 12, 8, "262432");
    a.rect(7, 4 + y, 10, 9, back ? hair : skin);
    a.rect(8, 3 + y, 8, 2, hair);
    a.rect(7, 5 + y, 10, 3, hair);
    a.rect(8, 4 + y, 6, 1, shade(hair, 24));
    a.rect(7, 7 + y, 2, 4, hair);
    if (back) {
      a.rect(8, 8 + y, 8, 4, hair);
      a.rect(9, 12 + y, 6, 2, dark);
    } else if (side) {
      a.rect(12 + facing * 3, 9 + y, 2, 1, "2d2936");
      a.rect(11 + facing * 6, 10 + y, 2, 2, skin);
      a.rect(10 - facing * 3, 8 + y, 2, 4, hair);
    } else {
      a.rect(10, 9 + y, 1, 2, "2d2936");
      a.rect(15, 9 + y, 1, 2, "2d2936");
      a.rect(12, 12 + y, 3, 1, shade(skin, -20));
    }
    outfit(a, variant, 13 + y, back, side);
    hairstyle(a, variant, y, back, side, facing);
    if (!back && !side && (variant === 5 || variant === 7 || variant === 10)) {
      a.rect(8, 9 + y, 9, 1, "424251");
      a.rect(8, 10 + y, 3, 1, "7398a2");
      a.rect(14, 10 + y, 3, 1, "7398a2");
    }
  });
}
function seatedAvatar(variant, faceFront = false) {
  const [shirt, dark, skin, hair] = hues[variant];
  return paint(24, 32, (a) => {
    a.rect(6, 18, 12, 10, outline);
    a.rect(7, 17, 10, 9, shirt);
    a.rect(7, 24, 10, 3, dark);
    a.rect(4, 15, 3, 9, dark);
    a.rect(17, 15, 3, 9, dark);
    a.rect(4, 13, 3, 3, skin);
    a.rect(17, 13, 3, 3, skin);
    a.rect(6, 10, 12, 10, outline);
    a.rect(7, 9, 10, 9, hair);
    a.rect(8, 8, 8, 2, hair);
    a.rect(8, 10, 6, 1, shade(hair, 24));
    a.rect(9, 18, 6, 2, skin);
    outfit(a, variant, 17, true);
    hairstyle(a, variant, 5, true, false, 1);
    if (faceFront) {
      a.rect(8, 13, 8, 6, skin);
      a.rect(9, 14, 1, 2, outline);
      a.rect(14, 14, 1, 2, outline);
      a.rect(8, 24, 4, 5, dark);
      a.rect(13, 24, 4, 5, dark);
    }
  });
}
const sprites = new Art(24 * 6, 32 * 4 * hues.length);
const seatedSprites = new Art(24 * hues.length, 64);
const portraits = new Art(24 * hues.length, 32);
for (let i = 0; i < hues.length; i++) {
  seatedSprites.paste(seatedAvatar(i), i * 24, 0);
  seatedSprites.paste(seatedAvatar(i, true), i * 24, 32);
  portraits.paste(avatar(4, 0, i), i * 24, 0);
}
for (let i = 0; i < hues.length; i++)
  for (let d = 0; d < 4; d++)
    for (let f = 0; f < 6; f++)
      sprites.paste(avatar(f, d, i), f * 24, (i * 4 + d) * 32);
async function main() {
  await fs.mkdir(output, { recursive: true });
  await Promise.all([
    atlas.save("architecture"),
    sprites.save("crew"),
    seatedSprites.save("crew-seated"),
    portraits.save("crew-portraits"),
    ...Array.from(art, ([name, a]) => a.save(name)),
    fs.writeFile(path.join(output, "office.json"), JSON.stringify(map)),
  ]);
  console.log(
    "Built Workscape map, furnishings and twelve avatar appearances.",
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
