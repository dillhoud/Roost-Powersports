"""Convert Arctic Cat Canada 2027 model pages (arcticcat.com/en-ca) into Roost catalog records.
Usage: python3 -I arcticcat_convert.py <scripts_dir> <models_dir> <out_json> <report_txt>
"""
import sys, re, json, glob, html, collections, os

sys.path.insert(0, sys.argv[1])
import acpayload  # noqa: E402

MODELS, OUT, REPORT = sys.argv[2], sys.argv[3], sys.argv[4]
YEAR = 2027
SOURCE = "arcticcat-ca-site-2026-12"
VERIFIED = "verified_manufacturer_source"

FAMILIES = [("el-tigre", "el_tigre", "El Tigre"), ("bearcat", "bearcat", "Bearcat"), ("hcr", "hcr", "HCR"), ("hcx", "hcx", "HCX"),
            ("jag", "jag", "Jag"), ("m-", "m", "M"), ("pantera", "pantera", "Pantera"), ("thundercat", "thundercat", "Thundercat"),
            ("widescape", "widescape", "Widescape"), ("xf", "xf", "XF"), ("zr", "zr", "ZR"), ("riot", "riot", "Riot"), ("blast", "blast", "Blast")]

import unicodedata

def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode()
    return re.sub(r"_+", "_", re.sub(r"[^a-z0-9]+", "_", s.lower())).strip("_")

def num(s):
    """'2,667 mm (105 in)' -> '105'; '137 in' -> '137'; '38 mm (1.5 in)' -> '1.5'."""
    m = re.search(r"\(([\d.,]+)\s*in\)", s) or re.search(r"([\d.,]+)\s*in\b", s) or re.search(r"([\d.,]+)", s)
    v = m.group(1).replace(",", "") if m else ""
    return f"{float(v):g}" if v else ""

def na(v):
    return v is None or v.strip().upper() in ("NA", "N/A", "", "-", "NOT APPLICABLE")

GAUGE = {
    "g8": ("ac_g8", "Arctic Cat G8 digital display (Garmin)"),
    "g8 w/o grr": ("ac_g8_no_grr", "Arctic Cat G8 digital display (Garmin), without GRR"),
    "sport": ("ac_sport", "Sport gauge"),
    "deluxe": ("ac_deluxe", "Deluxe gauge"),
    "deluxe digital": ("ac_deluxe_digital", "Deluxe digital gauge"),
    "powersport": ("ac_powersport", "Powersport gauge"),
    "digital": ("ac_digital", "Digital gauge"),
}

dyn = collections.defaultdict(dict)
report = []

def classify(feature, raw):
    if na(raw):
        return None
    r = re.sub(r"\s+", " ", raw).strip()
    lo = r.lower()
    if feature == "gauge_display":
        g = GAUGE.get(lo)
        if not g:
            report.append(f"unrecognised gauge '{r}'")
            g = (slug("ac " + r), r)
        dyn[feature][g[0]] = g[1]
        return g[0]
    if feature == "starter":
        if "manual" in lo or "recoil" in lo:
            return "recoil"
        if "electric" in lo or "push" in lo or "key" in lo:
            return "electric_start"
        report.append(f"unrecognised starter '{r}'")
        return None
    if feature == "reverse":
        if "push" in lo:
            dyn[feature]["push_button_reverse"] = "Push-button engine reverse"
            return "push_button_reverse"
        if "mechan" in lo:
            return "mechanical_reverse"
        report.append(f"unrecognised reverse '{r}'")
        return None
    if feature == "power_steering":
        if "not equipped" in lo or lo.startswith("no"):
            dyn[feature]["no_eps"] = "No power steering"
            return "no_eps"
        if "power steering" in lo or "eps" in lo:
            dyn[feature]["eps"] = "Electronic power steering (EPS)"
            return "eps"
        report.append(f"unrecognised power steering '{r}'")
        return None
    # free-text features keep the manufacturer's wording
    label = r.replace("FOX", "Fox").replace("Hydraulic twin tube", "Hydraulic Twin Tube").replace("G2 ProClimb -7", "G2 ProClimb - 7 in")
    v = slug(label)
    dyn[feature].setdefault(v, label)
    return v

trims, rules, prices = [], [], {}
for path in sorted(glob.glob(MODELS + "/*.html")):
    page = os.path.basename(path)[:-5]
    p = acpayload.payload(path)
    if not p:
        report.append(f"NO SPEC PAYLOAD: {page}")
        continue
    title = re.search(r"<title>([^|<]+)", open(path, encoding="utf-8", errors="replace").read())
    name = (title.group(1) if title else page).strip()
    fam = next(((k, l) for pre, k, l in FAMILIES if page.startswith(pre)), None)
    if not fam:
        report.append(f"UNKNOWN FAMILY: {page}")
        fam = (slug(page.split("-")[0]), page.split("-")[0].title())
    facts = collections.defaultdict(dict)
    for f in p["facts"]:
        facts[f["profileRecordKey"]][f["specificationKey"]] = f["value"]
    configs = []
    for c in p["configurations"]:
        spec = facts.get(c["profileRecordKey"], {})
        if not spec:
            report.append(f"{page}: configuration {c['key']} has no facts")
            continue
        length = num(spec.get("track_length") or spec.get("track_length_in") or "")
        width = num(spec.get("track_width") or spec.get("track_width_in") or "")
        if not length or not width:
            report.append(f"{page}: configuration {c['key']} has no track size")
            continue
        configs.append((c, spec, length, width))
    if not configs:
        continue
    eng_types = collections.Counter((s.get("engine_type") or "", s.get("displacement") or "") for _, s, _, _ in configs)
    et, disp = eng_types.most_common(1)[0][0]
    et = re.sub(r"\s+", " ", et).replace(", ", " ").replace("-Stroke", "-stroke")
    stroke = "4-stroke" if re.search(r"4-stroke|four", et, re.I) else "2-stroke"
    cc = re.sub(r"\s+", "", disp or "")
    m = re.match(r"^(\d{3,4})( Turbo)? \d-stroke$", et)
    if m and int(m.group(1)) < 1000:
        engine = f"{cc or m.group(1) + 'cc'} {stroke}"          # e.g. 858cc 2-stroke
    elif m:
        engine = f"{m.group(1)}{m.group(2) or ''} {stroke}" + (f" ({cc})" if cc else "")  # e.g. 9000 Turbo 4-stroke (998cc)
    else:
        engine = (f"{cc} {stroke}" if cc else et).strip()
    widths = collections.defaultdict(set)
    for _, _, L, W in configs:
        widths[L].add(W)
    pkey = lambda L, W: L if len(widths[L]) == 1 else f"{L}x{W}"
    tkey = slug(name)
    packages = {}
    for _, _, L, W in configs:
        packages.setdefault(pkey(L, W), {"key": pkey(L, W), "label": f"{L} x {W} in. track"})
    trims.append({
        "id": f"arcticcat-{tkey}-{YEAR}", "manufacturer": "arctic_cat", "family": fam[0], "familyLabel": fam[1],
        "trim": tkey, "trimLabel": name, "years": [YEAR], "engine": engine,
        "packages": sorted(packages.values(), key=lambda x: (float(re.match(r"[\d.]+", x["key"]).group()), x["key"])),
        "market": ["CA"], "source": SOURCE, "status": VERIFIED,
    })
    prices[tkey] = p["configurations"][0]["printSummary"].get("commercialModelNumber")
    # features per package
    feats = {
        "gauge_display": "type_of_gauge", "starter": "starter", "reverse": "reverse",
        "power_steering": "power_steering", "front_shock": "ski_shocks", "skis": "ski_type_width",
    }
    per_pkg = collections.defaultdict(lambda: collections.defaultdict(list))  # pkg -> feature -> [(value, config label)]
    for c, spec, L, W in configs:
        k = pkey(L, W)
        label = c["printSummary"].get("configurationLabel", c["key"])
        for feat, key in feats.items():
            v = classify(feat, spec.get(key))
            if v:
                per_pkg[k][feat].append((v, label))
        tt = (spec.get("track_type") or "").strip()
        lug = num(spec.get("lug") or spec.get("lug_in") or "")
        if tt and lug and not na(tt):
            tname = "Custom Soucy track" if "Soucy" in tt else tt
            v = slug(f"{tname} {lug}")
            dyn["track"].setdefault(v, f"{tname}, {lug} in. lugs")
            per_pkg[k]["track"].append((v, label))
    grouped = collections.defaultdict(list)
    for k, byfeat in per_pkg.items():
        n_configs = sum(1 for _, _, L, W in configs if pkey(L, W) == k)
        for feat, vals in byfeat.items():
            counts = collections.Counter(v for v, _ in vals)
            allow = []
            for v, cnt in counts.items():
                # Same value on every configuration of this track = standard; otherwise it comes with certain configurations.
                origin = "factory_standard" if cnt == n_configs and len(counts) == 1 else "factory_package"
                allow.append((v, origin))
            which = "; ".join(sorted({f"{v}: {', '.join(sorted({l for vv, l in vals if vv == v}))}" for v in counts}))[:450]
            grouped[(feat, tuple(sorted(allow)), which if len(counts) > 1 else "")].append(k)
    for (feat, allow, which), pkgs in grouped.items():
        rid = f"ac-{tkey}-{feat}-{'-'.join(sorted(pkgs))}-{YEAR}".replace("_", "-")
        rules.append({
            "id": rid, "feature": feat,
            "when": {"years": [YEAR], "manufacturer": ["arctic_cat"], "family": [fam[0]], "trim": [tkey], "package": sorted(pkgs)},
            "allow": [{"value": v, "origin": o} for v, o in allow],
            "source": SOURCE, "status": VERIFIED,
            "note": ("Arctic Cat CA configurations. " + (f"By configuration: {which}" if which else "Same on every configuration."))[:600],
        })

out = {
    "source": {"id": SOURCE, "label": "Arctic Cat Canada website, 2027 model pages (arcticcat.com/en-ca), read December 2026",
               "url": "https://www.arcticcat.com/en-ca/snowmobile/2027/all", "status": VERIFIED,
               "note": "Each model's published configurations and technical specifications. Arctic Cat only publishes the current model year."},
    "trims": trims, "rules": rules,
    "features": {k: [{"value": v, "label": l} for v, l in vals.items()] for k, vals in dyn.items()},
}
json.dump(out, open(OUT, "w"), indent=1, ensure_ascii=False)
with open(REPORT, "w") as f:
    f.write(f"models {len(trims)} | rules {len(rules)}\n" + "\n".join(sorted(set(report))) + "\n")
print(open(REPORT).read()[:1500])
