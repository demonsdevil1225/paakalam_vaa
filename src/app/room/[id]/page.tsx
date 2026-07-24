"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { useParams } from "next/navigation";
import { getSocket } from "@/lib/socket";
import YouTubePlayer from "@/components/YouTubePlayer";
import DirectVideoPlayer from "@/components/DirectVideoPlayer";
import Chat from "@/components/Chat";
import MemberList from "@/components/MemberList";
import PlaylistPanel from "@/components/PlaylistPanel";
import VideoSearch from "@/components/VideoSearch";
import UrlPlayer from "@/components/UrlPlayer";
import WebcamPanel from "@/components/WebcamPanel";
import VBrowser from "@/components/VBrowser";

interface Member {
  nickname: string;
  userId: string;
  socketId: string;
  isMod?: boolean;
}

interface Video {
  id: string;
  title: string;
  thumbnail: string;
  url?: string;
  duration?: number;
}

type VideoSource =
  | { type: "youtube"; videoId: string }
  | { type: "direct"; url: string }
  | null;

type ViewMode = "video" | "vbrowser";
type MobilePanel = "chat" | "members" | "playlist" | "search" | "url" | "webcam" | null;

export default function RoomPage() {
  const params = useParams();
  const roomId = params.id as string;

  const [nickname, setNickname] = useState("");
  const [joined, setJoined] = useState(false);
  const [members, setMembers] = useState<Member[]>([]);
  const [videoSource, setVideoSource] = useState<VideoSource>(null);
  const [videoTitle, setVideoTitle] = useState("");
  const [isPlaying, setIsPlaying] = useState(false);
  const [playlist, setPlaylist] = useState<Video[]>([]);
  const [roomName, setRoomName] = useState("");
  const [copied, setCopied] = useState(false);

  const [viewMode, setViewMode] = useState<ViewMode>("video");
  const [vbActive, setVbActive] = useState(false);
  const [vbController, setVbController] = useState<string | null>(null);

  const [activePanel, setActivePanel] = useState<MobilePanel>(null);
  const [showDesktopChat, setShowDesktopChat] = useState(true);
  const [showDesktopMembers, setShowDesktopMembers] = useState(false);
  const [showDesktopPlaylist, setShowDesktopPlaylist] = useState(false);

  const socketRef = useRef<any>(null);

  useEffect(() => {
    const saved = localStorage.getItem("w2g_nickname");
    if (saved) setNickname(saved);
  }, []);

  useEffect(() => {
    if (!joined) return;
    const socket = getSocket();
    socketRef.current = socket;

    socket.emit("join-room", { roomId, nickname });

    socket.on("room-state", (state: any) => {
      if (state.currentVideo) {
        setVideoSource(state.currentVideo.startsWith("http")
          ? { type: "direct", url: state.currentVideo }
          : { type: "youtube", videoId: state.currentVideo });
        setIsPlaying(state.isPlaying);
      }
      setMembers(state.members);
      if (state.vbrowserActive) {
        setVbActive(true);
        setVbController(state.vbrowserController);
        setViewMode("vbrowser");
      }
    });

    socket.on("member-joined", (d: any) => setMembers(d.members));
    socket.on("member-left", (d: any) => setMembers(d.members));

    socket.on("video-changed", (d: any) => {
      setVideoSource(d.videoId.startsWith("http")
        ? { type: "direct", url: d.videoId }
        : { type: "youtube", videoId: d.videoId });
      setVideoTitle(d.title);
      setIsPlaying(true);
    });

    socket.on("play", () => setIsPlaying(true));
    socket.on("pause", () => setIsPlaying(false));
    socket.on("playlist-updated", (v: Video) => setPlaylist((p) => [...p, v]));

    socket.on("vb-started", (d: any) => { setVbActive(true); setVbController(d.controller); setViewMode("vbrowser"); });
    socket.on("vb-stopped", () => { setVbActive(false); setVbController(null); setViewMode("video"); });
    socket.on("vb-control-changed", ({ controller }: any) => setVbController(controller));
    socket.on("vb-already-active", ({ controller }: any) => { setVbActive(true); setVbController(controller); setViewMode("vbrowser"); });

    return () => {
      socket.off("room-state"); socket.off("member-joined"); socket.off("member-left");
      socket.off("video-changed"); socket.off("play"); socket.off("pause");
      socket.off("playlist-updated"); socket.off("vb-started"); socket.off("vb-stopped");
      socket.off("vb-control-changed"); socket.off("vb-already-active");
    };
  }, [joined, roomId, nickname]);

  useEffect(() => {
    fetch(`/api/rooms/${roomId}`).then((r) => r.json()).then((d) => {
      if (d.name) setRoomName(d.name);
      if (d.currentVideo) {
        setVideoSource(d.currentVideo.startsWith("http")
          ? { type: "direct", url: d.currentVideo }
          : { type: "youtube", videoId: d.currentVideo });
      }
    }).catch(() => {});
  }, [roomId]);

  const handleJoin = () => {
    if (!nickname.trim()) return;
    localStorage.setItem("w2g_nickname", nickname.trim());
    setJoined(true);
  };

  const emitVideoChange = (videoId: string, title: string, _thumb?: string) => {
    setVideoSource(videoId.startsWith("http") ? { type: "direct", url: videoId } : { type: "youtube", videoId });
    setVideoTitle(title);
    setIsPlaying(true);
    setActivePanel(null);
    socketRef.current?.emit("play-video", { roomId, videoId, title, thumbnail: _thumb || "" });
  };

  const handleVideoSelect = (id: string, title: string, thumb: string) => emitVideoChange(id, title, thumb);
  const handleUrlVideo = (url: string, title: string) => emitVideoChange(url, title);

  const handlePlay = useCallback(() => { setIsPlaying(true); socketRef.current?.emit("sync-play", { roomId, time: 0 }); }, [roomId]);
  const handlePause = useCallback(() => { setIsPlaying(false); socketRef.current?.emit("sync-pause", { roomId, time: 0 }); }, [roomId]);

  const startVBrowser = () => socketRef.current?.emit("vb-start", { roomId });
  const stopVBrowser = () => socketRef.current?.emit("vb-stop", { roomId });
  const isVbController = vbController === socketRef.current?.id;

  const copyInviteLink = () => {
    navigator.clipboard.writeText(window.location.href);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const togglePanel = (panel: MobilePanel) => {
    setActivePanel((prev) => (prev === panel ? null : panel));
  };

  // Join screen
  if (!joined) {
    return (
      <div className="min-h-dvh bg-gray-900 flex items-center justify-center p-4">
        <div className="bg-gray-800 rounded-xl p-5 sm:p-6 w-full max-w-sm space-y-4">
          <h2 className="text-lg sm:text-xl font-bold text-white text-center">Join {roomName || "Room"}</h2>
          <p className="text-gray-400 text-xs sm:text-sm text-center">Pick a nickname to join</p>
          <input type="text" value={nickname} onChange={(e) => setNickname(e.target.value)}
            placeholder="Your nickname" maxLength={20}
            className="w-full px-4 py-2.5 bg-gray-700 text-white rounded-lg border border-gray-600 focus:border-purple-500 focus:outline-none text-base"
            onKeyDown={(e) => e.key === "Enter" && handleJoin()} autoFocus />
          <button onClick={handleJoin}
            className="w-full py-2.5 bg-purple-600 hover:bg-purple-700 text-white font-medium rounded-lg transition-colors text-base">
            Join Room
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-dvh flex flex-col bg-gray-900 text-white overflow-hidden">
      {/* ===== HEADER ===== */}
      <header className="bg-gray-800 border-b border-gray-700 px-2 sm:px-4 py-2 flex items-center gap-1.5 sm:gap-3 shrink-0 z-20">
        <h1 className="text-base sm:text-lg font-bold shrink-0">
          W<span className="text-purple-400 hidden xs:inline">atch</span><span className="text-purple-400">2</span><span className="hidden xs:inline">gether</span>
        </h1>

        <div className="flex-1 min-w-0 hidden sm:block">
          <span className="text-gray-400 text-sm truncate">{roomName || "Room"} &bull; {members.length} member{members.length !== 1 ? "s" : ""}</span>
        </div>
        <span className="text-gray-400 text-xs sm:hidden shrink-0">{members.length}</span>

        {/* Desktop mode switcher */}
        <div className="hidden sm:flex bg-gray-700 rounded-lg p-0.5 mr-1">
          <button onClick={() => { if (!vbActive) setViewMode("video"); }}
            className={`px-2.5 py-1 text-xs rounded-md transition-colors ${viewMode === "video" && !vbActive ? "bg-purple-600 text-white" : "text-gray-400 hover:text-white"}`}>
            Video
          </button>
          <button onClick={() => { if (vbActive) setViewMode("vbrowser"); else startVBrowser(); }}
            className={`px-2.5 py-1 text-xs rounded-md transition-colors ${viewMode === "vbrowser" || vbActive ? "bg-purple-600 text-white" : "text-gray-400 hover:text-white"}`}>
            Browser{vbActive && <span className="ml-1 w-1.5 h-1.5 bg-green-400 rounded-full inline-block" />}
          </button>
        </div>

        {/* Desktop action buttons */}
        <div className="hidden sm:flex items-center gap-1.5">
          {vbActive && <button onClick={stopVBrowser} className="px-2.5 py-1 bg-red-600 hover:bg-red-700 text-xs rounded-lg">Stop</button>}
          {!vbActive && (
            <>
              <button onClick={copyInviteLink} className="px-2.5 py-1 bg-purple-600 hover:bg-purple-700 text-xs rounded-lg">{copied ? "Copied!" : "Invite"}</button>
              <button onClick={() => { setActivePanel(activePanel === "search" ? null : "search"); }} className="px-2.5 py-1 bg-gray-700 hover:bg-gray-600 text-xs rounded-lg">Search</button>
              <button onClick={() => { setActivePanel(activePanel === "url" ? null : "url"); }} className="px-2.5 py-1 bg-gray-700 hover:bg-gray-600 text-xs rounded-lg">URL</button>
            </>
          )}
          <button onClick={() => { setActivePanel(activePanel === "webcam" ? null : "webcam"); }}
            className={`px-2.5 py-1 text-xs rounded-lg ${activePanel === "webcam" ? "bg-red-600 text-white" : "bg-gray-700 hover:bg-gray-600 text-gray-300"}`}>Cam</button>
          <button onClick={() => { setShowDesktopPlaylist(!showDesktopPlaylist); setActivePanel(null); }}
            className={`px-2.5 py-1 text-xs rounded-lg ${showDesktopPlaylist ? "bg-purple-600 text-white" : "bg-gray-700 hover:bg-gray-600 text-gray-300"}`}>Queue</button>
          <button onClick={() => { setShowDesktopMembers(!showDesktopMembers); setActivePanel(null); }}
            className={`px-2.5 py-1 text-xs rounded-lg ${showDesktopMembers ? "bg-purple-600 text-white" : "bg-gray-700 hover:bg-gray-600 text-gray-300"}`}>Members</button>
          <button onClick={() => { setShowDesktopChat(!showDesktopChat); setActivePanel(null); }}
            className={`px-2.5 py-1 text-xs rounded-lg ${showDesktopChat ? "bg-purple-600 text-white" : "bg-gray-700 hover:bg-gray-600 text-gray-300"}`}>Chat</button>
        </div>

        {/* Mobile action buttons */}
        <div className="flex sm:hidden items-center gap-1 ml-auto">
          {vbActive && <button onClick={stopVBrowser} className="p-1.5 bg-red-600 rounded-lg text-xs">✕</button>}
          {!vbActive && <button onClick={copyInviteLink} className="p-1.5 bg-purple-600 rounded-lg text-xs">{copied ? "✓" : "📋"}</button>}
          <button onClick={() => { if (vbActive) setViewMode("vbrowser"); else startVBrowser(); }}
            className={`p-1.5 rounded-lg text-xs ${viewMode === "vbrowser" || vbActive ? "bg-purple-600" : "bg-gray-700"}`}>
            🌐
          </button>
          <button onClick={() => togglePanel("search")} className={`p-1.5 rounded-lg text-xs ${activePanel === "search" ? "bg-purple-600" : "bg-gray-700"}`}>🔍</button>
          <button onClick={() => togglePanel("chat")} className={`p-1.5 rounded-lg text-xs ${activePanel === "chat" ? "bg-purple-600" : "bg-gray-700"}`}>💬</button>
          <button onClick={() => togglePanel("playlist")} className={`p-1.5 rounded-lg text-xs ${activePanel === "playlist" ? "bg-purple-600" : "bg-gray-700"}`}>📋</button>
          <button onClick={() => togglePanel("members")} className={`p-1.5 rounded-lg text-xs ${activePanel === "members" ? "bg-purple-600" : "bg-gray-700"}`}>👥</button>
        </div>
      </header>

      {/* ===== MAIN AREA ===== */}
      <div className="flex-1 flex overflow-hidden min-h-0">
        {/* Desktop: main column */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {/* Desktop panels above video */}
          {activePanel === "search" && (
            <div className="bg-gray-800 border-b border-gray-700 p-3 sm:p-4 shrink-0 hidden sm:block">
              <VideoSearch onSelect={handleVideoSelect} onClose={() => setActivePanel(null)} />
            </div>
          )}
          {activePanel === "url" && (
            <div className="bg-gray-800 border-b border-gray-700 p-3 sm:p-4 shrink-0 hidden sm:block">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-medium text-gray-300">Load Video from URL</h3>
                <button onClick={() => setActivePanel(null)} className="text-gray-500 hover:text-white text-xs">Close</button>
              </div>
              <UrlPlayer onVideoLoaded={handleUrlVideo} />
            </div>
          )}
          {activePanel === "webcam" && (
            <div className="bg-gray-800 border-b border-gray-700 p-3 sm:p-4 shrink-0 hidden sm:block">
              <WebcamPanel roomId={roomId} nickname={nickname} socket={socketRef.current} />
            </div>
          )}

          {/* Video / Browser viewport */}
          <div className="flex-1 bg-black overflow-hidden min-h-0">
            {viewMode === "vbrowser" || vbActive ? (
              <VBrowser roomId={roomId} socket={socketRef.current} isController={isVbController} />
            ) : videoSource ? (
              videoSource.type === "youtube" ? (
                <YouTubePlayer videoId={videoSource.videoId} isPlaying={isPlaying} onPlay={handlePlay} onPause={handlePause} />
              ) : (
                <DirectVideoPlayer videoUrl={videoSource.url} title={videoTitle} isPlaying={isPlaying} onPlay={handlePlay} onPause={handlePause} />
              )
            ) : (
              <div className="h-full flex items-center justify-center text-gray-500 p-4">
                <div className="text-center">
                  <p className="text-lg sm:text-2xl mb-2">No video playing</p>
                  <p className="text-xs sm:text-sm mb-4">Search, paste a URL, or start the Browser</p>
                  <div className="flex gap-2 justify-center flex-wrap">
                    <button onClick={() => setActivePanel("search")} className="px-4 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-lg">Search</button>
                    <button onClick={() => setActivePanel("url")} className="px-4 py-2 bg-gray-700 hover:bg-gray-600 text-white text-sm rounded-lg">URL</button>
                    <button onClick={startVBrowser} className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm rounded-lg">Browser</button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {videoTitle && viewMode === "video" && (
            <div className="bg-gray-800 px-3 sm:px-4 py-1.5 border-t border-gray-700 shrink-0">
              <p className="text-xs sm:text-sm text-gray-300 truncate">{videoTitle}</p>
            </div>
          )}
        </div>

        {/* Desktop side panels */}
        {showDesktopMembers && (
          <div className="w-56 lg:w-64 bg-gray-800 border-l border-gray-700 hidden sm:flex flex-col shrink-0">
            <MemberList members={members} />
          </div>
        )}
        {showDesktopPlaylist && (
          <div className="w-64 lg:w-80 bg-gray-800 border-l border-gray-700 hidden sm:flex flex-col shrink-0">
            <PlaylistPanel playlist={playlist} onPlay={(v) => v.url ? handleUrlVideo(v.url, v.title) : handleVideoSelect(v.id, v.title, v.thumbnail)} />
          </div>
        )}
        {showDesktopChat && (
          <div className="w-64 lg:w-80 bg-gray-800 border-l border-gray-700 hidden sm:flex flex-col shrink-0">
            <Chat roomId={roomId} nickname={nickname} socket={socketRef.current} />
          </div>
        )}
      </div>

      {/* ===== MOBILE BOTTOM SHEET ===== */}
      {activePanel && (
        <div className="sm:hidden fixed inset-0 z-30 flex flex-col">
          <div className="flex-1 bg-black/50" onClick={() => setActivePanel(null)} />
          <div className="bg-gray-800 rounded-t-2xl max-h-[70vh] flex flex-col animate-in slide-in-from-bottom duration-200">
            <div className="flex items-center justify-between px-4 py-2.5 border-b border-gray-700 shrink-0">
              <h3 className="font-semibold text-sm capitalize">{activePanel}</h3>
              <button onClick={() => setActivePanel(null)} className="text-gray-400 hover:text-white p-1">
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto min-h-0">
              {activePanel === "chat" && <Chat roomId={roomId} nickname={nickname} socket={socketRef.current} />}
              {activePanel === "members" && <MemberList members={members} />}
              {activePanel === "playlist" && <PlaylistPanel playlist={playlist} onPlay={(v) => { v.url ? handleUrlVideo(v.url, v.title) : handleVideoSelect(v.id, v.title, v.thumbnail); setActivePanel(null); }} />}
              {activePanel === "search" && (
                <div className="p-3">
                  <VideoSearch onSelect={(id, title, thumb) => { handleVideoSelect(id, title, thumb); setActivePanel(null); }} onClose={() => setActivePanel(null)} />
                </div>
              )}
              {activePanel === "url" && (
                <div className="p-3">
                  <UrlPlayer onVideoLoaded={(url, title) => { handleUrlVideo(url, title); setActivePanel(null); }} />
                </div>
              )}
              {activePanel === "webcam" && (
                <div className="p-3">
                  <WebcamPanel roomId={roomId} nickname={nickname} socket={socketRef.current} />
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
