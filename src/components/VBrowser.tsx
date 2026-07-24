"use client";

import { useEffect, useRef, useState, useCallback } from "react";

const BROWSER_W = 1280;
const BROWSER_H = 720;

interface VBrowserProps {
  roomId: string;
  socket: any;
  isController: boolean;
  onUrlChange?: (url: string, title: string) => void;
}

export default function VBrowser({ roomId, socket, isController, onUrlChange }: VBrowserProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const cursorPos = useRef({ x: 640, y: 360, visible: false, name: "" });
  const audioCtxRef = useRef<AudioContext | null>(null);
  const audioQueueRef = useRef<Array<{ data: ArrayBuffer; time: number }>>([]);
  const nextPlayTimeRef = useRef(0);

  const [url, setUrl] = useState("https://www.google.com");
  const [pageTitle, setPageTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [audioEnabled, setAudioEnabled] = useState(false);
  const [box, setBox] = useState({ w: 960, h: 540, scale: 1, ox: 0, oy: 0 });

  useEffect(() => {
    const update = () => {
      const c = containerRef.current;
      if (!c) return;
      const { width, height } = c.getBoundingClientRect();
      const s = Math.min(width / BROWSER_W, height / BROWSER_H);
      setBox({ w: width, h: height, scale: s, ox: (width - BROWSER_W * s) / 2, oy: (height - BROWSER_H * s) / 2 });
    };
    update();
    const obs = new ResizeObserver(update);
    if (containerRef.current) obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, []);

  const enableAudio = useCallback(() => {
    if (audioCtxRef.current) { audioCtxRef.current.resume(); setAudioEnabled(true); return; }
    const ctx = new AudioContext({ sampleRate: 44100 });
    audioCtxRef.current = ctx;
    setAudioEnabled(true);
  }, []);

  // Cursor overlay
  useEffect(() => {
    const ov = overlayRef.current;
    if (!ov) return;
    const ctx = ov.getContext("2d")!;
    let raf: number;
    const draw = () => {
      ov.width = box.w;
      ov.height = box.h;
      ctx.clearRect(0, 0, box.w, box.h);
      if (!cursorPos.current.visible) { raf = requestAnimationFrame(draw); return; }
      const { scale, ox, oy } = box;
      const px = cursorPos.current.x * scale + ox;
      const py = cursorPos.current.y * scale + oy;
      const sz = Math.max(scale, 0.5);
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(px, py + 20 * sz);
      ctx.lineTo(px + 5.5 * sz, py + 15 * sz);
      ctx.lineTo(px + 11 * sz, py + 24 * sz);
      ctx.lineTo(px + 14 * sz, py + 22 * sz);
      ctx.lineTo(px + 9 * sz, py + 13 * sz);
      ctx.lineTo(px + 15 * sz, py + 13 * sz);
      ctx.closePath();
      ctx.fillStyle = "white";
      ctx.fill();
      ctx.strokeStyle = "rgba(0,0,0,0.7)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      const name = cursorPos.current.name;
      if (name) {
        const fs = Math.max(10, 12 * sz);
        ctx.font = `bold ${fs}px system-ui,sans-serif`;
        const tw = ctx.measureText(name).width;
        const lx = px + 18 * sz, ly = py + 4 * sz;
        ctx.fillStyle = "rgba(147,51,234,0.9)";
        ctx.beginPath();
        ctx.roundRect(lx - 2, ly - fs - 2, tw + 10, fs + 8, 4);
        ctx.fill();
        ctx.fillStyle = "white";
        ctx.fillText(name, lx + 3, ly);
      }
      ctx.restore();
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [box]);

  // Socket
  useEffect(() => {
    if (!socket) return;
    const onFrame = (b64: string) => {
      const cv = canvasRef.current;
      if (!cv) return;
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      const img = new Image();
      img.onload = () => { cv.width = img.width; cv.height = img.height; ctx.drawImage(img, 0, 0); };
      img.src = "data:image/jpeg;base64," + b64;
    };
    const onAudio = (b64: string) => {
      if (!audioEnabled || !audioCtxRef.current) return;
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const ctx = audioCtxRef.current;
      const now = ctx.currentTime;
      if (nextPlayTimeRef.current < now) nextPlayTimeRef.current = now + 0.05;
      audioQueueRef.current.push({ data: bytes.buffer, time: nextPlayTimeRef.current });
      if (audioQueueRef.current.length > 20) audioQueueRef.current = audioQueueRef.current.slice(-10);
      nextPlayTimeRef.current += 0.04;
      // play queued
      const playNext = async () => {
        if (audioQueueRef.current.length === 0) return;
        const item = audioQueueRef.current.shift()!;
        try {
          const blob = new Blob([item.data], { type: "audio/webm;codecs=opus" });
          const ab = await blob.arrayBuffer();
          const buf = await ctx.decodeAudioData(ab);
          const src = ctx.createBufferSource();
          src.buffer = buf;
          src.connect(ctx.destination);
          src.start();
        } catch {}
        playNext();
      };
      playNext();
    };
    const onCursor = ({ x, y, nickname }: any) => { cursorPos.current = { x, y, visible: true, name: nickname || "" }; };
    const onNav = ({ url: u, title }: any) => { setUrl(u || ""); setPageTitle(title || ""); setLoading(false); onUrlChange?.(u, title); };
    const onStop = () => { setLoading(false); cursorPos.current.visible = false; };
    const onErr = () => setLoading(false);

    socket.on("vb-frame", onFrame);
    socket.on("vb-audio", onAudio);
    socket.on("vb-cursor", onCursor);
    socket.on("vb-navigated", onNav);
    socket.on("vb-stopped", onStop);
    socket.on("vb-error", onErr);
    return () => { socket.off("vb-frame", onFrame); socket.off("vb-audio", onAudio); socket.off("vb-cursor", onCursor); socket.off("vb-navigated", onNav); socket.off("vb-stopped", onStop); socket.off("vb-error", onErr); };
  }, [socket, onUrlChange, audioEnabled]);

  const navigate = useCallback(() => {
    if (!url.trim()) return;
    setLoading(true);
    socket?.emit("vb-navigate", { roomId, url: url.trim() });
  }, [socket, roomId, url]);

  const toXY = (clientX: number, clientY: number) => {
    const r = containerRef.current?.getBoundingClientRect();
    if (!r) return { x: 0, y: 0 };
    return { x: (clientX - r.left - box.ox) / box.scale, y: (clientY - r.top - box.oy) / box.scale };
  };

  // Mouse events
  const onMouseDown = (e: React.MouseEvent) => { if (!isController) return; const p = toXY(e.clientX, e.clientY); socket?.emit("vb-mouse", { roomId, event: { type: "mousedown", x: p.x, y: p.y, button: e.button === 2 ? "right" : "left" } }); socket?.emit("vb-cursor", { roomId, x: p.x, y: p.y, nickname: "You" }); };
  const onMouseUp = (e: React.MouseEvent) => { if (!isController) return; const p = toXY(e.clientX, e.clientY); socket?.emit("vb-mouse", { roomId, event: { type: "mouseup", x: p.x, y: p.y, button: e.button === 2 ? "right" : "left" } }); };
  const onClick = (e: React.MouseEvent) => { if (!isController) return; const p = toXY(e.clientX, e.clientY); socket?.emit("vb-mouse", { roomId, event: { type: "click", x: p.x, y: p.y, button: e.button === 2 ? "right" : "left" } }); };
  const onMouseMove = (e: React.MouseEvent) => { if (!isController) return; const p = toXY(e.clientX, e.clientY); cursorPos.current = { x: p.x, y: p.y, visible: true, name: "You" }; socket?.emit("vb-mouse", { roomId, event: { type: "move", x: p.x, y: p.y } }); socket?.emit("vb-cursor", { roomId, x: p.x, y: p.y, nickname: "You" }); };
  const onWheel = (e: React.WheelEvent) => { if (!isController) return; e.preventDefault(); socket?.emit("vb-mouse", { roomId, event: { type: "wheel", deltaY: e.deltaY } }); };

  // Touch events
  const lastTouchRef = useRef<{ x: number; y: number; time: number } | null>(null);

  const onTouchStart = (e: React.TouchEvent) => {
    if (!isController) return;
    const t = e.touches[0];
    lastTouchRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
    const p = toXY(t.clientX, t.clientY);
    socket?.emit("vb-mouse", { roomId, event: { type: "click", x: p.x, y: p.y, button: "left" } });
    socket?.emit("vb-cursor", { roomId, x: p.x, y: p.y, nickname: "You" });
  };

  const onTouchMove = (e: React.TouchEvent) => {
    if (!isController) return;
    e.preventDefault();
    const t = e.touches[0];
    const p = toXY(t.clientX, t.clientY);
    socket?.emit("vb-mouse", { roomId, event: { type: "move", x: p.x, y: p.y } });
    socket?.emit("vb-cursor", { roomId, x: p.x, y: p.y, nickname: "You" });
    lastTouchRef.current = { x: t.clientX, y: t.clientY, time: Date.now() };
  };

  const onTouchEnd = (e: React.TouchEvent) => {
    if (!isController || !lastTouchRef.current) return;
    const dt = Date.now() - lastTouchRef.current.time;
    // Long press = right click
    if (dt > 500) {
      const p = toXY(lastTouchRef.current.x, lastTouchRef.current.y);
      socket?.emit("vb-mouse", { roomId, event: { type: "click", x: p.x, y: p.y, button: "right" } });
    }
    lastTouchRef.current = null;
  };

  // Keyboard
  const onKey = (e: React.KeyboardEvent) => {
    if (!isController) return;
    e.preventDefault();
    const k = e.key;
    if (["Enter", "Backspace", "Tab", "Escape", "Delete"].includes(k) || k.startsWith("Arrow") || k === " ") {
      socket?.emit("vb-keyboard", { roomId, event: { type: "press", key: k === " " ? "Space" : k } });
    } else if (k.length === 1) {
      socket?.emit("vb-keyboard", { roomId, event: { type: "type", text: k } });
    }
  };

  return (
    <div className="flex flex-col h-full bg-gray-900">
      {/* Toolbar - compact on mobile */}
      <div className="bg-gray-800 border-b border-gray-700 px-2 sm:px-3 py-1.5 sm:py-2 flex items-center gap-1.5 sm:gap-2 shrink-0">
        <button onClick={() => { socket?.emit("vb-navigate", { roomId, url: "https://www.google.com" }); setUrl("https://www.google.com"); setLoading(true); }}
          className="p-1 sm:p-1.5 hover:bg-gray-700 rounded text-gray-400 hover:text-white shrink-0" title="Home">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" /></svg>
        </button>
        <input type="text" value={url} onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && navigate()}
          className="flex-1 px-2 sm:px-3 py-1.5 bg-gray-700 text-white text-xs sm:text-sm rounded-lg border border-gray-600 focus:border-purple-500 focus:outline-none min-w-0"
          placeholder="URL or search..." disabled={!isController} />
        <button onClick={navigate} disabled={!isController || loading}
          className="px-2.5 sm:px-3 py-1.5 bg-purple-600 hover:bg-purple-700 disabled:opacity-50 text-white text-xs sm:text-sm rounded-lg shrink-0">
          {loading ? "..." : "Go"}
        </button>
        <button onClick={enableAudio}
          className={`px-2 sm:px-2.5 py-1.5 text-xs rounded-lg shrink-0 ${audioEnabled ? "bg-green-600 text-white" : "bg-gray-700 text-gray-300"}`}
          title="Enable audio">
          {audioEnabled ? "🔊" : "🔇"}
        </button>
        {pageTitle && <span className="text-[10px] sm:text-xs text-gray-500 max-w-24 sm:max-w-40 truncate hidden sm:inline">{pageTitle}</span>}
      </div>

      {/* Viewport */}
      <div ref={containerRef} className="flex-1 bg-black overflow-hidden relative outline-none"
        tabIndex={0} onKeyDown={onKey}
        onMouseDown={onMouseDown} onMouseUp={onMouseUp} onClick={onClick}
        onMouseMove={onMouseMove} onWheel={onWheel}
        onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}
        onContextMenu={(e) => e.preventDefault()}
        style={{ cursor: isController ? "none" : "default", touchAction: "none" }}>

        <canvas ref={canvasRef} width={BROWSER_W} height={BROWSER_H} className="absolute"
          style={{ left: box.ox, top: box.oy, width: BROWSER_W * box.scale, height: BROWSER_H * box.scale }} />
        <canvas ref={overlayRef} className="absolute inset-0 pointer-events-none" style={{ width: "100%", height: "100%" }} />

        {!isController && (
          <div className="absolute top-1.5 left-1.5 sm:top-2 sm:left-2 bg-black/70 text-yellow-400 text-[10px] sm:text-xs px-2 py-1 rounded z-10">View only</div>
        )}
      </div>
    </div>
  );
}
