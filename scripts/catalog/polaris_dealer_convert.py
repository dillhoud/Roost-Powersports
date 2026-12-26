"""Polaris (Canada) catalog from a Canadian Polaris dealer's model pages.

Polaris's own site refuses automated reads, so this uses the configurations a Canadian dealer
lists for each model (engine, track length, lug, display, starter). Colours are dropped.

Usage: python3 -I polaris_dealer_convert.py <folder of model pages> <out.json> <review.txt>
The folder holds one saved page per model, named m-<model>.html.
"""
import glob, html, json, os, re, sys

YEAR = 2027
SOURCE = {
    "id": "polaris-ca-dealer-2026-12",
    "label": "Polaris 2027 configurations as listed by a Canadian Polaris dealer (RM Motosport, Victoriaville QC), read December 2026",
    "url": "https://www.rmmotosport.com/en/new/snowmobile/polaris/",
    "status": "verified_dealer_catalog",
    "note": "Polaris's own site refuses automated reads. Engines, track lengths, lugs, 7S display and electric-start versions come from the dealer's model pages; anything not in a configuration name is not recorded.",
}
STATUS = SOURCE["status"]
COLOURS = r"\s*(Gloss Black|Indy Red|Matte Black Crystal|Velocity Blue|White Lightning)\s*$"
ENGINES = [
    ("Patriot Boost", "Patriot Boost turbocharged 850 two-stroke"),
    ("Patriot 9R", "Patriot 9R 899cc two-stroke"),
    ("9R", "Patriot 9R 899cc two-stroke"),
    ("ProStar S4", "ProStar S4 998cc four-stroke"),
    ("850", "Patriot 850 two-stroke"),
    ("650", "Patriot 650 two-stroke"),
]
# Model name as listed → family. Longest names first so "Titan Adventure Ultimate" beats "Titan Adventure".
FAMILIES = [
    ("RMK Factory Edition", "rmk_factory_edition", "RMK Factory Edition"),
    ("RMK Khaos", "rmk_khaos", "RMK Khaos"),
    ("PRO RMK", "pro_rmk", "PRO RMK"),
    ("RMK SPS", "rmk_sps", "RMK SPS"),
    ("RMK SP", "rmk_sp", "RMK SP"),
    ("Switchback Assault", "switchback_assault", "Switchback Assault"),
    ("Switchback XC", "switchback_xc", "Switchback XC"),
    ("Switchback SP", "switchback_sp", "Switchback SP"),
    ("INDY VR1", "indy_vr1", "INDY VR1"),
    ("INDY XCR", "indy_xcr", "INDY XCR"),
    ("INDY XC", "indy_xc", "INDY XC"),
    ("INDY SP", "indy_sp", "INDY SP"),
    ("INDY Adventure", "indy_adventure", "INDY Adventure"),
    ("INDY 200", "indy_200", "INDY 200"),
    ("Voyageur Adventure Ultimate", "voyageur", "Voyageur"),
    ("Voyageur Adventure", "voyageur", "Voyageur"),
    ("Voyageur Nordic Pro", "voyageur", "Voyageur"),
    ("Voyageur SP", "voyageur", "Voyageur"),
    ("Titan Adventure Ultimate", "titan", "Titan"),
    ("Titan Adventure", "titan", "Titan"),
    ("Titan Nordic Pro", "titan", "Titan"),
    ("Titan SP", "titan", "Titan"),
]
LUG_LABEL = lambda v: f"{v} in. lugs"


def slug(s):
    return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")


def page_lines(path):
    t = open(path, encoding="utf-8", errors="ignore").read()
    t = re.sub(r"<script.*?</script>|<style.*?</style>", "", t, flags=re.S)
    lines = [l.strip() for l in html.unescape(re.sub(r"<[^>]+>", "\n", t)).split("\n") if l.strip()]
    end = lines.index("Engine and Drivetrain") if "Engine and Drivetrain" in lines else len(lines)
    return lines[:end]


def parse(name):
    """'Patriot 9R RMK Factory Edition 155 3.25 Indy Red' → dict, or None if it isn't a configuration."""
    n = re.sub(COLOURS, "", name.replace("''", '"')).strip()
    n = re.sub(r"\bRMk\b", "RMK", n)
    n = re.sub(r"\bVOYAGEUR\b", "Voyageur", n)
    n = re.sub(r"\bTITAN\b", "Titan", n)
    n = re.sub(r"\bIndy\b", "INDY", n)
    n = re.sub(r"\bKHAOS\b", "Khaos", n)
    if n == "INDY 200":
        return {"engine": "200", "model": "INDY 200", "length": None, "lug": None, "seven_s": False, "es": False, "dynamix": False, "suspension": None}
    eng = next((e for e in ENGINES if n.startswith(e[0] + " ")), None)
    if not eng:
        return None
    rest = n[len(eng[0]) + 1 :]
    fam = next((f for f in FAMILIES if rest.upper().startswith(f[0].upper())), None)
    if not fam:
        return None
    tail = rest[len(fam[0]) :]
    seven_s = bool(re.search(r"With 7S Display", tail, re.I))
    es = bool(re.search(r"\bES\b", tail))
    dynamix = "Dynamix" in tail
    susp = "Race" if re.search(r"\bRace\b", tail) else "Escape" if "Escape" in tail else None
    tail = re.sub(r"With 7S Display|\bES\b|Dynamix|-|Race IFS|Race|Escape", " ", tail, flags=re.I)
    nums = re.findall(r"\d+(?:\.\d+)?", tail)
    length = next((x for x in nums if re.fullmatch(r"1[2-7]\d", x)), None)
    lug = next((x for x in nums if "." in x), None)
    return {"engine": eng[0].replace("9R", "Patriot 9R") if eng[0] == "9R" else eng[0], "engine_label": eng[1], "model": fam[0], "family": fam, "length": length, "lug": lug, "seven_s": seven_s, "es": es, "dynamix": dynamix, "suspension": susp}


def main(folder, out_path, review_path):
    configs, review = {}, []
    for f in sorted(glob.glob(os.path.join(folder, "m-*.html"))):
        for line in page_lines(f):
            p = parse(line)
            if p:
                configs.setdefault((p["engine"], p["model"]), []).append(p)
    # Page headings ("850 RMK SPS") repeat the model name without a configuration: drop them.
    for k, cs in configs.items():
        detailed = [c for c in cs if c["length"] or c["lug"] or c["seven_s"] or c["es"] or c["dynamix"] or c["suspension"]]
        if detailed and len(detailed) < len(cs):
            configs[k] = detailed
    # A model listed with one track length under one engine has that length under the others too.
    by_model = {}
    for (engine, model), cs in configs.items():
        by_model.setdefault(model, set()).update(c["length"] for c in cs if c["length"])
    for (engine, model), cs in configs.items():
        if len(by_model.get(model, ())) == 1:
            only = next(iter(by_model[model]))
            for c in cs:
                if not c["length"]:
                    c["length"] = only
                    review.append(f"{engine} {model}: track length {only} taken from the model's other configurations")
    trims, rules, features = [], [], {"gauge_display": [], "starter": [], "lug_height": [], "shock_package": []}
    for (engine, model), cs in sorted(configs.items()):
        if model == "INDY 200":
            fam = ("INDY 200", "indy_200", "INDY 200")
            engine_label = "200cc four-stroke (youth)"
        else:
            fam = cs[0]["family"]
            engine_label = cs[0]["engine_label"]
        label = model if model == "INDY 200" else f"{engine} {model}"
        trim = slug(label)
        lengths = sorted({c["length"] for c in cs if c["length"]})
        if not lengths:
            packages = [{"key": "std", "label": "Track length not listed by the dealer"}]
            review.append(f"{label}: no track length in any configuration name")
        else:
            packages = [{"key": L, "label": f"{L} in. track"} for L in lengths]
            if any(not c["length"] for c in cs):
                review.append(f"{label}: some configurations name no track length: {sorted({json.dumps(c, default=str) for c in cs if not c['length']})[:2]}")
        trims.append({
            "id": f"polaris-{trim}-{YEAR}", "manufacturer": "polaris", "family": fam[1], "familyLabel": fam[2], "trim": trim, "trimLabel": label,
            "years": [YEAR], "engine": engine_label, "packages": packages, "market": ["CA"], "source": SOURCE["id"], "status": STATUS,
        })
        when = {"years": [YEAR], "manufacturer": ["polaris"], "family": [fam[1]], "trim": [trim]}

        def rule(feature, allow, note):
            rules.append({"id": f"pol-{trim}-{feature}-{YEAR}", "feature": feature, "when": dict(when), "allow": allow, "source": SOURCE["id"], "status": STATUS, "note": note})

        if any(c["seven_s"] for c in cs):
            features["gauge_display"].append({"value": "polaris_7s", "label": "7S touchscreen display (7 in.)"})
            rule("gauge_display", [{"value": "polaris_7s", "origin": "factory_option"}], "Sold with and without the 7S display. The display on versions without it isn't named.")
        if any(c["es"] for c in cs):
            if all(c["es"] for c in cs):
                rule("starter", [{"value": "electric_start", "origin": "factory_standard"}], "Every listed configuration is ES.")
            else:
                rule("starter", [{"value": "recoil", "origin": "factory_option"}, {"value": "electric_start", "origin": "factory_option"}], "Sold with and without electric start (ES).")
        lugs = sorted({c["lug"] for c in cs if c["lug"]})
        if lugs:
            for v in lugs:
                features["lug_height"].append({"value": "lug_" + v.replace(".", "_"), "label": LUG_LABEL(v)})
            origin = "factory_standard" if len(lugs) == 1 and all(c["lug"] for c in cs) else "factory_option"
            rule("lug_height", [{"value": "lug_" + v.replace(".", "_"), "origin": origin} for v in lugs], "Lug heights listed: " + ", ".join(f'{v}"' for v in lugs) + ".")
        if any(c["dynamix"] for c in cs):
            features["shock_package"].append({"value": "polaris_dynamix", "label": "Walker Evans DYNAMIX semi-active shocks"})
            rule("shock_package", [{"value": "polaris_dynamix", "origin": "factory_option"}], "Sold with and without DYNAMIX.")
        if any(c["suspension"] for c in cs):
            review.append(f"{label}: Escape and Race suspension versions aren't recorded as equipment")
    for k in features:
        seen, vals = set(), []
        for v in features[k]:
            if v["value"] not in seen:
                seen.add(v["value"])
                vals.append(v)
        features[k] = vals
    json.dump({"trims": trims, "rules": rules, "features": features, "source": SOURCE}, open(out_path, "w"), indent=1)
    open(review_path, "w").write("\n".join(review) + "\n")
    print(len(trims), "trims", len(rules), "rules", len(review), "to review")


if __name__ == "__main__":
    main(*sys.argv[1:4])
