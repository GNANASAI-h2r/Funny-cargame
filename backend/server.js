// CSE H INFINITE RUSH – multiplayer server
//   • Socket.IO: online players, invites, rooms (max 50), race sync, results
//   • Express: serves the built game (frontend/dist) so ONE address = game + multiplayer
//
//   Run locally:   cd backend && npm install && npm start   →  http://localhost:3000
import express from 'express';
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import { PlayerRegistry } from './players/PlayerRegistry.js';
import { RoomManager } from './rooms/RoomManager.js';
import { attachHandlers } from './multiplayer/handlers.js';

const PORT = Number(process.env.PORT) || 3000;
// Which websites may connect (comma separated). Default: any – fine for a class game.
const ORIGINS = process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim()) : '*';

const here = dirname(fileURLToPath(import.meta.url));
const app = express();
const http = createServer(app);
const io = new Server(http, {
  cors: { origin: ORIGINS },
  pingInterval: 10000,
  pingTimeout: 8000,
  maxHttpBufferSize: 1e5, // messages are tiny; refuse anything big
});

const players = new PlayerRegistry();
const rooms = new RoomManager(io, players);
attachHandlers(io, players, rooms);

app.get('/health', (_req, res) => {
  res.json({ ok: true, game: 'CSE H Infinite Rush', players: players.count(), rooms: rooms.count(), uptime: Math.round(process.uptime()) });
});

const dist = join(here, '..', 'frontend', 'dist');
if (existsSync(dist)) {
  app.use(express.static(dist));
} else {
  app.get('/', (_req, res) =>
    res.type('text').send('CSE H Infinite Rush server is running.\nBuild the game first (cd frontend && npm run build) to play it from this address.')
  );
}

http.listen(PORT, () => {
  console.log(`🏁 CSE H Infinite Rush server → http://localhost:${PORT}`);
  console.log(existsSync(dist) ? '   serving the game from frontend/dist' : '   (frontend/dist not built – multiplayer API only)');
});
