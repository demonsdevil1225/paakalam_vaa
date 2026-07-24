"use client";

import { useEffect, useRef, useState } from "react";

interface WebcamPanelProps {
  roomId: string;
  nickname: string;
  socket: any;
}

export default function WebcamPanel({ roomId, nickname, socket }: WebcamPanelProps) {
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [active, setActive] = useState(false);

  const startWebcam = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      setStream(mediaStream);
      setActive(true);
      if (localVideoRef.current) localVideoRef.current.srcObject = mediaStream;
      if (socket) socket.emit("start-webcam", { roomId, nickname });
    } catch {
      console.error("Failed to access webcam");
    }
  };

  const stopWebcam = () => {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
    setActive(false);
  };

  useEffect(() => () => { stream?.getTracks().forEach((t) => t.stop()); }, [stream]);

  return (
    <div className="flex items-center gap-3 flex-wrap">
      <video ref={localVideoRef} autoPlay muted playsInline
        className="w-32 h-24 sm:w-48 sm:h-36 bg-gray-900 rounded-lg object-cover" />
      <div className="space-y-2">
        <button onClick={active ? stopWebcam : startWebcam}
          className={`px-4 py-2 text-sm rounded-lg transition-colors ${active ? "bg-red-600 hover:bg-red-700" : "bg-purple-600 hover:bg-purple-700"} text-white`}>
          {active ? "Stop" : "Start Webcam"}
        </button>
        <p className="text-[10px] sm:text-xs text-gray-400">{active ? "Webcam active" : "Click to start"}</p>
      </div>
    </div>
  );
}
