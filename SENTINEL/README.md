# Sentinel Brand Hub

Internal brand hub for Sentinel OHS Consulting. On the Globtek site it is served at `/sentinel` only. It is not linked from the public navigation, footer, or admin menu, and responses are marked `noindex`.

The hub serves the brand guide, asset library and signature studio behind a shared-password login. Names are held in a signed, HttpOnly cookie for an eight-hour session; no database is used.

The shared password is set in the site application. It is not stored in the database.

## Source and build

- `public/` contains the hub pages, scripts and brand assets.
- `worker/index.js` handles authentication and protected responses.
- `bash scripts/build.sh` embeds the public files into `dist/server/index.js`.
- `node scripts/validate-artifact.mjs` validates the deployable Worker.
- `node --test tests/auth.test.mjs` checks login, session integrity, route protection and logout.

Configure `HUB_PASSWORD` and `HUB_SESSION_SECRET` as runtime secrets through Sites. No production secret values belong in the repository. Changing the signing secret expires existing sessions.

`node scripts/dev.mjs` runs the local preview with development-only credentials defined in that script. These are not used in production. The hosted site's existing Sites access policy remains in force.

The optional banner rebuild script uses Sharp and the installed Eudoxus font. Akkurat font files are still required for accurate body-font rendering where that font is not installed locally.
