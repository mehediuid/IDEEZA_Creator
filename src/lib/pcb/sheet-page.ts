// The schematic sheet's page sizes in canvas units (landscape), as schem-canvas.tsx draws the sheet from (60, 60).
// A4 ≈ 920×640 was the original hardcoded value; other sizes scale proportionally. zoomFit reads them too, so a
// fitted schematic shows its whole sheet, as a fitted board shows its whole board.
export const SHEET_PAGES: Record<string, { w: number; h: number }> = {
  A0: { w: 1840, h: 1280 },
  A1: { w: 1480, h: 1040 },
  A2: { w: 1160, h: 820 },
  A3: { w: 1040, h: 720 },
  A4: { w: 920, h: 640 },
  A5: { w: 740, h: 520 },
  Letter: { w: 920, h: 700 },
  Legal: { w: 920, h: 1180 },
  Tabloid: { w: 1180, h: 720 },
};

export const sheetPageOf = (size: string): { w: number; h: number } => SHEET_PAGES[size] ?? SHEET_PAGES.A4;
