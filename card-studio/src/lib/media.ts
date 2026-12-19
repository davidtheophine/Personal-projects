// Image loading + canvas helpers (adapted from mockup-studio/src/lib/media.ts).

export function loadImageFile(
  file: File,
): Promise<{ img: HTMLImageElement; url: string; name: string }> {
  const url = URL.createObjectURL(file);
  const img = new Image();
  img.src = url;
  return new Promise((resolve, reject) => {
    img.onload = () => resolve({ img, url, name: file.name });
    img.onerror = () => reject(new Error("Could not load this image file."));
  });
}

/** Build a ready <img> from a URL / data URL (e.g. a persisted photo). */
export function loadImageUrl(url: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = url;
  return new Promise((resolve, reject) => {
    if (img.complete && img.naturalWidth > 0) return resolve(img);
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Could not load image."));
  });
}

/** Respect iPhone EXIF orientation when possible. Falls back to a plain <img>. */
export async function loadOrientedBitmap(
  file: File,
): Promise<ImageBitmap | HTMLImageElement> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      /* fall through to <img> */
    }
  }
  const { img } = await loadImageFile(file);
  return img;
}

/** Downscale a source image to a max long-edge, returning a JPEG/PNG data URL. */
export function downscaleToDataURL(
  source: CanvasImageSource & { width: number; height: number },
  maxDim = 1024,
  mime: "image/jpeg" | "image/png" = "image/jpeg",
  quality = 0.85,
): string {
  const sw = source.width;
  const sh = source.height;
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;
  ctx.drawImage(source, 0, 0, w, h);
  return canvas.toDataURL(mime, quality);
}

/** Download a Blob as a file (mockup-studio's export pattern). */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
