// The "stage" around the two recordings: a dark background that contrasts with the light app, a
// browser window around the desktop screen, a phone around the mobile one, and a label above each,
// so it is clear that two different devices are being shown. The layout lives here only: the frame
// image and the positions ffmpeg uses to place each recording both come from it.

export const DESKTOP_VIEWPORT = { width: 1100, height: 700 };
export const MOBILE_VIEWPORT = { width: 390, height: 720 };

const PADDING = 56;
const GAP = 80;
const LABEL_HEIGHT = 64;
const CHROME_HEIGHT = 40;
const BEZEL = 12;
const WINDOW_RADIUS = 12;
const SCREEN_RADIUS = 36;

// Colors from docs/marca.md: the stage is the ink, the device name is the mustard.
const COLORS = {
  stage: "#1F2A2E",
  chrome: "#E4DED2",
  chromeDots: ["#B83A26", "#F5C95A", "#2E6B3F"],
  address: "#FBF7EF",
  addressText: "#5B6670",
  bezel: "#0F1517",
  bezelEdge: "#3A474C",
  device: "#F5C95A",
  role: "#FBF7EF",
};

const desktopTop = PADDING + LABEL_HEIGHT + CHROME_HEIGHT;
const mobileTop =
  desktopTop + DESKTOP_VIEWPORT.height - MOBILE_VIEWPORT.height - BEZEL;

// Where each recording goes on the canvas (top-left corner, in pixels).
export const layout = {
  width: even(
    PADDING * 2 +
      DESKTOP_VIEWPORT.width +
      GAP +
      MOBILE_VIEWPORT.width +
      BEZEL * 2,
  ),
  height: even(desktopTop + DESKTOP_VIEWPORT.height + PADDING),
  desktop: { x: PADDING, y: desktopTop, ...DESKTOP_VIEWPORT },
  mobile: {
    x: PADDING + DESKTOP_VIEWPORT.width + GAP + BEZEL,
    y: mobileTop,
    ...MOBILE_VIEWPORT,
  },
  background: COLORS.stage,
};

// The frame as SVG: opaque everywhere except two transparent "holes" where the screens show through.
// fontFaceCss declares the brand font (Atkinson Hyperlegible) used by the labels.
export function frameSvg({ desktopLabel, mobileLabel, address, fontFaceCss }) {
  const { width, height, desktop, mobile } = layout;
  const windowTop = desktop.y - CHROME_HEIGHT;
  const phone = {
    x: mobile.x - BEZEL,
    y: mobile.y - BEZEL,
    width: mobile.width + BEZEL * 2,
    height: mobile.height + BEZEL * 2,
  };

  const holes = [
    roundedRect(desktop.x, desktop.y, desktop.width, desktop.height, [
      0,
      0,
      WINDOW_RADIUS,
      WINDOW_RADIUS,
    ]),
    roundedRect(
      mobile.x,
      mobile.y,
      mobile.width,
      mobile.height,
      Array(4).fill(SCREEN_RADIUS),
    ),
  ];
  const dots = COLORS.chromeDots
    .map(
      (color, i) =>
        `<circle cx="${desktop.x + 22 + i * 20}" cy="${windowTop + 20}" r="6" fill="${color}"/>`,
    )
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <style>${fontFaceCss} text { font-family: "Atkinson Hyperlegible", system-ui, sans-serif; }</style>
  <path fill="${COLORS.stage}" fill-rule="evenodd" d="M0 0H${width}V${height}H0Z ${holes.join(" ")}"/>

  ${label(desktop.x, PADDING, desktopLabel)}
  <path fill="${COLORS.chrome}" d="${roundedRect(desktop.x, windowTop, desktop.width, CHROME_HEIGHT, [WINDOW_RADIUS, WINDOW_RADIUS, 0, 0])}"/>
  ${dots}
  <rect x="${desktop.x + 96}" y="${windowTop + 8}" width="${desktop.width - 192}" height="24" rx="12" fill="${COLORS.address}"/>
  <text x="${desktop.x + desktop.width / 2}" y="${windowTop + 25}" text-anchor="middle" font-size="14" fill="${COLORS.addressText}">${escape(address)}</text>

  ${label(phone.x, PADDING, mobileLabel)}
  <path fill="${COLORS.bezel}" fill-rule="evenodd" stroke="${COLORS.bezelEdge}" stroke-width="2"
    d="${roundedRect(phone.x, phone.y, phone.width, phone.height, Array(4).fill(SCREEN_RADIUS + BEZEL))} ${holes[1]}"/>
</svg>`;
}

// Device in bold and mustard, then who is using it.
function label(x, y, { device, role }) {
  return `<text x="${x}" y="${y + 22}" font-size="22" font-weight="700" fill="${COLORS.device}">${escape(device)}</text>
  <text x="${x}" y="${y + 48}" font-size="18" fill="${COLORS.role}">${escape(role)}</text>`;
}

// Radii in the order top-left, top-right, bottom-right, bottom-left.
function roundedRect(x, y, w, h, [tl, tr, br, bl]) {
  return [
    `M${x + tl} ${y}`,
    `H${x + w - tr}`,
    `A${tr} ${tr} 0 0 1 ${x + w} ${y + tr}`,
    `V${y + h - br}`,
    `A${br} ${br} 0 0 1 ${x + w - br} ${y + h}`,
    `H${x + bl}`,
    `A${bl} ${bl} 0 0 1 ${x} ${y + h - bl}`,
    `V${y + tl}`,
    `A${tl} ${tl} 0 0 1 ${x + tl} ${y}`,
    "Z",
  ].join(" ");
}

function escape(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

// H.264 with yuv420p needs even dimensions.
function even(n) {
  return n % 2 === 0 ? n : n + 1;
}
