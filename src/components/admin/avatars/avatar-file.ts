"use client";

// A chosen avatar picture, resized in the browser (Users › Projects' Media upload does the same) to at most
// AVATAR_SIDE on its longest side and kept as a WebP data address, so a transparent PNG keeps its
// transparency (a JPEG would fill it black). Prototype only: a real upload would go to IDEEZA's server.

import { AVATAR_SIDE } from "@/lib/admin/avatars";

export function resizeAvatar(file: File, max = AVATAR_SIDE): Promise<string | null> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    const done = (v: string | null) => {
      URL.revokeObjectURL(url);
      resolve(v);
    };
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) return done(null);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      // A browser that can't write WebP gives PNG instead: still a picture with its transparency.
      done(canvas.toDataURL("image/webp", 0.86));
    };
    img.onerror = () => done(null);
    img.src = url;
  });
}
