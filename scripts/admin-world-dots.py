#!/usr/bin/env python3
"""Make src/lib/admin/world-dots.ts: the Super Admin's dot map (Users › User Analytics › User Demography).

Run once, with the path of Natural Earth's 1:110m "Admin 0 – Countries" GeoJSON (public domain,
https://www.naturalearthdata.com, file ne_110m_admin_0_countries.geojson):

    python3 -I scripts/admin-world-dots.py <path to ne_110m_admin_0_countries.geojson>

The world is a grid of 2.5° cells, longitude -180 to 180 and latitude 82.5 to -55 (no Antarctica). A
cell whose centre lies in a country carries that country's ISO 3166 alpha-2 code; sea is "--". A
country too small to hold a cell centre (Singapore is not in the 1:110m file at all) gets the cell at
its own place, so every country in the sample list has a dot to light.
"""

import json
import sys

STEP = 2.5
TOP = 82.5
BOTTOM = -55.0
COLS = int(360 / STEP)
ROWS = int((TOP - BOTTOM) / STEP)

# Countries the sample figures name that the grid may miss: their place (lon, lat).
PLACES = {"SG": (103.8, 1.35, "Singapore")}


def inside(lon, lat, ring):
    hit = False
    j = len(ring) - 1
    for i in range(len(ring)):
        xi, yi = ring[i][0], ring[i][1]
        xj, yj = ring[j][0], ring[j][1]
        if (yi > lat) != (yj > lat) and lon < (xj - xi) * (lat - yi) / (yj - yi) + xi:
            hit = not hit
        j = i
    return hit


def polygons(geometry):
    if geometry["type"] == "Polygon":
        return [geometry["coordinates"]]
    return geometry["coordinates"]


def in_polygon(lon, lat, poly):
    return inside(lon, lat, poly[0]) and not any(inside(lon, lat, hole) for hole in poly[1:])


def code_of(props):
    code = props.get("ISO_A2_EH") or props.get("ISO_A2")
    return code if code and code != "-99" else None


def cell_of(lon, lat):
    col = min(COLS - 1, max(0, int((lon + 180) / STEP)))
    row = min(ROWS - 1, max(0, int((TOP - lat) / STEP)))
    return row, col


def main(path):
    data = json.load(open(path, encoding="utf-8"))
    countries = []
    for f in data["features"]:
        code = code_of(f["properties"])
        if not code:
            continue
        polys = polygons(f["geometry"])
        boxes = []
        for poly in polys:
            xs = [p[0] for p in poly[0]]
            ys = [p[1] for p in poly[0]]
            boxes.append((min(xs), max(xs), min(ys), max(ys)))
        countries.append((code, f["properties"]["NAME"], polys, boxes, f["properties"].get("LABEL_X"), f["properties"].get("LABEL_Y")))

    grid = [["--"] * COLS for _ in range(ROWS)]
    for r in range(ROWS):
        lat = TOP - STEP / 2 - r * STEP
        for c in range(COLS):
            lon = -180 + STEP / 2 + c * STEP
            for code, _, polys, boxes, _, _ in countries:
                if any(b[0] <= lon <= b[1] and b[2] <= lat <= b[3] and in_polygon(lon, lat, p) for p, b in zip(polys, boxes)):
                    grid[r][c] = code
                    break

    names = {code: name for code, name, *_ in countries}
    placed = {cell for row in grid for cell in row}
    for code, name, _, _, lx, ly in countries:
        if code not in placed and lx is not None and ly is not None:
            r, c = cell_of(lx, ly)
            grid[r][c] = code
    for code, (lon, lat, name) in PLACES.items():
        names.setdefault(code, name)
        if code not in {cell for row in grid for cell in row}:
            r, c = cell_of(lon, lat)
            grid[r][c] = code

    rows = ["".join(row) for row in grid]
    land = sum(1 for row in grid for cell in row if cell != "--")
    out = [
        "// The Super Admin's dot map: made by scripts/admin-world-dots.py from Natural Earth's 1:110m",
        "// Admin 0 – Countries (public domain, naturalearthdata.com). Do not edit by hand: run the script.",
        "//",
        f"// {COLS} × {ROWS} cells of {STEP}°, longitude -180 to 180, latitude {TOP} to {BOTTOM}; each cell two",
        f'// letters, a country\'s ISO 3166 alpha-2 code or "--" for sea. {land} land cells.',
        "",
        f"export const DOT_STEP = {STEP};",
        f"export const DOT_COLS = {COLS};",
        f"export const DOT_ROWS = {ROWS};",
        f"export const DOT_TOP = {TOP};",
        "",
        "export const WORLD_DOTS: readonly string[] = [",
        *[f'  "{row}",' for row in rows],
        "];",
        "",
        "/** Every country on the map, by code: its short name. */",
        "export const WORLD_NAMES: Readonly<Record<string, string>> = {",
        *[f"  {code}: {json.dumps(name, ensure_ascii=False)}," for code, name in sorted(names.items())],
        "};",
        "",
    ]
    sys.stdout.write("\n".join(out))


if __name__ == "__main__":
    main(sys.argv[1])
