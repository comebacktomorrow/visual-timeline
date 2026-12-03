# Changelog

## Unreleased

- **Video clips play only where they add frames.** A clip plays over a
  host's frames only where it has at least two of its frames per frame over
  the same stretch. A clip with about a frame per frame, like NASA SDO's
  daily movie, is left out, and the player and the flipbook show the frames.
  The frames also show until a clip's length is known.
- **A video's frame rate comes from the data:** a `video_fps` field, or the
  HTTP folder's new **Video frame rate**. A browser doesn't say it, so
  without one, video plays only where there are no frames.
- **Play video from here.** Where a slot's clips all fit the player's
  timeline but there's too much video to play in a few seconds, the bubble
  over the picture offers "▶ Play video from" the playhead instead of "Zoom
  in for the video". It plays at real time, on through the slot's clips,
  with the clip playing lit on the timeline; ▶ and the timeline drive the
  video until "Show stills". Zoom is still offered when there are more clips
  than the timeline can show.
- In the player's thumbnails, the pictures are the slot's frames, including
  those under a clip, and while video shows, the clip at the playhead is
  boxed over them at its own times. Frames and clips no longer have to line
  up: before, each clip took one picture, so a clip with no frame of its own
  borrowed the one before it, and a long clip hid the frames under it.
- The window's last slot, when it shows a frame taken on the window's very
  end, opens the player on that frame. It opened a moment before it.
- A clip played to its end goes on to the clip right after it. Before, it
  could skip that clip: a clip's end is the next one's start, and playback
  moved on from there.
- Moving the player to another clip keeps the picture on screen until the
  new clip has its frame: the clip loads out of sight, then takes over.
  Before, scrubbing back into a clip, the slot buttons and clicks on another
  clip blanked the video or flashed a still while the clip loaded. The clip
  just left stays loaded, so going back to it is immediate.
- A **Video** demo dashboard, on a camera the demo stack generates: a
  minute of video a minute and a still every 2 minutes, with the time burnt
  into every frame.

## 2.0.0-rc.1 (2026-12-02)

The 2.0 pre-release: for trying on a real Grafana before the catalog
submission. 2.0.0 follows with the same notes.

### Highlights

- **Frames from any data source.** The panel draws rows with a time, an
  image and a host from whatever answered its query: SQL, Loki, Infinity
  over an API, TestData. Tested against PostgreSQL, Loki and TestData on
  every pull request ([docs/DATA-SOURCES.md](docs/DATA-SOURCES.md)).
- **Frames from a web folder or a public bucket.** The Visual Timeline data
  source reads timestamped images where they already land, from a path
  template, with no database or API of its own
  ([docs/FOLDERS.md](docs/FOLDERS.md)). Private buckets are planned for 2.1.
- **Host state and details from any query,** labelled and coloured by value
  mappings: states that pause frames as bands, others as annotations.
- **A cadence is a promise.** A frame is shown until the next one; only a
  host that promises a cadence (a field, the folder's Expected every, the
  panel's Expected cadence) is ever drawn offline, and only where a promised
  frame didn't come. A host that promises nothing is never red
  ([docs/TIMELINE-MODEL.md](docs/TIMELINE-MODEL.md)).
- **The preview player and the hover flipbook.** Clicking a frame opens the
  slot's own timeline: the frames it holds but can't show, as ticks or
  thumbnails, played within the slot. Resting on a slot plays them in the
  magnifier.
- **Video clips, experimental.** A `video` field, or the folder's Video path
  template, gives hosts clips the player plays over their frames (NASA's
  daily Sun movies on the demo).
- **Fewer assumptions about feeds:** irregular feeds, eras from a changing
  cadence, wide tables, and header chips you choose.
- **Two live demo dashboards** on public data: USGS river cameras and NASA's
  Sun.
- **Breaking:** the data source's frames API mode is gone. Read the reference
  worker (or any frames API) through Infinity:
  [docs/MIGRATING-2.0.md](docs/MIGRATING-2.0.md).

### Changes

- **The preview player** (M10). Clicking a frame opens it large with the
  slot's own timeline: the frames the slot holds, at their true times, as
  ticks or small pictures, over its offline, no-data and pause stretches.
  Hover, drag, ‹ › and ▶ stay within the slot (the dashboard's crosshair
  stays still; playing stops on a gap to show its reason); ‹‹ ›› move to the
  next slot, and Zoom sets the dashboard's range to the slot. The popup
  takes the camera's shape.
- **The hover flipbook** (M10). Resting the cursor on a slot that holds
  several frames for three seconds plays them there. Nothing loads while
  the cursor moves.
- **A slot's frames on demand.** The panel runs its own query again for one
  slot, no finer than it can draw, when the player or the flipbook needs
  it: any data source that filters by the time range answers. The HTTP
  folder thins to the panel's width again, each row carrying `frame_count`
  (how many frames it stands for).
- **Frame width** (panel option, default 7 px): the least width a frame
  gets, in the strip and in the player's timeline.
- Fixed: on long ranges, rows thinned by a data source (ours, or the
  reference worker's `step=$__interval_ms`) were drawn as broken promises,
  red between every frame. Promises are judged no finer than the interval
  the query was asked for.
- Esc closes the player only, not Grafana's panel view or kiosk mode.
- **Video clips** (M10c, experimental until tried against a real camera's
  feed). A `video` field (with `video_hi`, and
  `video_end` or `video_duration`) gives a host clips beside, or instead
  of, its frames. The preview player plays a clip over the frames it
  covers: a plain bar on its timeline, ▶ round again at the slot's end,
  muted unless unmuted, HD/SD when there's a larger version, both
  remembered. Its speed starts at 1× and steps ¼× to 16× (**Speed up video
  to fit**, off by default, starts it at what plays the slot's video in
  about ten seconds); zoomed out, a slot with more video than
  that plays its frames, as a busy slot does, with Zoom to watch it. The
  hover flipbook plays the smaller version (only for a clip in two sizes;
  otherwise it flips the frames). The strip keeps its frames
  (**Mark video on the strip**, off by default, draws a line where there's
  video); a host with only clips draws them as bands with ▶, though frames
  alongside are recommended. A new **Video** field option names the field.
  A clip with no end lasts a frame's time (one a minute: a minute of video).
  While a clip loads, the player shows the frame underneath and says so.
  Video plays whole or not at all: a slot with more clips than its timeline
  shows, or more video than 16× plays in ten seconds, plays its frames, with
  a "Zoom in for the video" bubble. Several clips in a slot play as
  segments, the next preloading; each has a tick and a thumbnail (the frame
  nearest its start).
- **Video from a folder** (M11, experimental). The HTTP folder connection's
  **Video path template** finds clips beside the frames; each spans its
  name's finest time (a day with `{DD}`, an hour with `{HH}`). The demo's
  **The Sun** plays NASA SDO's daily movies over its stills.
- Fixed: a panel whose query brought new clips but no new frames kept its
  old clips.

- **A cadence is a promise** (M9, [docs/TIMELINE-MODEL.md](docs/TIMELINE-MODEL.md)).
  The timeline no longer infers a heartbeat and holds every host to it. A
  frame is shown until the next one; a host that declares a cadence (a
  `cadence` field, a host table, its source's declared pace, the panel's new
  **Expected cadence**, or the HTTP folder's new **Expected every**)
  promises its next frame within it, and only a broken promise is drawn red,
  from when the frame was due. A host that declares nothing promises nothing:
  its frames are shown until the next one, up to **Hold frames without a
  promise** (Auto: three times the typical gap around it), then a neutral "no
  data", never offline. A camera with uneven but regular gaps (USGS's
  Kīlauea F1, 20 and 10 minutes) draws as one continuous strip instead of a
  false outage every other frame.
- Slots showing the same frame are one wider cell; dropped time shorter than
  a slot is marked at its true place; the strip tiles the time range
  exactly; and the live poll redraws only what changed. The live edge keeps
  a due frame "expected" for a cadence before calling it dropped.
- The last-frame status gains `nodata`: a host with no promise is never
  `offline`.
- **Hold last frame** and **Gaps mean**, new in 2.0, are replaced by **Hold
  frames without a promise** and **Expected cadence**; dashboards saved with
  the old values still read.

- **Public demo dashboards** (M6). The demo stack
  (`docker compose -f demo/docker-compose.yml up`) adds **Rivers** (USGS
  river cameras from a public bucket, with gauge heights) and **The Sun**
  (NASA SDO images from a web folder, with GOES X-ray flux and flares as
  annotations), read through the HTTP folder connection and Infinity, and
  **Volcanoes** (six USGS AshCam volcano cameras through Infinity, each at
  its own pace, with night as a state). They need internet access and are
  not in CI.
- A grid tile with no frame under `missingFrames: nodata` is the neutral
  hatch, as the strip's gap is, rather than the offline red.

- **Tested with existing data sources** (M5). The dev stack and e2e now
  include PostgreSQL (a table of frames and one of states, read with plain
  SQL) and Loki (log lines that are image URLs, with the Extract fields
  transformation), alongside TestData and the HTTP folder.
  [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md) has a recipe for each, and
  says what is tested, checked by hand, or only expected to work.
- The panel finds the image field by its content when no field is named
  for it: the one text field whose values are plainly images, in a frame with
  a host (a Loki log line, say).
- Hosts are drawn in a stable order, by site and then name, whatever order
  the rows came in.
- **Frames from a web folder or a public bucket** (#125). The Visual Timeline
  data source's new **HTTP folder** connection reads timestamped images where
  they already land: a web server's folder (HTML or JSON listings: Apache,
  nginx, Caddy, lighttpd, Python, IIS) or a public S3-compatible bucket. A
  path template says where frames live, with time, host, site and size
  placeholders anywhere in the path (file names included); date folders are
  built for the time range rather than listed. Listings go through Grafana's
  server with an optional bearer token; images load straight from the folder,
  small ones in the strips and large ones in the preview. Variables and the
  filter bar list the hosts with frames in the dashboard's range. Settings
  and examples (NASA SDO, NOAA GOES, USGS river cameras) are in
  [docs/FOLDERS.md](docs/FOLDERS.md).
- **Eras from any query, and no special path for our data source** (#126).
  A `cadence` field whose value changes over time now draws each pace on its
  own grid, as declared pace changes did, for anyone's data. The panel no
  longer recognises the Visual Timeline data source's answers by a marker:
  our data source sends its frames (with the pace in force at each), its
  pauses as a state frame and its source list as a plain host table, and the
  panel reads them as it reads any data source's.
- **Header chips and what a click does** (#126). **Header chips** chooses
  which chips follow a host's name, in order (`site`, `location`, tag keys);
  **Chip click** chooses Filter (the ad hoc filter, as before), a **Chip
  link** (with the chip's key, value and host, and dashboard variables), or
  None.
- **Wide tables** (#126): one time column and an image column per host, as a
  SQL pivot returns them, draw a strip per column.
- **The panel knows no pause reasons** (#126). A pause is drawn from its
  label and colour alone; the reference worker's reasons (quiet hours,
  screen asleep, and so on) are translated at the edges, by the standalone
  viewer's API backend and our data source, in the colours they had. A CI
  check keeps the worker's conventions out of the core and the panel.
- **Host details from any query** (#126, M4c). Each host's time zone,
  location and tags come from fields on its frame rows (`timezone`,
  `location`, `tags`), from labels on the image field (as tags), or from a
  **host table**: rows naming a host (`host` or `id`) with those details and
  `cadence`, and no image or state. A host the table names is drawn even
  with no frames in the window. Our data source's source list still wins
  where it speaks. The Infinity recipe and the self-hosted dashboard read
  the worker's `/sources` as a host table.
- **Host state from any data source** (#126, M4). A query of rows with a
  time, a host and a state (`state` or `status`, or the new **State** field
  option) gives each host state spans, labelled and coloured by the field's
  value mappings, as in Grafana's State timeline. A state mapped to the
  colour Transparent, or an empty one, is the normal state and ends a span.
  The new field option **Pauses frames** (set per field with an override)
  marks states during which the host deliberately sends no frames: they draw
  as pause bands, explaining the missing frames instead of showing them
  offline. The Visual Timeline data source now sends its demo pauses this
  way, with default mappings in the colours they had, and the reference
  worker answers its pauses at `GET /states` for Infinity; the self-hosted
  dashboard reads them. States that don't pause frames run alongside them:
  they're drawn as region annotations on their host's strip (and in its lane
  with **Annotation lanes: Per host**), labelled and coloured by their
  mappings, so a span from a state query reads like one from an annotation
  query. **Show annotations** shows and hides them too.
- **Reference worker: optional presigned R2 links** (#129). With
  `IMG_DELIVERY=presigned` and a read-only R2 API token, `/frames` hands out
  R2 presigned links, so browsers load images straight from R2: no worker
  request per image view. Links are signed per 6-hour block, so they stay
  cacheable. Setup is in worker/README.md.
- **Preview links are given, not guessed.** `/frames` rows carry `url_hi`, the
  hi-res frame nearest each one, when the source uploads a hi variant. The
  timeline and grid now use only a frame's own preview link (a preview field,
  or `url_hi`); rewriting `/frame/lo/` into `/frame/hi/` moved into the
  standalone viewer's API backend, for older workers. The Infinity recipe and
  the self-hosted dashboard read `url_hi` as `image_hi`.
- **Reference worker: an optional frame index in D1** (#44). With a D1
  database bound as `DB`, uploads also record each frame in a table, and
  `/frames` reads it instead of listing R2: no scan budget or truncation, and
  key lists cached in 6-hour chunks that every zoom level and viewer share.
  `POST /reindex` (a site's upload token) indexes the frames already in R2;
  retention removes index rows with the frames. Without `DB`, nothing
  changes. Setup and free-plan sizes are in worker/README.md.
- **The reference worker answers for every host at once.** `/frames`
  without `source=` returns every source of the sites asked for (`site=`,
  and `sources=` for a Host variable) as rows of site, source, time and
  image URL, each source at its own cadence or a multiple of it, within a
  shared scan budget. One Infinity query then feeds a whole panel:
  [docs/INFINITY.md](docs/INFINITY.md) has the data source, the query and
  the Site and Host variables. Single-source rows now carry `site` too.
- **Moving 1.x dashboards:** [docs/MIGRATING-2.0.md](docs/MIGRATING-2.0.md).
- **Self-hosting reads the backend through Infinity.** The stack installs
  Infinity, provisions a data source for the backend, removes 1.x's Visual
  Timeline API data source and replaces the starter dashboard. Its backend
  image now includes CA certificates, which the current workerd needs to
  start.
- **Breaking: the data source's frames API mode is removed** (#126). The
  Visual Timeline data source no longer has an API URL or a viewer token, no
  longer declares a proxy route, and calls no API: it is Demo data and
  folder and bucket listings (#125). To keep reading the
  reference worker, or any frames API, in Grafana, read it through a stock
  data source that keeps the token on Grafana's server, such as Infinity with
  Bearer token authentication; the panel draws the rows it returns. The
  standalone viewer still reads the API directly. Dashboards on a 1.x API
  data source need their panels' queries moved; a migration note follows.
  The data source is now named **Visual Timeline** (its id is unchanged).
- **Frames from any data source** (the first step of 2.0, #126). The panel
  now draws rows with a time, an image and a host from whatever answered its
  query: a SQL table, Infinity over an API, TestData, and so on. The image is
  a URL (public or signed) or Base64 image data. The panel finds the fields
  by their usual names (`time`, `image` or `url`, `host`, `site`,
  `image_hi`, `cadence`), and new **Frame fields** options name them when
  they differ. A host's cadence comes from a cadence field or the typical gap
  between its frames.
- A panel whose query returns data but no frames says so, and points at the
  Frame fields options.
- Hosts without a site no longer show an empty site chip.
- **Demo data answers with frame rows.** The data source's Demo data now
  returns its frames in the query result like any other source, instead of
  the panel drawing them itself, so the demo exercises the same path as real
  data. Demo frames are small SVG images (a few hundred bytes) drawn in the
  dashboard's time zone, and a host with no frames in the window (paused all
  along, say) still shows.
- **Annotation queries.** The Visual Timeline data source can be used for
  dashboard annotations: with Demo data it returns the demo's events. The
  starter dashboard and the demo dashboards have a **Host events**
  annotation query.
- **Pre-release audit** fixes:
  - **Security:** a frame's image or video URL is used only with an
    http(s), blob:, data:image/ or data:video/ scheme, or a relative one;
    anything else is dropped. Frame images send no Referer. Folder listings
    ignore `.`, `..` and names with slashes, encoded or not. The folder
    route's bearer token reaches every path below the folder URL for anyone
    who can query the data source ([docs/FOLDERS.md](docs/FOLDERS.md),
    Security).
  - **Fixed:** with the mouse resting on a strip, an auto-refreshing
    dashboard leaked a hover flipbook each refresh (one more image loop or
    looping video every time).
  - **Fixed:** an image host that never answered stalled every strip's
    images. An image now lets go of its place after 15 s, and 6 load at a
    time.
  - An open player carries on across a refresh with the new panel.
  - **Fewer queries:** a slot's frames are asked for once for every host. A
    folder lists newest first, so its listing cap drops the oldest days,
    and keeps listings of past days for an hour. The panel parses its data
    only when it changes.
  - **Keyboard and screen readers:**
    - The player doesn't take Space or the arrows while you type.
    - It's a modal dialog that takes focus and gives it back.
    - Its scrubber is a labelled slider, and its status is announced.
    - A strip opens the player from the keyboard (Tab to it, ← → to move,
      Enter to open).
- **Reference worker and self-host kit** (not part of the plugin):
  - **Reads fail closed:** a worker without `VIEWER_TOKEN` refuses reads
    unless `OPEN_READS=1`. Upgrading a deployment with open reads needs one
    or the other.
  - `?k=` is accepted on image URLs only.
  - A viewer-token entry with malformed `sites` grants nothing.
  - Uploads are checked for size (2 MB) and the JPEG signature.
  - Bounds on sources and history per site, registry writes, and `/frames`
    windows.
  - Authenticated JSON is `private`; images carry `nosniff`.
  - Local dev: copy `worker/.dev.vars.example` to `worker/.dev.vars`.
  - **Self-host:** ports bind to 127.0.0.1 unless `VT_BIND` and
    `GRAFANA_BIND` are set, and an empty secret stops the stack from
    starting.
- Live polls skip their ticks while the browser tab is hidden, and catch
  up on the first tick after it shows again.
- A grid tile too narrow for its header chips hides them instead of
  showing stubs ("s…"): a tag cut off first, then a site chip ellipsised
  under 40 px. The zone chip always stays.
- A grid tile's name wider than the tile (a long camera id) ellipsises
  once the chips have given way, instead of being cut off mid-letter and
  pushing the zone chip out. The zone chip shrinks to its offset
  ("· −18h") and no further, in tiles and timeline rows; a city cut to a
  sliver is hidden.
- The diagonal hatch of a gap or pause runs unbroken across the whole
  band. Slots narrower than the stripes' repeat (a night of 10-minute
  slots on a two-day range) broke it into tiles; it also stayed aligned
  only until the panel was resized.
- The hairlines that separate frames are drawn only between two frames,
  not through a gap or pause band.
- New catalog screenshots, on the demo's real data: Rivers (dark theme)
  and The Sun (light theme).
- **Self-host:** the backend runs as the unprivileged `node` user. It
  starts as root only to hand the frames volume (one made by an earlier
  version holds root's files) and a copy of `.env` to it.
- CI's advisory accept list moved from `osv-scanner.toml` to
  `.github/audit-accept.toml`, so the catalog validator stops warning that
  `osv-scanner.toml` is ignored.

## 1.2.3 (2026-10-16)

Release process only: the plugin itself is unchanged.

- Release zips carry build provenance: the release workflow attests each
  zip with GitHub's artifact attestations, so anyone can check that this
  repository's workflow built it (`gh attestation verify <zip> --repo
comebacktomorrow/visual-timeline`). The catalog's validator looks for it.

## 1.2.2 (2026-10-16)

Test environment only: the plugin itself is unchanged.

- `docker compose up` works from a fresh clone. The repository's compose
  file only mounted `dist/`, which a clone doesn't have, so Grafana started
  without the plugin. A `build-plugin` service now builds it first when
  `dist/` is missing, and does nothing when it's there.
- The Docker demo (`demo/docker-compose.yml`) runs Grafana 13.0.2 instead of
  11.4.0, which is older than the plugin's Grafana 12.0 minimum.

## 1.2.1 (2026-10-16)

Build tooling only: the plugin itself is unchanged.

- The scaffold is updated to `@grafana/create-plugin` 7.13.0. It replaces
  the dev-mode ESLint plugin (`eslint-webpack-plugin`) with
  `diagnostics-webpack-plugin`, which takes `braces` (CVE-2026-93687, no
  fixed release) out of the lockfile. The catalog's latest plugin validator
  failed 1.2.0 on that advisory. Also from the scaffold: ESLint config 10,
  `@stylistic/eslint-plugin` in place of the deprecated
  `@stylistic/eslint-plugin-ts`, and canvas and IntersectionObserver mocks
  in the Jest setup.

## 1.2.0 (2026-10-15)

- **Last frame in a table.** A query's new **Last frame** switch adds each
  host's last frame in the time range to the data source's answer: its image
  (set to show as one in a Table), its time, the host's status at the range's
  end (`live`, `offline` or `paused`) and a pause's reason. A stock Table or
  Canvas panel can show it; the starter dashboard has a **Last frame per
  host** table. While the range ends now it's the live frame; for a past
  range, the frame at that range's end. Status comes coloured (live green,
  offline red, paused blue).
- **Per host format, for Canvas.** With Last frame on, the query's
  **Format** can be **Per host**: one row with fields named by host
  (`cam-1`, `cam-1 status`, `cam-1 time`, `cam-1 pause reason`), so a Canvas
  element binds its background image, colour and text to its host's fields
  with no transformation. The README shows a floor plan.
- The data source's `history` field is hidden in tables: it's the panel's
  input, not something to read.

## 1.1.0 (2026-10-15)

### Highlights

- **The data source owns the data.** A panel chooses its Visual Timeline API
  data source in its **Query** tab, like any Grafana panel, and the data source
  answers with the hosts to draw. The query has **Sites**, **Hosts** and
  **Tags** fields.
- **Filter by site, host and tag,** the way Grafana filters Prometheus or Loki
  data by label: Site and Host dashboard variables (Host can follow Site), an
  ad hoc filter bar keyed by `site`, `host` and every tag, and a click on a
  host, site or tag in a header adds it to the filter (or Enter or Space on
  one, from the keyboard).
- **A starter dashboard** on the data source's Dashboards tab, with Data
  source, Site and Host dropdowns and the filter bar ready.
- **"Host" throughout.** Grafana calls each camera, screen or kiosk a host,
  and so do the panel, the editors and the docs. (The API still calls it a
  source; docs/API.md says so.) An annotation tagged `host:<id>` pins to that
  host's strip; `source:<id>` still works.
- **Demo data is a data source switch.** Panels never fall back to demo data
  on their own.
- **Requires Grafana 12.0 or later.**

### All changes

- Data source: answers panel queries with the source list as a data frame,
  with dashboard variables and ad hoc filters applied; supplies query
  variables (Sites, or Hosts optionally limited to some sites) and the ad hoc
  filter keys and values; fetches frames for the panel through its proxy
  route. Ad hoc operators: `=`, `!=`, `=~`, `!~` (whole-value regular
  expressions) and the multi-value ones; `<` and `>` are ignored. API errors
  are thrown in plain words, so Grafana's panel error indicator shows them.
- Data source: a **Demo data** switch. With it on, the API settings hide,
  Save & test passes without calling anything, and panels draw the built-in
  demo hosts. The settings page follows Grafana's layout for data sources
  (Connection and Authentication sections, a link to the docs).
- Data source: one GET /sources answer serves every caller for 5 seconds, so
  a dashboard load asks once instead of once per panel query, variable and
  filter-bar dropdown.
- Panel: the **Data source**, **API URL**, **Sites** and **Tag filter**
  options are gone; which sources to show is the query's job. A panel with no
  Visual Timeline data source in its query says so and points at the Query
  tab, or at adding one (Grafana admins) or asking an admin (everyone else);
  a query that matches no sources says that.
- Panel: the view is rebuilt only when the sources or the time window change,
  not on every query run.
- Resizing is cheap. The view used to be rebuilt, refetching every source's
  frames, on every width Grafana reported while a panel was being resized
  (dozens per drag). Now the view scales with the panel (the time axis is laid
  out in percentages, like the strips) and is rebuilt once, a quarter second
  after the width settles, and only when it changed by more than 5%: a
  scrollbar appearing no longer rebuilds anything. A height change never
  rebuilds.
- Scrubbing over gaps is as fast as over frames. Each move used to rewrite
  every card's "offline — last seen" header, relaying out the whole panel:
  four to five times the cost of a move over frames, and longer than a frame
  on a slow machine. Unchanged text and images are no longer rewritten
  (perf/README.md has the numbers).
- Fix: a source paused for a long time (days, at a 60 s cadence) vanished from
  timelines longer than about 13 hours. Checking for its resume asked the API
  for more buckets than it allows; the check is now coarse first, then exact.
- Panels with many hosts load faster: hosts' frames are fetched six at a
  time instead of one after another.
- Fix: a big panel rebuilt with its images in the browser cache (about 4,000
  of them, e.g. 25 hosts at 1200 px) stopped loading images partway.
- Fix: a panel removed while it was still loading kept polling the API, and
  one host's failed live poll skipped the hosts after it.
- Fix: in the multiview, clicking a header chip also opened the preview; in
  Inline headers, chips couldn't be clicked at all. Tags now read `env=prod`,
  as the Tags field writes them.
- Fix: the Sites and Hosts placeholders suggested typing "all", which
  filtered to a site named "all". Leave the field empty for all.
- Fix: the standalone viewer added its viewer key to hi-res image links even
  when the images came from another host than the API.
- Fix: a panel rebuilt twice within about a second (a resize while loading,
  opening the panel editor) could end up blank. The first build's delayed
  swap-in removed the second's view.
- Reference worker and self-hosted image: `sharp` (an image library wrangler's
  Miniflare pins at 0.35.4) is overridden to 0.35.5 for GHSA-wq5f-xc86-pv6w,
  a high-severity issue in its bundled SVG library.
- Reference worker: upload tokens and registry entries are looked up only by
  keys the configuration actually defines. A crafted site name could pass
  the upload check without a real token.
- Self-hosted stack: it refuses to start while `.env` still holds the
  example's placeholder secrets, the Grafana admin password comes from
  `.env`, and the provisioned data source can't be edited in the UI. The
  snapshot uploader keeps tokens and camera passwords out of the process
  list, uses private temporary files, accepts only http(s) camera URLs and
  checks every id.
- CI: the plugin-signing token is only in the signing step's environment.
- Self-hosted stack: its Compose project is `visual-timeline-selfhost` (it
  shared the repository's dev stack's name, so running both replaced one
  Grafana with the other), and its dashboard has the Site and Host variables
  and the filter bar.
- Earlier versions were never published, so nothing needs migrating.

## 1.0.0 (2026-10-06)

### Highlights

- **An app with an API data source.** The plugin is now a Grafana app that
  installs the panel and a Visual Timeline API data source. The data source
  keeps the viewer token in Grafana's encrypted settings and adds it on the
  server, so the token no longer has to sit in dashboard JSON. The panel's
  API key option is removed; see "Upgrading" in the README.
- **Light and dark themes.** The panel follows Grafana's theme, including a
  live switch.
- **Time zones.** The panel follows the dashboard's time zone, and a source
  can declare its own, shown in its header and, optionally, on its
  thumbnails.
- **A time axis that matches Grafana's own** time series panel, at every
  range and width.
- **Faster on slow connections.** Thumbnails load newest first, and the
  reference worker's image URLs stay the same between refreshes, so
  browsers keep them cached.
- **Security fix:** text from the API (source ids, sites, locations, tags)
  is now escaped before display instead of being inserted as HTML (#59).
- **Self-hosting (experimental).** The backend and a ready Grafana run on
  your own hardware from one Docker Compose file, with an uploader for IP
  camera snapshots. See `selfhost/README.md`.
- **Retention.** The reference worker can delete frames past a number of
  days, and the panel shows that time as **No data**.

### All changes

- Self-hosted stack (`selfhost/`, experimental): Docker Compose for the reference backend
  (the same worker code, on workerd through wrangler's local mode, with frames
  on a volume) and Grafana 12 with the app, a provisioned data source and a
  starter dashboard. A camera uploader service reads `selfhost/cameras.json`
  and posts each camera's snapshot URL once a minute, shrunk to 640 px, each
  camera on its own schedule; failed frames are dropped. The same
  `snapshot-uploader.sh` runs outside Docker, for a camera file or a single
  camera.
- Retention. The reference worker deletes frames older than
  `RETENTION_DAYS` (and, optionally, hi-res frames older than
  `RETENTION_DAYS_HI`), pruning after uploads, so it needs no scheduler and
  works the same on Cloudflare and self-hosted. `/sources` then starts each
  history with a pause (reason `expired`) ending at the cutoff, and the panel
  draws that span as **No data**, flat rather than hatched, instead of as
  offline. The self-hosted stack keeps 30 days by default.
- Reference worker: new optional `PUBLIC_URL`, the address browsers use.
  Image URLs are built on it, still signed, for a worker that Grafana reaches
  on an address browsers can't (a Docker network, say). Unset, nothing
  changes.

- Strip images load newest first. A timeline holds one image per slot,
  hundreds per source, and the browser used to fetch them all at once in
  page order, oldest first, so on a slow connection the live edge arrived
  last. They now load newest to oldest across every source, 4 at a time,
  so each card fills in from the right. The magnifier, the click-in
  preview and the live poll's new frames don't queue.
- Reference worker: signed image URLs no longer change on every refresh.
  The signature's expiry was "now + 24 h", so each `/frames` response
  minted new URLs and browsers re-downloaded every thumbnail on each
  dashboard refresh, despite the year-long immutable cache header. The
  expiry is now rounded up to a 6-hour boundary (valid 24-30 h), so the
  URLs stay the same within each 6-hour block.
- The time axis matches Grafana's own time series panel at every range and
  width. It used to fall apart at some ranges: at 12 hours it showed
  "06/10, 05:00" on every hourly tick where Grafana shows "05:00" every half
  hour, and on narrow panels the labels overlapped.
  - **Same rules as Grafana:** tick spacing is the measured label width plus
    18 px (Grafana's `calculateSpace`), and the step list adds uPlot's 4 h,
    8 h and 2/4/6-month steps. Dates appear only once the range is longer
    than a day, and 1-minute steps show seconds (Grafana's `formatTime`).
  - **Grafana's formats:** inside Grafana the labels use Grafana's own date
    formats (`systemDateFormats`), so an instance's configured formats
    apply. The standalone pages keep their locale's date order.
  - **Overlap fixed:** labels were measured at 10 px but drawn at 12 px.
    They are now measured as rendered.
  - **No half-hidden labels:** a label that would be cut off at either end
    of the axis, or that sits under the cursor tag, now hides its text and
    keeps its tick mark. Scrubbing still costs one layout per move.
- **Removed: the panel's API key option.** It stored the viewer token in
  plain text in the dashboard JSON. An API that needs a token now connects
  only through a Visual Timeline API data source; the API URL option stays
  for APIs with open reads. A panel that still carries an old key never
  sends it and says what to do instead. See "Upgrading" in the README, and
  revoke any token that was saved in a dashboard.
- Token errors in the panel say what went wrong (#81). A rejected data
  source token (which Grafana's proxy reports as a 400) used to read as
  "frames API unreachable — kiosks 400"; it now says the data source's token
  was rejected and where to check it. A 401 or 403 from an API reached
  directly, a proxy that can't reach the API, and other statuses each get
  their own message. "frames API unreachable" is kept for network errors
  and timeouts.
- Internal: build-time dependency advisories. `source-map-js` is pinned to
  1.2.2 (CVE-2026-93749). `braces` 3.0.3 (CVE-2026-93687) has no fixed
  release and is reached only by the scaffold's build-time lint plugin, so
  it is accepted until 2027-01-06 in `osv-scanner.toml`, which the catalog
  validator and the project checks' advisory gate both read.
- The magnifier caption of a portrait source, e.g. `16:35:00 (+5h45m)`, no
  longer wraps and clips in its narrow magnifier: it overflows it on one
  line, centred, and stays inside the strip at either end. Landscape
  sources look as before.
- Offline stretches that start while a live timeline is open now hatch in
  continuous diagonals like the ones drawn at load, instead of restarting
  the stripes at every slot (#77).
- An unknown time zone name used both as the panel zone and as a source's
  declared zone now logs both console warnings, once each (#77).
- A source's slots are all judged pending or offline against one "now"
  taken when the timeline is built, including the start slot of a short
  era next to a pause (#77).
- Internal: the timeline core moved from one untyped `src/core.ts` into
  typed modules under `src/vt/` (#64); `src/core.ts` now only re-exports,
  and no `@ts-nocheck` is left. Rendering is unchanged, checked by new
  snapshot tests of the exports, the `VTCore` global and the rendered demo
  DOM. `npm run bench:scrub` measures scrubbing cost (see `perf/README.md`).
- Scrubbing is faster with many sources: moving the cursor used to force
  two layouts per source (each card's widths were read after the previous
  card's styles were written). All widths are now read first, so a move
  costs one layout. With 20 sources a hover move dropped from 4.2 ms to
  under 1 ms, and from 28 ms to 5.5 ms at 4x CPU throttling
  (`npm run bench:scrub`, #64). The drag-zoom selection band gets the same
  change.
- Era boundaries (#65): where one era ends and the next begins, the later
  era owns the boundary tick, so it is no longer drawn twice, and an empty
  tick no longer shows as an offline gap right before a pause band. A
  boundary tick holding a frame the later era won't show (off its grid, or
  a goodbye frame at a pause's start) is kept. An active era too short to
  contain a tick gets one slot at its start, spanning it, showing the frame
  it sent even when that frame snapped just outside it.
- Per-source time zones (#68). A source can declare its zone with the new
  optional `X-Timezone: <IANA name>` header on `/upload`. The reference
  worker validates it (an invalid name is a `400` with a clear message),
  stores it with the source like `X-Location`, and returns it as `timezone`
  in `/sources`. Sources without one behave exactly as before.
- The timeline card and grid tile header of a source with a declared zone
  shows its city and its offset from the dashboard zone, e.g.
  `Sydney · +3h` or `Kathmandu · +5h45m` (just the city when the clocks
  agree). The offset is taken at the cursor, so it follows DST changes.
- New panel option **Thumbnail times**: Dashboard time (default, as
  before) or Source local time. With Source local time a zoned source's
  thumbnail timestamps, magnifier and preview captions and "last
  seen"/"expected" messages use its own zone, marked with the offset
  (`07:31:00 (+3h)`). The axis, crosshair and annotation tooltips stay in
  the dashboard zone. Core: `cfg.thumbTimes` (`'panel'`/`'source'`);
  standalone app and embed: `?thumbs=source`.
- Demo data: source-3 is in Australia/Sydney and source-5 in Asia/Kathmandu,
  and their frames show their own local clock, as a real screen would. The
  simulator (`web/sim.html`) uploads them the same way.
- Inline headers clip at exactly two lines: a chip that wraps to a third
  line no longer shows as a sliver. A narrow header now ellipsizes the site
  chip instead of cutting it off.
- Click-in preview: the hi-res frame now loads behind a Visual Timeline API
  data source too. Its URL is derived from the lo frame's own URL (same base
  and signature, per the `/frame/{variant}/…` contract) instead of the
  panel's API URL, which data source mode doesn't have. Site and source id
  are URL-encoded as path segments (#66).
- The panel follows the dashboard's time zone (#68, groundwork). It used to
  show browser time even on a dashboard set to UTC or to a named zone. The
  axis, cursor label, magnifier and preview captions, annotation tooltips,
  grid tile timestamps, "last seen"/"expected" messages and the demo
  frames' clock now use the dashboard zone, and the panel re-renders when
  that zone changes. "Default" resolves to the user's or org's preference.
  On a browser-time dashboard the text is the same as before.
- Core: `mountTimeline`/`mountGrid` take `cfg.timeZone` (an IANA name,
  `utc`, or undefined/`browser` for the browser's zone, the default).
  `resolveTimeZone`, `zonedParts`, `zonedTime`, `fmtTime` and `fmtShort`
  are exported, and every formatter and calendar helper takes the zone as
  its last argument. `alignedStart`, `nextTick` and `axisTicks` return
  epoch ms instead of a `Date`. Formatters are cached per zone.
- Standalone app and embed: optional `?tz=<IANA name>` or `?tz=utc`. The
  default is still the browser's zone. In the app the cursor time, window
  label, range button and time picker use the same zone.
- Fix axis ticks drifting after a DST change (#65). Hour-scale ticks
  stepped by raw milliseconds, so after a change 2-hourly ticks in New
  York landed on odd hours and hourly ticks in Lord Howe moved to :30.
  Ticks now stay on the zone's wall-clock grid: a skipped hour gets no
  tick and a repeated hour gets both. Day ticks also reset to midnight at
  each step, so a DST change at midnight (Santiago) no longer leaves every
  later tick on 01:00.
- Fix year ticks sitting on the 1st of the window's first month instead
  of 1 January, and quarter ticks counting from that month instead of
  Jan/Apr/Jul/Oct (#65).
- Fix a pause reason the panel does not know (say `maintenance`) leaving
  its `r-<reason>` class on the magnifier, card header or tile after the
  cursor left the band (#65).
- Fix the tag filter: `env=prod, =x` added a blank key that hid every
  source, and `env=` matched a source with an empty tags object but not
  one with no tags at all (#65).
- Fix a remount showing offline red where the running panel showed
  pending, at exactly one step past a tick (#65).
- The viewer token no longer has to sit in dashboard JSON (#62). The
  plugin is now an **app**, `savvycocoa1919-visualtimeline-app`, that
  bundles the panel and a new **Visual Timeline API data source** as nested
  plugins. It is one catalog entry and one install, and it is enabled on
  install (`autoEnabled`).
  - The panel keeps its id, `savvycocoa1919-visualtimeline-panel`, so
    existing dashboards keep working. If the standalone panel plugin is
    installed, uninstall it.
  - The data source (frontend-only, no backend) stores the API URL in
    `jsonData` and the viewer token, encrypted, in `secureJsonData`. A
    proxy route in its `plugin.json` makes Grafana's server add
    `Authorization: Bearer <token>`. **Save & test** checks `/sources`
    through that route and names the failure: rejected token, wrong URL
    or unreachable API.
  - The panel has a new **Data source** option. When it is set, `/sources`
    and `/frames` go through that data source's proxy, so the token never
    reaches the browser or the dashboard. Frame images still load straight
    from the API, so an API with read auth must sign its image URLs (the
    reference worker's `IMG_SIGN_KEY`).
  - The **API URL** and **API key** options stay for open APIs and existing
    dashboards. They are hidden while a data source is selected, and **API
    key** is deprecated.
  - `core.ts` gets an injectable fetch for this, so it stays
    framework-free.
  - Changing any `plugin.json` needs a Grafana restart; this one adds the
    app and the data source.
  - e2e runs against a mock frames API that answers only with the provisioned
    token, so CI checks that the token is injected server-side on every
    Grafana version in the matrix.
- Fix HTML injection (#59): source id, site, location and tags from the
  registry API were spliced unescaped into the card and grid-tile headers
  (including the `title` and `alt` attributes), so a hostile or malformed
  declaration could inject markup. They are now escaped. The standalone
  app's site chips are built from DOM nodes for the same reason.
- Docs: README is now written for Grafana catalog readers: what the panel
  shows, the built-in demo data, connecting a backend, the panel options and
  a note on the viewer token. All its links and images are absolute URLs, as
  the plugin validator requires (it flagged the relative link to
  `docs/UPSTREAM-UPDATES.md`). Repository layout, dev setup, testing and the
  upstream-update pointer moved to the new `CONTRIBUTING.md`.
- Unit tests for the timeline's pure logic, as a safety net for splitting
  `src/core.ts`: era construction from source history, pause labels, how
  slots become frames, offline gaps, pending slots (with the one-step
  grace and the "last known" ghost) or pause bands, axis tick alignment
  and labels across DST changes and in half-hour zones, and tag
  filtering. The tests pin current behaviour, including a few quirks
  marked `NOTE: current behaviour`. To make this testable, `core.ts`
  exports these functions, and three small pieces move out of
  closures unchanged: `slotClass` (a slot's state class), `missedHeartbeat`
  (pending → offline in the live poll) and `axisTicks` (the tick list the
  axis draws). No behaviour changes.
- The panel follows Grafana's light and dark themes (#61). Its palette
  used to be hard-coded dark, so on a light dashboard it showed as a dark
  block. Surfaces, text, borders and the live/offline/accent colours now
  come from the active theme and update when the theme is switched. On a
  light theme the offline hatching, pause bands and their reason colours,
  the pending-slot pulse and the inline header's gradient are derived
  from the light theme's own colours. The annotation tooltip and the
  click-in preview follow the panel that opened them. On a dark theme the
  panel looks as before. The standalone app and the embed keep their
  dark palette. A page that hosts the core can restyle it by setting
  the `--ktl-*` custom properties on the element it mounts into.

## 0.9.23 (2026-10-01)

- Standalone app: the time picker's "Recently used" list is built from
  DOM nodes instead of `innerHTML`. Its entries come from `localStorage`,
  so markup stored there could have run as script when the picker opened.
  Today's code only ever stores validated time expressions, so this was
  hardening against a tampered store rather than a reachable injection.
  Found by CodeQL (`js/xss-through-dom`).

## 0.9.22 (2026-09-25)

- The pending slot (its tick has passed, the frame is still in flight)
  carries the last frame as a "last known" ghost instead of a blank
  pulsing block. At the live edge that block read like a fault. The ghost
  keeps the same pulse, which stops it passing for a real frame. The
  magnifier, the click-in preview and a crosshair-following grid tile
  show it blurred as well, captioned "expected HH:MM · last frame HH:MM".
  A following tile used to turn red-hatched instead. When the frame
  arrives it replaces the ghost in place. After a gap or a pause there's
  nothing to carry, so that pending slot stays a plain skeleton. A missed
  heartbeat still turns red on schedule. The latest-only grid is
  unchanged. Under `prefers-reduced-motion` the pulses become a static
  dim.

## 0.9.21 (2026-09-25)

- Standalone app: ranges that end at now actually follow now. The app
  resolved `now-5m` once, at page load, so a "Last 5 minutes" tab still
  showed the same five minutes an hour later. Only its right-most slot
  kept updating, and a source that stopped after the page loaded never
  went red. The app now re-evaluates the range and re-mounts on a timer:
  every 30 s for short ranges, up to every 10 minutes for long ones. It
  waits while someone is scrubbing a strip, has the range picker open, or
  the tab is hidden. A pointer parked on a wallboard doesn't count as
  scrubbing, so it can't freeze the view.
- The LIVE badge is now a button. Click it to pause (the window stays
  put, and the badge reads PAUSED), and click again to jump back to now.
  It only appears on ranges that end at now. Before, it was a label that
  lit up for any window ending near page-load time, and it stayed lit
  however stale that window got. App chrome only: the Grafana panel
  moves with the dashboard's own refresh and is unchanged.

## 0.9.20 (2026-09-25)

### Fixes

- The viewer key stays out of image URLs that don't need it. Since 0.9.18
  the reference worker signs its image URLs so the long-lived key can be
  left out of them, but the client kept appending `?k=` to every frame
  URL, signed or not, and the click-in preview copied it along. Now only a
  bare image URL on the API's own origin gets `?k=`. Signed URLs are used
  as returned, and an image host that isn't the API (a public bucket
  domain) is never handed the key. This applies to the panel, the
  standalone app and the embed. The rule is written down under
  `GET /frames` in docs/API.md.
- Reference worker: long windows keep their newest frames. `/frames`
  scanned at most 3,000 frames per request, listing forward from `from`,
  so a window holding more (a week at a 60 s cadence) came back without
  its newest part, which the clients drew as offline. The scan now covers
  up to 25,000 frames. If a window holds even more, the response says
  where it stopped with an `X-Frames-Truncated-After` header, and the
  worker logs a warning, instead of dropping frames silently.

### Dependencies

- `@grafana/*` 13.2.2 with React 19, as dev dependencies (#40). Grafana
  supplies React to the panel at runtime. `grafanaDependency` stays
  `>=10.4.0`, and e2e passes on every Grafana from 10.4 to nightly.
- Scaffold (`@grafana/create-plugin`) 7.8.0 → 7.11.0 (#29, #42).
- Cleared the high-severity advisories that fail the plugin validator's
  osv-scanner: fast-uri, ip-address, js-yaml, nanoid, postcss and
  js-cookie (the last through an `overrides` pin) in August;
  browserslist and js-yaml again in September (#40).
- Routine Dependabot bumps: webpack-cli 7, @types/node 26, @emotion/css,
  glob 13, @grafana/plugin-e2e, Playwright 1.63, jest and Testing
  Library, typescript-eslint and eslint-plugin-jsdoc (#19, #20, #21,
  #23, #24, #34, #37, #41).

### CI

- Installs run on npm 11, so Dependabot-built lockfiles install (#27,
  #28).
- The monthly scaffold-update workflow runs on Node 24 and opens its PR
  (it needs the `GH_PAT_TOKEN` secret).
- GitHub Action bumps (#15, #16, #17, #18, #22, #30, #36, #38).
- First unit tests: `src/core.test.ts` pins the image-URL key rule, and
  `npm run test:ci` runs it.

### Demo and docs

- The fleet simulator and the local dev tokens use the built-in demo's
  names (`site-a`/`site-b`, `source-1` to `source-5`), so the curl
  examples in docs/API.md work against a fresh `wrangler dev`. The
  `site-a` upload used to get a 401.
- `docker compose -f demo/docker-compose.yml up` works from a bare clone:
  a build stage compiles the panel before Grafana starts. `DEMO_PORT`
  overrides the host port.
- New catalog screenshot from the current build.
- README badges and a Contributing section. Changelog entries are dated.
- `docs/API.md` covers write auth: adding a site to the reference worker.
- New runbook for upstream updates: `docs/UPSTREAM-UPDATES.md`.

## 0.9.19 (2026-08-21)

- Standalone app: Grafana-style time-range picker. The topbar clock now
  sits beside a range dropdown — absolute From/To inputs (accepting
  now-expressions, epoch ms, or local `YYYY-MM-DD HH:mm`, with native
  date pickers), quick ranges up to 30 days plus Today so far and
  Yesterday, recently-used ranges, and window-shift/zoom-out buttons.
  Quick picks write relative URLs (`?from=now-6h`) so a shared
  "last hour" link re-evaluates on open instead of freezing; the old
  inline quick-range buttons moved into the picker. App chrome only —
  the Grafana panel and shared core are unchanged.

## 0.9.18 (2026-07-12)

- Signed image URLs (reference worker): setting `IMG_SIGN_KEY` makes
  `/frames` mint a source-scoped expiring HMAC (`?e=&sig=`) on every
  image URL, and `/frame/*` accepts it as authorization — the long-lived
  viewer token no longer rides in image URLs (browser history, dashboard
  JSON, request logs). The client reuses the lo URL's query string when
  it builds the hi-variant preview URL, so one signature covers both
  variants. Viewer token keeps working as a fallback; `IMG_BASE` remains
  the explicit public-content opt-out. See docs/API.md "Read auth".

## 0.9.17 (2026-07-12)

- A dashboard WITHOUT a `site` variable rendered an axis and zero cards:
  the default `${site:csv}` expression stayed literal and filtered out
  every source. Unresolved variable expressions now mean "all sites" —
  the panel works out of the box on a fresh dashboard.
- e2e tests are real and green: page-level locators (plugin-e2e's panel
  locator test-id doesn't exist in every Grafana version's edit pane)
  asserting demo-data rendering in both modes.

## 0.9.16 (2026-07-12)

- Repository CI is green: the scaffold's lint config is now satisfied
  (mechanical brace style via eslint --fix, one comma-expression split)
  and build artifacts (web/vt-core.js, wrangler scratch) are excluded
  from linting. No behavior change.

## 0.9.15 (2026-07-11)

- injectStyles refreshes the shared style tag when a newer module version
  executes in a long-lived page — previously the first-injected CSS won
  forever, so a plugin update could render with the previous version's
  styles until a hard reload.

## 0.9.14 (2026-07-11)

- The future looks EMPTY, not black: the beyond-now region renders as
  the card's own surface, ruled only by hairlines continuing the axis
  ticks — black is its own signal in a screenshot timeline (a dark
  screen), so the unknown future no longer borrows it. Hovering there
  shows no magnifier at all: nothing to preview, only the crosshair and
  time pill. The one rendered thing in the future remains the pulsing
  live-edge slot. Ruling re-renders as the poll carves the spacer.

## 0.9.13 (2026-07-11)

- Time axis ticks now behave like Grafana's own panels. Increments span
  the full range uPlot uses (minutes through years, not capped at 1 day)
  and snap to local calendar boundaries — midnight, the top of the hour,
  the 1st of the month — instead of raw epoch-multiple offsets, so grids
  no longer drift off local `:00`/midnight in non-UTC timezones.
- Tick spacing is sized from the actual rendered label width (canvas
  `measureText`, same idea as Grafana's `calculateSpace`) instead of a
  flat 90px guess, and each zoom tier gets its own label format
  (minute/hour/day/year) instead of one whole-axis binary switch. A
  30-day view went from 4 ticks to a Grafana-matching 15.
- Axis text and tick marks now match Grafana's native dark-theme styling
  exactly: 12px Inter, `rgb(204,204,220)` labels, `rgba(240,250,255,.09)`
  grid/tick color — pulled straight from `@grafana/data`'s theme source
  rather than eyeballed.

## 0.9.12 (2026-07-11)

- The future is now rendered as unknown, not predicted: every era is
  clamped to now, so pause bands (SYSTEM DOWN, SCREEN DARK, ...) stop at
  the present instead of shading the rest of the window, and only ONE
  pending slot exists — the tick whose frame is in flight — pulsing
  gently as an in-limbo indicator. Everything past now is a single inert
  spacer: no shading, no labels, hover shows a plain dash.
- The live edge still slides between dashboard refreshes: the poll
  carves newly-elapsed ticks out of the spacer (or grows a tail pause
  band into it) as time actually passes.
- Cursor guard against zero-width stale wrappers mid-swap, and the
  live-edge rest cursor resolves to the latest frame rather than the
  spacer boundary.

## 0.9.11 (2026-07-11)

- The live edge no longer flashes "offline — last seen" while the newest
  frame is in flight: a slot keeps its future grace until one full step
  past its tick (the same boundary the poll uses to age misses into real
  gaps), and the cursor says "expected — HH:MM" for a just-passed tick
  vs "upcoming — HH:MM" for one ahead of now.

## 0.9.10 (2026-07-11)

- Sandwiched pause bands no longer corrupt into offline-red: uploads
  snap to the NEAREST cadence point, so the goodbye frame sent just
  before a declare could carry a key up to half a cadence after the
  pause began — a phantom "resume" that split the era into a sliver of
  pause plus a frameless "active" run of red gaps. Bounded pause eras
  (a later history event closes them) now trust the registry and never
  probe; only the unbounded tail era infers resume from frames, and it
  ignores the first cadence where the straggler lands.
- A window that is entirely declared-pause renders its band instead of
  vanishing: hideEmpty now treats declared pause as data.

## 0.9.9 (2026-07-11)

- Hatch continuity done right: the fixed-attachment trick from 0.9.7
  doesn't paint inside Grafana's transformed panels (Chrome), reading as
  a solid block. Empty slots now get their hatch background-position
  aligned to their strip offset post-layout instead — continuous
  diagonals everywhere, including Grafana.
- Wide pause bands carry their label inline (SCREEN DARK (UNEXPECTED),
  SYSTEM DOWN (PLANNED), ...) in the reason's color — a strip that is
  all pause explains itself without a hover.
- The neutral paused hatch got a visible stripe contrast.

## 0.9.8 (2026-07-11)

- A hung backend (e.g. a dead dev worker still holding its port) left the
  panel blank forever: the registry fetch never resolved, so boot never
  finished and nothing said why. API requests now carry a 15s timeout,
  and a failed/timed-out registry fetch renders "frames API unreachable"
  in the panel instead of silence.

## 0.9.7 (2026-07-11)

Four fixes from live fleet use:

- A refresh that swapped the DOM under a stationary cursor dimmed every
  card, including the hovered one — the browser fires `mouseenter` on the
  new strip but no `mousemove`, so the dim class landed with no card
  marked hovered. Enter now positions the cursor too.
- The click-in hi-res preview no longer closes on every dashboard
  refresh: it's leased across the double-buffered remounts (the successor
  mount adopts it; a real unmount closes it after a grace).
- Hatch patterns (offline, paused, reasons) are painted with fixed
  attachment so the diagonals run continuously across adjacent slots —
  per-slot gradients restarted at every slot edge, and narrow-slot runs
  showed only the first stripe color (a solid block).
- Slots ahead of _now_ are `future`, not offline: plain dark instead of
  red hatch, "upcoming" instead of "offline — last seen", and they age
  into real gaps only a full step past their tick with no frame.

## 0.9.4 – 0.9.6 (2026-07-11)

- **Pause reasons + intent**: `POST /declare` accepts `X-Reason`
  (`quiet | screen-sleep | app-stopped | system-down`) and `X-Intended`
  (0/1); both ride the history event. Re-declaring with a different
  reason while paused splits the band. Planned reasons render as
  distinct cool-hue hatches with their own labels (SCREEN ASLEEP /
  SYSTEM DOWN (PLANNED) / APP STOPPED / QUIET HOURS); `intended=false`
  gets the amber triage hatch and SCREEN DARK (UNEXPECTED). Undeclared
  silence stays offline-red: red means nobody said goodbye.

## 0.9.3 (2026-07-09)

- A resume frame landing exactly on a paused era's end boundary produced
  a zero-width active era and a degenerate `/frames?from==to` call that
  killed the whole panel. The resume probe now only accepts frames
  strictly inside the era, degenerate spans are skipped, and the
  reference worker answers zero-width windows with `[]` instead of 400.
- Boot resilience: one source's backend error no longer blacks out the
  panel — the source is skipped with a console warning and retried on
  the next refresh.

## 0.9.2 (2026-07-09)

- Multiview tiles run the inline-header gradient vertically (top fade)
  — the horizontal fade only makes sense on wide timeline strips.

## 0.9.1 (2026-07-09)

- Inline header redesigned per feedback: no scrim block. The hostname
  gets its own solid chip bubble, the meta chips keep theirs, all
  floating free over the image. A third `Header` choice — Inline ·
  gradient — backs them with a full-height left-to-right fade for busy
  frames. Web: `?header=inline` or `?header=inline-gradient`.

## 0.9.0 (2026-07-09)

- **Inline header mode**: a `Header` option (Bar / Inline overlay). Inline
  renders each source's header as a two-line scrim badge over the top-left
  of the strip or tile — hostname first, details second — instead of
  spending a row of card height. The badge clamps to two lines, lets all
  pointer events through, and sits under the magnifier and crosshair.
  Web app/embed: `?header=inline`.

## 0.8.4 (2026-07-09)

- `site:<id>` annotation tag scopes an event to every source at that site
  (points and regions). Scoped annotations whose target isn't on the panel
  are dropped rather than shown as global — their context is absent.
- Click a marker to PIN its tooltip: text becomes selectable and http(s)
  URLs in annotation text render as real links (opens in a new tab).
  Click elsewhere or press Escape to release.
- Demo dashboards ship their annotation layer with `hide: false`, so
  Grafana's native per-layer toggle appears in the dashboard controls.
- Demo data: a site-scoped `site:site-b` event and a URL in the deploy
  annotation exercise both features.

## 0.8.3 (2026-07-09)

- Cluster markers show a count badge (×N) instead of only growing
  slightly; the tooltip still lists every member chronologically.
- Demo data now exercises the full annotation matrix: global point,
  source-pinned point, global region, a color-coded source-scoped region
  explaining source-2's outage, and an alert burst tight enough to
  cluster.

## 0.8.2 (2026-07-09)

- Frame delineation now tints the frame instead of exposing the strip
  background. The old 1px `border-left` could never be covered by the
  frame image (overflow clips to the padding box), so every separator
  rendered as a hard near-black line over the `#111` background no matter
  the color set. It's now an `::after` overlay above the image: a whisper
  of shade (black 5%) plus a light inner edge (white 12%) — the seam
  shades light frames and highlights dark ones.

## 0.8.1 (2026-07-09)

- **Annotation lanes** option: `Shared` (one lane above the axis, the
  default) or `Per source` — every source gets its own lane under its
  strip carrying its events plus the globals, which reads better when
  many stacked timelines each have their own story. Web app/embed:
  `?annLanes=per-source`.
- Header chips (timeline cards and multiview tiles) never wrap or
  half-clip: a chip either fits whole on its single line or drops out of
  view; the head tooltip always carries the full set.

## 0.8.0 (2026-07-09)

- Annotations: the panel renders the dashboard's annotations (any
  annotation query, any data source). Points are diamond markers —
  `source:<id>`-tagged ones on that source's strip, the rest on a shared
  lane above the axis; regions shade their span; markers cluster when
  dense; hover for details. Toggle with the **Show annotations** option.
- `skipDataQuery` is now off so annotation data reaches the panel; the
  panel declares annotation support via `setDataSupport`.

## 0.7.0 (2026-07-09)

- Cadence events: sources can change pace (a new `X-Cadence` on upload) or
  declare a pause (`POST /declare`) — the timeline renders each era on its
  own grid, so slow eras aren't false gaps and declared pauses show as
  neutral silence instead of the red offline treatment. Undeclared silence
  still renders offline (the heartbeat contract survives crashes, including
  a crash while paused). Resume is inferred from frames; the worker also
  closes the paused era in the registry on the next upload.
- Slot widths are time-proportional across era boundaries — the x-axis
  stays linear through pace changes and pauses.

## 0.6.0 (2026-07-09)

- One shared UI core (`src/core.ts`) behind the Grafana panel, the
  standalone app, and the embed page (`web/vt-core.js` build).
- Frame-boundary hairlines when slices are wide enough to earn them.

## 0.5.0 (first public cut) (2026-07-09)

Everything to date, extracted from the original kiosk-fleet project:

- Timeline mode: hover-to-scrub tapestry strips (one per source), global
  time cursor, floating magnifier, offline gaps rendered at their true
  temporal width, drag-select zoom, per-source cadence with pixel-budget
  downsampling, double-buffered flash-free refresh, cursor continuity
  across refreshes.
- Multiview grid mode: one tile per source showing latest-in-range or
  following the shared crosshair; offline tiles hatched with last-seen.
- Two-way Grafana shared-crosshair sync (DataHoverEvent).
- Click-in preview at the cursor, hi-res variant with lo fallback.
- Built-in demo data; `API URL` option binds to any backend speaking the
  frames API (docs/API.md). Reference backend: Cloudflare Worker + R2.
