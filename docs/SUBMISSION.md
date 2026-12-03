# Submitting to the Grafana plugin catalog

The steps to get Visual Timeline 2.0 into the catalog, written for whoever
(person or agent session) picks this up. Tick items off in the PR that
completes them, and delete this file once the plugin is published and signed.
Submitting is the maintainer's call: an agent prepares, the maintainer
submits.

**State as of 2026-12-02:** 2.0's code and docs are merged (#130 to #158),
with the pre-release audit's fixes (#167), dependency updates (#168, #180),
the create-plugin 10 scaffold (#178) and backlog fixes (#179).
Video clips (#157, #158) are labelled experimental. 2.0.0-rc.1 is the
pre-release (section 2).
Grafana's review declined 1.2.3 because using it meant running this
project's backend or building one to its API; 2.0 removes that: the panel
reads frames from any data source, and the Visual Timeline data source reads
web folders and public buckets, with no API of its own. Private buckets are
planned for 2.1 (a small Go backend in the data source), so 2.0 is still
frontend-only.

## Facts to keep straight

- **Plugin ids are permanent** once published. The app id is the catalog
  entry. The panel id is what every dashboard stores: never change it.
- **The grafana.com org is `savvycocoa1919`** (the id prefix). Publishing and
  signing must happen from that org; you need to be an admin of it.
- **Every `plugin.json` change needs a Grafana server restart** wherever it's
  deployed. 2.0 changes the data source's `plugin.json` (the `folder` route
  replaces the API route).
- **grafana.com is blocked in Claude Code cloud containers.** The validator's
  network checks (org lookup, link checks, the Angular-pattern list) fail
  there. Use the release workflow's validator run (below) or a local machine.
- **Accepted (CI only):** one high, `react-router` 6.30.6
  (GHSA-x8j4-g9rr-8j87), only through `@grafana/ui`, with no fixed 6.x
  release; listed in `.github/audit-accept.toml` until 2027-03-02. The
  latest validator didn't flag it on 2026-12-02. Also two dev-tooling
  Dependabot alerts dismissed as "tolerable risk, dev tooling only". CI's
  advisory gate is high/critical only, matching the catalog validator.
- **The validator doesn't read CI's accept list,** so nothing can be
  accepted for the catalog. New advisories land in osv before `npm audit`
  (eight arrived between 12 November and 2 December), so re-run the latest
  validator right before submitting (see `docs/UPSTREAM-UPDATES.md`,
  "Security gate").
- **The Grafana API compatibility check is report-only** (since 2.0's M4):
  `useFieldConfig` changed its type in Grafana 13.3.0, which the check flags
  against the 12.0 minimum. The plugin still runs on 12.0 and later: e2e
  runs on 12.0, 12.2, 12.4, 13.1, 13.3 and nightly.

## 1. Before the release

- [ ] Merge any open PRs that should be in 2.0 (check
      [open PRs](https://github.com/comebacktomorrow/visual-timeline/pulls)).
      Dependabot #166 (sign-plugin 4) waits for a move to Node 24.5 or
      later; CI and the release workflow use Node 22.
- [x] **Screenshots.** The catalog shows `info.screenshots` from
      `src/plugin.json`: 2.0's demo stack on real data
      (`docker compose -f demo/docker-compose.yml up`), Rivers
      (`/d/vt-rivers`, dark) and The Sun (`/d/vt-sun`, light), so reviewers
      see both themes. Shot in headless Chromium at 1150 × 2 px, then scaled
      and `pngquant`ed under webpack's 244 KiB asset warning: Rivers at
      1500 px, `--quality=55-75`; The Sun at 1725 px, `--quality=60-80`. A
      256-colour palette can't hold dozens of photos, so the frames lose
      some colour; full colour would be about 730 KB each (JPEG or PNG),
      which builds but warns. Retake Rivers only when a load has every chip
      and gauge line: USGS answers about 4 requests a second, and the
      dashboard sends 12. `screenshot-dashboard.png` (1.x) stays in
      `src/img/`, unlisted: the published 1.2.3 listing's README loads it
      from `main`.
- [ ] Run `docker compose up` from a clean clone and open each provisioned
      dashboard (the list is in the testing guidance below).

## 2. Cut the release

**First, the pre-release.** The release PR sets version 2.0.0-rc.1 (in
`package.json` and `package-lock.json`) and the CHANGELOG section
`## 2.0.0-rc.1`. Cut it with the steps below, using `2.0.0-rc.1` for the
version, and publish it as a GitHub **pre-release** (tick "Set as a
pre-release"). Don't submit it: install its zip on a real Grafana and try
it. Then a second PR sets 2.0.0
(`npm version 2.0.0 --no-git-tag-version`), renames the CHANGELOG heading
to `## 2.0.0 (<date>)` and drops its pre-release line, with any fixes the
pre-release turned up (another rc if they're large). Cut 2.0.0 the same
way, publish it as the latest release, and submit that.

The steps for 2.0.0 (for another version, substitute its number):

- [ ] Tag the merge commit on `main`:
      `git tag v2.0.0 && git push origin v2.0.0`. The tag must match
      `package.json` or the workflow fails.
- [ ] Watch the **Release** workflow (`.github/workflows/release.yml`). It
      builds, runs `@grafana/plugin-validator` (pinned by the action) on
      `savvycocoa1919-visualtimeline-app-2.0.0.zip`, attests the zip's build
      provenance, and creates a **draft** GitHub release with the zip and
      `.zip.sha1`.
  - [ ] Read the validator step's output. Expect no errors; the only
        expected warning is "unsigned plugin".
  - [ ] Run the latest validator too, from a machine that can reach
        grafana.com:
        `npx -y @grafana/plugin-validator@latest -sourceCodeUri https://github.com/comebacktomorrow/visual-timeline/tree/v2.0.0 savvycocoa1919-visualtimeline-app-2.0.0.zip`
        Expect no errors and the one warning "unsigned plugin" (the
        accept list moved out of `osv-scanner.toml`, so the validator no
        longer warns that it's ignored). (With `--cache .cache/npm` the
        React 19 check fails to start; use npm's default cache.)
- [ ] Check the attestation:
      `gh release download v2.0.0 --pattern '*.zip' && gh attestation verify savvycocoa1919-visualtimeline-app-2.0.0.zip --repo comebacktomorrow/visual-timeline`.
- [ ] **Replace the draft's release notes**, then **publish** it. The build
      action writes its own boilerplate, not the changelog: paste the
      version's CHANGELOG section instead, e.g.
      `git show v2.0.0:CHANGELOG.md | awk '/^## / {s++} s == 1' | sed 1d`.
      The zip and sha1 links only work once it's published.

## 3. Submit on grafana.com

Sign in as an admin of the `savvycocoa1919` org, open **My Plugins**, then
**Submit New Plugin** (or the declined submission's update, if the form
offers one):

- **OS & Architecture:** Single. The plugin is frontend-only, with no
  backend binaries.
- **URL:** the published release's `.zip` asset link.
- **Source code URL:** `https://github.com/comebacktomorrow/visual-timeline/tree/v2.0.0`
- **SHA1:** the contents of the `.zip.sha1` asset.
- **Provisioning provided for test environment:** yes (see below).
- **Signature level questions:** a community plugin (free, open source,
  Apache-2.0).
- **Testing guidance** (a draft for the maintainer to review; it follows the
  form's "steps to install, configure, and use", and leads with the
  provisioned environment, as
  [Help us test your plugin](https://grafana.com/developers/plugin-tools/publish-a-plugin/provide-test-environment)
  asks):

  ```text
  Visual Timeline is an app plugin with two nested plugins: a panel (savvycocoa1919-visualtimeline-panel) and a data source (savvycocoa1919-visualtimeline-datasource). Frontend only, no backend binary. Requires Grafana 12.0 or later.

  Since the 1.x review: the panel now reads frames (rows of time, image URL and host) from any data source, and the data source reads timestamped images from a web folder or a public S3 bucket. Neither needs a backend or API of this project's.

  1. QUICK START: PROVISIONED TEST ENVIRONMENT
     git clone https://github.com/comebacktomorrow/visual-timeline
     cd visual-timeline && git checkout v2.0.0
     docker compose up
     The first run compiles the plugin inside a Node container (a few minutes); no other commands or configuration are needed. Grafana then runs at http://localhost:3000 with anonymous admin access, alongside an nginx folder of test images, PostgreSQL and Loki, each holding the same test frames.

     Provisioned data sources:
     - Visual Timeline (demo): Demo data.
     - Visual Timeline (folder, HTML) and (folder, JSON): the HTTP folder connection on the nginx folder, one per listing format; Visual Timeline (folder, expected): the same folder, promising a frame every 3 minutes.
     - PostgreSQL (frames), Loki (frames), TestData DB: stock data sources holding frames.

     Provisioned dashboards:
     - Provisioned Visual Timeline dashboard: a timeline and a multiview grid on demo data.
     - Visual Timeline — any data source: timelines and grids from TestData CSV rows, including host states that pause frames, an irregular feed, header chips, a wide table, and video clips (experimental; small WebM files from the nginx folder).
     - Visual Timeline — HTTP folder: the same frames through each listing format, and a folder that promises a frame every 3 minutes (a missing one is drawn offline).
     - Visual Timeline — existing data sources (PostgreSQL) and Visual Timeline — Loki: frames from stock data sources.
     - Visual Timeline — filters: Site and Host variables and an ad hoc filter bar.
     - Visual Timeline — last frame table: a stock Table and a stock Canvas fed by the data source's Last frame option.
     - Visual Timeline — empty states: a panel with no data source, and one whose data source was deleted.

  2. INSTALL ON ANOTHER GRAFANA
     Install the release zip. While the plugin is unsigned, allow all three ids in allow_loading_unsigned_plugins: savvycocoa1919-visualtimeline-app, savvycocoa1919-visualtimeline-panel, savvycocoa1919-visualtimeline-datasource. The app enables itself and has no pages of its own.

  3. CONFIGURE
     - Connections > Data sources > Add new data source > Visual Timeline.
     - Demo data: choose Demo data as the Connection and click Save & test. Expected: "Demo data is on: queries return built-in demo hosts and frames." On the data source's Dashboards tab, import the "Visual Timeline" starter dashboard.
     - HTTP folder: choose HTTP folder, set the folder URL, listing format and path template (docs/FOLDERS.md), and click Save & test, which reports the frames and hosts found in the last 24 hours. A public example: folder URL https://sdo.gsfc.nasa.gov/assets/img, listing HTML links, template browse/{YYYY}/{MM}/{DD}/{YYYY}{MM}{DD}_{HH}{mm}{ss}_{variant}_{host}.jpg, small images 512, large 2048 (NASA's Sun images); optionally, video path template dailymov/{YYYY}/{MM}/{DD}/{YYYY}{MM}{DD}_1024_{host}.mp4 (a movie of each day, experimental).
     - Any other data source: add a Visual Timeline panel and query a data source whose rows have a time, an image URL and a host (docs/DATA-SOURCES.md).

  4. USE
     - Timeline: hover a strip to scrub its frames (the crosshair is shared across panels), drag across a strip to zoom the dashboard's time range. A frame is shown until the next one; red (offline) only where a host promised a frame and it didn't come, neutral "no data" otherwise. Host states draw as bands or annotations, labelled and coloured by their value mappings.
     - Preview player: click a frame. It opens with the slot's own timeline (the frames the slot holds, as ticks or thumbnails): hover, ‹ › and ▶ stay within the slot; ‹‹ ›› move to the next slot; Zoom sets the dashboard's range to the slot; Esc or ✕ closes. Rest the cursor on a slot for three seconds and its frames play in the magnifier.
     - Video (experimental): on the "Video clips from TestData" panel, click cam-v between 10:06 and 10:12, or one of cam-w's bands: the clip plays over the frames, muted, with sound and HD/SD buttons.
     - Multiview grids: "follows crosshair" shows each host's frame at the hovered time; "latest only" shows the newest frames.
     - Filtering: the Site and Host dropdowns, the Filters bar, or a click on a host, site or tag chip in a panel header (also reachable with Tab and Enter).
     - Panel options: Display mode, Frame fields (which fields are the time, image, host, video and so on), Expected cadence, Hold frames without a promise, Frame width, Scrubber style, Speed up video to fit, Mark video on the strip, Header chips and Chip click, Thumbnail times, Image fit.

  docs/DATA-SOURCES.md, docs/FOLDERS.md and docs/INFINITY.md in the repository have the recipes. The repository's demo/ stack also has two dashboards on live public data (USGS river cameras, NASA's Sun); they need internet access and aren't part of the provisioned test environment.
  ```

## 4. After approval

Grafana reviews the plugin and assigns a signature level. Signing doesn't
work before that: `npm run sign` fails with "Field is required: rootUrls".

- [ ] Create an Access Policy token with `plugins:write` under the
      `savvycocoa1919` org (grafana.com → Administration → Access
      Policies).
- [ ] Add it as the repository secret `GRAFANA_ACCESS_POLICY_TOKEN`. `ci.yml`
      then signs on every run. Not before approval: until the plugin has a
      signature level, `npm run sign` fails and the secret would turn CI's
      main job red.
- [ ] In `.github/workflows/release.yml`, add
      `policy_token: ${{ secrets.GRAFANA_ACCESS_POLICY_TOKEN }}` under the
      build step's `with:`, next to `attestation: true` (the comment there
      marks the spot).
- [ ] Cut the next version the same way, so the published zip is
      signed, and submit it as an update under **My Plugins**.
- [ ] Delete this file.

## Later, not blocking

- **2.1: private buckets** (#125): a small Go backend in the data source that
  lists with signed requests and returns signed image links, stamped to the
  hour so they stay cacheable. It makes the plugin a backend plugin: Go and
  mage builds, per-platform binaries, and **OS & Architecture** changes when
  it's submitted.
- Loading folder images through Grafana's proxy (#128, deferred).
- The scaffold-managed `.config/docker-compose-base.yaml` still names the dev
  container and mount after the panel id. It switches to the app id on the
  next create-plugin update (`docs/UPSTREAM-UPDATES.md`).
- Open issues: #44 (worker key-list caching), #112 (1.1/1.2 follow-ups).
