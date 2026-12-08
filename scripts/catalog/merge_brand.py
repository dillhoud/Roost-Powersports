"""Replace one manufacturer's records in the catalog with converter output.
Usage: python3 -I merge_brand.py <catalog.json> <converter_out.json> <manufacturer_key> <new_version>"""
import sys, json
cat_path, out_path, make, version = sys.argv[1:5]
c = json.load(open(cat_path)); new = json.load(open(out_path))
c["version"] = version
c["trims"] = [t for t in c["trims"] if t["manufacturer"] != make] + new["trims"]
rules = []
for r in c["rules"]:
    makes = r["when"].get("manufacturer")
    if makes and make in makes:
        rest = [m for m in makes if m != make]
        if not rest:
            continue
        r["when"]["manufacturer"] = rest
    rules.append(r)
c["rules"] = rules + new["rules"]
META = {
    "track": {"label": "Track", "aftermarketChoice": "Replacement track"},
    "skis": {"label": "Skis", "aftermarketChoice": "Aftermarket skis"},
    "front_shock": {"label": "Front shocks", "aftermarketChoice": "Aftermarket shocks / revalved"},
    "power_steering": {"label": "Power steering"},
}
by = {f["key"]: f for f in c["features"]}
for key, vals in new["features"].items():
    if key not in by:
        by[key] = {"key": key, **META.get(key, {"label": key.replace("_", " ").title()}), "values": []}
        c["features"].append(by[key])
    have = {v["value"] for v in by[key]["values"]}
    by[key]["values"] += [v for v in vals if v["value"] not in have]
order = ["gauge_display", "track", "lug_height", "starter", "reverse", "power_steering", "front_shock", "shock_package", "skis", "windshield"]
c["features"].sort(key=lambda f: order.index(f["key"]) if f["key"] in order else 99)
c["sources"] = [s for s in c["sources"] if s["id"] != new["source"]["id"]] + [new["source"]]
json.dump(c, open(cat_path, "w"), indent=1, ensure_ascii=False)
open(cat_path, "a").write("\n")
print(len(c["trims"]), "trims", len(c["rules"]), "rules")
