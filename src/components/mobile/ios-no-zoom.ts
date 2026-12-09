"use client";

// iPhone Safari zooms the page into any text field whose text is under 16 px when it is tapped, and leaves it zoomed.
// The phone app's fields read at the type scale's 14 (owner 2026-12-09), so on iOS the viewport gets maximum-scale=1:
// Safari then stops zooming into a field, and since iOS 10 it ignores that limit for the person's own pinch, so zooming
// with two fingers still works. Other phones never zoom into a field, so their viewport is left as it is.

import * as React from "react";

export function isIOS(ua: string, maxTouchPoints = 0): boolean {
  // iPadOS reports a Mac: a Mac with a touch screen is an iPad.
  return /\b(iPhone|iPad|iPod)\b/.test(ua) || (/\bMacintosh\b/.test(ua) && maxTouchPoints > 1);
}

export function noZoomContent(content: string): string {
  const parts = content
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && !/^maximum-scale\s*=/i.test(s));
  return [...parts, "maximum-scale=1"].join(", ");
}

export function useIOSNoZoom(): void {
  React.useEffect(() => {
    if (!isIOS(navigator.userAgent, navigator.maxTouchPoints)) return;
    const meta = document.querySelector<HTMLMetaElement>('meta[name="viewport"]');
    if (!meta) return;
    const before = meta.content;
    meta.content = noZoomContent(before);
    return () => {
      meta.content = before;
    };
  }, []);
}
