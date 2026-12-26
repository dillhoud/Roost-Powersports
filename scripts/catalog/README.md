# Ski-Doo catalog import

How the Ski-Doo 2024–2027 (Canada) data in `src/data/fitment/snowmobile-catalog.json` was built, so it can be refreshed when a new model year comes out.

1. Download the model pages from Ski-Doo Canada into an empty folder (one request per second):
   - previous years: `https://ski-doo.brp.com/ca/en/models/previous-models/<year>/<family>.html`, saved as `<year>-<family>.html`
   - current year: `https://ski-doo.brp.com/ca/en/shopping-tools/find-your-ski-doo.html`, saved as `cur-find-your-ski-doo.html`
2. `python3 -I skidoo_convert.py scripts/catalog <download folder> skidoo-out.json review.txt` turns each package's published specs into models and rules, one per engine, and lists the rules that need review.
3. `python3 -I merge_catalog.py src/data/fitment/snowmobile-catalog.json skidoo-out.json` replaces the Ski-Doo records in the catalog.
4. Update the year lists in the scripts for the new year, run `npm test`, and import or publish the result.

Ski-Doo keeps only the last three previous years online, so 2023 isn't available from them any more.

# Arctic Cat catalog import

Arctic Cat only publishes the current model year. Each model page embeds every configuration (colour, track, gauge, starter, power steering) with its full spec sheet.

1. Download `https://www.arcticcat.com/en-ca/snowmobile/<year>/all`, then each model linked from it (`/en-ca/snowmobile/<year>/<model>`) into an empty folder as `<model>.html`, one request per second.
2. `python3 -I arcticcat_convert.py scripts/catalog <folder> ac-out.json review.txt` (set `YEAR` at the top first).
3. `python3 -I merge_brand.py src/data/fitment/snowmobile-catalog.json ac-out.json arctic_cat <new version>` replaces the Arctic Cat records. Because only the current year is online, keep earlier years by merging their saved `ac-out.json` too, or by editing the catalog in admin.

Equipment that's the same on every configuration of a track length is recorded as standard. Equipment that differs between configurations (e.g. G8 display with EPS, or Deluxe gauge without) is recorded as factory package equipment, and the rule note lists which configurations have which.

`merge_brand.py` works for any manufacturer.

# Polaris catalog import

Polaris's own site refuses automated reads, so the 2027 data comes from a Canadian Polaris dealer's model pages, which list every configuration by name (engine, track length, lug height, 7S display, ES, DYNAMIX).

1. Download `https://www.rmmotosport.com/en/new/snowmobile/polaris/` and each model page linked from it (`/en/new/snowmobile/polaris/<model>/`) into an empty folder as `m-<model>.html`, one request per second.
2. `python3 -I polaris_dealer_convert.py <folder> pol-out.json review.txt` (set `YEAR` at the top first). review.txt lists models with no track length named and details that aren't recorded.
3. `python3 -I merge_brand.py src/data/fitment/snowmobile-catalog.json pol-out.json polaris <new version>`.

Only what's in a configuration name is recorded, so Polaris standard equipment isn't included.
