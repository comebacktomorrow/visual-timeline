import { frameWidthOf } from '../ui/frameWidth';
import { knownRatio } from '../ui/clipLength';
import { resolveTimeZone } from '../time/zones';
import { wireFilters } from '../dom/html';
import { buildSourceModel } from '../model/slots';
import { limited, MODEL_CONCURRENCY } from '../model/pool';
import { matchesTags, parseTagFilter, parseVar } from '../model/filters';
import { zoneTexts } from '../zones/source';
import { bootErrorText, makeApiBackend } from '../backends/api';
import { injectStyles } from '../dom/styles';
import { makeBackend } from '../backends/demo';
import { annTip, normAnnotations } from '../ui/annotations';
import { makeImageQueue } from '../ui/imageQueue';
import { makePreview } from '../ui/preview';
import { makeWrapper, q, retireWrapper, revealWrapper } from '../ui/wrapper';
import type { Backend, MountConfig, MountInstance, MountWindow } from '../types';
import type { TimelineState } from './state';
import { restoreCursor, setCursor } from './cursor';
import { buildAxis, ruleAllBeyond } from './axis';
import { buildCard, dressAll } from './card';
import { renderAnnotations } from './annotations';
import { startPoll } from './poll';

/* ======================= timeline core ======================= */

/* cfg: MountConfig (src/vt/types.ts); the host callbacks are onHover(t),
 * onHoverClear(), onCursor(t) and onZoom(from, to).
 * timeZone: an IANA name, 'utc', or undefined/'browser' (the viewer's own
 * zone, the default). It sets every time the mount shows as text — axis,
 * cursor, captions, tooltips, the demo frames' clock — and where the axis
 * ticks fall. Data stays UTC epoch ms either way.
 * thumbTimes: 'panel' (default) or 'source'. With 'source', a source that
 * declares a zone (decl.timezone) shows ITS times — magnifier and preview
 * captions, last-seen/expected text, image alt text, grid timestamps — in
 * that zone, each marked with its offset from the panel's: 07:31:00 (+3h).
 * The axis, cursor label and annotation tooltips stay in the panel zone.
 * Either way a zoned source's header names its zone: "Sydney · +3h". */
export function mountTimeline(root: HTMLElement, cfg: MountConfig): MountInstance & { isHovering(): boolean } {
  injectStyles();
  const P: MountWindow = { site: parseVar(cfg.site), source: parseVar(cfg.source), from: cfg.from, to: cfg.to };
  const TZ = resolveTimeZone(cfg.timeZone);
  const SPAN = Math.max(1, P.to - P.from);
  const LIVE = P.to > Date.now() - 2 * 60 * 1000;
  // the least width a slot gets: a frame per this many pixels at most
  const MIN_SLICE_PX = frameWidthOf(cfg);
  const hostWidth = cfg.width || root.clientWidth || 800;   // plugin passes width; web mounts measure
  const pxBudget = Math.max(10, Math.floor((hostWidth - 20) / MIN_SLICE_PX));
  const backend: Backend =
    cfg.backend ?? (cfg.apiUrl || cfg.apiFetch ? makeApiBackend(cfg.apiUrl, cfg.apiKey, cfg.apiFetch) : makeBackend(P, SPAN, TZ));

  const wrap = makeWrapper(root);
  wireFilters(wrap, cfg.onFilter);
  wrap.classList.toggle('fill', cfg.fit === 'fill');
  wrap.innerHTML =
    '<div class="cards"></div>' +
    '<div class="ann-lane" style="display:none"></div>' +
    '<div class="axis"><div class="base"></div><div class="acur"></div></div>';

  // the mount's shared state (the fields that change live only here)
  const s: TimelineState = {
    root, cfg, P, TZ, SPAN, LIVE, hostWidth, pxBudget, backend, wrap,
    hosts: [], cards: {}, cursorT: restoreCursor(root, P), destroyed: false, pollTimer: null,
    axisTickList: [],   // filled by buildAxis; consumed by ruleBeyond
    axisLabels: [],
    suppressClick: false,
    pv: makePreview(root, TZ),
    images: makeImageQueue(),
    PANEL_TT: zoneTexts(TZ, TZ, false),
  };

  (async function boot() {
    try {
      s.hosts = (await backend.kiosks(P.site))
        .filter((k) => !P.source || P.source.includes(k.id))
        .filter((k) => matchesTags(k.tags, parseTagFilter(cfg.tagFilter)));
    } catch (e: any) {   // whatever was thrown, read loosely as before
      // registry unreachable (or hung past the fetch timeout): SAY so —
      // an eternally blank panel points the blame at the wrong layer
      console.warn('[visual-timeline] sources fetch failed:', e);
      if (s.destroyed) {return;}
      const err = document.createElement('div');
      err.className = 'boot-err';
      err.textContent = bootErrorText(e, cfg.authHint);
      q(s.wrap, '.cards').appendChild(err);
      await revealWrapper(root, wrap);
      return;
    }
    // a few at a time; cards still go in declared order
    const models = limited(s.hosts, MODEL_CONCURRENCY, (k) =>
      s.destroyed ? Promise.resolve(null) : buildSourceModel(k, P, backend, pxBudget, { hold: s.cfg.hold, expected: s.cfg.expectedCadence, sample: s.cfg.sampleInterval, videoRatio: knownRatio(k.site + '/' + k.id) ?? undefined }).catch((e) => {
        // one source's backend hiccup must not black out the whole panel;
        // the next refresh retries it
        console.warn('[visual-timeline] model build failed for ' + k.id + ':', e);
        return null;
      }));
    for (const [i, k] of s.hosts.entries()) {
      const model = await models[i];
      if (s.destroyed) {return;}
      if (!model) {continue;}
      // declared pause IS data — a source that is all SCREEN DARK for the
      // window must render its band, not vanish as if it never reported
      if (cfg.hideEmpty && !model.slots.some((sl) => sl.frame || sl.paused)) {continue;}
      s.cards[k.id] = buildCard(s, k, model);
    }
    s.hosts = s.hosts.filter((k) => s.cards[k.id]);
    // a player this mount adopted from the one before (a refresh) steps
    // through these cards' slots and moves this crosshair from now on
    s.pv.rebind((site, id) => {
      const k = s.hosts.find((d) => d.site === site && d.id === id);
      return k ? s.cards[k.id].player?.() ?? null : null;
    });
    buildAxis(s);
    ruleAllBeyond(s);
    // host-provided annotations (Grafana: the dashboard's own annotation
    // queries, whatever data source they run on) win; the mock seam only
    // fills demo mode so the feature is visible without a backend
    const rawAnns = (cfg.annotations && cfg.annotations.length)
      ? cfg.annotations
      : (backend.annotations ? backend.annotations() : []);
    if (cfg.showAnnotations !== false) {renderAnnotations(s, normAnnotations(rawAnns, P));}
    setCursor(s, s.cursorT, null, true);   // rest position; don't publish
    await revealWrapper(root, wrap, s.images.idle());   // swap in once images load (or 0.9 s)
    if (s.destroyed) {return;}             // torn down during the reveal: no poll to leak
    dressAll(s, 20);                       // hatch alignment + labels once layout is real

    if (LIVE) {startPoll(s);}
  })();

  return {
    setExternalCursor(t) { if (!s.destroyed) {setCursor(s, t, null, true);} },
    isHovering() { return wrap.classList.contains('strip-hover'); },
    destroy() {
      s.destroyed = true;
      s.images.stop();
      if (s.pollTimer) {clearInterval(s.pollTimer);}
      // a strip swapped out under a resting cursor gets no mouseleave: its
      // hover flipbook (a dwell, a 4 Hz loop, a looping video) stops here
      for (const c of Object.values(s.cards)) {c.teardown?.();}
      s.pv.retire();   // an open preview survives refresh remounts (adopted by the successor)
      annTip().close();   // a hovered or pinned tip at teardown would strand
      retireWrapper(wrap);
    },
  };
}
