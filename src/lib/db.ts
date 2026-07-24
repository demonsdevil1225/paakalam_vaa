import fs from "fs/promises";
import path from "path";
import { v4 as uuidv4 } from "uuid";

const DATA_DIR = path.join(process.cwd(), "data");

async function ensureDataDir() {
  try {
    await fs.access(DATA_DIR);
  } catch {
    await fs.mkdir(DATA_DIR, { recursive: true });
  }
}

async function readCollection(name: string): Promise<any[]> {
  await ensureDataDir();
  const filePath = path.join(DATA_DIR, `${name}.json`);
  try {
    const data = await fs.readFile(filePath, "utf-8");
    return JSON.parse(data);
  } catch {
    return [];
  }
}

async function writeCollection(name: string, data: any[]): Promise<void> {
  await ensureDataDir();
  const filePath = path.join(DATA_DIR, `${name}.json`);
  await fs.writeFile(filePath, JSON.stringify(data, null, 2));
}

function matchesWhere(item: any, where: any): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, value]) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      if ("contains" in value) {
        return String(item[key]).toLowerCase().includes(String(value.contains).toLowerCase());
      }
      if ("equals" in value) {
        return item[key] === value.equals;
      }
    }
    return item[key] === value;
  });
}

export const db = {
  user: {
    async findUnique({ where }: { where: { email?: string; id?: string } }) {
      const users = await readCollection("users");
      return users.find((u) => {
        if (where.email) return u.email === where.email;
        if (where.id) return u.id === where.id;
        return false;
      }) || null;
    },
    async create({ data }: { data: any }) {
      const users = await readCollection("users");
      const user = { id: uuidv4(), ...data, createdAt: new Date().toISOString() };
      users.push(user);
      await writeCollection("users", users);
      return user;
    },
  },

  room: {
    async create({ data, include }: { data: any; include?: any }) {
      const rooms = await readCollection("rooms");
      const members = await readCollection("room-members");
      const permissions = await readCollection("room-permissions");

      const room: any = {
        id: uuidv4(),
        name: data.name,
        accessKey: data.accessKey,
        ownerId: data.ownerId,
        currentVideo: null,
        currentTime: 0,
        isPlaying: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      rooms.push(room);
      await writeCollection("rooms", rooms);

      if (data.members?.create) {
        const memberData = Array.isArray(data.members.create) ? data.members.create : [data.members.create];
        for (const m of memberData) {
          const member = {
            id: uuidv4(),
            roomId: room.id,
            userId: m.userId,
            nickname: m.nickname,
            isMod: m.isMod || false,
            joinedAt: new Date().toISOString(),
          };
          members.push(member);
        }
        await writeCollection("room-members", members);
      }

      if (data.permissions?.create) {
        const perm = {
          id: uuidv4(),
          roomId: room.id,
          chat: "all",
          webcam: "all",
          player: "all",
          playlists: "all",
          colors: "all",
        };
        permissions.push(perm);
        await writeCollection("room-permissions", permissions);
      }

      if (include?.members) {
        room.members = members.filter((m) => m.roomId === room.id);
      }
      return room;
    },

    async findMany({ include, orderBy, take }: { include?: any; orderBy?: any; take?: number } = {}) {
      const rooms = await readCollection("rooms");
      const members = await readCollection("room-members");

      let result: any[] = [...rooms];

      if (orderBy?.createdAt === "desc") {
        result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      }

      if (take) {
        result = result.slice(0, take);
      }

      if (include?.members) {
        result = result.map((room) => ({
          ...room,
          members: members.filter((m) => m.roomId === room.id),
        }));
      }

      return result;
    },

    async findUnique({ where, include }: { where: { accessKey?: string; id?: string }; include?: any }) {
      const rooms = await readCollection("rooms");
      const room = rooms.find((r) => {
        if (where.accessKey) return r.accessKey === where.accessKey;
        if (where.id) return r.id === where.id;
        return false;
      });

      if (!room) return null;

      const members = await readCollection("room-members");
      const permissions = await readCollection("room-permissions");
      const playlists = await readCollection("room-playlists");
      const userPlaylists = await readCollection("playlists");
      const playlistVideos = await readCollection("playlist-videos");

      const result = { ...room };

      if (include?.members) {
        result.members = members.filter((m) => m.roomId === room.id);
      }

      if (include?.permissions) {
        result.permissions = permissions.find((p) => p.roomId === room.id) || null;
      }

      if (include?.playlists) {
        const roomPlaylists = playlists.filter((rp) => rp.roomId === room.id);
        result.playlists = roomPlaylists.map((rp) => ({
          ...rp,
          playlist: {
            ...userPlaylists.find((p) => p.id === rp.playlistId),
            videos: playlistVideos.filter((v) => v.playlistId === rp.playlistId),
          },
        }));
      }

      return result;
    },

    async update({ where, data }: { where: { accessKey?: string; id?: string }; data: any }) {
      const rooms = await readCollection("rooms");
      const index = rooms.findIndex((r) => {
        if (where.accessKey) return r.accessKey === where.accessKey;
        if (where.id) return r.id === where.id;
        return false;
      });

      if (index === -1) throw new Error("Room not found");

      rooms[index] = { ...rooms[index], ...data, updatedAt: new Date().toISOString() };
      await writeCollection("rooms", rooms);
      return rooms[index];
    },
  },

  roomMember: {
    async findUnique({ where }: { where: { userId_roomId?: { userId: string; roomId: string } } }) {
      const members = await readCollection("room-members");
      if (where.userId_roomId) {
        const { userId, roomId } = where.userId_roomId;
        return members.find(
          (m) => m.userId === userId && m.roomId === roomId
        ) || null;
      }
      return null;
    },
    async create({ data }: { data: any }) {
      const members = await readCollection("room-members");
      const member = {
        id: uuidv4(),
        roomId: data.roomId,
        userId: data.userId,
        nickname: data.nickname,
        isMod: data.isMod || false,
        joinedAt: new Date().toISOString(),
      };
      members.push(member);
      await writeCollection("room-members", members);
      return member;
    },
  },

  playlist: {
    async findMany({ where, include, take }: { where?: any; include?: any; take?: number }) {
      const playlists = await readCollection("playlists");
      const videos = await readCollection("playlist-videos");

      let result = [...playlists];

      if (where?.videos?.some?.title?.contains) {
        const query = where.videos.some.title.contains.toLowerCase();
        result = result.filter((p) => {
          const playlistVideos = videos.filter((v) => v.playlistId === p.id);
          return playlistVideos.some((v) => v.title.toLowerCase().includes(query));
        });
      }

      if (take) {
        result = result.slice(0, take);
      }

      if (include?.videos) {
        result = result.map((p) => ({
          ...p,
          videos: videos.filter((v) => v.playlistId === p.id),
        }));
      }

      return result;
    },
  },
};
