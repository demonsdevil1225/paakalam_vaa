"use client";

import { useEffect, useRef } from "react";

interface YouTubePlayerProps {
  videoId: string;
  isPlaying: boolean;
  onPlay: () => void;
  onPause: () => void;
}

export default function YouTubePlayer({
  videoId,
  isPlaying,
  onPlay,
  onPause,
}: YouTubePlayerProps) {
  const playerRef = useRef<HTMLDivElement>(null);
  const playerInstance = useRef<any>(null);
  const readyRef = useRef(false);

  useEffect(() => {
    const w = window as any;
    if (w.YT && w.YT.Player) {
      initPlayer();
      return;
    }

    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    const firstScriptTag = document.getElementsByTagName("script")[0];
    firstScriptTag.parentNode?.insertBefore(tag, firstScriptTag);

    (window as any).onYouTubeIframeAPIReady = () => {
      initPlayer();
    };
  }, []);

  useEffect(() => {
    if (playerInstance.current && readyRef.current) {
      playerInstance.current.loadVideoById(videoId);
    }
  }, [videoId]);

  const initPlayer = () => {
    if (!playerRef.current) return;

    playerInstance.current = new (window as any).YT.Player(
      playerRef.current,
      {
        videoId,
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 1,
          controls: 1,
          modestbranding: 1,
          rel: 0,
          fs: 1,
        },
        events: {
          onReady: () => {
            readyRef.current = true;
          },
          onStateChange: (event: any) => {
            if (event.data === (window as any).YT.PlayerState.PLAYING) {
              onPlay();
            } else if (event.data === (window as any).YT.PlayerState.PAUSED) {
              onPause();
            }
          },
        },
      }
    );
  };

  return (
    <div className="w-full h-full flex items-center justify-center">
      <div
        ref={playerRef}
        className="w-full max-w-[900px] aspect-video"
      />
    </div>
  );
}
