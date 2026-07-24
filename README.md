# WatchTogether

A Watch2Gether-style social video watching platform with real-time sync, chat, playlists, webcam, and a server-side virtual browser (vBrowser).

## Tech Stack

- **Frontend:** Next.js 16, React 19, Tailwind CSS 4, Socket.IO Client
- **Backend:** Node.js custom server, Socket.IO, Prisma 5, SQLite
- **Browser:** Playwright (headless Chromium), Xvfb, PulseAudio, ffmpeg

## Features

- **Real-time video sync** — YouTube, direct URL, and vBrowser playback synced across all room members
- **YouTube search** — Search and play YouTube videos directly in the room (via innertube API)
- **URL video extraction** — Paste any video URL to extract and play it server-side
- **vBrowser** — Server-side virtual browser rendered to all clients via canvas frames
- **Live chat** — Real-time messaging per room
- **Webcam** — Peer-to-peer webcam sharing
- **Playlists** — Shared playlists per room with drag-to-reorder
- **Cursor overlay** — See other users' cursors with name tags on the vBrowser
- **Touch support** — Tap, long-press, and swipe gestures for mobile vBrowser control
- **Responsive UI** — Mobile bottom sheets, compact headers, and touch-friendly targets

## Getting Started

### Prerequisites

- Node.js 18+
- npm or yarn

For vBrowser support (optional):
- Xvfb (`sudo apt install xvfb`)
- PulseAudio (`sudo apt install pulseaudio`)
- ffmpeg (`sudo apt install ffmpeg`)
- Chromium (`npx playwright install chromium`)

### Install

```bash
npm install
npx prisma generate
```

### Run

```bash
npm run dev
```

The app starts on `http://localhost:3000`.

### Build & Production

```bash
npm run build
npm start
```

## Project Structure

```
watchtogether/
├── server.js                  # Custom Node.js server (Socket.IO + Next.js)
├── lib/vbrowser.js            # Playwright + Xvfb + PulseAudio + ffmpeg browser manager
├── prisma/schema.prisma       # Database schema (SQLite)
├── src/
│   ├── app/
│   │   ├── page.tsx           # Home page (create/join room)
│   │   ├── room/[id]/page.tsx # Room page (video/vBrowser modes)
│   │   └── api/
│   │       ├── rooms/         # Room CRUD + join
│   │       ├── youtube/       # YouTube search (innertube)
│   │       ├── extract-video/ # Server-side video URL extraction
│   │       └── video-proxy/   # Video proxy with Referer injection
│   ├── components/
│   │   ├── VBrowser.tsx       # Virtual browser (canvas + cursor + audio)
│   │   ├── YouTubePlayer.tsx  # YouTube iframe embed
│   │   ├── DirectVideoPlayer.tsx # HTML5 video for extracted URLs
│   │   ├── VideoSearch.tsx    # YouTube search UI
│   │   ├── UrlPlayer.tsx      # Paste URL to play
│   │   ├── Chat.tsx           # Real-time chat
│   │   ├── WebcamPanel.tsx    # Webcam sharing
│   │   ├── PlaylistPanel.tsx  # Shared playlists
│   │   └── MemberList.tsx     # Room member list
│   └── lib/
│       ├── prisma.ts          # Prisma client singleton
│       └── socket.ts          # Socket.IO client
```

## Socket.IO Events

| Event | Direction | Description |
|-------|-----------|-------------|
| `join-room` | Client → Server | Join a room by access key |
| `video-change` | Client → Server | Change the current video |
| `video-sync` | Server → Client | Sync video state (play/pause/seek) |
| `chat-message` | Client → Server | Send a chat message |
| `chat-message` | Server → Client | Receive a chat message |
| `cursor-move` | Client → Server | Broadcast cursor position |
| `vbrowser-frame` | Server → Client | Receive browser frame |
| `vbrowser-input` | Client → Server | Send input to virtual browser |

## Environment Variables

```
DATABASE_URL="file:./dev.db"
```

## Access via ngrok

```bash
ngrok http 3000
```

Then open the ngrok URL on your phone. The app uses `allowedDevOrigins` for cross-origin dev resource access.

## License

MIT
