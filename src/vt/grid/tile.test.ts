import { fitChips, MIN_CHIP_PX, MIN_CITY_PX } from './tile';

/* fitChips over a header with stubbed widths (jsdom lays nothing out): the
 * site chip and the tags box, as headChips builds them, after the zone
 * chip. Each part has the width it's laid out at (`shown`, 0 once hidden)
 * and its unclipped width (`natural`); a part shown whole has the two
 * equal. A tags box has its first tag's width (`first`). */
function header(parts: Array<{ cls: string; shown: number; natural: number; first?: number }>, headWidth = 200) {
  const head = document.createElement('div');
  head.className = 't-head';
  Object.defineProperty(head, 'clientWidth', { get: () => headWidth });
  head.innerHTML = '<span class="nm">cam</span><span class="st tz">Sydney · +11h</span>';
  for (const p of parts) {
    const el = document.createElement('span');
    el.className = p.cls;
    const hidden = () => el.classList.contains('squeezed');
    Object.defineProperty(el, 'offsetWidth', { get: () => (hidden() ? 0 : p.shown) });
    Object.defineProperty(el, 'clientWidth', { get: () => (hidden() ? 0 : p.shown) });
    Object.defineProperty(el, 'scrollWidth', { get: () => p.natural });
    if (p.first !== undefined) {
      const tag = document.createElement('span');
      tag.className = 'st';
      Object.defineProperty(tag, 'offsetWidth', { get: () => p.first });
      el.appendChild(tag);
    }
    head.appendChild(el);
  }
  return head;
}
const hiddenOf = (head: HTMLElement) =>
  [...head.querySelectorAll(':scope > .st:not(.tz), :scope > .tags')].map((e) => e.classList.contains('squeezed'));

describe('fitChips', () => {
  test('a site chip ellipsised to a stub is hidden; one shown whole stays', () => {
    expect(hiddenOf((() => { const h = header([{ cls: 'st', shown: MIN_CHIP_PX - 12, natural: 72 }]); fitChips(h); return h; })())).toEqual([true]);
    expect(hiddenOf((() => { const h = header([{ cls: 'st', shown: 44, natural: 72 }]); fitChips(h); return h; })())).toEqual([false]);
    // short, but whole: not a stub
    expect(hiddenOf((() => { const h = header([{ cls: 'st', shown: 20, natural: 20 }]); fitChips(h); return h; })())).toEqual([false]);
  });

  test('tags whose first chip is cut off go first, before the site chip', () => {
    const h = header([{ cls: 'st', shown: 72, natural: 72 }, { cls: 'tags', shown: 28, natural: 76, first: 76 }]);
    fitChips(h);
    expect(hiddenOf(h)).toEqual([false, true]);
  });

  test('tags with room for their first chip stay', () => {
    const h = header([{ cls: 'st', shown: 72, natural: 72 }, { cls: 'tags', shown: 80, natural: 160, first: 76 }]);
    fitChips(h);
    expect(hiddenOf(h)).toEqual([false, false]);
  });

  test('the zone chip is never hidden, and a refit shows what fits again', () => {
    const h = header([{ cls: 'st', shown: 20, natural: 72 }]);
    fitChips(h);
    expect(h.querySelector('.tz')!.classList.contains('squeezed')).toBe(false);
    expect(hiddenOf(h)).toEqual([true]);
    // wider again: the chip had room all along once shown (stubbed width)
    const wide = header([{ cls: 'st', shown: 72, natural: 72 }]);
    wide.querySelector('.st:not(.tz)')!.classList.add('squeezed');
    fitChips(wide);
    expect(hiddenOf(wide)).toEqual([false]);
  });

  test('a name wider than what is left ellipsises, only once the chips have given way', () => {
    const fits = header([{ cls: 'st', shown: 72, natural: 72 }]);
    Object.defineProperty(fits, 'scrollWidth', { get: () => 200 });
    fitChips(fits);
    expect(fits.classList.contains('nm-fit')).toBe(false);
    // a long camera id: the site chip is a stub (hidden), and the header still overflows
    const long = header([{ cls: 'st', shown: 14, natural: 72 }]);
    let content = 380;
    Object.defineProperty(long, 'scrollWidth', { get: () => content });
    fitChips(long);
    expect(hiddenOf(long)).toEqual([true]);
    expect(long.classList.contains('nm-fit')).toBe(true);
    // a refit at a width that holds it all drops nm-fit again
    content = 200;
    fitChips(long);
    expect(long.classList.contains('nm-fit')).toBe(false);
  });

  test("the zone's city cut to a sliver is hidden, leaving the offset; a readable one stays", () => {
    const withCity = (shown: number, natural: number) => {
      const h = header([]);
      const tz = h.querySelector('.tz')!;
      tz.innerHTML = '<span class="tzc">Los Angeles</span><span class="tzo"> · −18h</span>';
      const c = tz.firstElementChild as HTMLElement;
      Object.defineProperty(c, 'clientWidth', { get: () => shown });
      Object.defineProperty(c, 'scrollWidth', { get: () => natural });
      fitChips(h);
      return c.classList.contains('squeezed');
    };
    expect(withCity(MIN_CITY_PX - 8, 56)).toBe(true);
    expect(withCity(MIN_CITY_PX + 10, 56)).toBe(false);
    expect(withCity(0, 0)).toBe(false); // no city text: nothing to hide
  });

  test('an unsized header (hidden panel) is left alone', () => {
    const h = header([{ cls: 'st', shown: 10, natural: 72 }], 0);
    fitChips(h);
    expect(hiddenOf(h)).toEqual([false]);
  });
});
