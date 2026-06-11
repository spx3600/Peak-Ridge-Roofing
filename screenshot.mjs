// Headless-Chrome screenshot helper (no npm deps — uses Node's built-in fetch/WebSocket + CDP)
// Usage: node screenshot.mjs <url> [label] [--width=1440] [--height=900] [--full]

import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith("--") && a.startsWith("http"));
const label = args.find((a, i) => !a.startsWith("--") && !a.startsWith("http"));
const widthArg = args.find((a) => a.startsWith("--width="));
const heightArg = args.find((a) => a.startsWith("--height="));
const yArg = args.find((a) => a.startsWith("--y="));
const clipHeightArg = args.find((a) => a.startsWith("--clip-height="));
const full = args.includes("--full") || !args.includes("--viewport-only");

const width = widthArg ? parseInt(widthArg.split("=")[1], 10) : 1440;
const height = heightArg ? parseInt(heightArg.split("=")[1], 10) : 900;
const clipY = yArg ? parseInt(yArg.split("=")[1], 10) : null;
const clipHeight = clipHeightArg ? parseInt(clipHeightArg.split("=")[1], 10) : null;

if (!url) {
  console.error("Usage: node screenshot.mjs <url> [label] [--width=1440] [--height=900]");
  process.exit(1);
}

const CHROME_CANDIDATES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];

const chromePath = CHROME_CANDIDATES.find((p) => fs.existsSync(p));
if (!chromePath) {
  console.error("No Chrome/Edge executable found.");
  process.exit(1);
}

const port = 9222 + Math.floor(Math.random() * 1000);
const userDataDir = path.join(os.tmpdir(), "headless-shot-" + Date.now());

const outDir = path.join(process.cwd(), "temporary screenshots");
fs.mkdirSync(outDir, { recursive: true });

let n = 1;
while (fs.existsSync(path.join(outDir, `screenshot-${n}${label ? "-" + label : ""}.png`))) {
  n++;
}
const outFile = path.join(outDir, `screenshot-${n}${label ? "-" + label : ""}.png`);

const chrome = spawn(
  chromePath,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    `--remote-debugging-port=${port}`,
    `--user-data-dir=${userDataDir}`,
    `--window-size=${width},${height}`,
    "--hide-scrollbars",
    "--default-background-color=FFFFFF",
  ],
  { stdio: "ignore" }
);

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitForDevTools() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/version`);
      if (res.ok) return;
    } catch {}
    await wait(250);
  }
  throw new Error("Chrome DevTools did not become available");
}

async function main() {
  await waitForDevTools();

  const target = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent(url)}`, {
    method: "PUT",
  }).then((r) => r.json());

  const ws = new WebSocket(target.webSocketDebuggerUrl);

  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve);
    ws.addEventListener("error", reject);
  });

  let id = 0;
  const pending = new Map();

  ws.addEventListener("message", (event) => {
    const msg = JSON.parse(event.data.toString());
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
  });

  function send(method, params = {}) {
    const msgId = ++id;
    return new Promise((resolve) => {
      pending.set(msgId, resolve);
      ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  await send("Page.enable");
  await send("Emulation.setDeviceMetricsOverride", {
    width, height, deviceScaleFactor: 1, mobile: width < 768,
  });

  const loaded = new Promise((resolve) => {
    const handler = (event) => {
      const msg = JSON.parse(event.data.toString());
      if (msg.method === "Page.loadEventFired") {
        ws.removeEventListener("message", handler);
        resolve();
      }
    };
    ws.addEventListener("message", handler);
  });

  await send("Page.navigate", { url });
  await loaded;
  await wait(900); // allow webfonts/animations to settle

  // Force-reveal scroll-triggered [data-animate] elements for screenshot purposes
  // (headless "teleport" scrolling can cause IntersectionObserver to miss some elements)
  await send("Runtime.evaluate", {
    expression: "document.querySelectorAll('[data-animate]').forEach(el => el.classList.add('in-view'))",
  });
  await wait(400);

  let clip;
  let captureBeyondViewport = false;
  if (clipY !== null) {
    clip = { x: 0, y: clipY, width, height: clipHeight || height, scale: 1 };
    captureBeyondViewport = true;
  } else if (full) {
    const metrics = await send("Page.getLayoutMetrics");
    const content = metrics.result.cssContentSize;
    clip = { x: 0, y: 0, width: content.width, height: content.height, scale: 1 };
    captureBeyondViewport = true;
  }

  const shot = await send("Page.captureScreenshot", {
    format: "png",
    captureBeyondViewport,
    ...(clip ? { clip } : {}),
  });

  fs.writeFileSync(outFile, Buffer.from(shot.result.data, "base64"));
  console.log("Saved " + outFile);

  ws.close();
  chrome.kill();
  await wait(300);
  try {
    fs.rmSync(userDataDir, { recursive: true, force: true });
  } catch {}
}

main().catch((err) => {
  console.error(err);
  chrome.kill();
  process.exit(1);
});
