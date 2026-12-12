"""Build UserDataMap geometry from four Natural Earth 1:10m ZIP archives.
Run from the repository root with: python tools/build_atlas.py INPUT_DIR [OUTPUT_DIR]
Requires pyshp, shapely >= 2.0 and numpy.
"""

import gzip
import json
from pathlib import Path
import sys
import numpy as np
import shapefile
import shapely as sp
from shapely.geometry import shape

source_dir = Path(sys.argv[1])
output_dir = Path(sys.argv[2]) if len(sys.argv) > 2 else Path("atlas")
output_dir.mkdir(parents=True, exist_ok=True)


def source(name):
    for r in shapefile.Reader(
        str(source_dir / ("ne_10m_" + name + ".zip"))
    ).iterShapeRecords():
        yield r.record.as_dict(), shape(r.shape.__geo_interface__)


def encode(g, tol):
    g = sp.simplify(g, tol)
    polys = []
    for q in (g.geoms if g.geom_type == "MultiPolygon" else [g]):
        rings = []
        for ring in [q.exterior, *q.interiors]:
            a = np.rint(np.array(ring.coords)[:-1] * 10000).astype(int)
            if len(a) < 3:
                continue
            a[1:] = np.diff(a, axis=0)
            rings.append(a.flatten().tolist())
        if rings:
            polys.append(rings)
    return polys


def save(key, rows):
    raw = json.dumps(rows, ensure_ascii=False, separators=(",", ":")).encode()
    z = gzip.compress(raw, compresslevel=7, mtime=0)
    print(key, len(rows), len(raw), len(z), flush=True)
    with (output_dir / (key + ".gzbin")).open("wb") as f:
        f.write(z)


def admin():
    for nm, n, code, lang, tol in [
        ("countries", "admin_0_countries", "ADM0_A3", "NAME_RU", 0.025),
        ("regions", "admin_1_states_provinces", "adm0_a3", "name_ru", 0.013),
    ]:
        rows = []
        for r, g in source(n):
            name = (
                r[lang]
                or r.get("name")
                or r.get("NAME")
                or r.get("name_en")
                or r.get("admin")
            )
            rows.append([name, r[code], encode(g, tol)])
        if nm == "regions":
            save("regions0", rows[::2])
            save("regions1", rows[1::2])
        else:
            save(nm, rows)


def cities():
    places = sorted(
        [
            (r["NAME_RU"] or r["NAME"], r["ADM0_A3"], r["POP_MAX"], g)
            for r, g in source("populated_places")
        ],
        key=lambda t: -t[2],
    )
    tree = sp.STRtree([p[3] for p in places])
    rows = []
    for r, g in source("urban_areas"):
        ids = sorted(tree.query(g, predicate="intersects"))
        if not ids:
            ids = sorted(
                tree.query(g, predicate="dwithin", distance=0.022),
                key=lambda i: g.distance(places[i][3]),
            )
        name = places[ids[0]][0] if ids else ""
        code = places[ids[0]][1] if ids else ""
        rows.append([name, code, encode(g, 0.004)])
    print("with names", sum(bool(r[0]) for r in rows))
    save("cities", rows)
    save(
        "places",
        [[name, code, round(g.x, 5), round(g.y, 5)] for name, code, pop, g in places],
    )


admin()
cities()
