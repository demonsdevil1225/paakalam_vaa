const { chromium } = require("playwright");
const { spawn } = require("child_process");

const BROWSER_WIDTH = 1280;
const BROWSER_HEIGHT = 720;
const FPS = 15;
const FRAME_INTERVAL = 1000 / FPS;
const AUDIO_PORT_BASE = 19000;

class VBrowserManager {
  constructor() {
    this.browsers = new Map();
    this.displayCounter = 50;
  }

  async createBrowser(roomId) {
    if (this.browsers.has(roomId)) {
      return this.browsers.get(roomId);
    }

    const display = `:${this.displayCounter++}`;

    // Start Xvfb
    const xvfb = spawn("Xvfb", [
      display,
      "-screen", "0", `${BROWSER_WIDTH}x${BROWSER_HEIGHT}x24`,
      "-ac",
      "+extension", "GLX",
    ], { stdio: "ignore" });

    await new Promise((r) => setTimeout(r, 500));

    // Find a free port for audio streaming
    const audioPort = AUDIO_PORT_BASE + (this.displayCounter % 100);

    // Start ffmpeg to capture audio from PulseAudio and stream via RTP/UDP
    const ffmpegAudio = spawn("ffmpeg", [
      "-f", "pulse",
      "-i", "vbrowser_sink.monitor",
      "-ac", "2",
      "-ar", "44100",
      "-f", "opus",
      "-b:a", "128k",
      "-application", "lowdelay",
      `udp://127.0.0.1:${audioPort}?pkt_size=600`,
    ], { stdio: ["ignore", "pipe", "pipe"] });

    const browser = await chromium.launch({
      headless: false,
      args: [
        `--display=${display}`,
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--autoplay-policy=no-user-gesture-required",
        "--use-fake-ui-for-media-stream",
        "--use-fake-device-for-media-stream",
        "--disable-features=PreloadMediaEngagementData,MediaEngagementBypassAutoplayPolicies",
      ],
      env: {
        ...process.env,
        DISPLAY: display,
        PULSE_SERVER: process.env.PULSE_SERVER || "unix:/run/user/1000/pulse/native",
      },
    });

    const context = await browser.newContext({
      viewport: { width: BROWSER_WIDTH, height: BROWSER_HEIGHT },
      userAgent:
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
      permissions: ["microphone", "camera"],
    });

    const page = await context.newPage();
    await page.goto("https://www.google.com", { waitUntil: "domcontentloaded" });

    const state = {
      browser,
      context,
      page,
      xvfb,
      ffmpegAudio,
      display,
      audioPort,
      frameTimer: null,
      audioTimer: null,
      audioBuffer: [],
      currentUrl: "https://www.google.com",
      isNavigating: false,
    };

    this.browsers.set(roomId, state);
    return state;
  }

  startStreaming(roomId, io) {
    const state = this.browsers.get(roomId);
    if (!state) return;

    // Video stream - screenshots at FPS
    if (!state.frameTimer) {
      state.frameTimer = setInterval(async () => {
        if (!state.page || state.page.isClosed()) return;
        try {
          const buffer = await state.page.screenshot({ type: "jpeg", quality: 50 });
          io.to(roomId).emit("vb-frame", buffer.toString("base64"));
        } catch {}
      }, FRAME_INTERVAL);
    }

    // Audio stream - read from ffmpeg stdout (opus packets)
    if (state.ffmpegAudio && state.ffmpegAudio.stdout && !state.audioTimer) {
      let audioChunk = Buffer.alloc(0);

      state.ffmpegAudio.stdout.on("data", (chunk) => {
        audioChunk = Buffer.concat([audioChunk, chunk]);

        // Send audio chunks every ~50ms
        if (audioChunk.length > 4096) {
          io.to(roomId).emit("vb-audio", audioChunk.toString("base64"));
          audioChunk = Buffer.alloc(0);
        }
      });

      state.ffmpegAudio.stderr?.on("data", () => {});

      state.audioTimer = true; // Mark as started
    }
  }

  stopStreaming(roomId) {
    const state = this.browsers.get(roomId);
    if (!state) return;

    if (state.frameTimer) {
      clearInterval(state.frameTimer);
      state.frameTimer = null;
    }
  }

  async navigate(roomId, url) {
    const state = this.browsers.get(roomId);
    if (!state || state.isNavigating) return;

    let finalUrl = url;
    if (!url.startsWith("http")) {
      if (url.includes(".") && !url.includes(" ")) {
        finalUrl = "https://" + url;
      } else {
        finalUrl = `https://www.google.com/search?q=${encodeURIComponent(url)}`;
      }
    }

    state.isNavigating = true;
    state.currentUrl = finalUrl;

    try {
      await state.page.goto(finalUrl, {
        waitUntil: "domcontentloaded",
        timeout: 20000,
      });
    } catch (err) {
      console.error("Navigation error:", err.message);
    }
    state.isNavigating = false;

    return state.currentUrl;
  }

  async handleMouse(roomId, event) {
    const state = this.browsers.get(roomId);
    if (!state || !state.page) return;

    const { type, x, y, button } = event;
    try {
      if (type === "click") {
        await state.page.mouse.click(x, y, { button: button || "left" });
      } else if (type === "mousedown") {
        await state.page.mouse.down({ button: button || "left" });
      } else if (type === "mouseup") {
        await state.page.mouse.up({ button: button || "left" });
      } else if (type === "move") {
        await state.page.mouse.move(x, y);
      } else if (type === "wheel") {
        await state.page.mouse.wheel(0, event.deltaY || 0);
      }
    } catch {}
  }

  async handleKeyboard(roomId, event) {
    const state = this.browsers.get(roomId);
    if (!state || !state.page) return;

    const { type, key, text } = event;
    try {
      if (type === "keydown") {
        await state.page.keyboard.down(key);
      } else if (type === "keyup") {
        await state.page.keyboard.up(key);
      } else if (type === "type") {
        await state.page.keyboard.type(text || "", { delay: 20 });
      } else if (type === "press") {
        await state.page.keyboard.press(key);
      }
    } catch {}
  }

  async getUrl(roomId) {
    const state = this.browsers.get(roomId);
    if (!state || !state.page) return null;
    try { return state.page.url(); } catch { return state.currentUrl; }
  }

  async getTitle(roomId) {
    const state = this.browsers.get(roomId);
    if (!state || !state.page) return "";
    try { return await state.page.title(); } catch { return ""; }
  }

  async closeBrowser(roomId) {
    const state = this.browsers.get(roomId);
    if (!state) return;

    this.stopStreaming(roomId);

    try {
      if (state.ffmpegAudio) {
        state.ffmpegAudio.kill("SIGTERM");
      }
    } catch {}

    try {
      if (state.browser) await state.browser.close();
    } catch {}

    try {
      if (state.xvfb) state.xvfb.kill("SIGTERM");
    } catch {}

    this.browsers.delete(roomId);
  }
}

module.exports = { VBrowserManager, BROWSER_WIDTH, BROWSER_HEIGHT };
