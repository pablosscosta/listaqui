// Records the demo video and the link preview image from the real app (the compiled frontend
// served by Django, as in production) with the fictitious household from seed.py. Bruno adds an
// urgent item on the desktop; Ana sees it on her phone, taps "Eu compro" and then "Comprei", and
// each step shows up on Bruno's screen. See README.md in this folder.
import { execFileSync, spawn } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { ogImageHtml, OG_SIZE } from "./og.mjs";
import {
  DESKTOP_VIEWPORT,
  MOBILE_VIEWPORT,
  frameSvg,
  layout,
} from "./stage.mjs";

const ROOT = resolve(import.meta.dirname, "../..");
const BACKEND = join(ROOT, "backend");
const FRONTEND = join(ROOT, "frontend");
const ASSETS = join(ROOT, "docs/assets");
const OG_IMAGE = join(FRONTEND, "public/static/og-image.png");
// The /sobre/ page plays the stage video (spec 0006). It is copied into frontend/ so the build
// depends only on that folder, whose tree hash deploy/deploy.sh checks.
const ABOUT_DEMO = join(FRONTEND, "public/static/demo");
const PYTHON = process.env.DEMO_PYTHON || join(BACKEND, ".venv/bin/python");
// A port of our own, so a server you already have running is left alone.
const PORT = 8020;
const APP_URL = `http://127.0.0.1:${PORT}`;
// Same password as seed.py; it only exists in the throwaway database.
const PASSWORD = "demo-gravacao-apenas";
const ANA = "ana@exemplo.com";
const BRUNO = "bruno@exemplo.com";
const HOUSEHOLD = "Apartamento 302";
// The list is read again every 10 s (ADR 0006). The video skips that wait with Playwright's clock
// instead of showing 10 s of nothing; the app code runs as it is.
const REFRESH_MS = 10_000;

const LABELS = {
  desktopLabel: { device: "Desktop", role: "Bruno, em casa" },
  mobileLabel: { device: "Celular", role: "Ana, no mercado" },
  address: "pablosscosta.pythonanywhere.com",
};

await main();

async function main() {
  const workDir = mkdtempSync(join(tmpdir(), "listaqui-demo-"));
  let server;
  try {
    execFileSync("npm", ["run", "build"], { cwd: FRONTEND, stdio: "ignore" });
    server = startServer(workDir);
    await waitFor(`${APP_URL}/api/health/`);
    const raw = await record(workDir);
    encode(raw);
  } finally {
    server?.kill();
    rmSync(workDir, { recursive: true, force: true });
  }
}

// Django with its own SQLite file in the temporary folder: your development database is never
// touched, and the fictitious accounts disappear with the folder.
function startServer(workDir) {
  const env = {
    ...process.env,
    DJANGO_SECRET_KEY: "demo-recording-only-not-a-real-secret-key-0123456789",
    DJANGO_DEBUG: "true",
    DJANGO_ALLOWED_HOSTS: "127.0.0.1,localhost",
    DATABASE_URL: `sqlite:///${join(workDir, "demo.sqlite3")}`,
  };
  const manage = (...args) =>
    execFileSync(PYTHON, ["manage.py", ...args], {
      cwd: BACKEND,
      env,
      stdio: "ignore",
    });
  manage("migrate", "--noinput");
  manage(
    "shell",
    "--command",
    readFileSync(join(import.meta.dirname, "seed.py"), "utf-8"),
  );
  return spawn(
    PYTHON,
    ["manage.py", "runserver", `127.0.0.1:${PORT}`, "--noreload"],
    {
      cwd: BACKEND,
      env,
      stdio: "ignore",
    },
  );
}

async function waitFor(url) {
  for (let attempt = 0; attempt < 120; attempt++) {
    try {
      if ((await fetch(url)).ok) return;
    } catch {
      // Not up yet.
    }
    await sleep(500);
  }
  throw new Error(`Nothing answered at ${url}.`);
}

async function record(workDir) {
  const browser = await chromium.launch({ channel: "chrome" });
  const fontFaceCss = brandFontCss();

  const startedAt = Date.now();
  const desktop = await openList(browser, BRUNO, DESKTOP_VIEWPORT, {
    recordVideo: { dir: join(workDir, "desktop"), size: DESKTOP_VIEWPORT },
  });
  const mobile = await openList(browser, ANA, MOBILE_VIEWPORT, {
    isMobile: true,
    hasTouch: true,
    recordVideo: { dir: join(workDir, "mobile"), size: MOBILE_VIEWPORT },
  });
  // Both lists are on screen: the video starts here, without the pages loading.
  const trimStartS = (Date.now() - startedAt) / 1000;
  await sleep(2500);

  await brunoAddsCoffee(desktop);
  await refresh(mobile, mobile.getByRole("button", { name: "Eu compro Café" }));
  await sleep(2500);

  await mobile.getByRole("button", { name: "Eu compro Café" }).tap();
  await mobile.getByRole("button", { name: "Comprei Café" }).waitFor();
  await sleep(1500);
  await refresh(desktop, desktop.getByText("Ana vai comprar"));
  await sleep(3000);

  await mobile.getByRole("button", { name: "Comprei Café" }).tap();
  await mobile
    .getByRole("button", { name: "Comprei Café" })
    .waitFor({ state: "detached" });
  await sleep(1500);
  await refresh(desktop, desktop.getByText("Ana comprou"));
  await sleep(5000);

  const durationS = (Date.now() - startedAt) / 1000 - trimStartS;
  const files = {
    desktop: await desktop.video().path(),
    mobile: await mobile.video().path(),
  };
  await desktop.context().close();
  await mobile.context().close();

  // A sharp phone screenshot (2x) of the end state: the README and the link preview use it.
  const still = await openList(browser, ANA, MOBILE_VIEWPORT, {
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  await still.getByText("Você comprou").waitFor();
  const phoneShot = join(ASSETS, "celular.png");
  await still.screenshot({ path: phoneShot });
  await still.context().close();

  const tools = await browser.newPage();
  await tools.setViewportSize({ width: layout.width, height: layout.height });
  const frame = join(workDir, "frame.png");
  await tools.setContent(
    `<body style="margin:0;background:transparent">${frameSvg({ ...LABELS, fontFaceCss })}</body>`,
  );
  await tools.evaluate(() => document.fonts.ready);
  await tools.screenshot({ path: frame, omitBackground: true });

  await tools.setViewportSize(OG_SIZE);
  await tools.setContent(
    ogImageHtml({ fontFaceCss, phoneShot: dataUrl(phoneShot, "image/png") }),
  );
  await tools.evaluate(() => document.fonts.ready);
  await tools.screenshot({ path: OG_IMAGE });
  await browser.close();

  return { ...files, frame, trimStartS, durationS };
}

// A logged-in browser (its own cookies, like a second device) showing the household lists. The
// clock is installed before the app loads so refresh() can move it forward.
async function openList(browser, email, viewport, options) {
  const context = await browser.newContext({
    viewport,
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    ...options,
  });
  await logIn(context, email);
  const page = await context.newPage();
  await page.clock.install();
  await page.goto(APP_URL);
  await page.getByRole("heading", { name: HOUSEHOLD }).waitFor();
  return page;
}

// Same calls the login screen makes: GET sets the CSRF cookie, POST sends it back in the header.
async function logIn(context, email) {
  await context.request.get(`${APP_URL}/api/session/`);
  const { cookies } = await context.storageState();
  const csrf = cookies.find((cookie) => cookie.name === "csrftoken")?.value;
  const response = await context.request.post(`${APP_URL}/api/session/`, {
    data: { email, password: PASSWORD },
    headers: { "X-CSRFToken": csrf ?? "" },
  });
  if (!response.ok())
    throw new Error(`Login of ${email} failed: ${response.status()}`);
}

async function brunoAddsCoffee(page) {
  const field = page.getByLabel("Adicionar em Urgentes");
  await field.click();
  await field.pressSequentially("Café", { delay: 220 });
  await sleep(500);
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await page.getByRole("button", { name: "Eu compro Café" }).waitFor();
  await sleep(2000);
}

// The periodic read, without waiting the 10 s in real time.
async function refresh(page, expected) {
  await page.clock.fastForward(REFRESH_MS);
  await expected.waitFor();
}

function brandFontCss() {
  const files = join(
    FRONTEND,
    "node_modules/@fontsource/atkinson-hyperlegible/files",
  );
  return [400, 700]
    .map((weight) => {
      const src = dataUrl(
        join(files, `atkinson-hyperlegible-latin-${weight}-normal.woff2`),
        "font/woff2",
      );
      return `@font-face { font-family: "Atkinson Hyperlegible"; font-weight: ${weight}; src: url(${src}) format("woff2"); }`;
    })
    .join("\n");
}

function dataUrl(path, type) {
  return `data:${type};base64,${readFileSync(path).toString("base64")}`;
}

// WebM from Playwright -> one MP4 per screen, the stage with both, a poster for each and the GIF.
function encode(raw) {
  const timing = [
    "-ss",
    raw.trimStartS.toFixed(2),
    "-t",
    raw.durationS.toFixed(2),
  ];
  const asset = (name) => join(ASSETS, name);
  const { desktop: d, mobile: m } = layout;

  toMp4([...timing, "-i", raw.desktop], "fps=30", asset("demo-desktop.mp4"));
  toMp4([...timing, "-i", raw.mobile], "fps=30", asset("demo-celular.mp4"));
  // Stage background, each screen in its hole, then the frame (labels, window, phone) on top.
  toMp4(
    [
      "-f",
      "lavfi",
      "-i",
      `color=c=${layout.background}:s=${layout.width}x${layout.height}:r=30`,
      "-i",
      asset("demo-desktop.mp4"),
      "-i",
      asset("demo-celular.mp4"),
      "-i",
      raw.frame,
    ],
    `[0][1]overlay=${d.x}:${d.y}:shortest=1[a];[a][2]overlay=${m.x}:${m.y}[b];[b][3]overlay=0:0`,
    asset("demo.mp4"),
  );
  for (const view of ["demo-desktop", "demo-celular", "demo"]) {
    poster(asset(`${view}.mp4`), asset(`${view}.jpg`));
  }

  // Smaller and with fewer colors than the MP4, so it stays light in the README.
  ffmpeg([
    "-i",
    asset("demo.mp4"),
    "-filter_complex",
    "fps=10,scale=960:-1:flags=lanczos,split[a][b];" +
      "[a]palettegen=max_colors=96:stats_mode=diff[palette];" +
      "[b][palette]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle",
    "-loop",
    "0",
    asset("demo.gif"),
  ]);

  mkdirSync(ABOUT_DEMO, { recursive: true });
  for (const file of ["demo.mp4", "demo.jpg"]) {
    copyFileSync(asset(file), join(ABOUT_DEMO, file));
  }
  console.log(
    `Done: ${ASSETS} (demo*.mp4, demo*.jpg, demo.gif, celular.png), ${OG_IMAGE} and ${ABOUT_DEMO}`,
  );
}

// H.264 without audio, with the index at the start so the browser plays it before it fully loads.
function toMp4(inputs, filter, output) {
  ffmpeg([
    ...inputs,
    "-an",
    "-filter_complex",
    `${filter},format=yuv420p`,
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "24",
    "-movflags",
    "+faststart",
    output,
  ]);
}

// The last moments: "Ana comprou" on Bruno's screen.
function poster(mp4, output) {
  ffmpeg(["-sseof", "-0.5", "-i", mp4, "-frames:v", "1", "-q:v", "3", output]);
}

function ffmpeg(args) {
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...args], {
    stdio: "inherit",
  });
}
