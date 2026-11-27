/** Shrinks a photo to fit the free database: max 1080 px on the long side, JPEG, under ~700 KB. */
export async function compressImage(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    let max = 1080, q = 0.72, out = "";
    for (let attempt = 0; attempt < 5; attempt++) {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
      const c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      out = c.toDataURL("image/jpeg", q);
      if (out.length < 700_000) return out;
      max = Math.round(max * 0.8); q -= 0.08;
    }
    return out;
  } finally { URL.revokeObjectURL(url); }
}
