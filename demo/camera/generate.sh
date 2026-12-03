#!/bin/sh
# The demo's generated camera (demo/docker-compose.yml): a minute of video
# a minute, and a still every 2 minutes, each with the UTC time to the frame
# burnt in, so anyone can check the picture against the player's playhead.
#
#   /out/cam/YYYY-MM-DD/HHmm.mp4            a minute, 25 fps, 640x360, H.264
#   /out/cam/YYYY-MM-DD/HHmm00_small.jpg    a still, 320x180
#   /out/cam/YYYY-MM-DD/HHmm00_large.jpg    the same still, 1280x720
#
# On start it fills in the last KEEP_MIN minutes (newest first, so recent
# history shows soonest); then it writes each minute's clip as the minute
# ends, and deletes what's older than KEEP_MIN. Each minute it fills in any
# minute missing from the window, so a slow start leaves no holes. Files appear whole: each is
# written under a name the folder's templates don't match, then renamed.
set -eu

OUT=${OUT:-/out}
HOST=${HOST:-cam}
KEEP_MIN=${KEEP_MIN:-150}
# The strip's slots are a still's time at least, and the player plays a
# slot's video by itself only up to 160 s of it (MAX_RATE x PLAY_TARGET_S in
# src/vt/model/reel.ts): two minutes of real-time video plays when the slot
# opens; more plays from the player's "Play video from" bubble.
STILL_MIN=${STILL_MIN:-2}
FPS=25
FONT=/usr/share/fonts/dejavu/DejaVuSansMono-Bold.ttf

day() { date -u -d "@$1" +%Y-%m-%d; }
hhmm() { date -u -d "@$1" +%H%M; }

# the picture at size WxH from epoch $1 for $2 frames, kind $3 (video or
# still), into $4: a dark field, the time to the millisecond (a frame is 40
# ms), a block that crosses the picture once a second (its place is the
# frame), and a bar that fills over the minute. Every clip and still starts
# on a minute.
render() {
  s=$1 n=$2 kind=$3 out=$4 w=$5 h=$6
  k=$(( h * 100 / 360 ))   # text scale, percent of the 360-line size
  f=$(mktemp)
  cat > "$f" <<EOF
color=c=0x1b2430:s=${w}x${h}:r=${FPS}[bg];
color=c=0xf2b134:s=$(( h / 9 ))x$(( h / 9 )):r=${FPS}[block];
color=c=0x4fb3ff:s=${w}x$(( h / 30 )):r=${FPS}[bar];
[bg][block]overlay=eval=frame:x='mod(n,${FPS})*(W-w)/(${FPS}-1)':y=H*0.62[a];
[a][bar]overlay=eval=frame:x='W*(n/(60*${FPS})-1)':y=H-h,
drawtext=fontfile=${FONT}:fontcolor=white:fontsize=$(( 60 * k / 100 )):x=(w-tw)/2:y=h*0.22:text='%{pts\:gmtime\:${s}\:%H\\\\\:%M\\\\\:%S}.%{eif\:mod(n\,${FPS})*1000/${FPS}\:d\:3}',
drawtext=fontfile=${FONT}:fontcolor=0xb8c4d0:fontsize=$(( 20 * k / 100 )):x=(w-tw)/2:y=h*0.44:text='%{pts\:gmtime\:${s}\:%Y-%m-%d} UTC   ${kind}   frame %{eif\:mod(n\,${FPS})\:d\:2} of ${FPS}'
EOF
  if [ "$kind" = video ]; then
    ffmpeg -nostdin -loglevel error -y -filter_complex_script "$f" -frames:v "$n" \
      -c:v libx264 -preset slow -tune animation -pix_fmt yuv420p -g 250 \
      -crf 30 -maxrate 45k -bufsize 1000k -movflags +faststart -f mp4 "$out"
  else
    ffmpeg -nostdin -loglevel error -y -filter_complex_script "$f" -frames:v 1 -q:v 5 -f image2 "$out"
  fi
  rm -f "$f"
}

# minute $1 (an epoch on the minute): its clip, and its stills every STILL_MIN
minute() {
  m=$1
  dir="$OUT/$HOST/$(day "$m")"
  name=$(hhmm "$m")
  mkdir -p "$dir"
  if [ $(( (m / 60) % STILL_MIN )) -eq 0 ] && [ ! -e "$dir/${name}00_large.jpg" ]; then
    render "$m" 1 still "$dir/.${name}_small.part" 320 180
    render "$m" 1 still "$dir/.${name}_large.part" 1280 720
    mv "$dir/.${name}_small.part" "$dir/${name}00_small.jpg"
    mv "$dir/.${name}_large.part" "$dir/${name}00_large.jpg"
  fi
  # a clip once its minute is over
  if [ $(( m + 60 )) -le "$(date -u +%s)" ] && [ ! -e "$dir/$name.mp4" ]; then
    render "$m" $(( 60 * FPS )) video "$dir/.$name.part" 640 360
    mv "$dir/.$name.part" "$dir/$name.mp4"
  fi
}

# what's older than KEEP_MIN: names sort by time, so compare them as text
prune() {
  cut="$(day "$1")/$(hhmm "$1")"
  for p in "$OUT/$HOST"/*/*; do
    [ -e "$p" ] || continue
    d=${p%/*}; d=${d##*/}; b=${p##*/}
    key="$d/$(printf %.4s "${b#.}")"
    if expr "$key" \< "$cut" > /dev/null; then rm -f "$p"; fi
  done
  # a part left by a render that was stopped (none is under way here)
  rm -f "$OUT/$HOST"/*/.*.part
  for d in "$OUT/$HOST"/*; do rmdir "$d" 2>/dev/null || true; done
}

# every minute: the whole window, newest first (anything missing: at the
# start, the last KEEP_MIN minutes; then the minute just ended), then prune
echo "camera: filling in the last $KEEP_MIN minutes, newest first"
while true; do
  cur=$(( $(date -u +%s) / 60 * 60 ))
  m=$cur
  while [ "$m" -ge $(( cur - KEEP_MIN * 60 )) ]; do
    minute "$m"
    m=$(( m - 60 ))
  done
  prune $(( cur - KEEP_MIN * 60 ))
  wait=$(( cur + 61 - $(date -u +%s) ))
  [ "$wait" -gt 0 ] && sleep "$wait"
done
