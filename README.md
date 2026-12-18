# Українці FFB — v0.24.0

Private source repository. Production branch: main.
Public website: https://ukrffb.de.

## Current design
- At city level the public map shows an illustration (if configured by stable GeoJSON ID) and official city name, with no visible city polygon. Fürstenfeldbruck uses the illustrated Kloster Fürstenfeld. City polygons remain in the data and editor for hierarchy and editing. City artwork uses a Leaflet point marker with zoom scaling (60%, 80%, 100% at zoom 10, 11, 12; city name font remains unchanged); outgoing territory/point layers are removed before incoming layers are added, including during zoom transitions. Districts and local areas retain their original polygons and text labels.
- Four map levels: cities (10–12), districts (13–14), local areas (15–16), individual places (17–19). A place or territory outside a higher-level polygon is visible earlier; legacy polygons default to district level. The private zone editor sets the level; geographic containment is calculated automatically (at least 95% of the child polygon area); the editor can preview automatic visibility or show each level separately.
- Responsive illustrated portal and PWA shell; design assets live in `assets/design/`.
- Existing Leaflet map, points, zones and editor workflow are retained; FFBMap opens its original route.
- Artwork loading: hero preload, versioned cache-first images, deferred service-worker registration and nonblocking runtime cache writes.

- FFBMap uses the Design 03 header, responsive bottom navigation and illustrated catalog; Leaflet and map data remain unchanged.

- Word sprint: the self-contained `sprint/` module uses the same artwork and root service worker. It is linked from the home and guide pages; `?theme=documents` opens a selected dictionary. Progress remains in browser storage.

## Code organization
- `core/config.js`: product settings, version, artwork version and community URLs.
- `core/runtime.js`: shared browser language preferences, standalone detection and service-worker registration.
- `core/design-data.js`: portal translations and article links; `core/design-app.js`: page rendering and event handling.
- `core/public-files.js`: the single explicit public allowlist, used by build and service worker. Never add Studio source here.
- `core/app.js`: public map logic; map data remains in `data/`; editor code remains in `editors/`.
- Production artwork revision is generated from illustration bytes at build time; static HTML/CSS and runtime config are updated automatically. The source revision is a local-preview fallback.
- See `docs/ARCHITECTURE.md` for component boundaries and the maintenance checklist.

- Regression tests: `node tests/smoke.mjs` (portal modes, translations, offline routes, artwork cache reuse).

## Publish
- Node.js 22 or newer.
- Build and test: `node build.mjs` (or `npm run check`)
- Deploy only after the successful build: `npx wrangler deploy`. Cloudflare's configured build command must be `node build.mjs`.
- Cloudflare Workers Static Assets, root directory /, preview URLs disabled. The production custom domain and disabled temporary/preview URLs are declared in wrangler.jsonc.
- Only explicit allowlist files and the Cloudflare _headers configuration enter dist/. _headers is processed by Cloudflare rather than served as a public asset. Editor pages, editors/, draft storage, editor navigation, preset library, docs/ and repository config remain private. Browser-delivered JS and data are public.
- No secrets or tokens in this repository.

## Local administration
Serve the repository root locally (not dist/) using `python3 -m http.server 8000`, then open http://localhost:8000/admin.html. Browser storage is origin-specific; export drafts before changing origin. The existing editor workflow is retained. Open `content-editor.html` from Studio to edit article links, daily tips and portal translations; export `design-data.js` for `core/` and keep JSON backups separately from map backups. The public website has no administrative endpoints.

## Protected online Studio (not activated)
The optional Studio build publishes only editor-specific files under /studio/ and reuses shared public resources. Production STUDIO_ENABLED remains false until a Cloudflare Access self-hosted application protects ukrffb.de/studio and ukrffb.de/studio/* with an allow policy for the owner only. Verify unauthenticated access is denied before enabling; never use a public bypass. The intended entry is https://ukrffb.de/studio/admin. Drafts are stored in the browser, and export/import remains unchanged. Publishing data still requires a commit to main. Do not enter credentials or tokens into source files.

## Verification
Build validates JS syntax, JSON, local HTML links, cache manifest and the exact output allowlist. Each build fingerprints the output resources and embeds SHA-256 digests in the service worker. It serves a complete release snapshot and waits for existing controlled tabs to close before activating an update. The build runs smoke tests, shared data/content validators and a generated-release service-worker test before replacing dist/. GitHub Actions repeats the build on main pushes and pull requests. Browser/device testing must be performed separately.
See docs/ for editor instructions, architecture and changelog.
Leaflet 1.9.4 is bundled under BSD-2-Clause; see assets/vendor/leaflet/LICENSE. Map tiles remain external and are not precached.
