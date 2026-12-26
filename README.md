# Roost

A CarGurus-style marketplace for **dealer** powersports inventory in **Canada** — ATVs, side-by-sides, snowmobiles and motorcycles — that also covers research: owner reviews you can filter, common problems by make and model, and every current brand discount.

## Canada only

Roost covers Canada only:

- All prices are in **Canadian dollars**, including MSRPs, listings, values and offers.
- Listings are in Canadian cities, shown by province or territory. Distances and odometers are in **kilometres**.
- The payment calculator starts with each province's sales tax (GST, PST, QST, RST or HST) and Canadian freight and PDI charges.
- Offers link to the brands' Canadian sites and use Canadian eligibility (Canadian Armed Forces, paramedics, registered farms).
- Recalls refer to **Transport Canada**.

## Dealers — how the marketplace works

Roost lists **dealer inventory only**. The flow:

1. **A dealer applies** at `/dealers/join` (linked as "For dealers" in the header). Applications land in **Admin → Applications**, and are emailed to `ADMIN_EMAIL` if email is set up.
2. **You create their account**: Admin → Applications → **Create their account** (prefilled from the application), or Admin → Dealers → **Add dealer**. You get a one-time password to send them. **Reset password** makes a new one and logs them out everywhere.
3. **The dealer logs in** at `/dealer/login` and gets a portal:
   - **Dashboard**: units live, listing views, leads, plus what to act on: units priced above market, units with no photos, units with lots of views but no leads.
   - **Inventory**: every unit with photo, price, deal rating, views, leads and days listed; one-click **Pending / Sold / Relist**.
   - **Add unit**: a full form (type, year, make, model, trim, price, hours/km, condition, owners, service records, VIN, stock #, features, description, photos, financing/delivery, status). It's matched to the research catalog automatically, which turns on the deal rating; the dealer can pick the model or choose "none".
   - **Upload CSV**: re-uploadable inventory file, matched by Stock # (or VIN) so units update instead of duplicating. Accepts common dealer-system column names (*Stock No, Unit Type, Internet Price, Odometer, Image URLs…*). Price changes are recorded as price drops. Optional "this is my complete inventory" marks missing units sold. Template at `/dealer/template.csv`.
   - **Leads**: every enquiry with phone, trade-in and financing interest; mark contacted / won / lost.
   - **Settings**: dealership details, where leads are emailed, default financing/delivery, password.
4. **Buyers contact the dealer** from the listing page. The lead is saved, shown in the dealer's portal and Admin → Leads, and emailed to the dealer (with reply-to set to the buyer) when email is set up. A hidden spam trap and a per-visitor limit keep junk out.
5. Every dealer gets a **public page** at `/dealers/<name>` with their details and inventory, plus a directory at `/dealers`.

**Photos** live in Vercel Blob; the database stores only their links, so moving to another image host later is a data migration, not a rebuild.
- **Thumbnails:** listing cards, the gallery and the dealer portal load resized WebP versions (e.g. a 150 KB photo becomes ~40 KB on a search card). Only photos in your own Blob store are resized; the site refuses to resize images from other websites, so it can't be abused as a free image proxy. Few sizes are generated and they're cached for a month, to keep Vercel image-optimization usage low.
- **Copying dealer photo links:** links in CSV uploads (and pasted links) point at the dealer's own website, which breaks when they redesign or delete a sold unit. Roost copies each one into Blob in the background (saving never waits), then swaps the copy into every listing that uses it. The same link is only ever copied once per dealer, so re-uploading a file doesn't re-copy anything. Copying resumes when the dealer opens their portal, plus a daily backstop job (`/api/cron/copy-photos`).
- **Safety:** the copier only fetches public http(s) addresses on standard ports (internal and cloud-metadata addresses are blocked, every redirect is re-checked), caps files at 15 MB, and only accepts real JPEG/PNG/WebP/GIF/AVIF bytes (never SVG). Links that can't work (not an image, blocked, 404) fail at once and the dealer sees "couldn't be copied" on their inventory page; temporary errors are retried up to 3 times.

**Sample listings** show only until the first dealer has a live unit, with a "Preview: sample listings" notice on search. After that the site shows real dealer inventory only (`SAMPLE_LISTINGS=off` turns samples off entirely).

**Security**: dealer passwords are hashed (scrypt); sessions are signed and end when the password changes; every portal page and action re-checks the session and only touches that dealer's own units and leads (tested: another dealer gets "not found").

### Switching dealers on (Vercel)

Needs the database and `ADMIN_PASSWORD` from the Admin setup below, then:

| Setting | What it does | Without it |
| --- | --- | --- |
| `SESSION_SECRET` | Signs dealer logins (any long random text) | Uses a key derived from `ADMIN_PASSWORD` |
| **Storage → Blob** store | Photo uploads (resized to 2000px in the browser first), copying dealer photo links into your storage, and resized thumbnails | Dealers paste photo links, shown as-is |
| `CRON_SECRET` | Locks the daily jobs (offer pages, photo copying) to Vercel's scheduler | Jobs only accept Vercel's scheduler user agent |
| `RESEND_API_KEY`, `EMAIL_FROM` | Emails each lead to the dealer, and applications to you | Leads are still saved and shown in the portal |
| `ADMIN_EMAIL` | Where new dealer applications are emailed | Check Admin → Applications |
| `SITE_URL` | Your domain, for links in emails | Uses the Vercel URL |

For email, create a free [Resend](https://resend.com) account, verify your domain, and set `EMAIL_FROM` to an address on it (e.g. `Roost <leads@roost.ca>`).

## What's in it

| Page | What it does |
| --- | --- |
| `/` | Search hero, categories, today's best deals, current brand discounts, top-rated models |
| `/listings` | Search with filters: type, deal rating, make, model, new/used, price, year, hours/km, distance in km, dealer offers (financing, delivery, full service records), **time on market** and **price drops only**. Sort by biggest price drop or longest listed. Every listing gets a **Great / Good / Fair / High / Overpriced** rating, an estimated monthly payment, and "Just listed" / "make an offer" badges |
| `/listings/[id]` | Price-vs-market analysis and meter, specs, **time on market compared with similar listings** and price history, **payment calculator** (down payment, term, credit, provincial sales tax, freight and PDI, and the brand's promo APR on new dealer units), **known issues flagged for that model year**, owner rating, brand offers that may apply, similar listings |
| `/value` | **What's my machine worth?** Trade-in, private-party and dealer retail estimates for any model, year and hours/km; how use changes the value; expected value a year out; known issues buyers will ask about; similar listings; and an optional "is this price fair?" check |
| `/research` | Compare models by owner rating, reliability, value, fewest serious issues, MSRP |
| `/compare` | **Side-by-side comparison** of up to 3 models: Canadian MSRP, estimated payment, owner ratings, reliability, serious known issues, value lost per year and after 3 years, horsepower, current offers and listings. The best in each row is highlighted, and the link can be shared. Tick **Compare** on up to 3 models (research cards, model pages, listings) and a bar at the bottom of the screen collects them, with a **Compare now** button. Picks are remembered in that browser. Also linked as "Compare with rivals" |
| `/research/[slug]` | Full model report: sub-ratings, new/used prices, current offers, common problems, filterable reviews |
| `/reviews` | All owner reviews. Filter by riding style (mud, dunes, trail, mountain…), rider experience, model year, minimum stars, verified owners, and "only reviews that mention problems". You can also sort by what matters most to you (e.g. best reliability first) |
| `/issues` | **Buyer's checklist** (named "Known issues" before): a searchable database of what to check on each model: symptoms, usual fix, typical cost, how much it's discussed, sources, recalls vs. bulletins vs. owner reports. Filter by model year |
| `/dealers`, `/dealers/[slug]` | Dealer directory and each dealer's public page with their inventory |
| `/dealers/join` | "For dealers" page and application form |
| `/dealer/*` | Dealer portal (login required): dashboard, inventory, add unit, CSV upload, leads, settings |
| `/deals` | Rebates, promo APR, and pro/industry, military, first-responder, farm & ag, loyalty and racer programs, filtered by "I am…" |

Filters apply instantly as you change them, the URLs can be shared, and everything still works with JavaScript turned off.

## Run it

```bash
npm install
npm run dev     # http://localhost:3000
```

Stack: Next.js 16 (App Router, server components), React 19, Tailwind CSS 4, TypeScript, Prisma + Postgres.

## Admin (`/admin`)

A password-protected area for managing **known issues** and **deals** without touching code:

- Add, edit, delete, publish or unpublish issues and offers
- Source links on issues (shown publicly so riders can read the original threads)
- "Mark checked" with a last-checked date, plus an overview of what's ending soon or hasn't been checked in 30 days
- Changes show on the public site immediately
- **Offer pages:** add each brand's Canadian offers page. The site checks them every morning (Vercel Cron, `vercel.json`) and flags any page whose offer text changed, showing the lines that were added or removed. Update your deals, then click **Mark reviewed**. A page that blocks automated visits, loads its offers with JavaScript, or has moved is flagged so you check it by hand.

### Setting it up on Vercel

1. **Password:** Project → Settings → Environment Variables → add `ADMIN_PASSWORD`.
2. **Database:** Project → Storage → Create Database → **Neon (Postgres)** → free plan → connect to this project. This adds `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
3. **Redeploy.** The build creates the tables automatically.
4. Visit `/admin`, log in, and click **Load starter content** to copy the current sample issues and deals into the database.
5. Optional: add `CRON_SECRET` (any long random text) so only Vercel's scheduler can trigger the daily offer-page check. Without it, the check only accepts Vercel's scheduler and skips pages checked in the last 6 hours.

Until a database is connected, the public site runs on the bundled sample data and the admin shows these steps.

### Local development

```bash
cp .env.example .env      # point DATABASE_URL at a local Postgres
npx prisma migrate dev    # create tables
npm run db:seed           # optional: load starter content
npm run dev
```

## Snowmobile listings (dealer portal)

When a dealer picks **Snowmobile** on **Add unit**, the year, make and model boxes become a fitment-aware picker: year → manufacturer → model family → exact model → track/package → factory equipment → aftermarket modifications. Each step only offers what was sold for the choices before it, and year, make, model and trim fill themselves in.
- **Older year / not listed** and **Other / not listed** switch to typed year, make and model, since the catalog covers 2024 onward. Those listings are saved without fitment.
- When saving, the server checks the configuration against the live catalog. The listing stores it in `Listing.fitment`: the catalog version, the answers (so editing resumes where the dealer left off), the exact model, and each piece of equipment with its origin.
- The public listing page shows an **Equipment** section grouped as factory, dealer-installed, added after the factory, and not known, with how far the configuration is verified.
- Spreadsheet uploads don't carry fitment. A dealer can add it later by editing the unit.
- The old admin-only form was removed. Its table (`SnowmobileListing`) is kept so no saved rows are lost.

- **Catalog as data:** `src/data/fitment/snowmobile-catalog.json` (versioned) holds trims, packages, features and fitment rules. Rules can target years, a year range, manufacturer, family, trim, package and market. A more specific **exclusion** beats a broader allow rule.
- **Rules engine:** `src/lib/fitment/engine.ts` is shared by the form, the options API (`GET /api/snowmobiles/fitment/options?year=&manufacturer=&family=&trim=&package=`) and server-side validation, so all three agree.
- **Where equipment came from:** factory standard, factory option, factory package, dealer-installed accessory, aftermarket or unknown. Fields like the gauge/display offer an "Aftermarket display" choice, so a later swap is never recorded as factory.
- **"I don't know"** is allowed for trim, package and every equipment item. The listing is then marked unverified rather than forced to guess.
- **Verification:** a listing only shows "Catalog verified" when every fact comes from a trusted source. Listings store the catalog version they were checked against.
- **Server checks** the whole configuration again on save, and rejects impossible combinations with a clear message.
- **Tests:** `npm test` runs the engine tests (`src/lib/fitment/engine.test.ts`).

**Catalog data:**
- **Ski-Doo 2024–2027 (Canada)** comes from Ski-Doo's own Canadian model pages, read December 2026. It covers 14 families, 106 models (one per package and engine), the track lengths per year, and 1,000+ equipment rules for gauge, track, starter, reverse, front shocks and skis. Where Ski-Doo lists several values without saying which is standard, the rule is marked *needs review*. Filter for these under **Catalog → Equipment rules → Needs review**. How it was built: `scripts/catalog/README.md`.
- **Scope:** Canadian models only, 2024 onward. Ski-Doo 2023 couldn't be included anyway, because Ski-Doo no longer publishes 2023 specs online.
- **Arctic Cat 2027 (Canada)** comes from Arctic Cat's Canadian model pages, read December 2026. It covers 11 families and 33 models, built from every published configuration: track, gauge, starter, reverse, power steering, front shocks and skis. Arctic Cat only publishes the current year, so 2024–2026 aren't included.
- **Polaris 2027 (Canada)** comes from the configurations a Canadian Polaris dealer lists for each model, read December 2026, because Polaris's own site refuses automated reads. It covers 16 families and 45 models (one per engine): track lengths, and where the configuration names show them, the 7S display, electric start, lug heights and DYNAMIX shocks as factory options. Polaris 2024–2026 and Polaris standard equipment aren't included. Add them, or correct anything, with the Google Sheet or the catalog editor. How it was built: `scripts/catalog/README.md`.
- **Google Sheet spec database** (**Catalog → Import & JSON**): for brands whose websites can't be read automatically, keep specs in a Google Sheet with a *Models* tab and an *Equipment* tab, in plain wording such as "Gauge / display" and "Factory option". Share it as "Anyone with the link: Viewer", paste each tab's link, and click **Sync now**. The rows go into the draft: they replace that brand's unverified sample data and any earlier sync, new equipment wording is added automatically, and bad rows are listed by row number. Rows marked `verified: yes` are saved as admin verified; the rest are marked needs review.

### Catalog editor (`/admin/catalog`)

Correct the catalog without touching code:

- **Draft, then publish.** Editing any model or rule starts a private draft. Dealers keep using the live version until you publish. Every published version is kept, and **Roll back to this** republishes an older one as a new version, so history stays in order. Saved listings keep the version they were checked against.
- **Models & packages**: add or edit trims, the years they were sold, packages, engine, markets, source and confidence.
- **Equipment rules**: add or edit rules with conditions, allowed values with their origin, exclusions, source and confidence. Each rule reads as a sentence and can be filtered by equipment and make.
- **Import & JSON**: CSV import for models or rules (adds new ones, replaces matching ids), JSON merge or full replace, a raw JSON editor for adding equipment types and values, and JSON download of any version.
- **Before publishing**: an integrity check (broken references, duplicates, bad values or years) blocks publishing until it's clean. **Listings affected** shows which saved listings would be offered different choices, or whose saved factory equipment would no longer be valid.
- **Preview form**: try the dealer form against the draft or the live catalog, starting from any model, and see exactly how a configuration would be saved. Nothing is saved.

Still to build: VIN prefill, other machine types, and showing these listings on the public site.

## Data — important

This is a **working prototype on sample data**:

- `src/data/catalog.ts` — 30 real models with approximate Canadian MSRPs (CAD) and specs. The MSRPs are estimates, so check them against each brand's Canadian price list.
- `src/data/issues.ts` — common problems written as recurring owner-discussion themes. Mention counts are illustrative, and there are no thread links.
- `src/data/promos.ts` — offers are **illustrative**. "Verify" links go to each brand's site.
- Listings (`src/lib/listings.ts`) are dealer-only. Each has trim, VIN/serial, price type (negotiable or no-haggle), condition grade, number of owners, service records, modifications, financing and delivery flags, dealer postal code, listed/updated dates and a status (active, pending, sold, expired). Sold and expired listings are hidden from search.
- Listings come from dealers (database). Until the first dealer has a live unit, generated sample listings show instead, with a notice. Reviews (`src/lib/reviews.ts`) are still **generated** sample data.

The market-value model (`estimateMarketValue`) uses MSRP, a depreciation rate for each model, age, and hours/km compared with typical use. Deal ratings compare the asking price to that estimate.

## Going to production — next steps

1. **Automatic inventory feeds:** dealers upload CSVs today. Next: scheduled pulls from dealer systems (Lightspeed, DealerSpike/ARI feeds) so inventory stays in sync without uploads.
2. **Market value:** train it on real sold and listed prices (and Canadian Black Book powersports values if licensed) instead of the formula.
3. **Common issues:** collect Reddit posts through the official Reddit API (respect its terms and rate limits) and forums where permitted. Group them into themes with an LLM, link to the original sources, and have a person review them. Pull recalls from Transport Canada's motor vehicle recalls database.
4. **Reviews:** user accounts, VIN or receipt check for the "verified owner" badge, and moderation.
5. **Deals:** track each brand's Canadian offers page, using partnerships or scheduled scrapes with human review. Store the date each offer was last checked and show it.
6. Add a database (Postgres + Prisma), saved searches and price-drop alerts, and side-by-side model comparison.
