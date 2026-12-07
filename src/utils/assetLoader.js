// assetLoader.js
// Small helper for preloading images before the game starts. Keeping this
// isolated means main.js just awaits one call instead of juggling promises.

export function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

// Loads a map of { key: path } and resolves to { key: Image }.
export async function loadImages(sources) {
  const entries = Object.entries(sources);
  const loaded = await Promise.all(entries.map(([, path]) => loadImage(path)));
  const result = {};
  entries.forEach(([key], i) => {
    result[key] = loaded[i];
  });
  return result;
}

// Loads a custom font (e.g. a .ttf) and registers it with the document so
// canvas fillText() can reference it by name. Must resolve before any code
// tries to draw text in that font, or the browser silently falls back to
// a default font for that first frame.
export async function loadFont(name, path) {
  const font = new FontFace(name, `url(${path})`);
  const loaded = await font.load();
  document.fonts.add(loaded);
  return loaded;
}





