import { resolveTimeZone } from '../time/zones';
import { wireFilters } from '../dom/html';
import { buildSourceModel } from '../model/slots';
import { limited, MODEL_CONCURRENCY } from '../model/pool';
import { matchesTags, parseTagFilter, parseVar } from '../model/filters';
import { zoneTexts } from '../zones/source';
import { bootErrorText, makeApiBackend } from '../backends/api';
import { injectStyles } from '../dom/styles';
import { makeBackend } from '../backends/demo';
import { makePreview } from '../ui/preview';
import { playerContext } from '../ui/playerContext';
import { makeWrapper, q, retireWrapper, revealWrapper } from '../ui/wrapper';
import type { Backend, MountConfig, MountInstance, MountWindow } from '../types';
import type { GridState } from './state';
import { buildTile, fitChips, setShown } from './tile';
import { startPoll } from './poll';

/* ======================= multiview grid mode =======================
 * One tile per host, no timeline. Shows the most recent frame in the
 * window; with follow-crosshair on, shows the frame at the shared
 * crosshair time while another panel is hovered, reverting on clear.
 * cfg: MountConfig (src/vt/types.ts); the host callback is onShown(t). */
export function mountGrid(root: HTMLElement, cfg: MountConfig): MountInstance & { clearExternal(): void } {
  injectStyles();
  const P: MountWindow = { site: parseVar(cfg.site), source: parseVar(cfg.source), from: cfg.from, to: cfg.to };
  const TZ = resolveTimeZone(cfg.timeZone);   // as mountTimeline
  const SPAN = Math.max(1, P.to - P.from);
  const LIVE = P.to > Date.now() - 2 * 60 * 1000;
  const backend: Backend =
    cfg.backend ?? (cfg.apiUrl || cfg.apiFetch ? makeApiBackend(cfg.apiUrl, cfg.apiKey, cfg.apiFetch) : makeBackend(P, SPAN, TZ));
  const budget = 120;   // temporal buckets for crosshair-follow resolution

  const wrap = makeWrapper(root);
  wireFilters(wrap, cfg.onFilter);
  wrap.classList.toggle('fill', cfg.fit === 'fill');
  wrap.innerHTML = '<div class="grid"></div>';

  // the mount's shared state (the fields that change live only here)
  const s: GridState = {
    root, cfg, P, TZ, SPAN, LIVE, backend, wrap,
    hosts: [], tiles: {}, destroyed: false, pollTimer: null, chipFit: null, shownT: null,
    pv: makePreview(root, TZ),
    PANEL_TT: zoneTexts(TZ, TZ, false),
  };

  (async function boot() {
    try {
      s.hosts = (await backend.kiosks(P.site))
        .filter((k) => !P.source || P.source.includes(k.id))
        .filter((k) => matchesTags(k.tags, parseTagFilter(cfg.tagFilter)));
    } catch (e: any) {   // whatever was thrown, read loosely as before
      console.warn('[visual-timeline] sources fetch failed:', e);
      if (s.destroyed) {return;}
      const err = document.createElement('div');
      err.className = 'boot-err';
      err.textContent = bootErrorText(e, cfg.authHint);
      q(s.wrap, '.grid').appendChild(err);
      await revealWrapper(root, wrap);
      return;
    }
    // a few at a time; tiles still go in declared order
    const models = limited(s.hosts, MODEL_CONCURRENCY, (k) =>
      s.destroyed ? Promise.resolve(null) : buildSourceModel(k, P, backend, budget, { hold: s.cfg.hold, expected: s.cfg.expectedCadence, sample: s.cfg.sampleInterval }).catch((e) => {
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
      s.tiles[k.id] = buildTile(s, k, model);
    }
    s.hosts = s.hosts.filter((k) => s.tiles[k.id]);
    // a player adopted from the mount before (a refresh) moves this grid's time
    s.pv.rebind((site, id) => {
      const t = s.hosts.find((d) => d.site === site && d.id === id) && s.tiles[id];
      return t ? playerContext(s.backend, s.cfg, s.P, t.decl, t.model, t.tt, (at) => { if (!s.destroyed) {setShown(s, at);} }) : null;
    });
    setShown(s, null);
    await revealWrapper(root, wrap);
    if (s.destroyed) {return;}   // torn down during the reveal: no poll to leak
    // the tiles' header chips, fitted now and whenever the grid's size changes
    if (typeof ResizeObserver !== 'undefined') {
      s.chipFit = new ResizeObserver(() => { for (const k of s.hosts) {const h = s.tiles[k.id]?.el.querySelector<HTMLElement>('.t-head'); if (h) {fitChips(h);}} });
      s.chipFit.observe(wrap);
    }

    if (LIVE) {startPoll(s);}
  })();

  return {
    setExternalCursor(t) { if (!s.destroyed) {setShown(s, Math.max(P.from, Math.min(P.to, t)));} },
    clearExternal() { if (!s.destroyed) {setShown(s, null);} },
    destroy() {
      s.destroyed = true;
      if (s.pollTimer) {clearInterval(s.pollTimer);}
      s.chipFit?.disconnect();
      s.pv.retire();   // an open preview survives refresh remounts (adopted by the successor)
      retireWrapper(wrap);
    },
  };
}
