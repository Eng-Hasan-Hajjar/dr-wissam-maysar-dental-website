/* Enamora V2.0 — Motion, Accessibility & Interactive Components (no dependencies) */
(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const isReduced = () => motionQuery.matches;

  document.documentElement.classList.add('js');

  /* Helper: safely show modal dialog without InvalidStateError */
  function openDialog(dlg, opener) {
    if (!dlg) return;
    $$('dialog.modal[open]').forEach((other) => {
      if (other !== dlg) other.close();
    });
    dlg._opener = opener || document.activeElement;
    document.body.classList.add('is-locked');
    if (typeof dlg.showModal === 'function') {
      if (!dlg.open) dlg.showModal();
    } else {
      dlg.setAttribute('open', '');
    }
  }

  function closeDialog(dlg) {
    if (!dlg) return;
    if (typeof dlg.close === 'function' && dlg.open) dlg.close();
    else dlg.removeAttribute('open');
    document.body.classList.remove('is-locked');
  }

  $$('dialog.modal').forEach((dlg) => {
    dlg.addEventListener('click', (e) => {
      if (e.target !== dlg) return;
      const r = dlg.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeDialog(dlg);
    });
    dlg.addEventListener('close', () => {
      document.body.classList.remove('is-locked');
      const op = dlg._opener;
      dlg._opener = null;
      if (op && typeof op.focus === 'function') op.focus({ preventScroll: true });
    });
    $$('.dialog-close, [data-dialog-close]', dlg).forEach((btn) => btn.addEventListener('click', () => closeDialog(dlg)));
  });

  /* 1. Header scrolled state via IntersectionObserver */
  const header = $('.site-header');
  const topbar = $('.topbar');
  if (header && topbar && 'IntersectionObserver' in window) {
    new IntersectionObserver((entries) => {
      entries.forEach((entry) => header.setAttribute('data-scrolled', String(!entry.isIntersecting)));
    }, { threshold: 0 }).observe(topbar);
  }

  /* 2. Mobile Navigation Drawer */
  const menuToggle = $('#menu-toggle');
  const drawer = $('#nav-drawer');
  const drawerPanel = $('.nav-drawer-panel', drawer || document);
  const drawerClose = $('.drawer-close', drawer || document);
  const drawerBackdrop = $('.nav-drawer-backdrop', drawer || document);
  let drawerOpen = false;

  function setDrawer(open, restoreFocus = true) {
    if (!drawer || !menuToggle) return;
    drawerOpen = open;
    drawer.setAttribute('data-open', String(open));
    menuToggle.setAttribute('aria-expanded', String(open));
    menuToggle.setAttribute('aria-label', open ? 'إغلاق القائمة' : 'فتح القائمة');
    if (open) {
      drawer.removeAttribute('inert');
      drawer.removeAttribute('aria-hidden');
      document.body.classList.add('is-locked');
      if (drawerClose) setTimeout(() => drawerClose.focus({ preventScroll: true }), 60);
    } else {
      drawer.setAttribute('inert', '');
      drawer.setAttribute('aria-hidden', 'true');
      document.body.classList.remove('is-locked');
      if (restoreFocus) menuToggle.focus({ preventScroll: true });
    }
  }

  if (drawer && menuToggle) {
    drawer.hidden = false;
    setDrawer(false, false);
    menuToggle.addEventListener('click', () => setDrawer(!drawerOpen));
    if (drawerClose) drawerClose.addEventListener('click', () => setDrawer(false));
    if (drawerBackdrop) drawerBackdrop.addEventListener('click', () => setDrawer(false));
    $$('.drawer-link, .nav-drawer a', drawer).forEach((link) => {
      link.addEventListener('click', () => setDrawer(false, false));
    });
    document.addEventListener('keydown', (e) => {
      if (!drawerOpen) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setDrawer(false, true);
      } else if (e.key === 'Tab' && drawerPanel) {
        const focusables = $$('a[href], button:not([disabled])', drawerPanel).filter((el) => el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });
    const desktopMq = window.matchMedia('(min-width: 1080px)');
    const onDesktop = (m) => { if (m.matches && drawerOpen) setDrawer(false, false); };
    if (desktopMq.addEventListener) desktopMq.addEventListener('change', onDesktop);
    window.addEventListener('pageshow', () => { if (drawerOpen) setDrawer(false, false); });
  }

  /* 3. Scroll progress bar, tooth marker, and Back-to-top via minimal rAF */
  const progressBar = $('.scroll-progress-bar');
  const toothMarker = $('.scroll-tooth-marker');
  const backTop = $('#back-to-top');
  const sentinel = $('#scroll-sentinel');
  let scrollTicking = false;
  let maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

  function updateProgress() {
    scrollTicking = false;
    const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const p = Math.min(1, Math.max(0, (window.scrollY || 0) / max));
    if (progressBar) progressBar.style.setProperty('--scroll-p-dec', p.toFixed(4));
    if (toothMarker) toothMarker.style.setProperty('--scroll-p', (p * 100).toFixed(3));
    if (backTop) {
      backTop.style.setProperty('--scroll-p-dec', p.toFixed(4));
      backTop.classList.toggle('is-visible', (window.scrollY || 0) > 480);
    }
  }

  function requestProgress() {
    if (!scrollTicking) {
      scrollTicking = true;
      window.requestAnimationFrame(updateProgress);
    }
  }

  if (progressBar || toothMarker || backTop) {
    updateProgress();
    window.addEventListener('scroll', requestProgress, { passive: true });
    window.addEventListener('resize', requestProgress, { passive: true });
  }

  if (backTop) {
    backTop.addEventListener('click', () => {
      window.scrollTo({ top: 0, behavior: isReduced() ? 'auto' : 'smooth' });
    });
  }

  void sentinel;

  /* 4. Reveal on Scroll & Stagger via IntersectionObserver */
  let revealObserver = null;
  const revealItems = $$('.reveal');

  $$('[data-stagger]').forEach((group) => {
    const children = $$('.reveal', group);
    children.forEach((child, idx) => {
      child.style.setProperty('--reveal-delay', `${Math.min(idx * 85, 510)}ms`);
    });
  });
  $$('[data-reveal-delay]').forEach((el) => {
    const d = parseInt(el.getAttribute('data-reveal-delay'), 10);
    if (!Number.isNaN(d)) el.style.setProperty('--reveal-delay', `${d}ms`);
  });

  function initReveals() {
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
    if (isReduced() || !('IntersectionObserver' in window)) {
      revealItems.forEach((el) => el.classList.add('is-visible'));
      return;
    }
    revealObserver = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1, rootMargin: '0px 0px -5% 0px' });
    revealItems.forEach((el) => {
      if (!el.classList.contains('is-visible')) revealObserver.observe(el);
    });
  }
  initReveals();

  /* 5. SVG line-art stroke drawing via IntersectionObserver */
  const drawPaths = $$('.line-art .draw-path');
  const drawContainer = new Map();
  if (drawPaths.length) {
    drawPaths.forEach((path) => {
      if (isReduced() || typeof path.getTotalLength !== 'function') return;
      try {
        const len = path.getTotalLength();
        if (len > 0) {
          path.style.strokeDasharray = `${len}`;
          path.style.strokeDashoffset = `${len}`;
          const svg = path.closest('svg');
          drawContainer.set(path, svg);
        }
      } catch (_) { /* non-geometry element: leave visible */ }
    });

    const triggerDraw = (svg) => {
      svg.querySelectorAll('.draw-path').forEach((p) => {
        if (p.style.strokeDashoffset !== '0px' && p.style.strokeDashoffset !== '0') {
          p.style.strokeDashoffset = '0';
        }
      });
    };

    if (isReduced() || !('IntersectionObserver' in window)) {
      drawPaths.forEach((p) => { p.style.strokeDashoffset = '0'; });
    } else {
      const svgs = Array.from(new Set(Array.from(drawContainer.values()).filter(Boolean)));
      const drawObs = new IntersectionObserver((entries, obs) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            triggerDraw(entry.target);
            obs.unobserve(entry.target);
          }
        });
      }, { threshold: 0.2 });
      svgs.forEach((s) => drawObs.observe(s));
      motionQuery.addEventListener('change', () => {
        if (isReduced()) {
          drawObs.disconnect();
          drawPaths.forEach((p) => { p.style.strokeDashoffset = '0'; });
        }
      });
    }
  }

  motionQuery.addEventListener('change', () => {
    if (isReduced()) initReveals();
  });

  /* 6. Restrained parallax depth via active-set IO + rAF */
  const parallaxEls = $$('[data-parallax]').filter((el) => !el.classList.contains('reveal'));
  if (parallaxEls.length && 'IntersectionObserver' in window) {
    const active = new Set();
    let paraRaf = null;
    const applyParallax = () => {
      paraRaf = null;
      if (isReduced()) {
        active.forEach((el) => { el.style.translate = ''; });
        return;
      }
      const vh = window.innerHeight || 800;
      active.forEach((el) => {
        const rect = el.getBoundingClientRect();
        const centerOffset = (rect.top + rect.height / 2 - vh / 2) / vh;
        const factor = parseFloat(el.getAttribute('data-parallax')) || 0.05;
        const y = Math.max(-22, Math.min(22, centerOffset * factor * -160));
        el.style.translate = `0 ${y.toFixed(1)}px`;
      });
    };
    const requestPara = () => { if (!paraRaf && active.size && !isReduced()) paraRaf = requestAnimationFrame(applyParallax); };
    const paraObs = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) active.add(entry.target);
        else { active.delete(entry.target); entry.target.style.translate = ''; }
      });
      if (active.size) requestPara();
    }, { rootMargin: '120px 0px 120px 0px' });
    parallaxEls.forEach((el) => paraObs.observe(el));
    window.addEventListener('scroll', requestPara, { passive: true });
    window.addEventListener('resize', requestPara, { passive: true });
  }

  /* 7. Verified content counters only */
  const counters = $$('[data-count]');
  if (counters.length && 'IntersectionObserver' in window) {
    const countObs = new IntersectionObserver((entries, obs) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        const el = entry.target;
        obs.unobserve(el);
        const target = parseInt(el.getAttribute('data-count'), 10);
        if (Number.isNaN(target)) return;
        if (isReduced()) { el.textContent = String(target); return; }
        const dur = 950;
        const t0 = performance.now();
        const tick = (now) => {
          const t = Math.min(1, (now - t0) / dur);
          const eased = 1 - Math.pow(1 - t, 3);
          el.textContent = String(Math.round(target * eased));
          if (t < 1 && !isReduced()) requestAnimationFrame(tick);
          else el.textContent = String(target);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.4 });
    counters.forEach((el) => countObs.observe(el));
  }

  /* 8. Service filters, active tooth accent, and service details modal */
  const serviceCards = $$('.service-card');
  const serviceFilterBar = $('[data-service-filter]');
  if (serviceFilterBar) serviceFilterBar.hidden = false;
  const serviceStatus = $('#service-filter-status');

  function applyServiceFilter(filter, announce = false) {
    let count = 0;
    serviceCards.forEach((card) => {
      const show = filter === 'all' || card.getAttribute('data-kind') === filter;
      card.hidden = !show;
      if (show) {
        count += 1;
        if (!isReduced()) {
          card.classList.remove('filter-enter');
          void card.offsetWidth;
          card.classList.add('filter-enter');
        }
      }
    });
    if (serviceFilterBar) {
      $$('.filter-chip', serviceFilterBar).forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-filter') === filter));
      });
    }
    if (announce && serviceStatus) serviceStatus.textContent = `عدد الخدمات المعروضة: ${count}`;
  }

  if (serviceFilterBar) {
    $$('.filter-chip', serviceFilterBar).forEach((btn) => {
      btn.addEventListener('click', () => applyServiceFilter(btn.getAttribute('data-filter'), true));
    });
  }

  serviceCards.forEach((card) => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      serviceCards.forEach((c) => c.classList.remove('is-active'));
      card.classList.add('is-active');
    });
  });

  const serviceDialog = $('#service-dialog');
  if (serviceDialog) {
    $$('[data-open-service]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-open-service');
        const card = serviceCards.find((c) => c.getAttribute('data-service-key') === key) || btn.closest('.service-card');
        if (!card) return;
        serviceCards.forEach((c) => c.classList.toggle('is-active', c === card));
        const title = card.getAttribute('data-title') || (card.querySelector('h3') || {}).textContent || '';
        const kind = card.getAttribute('data-kind') || '';
        const desc = card.getAttribute('data-desc') || (card.querySelector('p') || {}).textContent || '';
        const icon = card.getAttribute('data-icon') || '#i-tooth';
        const sVal = card.getAttribute('data-service-val') || '';

        const tEl = $('#service-modal-title', serviceDialog);
        const kEl = $('#service-modal-kind', serviceDialog);
        const dEl = $('#service-modal-desc', serviceDialog);
        const imgEl = $('#service-modal-img', serviceDialog);
        const bookEl = $('#service-modal-book', serviceDialog);
        const waEl = $('#service-modal-wa', serviceDialog);
        if (tEl) tEl.textContent = title;
        if (kEl) kEl.textContent = kind;
        if (dEl) dEl.textContent = desc;
        if (imgEl) {
          const art640 = card.getAttribute('data-art');
          const art320 = card.getAttribute('data-art-small');
          if (art640) imgEl.src = art640;
          if (art320 && art640) imgEl.srcset = `${art320} 320w, ${art640} 640w`;
          imgEl.alt = `رسم توضيحي: ${title}`;
        }
        if (bookEl) bookEl.href = `/contact?service=${encodeURIComponent(sVal)}#appointment-form`;
        if (waEl) {
          const msg = `مرحبًا، أرغب بالاستفسار عن خدمة ${title} في مركز Enamora.`;
          waEl.href = `https://wa.me/963999020549?text=${encodeURIComponent(msg)}`;
        }
        const mSvg = $('#service-modal-svg', serviceDialog);
        if (mSvg && !isReduced()) {
          const mPaths = $$('.draw-path', mSvg);
          mPaths.forEach((p) => {
            try {
              const L = p.getTotalLength();
              p.style.transition = 'none';
              p.style.strokeDasharray = `${L}`;
              p.style.strokeDashoffset = `${L}`;
            } catch (_) {}
          });
          requestAnimationFrame(() => requestAnimationFrame(() => {
            mPaths.forEach((p) => { p.style.transition = ''; p.style.strokeDashoffset = '0'; });
          }));
        }
        openDialog(serviceDialog, btn);
      });
    });
  }

  /* 9. Before/After comparison sliders & preset buttons */
  function syncBa(rangeInput) {
    const box = rangeInput.closest('.ba-compare');
    if (!box) return;
    box.style.setProperty('--pos', `${rangeInput.value}%`);
    rangeInput.setAttribute('aria-valuetext', `مستوى المقارنة ${rangeInput.value} بالمئة`);
  }

  function initBa(root = document) {
    $$('.ba-range', root).forEach((input) => {
      if (input._baBound) return;
      input._baBound = true;
      input.addEventListener('input', () => syncBa(input));
      syncBa(input);
    });
  }
  initBa();

  $$('[data-ba-group]').forEach((group) => {
    const range = $('.ba-range', group);
    if (!range) return;
    $$('.ba-preset-btn', group).forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = btn.getAttribute('data-pos');
        range.value = val;
        range.dispatchEvent(new Event('input', { bubbles: true }));
      });
    });
  });

  /* 10. Gallery filter & interactive Lightbox */
  const galleryFilterBar = $('[data-gallery-filter]');
  if (galleryFilterBar) galleryFilterBar.hidden = false;
  const galleryCards = $$('.case-card[data-category]');
  const galleryStatus = $('#gallery-status');
  let currentFilter = 'all';

  function visibleCaseCards() {
    return galleryCards.filter((c) => !c.hidden);
  }

  function applyGalleryFilter(filter, announce = false) {
    currentFilter = filter;
    galleryCards.forEach((card) => {
      card.hidden = filter !== 'all' && card.getAttribute('data-category') !== filter;
      if (!card.hidden && !isReduced()) {
        card.classList.remove('filter-enter');
        void card.offsetWidth;
        card.classList.add('filter-enter');
      }
    });
    if (galleryFilterBar) {
      $$('.gallery-filter', galleryFilterBar).forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-filter') === filter));
      });
    }
    if (galleryStatus && announce) {
      galleryStatus.textContent = `يتم عرض ${visibleCaseCards().length} حالة منشورة في هذا التصنيف`;
    }
  }

  if (galleryFilterBar) {
    $$('.gallery-filter', galleryFilterBar).forEach((btn) => {
      btn.addEventListener('click', () => applyGalleryFilter(btn.getAttribute('data-filter'), true));
    });
  }

  const lightbox = $('#case-lightbox');
  if (lightbox) {
    const lbTitle = $('#lb-title', lightbox);
    const lbCounter = $('#lb-counter', lightbox);
    const lbPrev = $('#lb-prev', lightbox);
    const lbNext = $('#lb-next', lightbox);
    const lbCompareWrap = $('#lb-compare-wrap', lightbox);
    const lbSingleWrap = $('#lb-single-wrap', lightbox);
    const lbBefore = $('#lb-before-img', lightbox);
    const lbAfter = $('#lb-after-img', lightbox);
    const lbRange = $('#lb-range', lightbox);
    const lbSingleImg = $('#lb-single-img', lightbox);
    const lbSingleTag = $('#lb-single-tag', lightbox);
    let lbList = [];
    let lbIndex = 0;
    let lbMode = 'compare';

    function renderLbCase(announce = false) {
      const card = lbList[lbIndex];
      if (!card) return;
      const beforeSrc = card.getAttribute('data-before');
      const afterSrc = card.getAttribute('data-after');
      const title = card.getAttribute('data-title') || 'مقارنة الحالة';
      const caseNum = card.getAttribute('data-case') || '';
      if (lbTitle) lbTitle.textContent = `${title} — حالة ${caseNum}`;
      if (lbBefore) { lbBefore.src = beforeSrc; lbBefore.alt = `الحالة ${caseNum} قبل العلاج`; }
      if (lbAfter) { lbAfter.src = afterSrc; lbAfter.alt = `الحالة ${caseNum} بعد العلاج`; }
      if (lbRange) {
        lbRange.value = '50';
        syncBa(lbRange);
        lbRange.setAttribute('aria-label', `مقارنة الحالة ${caseNum} قبل وبعد`);
      }
      if (lbCounter) {
        lbCounter.textContent = `حالة ${caseNum} · ${lbIndex + 1} من ${lbList.length}`;
        if (announce) lbCounter.setAttribute('aria-live', 'polite');
      }
      if (lbPrev) lbPrev.disabled = lbIndex === 0;
      if (lbNext) lbNext.disabled = lbIndex === lbList.length - 1;
      renderLbMode();
    }

    function renderLbMode() {
      const card = lbList[lbIndex];
      if (!card) return;
      const beforeSrc = card.getAttribute('data-before');
      const afterSrc = card.getAttribute('data-after');
      const caseNum = card.getAttribute('data-case') || '';
      if (lbCompareWrap) lbCompareWrap.hidden = lbMode !== 'compare';
      if (lbSingleWrap) lbSingleWrap.hidden = lbMode === 'compare';
      if (lbMode !== 'compare' && lbSingleImg) {
        lbSingleImg.src = lbMode === 'before' ? beforeSrc : afterSrc;
        lbSingleImg.alt = `الحالة ${caseNum} ${lbMode === 'before' ? 'قبل العلاج' : 'بعد العلاج'}`;
        if (lbSingleTag) lbSingleTag.textContent = lbMode === 'before' ? 'قبل العلاج' : 'بعد العلاج';
      }
      $$('[data-lb-mode]', lightbox).forEach((btn) => {
        btn.setAttribute('aria-pressed', String(btn.getAttribute('data-lb-mode') === lbMode));
      });
    }

    function moveLb(delta) {
      const nextIndex = lbIndex + delta;
      if (nextIndex < 0 || nextIndex >= lbList.length) return;
      lbIndex = nextIndex;
      renderLbCase(true);
    }

    galleryCards.forEach((card) => {
      const trigger = $('[data-compare-open]', card);
      if (!trigger) return;
      trigger.addEventListener('click', () => {
        lbList = visibleCaseCards();
        lbIndex = Math.max(0, lbList.indexOf(card));
        lbMode = 'compare';
        renderLbCase(false);
        openDialog(lightbox, trigger);
      });
    });

    if (lbPrev) lbPrev.addEventListener('click', () => moveLb(-1));
    if (lbNext) lbNext.addEventListener('click', () => moveLb(1));
    $$('[data-lb-mode]', lightbox).forEach((btn) => {
      btn.addEventListener('click', () => { lbMode = btn.getAttribute('data-lb-mode'); renderLbMode(); });
    });
    lightbox.addEventListener('keydown', (e) => {
      if (e.target && e.target.matches('input[type="range"]')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); moveLb(1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); moveLb(-1); }
    });
  }

  /* 11. Video modal (lazy source loading) */
  const videoDialog = $('#video-dialog');
  if (videoDialog) {
    const videoEl = $('video', videoDialog);
    $$('[data-video-open]').forEach((link) => {
      link.addEventListener('click', (e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        if (videoEl && !videoEl.getAttribute('src')) videoEl.src = link.getAttribute('href');
        openDialog(videoDialog, link);
      });
    });
    videoDialog.addEventListener('close', () => { if (videoEl) videoEl.pause(); });
  }

  /* 12. WhatsApp booking form (client-side message draft only, never stored) */
  const form = $('#appointment-form');
  if (form) {
    const nameInput = $('#patient-name', form);
    const phoneInput = $('#patient-phone', form);
    const serviceSelect = $('#patient-service', form);
    const dateInput = $('#patient-date', form);
    const readyBox = $('#booking-ready');
    const fallbackLink = $('#booking-fallback');
    const previewBox = $('#message-preview');
    const baseWhatsApp = 'https://wa.me/963999020549';
    const validServiceVals = serviceSelect ? Array.from(serviceSelect.options).map((o) => o.value) : [];

    // Preselect from URL query ?service=...
    try {
      const qService = new URLSearchParams(window.location.search).get('service');
      if (qService && serviceSelect && validServiceVals.includes(qService)) serviceSelect.value = qService;
    } catch (_) {}

    // Links on page with data-select-service preselect and scroll to form
    $$('[data-select-service]').forEach((link) => {
      link.addEventListener('click', () => {
        const val = link.getAttribute('data-select-service');
        if (serviceSelect && validServiceVals.includes(val)) serviceSelect.value = val;
        if (previewBox) updatePreview();
      });
    });

    const dateParts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Damascus', year: 'numeric', month: '2-digit', day: '2-digit'
    });
    function setMinDate() {
      if (!dateInput) return;
      const parts = Object.fromEntries(dateParts.formatToParts(new Date()).map((p) => [p.type, p.value]));
      dateInput.min = `${parts.year}-${parts.month}-${parts.day}`;
    }
    setMinDate();
    if (dateInput) dateInput.addEventListener('focus', setMinDate);

    const toAsciiDigits = (value) => value.replace(/[٠-٩۰-۹]/g, (ch) =>
      String(ch.charCodeAt(0) - (ch <= '٩' ? 0x660 : 0x6F0)));

    function formatDateAr(value) {
      const [y, m, d] = value.split('-').map(Number);
      return new Intl.DateTimeFormat('ar-SY-u-ca-gregory', { dateStyle: 'full', timeZone: 'UTC' })
        .format(new Date(Date.UTC(y, m - 1, d)));
    }

    function buildMessageLines(forPreview) {
      const cleanName = nameInput ? nameInput.value.trim() : '';
      const cleanPhone = phoneInput ? toAsciiDigits(phoneInput.value).trim().replace(/[\s().-]/g, '') : '';
      const lines = [
        'مرحبًا، أرغب بطلب موعد في مركز Enamora.',
        'الاسم: ' + (cleanName || (forPreview ? 'يُكتب هنا' : cleanName)),
        'رقم الهاتف: ' + (cleanPhone || (forPreview ? 'يُكتب هنا' : cleanPhone))
      ];
      if (serviceSelect && serviceSelect.value) lines.push('الخدمة: ' + serviceSelect.selectedOptions[0].textContent.trim());
      if (dateInput && dateInput.value) lines.push('التاريخ المفضّل: ' + formatDateAr(dateInput.value));
      lines.push('يرجى إعلامي بالمواعيد المتاحة. شكرًا.');
      return lines;
    }

    function updatePreview() {
      if (previewBox) previewBox.textContent = buildMessageLines(true).join('\n');
    }
    updatePreview();

    form.addEventListener('input', () => {
      if (nameInput) nameInput.setCustomValidity('');
      if (phoneInput) phoneInput.setCustomValidity('');
      if (readyBox) readyBox.hidden = true;
      if (fallbackLink) fallbackLink.href = baseWhatsApp;
      updatePreview();
    });

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      setMinDate();
      const cleanName = nameInput ? nameInput.value.trim() : '';
      const cleanPhone = phoneInput ? toAsciiDigits(phoneInput.value).trim().replace(/[\s().-]/g, '') : '';
      if (nameInput) nameInput.setCustomValidity(cleanName.length >= 2 ? '' : 'اكتب اسمًا من حرفين على الأقل.');
      if (phoneInput) phoneInput.setCustomValidity(/^\+?\d{7,15}$/.test(cleanPhone) ? '' : 'أدخل رقم هاتف صحيحًا.');
      if (!form.reportValidity()) return;
      const url = new URL(baseWhatsApp);
      url.searchParams.set('text', buildMessageLines(false).join('\n'));
      if (fallbackLink) fallbackLink.href = url.toString();
      if (previewBox) previewBox.textContent = buildMessageLines(false).join('\n');
      if (readyBox) readyBox.hidden = false;
      window.open(url.toString(), '_blank', 'noopener,noreferrer');
    });
  }

  /* 13. FAQ single-open behavior (native details remain functional without JS) */
  $$('.faq-list[data-single]').forEach((list) => {
    const items = $$('details.faq-item', list);
    items.forEach((item) => {
      item.addEventListener('toggle', () => {
        if (item.open) items.forEach((other) => { if (other !== item && other.open) other.open = false; });
      });
    });
  });

  /* 14. Page transitions for internal page links (respects reduced motion & bfcache) */
  const transitionOverlay = $('.page-transition');
  if (transitionOverlay) {
    window.addEventListener('pageshow', () => transitionOverlay.classList.remove('is-leaving'));
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (a.target === '_blank' || a.hasAttribute('download') || a.hasAttribute('data-no-transition')) return;
      const raw = a.getAttribute('href') || '';
      if (!raw || raw.startsWith('#') || raw.startsWith('mailto:') || raw.startsWith('tel:') || raw.startsWith('http')) return;
      if (isReduced()) return;
      let url;
      try { url = new URL(raw, window.location.href); } catch (_) { return; }
      if (url.origin !== window.location.origin && window.location.protocol !== 'file:') return;
      const cleanPaths = ['/', '/index.html', '/about', '/services', '/team', '/cases', '/contact', '/faq'];
      if (!cleanPaths.includes(url.pathname)) return;
      e.preventDefault();
      transitionOverlay.classList.add('is-leaving');
      setTimeout(() => { window.location.href = url.href; }, 210);
    });
  }

  /* 15. Dynamic year */
  $$('[data-year]').forEach((el) => { el.textContent = String(new Date().getFullYear()); });
})();
