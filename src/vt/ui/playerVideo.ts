import { videoTime, type ClipSpan } from '../model/reel';
import { noteClipLength } from './clipLength';
import { makeVideo, releaseVideo } from './media';
import type { Clip } from '../types';

/* The preview player's video (M10c): the <video> on the stage and a spare
 * out of sight. Any other clip loads in the spare, as a frame loads out of
 * sight before it's shown: the next one while this one plays (like a
 * stream's segments), or the one the playhead jumps to (a scrub, a click,
 * a new slot). The stage keeps its picture until the spare has its own at
 * the playhead, then they swap, and the clip left stays in the spare, so
 * going back to it is instant. Only before the stage has any picture (the
 * player's first clip) does a clip load on the stage, over the still under
 * it. A clip is seeked to the playhead once it knows its length; a larger
 * version that won't play falls back to the smaller. A wait is called
 * loading only once it's lasted a moment and is outside what's buffered. */

/* a wait for video shorter than this (ms) isn't called loading: a seek or
 * a loop back within what's buffered only takes a moment */
const LOADING_AFTER_MS = 600;

/** What the video needs from the player around it. */
export interface PlayerVideoHost {
  /** the popup: its video, loading and no-picture classes */
  el: HTMLElement;
  /** the stage's status text */
  stateEl: HTMLElement;
  /** the viewer's choices, as they change */
  prefs: { muted: boolean; hd: boolean };
  /** the playhead */
  t(): number;
  /** the player is torn down */
  gone(): boolean;
  /** the stage's video has its size (its metadata is in) */
  sized(w: number, h: number): void;
}

export interface PlayerVideo {
  /** the video on the stage (the spare swaps in) */
  readonly video: HTMLVideoElement;
  /** both elements, the stage's first, to put on the stage */
  readonly elements: [HTMLVideoElement, HTMLVideoElement];
  /** the clip at the playhead in the stage's video, seeked to it (unless
   * the video is driving the playhead) */
  show(c: Clip, driving: boolean): void;
  /** the next clip to play, loading in the spare at the start of its part */
  preload(c: ClipSpan | undefined): void;
  /** the stage's video has its metadata and no seek or swap waiting */
  ready(): boolean;
  /** `cb` once ready() (now, if it is); returns the cancel */
  onReady(cb: () => void): () => void;
  /** a wait for video started (true) or ended (false) */
  waitFor(on: boolean): void;
  /** let go of both downloads, and the loading timer */
  release(): void;
}

export function makePlayerVideo(host: PlayerVideoHost): PlayerVideo {
  const { el, stateEl, prefs } = host;
  let video = makeVideo(prefs.muted, 'metadata');
  // the next clip, loading out of sight while this one plays
  let spare = makeVideo(prefs.muted, 'metadata');
  spare.classList.add('spare');
  const elements: [HTMLVideoElement, HTMLVideoElement] = [video, spare];
  /* the clip in the video element, and where to seek it once it can */
  let vidClip: Clip | null = null;
  let vidSrc = '';
  let pendingT: number | null = null;
  /* the clip in the spare, and where to seek it once it knows its length */
  let spareClip: Clip | null = null;
  let spareSrc = '';
  let spareT: number | null = null;
  /* the spare is to take the stage once it has its picture at the playhead
   * (a jump to its clip); a seek of the spare under way */
  let swapWanted = false;
  let spareSeeking = false;
  /* plays waiting for the stage to be ready */
  const waiters = new Set<() => void>();
  const isReady = () => video.readyState >= 1 && pendingT === null && !swapWanted;
  function flushReady(): void {
    if (!isReady()) {return;}
    for (const cb of [...waiters]) { waiters.delete(cb); cb(); }
  }

  /* the clip at the playhead in the video element, seeked to t (once it
   * knows its length): the larger version, when HD and the clip has one */
  const srcOf = (c: Clip) => (prefs.hd && c.hi ? c.hi : c.url);
  function show(c: Clip, driving: boolean): void {
    const t = host.t();
    const src = srcOf(c);
    if (src === vidSrc) {
      // back on the stage's clip: a swap waiting for the spare is off
      if (swapWanted) { swapWanted = false; waitFor(false); }
      if (driving) {return;}
      if (video.readyState >= 1 && video.duration > 0) {video.currentTime = videoTime(c, t, video.duration);}
      else {pendingT = t;}
      return;
    }
    // nothing on the stage yet to keep up: the clip loads there
    if (!video.dataset.pic) {
      swapWanted = false;
      vidClip = c;
      vidSrc = src;
      pendingT = t;
      video.src = src;
      return;
    }
    // the clip in the spare (loading it there if it isn't), at the playhead;
    // the stage keeps its picture until the spare has its own
    if (src !== spareSrc) {
      spareClip = c;
      spareSrc = src;
      spare.preload = 'auto';
      spare.src = src;
      spareT = t;
    } else if (spare.readyState >= 1 && spare.duration > 0) {
      const at = videoTime(c, t, spare.duration);
      // already there (the next clip, loaded at its start): no seek
      if (Math.abs(spare.currentTime - at) > 0.02) { spareSeeking = true; spare.currentTime = at; }
    } else {spareT = t;}
    swapWanted = true;
    waitFor(true);
    trySwap();
  }
  /* the spare, with its picture at the playhead, takes the stage */
  function trySwap(): void {
    if (!swapWanted || host.gone()) {return;}
    if (!spare.dataset.pic || spare.readyState < 2 || spareT !== null || spareSeeking || spare.seeking) {return;}
    swapWanted = false;
    takeSpare();
    flushReady();
  }
  /* the next clip to play, loaded in the spare, at the start of its part */
  function preload(c: ClipSpan | undefined): void {
    if (!c || swapWanted) {return;}
    const src = srcOf(c.clip);
    if (src === vidSrc || src === spareSrc) {return;}
    spareClip = c.clip;
    spareSrc = src;
    spareT = c.from;
    spare.preload = 'auto';
    spare.src = src;
  }
  /* the spare takes the stage; the clip left stays loaded in the spare */
  function takeSpare(): void {
    video.pause();
    video.classList.add('spare');
    spare.classList.remove('spare');
    [video, spare] = [spare, video];
    [vidClip, spareClip] = [spareClip, vidClip];
    [vidSrc, spareSrc] = [spareSrc, vidSrc];
    pendingT = null;
    spareT = null;
    spareSeeking = false;
    video.muted = prefs.muted;
    picture();
    waitFor(video.readyState < 3 && video.seeking);
  }
  function wire(v: HTMLVideoElement): void {
    v.addEventListener('loadedmetadata', () => {
      if (host.gone()) {return;}
      if (v !== video) {
        // the clip loading out of sight: to where it's wanted
        if (spareClip) {noteClipLength(spareClip.url, v.duration);}
        if (spareClip && spareT !== null && v.duration > 0) { spareSeeking = true; v.currentTime = videoTime(spareClip, spareT, v.duration); }
        spareT = null;
        trySwap();
        return;
      }
      host.sized(v.videoWidth, v.videoHeight);
      if (vidClip) {noteClipLength(vidClip.url, v.duration);}
      if (vidClip && pendingT !== null && v.duration > 0) {v.currentTime = videoTime(vidClip, pendingT, v.duration);}
      pendingT = null;
      flushReady();
    });
    // the spare's seek is done (its picture, if drawn, is at the playhead):
    // registered before drawn, which may then let it take the stage
    v.addEventListener('seeked', () => { if (v === spare) {spareSeeking = false;} });
    // a picture once a frame at its position is in, until its source
    // changes (a later seek drops readyState too, but the last picture
    // stays up). Not loadeddata alone: Chromium fires it for the frame at
    // 0 s while the first seek (to the playhead) is under way, before
    // anything is drawn, so the still hid behind a black video while a
    // long file loaded up to the playhead. A seek can land before its frame
    // is decoded, and the rise after it fires only canplay. The spare, once
    // drawn at the playhead, takes the stage
    const drawn = () => {
      if (!v.seeking && v.readyState >= 2) {v.dataset.pic = '1';}
      if (v === spare) {trySwap();}
    };
    v.addEventListener('loadstart', () => { delete v.dataset.pic; });
    for (const e of ['loadeddata', 'canplay', 'seeked', 'playing']) {v.addEventListener(e, drawn);}
    for (const e of ['waiting', 'seeking', 'loadstart']) {v.addEventListener(e, () => { if (v === video) { picture(); waitFor(v.readyState < 3); } });}
    for (const e of ['loadeddata', 'canplay', 'playing', 'seeked']) {v.addEventListener(e, () => { if (v === video) { picture(); waitFor(v.readyState < 3 && v.seeking); } });}
    // a larger version that won't play: the smaller one
    v.addEventListener('error', () => {
      if (v !== video) {
        // the clip wanted won't load out of sight: on the stage, as the first
        // clip does (the smaller version, if the larger fails)
        const wanted = swapWanted ? spareClip : null;
        spareSrc = '';
        spareClip = null;
        if (wanted && !host.gone()) {
          swapWanted = false;
          delete video.dataset.pic;
          show(wanted, false);
        }
        return;
      }
      if (host.gone() || !vidClip || !vidClip.hi || vidSrc !== vidClip.hi) {return;}
      vidSrc = vidClip.url;
      pendingT = host.t();
      v.src = vidClip.url;
    });
  }
  wire(video);
  wire(spare);
  /* A video with no picture yet (a clip's first load) shows the still under
   * it; once it has one, it keeps showing its last picture while it seeks
   * (a still swapped in for a moment flashed, black if it hadn't loaded). */
  function picture(): void {
    el.classList.toggle('no-picture', !video.dataset.pic);
  }
  /* A wait for video (a large file, a slow server, a seek that needs more of
   * it) is called loading only once it's lasted a moment: seeks and loops
   * within what's buffered don't flicker the message. */
  let waitTimer: ReturnType<typeof setTimeout> | null = null;
  function waitFor(on: boolean): void {
    if (!on) {
      if (waitTimer) { clearTimeout(waitTimer); waitTimer = null; }
      loading(false);
      return;
    }
    if (waitTimer || el.classList.contains('loading')) {return;}
    waitTimer = setTimeout(() => {
      waitTimer = null;
      // a seek within what's downloaded is decoding, not loading (fast
      // scrubbing keeps the video seeking all the time)
      if (!host.gone() && (swapWanted || (video.readyState < 3 && !buffered(video, video.currentTime)))) {loading(true);}
    }, LOADING_AFTER_MS);
  }
  // a video still on its way says so, over its last picture
  function loading(on: boolean): void {
    if (el.classList.contains('loading') === on) {return;}
    el.classList.toggle('loading', on);
    if (el.classList.contains('video')) {stateEl.textContent = on ? 'loading video…' : '';}
  }

  return {
    get video() { return video; },
    elements,
    show,
    preload,
    ready: isReady,
    onReady(cb) {
      if (isReady()) { cb(); return () => {}; }
      waiters.add(cb);
      return () => { waiters.delete(cb); };
    },
    waitFor,
    release() {
      // let go of the videos' downloads
      waiters.clear();
      for (const v of [video, spare]) {releaseVideo(v);}
      if (waitTimer) {clearTimeout(waitTimer);}
    },
  };
}

/* whether a video has a time downloaded (with a little after it) */
function buffered(v: HTMLVideoElement, s: number): boolean {
  for (let i = 0; i < v.buffered.length; i++) {
    if (v.buffered.start(i) <= s && s < v.buffered.end(i) - 0.1) {return true;}
  }
  return false;
}
