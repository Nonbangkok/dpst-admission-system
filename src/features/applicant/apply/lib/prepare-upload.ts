/** Longest side, in pixels, of an image after it is shrunk for upload. */
export const MAX_IMAGE_EDGE = 2000;
const JPEG_QUALITY = 0.85;
/** Images at or below this size and within MAX_IMAGE_EDGE are uploaded untouched. */
const KEEP_ORIGINAL_BYTES = 1.5 * 1024 * 1024;

/** Size that fits within `maxEdge` on the longest side, keeping the aspect ratio. Never enlarges. */
export function fitWithin(width: number, height: number, maxEdge: number = MAX_IMAGE_EDGE) {
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** "IMG_1234.HEIC.png" -> "IMG_1234.HEIC.jpg" */
export function toJpegName(name: string): string {
  const base = name.replace(/\.[^./\\]+$/, "");
  return `${base || "image"}.jpg`;
}

async function loadImage(file: File): Promise<CanvasImageSource & { width: number; height: number }> {
  if (typeof createImageBitmap === "function") {
    // Applies the EXIF rotation that phone cameras rely on
    return createImageBitmap(file, { imageOrientation: "from-image" });
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return Object.assign(img, { width: img.naturalWidth, height: img.naturalHeight });
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Shrinks a JPEG/PNG photo to at most MAX_IMAGE_EDGE px and re-encodes it as JPEG so
 * phone photos fit the 5 MB upload limit. PDFs, other files, small images, and images
 * the browser cannot decode are returned unchanged.
 */
export async function prepareUploadFile(file: File): Promise<File> {
  if (file.type !== "image/jpeg" && file.type !== "image/png") return file;

  try {
    const image = await loadImage(file);
    const { width, height } = fitWithin(image.width, image.height);
    if (width === image.width && height === image.height && file.size <= KEEP_ORIGINAL_BYTES) {
      return file;
    }

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    // JPEG has no transparency: put PNGs on white instead of black
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(image, 0, 0, width, height);
    if ("close" in image && typeof image.close === "function") image.close();

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", JPEG_QUALITY)
    );
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], toJpegName(file.name), { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file;
  }
}
