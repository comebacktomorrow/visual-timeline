import { addPauseClasses, clearPauseClasses, pauseInfo, type PauseSubject } from '../model/eras';
import { esc, filterAttrs, headChips, headTitle } from '../dom/html';
import { q } from '../ui/wrapper';
import { attachZoneChip, dressZoneChip, zoneChip } from '../zones/chip';
import { zoneFor } from '../zones/source';
import type { Frame, SourceDecl, SourceModel } from '../types';
import type { GridState, Tile } from './state';
import { playerContext } from '../ui/playerContext';

/* The grid's tiles: building one (header, image, click-in preview), the
 * latest frame of a tile, and setShown, which shows every tile at a time
 * (the shared crosshair) or at its latest frame. */

/* A narrow tile's header gives up room in order: the tags (whole chips
 * only), then the site chip, ellipsised. What's left can be a stub: the
 * first tag cut off, or a chip ellipsised to under MIN_CHIP_PX ("s…"; its
 * padding and border alone are 14 px). So the header hides its tags, then
 * its chips from the last, until nothing shown is a stub. A short chip
 * shown whole stays. The zone chip shrinks to its offset and always stays.
 * Last, a name wider than what's left (a long camera id) ellipsises
 * (nm-fit): only once nothing else can give, so a name that fits is never
 * cut to make room for a chip. Then the zone's city, if it's down to a
 * sliver under MIN_CITY_PX (a clipped letter), is hidden too, leaving the
 * offset. An unsized header (a hidden panel, or no layout at all) is left
 * as is. */
export const MIN_CHIP_PX = 40;
export const MIN_CITY_PX = 16;
export function fitChips(head: HTMLElement): void {
  if (head.clientWidth === 0) {return;}
  head.classList.remove('nm-fit');
  const city = head.querySelector<HTMLElement>(':scope > .st.tz > .tzc');
  city?.classList.remove('squeezed');
  // in header order: the site (or chosen) chips, then the tags
  const parts = [...head.querySelectorAll<HTMLElement>(':scope > .st:not(.tz), :scope > .tags')];
  for (const p of parts) {p.classList.remove('squeezed');}
  const isStub = (p: HTMLElement) => p.classList.contains('tags')
    ? p.clientWidth < ((p.firstElementChild as HTMLElement | null)?.offsetWidth ?? 0)
    : p.offsetWidth < MIN_CHIP_PX && p.scrollWidth > p.clientWidth;
  const anyStub = () => parts.some((p) => !p.classList.contains('squeezed') && isStub(p));
  for (let i = parts.length - 1; i >= 0 && anyStub(); i--) {parts[i].classList.add('squeezed');}
  if (head.scrollWidth > head.clientWidth) {head.classList.add('nm-fit');}
  if (city && city.clientWidth < MIN_CITY_PX && city.scrollWidth > city.clientWidth) {city.classList.add('squeezed');}
}

/* one source's tile; its click opens the preview of the frame it shows */
export function buildTile(s: GridState, decl: SourceDecl, model: SourceModel): Tile {
  const el = document.createElement('div');
  const zone = zoneFor(decl, s.TZ, s.cfg.thumbTimes, s.PANEL_TT);
  const inline = s.cfg.headerMode === 'inline' || s.cfg.headerMode === 'inline-gradient';
  el.className = 'tile' + (inline ? ' inline-head' : '') +
    (s.cfg.headerMode === 'inline-gradient' ? ' inline-grad' : '');
  el.innerHTML =
    '<div class="t-head" title="' + esc(headTitle(decl)) + '"><span class="nm"' + filterAttrs('host', decl.id, !!s.cfg.onFilter) + '>' + esc(decl.id) + '</span>' +
    '<span class="inline-brk"></span>' + zoneChip(zone.srcTZ) +
    headChips(decl, s.cfg.chips, !!s.cfg.onFilter) + '</div>' +
    '<div class="t-img"><img alt="' + esc(decl.id) + '"><span class="t-ts"></span><div class="t-off"></div></div>';
  attachZoneChip(zone, el);
  el.querySelector('img')!.referrerPolicy = 'no-referrer';   // no Referer to wherever the frames are
  // img, .t-ts and .t-off are in the template just set
  const rec: Tile = {
    decl, model, el, shown: null, zone, tt: zone.tt,
    img: el.querySelector('img')!,
    ts: el.querySelector<HTMLElement>('.t-ts')!,
    off: el.querySelector<HTMLElement>('.t-off')!,
  };
  el.addEventListener('click', e => {
    if (rec.shown && rec.shownExpected) {s.pv.open(decl.site, decl.id, rec.shown, e.clientX, e.clientY, null, rec.shownExpected, rec.tt);}
    else if (rec.shown) {
      // the preview is a player over this host's frames; it moves the grid's time
      const player = playerContext(s.backend, s.cfg, s.P, decl, model, rec.tt, (t) => { if (!s.destroyed) {setShown(s, t);} });
      s.pv.open(decl.site, decl.id, rec.shown, e.clientX, e.clientY, rec.shown.hi ?? null, null, rec.tt, player);
    } else if (rec.shownClip != null) {
      // a video clip's time (M10c): the player, there
      const player = playerContext(s.backend, s.cfg, s.P, decl, model, rec.tt, (t) => { if (!s.destroyed) {setShown(s, t);} });
      s.pv.play(decl.site, decl.id, rec.shownClip, e.clientX, e.clientY, rec.tt, player);
    }
  });
  q(s.wrap, '.grid').appendChild(el);
  return rec;
}

/* the latest frame the tile's host took in the window */
export function lastFrame(rec: Tile): Frame | null {
  const f = rec.model.frames;
  return f.length ? f[f.length - 1] : null;
}

/* the last frame taken at or before t */
function frameBefore(rec: Tile, t: number): Frame | null {
  const f = rec.model.frames;
  for (let i = f.length - 1; i >= 0; i--) {if (f[i].ts <= t) {return f[i];}}
  return null;
}

/* t = null → most recent in window; otherwise what's in force at the
 * crosshair time: a frame, a pending one (shown as expected), a pause,
 * dropped (offline: a promise broke) or no data (neutral) */
export function setShown(s: GridState, t: number | null): void {
  s.shownT = t;
  if (s.cfg.onShown) {s.cfg.onShown(t);}                // host chrome hook (standalone app)
  // zone chips: offset at the crosshair, else at the window's live edge
  const live = Math.min(s.P.to, Date.now());
  const zoneAt = t == null ? live : t;
  for (const k of s.hosts) {
    const rec = s.tiles[k.id];
    if (!rec) {continue;}
    if (rec.zone.el) {dressZoneChip(rec.zone, zoneAt);}
    const tt = rec.tt;
    let frame: Frame | null = null, offMsg: string | null = null, pausedMsg: string | null = null,
      pausedAt: PauseSubject | null = null, expectedTs: number | null = null, nodata = false, clipAt: number | null = null;
    // "latest": in a live window, what's in force now; in a past one, the
    // window's last frame (no offline call), or the pause it ended in
    const at = t == null ? live - 1 : t;
    const iv = rec.model.intervalAt(at);
    let kind = iv ? iv.kind : 'nodata';
    const latest = t == null ? lastFrame(rec) : null;
    // a host of video clips: its last one
    const clips = rec.model.clips;
    const lastClip = clips.length ? clips[clips.length - 1] : null;
    if (t == null && !s.LIVE && kind !== 'paused') {kind = latest ? 'frame' : lastClip && lastClip.from < at ? 'clip' : 'nodata';}
    if (t == null && kind === 'frame' && latest) {
      frame = latest;
    } else if (kind === 'frame') {
      frame = iv!.frame!;
    } else if (kind === 'pending') {
      // the promise is due, the frame still in flight: the last frame, as expected
      frame = iv!.frame!;
      expectedTs = iv!.from;
    } else if (kind === 'paused') {
      pausedAt = { paused: true, label: iv!.pause!.label, color: iv!.pause!.color };
      const last = t == null ? lastFrame(rec) : null;
      pausedMsg = pauseInfo(pausedAt).label + (last ? ' — last frame ' + tt.time(last.ts) + tt.sfx(last.ts) : '');
    } else if (kind === 'clip') {
      // no frame, but a video clip covers it (the latest: within the last
      // one): click to play it
      clipAt = t == null && lastClip ? Math.max(lastClip.from, Math.min(at, lastClip.to - 1)) : at;
      offMsg = '▶ video — ' + tt.time(clipAt) + tt.sfx(clipAt);
      nodata = true;
    } else if (kind === 'beyond') {
      offMsg = '—';   // ahead of now: unknown, not a failure: neutral
      nodata = true;
    } else {
      nodata = kind === 'nodata';
      const last = frameBefore(rec, at);
      const ended = last ? null : clips.filter((c) => c.to <= at).pop();
      offMsg = last
        ? (nodata ? 'NO FRAME' : 'OFFLINE') + ' — last seen ' + tt.time(last.ts) + tt.sfx(last.ts)
        : ended ? (nodata ? 'NO VIDEO' : 'OFFLINE') + ' — last clip ended ' + tt.time(ended.to) + tt.sfx(ended.to)
        : t == null ? 'no data in window' : 'no data';
    }
    rec.el.classList.toggle('offline', !!offMsg);
    rec.el.classList.toggle('nodata', !!offMsg && nodata);
    clearPauseClasses(rec.el);
    if (pausedMsg && !offMsg) {addPauseClasses(rec.el, pausedAt);}
    rec.off.textContent = offMsg || pausedMsg || '';
    rec.el.classList.toggle('ghost', !!expectedTs);
    rec.shown = frame;
    rec.shownExpected = expectedTs;
    rec.shownClip = clipAt;
    rec.el.classList.toggle('clip', clipAt !== null);
    if (frame && !offMsg && !pausedMsg) {
      rec.img.src = frame.url;
      rec.ts.textContent = (expectedTs
        ? 'expected ' + tt.short(expectedTs) + ' · last ' + tt.time(frame.ts)
        : tt.time(frame.ts)) + tt.sfx(frame.ts);
    }
  }
}
