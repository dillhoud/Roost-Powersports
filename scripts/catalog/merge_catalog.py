import sys, json
cat_path, sd_path = sys.argv[1], sys.argv[2]
c = json.load(open(cat_path)); sd = json.load(open(sd_path))
c["version"] = "2026.12-skidoo.1"
c["note"] = ("Ski-Doo 2024-2027 (Canada) comes from Ski-Doo's own Canadian model pages, read December 2026: models, engines, tracks, gauge, starter, reverse, skis and front shocks. "
             "Rules where Ski-Doo lists several values without saying which is standard are marked 'unknown' (needs review). "
             "Polaris and Arctic Cat records are still development seed data marked seed_unverified. Ski-Doo 2023 is not included: Ski-Doo no longer publishes 2023 specs online.")
# drop the old Ski-Doo seed records
c["trims"] = [t for t in c["trims"] if t["manufacturer"] != "ski_doo"] + sd["trims"]
c["rules"] = [r for r in c["rules"] if "ski_doo" not in (r["when"].get("manufacturer") or [])]
for r in c["rules"]:
    if r["id"] == "all-windshield":
        r["when"]["manufacturer"] = ["polaris", "arctic_cat"]
        r["note"] = "Seed data for Polaris and Arctic Cat only."
c["rules"] += sd["rules"]
# features: extend existing value lists, add new features
by = {f["key"]: f for f in c["features"]}
labels_keep = {"electronic_reverse"}  # keep generic labels already used by other brands
for key, vals in sd["features"].items():
    if key not in by:
        meta = {
            "track": {"label": "Track", "help": "Track model and lug height as it came from the factory. A replaced track goes under Aftermarket.", "aftermarketChoice": "Replacement track"},
            "skis": {"label": "Skis", "aftermarketChoice": "Aftermarket skis"},
            "front_shock": {"label": "Front shocks", "aftermarketChoice": "Aftermarket shocks / revalved"},
        }[key]
        by[key] = {"key": key, **meta, "values": []}
        c["features"].append(by[key])
    existing = {v["value"] for v in by[key]["values"]}
    for v in vals:
        if v["value"] not in existing:
            by[key]["values"].append(v)
order = ["gauge_display", "track", "lug_height", "starter", "reverse", "front_shock", "shock_package", "skis", "windshield"]
c["features"].sort(key=lambda f: order.index(f["key"]) if f["key"] in order else 99)
c["sources"] = [s for s in c["sources"] if s["id"] != sd["source"]["id"]] + [sd["source"]]
json.dump(c, open(cat_path, "w"), indent=1, ensure_ascii=False)
open(cat_path, "a").write("\n")
print(len(c["trims"]), "trims", len(c["rules"]), "rules")
