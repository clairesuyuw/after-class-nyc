# AFTER CLASS NYC

[Visit the live site](https://after-class-nyc-student-perks.dappledwood5.chatgpt.site/)

Find student discounts, free admission and happy hours across New York City. Choose an activity, search near a campus, or save a deal for later. Students can share a discovery with a photo and import place details from Google Maps.

## Run locally

Use Node.js 24. No dependency installation is needed.

```sh
node scripts/build.mjs
node scripts/preview.mjs
```

Open [the local preview](http://localhost:5188). The preview uses a separate local folder for community notes. Rebuild and restart the server after changing files.

## Run tests

```sh
node scripts/build.mjs
node --test tests/*.test.mjs
```

## Project layout

- `public/` contains the interface, listings, photo credits, fonts and map assets.
- `worker/` handles submissions, photo storage, votes, reviews and Google Maps link expansion.
- `scripts/` builds the site and runs the local preview.
- `tests/` checks the API, moderation rules, map import and school search.

The hosted app needs a Worker and an R2 storage binding named `BUCKET`. The build creates `dist/server/index.js`. The live site's hosting configuration, moderation credentials and student submissions are excluded from this repository. GitHub Pages alone cannot run the submission API.

## Directory

43 curated entries, with 18 additions reviewed December 11, 2026: 5 university-published student offers, 4 other student offers, 6 official happy-hour/weekly specials, and 3 third-party leads. The last group comes from 5PM.NYC and is explicitly unverified by merchants. Entries contain source, eligibility, branch and conditions. Public happy hours are distinct from student offers and alcohol requires 21+. Do not infer a discount applies at all branches. 37 mapped locations represent 35 offers. New pins are approximate NYC Planning GeoSearch address points; not walking directions. School eligibility is separate from nearby campus geography. BMCC-specific offers do not imply all CUNY eligibility.

Third-party listing sources: https://5pm.nyc/morningside-heights/ and https://5pm.nyc/fort-greene/. Short factual summaries only; original descriptions, images and ratings are not copied. Official sources are linked per entry.

## Community tips

`POST/GET /api/submissions`, `PUT/DELETE /api/submissions/:id`. R2 saves shared tips across visits/devices; unreviewed posts stay out of the main directory and are not automatically pinned. A cryptographically random browser key grants editing/removal for that browser; only its SHA-256 hash is stored server-side and never returned. Clearing browser data loses editing access. Inputs are bounded and escaped, sources must be HTTPS, writes require same-origin and a valid browser key, and per-isolate rate limiting/honeypot reduce casual spam. This is a classroom-scale public contribution workflow, not a production moderation system. No user account or private student data is requested. Do not put private IDs or contact details in public contributions.

## Classroom student-access demo

The optional student access dialog explicitly simulates school-email or student-ID verification. It is not real authentication, enrollment verification or server authorization. A fictional .edu email or locally selected sample image lets users try the flow. No email is sent; no email, school or image is uploaded or retained. Only a sessionStorage demo flag persists in the tab session. Real deployment of student verification would require a verified identity/email provider and an actual review process. Merchant-specific eligibility always still applies.

## Map

Leaflet 1.9.4 is bundled with its license. Wheel zoom follows the pointer, with fine zoom steps and support for pinch gestures. OpenStreetMap tiles have visible attribution. School/neighborhood filters support 0.5–5 straight-line miles, marker/list synchronization and official/address source links. Online offers and unconfirmed addresses have no pins. Tiles require network access; nearby filters and address links remain available without tiles.

## Interaction and contributions

- Drag, swipe or use arrow keys to center an activity poster. Tap the center poster or press Enter to crumple the print and follow it to the filtered results. Food and Drinks can overlap when one offer covers both. Below the directory, a rotating hanger rack shows up to 12 photo tickets at once. Drag to browse all matching deals, or draw a random one.
- Two opposing photo rows let students pick their school. School, promotional and historical building images have per-school sources in public/campuses.js. The selected photo expands into the demo form.
- Photo cards reveal black panels with white offer text on hover, tap or keyboard focus. The nearby distance scale covers 0.5–5 miles in 0.1-mile increments. Saved deals use the existing browser storage key and open in a pass wallet, four per page. All 43 entries have merchant-published images with photo-source links/credits in offer details. Images can show brand products, other branches or ticketed exhibitions; they do not establish that a pictured item is covered by an offer. Google Maps photos were not scraped: the official Places Photo API requires an API key and attribution. Google Maps place/directions links remain available. Photo optimization preserves content; originals and research are outside the deployable checkout.
- The school combobox includes 112 NYC schools/campuses, drawn from NYSED's NYC judicial districts, CUNY's directory and current campus sources. Current names are used for Northeastern NYC, IE New York College and Manhattan University. Aliases support abbreviations and selected Chinese names; keyboard arrows, Enter and Escape are supported. An unlisted school can be entered manually. This list is for the classroom demonstration, not enrollment verification.
- The student-access dialog now opens on a deliberate button click, preserving the new first-screen experience. Its LATEST ticker shows source-review dates and recently added offers, supports pause, and stops for reduced motion. The demo does not send email or upload student IDs.
- Student discoveries require a photo, place/address, description and category. Paste a Google Maps link or place text to suggest editable location fields. The Worker attempts to expand short links and read public place metadata. Results depend on the link and Google availability. Contributors provide photos, offer terms and any public source. Images are previewed locally, downscaled to 1600 pixels and re-encoded as JPEG before upload; raw image metadata is not copied. Source files up to 10 MB are accepted by the UI; processed photos must be below 3 MB. The Worker checks actual image signatures, body size, allowed categories, same-origin and ownership. Images use R2 with their parent submission; removing a submission also removes its image. The image URL serves only a current parent submission and is not cached.
- Existing text-only contributions remain visible. Editing them requires the new required image and description. Student discoveries have their own category and borough filters and Google Maps location links. Approved discoveries join directory results without automatic map pins.
- Static script/style links are content-hashed in the generated HTML so returning visitors load the updated interactions.

## Community and review

The floating quick menu opens the four destinations. Community notes fan out on scroll. Show all at once or reduced motion disables folding. Owners can edit and confirm deletion directly on their notes. Guide picks fill open spaces until six discoveries are available. New posts use an explicit preview with drag-to-publish and a button alternative.

Hearts use the existing local wallet. A like is stored in R2 once per browser key and revision. Removing a like removes that vote. This classroom mechanism does not establish unique student identities. Popularity alone cannot promote a note.

At /review.html, select the private reviewer .key file, then choose Unlock. Check the offer, validity, address, eligibility and evidence. Five likes and a reviewed HTTPS source are needed to approve an entry for All deals. Keep in community declines a submission. Remove from All deals revokes an approval. Editing creates a new revision with fresh votes and no inherited approval. Refresh the directory to see decisions. Lock the reviewer page after use.

Review access is disabled by default in a fresh checkout. To configure a separate instance, generate a random high-entropy reviewer key and keep it outside this repository. Set `REVIEWER_SHA256` to the lowercase SHA-256 digest of the key at build time, then rebuild. Only use the corresponding key with your own instance. Never commit the key.
