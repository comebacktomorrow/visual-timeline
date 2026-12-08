# Contributing to Visual Timeline

Bug reports and feature requests are welcome as
[GitHub issues](https://github.com/comebacktomorrow/visual-timeline/issues);
pull requests too. This page is the developer guide: repository layout, running
the pieces locally, testing, and releasing. For what the panel does and how to
use it, see the [README](README.md).

## What's in the repository

- `src/` — the **Grafana app plugin**, which bundles two nested plugins:
  - the **panel**, which draws the timeline and multiview grid;
  - the **Visual Timeline data source**, frontend-only, which answers panel
    queries with hosts and their frames as rows (`src/shared/sources.ts` does
    the filtering and the data frames), feeds the Site/Host variables and the
    ad hoc filter bar (`src/datasource/variables.tsx`), and answers annotation
    queries. Its connections: **HTTP folder** (`src/datasource/folder/`: path
    templates, listings and the walker, reading a web folder or public bucket
    through its one proxy route, #125) and **Demo data**. It also bundles the
    starter dashboard (`src/datasource/dashboards/`).

  The panel reads frames from any data source whose rows have a time, an
  image and a host (`src/shared/frameRecords.ts`, #126).

The panel renders with a framework-free core (`src/vt/`, entry point
`src/core.ts`).

The reference backend (a Cloudflare Worker over R2, or self-hosted), the
standalone viewer and the fleet simulator live in their own repository,
[comebacktomorrow/visual-timeline-backend](https://github.com/comebacktomorrow/visual-timeline-backend). The viewer
draws with this repository's core: it carries `src/core.ts` bundled as
`vt-core.js`, pinned to a release of this plugin, so a core change reaches
it when that repository moves its pin. The plugin reads the backend through
Infinity like any other source, and doesn't depend on it.

For what the panel does and how users set it up, the [README](README.md) is
the source of truth: it is also the plugin's page in the Grafana catalog.

## Repository layout

| Path                                                          | What                                                                                                                                                                                                                                |
| ------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/`                                                        | Grafana app plugin source (create-plugin scaffold; `npm run build` → `dist/`): `plugin.json` + `module.tsx` are the app                                                                                                             |
| `src/panel/`                                                  | the nested panel (`savvycocoa1919-visualtimeline-panel`, an id dashboards depend on: never change it)                                                                                                                               |
| `src/datasource/`                                             | the nested data source (`savvycocoa1919-visualtimeline-datasource`): its connections (`folder/`: HTTP folder; demo data), config page, health check, variables                                                                      |
| `src/core.ts`, `src/vt/`, `src/theme.ts`, `src/shared/`       | shared code: the framework-free timeline core (`src/vt/`, typed modules with no React or Grafana imports; `src/core.ts` is its entry point and only re-exports; `npm run build:web` bundles it), the theme mapping, frame records   |
| `webpack.config.ts`                                           | extends the scaffold's webpack config (copies the nested plugins' logos)                                                                                                                                                            |
| `tests/`                                                      | Playwright e2e specs; `tests/folder-fixture/` is the frames the dev stack serves (nginx, PostgreSQL, Loki)                                                                                                                          |
| `demo/`                                                       | zero-setup Grafana demo (`docker compose -f demo/docker-compose.yml up`)                                                                                                                                                            |
| `grafana/`                                                    | provisioning for the Grafana demo                                                                                                                                                                                                   |
| `docs/FOLDERS.md`, `docs/DATA-SOURCES.md`                     | reading frames: from a web folder or bucket, and from existing data sources                                                                                                                                                         |
| `docs/MIGRATING-2.0.md`                                       | moving 1.x dashboards                                                                                                                                                                                                               |
| `docs/SUBMISSION.md`                                          | the Grafana catalog submission checklist                                                                                                                                                                                            |
| `docs/UPSTREAM-UPDATES.md`                                    | runbook for Dependabot, scaffold and security updates                                                                                                                                                                               |
| `docs/TIME_AXIS_PROPOSAL.md`                                  | design record for the Grafana-matching time axis                                                                                                                                                                                    |

## Development

- `npm run build` builds the app and its nested panel and data source into
  `dist/` (`dist/plugin.json` + `module.js`, `dist/panel/`,
  `dist/datasource/`). It uses webpack with the configuration in `.config/`,
  which is managed by Grafana plugin tools, so don't edit it. The root
  `webpack.config.ts` extends it.
- `npm run server` starts the scaffold's dev Grafana on `:3000` (that's
  separate from the README's Docker demo on `:3300`); `npm run dev` rebuilds on change.
  With no `dist/` yet (a fresh clone), its `build-plugin` service builds the
  plugin first, so `docker compose up` alone works; once `dist/` exists it
  does nothing.
- The dev stack (`docker compose up`) also runs what the e2e tests read
  frames from: nginx serving the folder fixture with JSON and HTML listings
  (`vt-folder`, port 8098), PostgreSQL holding the same frames as rows
  (`vt-postgres`), and Loki holding them as log lines (`vt-loki`, seeded by
  `vt-loki-seed`). All come from `tests/folder-fixture/`;
  `node tests/folder-fixture/generate.mjs` regenerates it.
- `npm run e2e` runs the Playwright suite against the dev Grafana.
- `npm run test:ci` runs the unit tests, `npm run typecheck` and
  `npm run lint` check types and style.
- `npm run build:web` bundles `src/core.ts` as the `VTCore` global into
  `perf/vt-core.js` (gitignored), for the scrub benchmark. The backend
  repository's standalone viewer builds the same bundle from a release of
  this one.
- `src/core.snapshot.test.ts` snapshots the core's exports, the `VTCore`
  global and the rendered demo DOM. A change there is either a mistake or a
  deliberate change to output; for the latter, update with
  `npx jest -u src/core.snapshot.test.ts` (it bundles the core itself) and
  review the snapshot diff in the same PR.
- `npm run bench:scrub` measures what a cursor move costs with 20 sources;
  see [perf/README.md](perf/README.md) for options and the baseline.
- Changes to any `plugin.json` (`src/`, `src/panel/`, `src/datasource/`,
  including the data source's proxy `routes`) need a restart of the Grafana
  server.

## Upstream updates

Taking in Dependabot, scaffold and security updates has its own runbook:
[docs/UPSTREAM-UPDATES.md](docs/UPSTREAM-UPDATES.md).

## Releasing

Releases are cut from tags.

1. Turn `## Unreleased` in [CHANGELOG.md](CHANGELOG.md) into a dated entry for
   the new version (`## 1.0.0 (2026-10-09)`). The release workflow takes the
   release notes from the **first** `## ` section, so it must be the version.
2. Bump `version` in `package.json`; `plugin.json`'s `%VERSION%` is filled in
   from it at build time.
3. Push a tag named `v<version>` (for example `v1.0.0`). The workflow fails if
   the tag doesn't match `package.json`.

The `Release` workflow (`.github/workflows/release.yml`) builds and packages
the app with `grafana/plugin-actions/build-plugin` and creates a **draft**
GitHub release with `savvycocoa1919-visualtimeline-app-<version>.zip` and its
`.zip.sha1`, and attests the zip's build provenance (`gh attestation verify
<zip> --repo comebacktomorrow/visual-timeline`). Publish the draft to make
those links public; they are what the grafana.com submission form asks for.
Signing waits for the catalog review: see [docs/SUBMISSION.md](docs/SUBMISSION.md).
