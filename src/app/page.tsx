"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function Home() {
  const router = useRouter();
  const [nickname, setNickname] = useState("");
  const [roomName, setRoomName] = useState("");
  const [joinKey, setJoinKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const createRoom = async () => {
    setError("");
    if (!nickname.trim()) {
      setError("Please enter a nickname");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/rooms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: roomName || `${nickname}'s Room`,
          nickname: nickname.trim(),
        }),
      });
      const data = await res.json();
      if (data.accessKey) {
        localStorage.setItem("w2g_nickname", nickname.trim());
        router.push(`/room/${data.accessKey}`);
      } else {
        setError(data.error || "Failed to create room");
      }
    } catch (e: any) {
      setError("Network error: " + (e.message || "check connection"));
    }
    setLoading(false);
  };

  const joinRoom = () => {
    setError("");
    if (!nickname.trim()) {
      setError("Please enter a nickname");
      return;
    }
    if (!joinKey.trim()) {
      setError("Please enter a room code");
      return;
    }
    localStorage.setItem("w2g_nickname", nickname.trim());
    router.push(`/room/${joinKey.trim()}`);
  };

  return (
    <div className="min-h-dvh bg-gradient-to-br from-gray-900 via-purple-900 to-gray-900 flex items-center justify-center p-4 sm:p-6">
      <div className="w-full max-w-sm space-y-6 sm:space-y-8">
        <div className="text-center">
          <h1 className="text-3xl sm:text-4xl font-bold text-white mb-2">
            Watch<span className="text-purple-400">Together</span>
          </h1>
          <p className="text-gray-400 text-sm sm:text-base">Watch videos with friends in sync</p>
        </div>

        <div className="bg-gray-800/80 backdrop-blur rounded-xl p-5 sm:p-6 shadow-2xl space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Your Nickname</label>
            <input
              type="text"
              value={nickname}
              onChange={(e) => setNickname(e.target.value)}
              placeholder="Enter your nickname"
              className="w-full px-4 py-3 bg-gray-700 text-white rounded-lg border border-gray-600 focus:border-purple-500 focus:outline-none text-base"
              maxLength={20}
              autoComplete="off"
            />
          </div>

          {error && (
            <div className="bg-red-900/50 border border-red-700 rounded-lg px-3 py-2">
              <p className="text-red-300 text-sm">{error}</p>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Create a Room</label>
            <input
              type="text"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              placeholder="Room name (optional)"
              className="w-full px-4 py-3 bg-gray-700 text-white rounded-lg border border-gray-600 focus:border-purple-500 focus:outline-none mb-3 text-base"
              autoComplete="off"
            />
            <button
              onClick={createRoom}
              disabled={loading}
              className="w-full py-3 bg-purple-600 hover:bg-purple-700 active:bg-purple-800 disabled:opacity-50 text-white font-medium rounded-lg transition-colors text-base min-h-[48px]"
            >
              {loading ? "Creating..." : "Create Room"}
            </button>
          </div>

          <hr className="border-gray-700" />

          <div>
            <label className="block text-sm font-medium text-gray-300 mb-1">Join a Room</label>
            <input
              type="text"
              value={joinKey}
              onChange={(e) => setJoinKey(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && joinRoom()}
              placeholder="Enter room code"
              className="w-full px-4 py-3 bg-gray-700 text-white rounded-lg border border-gray-600 focus:border-purple-500 focus:outline-none mb-3 text-base"
              autoComplete="off"
            />
            <button
              onClick={joinRoom}
              className="w-full py-3 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-medium rounded-lg transition-colors text-base min-h-[48px]"
            >
              Join Room
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
