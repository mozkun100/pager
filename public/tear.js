// =============================================================
//  حركة قطع التذكرة
//  الشق يمشي على خط التثقيب من جهة للجهة الثانية، الحافة تصير ممزقة،
//  والجزء السفلي يتأرجح من آخر زاوية ماسكة فيه ويطيح.
//  تُستخدم عند العميل (تذكرته) وعند الكاشير (بطاقة الطلب لما ينقفل).
// =============================================================

const Tear = (() => {
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // نرجّع التذكرة لحالتها الأصلية (لو انقطعت قبل)
  function reset(root) {
    if (!root) return;
    root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    root.querySelectorAll('.torn').forEach((el) => el.classList.remove('torn'));
    root.querySelectorAll('[data-tear-origin]').forEach((el) => {
      el.style.transformOrigin = '';
      el.removeAttribute('data-tear-origin');
    });
  }

  const run = (el, frames, opts) => el.animate(frames, { fill: 'forwards', ...opts }).finished;

  // top: الجزء العلوي (اختياري) — stub: الجزء اللي ينقطع — gap: خط الشق (اختياري)
  // fromRight: القطع يبدأ من اليمين (الافتراضي: عشوائي)
  // pivotY: ارتفاع نقطة التعليق داخل الجزء (للكاشير: خط التثقيب)
  async function play({ top, stub, gap, fromRight = Math.random() < 0.5, pivotY = null }) {
    const s = fromRight ? 1 : -1;
    stub.style.transformOrigin = pivotY == null
      ? (fromRight ? 'left top' : 'right top')
      : `${fromRight ? '0px' : '100%'} ${pivotY}px`;
    stub.setAttribute('data-tear-origin', '1');

    if (reduceMotion()) { // بدون حركة: يختفي بهدوء
      await run(stub, [{ opacity: 1 }, { opacity: 0 }], { duration: 250 });
      return;
    }

    // 1) الشق يمشي على الخط، والجزء يميل شوي معه
    const first = [run(stub, [{ transform: 'rotate(0deg)' }, { transform: `rotate(${2 * s}deg)` }], { duration: 700, easing: 'ease-in' })];
    if (gap) {
      gap.style.top = (stub.offsetTop - 2) + 'px';
      gap.style.background = getComputedStyle(document.body).backgroundColor; // نفس لون الخلفية = فراغ
      gap.style.transformOrigin = fromRight ? 'right center' : 'left center';
      gap.setAttribute('data-tear-origin', '1');
      first.push(run(gap, [{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 700, easing: 'cubic-bezier(.45,0,.55,1)' }));
    }
    await Promise.all(first);

    // 2) الحافة تصير ممزقة، والجزء يتأرجح من الزاوية الأخيرة
    top?.classList.add('torn');
    stub.classList.add('torn');
    await run(stub, [
      { transform: `rotate(${2 * s}deg)` },
      { transform: `translate(${6 * s}px, 6px) rotate(${14 * s}deg)`, offset: 0.6 },
      { transform: `translate(${4 * s}px, 4px) rotate(${9 * s}deg)` },
    ], { duration: 380, easing: 'ease-out' });

    // 3) يطيح لتحت ويختفي
    await run(stub, [
      { transform: `translate(${4 * s}px, 4px) rotate(${9 * s}deg)`, opacity: 1 },
      { transform: `translate(${50 * s}px, 180%) rotate(${32 * s}deg)`, opacity: 0 },
    ], { duration: 650, easing: 'cubic-bezier(.5,0,.9,.4)' });
  }

  // للكاشير: بطاقة كاملة تنقطع عند خط التثقيب (ننسخها نسختين: فوق وتحت الخط)
  async function tearCard(card) {
    const perf = card.querySelector('.perf');
    if (!perf) return;
    const r = card.getBoundingClientRect();
    if (!r.width) return;
    const perfY = perf.getBoundingClientRect().top - r.top;
    const clone = (clip) => {
      const c = card.cloneNode(true);
      Object.assign(c.style, {
        position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px',
        margin: '0', zIndex: '40', pointerEvents: 'none', clipPath: clip,
      });
      document.body.append(c);
      return c;
    };
    const topPart = clone(`inset(0 0 ${r.height - perfY}px 0)`);
    const stubPart = clone(`inset(${perfY}px 0 0 0)`);
    // الجزء السفلي يتأرجح من زاوية خط التثقيب (مو من أعلى البطاقة)
    const fromRight = Math.random() < 0.5;
    try {
      await play({ stub: stubPart, fromRight, pivotY: perfY });
    } finally {
      stubPart.remove();
    }
    await run(topPart, [{ opacity: 1 }, { opacity: 0, transform: 'scale(.96)' }], { duration: reduceMotion() ? 150 : 300 });
    topPart.remove();
  }

  return { play, reset, tearCard };
})();
