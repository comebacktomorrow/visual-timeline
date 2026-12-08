/* Visual Timeline core — framework-free DOM implementation shared by the
 * Grafana panel entry (module.ts) and the standalone viewer's web pages,
 * which don't load React and load it as vt-core.js (in
 * comebacktomorrow/visual-timeline-backend, pinned to a release of this
 * repository). The timeline and grid render imperatively, with React
 * only at the panel boundary; a cursor move only repositions and relabels,
 * never rebuilds slots (perf/README.md measures it).
 *
 * This file is the entry point (the panel imports it; npm run build:web
 * bundles it as the VTCore global, the way the backend repository's viewer
 * and perf/harness.html load it): it only re-exports the public
 * names from the modules under src/vt/. */

export { fmtShort, fmtTime, resolveTimeZone, zonedParts, zonedTime } from './vt/time/zones';
export { alignedStart, axisTicks, kindFormat, nextTick, pickTickStep, TICK_STEPS, tickFormat, tickKind } from './vt/time/ticks';
export { clearPauseClasses, erasFor, PAUSE_CLASSES, pauseInfo } from './vt/model/eras';
export { buildSourceModel, ghostFor, slotClass } from './vt/model/slots';
export { buildIntervals } from './vt/model/intervals';
export { matchesTags, parseTagFilter } from './vt/model/filters';
export { fmtOffset, sourceTimeZone, zoneHeadText, zoneLabel, zoneOffsetText } from './vt/zones/source';
export { ApiError, bootErrorText, framesPath, hiUrlFor, imageUrlWithKey, makeApiBackend, resolveFrameUrl, sourcesPath } from './vt/backends/api';
export { esc, headTitle, tagChips } from './vt/dom/html';
export { KTL_VAR_DEFAULTS } from './vt/dom/styles';
export { mountTimeline } from './vt/timeline/mount';
export { mountGrid } from './vt/grid/mount';
