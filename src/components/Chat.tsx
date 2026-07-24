"use client";

import { useState, useEffect, useRef } from "react";

interface Message {
  id: string;
  content: string;
  senderName: string;
  senderId: string;
  createdAt: string;
}

interface ChatProps {
  roomId: string;
  nickname: string;
  socket: any;
}

export default function Chat({ roomId, nickname, socket }: ChatProps) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!socket) return;
    socket.on("new-message", (msg: Message) => {
      setMessages((prev) => [...prev, msg]);
    });
    return () => { socket.off("new-message"); };
  }, [socket]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const sendMessage = () => {
    if (!input.trim() || !socket) return;
    socket.emit("chat-message", {
      roomId,
      message: input.trim(),
      senderName: nickname,
      senderId: socket.id,
    });
    setInput("");
  };

  return (
    <div className="flex flex-col h-full">
      <div className="p-3 border-b border-gray-700 shrink-0">
        <h3 className="font-semibold text-sm">Chat</h3>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2 min-h-0">
        {messages.length === 0 && (
          <p className="text-gray-500 text-xs text-center py-4">No messages yet</p>
        )}
        {messages.map((msg) => (
          <div key={msg.id} className="text-sm">
            <div className="flex items-baseline gap-1.5 flex-wrap">
              <span className="font-semibold text-purple-400 text-xs sm:text-sm">{msg.senderName}</span>
              <span className="text-gray-500 text-[10px]">
                {new Date(msg.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </span>
            </div>
            <p className="text-gray-300 break-words text-xs sm:text-sm">{msg.content}</p>
          </div>
        ))}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-2 sm:p-3 border-t border-gray-700 shrink-0">
        <div className="flex gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendMessage()}
            placeholder="Type a message..."
            className="flex-1 px-3 py-2 bg-gray-700 text-white text-sm rounded-lg border border-gray-600 focus:border-purple-500 focus:outline-none min-w-0"
          />
          <button
            onClick={sendMessage}
            className="px-3 py-2 bg-purple-600 hover:bg-purple-700 text-white text-sm rounded-lg transition-colors shrink-0"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}
