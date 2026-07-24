"use client";

import { useEffect, useRef, useState } from "react";

interface DirectVideoPlayerProps {
  videoUrl: string;
  title?: string;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
}

export default function DirectVideoPlayer({
  videoUrl,
  title,
  isPlaying,
  onPlay,
  onPause,
}: DirectVideoPlayerProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setError(null);
    setLoading(true);
    if (videoRef.current) {
      videoRef.current.load();
    }
  }, [videoUrl]);

  const handleLoadedData = () => {
    setLoading(false);
  };

  const handleError = () => {
    setLoading(false);
    setError(
      "Could not load video. The source may be protected or unavailable."
    );
  };

  return (
    <div className="w-full h-full flex items-center justify-center bg-black relative">
      {loading && !error && (
        <div className="absolute inset-0 flex items-center justify-center bg-gray-900 z-10">
          <div className="text-center">
            <div className="animate-spin w-8 h-8 border-2 border-purple-500 border-t-transparent rounded-full mx-auto mb-3" />
            <p className="text-gray-400 text-sm">Loading video...</p>
          </div>
        </div>
      )}

      {error ? (
        <div className="text-center p-8">
          <p className="text-red-400 mb-2">{error}</p>
          <p className="text-gray-500 text-sm mb-4">
            Try opening the URL directly or use a different source
          </p>
          <a
            href={videoUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-block px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-sm"
          >
            Open in New Tab
          </a>
        </div>
      ) : (
        <video
          ref={videoRef}
          src={videoUrl}
          controls
          autoPlay
          onPlay={onPlay}
          onPause={onPause}
          onLoadedData={handleLoadedData}
          onError={handleError}
          className="max-w-full max-h-full w-full"
          crossOrigin="anonymous"
        >
          Your browser does not support the video tag.
        </video>
      )}
    </div>
  );
}
