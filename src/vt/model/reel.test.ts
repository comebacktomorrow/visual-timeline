import { buildIntervals } from './intervals';
import { clipTime, MIN_FRAMES_PER_STILL, Reel, videoTime, type ReelSource } from './reel';
import type { Clip, Frame } from '../types';

const MIN = 60e3;
const at = (m: number) => m * MIN;
const fr = (m: number, extra: Partial<Frame> = {}): Frame => ({ ts: at(m), url: `f${m}`, ...extra });

/* a minute promised; frames 0-9 and 13-19 (10 to 12 missing) */
const all = [...Array.from({ length: 10 }, (_, i) => fr(i)), ...Array.from({ length: 7 }, (_, i) => fr(13 + i))];
const source = (extra: Partial<ReelSource> = {}): ReelSource => ({
  step: 10 * MIN,
  fetch: async (from, to) => all.filter((f) => f.ts >= from && f.ts <= to),
  intervals: (frames, range, sample) => buildIntervals({ frames, window: range, now: at(999), promiseAt: () => MIN, sample }).intervals,
  ...extra,
});
const slot = { from: at(10), to: at(20), ts: at(10) };

describe('a slot\'s reel', () => {
  test('the slot\'s frames, the one in force at its start, and the gap', async () => {
    const r = new Reel(source(), slot);
    expect(await r.load(100)).toBe(true);
    expect(r.inSlot().map((f) => f.url)).toEqual(['f13', 'f14', 'f15', 'f16', 'f17', 'f18', 'f19']);
    expect(r.prior()!.url).toBe('f9');
    expect(r.gaps().map((g) => [g.kind, g.from / MIN, g.to / MIN])).toEqual([['dropped', 10, 13]]);
  });

  test('stops: each frame, and the gap\'s start; stepping and cycling through them', async () => {
    const r = new Reel(source(), slot);
    await r.load(100);
    expect(r.stops(100).map((t) => t / MIN)).toEqual([10, 13, 14, 15, 16, 17, 18, 19]);
    expect(r.at(at(11))).toMatchObject({ kind: 'dropped', gap: true });
    expect(r.step(at(10), 1, 100)! / MIN).toBe(13);
    expect(r.step(at(10), -1, 100)).toBeNull();
    expect(r.cycle(at(19), 100)! / MIN).toBe(10);
  });

  test('more frames than shown: evenly through the slot; the total counts thinned rows', async () => {
    const r = new Reel(source({ fetch: async (from, to) => all.filter((f) => f.ts >= from && f.ts <= to).map((f) => ({ ...f, count: 3 })) }), slot);
    await r.load(100);
    expect(r.shown(3).map((f) => f.url)).toEqual(['f13', 'f15', 'f17']);
    expect(r.total()).toBe(21);
  });

  test('the frame it was seeded with is shown until it loads, and not kept after', async () => {
    const r = new Reel(source(), slot, { ts: at(15) + 30e3, url: 'clicked' });
    expect(r.at(at(16)).frame!.url).toBe('clicked');
    await r.load(100);
    expect(r.frames.some((f) => f.url === 'clicked')).toBe(false);
  });

  test('asked again (detail): no finer than the points, judged at their interval', async () => {
    const asked: number[] = [];
    const r = new Reel(source({ detail: async (from, to, n) => { asked.push(n!); return all.filter((f) => f.ts >= from && f.ts < to); } }), slot);
    await r.load(40);
    expect(asked).toEqual([40]);
  });

  test('a load superseded by another says so', async () => {
    const r = new Reel(source(), slot);
    const first = r.load(100);
    const second = r.load(100);
    expect(await first).toBe(false);
    expect(await second).toBe(true);
  });
});

describe('a slot\'s reel with a video clip (M10c)', () => {
  // a clip over 12-16: it plays over the stills 13-15, and covers part of the gap
  const clip = { from: at(12), to: at(16), url: 'c.mp4', fps: 25 };
  const withClip = (clips = [clip]) => source({ clips: async (from, to) => clips.filter((c) => c.to > from && c.from < to) });
  // a second of video a minute (its length known): 25 frames to the stills' one
  const loadedWith = async (clips = [clip]) => {
    const r = new Reel(withClip(clips), slot);
    await r.load(100);
    r.ratio = 1 / MIN;
    return r;
  };

  test('the clip plays over the stills under it, and over the gap', async () => {
    const r = await loadedWith();
    expect(r.clipSpans().map((c) => [c.from / MIN, c.to / MIN])).toEqual([[12, 16]]);
    expect(r.inSlot().map((f) => f.url)).toEqual(['f16', 'f17', 'f18', 'f19']);
    expect(r.total()).toBe(4);
    expect(r.gaps().map((g) => [g.kind, g.from / MIN, g.to / MIN])).toEqual([['dropped', 10, 12]]);
    expect(r.stops(100).map((t) => t / MIN)).toEqual([10, 12, 16, 17, 18, 19]);
    expect(r.at(at(14))).toMatchObject({ kind: 'clip', gap: false, span: { clip } });
    expect(r.at(at(17)).frame!.url).toBe('f17');
  });

  test('a slot that is all clip plays, and its one stop comes round again', async () => {
    const r = await loadedWith([{ from: at(9), to: at(21), url: 'all.mp4', fps: 25 }]);
    expect(r.stops(100).map((t) => t / MIN)).toEqual([10]);
    expect(r.playable(100)).toBe(true);
    expect(r.cycle(at(15), 100)! / MIN).toBe(10);
  });

  test('overlapping clips: the later from its start', async () => {
    const r = await loadedWith([{ from: at(10), to: at(18), url: 'a', fps: 25 }, { from: at(14), to: at(20), url: 'b', fps: 25 }]);
    expect(r.clipSpans().map((c) => [c.clip.url, c.from / MIN, c.to / MIN])).toEqual([['a', 10, 14], ['b', 14, 20]]);
  });

  test('a time in a clip is its fraction of the video, real time or timelapse alike', () => {
    const day = { from: 0, to: 864e5, url: 'day.mp4', fps: 25 };
    expect(videoTime(day, 432e5, 7)).toBeCloseTo(3.5);
    expect(clipTime(day, 3.5, 7)).toBeCloseTo(432e5);
    expect(videoTime(day, -5, 7)).toBe(0);
    expect(clipTime(day, 99, 7)).toBe(864e5);
  });
});

describe('a slot\'s video, zoomed out (M10c)', () => {
  // the clip over 12-16 again: four minutes of the slot
  const clip = { from: at(12), to: at(16), url: 'c.mp4', fps: 25 };
  // no promise here, so a clip covers what would be no data
  const loaded = async (ratio: number | null, frames = all, clips = [clip]) => {
    const r = new Reel(source({
      fetch: async (from, to) => frames.filter((f) => f.ts >= from && f.ts <= to),
      clips: async (from, to) => clips.filter((c) => c.to > from && c.from < to),
      intervals: (fs, range, sample, cs) => buildIntervals({ frames: fs, window: range, now: at(999), hold: MIN, sample, clips: cs }).intervals,
    }), slot);
    await r.load(100);
    r.ratio = ratio;
    return r;
  };

  test('a few seconds of video is watched, over the stills', async () => {
    const r = await loaded(4 / (4 * MIN));   // 4 s for the 4 minutes
    expect(r.videoSeconds()).toBeCloseTo(4);
    expect(r.videoRate()).toBe(1);
    expect(r.watched()).toHaveLength(1);
    expect(r.at(at(14)).kind).toBe('clip');
  });

  test('a little more is sped up to fit; its length unknown, it plays as it is', async () => {
    expect((await loaded(20 / (4 * MIN))).videoRate()).toBeCloseTo(2);
    expect((await loaded(160 / (4 * MIN))).videoRate()).toBeCloseTo(16);
    expect((await loaded(null)).videoRate()).toBe(1);
  });

  test('more than plays in a few seconds (real time): the slot\'s stills, as any slot of frames', async () => {
    const r = await loaded(1 / 1000);   // real time: four minutes of video
    expect(r.videoRate()).toBeNull();
    expect(r.watched()).toEqual([]);
    expect(r.clipSpans()).toHaveLength(1);
    expect(r.inSlot().map((f) => f.url)).toEqual(['f13', 'f14', 'f15', 'f16', 'f17', 'f18', 'f19']);
    expect(r.at(at(14))).toMatchObject({ kind: 'frame', frame: { url: 'f14' } });
    expect(r.playable(100)).toBe(true);
    // 10-12 no data; 12-13 only the clip: a stop of its own, the video's frame
    expect(r.stops(10).map((t) => t / MIN)).toEqual([10, 12, 13, 14, 15, 16, 17, 18, 19]);
    expect(r.at(at(12.5))).toMatchObject({ kind: 'clip' });
  });

  test('sampled with no stills under it: the video\'s own frames, a share of the stops', async () => {
    const r = await loaded(1 / 1000, [fr(9)], [{ from: at(10), to: at(20), url: 'all.mp4', fps: 25 }]);
    expect(r.videoRate()).toBeNull();
    expect(r.stops(5).map((t) => t / MIN)).toEqual([10, 12, 14, 16, 18]);
    expect(r.at(at(15))).toMatchObject({ kind: 'clip', span: { clip: { url: 'all.mp4' } } });
    expect(r.clipAt(at(15))).toBeNull();   // not watched: seeked, not played
  });

  test('more clips than the view can show: the stills, never video with clips left out', async () => {
    const hourly = Array.from({ length: 10 }, (_, i) => ({ from: at(10 + i), to: at(11 + i), url: `h${i}.mp4`, fps: 25 }));
    const r = await loaded(1 / (60 * 1000), all, hourly);   // a second of video a minute: 10 s in all
    r.capacity = 20;
    expect(r.videoRate()).toBe(1);
    expect(r.watched()).toHaveLength(10);
    r.capacity = 5;
    expect(r.videoRate()).toBeNull();
    expect(r.watched()).toEqual([]);
    expect(r.at(at(14))).toMatchObject({ kind: 'frame', frame: { url: 'f14' } });
  });

  test('its pictures: every still taken in the slot, those under a clip too', async () => {
    const r = await loaded(1 / 1000, all, [{ from: at(12.5), to: at(13.5), url: 'a', fps: 25 }, { from: at(10.5), to: at(11), url: 'b', fps: 25 }]);
    expect(r.watched()).toHaveLength(2);
    // the stops leave out the still under the clip; the pictures keep it
    expect(r.inSlot().map((f) => f.url)).not.toContain('f13');
    expect(r.pictures(20).map((f) => f.url)).toEqual(['f13', 'f14', 'f15', 'f16', 'f17', 'f18', 'f19']);
    expect(r.pictures(3).map((f) => f.url)).toEqual(['f13', 'f15', 'f17']);
  });

  /* "Play video from here": the viewer chose to watch video too long for a
   * few seconds; it plays, at real time, but never with clips left out */
  test('a video session plays video too long to watch, at real time, while every clip fits', async () => {
    const minutes = Array.from({ length: 10 }, (_, i) => ({ from: at(10 + i), to: at(11 + i), url: `m${i}.mp4`, fps: 25 }));
    const r = await loaded(1 / 1000, all, minutes);   // real time: 600 s of video
    r.capacity = 20;
    expect(r.videoRate()).toBeNull();
    expect(r.long()).toBe(true);
    expect(r.watched()).toEqual([]);
    r.session = true;
    expect(r.long()).toBe(false);
    expect(r.videoRate()).toBe(1);
    expect(r.watched()).toHaveLength(10);
    expect(r.clipAt(at(12.5))).toMatchObject({ clip: { url: 'm2.mp4' } });
    // dropped: no session plays it
    r.capacity = 5;
    expect(r.fits()).toBe(false);
    expect(r.videoRate()).toBeNull();
    expect(r.watched()).toEqual([]);
    r.session = false;
    expect(r.long()).toBe(false);
  });
});

/* Video is used only where it adds frames to the stills: where its frames
 * (counted at VIDEO_FPS) are denser than the stills over the same stretch. */
describe('a clip that adds no frames is no clip', () => {
  const HOUR = 60 * MIN;
  const DAY = 24 * HOUR;
  // stills every `every` minutes over a day, but none from 13:00 to 14:00
  const stills = (every: number) => Array.from({ length: DAY / (every * MIN) }, (_, i) => fr(i * every)).filter((f) => f.ts < 13 * HOUR || f.ts >= 14 * HOUR);
  const reelOf = async (frames: Frame[], clips: Clip[], sl: { from: number; to: number }, seconds: number | null) => {
    const r = new Reel(source({
      step: sl.to - sl.from,
      fetch: async (from, to) => frames.filter((f) => f.ts >= from && f.ts <= to),
      clips: async (from, to) => clips.filter((c) => c.to > from && c.from < to),
      // no promise: a clip covers what would be no data
      intervals: (fs, range, sample, cs) => buildIntervals({ frames: fs, window: range, now: 2 * DAY, hold: 10 * MIN, sample, clips: cs }).intervals,
    }), { ...sl, ts: sl.from });
    await r.load(100);
    // what a clip's metadata says: seconds of video for the time it covers
    if (seconds !== null) {r.ratio = seconds / (clips[0].to - clips[0].from);}
    return r;
  };

  describe('NASA-like: a day in 7 s (a frame every 10 minutes at 20 fps), stills every 10 minutes', () => {
    const day = [{ from: 0, to: DAY, url: 'day.mp4', fps: 20 }];
    test.each([
      ['an hour', { from: 10 * HOUR, to: 11 * HOUR }],
      ['ten minutes', { from: 10 * HOUR, to: 10 * HOUR + 10 * MIN }],
      ['five minutes, with no still of its own', { from: 10 * HOUR + 2 * MIN, to: 10 * HOUR + 7 * MIN }],
      ['a day', { from: 0, to: DAY }],
    ])('a slot of %s: the stills, as if it had no clip', async (_name, sl) => {
      const r = await reelOf(stills(10), day, sl, 7);
      expect(r.clipSpans()).toEqual([]);
      expect(r.watched()).toEqual([]);
      expect(r.at(sl.from + MIN)).toMatchObject({ kind: 'frame' });
      expect(r.inSlot().length).toBe(stills(10).filter((f) => f.ts >= sl.from && f.ts < sl.to).length);
    });

    test('a stretch the clip covers that its stills don\'t (an hour missing): there, it adds frames', async () => {
      const r = await reelOf(stills(10), day, { from: 13 * HOUR, to: 14 * HOUR }, 7);
      expect(r.clipSpans()).toHaveLength(1);
      expect(r.at(13 * HOUR + 30 * MIN)).toMatchObject({ kind: 'clip' });
    });

    test('where it adds none, what it covered with no still in force is no data again', async () => {
      // stills every 10 minutes but 10:20 missing: the half hour 10:00 to
      // 10:30 holds 2 stills and 0.15 s of video (under 4 frames)
      const r = await reelOf(stills(10).filter((f) => f.ts !== 10 * HOUR + 20 * MIN), day, { from: 10 * HOUR, to: 10 * HOUR + 30 * MIN }, 7);
      expect(r.clipSpans()).toEqual([]);
      expect(r.at(10 * HOUR + 25 * MIN)).toMatchObject({ kind: 'nodata', gap: true });
      expect(r.gaps().map((g) => [g.kind, (g.from - 10 * HOUR) / MIN, (g.to - 10 * HOUR) / MIN])).toEqual([['nodata', 20, 30]]);
    });
  });

  describe('a real-time camera: a clip a minute at 25 fps, a still every 5 minutes', () => {
    const minutes = Array.from({ length: 24 * 60 }, (_, i) => ({ from: at(i), to: at(i + 1), url: `m${i}.mp4`, fps: 25 }));
    test.each([
      ['with a still', { from: 10 * HOUR, to: 10 * HOUR + MIN }],
      ['without one', { from: 10 * HOUR + 2 * MIN, to: 10 * HOUR + 3 * MIN }],
    ])('a slot of a minute %s: the video, over the stills', async (_name, sl) => {
      const r = await reelOf(stills(5), minutes, sl, 60);
      expect(r.clipSpans()).toHaveLength(1);
      expect(r.watched()).toHaveLength(1);
      expect(r.at(sl.from + 30e3)).toMatchObject({ kind: 'clip' });
    });

    test('a slot of five minutes: its clips add frames (too long to watch there, so sampled, as before)', async () => {
      const r = await reelOf(stills(5), minutes, { from: 10 * HOUR, to: 10 * HOUR + 5 * MIN }, 60);
      expect(r.clipSpans()).toHaveLength(5);
      expect(r.videoRate()).toBeNull();
    });

    test('until its length is known, the stills', async () => {
      const r = await reelOf(stills(5), minutes, { from: 10 * HOUR, to: 10 * HOUR + 5 * MIN }, null);
      expect(r.clipSpans()).toEqual([]);
      expect(r.at(10 * HOUR + 30e3)).toMatchObject({ kind: 'frame', frame: { url: 'f600' } });
      r.ratio = 1 / 1000;
      expect(r.clipSpans()).toHaveLength(5);
    });
  });

  test('a host with video and no stills: the video, its length and frame rate known or not', async () => {
    const sl = { from: 10 * HOUR, to: 11 * HOUR };
    for (const day of [[{ from: 0, to: DAY, url: 'day.mp4', fps: 20 }], [{ from: 0, to: DAY, url: 'day.mp4' }]]) {
      for (const seconds of [null, 7]) {
        const r = await reelOf([], day, sl, seconds);
        expect(r.clipSpans()).toHaveLength(1);
        expect(r.at(sl.from + MIN)).toMatchObject({ kind: 'clip' });
      }
    }
  });

  test('no frame rate (the data doesn\'t say): never over stills, even real-time video', async () => {
    const minutes = Array.from({ length: 24 * 60 }, (_, i) => ({ from: at(i), to: at(i + 1), url: `m${i}.mp4` }));
    const sl = { from: 10 * HOUR, to: 10 * HOUR + MIN };
    const r = await reelOf(stills(5), minutes, sl, 60);
    expect(r.clipSpans()).toEqual([]);
    expect(r.at(sl.from + 30e3)).toMatchObject({ kind: 'frame', frame: { url: 'f600' } });
    // where the stills stop (13:00 to 14:00), it plays
    const gap = await reelOf(stills(5), minutes, { from: 13 * HOUR + 10 * MIN, to: 13 * HOUR + 11 * MIN }, 60);
    expect(gap.clipSpans()).toHaveLength(1);
  });

  test('its frame rate decides: the same 7 s day at 20 fps is a frame per still, at 60 about three', async () => {
    const sl = { from: 10 * HOUR, to: 11 * HOUR };
    expect((await reelOf(stills(10), [{ from: 0, to: DAY, url: 'day.mp4', fps: 20 }], sl, 7)).clipSpans()).toEqual([]);
    expect((await reelOf(stills(10), [{ from: 0, to: DAY, url: 'day.mp4', fps: 60 }], sl, 7)).clipSpans()).toHaveLength(1);
  });

  describe('a day in one slot: a clip a minute at 25 fps, a still every 2 minutes', () => {
    const day = { from: 0, to: DAY };
    const minutes = (fps?: (i: number) => number | undefined) =>
      Array.from({ length: 24 * 60 }, (_, i) => ({ from: at(i), to: at(i + 1), url: `m${i}.mp4`, fps: fps ? fps(i) : 25 }));

    test('every clip, each judged against its own stills', async () => {
      const r = await reelOf(stills(2), minutes(), day, 60);
      expect(r.clipSpans()).toHaveLength(24 * 60);
      // every other clip with no frame rate: those are left out, the rest kept
      const half = await reelOf(stills(2), minutes((i) => (i % 2 ? undefined : 25)), day, 60);
      expect(half.clipSpans().map((c) => c.clip.url)).toEqual(Array.from({ length: 12 * 60 }, (_, i) => `m${i * 2}.mp4`));
    });

    test('worked out once, until its clips, frames or length change', async () => {
      const r = await reelOf(stills(2), minutes(), day, 60);
      const spans = r.clipSpans();
      expect(r.clipSpans()).toBe(spans);
      r.ratio = 2 / 1000;
      expect(r.clipSpans()).not.toBe(spans);
      r.ratio = null;
      expect(r.clipSpans()).toEqual([]);
    });

    test('what the player asks every frame stays quick: 200 frames well under a second', async () => {
      const r = await reelOf(stills(2), minutes(), day, 60);
      r.session = true;
      const t0 = performance.now();
      for (let i = 0; i < 200; i++) {
        const t = at(600) + i * 40;
        r.at(t);
        r.long();
        r.clipAt(t);
      }
      expect(performance.now() - t0).toBeLessThan(500);
    });
  });

  test('the threshold: at its frame rate, at least MIN_FRAMES_PER_STILL frames per still', async () => {
    expect(MIN_FRAMES_PER_STILL).toBe(2);
    // stills every 10 minutes: an hour's slot holds 6 (10:00 the one in
    // force at its start), so it takes 12 frames' worth of video, 0.48 s
    const day = [{ from: 0, to: DAY, url: 'day.mp4', fps: 25 }];
    const sl = { from: 10 * HOUR, to: 11 * HOUR };
    expect((await reelOf(stills(10), day, sl, 0.49 * 24)).clipSpans()).toHaveLength(1);
    expect((await reelOf(stills(10), day, sl, 0.47 * 24)).clipSpans()).toEqual([]);
  });
});
