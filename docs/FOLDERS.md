# Frames from a web folder or a public bucket

The Visual Timeline data source's **HTTP folder** connection reads timestamped
images where they already land: a web server's folder, or a public S3-compatible
bucket. Cameras that upload snapshots by FTP, motion and motionEye, Home
Assistant's `camera.snapshot`, timelapse scripts and anything that writes JPEGs
to S3 or MinIO all write files like this. No database or API of your own is
needed: the folder's listing is the index.

- **Listings** go through Grafana's server (the data source's proxy route), with
  an optional bearer token that never reaches the browser.
- **Images** load straight from the folder in viewers' browsers, so the folder
  must be reachable from them. When browsers reach it at another address than
  Grafana's server does, set **Image URL**.
- **Hosts** are whatever the listing holds: every `{host}` value it finds.

## Settings

| Setting                  | What it is                                                                                                                                                                                                            |
| ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Folder URL**           | The folder's base URL, as Grafana's server reaches it.                                                                                                                                                                |
| **Image URL**            | Only when browsers reach the folder elsewhere (an internal name for Grafana, a public one for browsers).                                                                                                              |
| **Listing**              | **HTML links** (Apache, nginx's default autoindex, lighttpd, Python's `http.server`, IIS), **JSON** (nginx `autoindex_format json`, Caddy `file_server browse`) or **S3 bucket** (a public bucket's `ListObjectsV2`). |
| **Path template**        | Where frames live below the folder (below).                                                                                                                                                                           |
| **Video path template**  | Experimental, optional: where video clips live below the folder, named like the frames (Video clips, below).                                                                                                          |
| **Video frame rate**     | Experimental, optional: the clips' frames a second (Video clips, below). Empty: video plays only where there are no frames.                                                                                           |
| **Expected every**       | Optional: how often each host takes a frame (`1m`, `30s`), as a promise. A frame missing past it is drawn red, as offline. Empty: no promise; a missing frame is never offline (below).                               |
| **Time zone**            | The zone the times in names are in. Empty: UTC.                                                                                                                                                                       |
| **Small / Large images** | With `{variant}`: its value for strips and grids, and for the click-in preview.                                                                                                                                       |
| **Bearer token**         | Optional; sent by Grafana's server with each listing. Anyone who can query the data source can use it (Security, below).                                                                                              |

## The path template

One template describes every frame's path below the folder:

- **Time:** `{YYYY}` `{MM}` `{DD}` `{DDD}` (day of the year) `{HH}` `{mm}` `{ss}`,
  or `{epoch}` (seconds) or `{epoch_ms}`.
- **Identity:** `{host}` (required), `{site}` and `{variant}` (an image size,
  any text: `lo`, `512`, `625x375`).
- **Anywhere:** placeholders can sit in folder names or in the file name, and
  one can repeat (a host's folder and its file name); every occurrence must
  agree. Other text matches literally, and files that don't match are ignored.

Times in a file name should run from the largest unit to the smallest
(`{YYYY}{MM}{DD}_{HH}{mm}{ss}`), so names sort by time. Each frame keeps its
own time, so seconds that drift don't matter.

Date folders (`{YYYY}/{MM}/{DD}/`) are never listed: the data source builds
the ones a time range needs. Folders named by a host, site or variant are
listed, unless the query already names them.

## Examples

| Source                                                                    | Listing   | Template                                                                                                                                                                          |
| ------------------------------------------------------------------------- | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| One folder per camera, a file per minute                                  | HTML      | `{host}/{YYYY}{MM}{DD}-{HH}{mm}{ss}.jpg`                                                                                                                                          |
| Daily folders with small and large sizes                                  | JSON      | `{site}/{host}/{YYYY}-{MM}-{DD}/{HH}{mm}{ss}_{variant}.jpg`                                                                                                                       |
| Epoch names                                                               | HTML      | `{host}/{epoch_ms}.jpg`                                                                                                                                                           |
| NASA SDO (the Sun), `https://sdo.gsfc.nasa.gov/assets/img`                | HTML      | `browse/{YYYY}/{MM}/{DD}/{YYYY}{MM}{DD}_{HH}{mm}{ss}_{variant}_{host}.jpg` (small `512`, large `2048`)                                                                            |
| NOAA GOES-19 Band 13, `https://cdn.star.nesdis.noaa.gov/GOES19/ABI/CONUS` | HTML      | `{host}/{YYYY}{DDD}{HH}{mm}_GOES19-ABI-CONUS-13-{variant}.jpg` (host `13`: set the query's Hosts to `13`, so only that band's folder is read; small `625x375`, large `2500x1500`) |
| USGS river cameras, `https://usgs-nims-images.s3.amazonaws.com`           | S3 bucket | `{variant}/{host}/{host}___{YYYY}-{MM}-{DD}T{HH}-{mm}-{ss}Z.jpg` (small `thumbnail`, large `720`)                                                                                 |

The SDO and USGS rows run as the demo stack's **The Sun** and **Rivers**
dashboards (README: Demo), provisioned in
`grafana/provisioning/datasources/public-feeds.yaml`.

Credit public sources on any dashboard that shows them: "Courtesy of NASA/SDO
and the AIA, EVE, and HMI science teams"; "NOAA/NESDIS/STAR"; "USGS".

## Video clips (experimental)

A folder can hold video beside its frames. Set **Video path template** to
where the clips live, with the same placeholders. Each clip spans the finest
time its name gives, read in the folder's time zone:

- `{DD}` (or `{DDD}`): the whole day, as NASA SDO's daily movies are;
- `{HH}`: the hour; `{mm}`: the minute;
- down to `{ss}` or an epoch: the name says when the clip starts, not how
  long it runs, so it lasts a frame's time (one a minute: a minute of video).

With `{variant}`, the Small and Large values pick a clip's two versions,
as for images. The preview player plays a clip over the frames it covers
(README: Video clips). Frames are still what fill the strip, so keep them
coming beside the video.

Video earns its place where it has frames between your frames: a camera's
clip at 25 frames a second beside a still a minute. NASA SDO's daily movies
(`dailymov/`) don't, which is why the demo leaves them out: a frame every 10
minutes, as its stills have, at half their size.

Set **Video frame rate** to the clips' frames a second: a browser doesn't
say it. Video is played over the frames only where it has at least two of
its frames per frame over the same stretch (its length times its rate). A
clip with about one frame per frame adds nothing, and is left out: the player
shows the frames, sharper and at their own times. Without a frame rate,
video plays only where there are no frames.

A slot is never shorter than the time between frames, and the player plays a
slot's video by itself only up to 160 s of it (ten seconds at 16×). With
frames every 2 minutes or less, real-time video plays as soon as the slot
opens. With frames further apart, the slot holds more video than that: the
player offers "▶ Play video from" the playhead, which plays it at real time,
on through the slot's clips, until "Show stills".

The demo's **Video** dashboard reads
a folder the demo stack generates, with clips that do add frames
(`demo/camera/generate.sh`): template
`{host}/{YYYY}-{MM}-{DD}/{HH}{mm}{ss}_{variant}.jpg`, video
`{host}/{YYYY}-{MM}-{DD}/{HH}{mm}.mp4` (each clip a minute), frame rate 25,
JSON listing.

A clip with its index at the end of the file (as NASA's are) shows the frame
underneath, and says it's loading, until enough of it is in; serve yours with
their index first (`ffmpeg -movflags +faststart`) and they start sooner.

## Serving a folder

- **nginx:** `location /frames/ { alias /srv/frames/; autoindex on; }`, with
  `autoindex_format json;` for the JSON listing.
- **Apache:** `Options +Indexes` on the folder.
- **Caddy:** `file_server browse`.
- **A bucket:** a public bucket answers `ListObjectsV2` without credentials.
  Private buckets aren't supported yet (planned for 2.1, below).

A listing is reused for a minute, so a dashboard's panels and variables share
it. A date folder whose day, hour or month ended more than 15 minutes ago is
reused for an hour, so a long range re-lists only its recent folders on each
refresh. A frame uploaded later than that into a past folder can take up to an
hour to appear.

A query lists at most 200 folders. It lists the newest first, so past the cap
the oldest times aren't read, for every host alike, and the panel shows a
notice. Folders that name no time (a host's folder of every frame it ever took)
can't be ordered by time, so there the cap can leave out whole hosts.

For long ranges, choose a layout that needs few folders. Each host needs one
listing per date folder the range touches, plus one for the folder of hosts
unless the query names them:

- **Day folders:** 30 days is 31 listings per host, so 6 hosts fit.
- **Month folders** (`{host}/{YYYY}-{MM}/…`): a year is 13 per host, so 15
  hosts fit.
- **Hour folders:** a day is 25 per host, so 7 hosts fit. They suit short
  ranges only.
- **No date folders** (`{host}/{epoch}.jpg`): one listing per host, whatever
  the range, but each listing holds every frame the host has.

## Security

Grafana's proxy route for the folder isn't limited to the listings the data
source builds. Anyone who can query the data source (by default every Viewer)
can ask Grafana's server to GET any path below the folder URL, and the bearer
token is sent with it. So:

- **Make the token read-only, and scope it to the folder.** Never use a token
  that can write, or that reaches other folders, buckets or APIs.
- **Serve only the frames at the folder URL.** Use a dedicated host or virtual
  host whose root is the frames' folder, not a path on a server that also
  serves other files or an API. Don't rely on the folder URL's path to fence
  the token in.

The token itself never reaches the browser. Only GET is allowed.

## Missing frames

A folder says nothing about how often its hosts take frames, so by default
they promise nothing: each frame is shown until the next one, and a long
silence is a neutral "no data", never offline (README: "How a time range is
drawn"). For heartbeat cameras whose missing frames matter, set **Expected
every**: a frame missing past it is then drawn red, as offline. A panel's
**Expected cadence** does the same for one panel.

## Small and large images

Both are optional: with one size, it's used for the strips and the preview. The
data source never resizes images. Producing a small size is your pipeline's
job: the uploader can post both (as the backend repository's
`selfhost/snapshot-uploader.sh` does), a
bucket event can trigger a small resize job, or an on-the-fly resizer (imgproxy,
imagor, thumbor, nginx `image_filter`, Cloudflare Image Transformations) can sit
in front of the folder. Full-size images work, but cost bandwidth and browser
decoding with many hosts: a strip holds an image per slot (a few hundred per
host), each decoded at its full size, so keep the small size to about 320 px
wide or less.

## Private buckets

A private bucket needs something on a server to hold its key: listing it
takes signed requests, which Grafana's proxy can't make, and viewers'
browsers need a signed link for each image, since an `<img>` tag can't carry
credentials. The data source can't do either yet; 2.1 is planned to, for any
S3-compatible store (AWS, R2, MinIO, B2). Until then:

- **Keep the listing private, the images public:** let viewers' browsers read
  the bucket's objects but not list them. Serve the listing from a web
  server that has the files (the bucket mounted, or a synced copy) and
  requires the connection's **Bearer token**, and set **Image URL** to the
  bucket's public address. Anyone with an image's exact URL can load it;
  nobody can list the bucket without the token.
- **Return signed links from another data source:** any query whose rows have
  a time, a host and a signed URL works (README: "Frames from any data
  source"). The reference worker does this for R2.
