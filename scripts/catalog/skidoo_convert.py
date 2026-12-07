"""Convert Ski-Doo Canada package data (embedded in ski-doo.brp.com model pages) into Roost catalog records.
Usage: python3 -I skidoo_convert.py <scratch_dir> <raw_dir> <out_json> <report_txt>
"""
import sys, re, json, glob, html, collections

sys.path.insert(0, sys.argv[1])
import pkgs  # noqa: E402

RAW, OUT, REPORT = sys.argv[2], sys.argv[3], sys.argv[4]
SOURCE = "skidoo-ca-site-2026-12"
VERIFIED = "verified_manufacturer_source"
REVIEW = "unknown"

def clean(s):
    s = html.unescape(s or "")
    s = re.sub(r"<sup>\s*TM\s*</sup>", "", s, flags=re.I)
    s = re.sub(r"<[^>]+>", "\n", s.replace("<br>", "\n").replace("<br/>", "\n"))
    s = s.replace("®", "").replace("™", "").replace("†", "").replace("TM ", " ").replace("­", "")
    return s

def lines(s):
    return [re.sub(r"\s+", " ", x).strip() for x in clean(s).split("\n") if x.strip()]

def slug(s):
    return re.sub(r"_+", "_", re.sub(r"[^a-z0-9]+", "_", s.lower())).strip("_")

# ── engines ─────────────────────────────────────────────
def norm_engine(e):
    e = clean(e).replace("Rotax", "").strip()
    e = re.sub(r"\s+", " ", e).strip(" :")
    if "E-POWER" in e.upper() or "electric" in e.lower():
        return "Rotax E-POWER electric"
    e = re.sub(r" with water injection system", "", e, flags=re.I)
    m = re.match(r"^600 EFI - (\d+)$", e)
    if m:
        return f"600 EFI ({m.group(1)} hp)"
    if e.lower() == "200 cc":
        return "200 cc four-stroke"
    return e

def engines_of(p):
    raw = (p.get("engine") or {}).get("engine", "") if isinstance(p.get("engine"), dict) else ""
    out = []
    for l in lines(raw):
        n = norm_engine(l)
        if n and n not in out:
            out.append(n)
    return out or ["Unknown engine"]

def ek(e):
    """Engine compare key."""
    return re.sub(r"\s+", " ", e.lower().replace("®", "").replace("™", "").replace("-in.", "")).strip()

NONENGINE = re.compile(r"(select|some) (models|configurations)|altitude|sea-level|neo\+|luxury|platinum|package|^\s*(le|se|sport|xtreme)\s*$|anniversary|black|\d+ ?(and \d+ )?in\.|ski stance|liner", re.I)

def qualifier_applies(q, engine, pkg_engines):
    """Return True/False if q names engines, None if q isn't about engines."""
    ql = ek(clean(q)).replace("opt.", "").replace("only", "").replace("opt", "").strip(" ,.")
    e = ek(engine)
    ql = ql.replace("aceengines", "ace engines")
    ql = re.sub(r"\b(low altitude|high altitude|sea-level|altitude)\b", " ", ql)
    ql = re.sub(r"\s+", " ", ql).strip(" ,.")
    if not ql:
        return None
    if "ace engines" in ql or ql in ("ace", "ace engine"):
        return "ace" in e
    if "e-tec engines" in ql or "2-stroke" in ql:
        return "e-tec" in e or "efi" in e
    parts = [x.strip() for x in re.split(r"/|,", ql) if x.strip()]
    known = sorted({ek(x).split(" (")[0] for x in pkg_engines}, key=len, reverse=True)
    hits = []
    for part in parts:
        part = part.replace(" turbo engines", " turbo")
        # Longest package engine the part starts with, so "850 e-tec turbo r black" -> "850 e-tec turbo r".
        k = next((k for k in known if part == k), None)
        if not k:
            # A shortened name, e.g. "850 e-tec turbo" for "850 e-tec turbo r".
            longer = [k for k in known if k.startswith(part + " ")]
            k = longer[0] if len(longer) == 1 else None
        if not k:
            k = next((k for k in known if part.startswith(k + " ")), None)
        if k:
            hits.append(k)
        elif part == "turbo r":
            hits.append("turbo r")
        elif re.match(r"^\d{3}", part):
            hits.append(part)
    if not hits:
        return None
    base = e.split(" (")[0]
    for h in hits:
        if h == "turbo r" and base.endswith("turbo r"):
            return True
        if base == h:
            return True
    return False

def split_clauses(text, pkg_engines, split_commas=False):
    """Yield (engine_scope or None, clause_text, qualifiers[]) from a spec field."""
    out = []
    for l in lines(text):
        scope = None
        m = re.match(r"^([^:()]{3,40}?)\s*:\s*(.+)$", l)
        if m and any(qualifier_applies(m.group(1), e, pkg_engines) is not None for e in pkg_engines):
            scope, l = m.group(1), m.group(2)
        parts = re.split(r",\s*(?![^()]*\))", l) if split_commas else [l]
        for part in parts:
            quals = re.findall(r"\(([^)]*)\)", part)
            body = re.sub(r"\([^)]*\)", "", part).strip()
            out.append((scope, body, quals, part))
    return out

def is_opt(part):
    return bool(re.search(r"\bopt\b|\bopt\.|optional", part, re.I))

# ── value classifiers ──────────────────────────────────
GAUGE_VALUES = {
    "touchscreen_10_25": "10.25 in. touchscreen display",
    "lcd_color_7_8": "7.8 in. wide LCD colour display",
    "digital_7_2": "7.2 in. digital display",
    "digital_4_5": "4.5 in. digital display",
    "digital_compact": "Compact digital display",
    "no_gauge": "No gauge",
}
def gauge_value(body):
    b = body.lower()
    if "10.25" in b: return "touchscreen_10_25"
    if "7.8" in b: return "lcd_color_7_8"
    if "7.2" in b: return "digital_7_2"
    if "4.5" in b: return "digital_4_5"
    if "compact" in b: return "digital_compact"
    if b.strip() in ("none", "-"): return "no_gauge"
    return None

STARTER_VALUES = {"shot_starter": "E-TEC SHOT starter", "electric_start": "Electric start", "recoil": "Manual (recoil) start"}
def starter_value(body):
    b = body.lower()
    if "shot" in b: return "shot_starter"
    if "electric" in b: return "electric_start"
    if "manual" in b or "recoil" in b: return "recoil"
    return None

REVERSE_VALUES = {"electronic_reverse": "RER electronic reverse", "electromechanical_reverse": "Electro-mechanical reverse", "mechanical_reverse": "Mechanical reverse", "no_reverse": "No reverse"}
def reverse_value(body):
    b = body.lower()
    if "rer" in b: return "electronic_reverse"
    if "electro" in b: return "electromechanical_reverse"
    if "mechanical" in b: return "mechanical_reverse"
    if b.strip() in ("none", "-"): return "no_reverse"
    return None

dyn_values = collections.defaultdict(dict)  # feature -> value -> label

def named_value(feature, body):
    b = re.sub(r"\s+", " ", body).strip(" .")
    b = re.sub(r"\bSkis?\b", "", b).strip()
    b = re.sub(r"\s+opt\.?$", "", b).strip()
    if not b or b.lower() in ("none", "-"):
        return None
    if feature == "front_shock":
        b = b.replace("PRO", "Pro").replace("w/ ", "with ")
        b = re.sub(r"\bLW\b", "with lightweight springs", b)
    if feature == "skis":
        b = b.replace("w/ liners", "with liners").replace("with Liner", "with liners")
    v = slug(b)
    dyn_values[feature].setdefault(v, b)
    return v

# ── tracks ─────────────────────────────────────────────
DIM = re.compile(r"(\d{2,3})\s*[xX]\s*(\d{2})\s*[xX]\s*(\d+(?:[.,]\d+)?)")
def tracks_of(p, engine, pkg_engines):
    raw = (p.get("dimensions") or {}).get("vehicleDimensionsTrackLengthxWidthxProfile", "")
    model = None
    out = []
    amb = []
    for l in lines(raw):
        if "ski stance" in l.lower():
            continue
        m = DIM.search(l)
        if not m:
            if l.endswith(":") or not re.search(r"\d", l):
                model = l.rstrip(" :").strip()
                if model.lower().startswith("high-efficiency"):
                    model = "High-Efficiency"
            continue
        length, width, lug = m.group(1), m.group(2), m.group(3).replace(",", ".")
        rest = l[m.end():]
        quals = re.findall(r"\(([^)]*)\)", rest)
        applies = True
        for q in quals:
            a = qualifier_applies(q, engine, pkg_engines)
            if a is False:
                applies = False
            elif a is None and not NONENGINE.search(q) and not re.fullmatch(r"\s*opt\.?\s*(only)?\s*", q):
                amb.append(f"track qualifier '{q}'")
        if not applies:
            continue
        opt = is_opt(rest)
        lug_s = f"{float(lug):g}"
        name = model or "Track"
        tv = slug(f"{name} {lug_s}")
        dyn_values["track"].setdefault(tv, f"{name}, {lug_s} in. lugs" if model else f"{lug_s} in. lugs")
        out.append({"length": length, "width": width, "value": tv, "opt": opt, "raw": l})
    return out, amb

# ── per-feature resolution ─────────────────────────────
def resolve(text, classifier, engine, pkg_engines, feature, split_commas=False):
    """Return (list of (value, origin)), ambiguous_notes, raw_text)."""
    vals = []
    amb = []
    for scope, body, quals, part in split_clauses(text, pkg_engines, split_commas):
        if scope is not None and qualifier_applies(scope, engine, pkg_engines) is False:
            continue
        skip = False
        for q in quals:
            a = qualifier_applies(q, engine, pkg_engines)
            if a is False:
                skip = True
            elif a is None and not NONENGINE.search(q) and not re.fullmatch(r"\s*opt\.?\s*(on )?(select models|some configurations|select configurations)?\s*(only)?\s*", q, re.I):
                amb.append(f"{feature} qualifier '{q}'")
        if skip:
            continue
        v = classifier(body) if classifier else named_value(feature, body)
        if v is None:
            if body.strip() not in ("", "-"):
                amb.append(f"{feature} value '{body}' not recognised")
            continue
        opt = is_opt(part)
        # A non-engine qualifier (edition, ski stance, package) means this is one of several factory variants.
        variant = any(NONENGINE.search(q) and qualifier_applies(q, engine, pkg_engines) is None for q in quals) and not opt
        if not any(x[0] == v for x in vals):
            vals.append((v, opt, variant))
    # origins
    std = [v for v in vals if not v[1]]
    result = []
    for v, opt, variant in vals:
        if opt:
            origin = "factory_option"
        elif len(std) == 1 and not variant:
            origin = "factory_standard"
        else:
            origin = "factory_package"
        result.append((v, origin))
    if len(std) > 1:
        amb.append(f"{feature}: several values without 'opt.' ({', '.join(v for v, _, _ in std)}) - recorded as factory package equipment")
    return result, amb

FAMILY = {
    "SUMMIT": ("summit", "Summit"), "SUMMIT NEO": ("summit_neo", "Summit Neo"), "FREERIDE": ("freeride", "Freeride"),
    "BACKCOUNTRY": ("backcountry", "Backcountry"), "RENEGADE": ("renegade", "Renegade"), "MXZ": ("mxz", "MXZ"),
    "MXZ NEO": ("mxz_neo", "MXZ Neo"), "MXZ NEO+": ("mxz_neo", "MXZ Neo"), "MXZ 200": ("mxz_200", "MXZ 200"),
    "EXPEDITION": ("expedition", "Expedition"), "EXPEDITION ELECTRIC": ("expedition_electric", "Expedition Electric"),
    "GRAND TOURING": ("grand_touring", "Grand Touring"), "GRAND TOURING ELECTRIC": ("grand_touring_electric", "Grand Touring Electric"),
    "SKANDIC": ("skandic", "Skandic"), "TUNDRA": ("tundra", "Tundra"),
}

def pretty_package(name):
    n = re.sub(r"\bNEO\b", "Neo", name).replace("NEO+", "Neo+")
    n = n.replace("platinum Package", "Platinum Package").replace("Edge package", "Edge Package")
    return n

# ── load ───────────────────────────────────────────────
files = sorted(glob.glob(RAW + "/202[4-6]-*.html")) + [RAW + "/cur-find-your-ski-doo.html"]
seen = set()
packages = []
for f in files:
    for p in pkgs.packages(f):
        key = (p.get("year"), p.get("packageName"), p.get("modelLabel"))
        if key in seen or p.get("year") not in ("2024", "2025", "2026", "2027"):
            continue
        seen.add(key)
        packages.append(p)

trims = {}
per_year = collections.defaultdict(dict)  # trim_key -> year -> {feature: [(v,origin)], 'track': {pkgkey: [(v,origin)]}, 'amb': [...], 'raw': {}}
report = []

for p in packages:
    year = int(p["year"])
    fam_key, fam_label = FAMILY[p["modelLabel"].upper()]
    pkg = pretty_package(p["packageName"])
    pkg_engines = engines_of(p)
    feats = p.get("features") or {}
    susp = p.get("suspension") or {}
    for engine in pkg_engines:
        tkey = slug(f"{pkg} {engine}")
        label = f"{pkg} {engine}" if len(pkg_engines) > 1 or engine not in pkg else pkg
        tr, tamb = tracks_of(p, engine, pkg_engines)
        widths = collections.defaultdict(set)
        for t in tr:
            widths[t["length"]].add(t["width"])
        pk = lambda t: t["length"] if len(widths[t["length"]]) == 1 else f'{t["length"]}x{t["width"]}'
        rec = trims.setdefault(tkey, {
            "id": f"skidoo-{tkey}", "manufacturer": "ski_doo", "family": fam_key, "familyLabel": fam_label,
            "trim": tkey, "trimLabel": label, "years": [], "engine": engine, "packages": [],
            "market": ["CA"], "source": SOURCE, "status": VERIFIED,
        })
        if year not in rec["years"]:
            rec["years"].append(year)
        for t in tr:
            key = pk(t)
            ex = next((x for x in rec["packages"] if x["key"] == key), None)
            if not ex:
                ex = {"key": key, "label": f'{t["length"]} x {t["width"]} in. track', "years": []}
                rec["packages"].append(ex)
            if year not in ex["years"]:
                ex["years"].append(year)
        y = {"amb": list(tamb), "raw": {}}
        for feature, text, cls, commas in [
            ("gauge_display", feats.get("featuresGaugeType"), gauge_value, False),
            ("starter", feats.get("featuresStarter"), starter_value, True),
            ("reverse", feats.get("featuresReverse"), reverse_value, False),
            ("skis", feats.get("featuresSkis"), None, False),
            ("front_shock", susp.get("suspensionFrontShock"), None, False),
        ]:
            if not text:
                continue
            vals, amb = resolve(text, cls, engine, pkg_engines, feature, commas)
            y[feature] = vals
            y["amb"] += amb
            y["raw"][feature] = re.sub(r"\s+", " ", clean(text).replace("\n", " / ")).strip()
        # tracks per package key
        tp = collections.defaultdict(list)
        for t in tr:
            tp[pk(t)].append(t)
        y["track"] = {}
        for key, ts in tp.items():
            std = [t for t in ts if not t["opt"]]
            vals = []
            for t in ts:
                if any(v == t["value"] for v, _ in vals):
                    continue
                origin = "factory_option" if t["opt"] else ("factory_standard" if len(std) == 1 else "factory_package")
                vals.append((t["value"], origin))
            if len(std) > 1:
                y["amb"].append(f"track {key}: several tracks without 'opt.' - recorded as factory package equipment")
            y["track"][key] = vals
        y["raw"]["track"] = re.sub(r"\s+", " ", clean((p.get("dimensions") or {}).get("vehicleDimensionsTrackLengthxWidthxProfile", "")).replace("\n", " / ")).strip()
        y["price"] = p.get("price")
        per_year[tkey][year] = y

# ── rules: one per feature per trim, grouping years with identical answers ──
rules = []
def years_label(ys):
    ys = sorted(ys)
    return f"{ys[0]}" if len(ys) == 1 else (f"{ys[0]}-{ys[-1]}" if ys == list(range(ys[0], ys[-1] + 1)) else "-".join(map(str, ys)))

for tkey, byyear in per_year.items():
    fam = trims[tkey]["family"]
    for feature in ["gauge_display", "starter", "reverse", "skis", "front_shock"]:
        groups = collections.defaultdict(list)
        for year, y in byyear.items():
            if feature in y and y[feature]:
                amb = [a for a in y["amb"] if a.startswith(feature)]
                groups[(tuple(y[feature]), tuple(amb), y["raw"].get(feature, ""))].append(year)
        for (vals, amb, raw), ys in groups.items():
            ys = sorted(ys)
            rules.append({
                "id": f"sd-{tkey}-{feature}-{years_label(ys)}".replace("_", "-"),
                "feature": feature,
                "when": {"years": ys, "manufacturer": ["ski_doo"], "family": [fam], "trim": [tkey]},
                "allow": [{"value": v, "origin": o} for v, o in vals],
                "source": SOURCE,
                "status": REVIEW if amb else VERIFIED,
                "note": (f"Ski-Doo CA spec: \"{raw}\"" + (f" | Needs review: {'; '.join(amb)}" if amb else ""))[:600],
            })
    # tracks
    groups = collections.defaultdict(list)
    for year, y in byyear.items():
        for key, vals in y["track"].items():
            amb = [a for a in y["amb"] if a.startswith(f"track {key}") or a.startswith("track qualifier")]
            groups[(key, tuple(vals), tuple(amb), y["raw"]["track"])].append(year)
    for (key, vals, amb, raw), ys in groups.items():
        ys = sorted(ys)
        rules.append({
            "id": f"sd-{tkey}-track-{key}-{years_label(ys)}".replace("_", "-"),
            "feature": "track",
            "when": {"years": ys, "manufacturer": ["ski_doo"], "family": [fam], "trim": [tkey], "package": [key]},
            "allow": [{"value": v, "origin": o} for v, o in vals],
            "source": SOURCE,
            "status": REVIEW if amb else VERIFIED,
            "note": (f"Ski-Doo CA spec: \"{raw}\"" + (f" | Needs review: {'; '.join(amb)}" if amb else ""))[:600],
        })

for t in trims.values():
    t["years"].sort()
    for pk_ in t["packages"]:
        pk_["years"].sort()
        if pk_["years"] == t["years"]:
            del pk_["years"]
    t["packages"].sort(key=lambda x: (int(re.match(r"\d+", x["key"]).group()), x["key"]))
    if not t["packages"]:
        t["packages"] = [{"key": "std", "label": "Standard track"}]
        report.append(f"NO TRACK DATA: {t['trimLabel']} {t['years']}")

# unique rule ids
cnt = collections.Counter(r["id"] for r in rules)
for r in rules:
    if cnt[r["id"]] > 1:
        r["id"] += "-" + slug("-".join(r["when"].get("package", [])) or str(abs(hash(json.dumps(r["allow"]))) % 1000))

features = {
    "gauge_display": GAUGE_VALUES,
    "starter": STARTER_VALUES,
    "reverse": REVERSE_VALUES,
    "track": dict(dyn_values["track"]),
    "skis": dict(dyn_values["skis"]),
    "front_shock": dict(dyn_values["front_shock"]),
}
out = {
    "source": {"id": SOURCE, "label": "Ski-Doo Canada website, model pages (ski-doo.brp.com/ca/en), read December 2026", "url": "https://ski-doo.brp.com/ca/en/models/previous-models.html", "status": VERIFIED,
               "note": "2024-2026 from the Previous Models pages, 2027 from the current lineup. Values parsed from each package's published specifications."},
    "trims": sorted(trims.values(), key=lambda t: (t["family"], t["trimLabel"])),
    "rules": rules,
    "features": {k: [{"value": v, "label": l} for v, l in vals.items()] for k, vals in features.items()},
    "prices": {f"{t}|{y}": d["price"] for t, byy in per_year.items() for y, d in byy.items()},
}
json.dump(out, open(OUT, "w"), indent=1, ensure_ascii=False)

review = [r for r in rules if r["status"] == REVIEW]
with open(REPORT, "w") as f:
    f.write(f"packages {len(packages)} | trims {len(trims)} | rules {len(rules)} | needs review {len(review)}\n")
    for line in report:
        f.write(line + "\n")
    for r in review:
        f.write(f"{r['id']}: {r['note']}\n")
print(open(REPORT).read()[:400])
