// Image paths → URLs. In the single-file build, images are embedded in
// window.GAME_INLINE_IMAGES so the game works as one HTML file.
/** Escape text before putting it inside HTML (player names come from other people online). */
export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}

export function imageURL(path) {
  if (!path) return '';
  const inl = window.GAME_INLINE_IMAGES;
  if (inl && inl[path]) return inl[path];
  return import.meta.env.BASE_URL + path;
}

export function preloadImages(paths, onProgress) {
  let done = 0;
  return Promise.all(
    paths.map(
      (p) =>
        new Promise((res) => {
          const img = new Image();
          img.onload = img.onerror = () => {
            done++;
            onProgress && onProgress(done / paths.length);
            res();
          };
          img.src = imageURL(p);
        })
    )
  );
}
