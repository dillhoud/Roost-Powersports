# Ski-Doo catalog import

How the Ski-Doo 2024–2027 (Canada) data in `src/data/fitment/snowmobile-catalog.json` was built, so it can be refreshed when a new model year comes out.

1. Download the model pages from Ski-Doo Canada into an empty folder (one request per second):
   - previous years: `https://ski-doo.brp.com/ca/en/models/previous-models/<year>/<family>.html`, saved as `<year>-<family>.html`
   - current year: `https://ski-doo.brp.com/ca/en/shopping-tools/find-your-ski-doo.html`, saved as `cur-find-your-ski-doo.html`
2. `python3 -I skidoo_convert.py scripts/catalog <download folder> skidoo-out.json review.txt` turns each package's published specs into models and rules, one per engine, and lists the rules that need review.
3. `python3 -I merge_catalog.py src/data/fitment/snowmobile-catalog.json skidoo-out.json` replaces the Ski-Doo records in the catalog.
4. Update the year lists in the scripts for the new year, run `npm test`, and import or publish the result.

Ski-Doo keeps only the last three previous years online, so 2023 isn't available from them any more.
