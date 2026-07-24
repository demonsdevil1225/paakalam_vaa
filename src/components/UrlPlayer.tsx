"use client";

import { useState } from "react";

interface UrlPlayerProps {
  onVideoLoaded: (url: string, title: string) => void;
}

export default function UrlPlayer({ onVideoLoaded }: UrlPlayerProps) {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [extracted, setExtracted] = useState<{ title: string; urls: string[] } | null>(null);

  const loadVideo = async () => {
    if (!url.trim()) return;
    setLoading(true);
    setError("");
    setExtracted(null);

    if (url.match(/\.(mp4|webm|m3u8|m4v)(\?|$)/i)) {
      onVideoLoaded(url.trim(), "Direct Video");
      setUrl("");
      setLoading(false);
      return;
    }

    try {
      const res = await fetch("/api/extract-video", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: url.trim() }),
      });
      const data = await res.json();
      if (data.success && data.videoUrls?.length > 0) {
        if (data.videoUrls.length === 1) {
          onVideoLoaded(data.videoUrls[0], data.title || "Unknown Video");
          setUrl("");
        } else {
          setExtracted({ title: data.title || "Unknown", urls: data.videoUrls });
        }
      } else {
        setError("Could not extract video. Try a direct .mp4/.webm URL instead.");
      }
    } catch {
      setError("Failed to fetch the page.");
    }
    setLoading(false);
  };

  const playUrl = (videoUrl: string) => {
    const proxyUrl = `/api/video-proxy?url=${encodeURIComponent(videoUrl)}&referer=${encodeURIComponent(url.trim())}`;
    onVideoLoaded(proxyUrl, extracted?.title || "Unknown Video");
    setUrl("");
    setExtracted(null);
  };

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <input
          type="text"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && loadVideo()}
          placeholder="Paste video URL..."
          className="flex-1 px-3 py-2 bg-gray-700 text-white text-sm rounded-lg border border-gray-600 focus:border-purple-500 focus:outline-none min-w-0"
        />
        <button onClick={loadVideo} disabled={loading}
          className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-lg transition-colors disabled:opacity-50 shrink-0">
          {loading ? "..." : "Load"}
        </button>
      </div>
      {error && <p className="text-red-400 text-xs">{error}</p>}
      {extracted && (
        <div className="bg-gray-700 rounded-lg p-2 sm:p-3 space-y-2">
          <p className="text-xs sm:text-sm text-gray-300 font-medium">{extracted.title} — {extracted.urls.length} sources</p>
          <div className="space-y-1 max-h-40 sm:max-h-48 overflow-y-auto">
            {extracted.urls.map((u, i) => (
              <button key={i} onClick={() => playUrl(u)}
                className="w-full text-left px-3 py-2 bg-gray-600 hover:bg-gray-500 rounded text-[10px] sm:text-xs text-gray-200 truncate transition-colors">
                <span className="text-purple-400 mr-1">#{i + 1}</span>{u.length > 60 ? u.substring(0, 60) + "..." : u}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
