// =============================================================
//  قطع التذكرة بالسحب (لإيقاف التنبيه)
//  لما يجهز الطلب، العميل يسحب إصبعه على خط التثقيب من اليمين لليسار
//  أو من اليسار لليمين: الشق يمشي مع إصبعه، ولو تعدّى النص تنقطع
//  التذكرة (الحافة تصير ممزقة، والجزء السفلي يتأرجح من آخر زاوية ويطيح)
//  ويوقف التنبيه. لو ترك قبل النص، ترجع التذكرة مكانها.
// =============================================================

const Tear = (() => {
  const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const run = (el, frames, opts) => el.animate(frames, { fill: 'forwards', ...opts }).finished;

  // نرجّع التذكرة سليمة
  function reset(root) {
    if (!root) return;
    root.getAnimations({ subtree: true }).forEach((a) => a.cancel());
    root.querySelectorAll('.torn').forEach((el) => el.classList.remove('torn'));
    root.querySelectorAll('[data-tear]').forEach((el) => {
      el.style.transform = '';
      el.style.transformOrigin = '';
      el.removeAttribute('data-tear');
    });
  }

  // panel: التذكرة — top/stub: الجزء العلوي والسفلي — gap: خط الشق — scissors: المقص (مكانه بالـ CSS)
  // onTorn: يُنادى بعد ما تنقطع التذكرة
  function attachSwipe({ panel, top, stub, gap, scissors, onTorn }) {
    let enabled = false, busy = false, dragging = false;
    let x0 = 0, width = 1, progress = 0, fromRight = true;

    // نرسم حالة الشق حسب نسبة السحب (0 إلى 1)
    function draw(p, right) {
      gap.style.top = (stub.offsetTop - 2) + 'px';
      gap.style.background = getComputedStyle(document.body).backgroundColor; // فراغ بلون الخلفية
      gap.style.transformOrigin = right ? 'right center' : 'left center';
      gap.style.transform = `scaleX(${p})`;
      stub.style.transformOrigin = right ? 'left top' : 'right top';
      stub.style.transform = `rotate(${(right ? 1 : -1) * 3 * p}deg)`;
      gap.setAttribute('data-tear', '1');
      stub.setAttribute('data-tear', '1');
    }

    // يكمّل القطع: الشق لآخر الخط، الحافة ممزقة، يتأرجح ويطيح
    async function finish(right, from = 0) {
      busy = true;
      const s = right ? 1 : -1;
      draw(from, right);
      if (reduceMotion()) {
        await run(stub, [{ opacity: 1 }, { opacity: 0 }], { duration: 200 });
      } else {
        await Promise.all([
          run(gap, [{ transform: `scaleX(${from})` }, { transform: 'scaleX(1)' }], { duration: 120 + 600 * (1 - from), easing: 'cubic-bezier(.45,0,.55,1)' }),
          run(stub, [{ transform: `rotate(${3 * s * from}deg)` }, { transform: `rotate(${3 * s}deg)` }], { duration: 120 + 600 * (1 - from), easing: 'ease-in' }),
        ]);
        top.classList.add('torn');
        stub.classList.add('torn');
        await run(stub, [
          { transform: `rotate(${3 * s}deg)` },
          { transform: `translate(${6 * s}px, 6px) rotate(${14 * s}deg)`, offset: 0.6 },
          { transform: `translate(${4 * s}px, 4px) rotate(${9 * s}deg)` },
        ], { duration: 380, easing: 'ease-out' });
        await run(stub, [
          { transform: `translate(${4 * s}px, 4px) rotate(${9 * s}deg)`, opacity: 1 },
          { transform: `translate(${50 * s}px, 180%) rotate(${32 * s}deg)`, opacity: 0 },
        ], { duration: 650, easing: 'cubic-bezier(.5,0,.9,.4)' });
      }
      busy = false;
      onTorn?.();
    }

    // ترك قبل النص: ترجع مكانها
    async function snapBack() {
      busy = true;
      const p = progress;
      await Promise.all([
        run(gap, [{ transform: `scaleX(${p})` }, { transform: 'scaleX(0)' }], { duration: 220, easing: 'ease-out' }),
        run(stub, [{ transform: stub.style.transform || 'none' }, { transform: 'rotate(0deg)' }], { duration: 220, easing: 'ease-out' }),
      ]);
      reset(panel);
      busy = false;
    }

    panel.addEventListener('pointerdown', (e) => {
      if (!enabled || busy || e.target.closest('button')) return;
      dragging = true;
      x0 = e.clientX;
      width = panel.clientWidth || 1;
      progress = 0;
      try { panel.setPointerCapture(e.pointerId); } catch {}
    });
    panel.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - x0;
      if (Math.abs(dx) < 6) return;
      fromRight = dx < 0;                 // يسحب لليسار = بدأ من اليمين
      progress = Math.min(1, Math.abs(dx) / (width * 0.8));
      draw(progress, fromRight);
    });
    const release = () => {
      if (!dragging) return;
      dragging = false;
      if (progress >= 0.5) finish(fromRight, progress);
      else if (progress > 0) snapBack();
    };
    panel.addEventListener('pointerup', release);
    panel.addEventListener('pointercancel', release);

    return {
      enable() {
        enabled = true;
        panel.classList.add('swipeable');
      },
      disable() {
        enabled = false;
        dragging = false;
        panel.classList.remove('swipeable');
      },
      // زر "أو اضغط هنا": نفس القطع بدون سحب (من جهة عشوائية)
      tearNow() {
        if (busy) return;
        finish(Math.random() < 0.5, 0);
      },
      isBusy: () => busy,
    };
  }

  return { attachSwipe, reset };
})();
