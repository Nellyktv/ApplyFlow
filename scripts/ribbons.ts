import { writeFileSync } from "node:fs";
// Layered cubic curves. Cross the two boundaries to turn the fabric over.
const palette = [
  [
    "#7351ff",
    "#6748ff",
    "#a393ff",
    "#f2ebff",
    "#b3ccff",
    "#6ba5ff",
    "#b79aff",
    "#ffffff",
  ],
  [
    "#cb92ff",
    "#a561ff",
    "#6541ff",
    "#b1afff",
    "#d7ecff",
    "#737dff",
    "#3e65ff",
    "#a4a8ff",
  ],
  [
    "#eaf6ff",
    "#82aaff",
    "#b5bbff",
    "#d5a5ff",
    "#b772ff",
    "#9373ff",
    "#807eff",
    "#e7eaff",
  ],
];
let svg =
  '<svg xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="none" width="1600" height="780" viewBox="0 0 1600 780"><defs>';
palette.forEach(
  (cols, i) =>
    (svg +=
      '<linearGradient id="p' +
      i +
      '" x2="0.88" y2="0.36">' +
      cols
        .map((c, k) => '<stop offset="' + k / 7 + '" stop-color="' + c + '"/>')
        .join("") +
      "</linearGradient>"),
);
svg += "</defs>";
type Curve = [number, number, number, number, number, number, number, number];
function ribbon(
  a: Curve,
  b: Curve,
  color: number,
  alpha: number,
  flip = false,
) {
  svg +=
    '<g opacity="' +
    alpha +
    '"' +
    (flip ? ' transform="translate(1600) scale(-1 1)"' : "") +
    ">";
  for (let n = 0; n <= 200; n++) {
    const t = n / 200;
    const points = a.map((v, i) => Math.round((v + t * (b[i] - v)) * 10) / 10);
    const d = "M" + points.slice(0, 2) + " C" + points.slice(2);
    const shade = Math.sin(t * 7.7 + 0.4) * 0.28 + 0.6;
    svg +=
      '<path d="' +
      d +
      '" stroke="url(#p' +
      color +
      ')" opacity="' +
      shade.toFixed(2) +
      '" stroke-width="2.4" fill="none"/>';
    const light =
      Math.pow(Math.abs(Math.cos(t * 6.8 + 0.5)), 7) * 0.42 +
      (n % 5 === 0 ? 0.36 : 0.04);
    svg +=
      '<path d="' +
      d +
      '" stroke="white" opacity="' +
      light.toFixed(2) +
      '" stroke-width="' +
      (n % 5 === 0 ? 0.8 : 1.55) +
      '" fill="none"/>';
  }
  svg += "</g>";
}
ribbon(
  [-90, 70, 230, 20, 155, 620, 730, 660],
  [-90, 360, 260, 660, 315, 470, 730, 720],
  2,
  0.35,
);
ribbon(
  [-80, 193, 245, 219, 140, 624, 720, 680],
  [-80, 606, 163, 398, 328, 335, 720, 760],
  0,
  0.88,
);
ribbon(
  [-60, 500, 140, 160, 343, 610, 700, 745],
  [-60, 312, 175, 640, 280, 463, 700, 764],
  1,
  0.76,
);
ribbon(
  [-90, 245, 294, 82, 158, 720, 770, 683],
  [-90, 460, 100, 604, 229, 290, 770, 771],
  2,
  0.47,
  true,
);
ribbon(
  [-50, 119, 223, 119, 89, 632, 680, 662],
  [-50, 508, 93, 540, 290, 221, 680, 705],
  1,
  0.75,
  true,
);
ribbon(
  [-100, 612, 191, 116, 259, 546, 680, 740],
  [-100, 242, 110, 740, 240, 383, 680, 745],
  0,
  0.82,
  true,
);
writeFileSync("public/flow.svg", svg + "</svg>");
