const { createServer } = require("http");
const { Server } = require("socket.io");
const next = require("next");
const { VBrowserManager } = require("./lib/vbrowser");

const dev = process.env.NODE_ENV !== "production";
const hostname = "localhost";
const port = parseInt(process.env.PORT || "3000", 10);

const app = next({ dev, hostname, port });
const handle = app.getRequestHandler();

const rooms = new Map();
const vbManager = new VBrowserManager();

function getRoomState(roomId) {
  if (!rooms.has(roomId)) {
    rooms.set(roomId, {
      currentVideo: null,
      currentTime: 0,
      isPlaying: false,
      members: new Map(),
      vbrowserActive: false,
      vbrowserController: null,
    });
  }
  return rooms.get(roomId);
}

app.prepare().then(() => {
  const httpServer = createServer((req, res) => handle(req, res));
  const io = new Server(httpServer, {
    cors: { origin: "*", methods: ["GET", "POST"] },
    path: "/api/socketio",
    transports: ["websocket", "polling"],
    allowUpgrades: true,
  });

  io.on("connection", (socket) => {
    console.log("User connected:", socket.id);

    socket.on("join-room", ({ roomId, nickname, userId }) => {
      socket.join(roomId);
      const room = getRoomState(roomId);
      room.members.set(socket.id, { nickname, userId, socketId: socket.id });

      socket.data.roomId = roomId;
      socket.data.nickname = nickname;
      socket.data.userId = userId;

      socket.emit("room-state", {
        currentVideo: room.currentVideo,
        currentTime: room.currentTime,
        isPlaying: room.isPlaying,
        members: Array.from(room.members.values()),
        vbrowserActive: room.vbrowserActive,
        vbrowserController: room.vbrowserController,
      });

      socket.to(roomId).emit("member-joined", {
        nickname,
        userId,
        members: Array.from(room.members.values()),
      });
    });

    // Video sync events
    socket.on("play-video", ({ roomId, videoId, title, thumbnail }) => {
      const room = getRoomState(roomId);
      room.currentVideo = videoId;
      room.currentTime = 0;
      room.isPlaying = true;
      io.to(roomId).emit("video-changed", { videoId, title, thumbnail });
    });

    socket.on("sync-play", ({ roomId, time }) => {
      const room = getRoomState(roomId);
      room.isPlaying = true;
      room.currentTime = time;
      socket.to(roomId).emit("play", { time });
    });

    socket.on("sync-pause", ({ roomId, time }) => {
      const room = getRoomState(roomId);
      room.isPlaying = false;
      room.currentTime = time;
      socket.to(roomId).emit("pause", { time });
    });

    socket.on("sync-seek", ({ roomId, time }) => {
      const room = getRoomState(roomId);
      room.currentTime = time;
      socket.to(roomId).emit("seek", { time });
    });

    // Chat events
    socket.on("chat-message", ({ roomId, message, senderName, senderId }) => {
      io.to(roomId).emit("new-message", {
        id: Date.now().toString(),
        content: message,
        senderName,
        senderId,
        createdAt: new Date().toISOString(),
      });
    });

    // Playlist events
    socket.on("add-to-playlist", ({ roomId, video }) => {
      io.to(roomId).emit("playlist-updated", video);
    });

    // vBrowser events
    socket.on("vb-start", async ({ roomId }) => {
      const room = getRoomState(roomId);
      if (room.vbrowserActive) {
        socket.emit("vb-already-active", {
          controller: room.vbrowserController,
        });
        return;
      }

      room.vbrowserActive = true;
      room.vbrowserController = socket.id;

      try {
        await vbManager.createBrowser(roomId);
        vbManager.startStreaming(roomId, io);

        const url = await vbManager.getUrl(roomId);
        const title = await vbManager.getTitle(roomId);

        io.to(roomId).emit("vb-started", {
          controller: socket.id,
          nickname: socket.data.nickname,
          url,
          title,
        });
      } catch (err) {
        console.error("Failed to start vBrowser:", err);
        room.vbrowserActive = false;
        room.vbrowserController = null;
        socket.emit("vb-error", { error: "Failed to start browser" });
      }
    });

    socket.on("vb-stop", async ({ roomId }) => {
      const room = getRoomState(roomId);
      if (room.vbrowserController !== socket.id) return;

      room.vbrowserActive = false;
      room.vbrowserController = null;

      vbManager.stopStreaming(roomId);
      await vbManager.closeBrowser(roomId);

      io.to(roomId).emit("vb-stopped");
    });

    socket.on("vb-navigate", async ({ roomId, url }) => {
      const room = getRoomState(roomId);
      if (room.vbrowserController !== socket.id) return;

      const newUrl = await vbManager.navigate(roomId, url);
      const title = await vbManager.getTitle(roomId);

      io.to(roomId).emit("vb-navigated", { url: newUrl, title });
    });

    socket.on("vb-mouse", ({ roomId, event }) => {
      const room = getRoomState(roomId);
      if (room.vbrowserController !== socket.id) return;

      vbManager.handleMouse(roomId, event);

      if (event.type === "move" || event.type === "click" || event.type === "mousedown" || event.type === "mouseup") {
        socket.to(roomId).emit("vb-cursor", {
          x: event.x,
          y: event.y,
          nickname: socket.data.nickname,
        });
      }
    });

    socket.on("vb-keyboard", ({ roomId, event }) => {
      const room = getRoomState(roomId);
      if (room.vbrowserController !== socket.id) return;

      vbManager.handleKeyboard(roomId, event);
    });

    socket.on("vb-give-control", ({ roomId, targetSocketId }) => {
      const room = getRoomState(roomId);
      if (room.vbrowserController !== socket.id) return;

      room.vbrowserController = targetSocketId;
      io.to(roomId).emit("vb-control-changed", {
        controller: targetSocketId,
      });
    });

    socket.on("vb-sync-url", async ({ roomId }) => {
      const url = await vbManager.getUrl(roomId);
      const title = await vbManager.getTitle(roomId);
      socket.emit("vb-navigated", { url, title });
    });

    // Webcam events
    socket.on("start-webcam", ({ roomId, nickname }) => {
      socket.to(roomId).emit("webcam-started", { socketId: socket.id, nickname });
    });

    socket.on("webrtc-offer", ({ to, offer }) => {
      io.to(to).emit("webrtc-offer", { from: socket.id, offer });
    });

    socket.on("webrtc-answer", ({ to, answer }) => {
      io.to(to).emit("webrtc-answer", { from: socket.id, answer });
    });

    socket.on("webrtc-ice-candidate", ({ to, candidate }) => {
      io.to(to).emit("webrtc-ice-candidate", { from: socket.id, candidate });
    });

    socket.on("disconnect", async () => {
      const roomId = socket.data.roomId;
      if (roomId && rooms.has(roomId)) {
        const room = rooms.get(roomId);
        const member = room.members.get(socket.id);
        room.members.delete(socket.id);

        if (room.vbrowserController === socket.id) {
          if (room.members.size > 0) {
            const nextController = room.members.keys().next().value;
            room.vbrowserController = nextController;
            io.to(roomId).emit("vb-control-changed", {
              controller: nextController,
            });
          } else {
            room.vbrowserActive = false;
            room.vbrowserController = null;
            vbManager.stopStreaming(roomId);
            await vbManager.closeBrowser(roomId);
          }
        }

        if (room.members.size === 0) {
          vbManager.stopStreaming(roomId);
          await vbManager.closeBrowser(roomId);
          rooms.delete(roomId);
        } else {
          io.to(roomId).emit("member-left", {
            nickname: member?.nickname,
            socketId: socket.id,
            members: Array.from(room.members.values()),
          });
        }
      }
      console.log("User disconnected:", socket.id);
    });
  });

  httpServer.listen(port, () => {
    console.log(`> Ready on http://${hostname}:${port}`);
  });
});
