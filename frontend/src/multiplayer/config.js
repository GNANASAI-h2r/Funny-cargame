// ─────────────────────────────────────────────────────────────
//  MULTIPLAYER SERVER ADDRESS  ✏️
//  The game finds the server like this:
//   1. ?server=https://... in the page address (handy for testing)
//   2. If the game is opened FROM the Node server itself (e.g. your Render URL or
//      http://localhost:3000), it uses that same address automatically.
//   3. On static hosts (GitHub Pages, itch.io, a double-clicked file) it uses
//      DEFAULT_SERVER below – paste your deployed server address there.
// ─────────────────────────────────────────────────────────────
export const DEFAULT_SERVER = '';

const STATIC_HOSTS = /(github\.io|itch\.io|itch\.zone|netlify\.app|claude\.ai|claudeusercontent\.com|claude\.site)$/i;

export function resolveServerURL() {
  const q = new URLSearchParams(location.search).get('server');
  if (q) return q;
  const { protocol, hostname, port, origin } = location;
  if (protocol === 'http:' || protocol === 'https:') {
    if (!STATIC_HOSTS.test(hostname)) {
      // Vite dev server (npm run dev) → local backend on port 3000
      if (port === '5173') return `${protocol}//${hostname}:3000`;
      return origin; // the backend serves the game, so it is right here
    }
  }
  return DEFAULT_SERVER;
}
