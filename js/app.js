/* ==========================================================================
   Fericiți făcătorii de pace - Motor interactiv & coregrafie cinetică
   Lenis + GSAP ScrollTrigger + FLIP nativ + fallback complet offline
   ========================================================================== */

(() => {
  'use strict';

  const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCoarsePointer = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  const hasGSAP = typeof window.gsap !== 'undefined' && typeof window.ScrollTrigger !== 'undefined' && !prefersReducedMotion;
  const hasLenis = typeof window.Lenis !== 'undefined' && !prefersReducedMotion;
  let lenisInstance = null;

  /* ---------- 0. TEMĂ FĂRĂ FLASH, DIACRITICE ECHILIBRATE, CORTINĂ & TOAST ---------- */
  let savedDark = false;
  try { savedDark = localStorage.getItem('pacea-theme') === 'dark'; } catch (e) {}
  document.body.classList.toggle('theme-dark', savedDark);
  document.documentElement.classList.remove('theme-dark-init');

  // Recalculează pozițiile animațiilor după ce fonturile locale încorporate sunt gata
  let fontsRefreshTimer = null;
  if (document.fonts && document.fonts.ready) {
    const onFontsSettled = () => {
      try {
        if (hasGSAP && !document.body.classList.contains('no-gsap')) {
          clearTimeout(fontsRefreshTimer);
          fontsRefreshTimer = setTimeout(() => {
            if (lenisInstance) lenisInstance.resize();
            ScrollTrigger.refresh();
          }, 120);
        }
      } catch (e) {}
    };
    document.fonts.ready.then(onFontsSettled);
  }

  const introCurtain = document.getElementById('introCurtain');
  let heroRevealCallback = null;
  let curtainDismissed = false;

  function isPageReload() {
    try {
      const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if (nav && nav.type === 'reload') return true;
      if (performance.navigation && performance.navigation.type === 1) return true;
    } catch (e) {}
    return false;
  }

  const shouldStartAtTop = isPageReload() || !window.location.hash;
  let userInitiatedScroll = false;
  if (shouldStartAtTop) {
    try {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      if (isPageReload() && window.location.hash) {
        history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    } catch (e) {}
    window.scrollTo(0, 0);
    const markUserScroll = () => { userInitiatedScroll = true; };
    window.addEventListener('wheel', markUserScroll, { passive: true, once: true });
    window.addEventListener('touchstart', markUserScroll, { passive: true, once: true });
    window.addEventListener('keydown', markUserScroll, { passive: true, once: true });
  }

  function dismissIntroCurtain() {
    if (curtainDismissed) return;
    curtainDismissed = true;
    if (!introCurtain) {
      if (heroRevealCallback) heroRevealCallback();
      return;
    }
    if (prefersReducedMotion) {
      introCurtain.classList.add('is-done');
      if (heroRevealCallback) heroRevealCallback();
      return;
    }
    const holdMs = isPageReload() ? 140 : 520;
    setTimeout(() => {
      introCurtain.classList.add('is-leaving');
      setTimeout(() => {
        if (heroRevealCallback) heroRevealCallback();
      }, 120);
      setTimeout(() => {
        introCurtain.classList.add('is-done');
      }, 860);
    }, holdMs);
  }

  const toastEl = document.getElementById('toast');
  let toastTimer = null;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.classList.add('is-shown');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-shown'), 2100);
  }

  /* ---------- 0b. TOOLTIP GLOBAL FLOTANT PENTRU TOATE BUTOANELE ---------- */
  const uiTooltip = document.getElementById('uiTooltip');
  let activeTipEl = null;

  function hideUiTooltip() {
    activeTipEl = null;
    if (!uiTooltip) return;
    uiTooltip.classList.remove('is-visible');
    uiTooltip.setAttribute('aria-hidden', 'true');
  }

  function showUiTooltip(el) {
    if (!uiTooltip || !el || isCoarsePointer || window.innerWidth <= 768) return;
    if (el.id === 'brandHome' && el.classList.contains('is-at-top')) {
      hideUiTooltip();
      return;
    }
    const text = el.getAttribute('data-tooltip');
    if (!text) {
      hideUiTooltip();
      return;
    }

    activeTipEl = el;
    uiTooltip.textContent = text;
    uiTooltip.classList.remove('place-top', 'place-bottom');
    uiTooltip.style.left = '0px';
    uiTooltip.style.top = '0px';

    const rect = el.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) {
      hideUiTooltip();
      return;
    }

    const tipW = uiTooltip.offsetWidth;
    const tipH = uiTooltip.offsetHeight;
    const gap = 11;
    const preferBottom = Boolean(el.closest('.topbar') || el.closest('.modal-top')) || rect.top < tipH + gap + 14;

    const top = preferBottom
      ? Math.min(window.innerHeight - tipH - 10, rect.bottom + gap)
      : Math.max(10, rect.top - tipH - gap);

    const anchorCx = rect.left + rect.width / 2;
    const left = Math.max(12, Math.min(window.innerWidth - tipW - 12, anchorCx - tipW / 2));
    const arrowX = Math.max(14, Math.min(tipW - 14, anchorCx - left));

    uiTooltip.style.left = `${left.toFixed(1)}px`;
    uiTooltip.style.top = `${top.toFixed(1)}px`;
    uiTooltip.style.setProperty('--tip-arrow-x', `${arrowX.toFixed(1)}px`);
    uiTooltip.classList.add(preferBottom ? 'place-bottom' : 'place-top', 'is-visible');
    uiTooltip.setAttribute('aria-hidden', 'false');
  }

  function refreshUiTooltip(el) {
    if (activeTipEl && el === activeTipEl) showUiTooltip(el);
  }

  if (uiTooltip && !isCoarsePointer) {
    document.addEventListener('mouseover', e => {
      const target = e.target.closest('[data-tooltip]');
      if (!target) return;
      if (target === activeTipEl) return;
      showUiTooltip(target);
    });

    document.addEventListener('mouseout', e => {
      if (!activeTipEl) return;
      const related = e.relatedTarget;
      if (related && activeTipEl.contains(related)) return;
      const nextTarget = related ? related.closest('[data-tooltip]') : null;
      if (nextTarget) showUiTooltip(nextTarget);
      else hideUiTooltip();
    });

    document.addEventListener('focusin', e => {
      const target = e.target.closest('[data-tooltip]');
      if (!target) return;
      try {
        if (!target.matches(':focus-visible')) return;
      } catch (err) {}
      showUiTooltip(target);
    });

    document.addEventListener('focusout', () => hideUiTooltip());
    window.addEventListener('scroll', hideUiTooltip, { passive: true });
    window.addEventListener('resize', hideUiTooltip, { passive: true });
  }

  function lockScroll() {
    document.body.classList.add('modal-open');
    if (lenisInstance) lenisInstance.stop();
  }

  function unlockScroll() {
    const anyOpen =
      document.getElementById('lightboxModal').classList.contains('open') ||
      document.getElementById('mobileDrawer').classList.contains('open');
    if (!anyOpen) {
      document.body.classList.remove('modal-open');
      if (lenisInstance) lenisInstance.start();
    }
  }

  /* ---------- 1. SMOOTH SCROLL (Lenis) + VITEZĂ PENTRU BANDA CINETICĂ ---------- */
  if (hasGSAP) {
    gsap.registerPlugin(ScrollTrigger);
  } else {
    document.body.classList.add('no-gsap');
  }

  let scrollVelocity = 0;
  let lastScrollY = window.scrollY;
  const ribbonRowA = document.getElementById('ribbonRowA');
  const ribbonRowB = document.getElementById('ribbonRowB');
  let ribbonSkew = 0;
  let ribbonShift = 0;

  if (hasLenis) {
    lenisInstance = new Lenis({
      lerp: 0.082,
      smoothWheel: true,
      wheelMultiplier: 0.96
    });
    if (shouldStartAtTop) {
      lenisInstance.scrollTo(0, { immediate: true });
    }
    lenisInstance.on('scroll', e => {
      scrollVelocity = e.velocity || 0;
      if (hasGSAP) ScrollTrigger.update();
    });
    if (hasGSAP) {
      gsap.ticker.add(time => lenisInstance.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    } else {
      const rafLoop = t => { lenisInstance.raf(t); requestAnimationFrame(rafLoop); };
      requestAnimationFrame(rafLoop);
    }
  } else {
    window.addEventListener('scroll', () => {
      const dy = window.scrollY - lastScrollY;
      lastScrollY = window.scrollY;
      scrollVelocity = Math.max(-40, Math.min(40, dy));
    }, { passive: true });
  }

  function smoothScrollToTarget(target) {
    if (!target) return;
    if (lenisInstance) {
      lenisInstance.scrollTo(target, { offset: -78, duration: 1.08 });
    } else {
      target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
  }

  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', e => {
      const id = anchor.getAttribute('href');
      if (!id || id === '#') return;
      if (anchor.id === 'brandHome' && anchor.classList.contains('is-at-top')) {
        e.preventDefault();
        return;
      }
      const target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      closeMobileDrawer();
      if (id === '#top') {
        if (lenisInstance) {
          lenisInstance.scrollTo(0, { duration: 1.08 });
        } else {
          window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
        }
        return;
      }
      smoothScrollToTarget(target);
    });
  });

  const backToTopBtn = document.getElementById('backToTop');
  if (backToTopBtn) {
    backToTopBtn.addEventListener('click', () => {
      if (lenisInstance) {
        lenisInstance.scrollTo(0, { duration: 1.08 });
      } else {
        window.scrollTo({ top: 0, behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      }
    });
  }

  /* ---------- 2. PARTICULE HiDPI + BANDA CINETICĂ REACTIVĂ LA SCROLL ---------- */
  const ambientCanvas = document.getElementById('ambientCanvas');
  const aCtx = ambientCanvas ? ambientCanvas.getContext('2d') : null;
  let motes = [];
  let mouseNormX = 0, mouseNormY = 0;
  let canvasW = window.innerWidth;
  let canvasH = window.innerHeight;
  let ambientRaf = null;

  function resizeAmbient() {
    if (!ambientCanvas || !aCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvasW = window.innerWidth;
    canvasH = window.innerHeight;
    ambientCanvas.width = Math.floor(canvasW * dpr);
    ambientCanvas.height = Math.floor(canvasH * dpr);
    aCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  if (ambientCanvas && aCtx && !prefersReducedMotion) {
    resizeAmbient();
    window.addEventListener('resize', resizeAmbient);

    const count = canvasW < 768 ? 20 : 38;
    for (let i = 0; i < count; i++) {
      motes.push({
        x: Math.random() * canvasW,
        y: Math.random() * canvasH,
        r: 1.4 + Math.random() * 2.8,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -0.14 - Math.random() * 0.26,
        phase: Math.random() * Math.PI * 2,
        speed: 0.012 + Math.random() * 0.014,
        emerald: i % 5 === 0
      });
    }

    function animateFrame() {
      if (document.hidden) {
        ambientRaf = null;
        return;
      }

      aCtx.clearRect(0, 0, canvasW, canvasH);
      const isDark = document.body.classList.contains('theme-dark');
      const velBoost = Math.max(-2.6, Math.min(2.6, scrollVelocity * 0.065));

      for (let i = 0; i < motes.length; i++) {
        const m = motes[i];
        m.x += m.vx + mouseNormX * 0.16;
        m.y += m.vy + mouseNormY * 0.1 - velBoost;
        m.phase += m.speed;

        if (m.y < -14) { m.y = canvasH + 14; m.x = Math.random() * canvasW; }
        if (m.y > canvasH + 14) { m.y = -14; m.x = Math.random() * canvasW; }
        if (m.x < -14) m.x = canvasW + 14;
        if (m.x > canvasW + 14) m.x = -14;

        const pulse = 0.52 + 0.48 * Math.sin(m.phase);
        const baseAlpha = (isDark ? 0.36 : 0.24) * pulse;
        const rgb = m.emerald
          ? (isDark ? '110, 201, 173' : '27, 74, 65')
          : (isDark ? '235, 200, 120' : '184, 141, 62');

        const glowR = m.r * 3.1;
        const grad = aCtx.createRadialGradient(m.x, m.y, 0, m.x, m.y, glowR);
        grad.addColorStop(0, `rgba(${rgb}, ${baseAlpha})`);
        grad.addColorStop(0.45, `rgba(${rgb}, ${baseAlpha * 0.35})`);
        grad.addColorStop(1, `rgba(${rgb}, 0)`);

        aCtx.beginPath();
        aCtx.arc(m.x, m.y, glowR, 0, Math.PI * 2);
        aCtx.fillStyle = grad;
        aCtx.fill();
      }

      const targetSkew = Math.max(-6, Math.min(6, scrollVelocity * 0.16));
      const targetShift = Math.max(-36, Math.min(36, scrollVelocity * 0.9));
      ribbonSkew += (targetSkew - ribbonSkew) * 0.12;
      ribbonShift += (targetShift - ribbonShift) * 0.12;

      if (ribbonRowA && ribbonRowB && (Math.abs(ribbonSkew) > 0.02 || Math.abs(ribbonShift) > 0.05)) {
        ribbonRowA.style.transform = `translate3d(${(-ribbonShift).toFixed(2)}px, 0, 0) skewX(${(-ribbonSkew).toFixed(2)}deg)`;
        ribbonRowB.style.transform = `translate3d(${ribbonShift.toFixed(2)}px, 0, 0) skewX(${ribbonSkew.toFixed(2)}deg)`;
      }

      scrollVelocity *= 0.9;
      ambientRaf = requestAnimationFrame(animateFrame);
    }

    ambientRaf = requestAnimationFrame(animateFrame);
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden && !ambientRaf) {
        ambientRaf = requestAnimationFrame(animateFrame);
      }
    });
  }

  /* ---------- 3. HALO GPU + CURSOR CONTEXTUAL + 3D TILT + MAGNETIC ---------- */
  const cursorGlow = document.querySelector('.cursor-glow');
  const cursorLens = document.getElementById('cursorLens');
  const cursorLensText = document.getElementById('cursorLensText');

  let gx = window.innerWidth / 2, gy = window.innerHeight / 2;
  let lx = gx, ly = gy;
  let tx = gx, ty = gy;
  let pointerRaf = null;
  let lensActive = false;

  function stepPointer() {
    gx += (tx - gx) * 0.14;
    gy += (ty - gy) * 0.14;
    lx += (tx - lx) * 0.22;
    ly += (ty - ly) * 0.22;

    if (cursorGlow) {
      cursorGlow.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0)`;
    }
    if (cursorLens) {
      const scale = lensActive ? 1 : 0.78;
      cursorLens.style.transform = `translate3d(${(lx + 18).toFixed(1)}px, ${(ly + 20).toFixed(1)}px, 0) scale(${scale})`;
    }

    if (Math.abs(tx - gx) > 0.25 || Math.abs(ty - gy) > 0.25 || Math.abs(tx - lx) > 0.25 || Math.abs(ty - ly) > 0.25) {
      pointerRaf = requestAnimationFrame(stepPointer);
    } else {
      pointerRaf = null;
    }
  }

  if (!prefersReducedMotion && !isCoarsePointer) {
    window.addEventListener('mousemove', e => {
      tx = e.clientX;
      ty = e.clientY;
      mouseNormX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseNormY = (e.clientY / window.innerHeight - 0.5) * 2;
      if (cursorGlow && !cursorGlow.classList.contains('is-active')) {
        gx = tx; gy = ty; lx = tx; ly = ty;
        cursorGlow.classList.add('is-active');
      }
      if (!pointerRaf) pointerRaf = requestAnimationFrame(stepPointer);
    }, { passive: true });

    if (cursorLens && cursorLensText) {
      document.querySelectorAll('[data-cursor]').forEach(el => {
        el.addEventListener('mouseenter', () => {
          if (window.innerWidth <= 1024) return;
          cursorLensText.textContent = el.dataset.cursor;
          lensActive = true;
          cursorLens.classList.add('is-visible');
          if (!pointerRaf) pointerRaf = requestAnimationFrame(stepPointer);
        });
        el.addEventListener('mouseleave', () => {
          lensActive = false;
          cursorLens.classList.remove('is-visible');
        });
      });
    }

    document.querySelectorAll('.tilt-card').forEach(card => {
      let curRx = 0, curRy = 0, curTy = 0;
      let tgtRx = 0, tgtRy = 0, tgtTy = 0;
      let rafId = null;

      function tickTilt() {
        curRx += (tgtRx - curRx) * 0.16;
        curRy += (tgtRy - curRy) * 0.16;
        curTy += (tgtTy - curTy) * 0.16;

        const done =
          Math.abs(tgtRx - curRx) < 0.02 &&
          Math.abs(tgtRy - curRy) < 0.02 &&
          Math.abs(tgtTy - curTy) < 0.04;

        if (done && tgtRx === 0 && tgtRy === 0 && tgtTy === 0) {
          card.style.transform = '';
          rafId = null;
          return;
        }
        card.style.transform = `perspective(950px) rotateX(${curRx.toFixed(2)}deg) rotateY(${curRy.toFixed(2)}deg) translate3d(0, ${curTy.toFixed(2)}px, 0)`;
        rafId = requestAnimationFrame(tickTilt);
      }

      card.addEventListener('mousemove', e => {
        if (window.innerWidth < 768) return;
        const rect = card.getBoundingClientRect();
        const px = e.clientX - rect.left;
        const py = e.clientY - rect.top;
        tgtRx = ((py / rect.height) - 0.5) * -5.2;
        tgtRy = ((px / rect.width) - 0.5) * 5.2;
        tgtTy = -4;
        card.style.setProperty('--mx', px.toFixed(1) + 'px');
        card.style.setProperty('--my', py.toFixed(1) + 'px');
        if (!rafId) rafId = requestAnimationFrame(tickTilt);
      }, { passive: true });

      card.addEventListener('mouseleave', () => {
        tgtRx = 0; tgtRy = 0; tgtTy = 0;
        if (!rafId) rafId = requestAnimationFrame(tickTilt);
      });
    });

    document.querySelectorAll('.magnetic-btn').forEach(btn => {
      let curX = 0, curY = 0;
      let tgtX = 0, tgtY = 0;
      let magRaf = null;

      function tickMagnet() {
        curX += (tgtX - curX) * 0.18;
        curY += (tgtY - curY) * 0.18;
        const done = Math.abs(tgtX - curX) < 0.08 && Math.abs(tgtY - curY) < 0.08;
        if (done && tgtX === 0 && tgtY === 0) {
          btn.style.transform = '';
          magRaf = null;
          return;
        }
        btn.style.transform = `translate3d(${curX.toFixed(2)}px, ${curY.toFixed(2)}px, 0)`;
        magRaf = requestAnimationFrame(tickMagnet);
      }

      btn.addEventListener('mousemove', e => {
        if (window.innerWidth < 768) return;
        const rect = btn.getBoundingClientRect();
        tgtX = (e.clientX - (rect.left + rect.width / 2)) * 0.22;
        tgtY = (e.clientY - (rect.top + rect.height / 2)) * 0.22;
        if (!magRaf) magRaf = requestAnimationFrame(tickMagnet);
      }, { passive: true });

      btn.addEventListener('mouseleave', () => {
        tgtX = 0;
        tgtY = 0;
        if (!magRaf) magRaf = requestAnimationFrame(tickMagnet);
      });
    });
  }

  /* ---------- 4. FILOLOGIE EXPANDABILĂ (eirenopoioi) ---------- */
  const etymTrigger = document.getElementById('etymTrigger');
  const etymDrawer = document.getElementById('etymDrawer');
  if (etymTrigger && etymDrawer) {
    etymTrigger.addEventListener('click', () => {
      const nextOpen = !etymDrawer.classList.contains('open');
      etymDrawer.classList.toggle('open', nextOpen);
      etymTrigger.setAttribute('aria-expanded', String(nextOpen));
      etymDrawer.setAttribute('aria-hidden', String(!nextOpen));
      etymTrigger.setAttribute('data-tooltip', nextOpen ? 'Ascunde explicația' : 'Deschide explicația cuvântului grec eirenopoioi');
      refreshUiTooltip(etymTrigger);
      if (hasGSAP) setTimeout(() => ScrollTrigger.refresh(), 440);
    });
  }

  /* ---------- 5. COREGRAFIE GSAP: HERO PARALLAX, LINII AURII, CONTOR & SCRUB ---------- */
  const scrubQuoteEl = document.getElementById('scrubQuote');
  if (scrubQuoteEl && hasGSAP) {
    const rawText = scrubQuoteEl.textContent.trim();
    scrubQuoteEl.innerHTML = rawText
      .split(/\s+/)
      .map(w => `<span class="scrub-word">${w}</span>`)
      .join(' ');
  }

  // Contoare animate pe reperele istorice (Partea III)
  function animateCountUp(el) {
    if (el.dataset.counted === '1') return;
    el.dataset.counted = '1';
    const startVal = Number(el.dataset.start || 0);
    const targetVal = Number(el.dataset.target || 0);
    const suffix = el.dataset.suffix || '';
    if (prefersReducedMotion) {
      el.textContent = targetVal + suffix;
      return;
    }
    const startTime = performance.now();
    const duration = 950;
    function tick(now) {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      const val = Math.round(startVal + (targetVal - startVal) * eased);
      el.textContent = val + suffix;
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  let heroTl = null;
  try {
  if (hasGSAP) {
    const revealThresholdY = window.innerHeight * 0.92;
    const isBelowFold = el => Boolean(el) && el.getBoundingClientRect().top >= revealThresholdY;

    // Dacă pagina s-a reîncărcat deja derulată mai jos, lăsăm Hero-ul gata afișat (fără a-l ascunde)
    if (window.scrollY <= 180) {
      heroTl = gsap.timeline({ paused: true, defaults: { ease: 'power4.out' } });
      heroTl
        .from('.hero-meta-row', { y: 18, opacity: 0, duration: 0.62, clearProps: 'transform,opacity' })
        .from('.hero .anim-word', { y: '112%', duration: 0.96, stagger: 0.11, clearProps: 'transform' }, '-=0.38')
        .from('.hero-verse, .hero-desc, .hero-actions, .hero-pillars', {
          y: 22, opacity: 0, duration: 0.7, stagger: 0.08, ease: 'power3.out', clearProps: 'transform,opacity'
        }, '-=0.6')
        .from('.hero-visual', {
          scale: 1.05, y: 26, opacity: 0, duration: 1.0, ease: 'expo.out', clearProps: 'transform,opacity'
        }, '-=0.84')
        .from('.scroll-cue', { opacity: 0, y: 10, duration: 0.5, clearProps: 'transform,opacity' }, '-=0.32');

      heroRevealCallback = () => heroTl.play();
    }

    // Parallax stratificat la ieșirea din Hero (stil editorial)
    gsap.to('.hero-content', {
      y: -36,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: 'bottom top',
        scrub: 0.6
      }
    });
    gsap.to('.hero-visual', {
      y: -16,
      ease: 'none',
      scrollTrigger: {
        trigger: '.hero',
        start: 'top top',
        end: 'bottom top',
        scrub: 0.6
      }
    });

    // Trasare animată a liniilor aurii de început de capitol (fără once:true pentru a evita crash-ul ScrollTrigger la refresh pe mijlocul paginii)
    gsap.utils.toArray('.chapter-rule').forEach(rule => {
      if (!isBelowFold(rule)) return;
      gsap.fromTo(rule,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 1.05,
          ease: 'expo.out',
          clearProps: 'transform',
          scrollTrigger: { trigger: rule, start: 'top 92%', toggleActions: 'play none none none' }
        }
      );
    });

    // Capitole cu titluri mascate + elemente decalate
    gsap.utils.toArray('.rev-group').forEach(group => {
      if (!isBelowFold(group)) return;
      const words = group.querySelectorAll('.anim-word');
      const items = group.querySelectorAll('.rev-item:not(.saint-card)');

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: group,
          start: 'top 88%',
          toggleActions: 'play none none none'
        }
      });

      if (words.length) {
        tl.from(words, { y: '112%', duration: 0.96, stagger: 0.1, ease: 'expo.out', clearProps: 'transform' }, 0);
      }
      if (items.length) {
        tl.from(items, {
          y: 26, opacity: 0, duration: 0.72, stagger: 0.075, ease: 'power3.out', clearProps: 'transform,opacity'
        }, 0.14);
      }
    });

    // Ridicare fină de cortină (clip-path) pe cardurile cu icoane din Partea III
    const saintsGridEl = document.getElementById('saintsGrid');
    const saintRevealCards = gsap.utils.toArray('#saintsGrid .saint-card');
    if (saintRevealCards.length && isBelowFold(saintsGridEl)) {
      gsap.fromTo(saintRevealCards,
        { clipPath: 'inset(14% 0% 0% 0% round 18px)', opacity: 0, y: 26 },
        {
          clipPath: 'inset(0% 0% 0% 0% round 18px)',
          opacity: 1,
          y: 0,
          duration: 0.85,
          stagger: 0.085,
          ease: 'expo.out',
          clearProps: 'clipPath,transform,opacity',
          scrollTrigger: {
            trigger: '#saintsGrid',
            start: 'top 86%',
            toggleActions: 'play none none none'
          }
        }
      );
    }

    // Așezare cinematografică (zoom fin 1.07 -> 1.0) pe planșe și miniaturile video din Partea IV
    gsap.utils.toArray('#media .gallery-media img, #media .yt-thumb-wrap img').forEach(img => {
      if (!isBelowFold(img.parentElement)) return;
      gsap.fromTo(img,
        { scale: 1.07 },
        {
          scale: 1,
          duration: 1.05,
          ease: 'expo.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: img.parentElement,
            start: 'top 90%',
            toggleActions: 'play none none none'
          }
        }
      );
    });

    // Contoare animate pe reperele istorice din Partea III
    const canonStripEl = document.querySelector('.canon-strip');
    if (canonStripEl) {
      if (!isBelowFold(canonStripEl)) {
        const canonRect = canonStripEl.getBoundingClientRect();
        if (canonRect.bottom < 0) {
          document.querySelectorAll('.count-up').forEach(el => {
            el.dataset.counted = '1';
            el.textContent = (el.dataset.target || '0') + (el.dataset.suffix || '');
          });
        } else {
          document.querySelectorAll('.count-up').forEach(animateCountUp);
        }
      } else {
        ScrollTrigger.create({
          trigger: '.canon-strip',
          start: 'top 86%',
          onEnter: () => {
            document.querySelectorAll('.count-up').forEach(animateCountUp);
          }
        });
      }
    }

    // Cortină clip-path + ușor zoom-out la intrarea planșelor
    gsap.utils.toArray('.plate-reveal').forEach(el => {
      if (!isBelowFold(el)) return;
      const img = el.querySelector('img');
      const tl = gsap.timeline({
        scrollTrigger: { trigger: el, start: 'top 88%', toggleActions: 'play none none none' }
      });
      tl.fromTo(el,
        { clipPath: 'inset(10% 0% 0% 0% round 20px)' },
        { clipPath: 'inset(0% 0% 0% 0% round 20px)', duration: 0.95, ease: 'power4.out', clearProps: 'clipPath' },
        0
      );
      if (img) {
        tl.fromTo(img,
          { scale: 1.12 },
          { scale: 1, duration: 1.15, ease: 'power3.out', clearProps: 'transform' },
          0
        );
      }
    });

    // Parallax subtil în interiorul planșelor
    gsap.utils.toArray('.prlx-img').forEach(img => {
      gsap.fromTo(img,
        { yPercent: -4 },
        {
          yPercent: 4,
          ease: 'none',
          scrollTrigger: {
            trigger: img.parentElement,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.6
          }
        }
      );
    });

    // Parallax pe cifrele monumentale
    gsap.utils.toArray('.prlx-num').forEach(el => {
      gsap.to(el, {
        yPercent: -24,
        ease: 'none',
        scrollTrigger: {
          trigger: el.parentElement,
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.65
        }
      });
    });

    // Rotație lină a inelului geometric din interludiul întunecat
    const interludeRing = document.getElementById('interludeRing');
    if (interludeRing) {
      gsap.to(interludeRing, {
        rotation: 80,
        ease: 'none',
        scrollTrigger: {
          trigger: '.quote-interlude',
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.8
        }
      });
    }

    // Iluminare cuvânt cu cuvânt + aură caldă + trasare linie auriu pentru Sf. Serafim de Sarov
    const scrubWords = document.querySelectorAll('#scrubQuote .scrub-word');
    if (scrubWords.length) {
      gsap.fromTo(scrubWords,
        { opacity: 0.34 },
        {
          opacity: 1,
          stagger: 0.06,
          ease: 'none',
          scrollTrigger: {
            trigger: '.quote-interlude',
            start: 'top 92%',
            end: 'top 52%',
            scrub: 0.25
          }
        }
      );
    }

    const sanctuaryGlow = document.querySelector('.quote-interlude .sanctuary-glow');
    if (sanctuaryGlow) {
      gsap.fromTo(sanctuaryGlow,
        { opacity: 0.36, scale: 0.86, xPercent: -58, yPercent: -50 },
        {
          opacity: 1,
          scale: 1.12,
          xPercent: -42,
          yPercent: -50,
          ease: 'none',
          scrollTrigger: {
            trigger: '.quote-interlude',
            start: 'top 92%',
            end: 'top 46%',
            scrub: 0.35
          }
        }
      );
    }

    const authorRule = document.querySelector('.quote-interlude .author-rule');
    if (authorRule) {
      gsap.fromTo(authorRule,
        { scaleX: 0 },
        {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '.quote-interlude',
            start: 'top 66%',
            end: 'top 46%',
            scrub: 0.25
          }
        }
      );
    }
  } else if (!prefersReducedMotion) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          if (entry.target.classList.contains('canon-strip')) {
            entry.target.querySelectorAll('.count-up').forEach(animateCountUp);
          }
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08 });
    document.querySelectorAll('.rev-item, .anim-word').forEach(el => io.observe(el));
  } else {
    document.querySelectorAll('.rev-item, .anim-word').forEach(el => el.classList.add('is-visible'));
  }
  } catch (err) {
    try {
      if (window.ScrollTrigger) ScrollTrigger.getAll().forEach(t => t.kill());
    } catch (e) {}
    try {
      if (window.gsap) {
        gsap.globalTimeline.clear();
        gsap.set(
          '.hero-meta-row, .hero .anim-word, .hero-verse, .hero-desc, .hero-actions, .hero-pillars, .hero-visual, .hero-content, .scroll-cue, .chapter-rule, .rev-item, .anim-word, .saint-card, .plate-reveal, .plate-reveal img, #media img, .prlx-img, .prlx-num, #interludeRing, .scrub-word, .sanctuary-glow, .author-rule',
          { clearProps: 'all' }
        );
      }
    } catch (e) {}
    document.body.classList.add('no-gsap');
    document.querySelectorAll('.rev-item, .anim-word').forEach(el => el.classList.add('is-visible'));
  } finally {
    dismissIntroCurtain();
  }

  window.addEventListener('load', () => {
    if (shouldStartAtTop && !userInitiatedScroll) {
      window.scrollTo(0, 0);
      if (lenisInstance) lenisInstance.scrollTo(0, { immediate: true });
    }
    if (lenisInstance) lenisInstance.resize();
    if (hasGSAP && !document.body.classList.contains('no-gsap')) {
      if (window.scrollY > 180 && heroTl) heroTl.progress(1);
      ScrollTrigger.refresh();
    }
    if (typeof updateScrollUI === 'function') updateScrollUI();
    if (typeof positionFatherSlider === 'function') positionFatherSlider();
    if (typeof positionFilterSlider === 'function') positionFilterSlider();
  });

  /* ---------- 6. PROGRES CITIRE, INDICATOR NAV GLISANT & RAIL CAPITOLE ---------- */
  const heroEl = document.getElementById('top');
  const heroBackdrop = document.getElementById('heroBackdrop');
  const brandHome = document.getElementById('brandHome');
  const topbar = document.querySelector('.topbar');
  const progressBar = document.getElementById('readProgressBar');
  const railFill = document.getElementById('railFill');
  const bttArc = document.getElementById('bttArc');
  const BTT_CIRC = 2 * Math.PI * 20;

  const navLinksWrap = document.getElementById('navLinks');
  const navIndicator = document.getElementById('navIndicator');
  const navLinks = Array.from(document.querySelectorAll('.nav-link'));
  const navSections = navLinks.map(l => document.querySelector(l.getAttribute('href'))).filter(Boolean);
  const biblioSection = document.getElementById('bibliografie');

  const railDots = Array.from(document.querySelectorAll('.rail-dot'));
  const railSections = railDots.map(d => document.querySelector(d.dataset.rail)).filter(Boolean);

  let activeNavLink = null;
  let hoveredNavLink = null;

  function positionNavIndicator(targetLink) {
    if (!navIndicator || !navLinksWrap) return;
    if (!targetLink) {
      navIndicator.style.opacity = '0';
      return;
    }
    const wrapRect = navLinksWrap.getBoundingClientRect();
    const linkRect = targetLink.getBoundingClientRect();
    if (linkRect.width === 0) return;
    navIndicator.style.width = linkRect.width.toFixed(1) + 'px';
    navIndicator.style.transform = `translate3d(${(linkRect.left - wrapRect.left).toFixed(1)}px, 0, 0)`;
    navIndicator.style.opacity = '1';
  }

  navLinks.forEach(link => {
    link.addEventListener('mouseenter', () => {
      hoveredNavLink = link;
      positionNavIndicator(link);
    });
  });

  if (navLinksWrap) {
    navLinksWrap.addEventListener('mouseleave', () => {
      hoveredNavLink = null;
      positionNavIndicator(activeNavLink);
    });
  }

  let scrollTicking = false;
  function updateScrollUI() {
    scrollTicking = false;
    const scrollY = window.scrollY;
    const docH = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = docH > 0 ? Math.min(1, Math.max(0, scrollY / docH)) : 0;

    if (progressBar) progressBar.style.transform = `scaleX(${ratio.toFixed(4)})`;
    if (railFill) railFill.style.transform = `scaleY(${ratio.toFixed(4)})`;
    if (bttArc) bttArc.style.strokeDashoffset = (BTT_CIRC * (1 - ratio)).toFixed(2);
    if (backToTopBtn) backToTopBtn.classList.toggle('is-visible', scrollY > 420);
    if (topbar) topbar.classList.toggle('is-scrolled', scrollY > 18);
    if (brandHome) {
      const atTop = scrollY <= 80;
      brandHome.classList.toggle('is-at-top', atTop);
      brandHome.setAttribute('aria-disabled', String(atTop));
    }

    // Fade-out lin pe fundalul din Hero la derulare
    if (heroEl && heroBackdrop) {
      const fadeDist = Math.max(260, heroEl.offsetHeight * 0.72);
      const p = Math.min(1, Math.max(0, scrollY / fadeDist));
      const fade = 1 - p;
      heroBackdrop.style.opacity = fade.toFixed(3);
      if (!prefersReducedMotion) {
        const yShift = p * 68;
        const scale = 1.03 + p * 0.07;
        heroBackdrop.style.transform = `translate3d(0, ${yShift.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`;
      }
    }

    const viewOffset = 195;
    let currentNavId = '';
    navSections.forEach(sec => {
      if (sec.getBoundingClientRect().top <= viewOffset) currentNavId = '#' + sec.id;
    });
    if (biblioSection && biblioSection.getBoundingClientRect().top <= viewOffset) {
      currentNavId = '';
    }

    activeNavLink = null;
    navLinks.forEach(link => {
      const isAct = link.getAttribute('href') === currentNavId;
      link.classList.toggle('active', isAct);
      if (isAct) activeNavLink = link;
    });
    if (!hoveredNavLink) positionNavIndicator(activeNavLink);

    let currentRailId = '#top';
    railSections.forEach(sec => {
      if (sec.getBoundingClientRect().top <= viewOffset + 30) currentRailId = '#' + sec.id;
    });
    railDots.forEach(dot => {
      dot.classList.toggle('active', dot.dataset.rail === currentRailId);
    });
  }

  function onScroll() {
    if (!scrollTicking) {
      scrollTicking = true;
      requestAnimationFrame(updateScrollUI);
    }
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', () => {
    updateScrollUI();
    positionNavIndicator(hoveredNavLink || activeNavLink);
    positionFatherSlider();
    if (typeof positionFilterSlider === 'function') positionFilterSlider();
  });
  updateScrollUI();

  /* ---------- 7. CUPRINS FULL-SCREEN MOBIL ---------- */
  const menuToggle = document.getElementById('menuToggle');
  const mobileDrawer = document.getElementById('mobileDrawer');

  function openMobileDrawer() {
    if (!mobileDrawer || !menuToggle) return;
    mobileDrawer.classList.add('open');
    mobileDrawer.setAttribute('aria-hidden', 'false');
    menuToggle.classList.add('is-open');
    menuToggle.setAttribute('aria-expanded', 'true');
    lockScroll();
  }

  function closeMobileDrawer() {
    if (!mobileDrawer || !menuToggle || !mobileDrawer.classList.contains('open')) return;
    mobileDrawer.classList.remove('open');
    mobileDrawer.setAttribute('aria-hidden', 'true');
    menuToggle.classList.remove('is-open');
    menuToggle.setAttribute('aria-expanded', 'false');
    unlockScroll();
  }

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      if (mobileDrawer.classList.contains('open')) closeMobileDrawer();
      else openMobileDrawer();
    });
  }

  /* ---------- 8. TEMĂ DESCHISĂ / ÎNTUNECATĂ CU TRANZIȚIE CIRCULARĂ ---------- */
  const themeBtn = document.getElementById('themeBtn');
  const themeIcon = document.getElementById('themeIcon');

  function updateThemeIcon(isDark) {
    themeIcon.innerHTML = isDark
      ? '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4.6" fill="currentColor" fill-opacity="0.24"/><path d="M12 1.8v2.2M12 20v2.2M4.78 4.78l1.56 1.56M17.66 17.66l1.56 1.56M1.8 12H4M20 12h2.2M4.78 19.22l1.56-1.56M17.66 6.34l1.56-1.56"/></svg>'
      : '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" fill="currentColor" fill-opacity="0.22"/></svg>';
    themeBtn.setAttribute('aria-pressed', String(isDark));
    const tip = isDark
      ? 'Treci la tema deschisă - schimbă culorile și imaginea de început'
      : 'Treci la tema întunecată - schimbă culorile și imaginea de început';
    themeBtn.setAttribute('data-tooltip', tip);
    themeBtn.setAttribute('aria-label', tip);
    refreshUiTooltip(themeBtn);
  }
  updateThemeIcon(savedDark);

  let isThemeTransitioning = false;
  function toggleTheme() {
    if (isThemeTransitioning) return;
    const rect = themeBtn.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const nextDark = !document.body.classList.contains('theme-dark');

    const applyTheme = () => {
      document.body.classList.toggle('theme-dark', nextDark);
      updateThemeIcon(nextDark);
      drawStaticViz();
      try { localStorage.setItem('pacea-theme', nextDark ? 'dark' : 'light'); } catch (e) {}
    };

    if (!prefersReducedMotion && typeof document.startViewTransition === 'function') {
      isThemeTransitioning = true;
      document.documentElement.classList.add('theme-transitioning');
      const maxR = Math.hypot(
        Math.max(x, window.innerWidth - x),
        Math.max(y, window.innerHeight - y)
      );
      try {
        const transition = document.startViewTransition(applyTheme);
        transition.ready.then(() => {
          document.documentElement.animate(
            {
              clipPath: [
                `circle(0px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`,
                `circle(${maxR.toFixed(1)}px at ${x.toFixed(1)}px ${y.toFixed(1)}px)`
              ]
            },
            {
              duration: 680,
              easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
              pseudoElement: '::view-transition-new(root)'
            }
          );
        }).catch(() => {});
        transition.finished.finally(() => {
          document.documentElement.classList.remove('theme-transitioning');
          isThemeTransitioning = false;
        });
        return;
      } catch (e) {
        document.documentElement.classList.remove('theme-transitioning');
        isThemeTransitioning = false;
      }
    }

    if (!prefersReducedMotion) {
      const ripple = document.createElement('div');
      ripple.style.cssText = `position:fixed;inset:0;z-index:2400;pointer-events:none;background:${nextDark ? '#090E10' : '#FAF6EE'};opacity:0.32;clip-path:circle(0px at ${x}px ${y}px);transition:clip-path 0.65s cubic-bezier(0.16,1,0.3,1),opacity 0.55s ease;`;
      document.body.appendChild(ripple);
      requestAnimationFrame(() => {
        const r = Math.hypot(window.innerWidth, window.innerHeight);
        ripple.style.clipPath = `circle(${r}px at ${x}px ${y}px)`;
        ripple.style.opacity = '0';
      });
      setTimeout(() => ripple.remove(), 700);
    }

    applyTheme();
  }

  themeBtn.addEventListener('click', toggleTheme);

  const printPdfBtn = document.getElementById('printPdfBtn');
  if (printPdfBtn) {
    printPdfBtn.addEventListener('click', () => {
      window.print();
    });
  }

  /* ---------- 9. FOND SONOR CU FADE LIN + EGALIZATOR + AUTO-PAUZĂ ---------- */
  const bgAudio = document.getElementById('bgAudio');
  const audioBtn = document.getElementById('audioBtn');
  const audioLabel = document.getElementById('audioLabel');
  const vizCanvas = document.getElementById('audioViz');
  const vizCtx = vizCanvas.getContext('2d');

  const AUDIO_TARGET_VOL = 0.62;
  let isPlayingAudio = false;
  let pausedByVisibility = false;
  let usingFallback = false;
  let fallbackCtx = null;
  let fallbackGain = null;
  let audioFadeRaf = null;

  const VIZ_W = 28;
  const VIZ_H = 16;
  const vizDpr = Math.min(window.devicePixelRatio || 1, 2);
  vizCanvas.width = VIZ_W * vizDpr;
  vizCanvas.height = VIZ_H * vizDpr;
  vizCtx.setTransform(vizDpr, 0, 0, vizDpr, 0, 0);

  let vizPhase = 0.6;
  let vizBreath = 0;
  let vizAmp = 0.24;
  let vizHover = false;
  let vizRaf = null;

  bgAudio.volume = AUDIO_TARGET_VOL;

  function cancelAudioFade() {
    if (audioFadeRaf) {
      cancelAnimationFrame(audioFadeRaf);
      audioFadeRaf = null;
    }
  }

  function fadeAudioTo(targetVol, durationMs, onDone) {
    cancelAudioFade();
    const startVol = Number.isFinite(bgAudio.volume) ? bgAudio.volume : AUDIO_TARGET_VOL;
    const t0 = performance.now();
    if (durationMs <= 0 || Math.abs(targetVol - startVol) < 0.005) {
      bgAudio.volume = Math.max(0, Math.min(1, targetVol));
      if (onDone) onDone();
      return;
    }
    function step(now) {
      const p = Math.min(1, (now - t0) / durationMs);
      const eased = 1 - Math.pow(1 - p, 3);
      bgAudio.volume = Math.max(0, Math.min(1, startVol + (targetVol - startVol) * eased));
      if (p < 1) {
        audioFadeRaf = requestAnimationFrame(step);
      } else {
        audioFadeRaf = null;
        if (onDone) onDone();
      }
    }
    audioFadeRaf = requestAnimationFrame(step);
  }

  function spawnSoundWaves(isStarting) {
    if (prefersReducedMotion || !audioBtn) return;
    const rect = audioBtn.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const x = cx.toFixed(1) + 'px';
    const y = cy.toFixed(1) + 'px';
    const svgNS = 'http://www.w3.org/2000/svg';

    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('class', 'audio-wave-svg');
    svg.setAttribute('aria-hidden', 'true');

    if (isStarting) {
      const wash = document.createElement('div');
      wash.className = 'audio-wave-wash';
      wash.style.setProperty('--wx', x);
      wash.style.setProperty('--wy', y);
      document.body.appendChild(wash);
      setTimeout(() => wash.remove(), 1120);

      const maxDim = Math.hypot(
        Math.max(cx, window.innerWidth - cx),
        Math.max(cy, window.innerHeight - cy)
      );
      const baseScale = Math.max(14, maxDim / 24);

      [
        { delay: 0, dur: 1.05, scale: baseScale * 0.58, sw: 1.7 },
        { delay: 140, dur: 1.24, scale: baseScale * 0.88, sw: 1.35 },
        { delay: 280, dur: 1.42, scale: baseScale * 1.18, sw: 1.0 }
      ].forEach(cfg => {
        const c = document.createElementNS(svgNS, 'circle');
        c.setAttribute('class', 'audio-wave-circle');
        c.setAttribute('cx', cx.toFixed(1));
        c.setAttribute('cy', cy.toFixed(1));
        c.setAttribute('r', '24');
        c.style.strokeWidth = String(cfg.sw);
        c.style.setProperty('--ring-delay', `${cfg.delay}ms`);
        c.style.setProperty('--ring-dur', `${cfg.dur}s`);
        c.style.setProperty('--ring-scale', cfg.scale.toFixed(1));
        svg.appendChild(c);
      });

      document.body.appendChild(svg);
      setTimeout(() => svg.remove(), 1800);
    } else {
      const c = document.createElementNS(svgNS, 'circle');
      c.setAttribute('class', 'audio-wave-circle is-closing');
      c.setAttribute('cx', cx.toFixed(1));
      c.setAttribute('cy', cy.toFixed(1));
      c.setAttribute('r', '24');
      svg.appendChild(c);
      document.body.appendChild(svg);
      setTimeout(() => svg.remove(), 620);
    }
  }

  function drawClassicWave() {
    vizCtx.clearRect(0, 0, VIZ_W, VIZ_H);
    const isDark = document.body.classList.contains('theme-dark');
    const rgb = isDark ? '223, 185, 104' : '184, 141, 62';
    const midY = VIZ_H / 2;
    const padX = 2;
    const spanW = VIZ_W - padX * 2;
    const breath = isPlayingAudio ? (0.76 + 0.24 * Math.sin(vizBreath)) : 1;
    const ampPx = 5.4 * vizAmp * breath;

    // Armonica secundară diafană în spate
    if (vizAmp > 0.28) {
      vizCtx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24;
        const x = padX + u * spanW;
        const env = Math.sin(Math.PI * u);
        const y = midY + env * (ampPx * 0.62) * Math.sin(u * Math.PI * 2.2 - vizPhase * 0.72 + 1.35);
        if (i === 0) vizCtx.moveTo(x, y);
        else vizCtx.lineTo(x, y);
      }
      vizCtx.strokeStyle = `rgba(${rgb}, ${(0.36 * Math.min(1, vizAmp)).toFixed(3)})`;
      vizCtx.lineWidth = 1.15;
      vizCtx.lineCap = 'round';
      vizCtx.lineJoin = 'round';
      vizCtx.stroke();
    }

    // Unda melodică principală aurie (lină, clasică, fără salturi agresive)
    const grad = vizCtx.createLinearGradient(padX, 0, padX + spanW, 0);
    grad.addColorStop(0, `rgba(${rgb}, 0.34)`);
    grad.addColorStop(0.24, `rgba(${rgb}, 1)`);
    grad.addColorStop(0.76, `rgba(${rgb}, 1)`);
    grad.addColorStop(1, `rgba(${rgb}, 0.34)`);

    vizCtx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const u = i / 28;
      const x = padX + u * spanW;
      const env = Math.sin(Math.PI * u);
      const wave = 0.74 * Math.sin(u * Math.PI * 2.1 - vizPhase) + 0.26 * Math.sin(u * Math.PI * 3.2 + vizPhase * 0.52);
      const y = midY - env * ampPx * wave;
      if (i === 0) vizCtx.moveTo(x, y);
      else vizCtx.lineTo(x, y);
    }
    vizCtx.strokeStyle = grad;
    vizCtx.lineWidth = 1.75;
    vizCtx.lineCap = 'round';
    vizCtx.lineJoin = 'round';
    vizCtx.stroke();
  }

  function drawStaticViz() {
    drawClassicWave();
  }

  function animateViz() {
    const targetAmp = isPlayingAudio ? 1 : (vizHover ? 0.44 : 0.24);
    vizAmp += (targetAmp - vizAmp) * (isPlayingAudio ? 0.065 : 0.085);

    if (isPlayingAudio) {
      vizPhase += 0.036;
      vizBreath += 0.013;
    } else if (vizHover) {
      vizPhase += 0.022;
    } else {
      vizPhase += 0.01;
    }

    drawClassicWave();

    if (isPlayingAudio || vizHover || Math.abs(targetAmp - vizAmp) > 0.005) {
      vizRaf = requestAnimationFrame(animateViz);
    } else {
      vizAmp = targetAmp;
      drawClassicWave();
      vizRaf = null;
    }
  }

  function ensureVizLoop() {
    if (!vizRaf && !prefersReducedMotion) {
      vizRaf = requestAnimationFrame(animateViz);
    }
  }

  drawClassicWave();

  if (audioBtn && !prefersReducedMotion) {
    audioBtn.addEventListener('mouseenter', () => {
      vizHover = true;
      ensureVizLoop();
    });
    audioBtn.addEventListener('mouseleave', () => {
      vizHover = false;
      ensureVizLoop();
    });
  }

  function startAmbientFallback() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    if (!fallbackCtx) {
      fallbackCtx = new AudioCtx();
      fallbackGain = fallbackCtx.createGain();
      fallbackGain.gain.setValueAtTime(0.001, fallbackCtx.currentTime);
      fallbackGain.connect(fallbackCtx.destination);
      [220, 277.18, 329.63].forEach((freq, idx) => {
        const osc = fallbackCtx.createOscillator();
        const g = fallbackCtx.createGain();
        osc.type = idx === 1 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, fallbackCtx.currentTime);
        g.gain.setValueAtTime(0.028 / (idx + 1), fallbackCtx.currentTime);
        osc.connect(g);
        g.connect(fallbackGain);
        osc.start();
      });
    }
    if (fallbackCtx.state === 'suspended') fallbackCtx.resume();
    fallbackGain.gain.exponentialRampToValueAtTime(0.5, fallbackCtx.currentTime + 0.8);
    usingFallback = true;
  }

  function stopAmbientFallback() {
    if (fallbackCtx && fallbackGain) {
      fallbackGain.gain.exponentialRampToValueAtTime(0.001, fallbackCtx.currentTime + 0.35);
    }
    usingFallback = false;
  }

  function setAudioUI(playing) {
    isPlayingAudio = playing;
    audioBtn.classList.toggle('is-active', playing);
    audioBtn.setAttribute('aria-pressed', String(playing));
    audioLabel.textContent = playing ? 'Pauză' : 'Sunet';
    const tip = playing
      ? 'Oprește muzica de fundal'
      : 'Pornește muzica liniștită de fundal';
    audioBtn.setAttribute('data-tooltip', tip);
    audioBtn.setAttribute('aria-label', tip);
    refreshUiTooltip(audioBtn);
    if (prefersReducedMotion) {
      vizAmp = playing ? 0.85 : 0.24;
      drawClassicWave();
    } else {
      ensureVizLoop();
    }
  }

  function pauseBgAudio(immediate = false, withWave = false) {
    cancelAudioFade();
    if (withWave) spawnSoundWaves(false);
    setAudioUI(false);
    if (usingFallback) {
      stopAmbientFallback();
      return;
    }
    if (immediate || bgAudio.paused) {
      bgAudio.pause();
      bgAudio.volume = AUDIO_TARGET_VOL;
      return;
    }
    fadeAudioTo(0.001, 420, () => {
      if (!isPlayingAudio) {
        bgAudio.pause();
        bgAudio.volume = AUDIO_TARGET_VOL;
      }
    });
  }

  function playBgAudio(withWave = false) {
    cancelAudioFade();
    if (withWave) spawnSoundWaves(true);
    bgAudio.volume = 0.001;
    const p = bgAudio.play();
    if (p !== undefined) {
      p.then(() => {
        setAudioUI(true);
        fadeAudioTo(AUDIO_TARGET_VOL, 580);
      }).catch(() => {
        startAmbientFallback();
        setAudioUI(true);
      });
    }
  }

  audioBtn.addEventListener('click', () => {
    pausedByVisibility = false;
    if (isPlayingAudio) pauseBgAudio(false, true);
    else playBgAudio(true);
  });

  // Oprește discret fondul sonor dacă utilizatorul deschide un clip pe YouTube
  document.querySelectorAll('.yt-direct-link').forEach(link => {
    link.addEventListener('click', () => {
      pausedByVisibility = false;
      if (isPlayingAudio) pauseBgAudio();
    });
  });

  // Pauză lină la schimbarea tab-ului și reluare automată la revenire
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (isPlayingAudio) {
        pausedByVisibility = true;
        pauseBgAudio(true);
      }
    } else if (pausedByVisibility) {
      pausedByVisibility = false;
      playBgAudio();
    }
  });

  let sfxCtx = null;
  function playChime(freq = 587.33, dur = 0.24) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!sfxCtx) sfxCtx = new AudioCtx();
      if (sfxCtx.state === 'suspended') sfxCtx.resume();
      const osc = sfxCtx.createOscillator();
      const g = sfxCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, sfxCtx.currentTime);
      g.gain.setValueAtTime(0.05, sfxCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, sfxCtx.currentTime + dur);
      osc.connect(g);
      g.connect(sfxCtx.destination);
      osc.start();
      osc.stop(sfxCtx.currentTime + dur);
    } catch (e) {}
  }

  /* ---------- 10. PARTEA I: CELE TREI TREPTE + SIGILII SVG + VERSETE CU SURSĂ ---------- */
  const dimensions = [
    {
      stepTitle: 'Pacea cu Dumnezeu',
      sigil: '<circle cx="18" cy="18" r="15" stroke="currentColor" stroke-width="1.4"/><path d="M18 9v18M12 15h12" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>',
      quote: '„Pace vă las vouă, pacea Mea o dau vouă, nu precum dă lumea vă dau Eu.”',
      cite: 'Evanghelia după Ioan 14, 27',
      body: 'Încă din Vechiul Testament, profetul Isaia Îl vestește pe Mesia drept „Domn al Păcii” (Isaia 9, 5). În Noul Testament, Sfântul Apostol Pavel arată că Hristos Însuși „este pacea noastră”, Cel care a surpat zidul despărțirii dintre oameni (Efeseni 2, 14). De aceea, pacea creștină nu este un simplu armistițiu exterior, ci darul comuniunii cu Dumnezeu.',
      bridge: 'Temelia întregii scări: fără împăcarea cu izvorul harului (Domnul Păcii), omul nu poate susține durabil nici liniștea propriei conștiințe, nici armonia cu semenii.',
      chips: [
        {
          label: 'Isaia 9, 5 - Domn al Păcii',
          ref: 'Isaia 9, 5 (Biblia Ortodoxă)',
          url: 'https://www.bibliaortodoxa.ro/carte.php?id=43&cap=9',
          urlLabel: 'bibliaortodoxa.ro ↗',
          verse: '„Căci Prunc s-a născut nouă, un Fiu s-a dat nouă, a Cărui stăpânire e pe umărul Lui și se cheamă numele Lui: Înger de mare sfat, Sfetnic minunat, Dumnezeu tare, biruitor, Domn al păcii, Părinte al veacului ce va să fie.”'
        },
        {
          label: 'Efeseni 2, 14 - zidul surpat',
          ref: 'Epistola către Efeseni 2, 14',
          url: 'https://www.bibliaortodoxa.ro/carte.php?id=19&cap=2',
          urlLabel: 'bibliaortodoxa.ro ↗',
          verse: '„Căci El este pacea noastră, El care a făcut din cele două - una, surpând peretele din mijloc al despărțiturii.”'
        },
        {
          label: 'Sfânta Liturghie - Ectenia mare',
          ref: 'Liturghierul - Ectenia mare',
          url: 'https://doxologia.ro/ce-este-ectenia-mare',
          urlLabel: 'doxologia.ro ↗',
          verse: '„Cu pace Domnului să ne rugăm! Pentru pacea de sus și pentru mântuirea sufletelor noastre, Domnului să ne rugăm!”'
        }
      ]
    },
    {
      stepTitle: 'Pacea cu sine',
      sigil: '<circle cx="18" cy="18" r="15" stroke="currentColor" stroke-width="1.4"/><circle cx="18" cy="18" r="9" stroke="currentColor" stroke-width="1.3" stroke-dasharray="3 3"/><circle cx="18" cy="18" r="3" fill="currentColor"/>',
      quote: '„Ferește-te de rău și fă bine, caută pacea și o urmează pe ea.”',
      cite: 'Psalmul 33, 13',
      body: 'Pacea nu apare pasiv; cere efort lăuntric zilnic. Sfântul Serafim de Sarov sintetizează această lege duhovnicească într-o frază celebră: „Dobândește pacea lăuntrică și mii de oameni din jurul tău se vor mântui.” Iar Nicolae Steinhardt mărturisește în „Jurnalul fericirii” că seninătatea și lipsa urii pot fi păstrate chiar și în cele mai dure încercări.',
      bridge: 'Puntea interioară: între darul de sus și fapta spre ceilalți se află inima împăcată - conștiința curată care liniștește furtuna patimilor.',
      chips: [
        {
          label: 'Psalmul 33, 13 - căutare activă',
          ref: 'Psalmul 33, 13 (Biblia Ortodoxă)',
          url: 'https://www.bibliaortodoxa.ro/carte.php?id=65&cap=33',
          urlLabel: 'bibliaortodoxa.ro ↗',
          verse: '„Ferește-te de rău și fă bine, caută pacea și o urmează pe ea.”'
        },
        {
          label: 'Sfântul Serafim de Sarov',
          ref: 'Convorbirea cu Motovilov',
          url: 'https://www.crestinortodox.ro/credinta/convorbirea-motovilov-sfantului-serafim-sarov-159106.html',
          urlLabel: 'crestinortodox.ro ↗',
          verse: '„Dobândește pacea lăuntrică și mii de oameni din jurul tău se vor mântui.”'
        },
        {
          label: 'Nicolae Steinhardt - Jurnalul fericirii',
          ref: 'Nicolae Steinhardt, Jurnalul fericirii',
          url: 'https://doxologia.ro/fericirile-monahului-nicolae-de-la-rohia',
          urlLabel: 'doxologia.ro ↗',
          verse: 'Seninătatea inimii, iertarea și libertatea față de ură rămân biruitoare chiar și în mijlocul celor mai grele încercări.'
        }
      ]
    },
    {
      stepTitle: 'Pacea cu aproapele',
      sigil: '<circle cx="13.5" cy="18" r="9.5" stroke="currentColor" stroke-width="1.5"/><circle cx="22.5" cy="18" r="9.5" stroke="currentColor" stroke-width="1.5"/>',
      quote: '„Dacă se poate, pe cât stă în puterea voastră, trăiți în bună pace cu toți oamenii.”',
      cite: 'Epistola către Romani 12, 18',
      body: 'În textul grec din Matei 5, 9, termenul „eirenopoioi” înseamnă literalmente „lucrători ai păcii”. Epistola lui Iacov (3, 18) adaugă că „roada dreptății se seamănă întru pace de cei ce lucrează pacea”. Aceeași chemare inspiră și rugăciunea atribuită Sfântului Francisc de Assisi: „unde este ură, să aduc iubire; unde este ofensă, să aduc iertare”.',
      bridge: 'Încununarea lucrării: omul împăcat cu Dumnezeu și cu sine devine făuritor activ de punte - vindecând certurile și zidind comuniune în lume.',
      chips: [
        {
          label: 'Romani 12, 18',
          ref: 'Epistola către Romani 12, 18',
          url: 'https://www.bibliaortodoxa.ro/carte.php?id=70&cap=12',
          urlLabel: 'bibliaortodoxa.ro ↗',
          verse: '„Dacă se poate, pe cât stă în puterea voastră, trăiți în bună pace cu toți oamenii.”'
        },
        {
          label: 'Iacov 3, 18 - roada dreptății',
          ref: 'Epistola sobornicească a Sf. Ap. Iacov 3, 18',
          url: 'https://www.bibliaortodoxa.ro/carte.php?id=30&cap=3',
          urlLabel: 'bibliaortodoxa.ro ↗',
          verse: '„Și roada dreptății se seamănă întru pace de cei ce lucrează pacea.”'
        },
        {
          label: 'Rugăciunea Sf. Francisc de Assisi',
          ref: 'Rugăciune pentru pace',
          url: '',
          urlLabel: '',
          verse: '„Doamne, fă din mine un instrument al păcii Tale: unde este ură, să aduc iubire; unde este ofensă, să aduc iertare; unde este dezbinare, să aduc unire.”'
        }
      ]
    }
  ];

  const dimBtns = Array.from(document.querySelectorAll('.tab-btn[data-dim]'));
  const dimPanel = document.getElementById('dimensionPanel');
  const dimRailFill = document.getElementById('dimRailFill');
  const dimBridgeText = document.getElementById('dimBridgeText');
  const dimBridgeStepName = document.getElementById('dimBridgeStepName');
  const bridgeIconSvg = document.getElementById('bridgeIconSvg');
  let activeDim = 0;

  function animateSigilDraw(svgEl) {
    if (!svgEl || prefersReducedMotion) return;
    const shapes = svgEl.querySelectorAll('path, circle, line');
    shapes.forEach((shape, i) => {
      if (typeof shape.getTotalLength !== 'function') return;
      const len = shape.getTotalLength();
      if (!len) return;
      shape.style.transition = 'none';
      shape.style.strokeDasharray = `${len}`;
      shape.style.strokeDashoffset = `${len}`;
      shape.getBoundingClientRect();
      shape.style.transition = `stroke-dashoffset 0.78s cubic-bezier(0.16, 1, 0.3, 1) ${i * 90}ms`;
      shape.style.strokeDashoffset = '0';
    });
  }

  function renderDimension(idx, animate = true) {
    activeDim = (idx + dimensions.length) % dimensions.length;
    const d = dimensions[activeDim];

    dimBtns.forEach((b, i) => {
      const sel = i === activeDim;
      b.classList.toggle('active', sel);
      b.setAttribute('aria-selected', sel ? 'true' : 'false');
    });

    if (dimRailFill) dimRailFill.style.transform = `translate3d(${activeDim * 100}%, 0, 0)`;
    if (dimBridgeText) dimBridgeText.textContent = d.bridge;
    if (dimBridgeStepName) dimBridgeStepName.textContent = d.stepTitle;
    if (bridgeIconSvg) {
      bridgeIconSvg.innerHTML = d.sigil;
      if (animate) animateSigilDraw(bridgeIconSvg);
    }

    dimPanel.setAttribute('aria-labelledby', `dim-tab-${activeDim}`);
    dimPanel.innerHTML = `
      <div class="quote-box">
        <p>${d.quote}</p>
        <cite>${d.cite}</cite>
      </div>
      <p style="margin:0;color:var(--ink-muted);">${d.body}</p>
      <div class="verse-chips-label">Citește versetul:</div>
      <div class="verse-chips">
        ${d.chips.map((c, ci) => `<button type="button" class="source-chip" data-chip="${ci}" aria-expanded="false">${c.label}</button>`).join('')}
      </div>
      <div id="verseCalloutSlot" class="verse-slot" aria-live="polite">
        <div class="verse-slot-inner" id="verseSlotInner"></div>
      </div>
      <div class="panel-nav">
        <button type="button" class="panel-nav-btn" data-dim-step="-1">← Treapta anterioară</button>
        <span class="panel-nav-count">Treapta ${activeDim + 1} / ${dimensions.length}</span>
        <button type="button" class="panel-nav-btn" data-dim-step="1">Treapta următoare →</button>
      </div>
    `;

    let openChipIdx = -1;
    const slot = dimPanel.querySelector('#verseCalloutSlot');
    const slotInner = dimPanel.querySelector('#verseSlotInner');
    const chipBtns = dimPanel.querySelectorAll('[data-chip]');
    chipBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const ci = Number(btn.dataset.chip);
        if (openChipIdx === ci) {
          openChipIdx = -1;
          btn.classList.remove('is-open');
          btn.setAttribute('aria-expanded', 'false');
          slot.classList.remove('is-open');
        } else {
          openChipIdx = ci;
          chipBtns.forEach((b, i) => {
            b.classList.toggle('is-open', i === ci);
            b.setAttribute('aria-expanded', i === ci ? 'true' : 'false');
          });
          const item = d.chips[ci];
          const linkHtml = item.url
            ? `<a class="verse-callout-link" href="${item.url}" target="_blank" rel="noopener noreferrer">${item.urlLabel}</a>`
            : '';
          slotInner.innerHTML = `
            <div class="verse-callout">
              <div class="verse-callout-top">
                <div class="verse-callout-ref">${item.ref}</div>
                ${linkHtml}
              </div>
              <p class="verse-callout-text">${item.verse}</p>
            </div>
          `;
          slot.classList.remove('is-open');
          void slot.offsetWidth;
          slot.classList.add('is-open');
        }
      });
    });

    dimPanel.querySelectorAll('[data-dim-step]').forEach(btn => {
      btn.addEventListener('click', () => renderDimension(activeDim + Number(btn.dataset.dimStep), true));
    });

    if (animate) {
      if (hasGSAP) {
        const parts = dimPanel.querySelectorAll('.quote-box, p, .verse-chips-label, .verse-chips, .panel-nav');
        gsap.fromTo(parts,
          { opacity: 0, y: 12, filter: 'blur(5px)' },
          { opacity: 1, y: 0, filter: 'blur(0px)', duration: 0.46, stagger: 0.048, ease: 'power3.out', clearProps: 'transform,opacity,filter' }
        );
        const bridgeCard = document.getElementById('dimBridgeCard');
        if (bridgeCard) {
          gsap.fromTo(bridgeCard, { opacity: 0.65, y: 6 }, { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out', clearProps: 'transform,opacity' });
          bridgeCard.classList.remove('is-pulsing');
          void bridgeCard.offsetWidth;
          bridgeCard.classList.add('is-pulsing');
        }
      } else {
        dimPanel.classList.remove('panel-fade-in');
        void dimPanel.offsetWidth;
        dimPanel.classList.add('panel-fade-in');
      }
    }
  }

  dimBtns.forEach(btn => {
    btn.addEventListener('click', () => renderDimension(Number(btn.dataset.dim), true));
  });
  renderDimension(0, false);

  /* ---------- 11. PARTEA II: SFINȚII PĂRINȚI + BARĂ GLISANTĂ ---------- */
  const fathers = [
    {
      name: 'Sfântul Ioan Gură de Aur',
      era: 'Sec. IV • Constantinopol',
      work: 'Omilii la Matei, Omilia XV',
      summary: 'Hristos nu îi fericește doar pe cei care evită certurile, ci mai ales pe cei care se implică să îi împace pe alții.',
      detail: 'De ce primesc ei numele de „fiii lui Dumnezeu”? Pentru că lucrarea Fiului lui Dumnezeu în lume a fost chiar aceasta: să împace cerul cu pământul și pe oameni între ei. Făcătorul de pace seamănă cu Hristos prin fapta sa concretă de mediere și iubire.',
      takeaway: 'A fi făcător de pace înseamnă implicare activă în vindecarea rupturilor dintre oameni, urmând lucrarea lui Hristos.'
    },
    {
      name: 'Sfântul Grigorie de Nyssa',
      era: 'Sec. IV • Capadocia',
      work: 'Despre Fericiri, Cuvântul VII (PSB)',
      summary: 'Fericirile formează o scară a virtuților: înainte să aduci pace altora, trebuie să faci pace în tine însuți.',
      detail: 'Sfântul Grigorie atrage atenția că nu poți oferi o liniște pe care nu o ai. Prima biruință este liniștirea conflictului interior dintre rațiune și patimi. Abia omul împăcat cu sine poate deveni izvor de armonie pentru comunitate.',
      takeaway: 'Nu poți dărui o pace pe care nu o trăiești: biruința asupra tulburării lăuntrice pregătește împăcarea celorlalți.'
    },
    {
      name: 'Sfântul Teofilact al Bulgariei',
      era: 'Sec. XI-XII • Ohrida',
      work: 'Tâlcuirea Sfintei Evanghelii de la Matei',
      summary: 'Distinge două feluri inseparabile de făcători de pace: exterior și interior.',
      detail: 'Făcătorii de pace sunt, pe de o parte, cei care sting vrajba dintre semenii învrăjbiți, iar pe de altă parte, cei care își potolesc propriul război lăuntric, supunând trupul duhului și păstrând trezvia inimii.',
      takeaway: 'Pacea socială și trezvia inimii sunt două aripi ale aceleiași virtuți evanghelice.'
    },
    {
      name: 'Fericitul Augustin',
      era: 'Sec. IV-V • Hipona',
      work: 'Despre Predica de pe Munte, Cartea I',
      summary: 'Pacea autentică înseamnă ordine și armonie sufletească.',
      detail: 'Nimeni nu poate dărui lumii pace dacă nu și-a rânduit mai întâi propria inimă. Când mintea este supusă lui Dumnezeu și impulsurile sunt stăpânite de rațiune, omul devine un punct de echilibru într-o lume tulburată.',
      takeaway: 'Rânduiala interioară - mintea luminată de Dumnezeu și stăpânirea impulsurilor - transformă omul într-un reper de echilibru.'
    }
  ];

  const fatherBtns = Array.from(document.querySelectorAll('.father-btn'));
  const fatherDetail = document.getElementById('fatherDetail');
  const fatherSlider = document.getElementById('fatherSlider');
  let activeFather = 0;

  function positionFatherSlider() {
    if (!fatherSlider || !fatherBtns[activeFather]) return;
    const btn = fatherBtns[activeFather];
    fatherSlider.style.height = Math.max(36, btn.offsetHeight - 16) + 'px';
    fatherSlider.style.transform = `translate3d(0, ${btn.offsetTop + 8}px, 0)`;
  }

  function renderFather(idx, animate = true) {
    activeFather = (idx + fathers.length) % fathers.length;
    const f = fathers[activeFather];

    fatherBtns.forEach((b, i) => {
      const sel = i === activeFather;
      b.classList.toggle('active', sel);
      b.setAttribute('aria-selected', sel ? 'true' : 'false');
    });
    positionFatherSlider();

    fatherDetail.setAttribute('aria-labelledby', `father-tab-${activeFather}`);
    fatherDetail.innerHTML = `
      <div class="father-badges">
        <span class="source-chip">Sursă: ${f.work}</span>
        <span class="era-badge">${f.era}</span>
      </div>
      <h3 style="font-size:1.92rem;margin-bottom:14px;">${f.name}</h3>
      <div class="quote-box" style="margin-bottom:16px;">
        <p style="font-size:1.22rem;margin:0;">${f.summary}</p>
      </div>
      <p style="margin:0;color:var(--ink-muted);">${f.detail}</p>
      <div class="takeaway-box">
        <strong>Pe scurt:</strong> ${f.takeaway}
      </div>
      <div class="panel-nav">
        <button type="button" class="panel-nav-btn" data-father-step="-1">← Autorul anterior</button>
        <span class="panel-nav-count">${activeFather + 1} / ${fathers.length}</span>
        <button type="button" class="panel-nav-btn" data-father-step="1">Autorul următor →</button>
      </div>
    `;

    fatherDetail.querySelectorAll('[data-father-step]').forEach(btn => {
      btn.addEventListener('click', () => renderFather(activeFather + Number(btn.dataset.fatherStep), true));
    });

    if (animate) {
      if (hasGSAP) {
        const parts = fatherDetail.querySelectorAll('.father-badges, h3, .quote-box, p, .takeaway-box, .panel-nav');
        gsap.fromTo(parts,
          { opacity: 0, x: 14, filter: 'blur(5px)' },
          { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.46, stagger: 0.048, ease: 'power3.out', clearProps: 'transform,opacity,filter' }
        );
      } else {
        fatherDetail.classList.remove('panel-fade-in');
        void fatherDetail.offsetWidth;
        fatherDetail.classList.add('panel-fade-in');
      }
    }
  }

  fatherBtns.forEach(btn => {
    btn.addEventListener('click', () => renderFather(Number(btn.dataset.father), true));
  });
  renderFather(0, false);
  requestAnimationFrame(positionFatherSlider);

  /* ---------- 12. PARTEA III: FILTRARE CU FIZICĂ FLIP + INDICATOR GLISANT + COPIERE CITATE ---------- */
  const filterRow = document.getElementById('filterRow');
  const filterSlider = document.getElementById('filterSlider');
  const filterBtns = Array.from(document.querySelectorAll('.filter-pill'));
  const saintCards = Array.from(document.querySelectorAll('.saint-card'));

  function positionFilterSlider(targetBtn) {
    if (!filterRow || !filterSlider) return;
    const activeBtn = targetBtn || filterRow.querySelector('.filter-pill.active');
    if (!activeBtn || activeBtn.offsetWidth === 0) return;
    filterRow.classList.add('has-slider');
    filterSlider.style.width = activeBtn.offsetWidth + 'px';
    filterSlider.style.height = activeBtn.offsetHeight + 'px';
    filterSlider.style.transform = `translate3d(${activeBtn.offsetLeft}px, ${activeBtn.offsetTop}px, 0)`;
    filterSlider.style.opacity = '1';
  }
  requestAnimationFrame(() => positionFilterSlider());
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => positionFilterSlider());
  }

  filterBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const cat = btn.dataset.filter;
      filterBtns.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      positionFilterSlider(btn);

      const prevRects = new Map();
      saintCards.forEach(card => {
        if (!card.classList.contains('is-hidden')) {
          prevRects.set(card, card.getBoundingClientRect());
        }
      });

      const shown = [];
      saintCards.forEach(card => {
        const match = cat === 'all' || card.dataset.cat === cat;
        card.classList.toggle('is-hidden', !match);
        if (match) shown.push(card);
      });

      if (!prefersReducedMotion) {
        shown.forEach((card, idx) => {
          const oldRect = prevRects.get(card);
          if (oldRect) {
            const newRect = card.getBoundingClientRect();
            const dx = oldRect.left - newRect.left;
            const dy = oldRect.top - newRect.top;
            if ((Math.abs(dx) > 1 || Math.abs(dy) > 1) && card.animate) {
              card.animate([
                { transform: `translate3d(${dx}px, ${dy}px, 0)` },
                { transform: 'translate3d(0, 0, 0)' }
              ], { duration: 480, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
            }
          } else if (card.animate) {
            card.animate([
              { opacity: 0, transform: 'translate3d(0, 20px, 0) scale(0.96)' },
              { opacity: 1, transform: 'translate3d(0, 0, 0) scale(1)' }
            ], { duration: 460, delay: idx * 45, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'backwards' });
          }
        });
      }

      if (hasGSAP) setTimeout(() => ScrollTrigger.refresh(), 100);
    });
  });

  const copyIconMarkup = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const checkIconMarkup = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

  document.querySelectorAll('.copy-quote-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const text = btn.dataset.copy || '';
      if (!text) return;
      const done = () => {
        playChime(659.25, 0.14);
        showToast('Citat copiat');
        btn.classList.add('is-copied');
        btn.innerHTML = checkIconMarkup;
        clearTimeout(btn._copyTipTimer);
        btn._copyTipTimer = setTimeout(() => {
          btn.classList.remove('is-copied');
          btn.innerHTML = copyIconMarkup;
        }, 1800);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done).catch(() => fallbackCopy(text, done));
      } else {
        fallbackCopy(text, done);
      }
    });
  });

  function fallbackCopy(text, cb) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      if (cb) cb();
    } catch (e) {}
  }

  /* ---------- 13. GALERIE LIGHTBOX (Planșe + Icoane Sfinți români + Miniaturi + Swipe) ---------- */
  const lightboxSets = {
    plates: {
      isPortrait: false,
      labelPrefix: 'Planșa',
      items: [
        { src: 'imagini/hero-pacea.jpg', title: 'Lumina păcii - Matei 5, 9', desc: 'Simbolistica biblică a porumbelului și a ramurii de măslin: eirenopoioi, lucrătorii păcii.' },
        { src: 'imagini/scara-pacii.jpg', title: 'Cele trei trepte ale împăcării', desc: 'Pacea cu Dumnezeu, pacea cu sine și pacea cu aproapele (sinteză după Sf. Cleopa Ilie și Sf. Grigorie de Nyssa).' },
        { src: 'imagini/sfintii-parinti.jpg', title: 'Patru stâlpi ai tâlcuirii patristice', desc: 'Sf. Ioan Gură de Aur, Sf. Grigorie de Nyssa, Sf. Teofilact al Bulgariei și Fericitul Augustin.' },
        { src: 'imagini/sfintii-romani-2025.jpg', title: 'Sfinții români, mărturisitori ai păcii (2024-2025)', desc: 'Mărturisitori canonizați în 2024 și proclamați în 2025 ale căror scrieri luminează Fericirea a VII-a.' },
        { src: 'imagini/liturghia-pacii.jpg', title: 'Dimensiunea liturgică a păcii', desc: '„Cu pace Domnului să ne rugăm... Pace tuturor!” - pacea ca respirație a Sfintei Liturghii.' }
      ]
    },
    saints: {
      isPortrait: true,
      labelPrefix: 'Icoana',
      items: [
        { src: 'imagini/sfantul-cuvios-marturisitor-sofian-de-la-antim.png', title: 'Sf. Cuvios Mărturisitor Sofian de la Antim', desc: '1912-2002 • Pomenire: 16 septembrie • „Dumnezeu, pacea noastră, este însăși dragostea plină de smerenie.”' },
        { src: 'imagini/sfantul-preot-marturisitor-dumitru-staniloae.png', title: 'Sf. Preot Mărturisitor Dumitru Stăniloae', desc: '1903-1993 • Pomenire: 4 octombrie • „Pacea deplină, iubirea deplină sunt ale Persoanei supreme, ale lui Dumnezeu.”' },
        { src: 'imagini/sf_paisie_florentina_mardari.png', title: 'Sf. Cuvios Paisie de la Sihăstria', desc: '1897-1990 • Pomenire: 2 decembrie • „Lasă-te întotdeauna în voia lui Dumnezeu și vei avea pace în sufletul sfinției tale.”' },
        { src: 'imagini/sfantul-cuvios-marturisitor-arsenie-de-la-prislop.png', title: 'Sf. Cuvios Mărturisitor Arsenie de la Prislop', desc: '1910-1989 • Pomenire: 28 noiembrie • „Nu se poate pace fără iertare.”' },
        { src: 'imagini/sf_cleopa_florentina_mardari.png', title: 'Sf. Cuvios Cleopa de la Sihăstria', desc: '1912-1998 • Pomenire: 2 decembrie • „Dobândește pacea cu Dumnezeu și mulțime de oameni se va mântui în jurul tău.”' },
        { src: 'imagini/sf_preot_mucenic_ilarion.png', title: 'Sf. Preot Mucenic Ilarion Felea', desc: '1903-1961 • Pomenire: 18 septembrie • Creștinii sunt chemați să fie „făcătorii de pace în lume, ucenicii și ostașii lui Hristos”.' }
      ]
    }
  };

  const lightboxModal = document.getElementById('lightboxModal');
  const lightboxImg = document.getElementById('lightboxImg');
  const lightboxTitle = document.getElementById('lightboxTitle');
  const lightboxDesc = document.getElementById('lightboxDesc');
  const lightboxCount = document.getElementById('lightboxCount');
  const lightboxThumbs = document.getElementById('lightboxThumbs');
  const lightboxProgressFill = document.getElementById('lightboxProgressFill');
  let activeLightGroup = '';
  let currentLightIdx = 0;
  let lightboxSwitchTimer = null;

  function buildLightboxThumbs(groupKey) {
    if (!lightboxThumbs || activeLightGroup === groupKey) return;
    activeLightGroup = groupKey;
    const set = lightboxSets[groupKey] || lightboxSets.plates;
    lightboxThumbs.classList.toggle('is-portrait', set.isPortrait);
    lightboxImg.classList.toggle('is-portrait', set.isPortrait);
    lightboxThumbs.innerHTML = set.items.map((item, i) => `
      <button type="button" class="lightbox-thumb-btn" data-lb-thumb="${i}" data-tooltip="${item.title}" aria-label="${set.labelPrefix} ${i + 1}: ${item.title}">
        <img src="${item.src}" alt="">
      </button>
    `).join('');
    lightboxThumbs.querySelectorAll('[data-lb-thumb]').forEach(btn => {
      btn.addEventListener('click', () => {
        const nextIdx = Number(btn.dataset.lbThumb);
        if (nextIdx === currentLightIdx) return;
        openLightbox(nextIdx, true, activeLightGroup, nextIdx > currentLightIdx ? 1 : -1);
      });
    });
  }
  buildLightboxThumbs('plates');

  function updateLightboxContent(idx, smoothSwitch, groupKey, dir = 1) {
    const targetGroup = groupKey || activeLightGroup || 'plates';
    buildLightboxThumbs(targetGroup);
    const items = (lightboxSets[targetGroup] || lightboxSets.plates).items;
    currentLightIdx = (idx + items.length) % items.length;
    const item = items[currentLightIdx];

    const applyItem = () => {
      lightboxImg.src = item.src;
      lightboxImg.alt = item.title;
      lightboxTitle.textContent = item.title;
      lightboxDesc.textContent = item.desc;
      lightboxCount.textContent = `${currentLightIdx + 1} / ${items.length}`;
      if (lightboxProgressFill) {
        lightboxProgressFill.style.transform = `scaleX(${((currentLightIdx + 1) / items.length).toFixed(4)})`;
      }
      if (smoothSwitch && !prefersReducedMotion) {
        lightboxCount.classList.remove('is-pop');
        void lightboxCount.offsetWidth;
        lightboxCount.classList.add('is-pop');
      }
      lightboxThumbs.querySelectorAll('.lightbox-thumb-btn').forEach((b, i) => {
        b.classList.toggle('active', i === currentLightIdx);
      });
    };

    clearTimeout(lightboxSwitchTimer);
    lightboxImg.classList.remove('is-switching-next', 'is-switching-prev', 'is-entering-next', 'is-entering-prev');

    if (smoothSwitch && !prefersReducedMotion) {
      const outCls = dir >= 0 ? 'is-switching-next' : 'is-switching-prev';
      const inCls = dir >= 0 ? 'is-entering-next' : 'is-entering-prev';
      lightboxImg.classList.add(outCls);
      lightboxSwitchTimer = setTimeout(() => {
        lightboxImg.classList.remove(outCls);
        lightboxImg.classList.add(inCls);
        applyItem();
        void lightboxImg.offsetWidth;
        requestAnimationFrame(() => lightboxImg.classList.remove(inCls));
      }, 140);
    } else {
      applyItem();
    }
  }

  function openLightbox(idx, alreadyOpen = false, groupKey, dir = 1) {
    hideUiTooltip();
    updateLightboxContent(idx, alreadyOpen, groupKey, dir);
    if (!lightboxModal.classList.contains('open')) {
      lightboxModal.classList.add('open');
      lightboxModal.setAttribute('aria-hidden', 'false');
      if (cursorLens) cursorLens.classList.remove('is-visible');
      lockScroll();
    }
  }

  function closeLightbox() {
    if (!lightboxModal.classList.contains('open')) return;
    hideUiTooltip();
    lightboxModal.classList.remove('open');
    lightboxModal.setAttribute('aria-hidden', 'true');
    unlockScroll();
  }

  document.querySelectorAll('[data-lightbox]').forEach(el => {
    el.addEventListener('click', () => openLightbox(Number(el.dataset.lightbox), false, 'plates', 1));
    el.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox(Number(el.dataset.lightbox), false, 'plates', 1);
      }
    });
  });

  document.querySelectorAll('[data-saint-lightbox]').forEach(el => {
    el.addEventListener('click', e => {
      e.stopPropagation();
      openLightbox(Number(el.dataset.saintLightbox), false, 'saints', 1);
    });
  });

  document.getElementById('lightboxClose').addEventListener('click', closeLightbox);
  document.getElementById('lightboxPrev').addEventListener('click', () => openLightbox(currentLightIdx - 1, true, activeLightGroup, -1));
  document.getElementById('lightboxNext').addEventListener('click', () => openLightbox(currentLightIdx + 1, true, activeLightGroup, 1));
  lightboxModal.addEventListener('click', e => { if (e.target === lightboxModal) closeLightbox(); });

  let touchStartX = 0;
  lightboxModal.addEventListener('touchstart', e => {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });
  lightboxModal.addEventListener('touchend', e => {
    const dx = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(dx) > 48) {
      const dir = dx < 0 ? 1 : -1;
      openLightbox(currentLightIdx + dir, true, activeLightGroup, dir);
    }
  }, { passive: true });

  window.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      closeLightbox();
      closeMobileDrawer();
    } else if (lightboxModal.classList.contains('open')) {
      if (e.key === 'ArrowLeft') openLightbox(currentLightIdx - 1, true, activeLightGroup, -1);
      if (e.key === 'ArrowRight') openLightbox(currentLightIdx + 1, true, activeLightGroup, 1);
    }
  });

  /* ---------- 14. PARTEA V: ATELIERUL PĂCII & DIPLOMĂ ---------- */
  const atelierSteps = [
    {
      kind: 'dilema',
      kindLabel: 'Dilemă 1 / 3',
      kicker: 'Etapa 1 / 6',
      prompt: 'Doi prieteni apropiați din clasă s-au certat grav și fiecare îți cere să îi ții partea împotriva celuilalt. Cum alegi să reacționezi?',
      choices: [
        {
          text: 'Îi asculți cu răbdare pe amândoi fără să alimentezi bârfa și propui o discuție sinceră față în față.',
          delta: 20, level: 'best',
          fb: 'Adevărata lucrare a păcii cere implicare dreaptă, nu pasivitate.',
          quote: 'Sf. Ioan Gură de Aur (Omilia XV): Hristos îi fericește mai ales pe cei care se ostenesc să îi împace pe alții.'
        },
        {
          text: 'Te prefaci că nu observi conflictul și te retragi complet, ca să nu ai bătăi de cap.',
          delta: 8, level: 'mid',
          fb: 'Evitarea certurilor e bună, dar Fericirea a VII-a ne cheamă să fim făcători activi de pace, nu simpli spectatori.',
          quote: 'Psalmul 33, 13: „Caută pacea și o urmează pe ea.”'
        },
        {
          text: 'Îi dai dreptate celui mai popular și îl critici pe celălalt ca să închizi rapid subiectul.',
          delta: 0, level: 'low',
          fb: 'O pace falsă, construită pe nedreptate sau bârfe, adâncește de fapt dezbinarea.',
          quote: 'Iacov 3, 18: „Roada dreptății se seamănă întru pace de cei ce lucrează pacea.”'
        }
      ]
    },
    {
      kind: 'dilema',
      kindLabel: 'Dilemă 2 / 3',
      kicker: 'Etapa 2 / 6',
      prompt: 'Cineva te ironizează pe nedrept pe grupul clasei și simți impulsul imediat să îi răspunzi cu aceeași monedă.',
      choices: [
        {
          text: 'Răspunzi imediat cu o replică și mai tăioasă, ca să arăți că nu te lași călcat în picioare.',
          delta: 0, level: 'low',
          fb: 'Răspunsul din orgoliu transformă o scânteie într-un incendiu care îi tulbură pe toți.',
          quote: 'Sf. Arsenie de la Prislop: „Nu se poate pace fără iertare.”'
        },
        {
          text: 'Respiri adânc, refuzi să răspunzi cu ură și alegi un mesaj calm, demn, sau o discuție în privat.',
          delta: 20, level: 'best',
          fb: 'Stăpânirea de sine și iertarea nu sunt slăbiciune, ci dovada celei mai mari libertăți interioare.',
          quote: 'Sf. Sofian de la Antim: „Dumnezeu, pacea noastră, este însăși dragostea plină de smerenie.”'
        },
        {
          text: 'Nu scrii nimic, dar păstrezi ranchiună săptămâni întregi și aștepți ocazia să te revanșezi.',
          delta: 5, level: 'mid',
          fb: 'Liniștea de suprafață ascunde un război lăuntric care îți răpește pacea inimii.',
          quote: 'Fericitul Augustin: Nu poți dărui pace lumii dacă nu ți-ai rânduit propria inimă.'
        }
      ]
    },
    {
      kind: 'dilema',
      kindLabel: 'Dilemă 3 / 3',
      kicker: 'Etapa 3 / 6',
      prompt: 'Treci printr-o săptămână copleșitoare, plină de stres și nervi, și simți că răbufnești ușor față de cei de acasă.',
      choices: [
        {
          text: 'Îți acorzi un moment de liniște, rugăciune și sinceritate cu propria conștiință, apoi îți ceri iertare dacă ai fost aspru.',
          delta: 20, level: 'best',
          fb: 'Ai atins miezul învățăturii patristice: pacea din jur începe cu liniștirea furtunii din interior.',
          quote: 'Sf. Paisie de la Sihăstria: „Lasă-te întotdeauna în voia lui Dumnezeu și vei avea pace în suflet.”'
        },
        {
          text: 'Îi reproșezi familiei că nu te înțelege și te izolezi cu furie.',
          delta: 0, level: 'low',
          fb: 'Tulburarea lăuntrică nerezolvată se revarsă inevitabil asupra celor mai apropiați.',
          quote: 'Sf. Grigorie de Nyssa: Întâi potolește lupta din tine însuți.'
        },
        {
          text: 'Încerci să îți ignori starea distrăgându-te ore în șir pe telefon, fără să rezolvi cauza.',
          delta: 8, level: 'mid',
          fb: 'Distragerea amână problema, dar adevărata odihnă vine din împăcarea cu propria conștiință.',
          quote: 'Sf. Arsenie de la Prislop: „Omul cu conștiința curată suferă, dar pacea sufletului său este netulburată.”'
        }
      ]
    },
    {
      kind: 'quiz',
      kindLabel: 'Întrebare 1 / 3',
      kicker: 'Etapa 4 / 6',
      prompt: 'Care este făgăduința Mântuitorului din Fericirea a VII-a (Matei 5, 9) pentru făcătorii de pace?',
      choices: [
        { text: '„...că aceia fiii lui Dumnezeu se vor chema.”', delta: 14, level: 'best', fb: 'Exact! După Sf. Ioan Gură de Aur, ei poartă acest nume fiindcă continuă lucrarea de împăcare a Fiului lui Dumnezeu.', quote: 'Matei 5, 9' },
        { text: '„...că aceia vor moșteni pământul.”', delta: 0, level: 'low', fb: 'Aceasta este făgăduința din Fericirea a III-a (Matei 5, 5). Pentru făcătorii de pace: „fiii lui Dumnezeu se vor chema”.', quote: 'Matei 5, 9' },
        { text: '„...că aceia se vor mângâia.”', delta: 0, level: 'low', fb: 'Aceasta aparține Fericirii a II-a (Matei 5, 4). Făcătorii de pace „fiii lui Dumnezeu se vor chema”.', quote: 'Matei 5, 9' }
      ]
    },
    {
      kind: 'quiz',
      kindLabel: 'Întrebare 2 / 3',
      kicker: 'Etapa 5 / 6',
      prompt: 'Care sunt cele trei planuri inseparabile ale păcii creștine explicate de Sfântul Cuvios Cleopa de la Sihăstria?',
      choices: [
        { text: 'Pacea cu istoria, pacea cu știința și pacea cu arta.', delta: 0, level: 'low', fb: 'Sfântul Cleopa vorbește despre trei dimensiuni personale: cu Dumnezeu, cu sine și cu aproapele.', quote: 'Sfântul Cuvios Cleopa de la Sihăstria' },
        { text: 'Pacea cu Dumnezeu, pacea cu sine (cu propria conștiință) și pacea cu aproapele.', delta: 13, level: 'best', fb: 'Corect! Cele trei trepte se susțin reciproc și dau coerență vieții creștine.', quote: 'Sfântul Cuvios Cleopa de la Sihăstria' },
        { text: 'Pacea cuvintelor, pacea tăcerii și pacea izolării.', delta: 0, level: 'low', fb: 'Nu izolare, ci comuniune: pacea cu Dumnezeu, pacea cu propria conștiință și pacea cu aproapele.', quote: 'Sfântul Cuvios Cleopa de la Sihăstria' }
      ]
    },
    {
      kind: 'quiz',
      kindLabel: 'Întrebare 3 / 3',
      kicker: 'Etapa 6 / 6',
      prompt: 'Cum îi numește Sfântul Preot Mucenic Ilarion Felea (canonizat 2024-2025) pe creștini în lucrarea „Spre Tabor”?',
      choices: [
        { text: '„Simpli privitori liniștiți ai lumii.”', delta: 0, level: 'low', fb: 'Din contră, Sfântul Ilarion Felea evidențiază dimensiunea activă și curajoasă a păcii creștine.', quote: 'Pr. Prof. Ilarion V. Felea, Spre Tabor' },
        { text: '„Făcătorii de pace în lume, ucenicii și ostașii lui Hristos.”', delta: 13, level: 'best', fb: 'Excelent! Pacea creștină este o misiune curajoasă, nu lipsă de implicare.', quote: 'Pr. Prof. Ilarion V. Felea, Spre Tabor' },
        { text: '„Călători solitari fără legătură cu cetatea.”', delta: 0, level: 'low', fb: 'Creștinul lucrează pacea chiar în mijlocul lumii, ca ucenic al lui Hristos.', quote: 'Pr. Prof. Ilarion V. Felea, Spre Tabor' }
      ]
    }
  ];

  const diplomaMottos = [
    {
      label: 'Matei 5, 9',
      text: '„Fericiți făcătorii de pace, că aceia fiii lui Dumnezeu se vor chema.”'
    },
    {
      label: 'Sf. Serafim de Sarov',
      text: '„Dobândește pacea lăuntrică și mii de oameni din jurul tău se vor mântui.”'
    },
    {
      label: 'Sf. Arsenie de la Prislop',
      text: '„Omul cu conștiința curată are pacea sufletului netulburată.”'
    }
  ];

  const atelierMain = document.getElementById('atelierMain');
  const gaugeArc = document.getElementById('gaugeArc');
  const gaugeVal = document.getElementById('gaugeVal');
  const gaugeDelta = document.getElementById('gaugeDelta');
  const gaugeWave = document.getElementById('gaugeWave');
  const gaugeMood = document.getElementById('gaugeMood');
  const stageDotsDilema = document.getElementById('stageDotsDilema');
  const stageDotsQuiz = document.getElementById('stageDotsQuiz');

  const GAUGE_CIRC = 2 * Math.PI * 78;
  gaugeArc.style.strokeDasharray = GAUGE_CIRC;
  gaugeArc.style.strokeDashoffset = GAUGE_CIRC;

  let stepIdx = 0;
  let harmonyScore = 0;
  let displayedScore = 0;
  let quizCorrect = 0;
  let selectedMottoIdx = 0;
  let deltaTimer = null;

  function celebrateBurst() {
    if (prefersReducedMotion) return;
    for (let i = 0; i < 36; i++) {
      const p = document.createElement('div');
      const size = 5 + Math.random() * 4;
      const isGold = i % 2 === 0;
      p.style.cssText = `position:fixed;left:${38 + Math.random() * 24}vw;top:58vh;width:${size}px;height:${size}px;border-radius:50%;background:${isGold ? '#E5C16E' : '#6EC9AD'};box-shadow:0 0 12px ${isGold ? '#E5C16E' : '#6EC9AD'};pointer-events:none;z-index:2600;`;
      document.body.appendChild(p);
      const dx = (Math.random() - 0.5) * 380;
      const dy = -(130 + Math.random() * 270);
      const dur = 1100 + Math.random() * 650;

      if (hasGSAP) {
        gsap.to(p, {
          x: dx, y: dy, opacity: 0, scale: 0.4, duration: dur / 1000, ease: 'power3.out',
          onComplete: () => p.remove()
        });
      } else if (p.animate) {
        const anim = p.animate([
          { transform: 'translate3d(0,0,0) scale(1)', opacity: 1 },
          { transform: `translate3d(${dx}px,${dy}px,0) scale(0.35)`, opacity: 0 }
        ], { duration: dur, easing: 'cubic-bezier(0.16, 1, 0.3, 1)', fill: 'forwards' });
        anim.onfinish = () => p.remove();
      } else {
        setTimeout(() => p.remove(), 600);
      }
    }
  }

  function animateGaugeNumber(target) {
    const start = displayedScore;
    const diff = target - start;
    if (diff === 0 || prefersReducedMotion) {
      displayedScore = target;
      gaugeVal.textContent = target + '%';
      return;
    }
    const startTime = performance.now();
    const duration = 560;
    function tick(now) {
      const p = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      displayedScore = Math.round(start + diff * eased);
      gaugeVal.textContent = displayedScore + '%';
      if (p < 1) requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  }

  function popDelta(delta) {
    if (delta <= 0) return;
    if (gaugeDelta) {
      gaugeDelta.textContent = `+${delta}%`;
      gaugeDelta.classList.remove('is-pop');
      void gaugeDelta.offsetWidth;
      gaugeDelta.classList.add('is-pop');
      clearTimeout(deltaTimer);
      deltaTimer = setTimeout(() => gaugeDelta.classList.remove('is-pop'), 1200);
    }
    if (gaugeWave && !prefersReducedMotion) {
      gaugeWave.classList.remove('is-rippling');
      void gaugeWave.offsetWidth;
      gaugeWave.classList.add('is-rippling');
    }
  }

  function updateGauge(delta = 0, justCompletedIdx = -1) {
    const clamped = Math.min(100, Math.max(0, harmonyScore));
    gaugeArc.style.strokeDashoffset = GAUGE_CIRC * (1 - clamped / 100);
    animateGaugeNumber(clamped);
    if (delta > 0) popDelta(delta);

    if (gaugeMood) {
      if (stepIdx === 0 && clamped === 0) gaugeMood.textContent = 'La început de drum';
      else if (clamped >= 85) gaugeMood.textContent = 'Făcător de pace desăvârșit';
      else if (clamped >= 55) gaugeMood.textContent = 'Inimă deschisă spre armonie';
      else if (clamped >= 20) gaugeMood.textContent = 'Lumină în creștere';
      else gaugeMood.textContent = 'Pași de reflecție';
    }

    const renderGroup = (start, end) => {
      let html = '';
      for (let i = start; i < end; i++) {
        const cls = i < stepIdx
          ? (i === justCompletedIdx ? 'done just-done' : 'done')
          : (i === stepIdx ? 'current' : '');
        html += `<span class="stage-dot ${cls}"></span>`;
      }
      return html;
    };
    if (stageDotsDilema) stageDotsDilema.innerHTML = renderGroup(0, 3);
    if (stageDotsQuiz) stageDotsQuiz.innerHTML = renderGroup(3, 6);
  }

  function renderAtelierStep(animate = true, justCompletedIdx = -1) {
    updateGauge(0, justCompletedIdx);
    if (stepIdx >= atelierSteps.length) {
      renderAtelierResult();
      return;
    }

    const step = atelierSteps[stepIdx];
    const letters = ['A', 'B', 'C'];
    const stepRatio = ((stepIdx + 1) / atelierSteps.length).toFixed(3);
    atelierMain.innerHTML = `
      <div class="atelier-progress-bar" aria-hidden="true">
        <span class="atelier-progress-fill" style="transform:scaleX(${stepRatio})"></span>
      </div>
      <div class="atelier-step-head">
        <div class="atelier-step-kicker">${step.kicker}</div>
        <span class="atelier-kind-badge">${step.kindLabel}</span>
      </div>
      <h3 class="atelier-prompt">${step.prompt}</h3>
      <div class="choice-list">
        ${step.choices.map((ch, idx) => `
          <button type="button" class="choice-btn" data-choice="${idx}">
            <span class="choice-letter">${letters[idx]}</span>
            <span>${ch.text}</span>
          </button>
        `).join('')}
      </div>
      <div id="atelierFeedback"></div>
    `;

    if (animate) {
      if (hasGSAP) {
        gsap.fromTo(atelierMain.querySelectorAll('.atelier-step-head, .atelier-prompt, .choice-btn'),
          { opacity: 0, x: 22, filter: 'blur(4px)' },
          { opacity: 1, x: 0, filter: 'blur(0px)', duration: 0.44, stagger: 0.048, ease: 'power3.out', clearProps: 'transform,opacity,filter' }
        );
      } else {
        atelierMain.classList.remove('panel-fade-in');
        void atelierMain.offsetWidth;
        atelierMain.classList.add('panel-fade-in');
      }
    }

    const btns = Array.from(atelierMain.querySelectorAll('.choice-btn'));
    btns.forEach(btn => {
      btn.addEventListener('click', () => {
        const chosenIdx = Number(btn.dataset.choice);
        const ch = step.choices[chosenIdx];

        btns.forEach((b, i) => {
          b.disabled = true;
          if (i !== chosenIdx) {
            if (step.kind === 'quiz' && step.choices[i].level === 'best' && ch.level !== 'best') {
              b.classList.add('reveal-best');
            } else {
              b.classList.add('is-dimmed');
            }
          }
        });
        btn.classList.add(`selected-${ch.level}`);

        harmonyScore += ch.delta;
        if (step.kind === 'quiz' && ch.level === 'best') quizCorrect++;
        updateGauge(ch.delta);
        playChime(ch.level === 'best' ? 659.25 : (ch.level === 'mid' ? 493.88 : 349.23), 0.25);

        const isLast = stepIdx === atelierSteps.length - 1;
        const fbWrap = document.getElementById('atelierFeedback');
        fbWrap.innerHTML = `
          <div class="feedback-box">
            <p><strong>Reflecție:</strong> ${ch.fb}</p>
            <div class="feedback-quote">${ch.quote}</div>
            <div style="margin-top:14px;">
              <button type="button" class="btn btn-primary btn-sm" id="nextStepBtn">
                ${isLast ? 'Vezi diploma →' : 'Pasul următor →'}
              </button>
            </div>
          </div>
        `;
        if (hasGSAP) {
          gsap.fromTo(fbWrap.firstElementChild,
            { opacity: 0, y: 14, scale: 0.985 },
            { opacity: 1, y: 0, scale: 1, duration: 0.42, ease: 'expo.out', clearProps: 'transform,opacity' }
          );
        }
        document.getElementById('nextStepBtn').addEventListener('click', () => {
          const completedIdx = stepIdx;
          stepIdx++;
          if (hasGSAP && !prefersReducedMotion) {
            const exiting = atelierMain.querySelectorAll('.atelier-step-head, .atelier-prompt, .choice-list, #atelierFeedback');
            gsap.to(exiting, {
              opacity: 0,
              x: -16,
              duration: 0.16,
              ease: 'power2.in',
              onComplete: () => renderAtelierStep(true, completedIdx)
            });
          } else {
            renderAtelierStep(true, completedIdx);
          }
        });
      });
    });
  }

  function formatRomanianDate() {
    try {
      return new Intl.DateTimeFormat('ro-RO', { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());
    } catch (e) {
      return '2026';
    }
  }

  function drawDiplomaOnCanvas(canvas, name, rank, score, quizOk, mottoText) {
    const W = canvas.width;
    const s = W / 1200;
    const ctx = canvas.getContext('2d');
    ctx.save();
    ctx.scale(s, s);

    const bgGrad = ctx.createLinearGradient(0, 0, 1200, 800);
    bgGrad.addColorStop(0, '#FCF8F0');
    bgGrad.addColorStop(0.5, '#F6EFE0');
    bgGrad.addColorStop(1, '#E8DCC6');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 1200, 800);

    const aura = ctx.createRadialGradient(600, 380, 40, 600, 380, 480);
    aura.addColorStop(0, 'rgba(218, 178, 93, 0.14)');
    aura.addColorStop(1, 'rgba(218, 178, 93, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, 1200, 800);

    ctx.save();
    ctx.strokeStyle = 'rgba(184, 141, 62, 0.13)';
    ctx.lineWidth = 1.4;
    [155, 210, 268].forEach((r, idx) => {
      ctx.beginPath();
      if (idx === 1) ctx.setLineDash([6, 8]); else ctx.setLineDash([]);
      ctx.arc(600, 390, r, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.restore();

    ctx.strokeStyle = '#0E1F20';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(26, 26, 1148, 748);

    ctx.strokeStyle = '#B88D3E';
    ctx.lineWidth = 4.5;
    ctx.strokeRect(38, 38, 1124, 724);

    ctx.strokeStyle = 'rgba(184, 141, 62, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(52, 52, 1096, 696);

    const corners = [[52, 52, 1, 1], [1148, 52, -1, 1], [52, 748, 1, -1], [1148, 748, -1, -1]];
    ctx.strokeStyle = '#B88D3E';
    ctx.lineWidth = 2.4;
    corners.forEach(([cx, cy, dx, dy]) => {
      ctx.beginPath();
      ctx.moveTo(cx + dx * 8, cy + dy * 38);
      ctx.lineTo(cx + dx * 8, cy + dy * 8);
      ctx.lineTo(cx + dx * 38, cy + dy * 8);
      ctx.stroke();

      ctx.fillStyle = '#B88D3E';
      ctx.beginPath();
      ctx.arc(cx + dx * 20, cy + dy * 20, 3.2, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#0E1F20';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(350, 84, 500, 42, 21);
    else ctx.fillRect(350, 84, 500, 42);
    ctx.fill();
    ctx.strokeStyle = '#DFB968';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = '#F2D48E';
    ctx.font = 'bold 15px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FERICIREA A VII-A   •   EVANGHELIA DUPĂ MATEI 5, 9', 600, 110);

    ctx.fillStyle = '#151E1C';
    ctx.font = 'bold 56px "CG-Soft", "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Diplomă de făcător de pace', 600, 204);

    ctx.strokeStyle = '#B88D3E';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(410, 224); ctx.lineTo(578, 224); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(622, 224); ctx.lineTo(790, 224); ctx.stroke();
    ctx.fillStyle = '#B88D3E';
    ctx.font = '18px Georgia, serif';
    ctx.fillText('✦', 600, 230);

    ctx.fillStyle = '#46544F';
    ctx.font = 'italic 23px "CG-Soft", "Cormorant Garamond", Georgia, serif';
    ctx.fillText('Se acordă cu aleasă prețuire lui', 600, 276);

    const displayName = (name || '').trim() || 'Participant la Atelierul păcii';
    ctx.fillStyle = '#1B4A41';
    const nameSize = displayName.length > 30 ? 38 : 48;
    ctx.font = `bold ${nameSize}px "CG-Soft", "Cormorant Garamond", Georgia, serif`;
    ctx.fillText(displayName, 600, 342);

    ctx.strokeStyle = '#B88D3E';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(310, 364); ctx.lineTo(890, 364); ctx.stroke();

    ctx.fillStyle = '#8D651D';
    ctx.font = 'bold 24px "PJS-Soft", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Distincție: ${rank}`, 600, 418);

    ctx.fillStyle = '#46544F';
    ctx.font = '600 19px "PJS-Soft", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Armonie: ${score}%   •   Întrebări: ${quizOk} / 3`, 600, 456);

    ctx.fillStyle = '#151E1C';
    ctx.font = 'italic 25px "CG-Soft", "Cormorant Garamond", Georgia, serif';
    ctx.fillText(mottoText, 600, 540, 960);

    const sealX = 1015, sealY = 635;
    ctx.save();
    ctx.fillStyle = '#0E1F20';
    ctx.beginPath();
    ctx.arc(sealX, sealY, 54, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#DFB968';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.setLineDash([4, 4]);
    ctx.arc(sealX, sealY, 45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#F2D48E';
    ctx.font = 'bold 26px "JetBrains Mono", monospace';
    ctx.fillText(`${score}%`, sealX, sealY + 4);
    ctx.fillStyle = '#C7D4D0';
    ctx.font = '600 10px "PJS-Soft", "Plus Jakarta Sans", sans-serif';
    ctx.fillText('ARMONIE', sealX, sealY + 23);
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = '#46544F';
    ctx.font = '600 15px "PJS-Soft", "Plus Jakarta Sans", sans-serif';
    ctx.fillText(`Data: ${formatRomanianDate()}`, 96, 650);
    ctx.fillStyle = '#6A7671';
    ctx.font = '14px "PJS-Soft", "Plus Jakarta Sans", sans-serif';
    ctx.fillText('„Fericiți făcătorii de pace” (Matei 5, 9)', 96, 678);
    ctx.fillText('Popovici Tudor-Constantin • Liceul Teoretic „George Moroianu”, Săcele', 96, 700);

    ctx.restore();
  }

  function renderAtelierResult() {
    celebrateBurst();
    playChime(783.99, 0.35);
    const clamped = Math.min(100, harmonyScore);
    const rank = clamped >= 85 ? 'Făcător de pace desăvârșit' : (clamped >= 55 ? 'Căutător al păcii' : 'Ucenic pe calea păcii');

    atelierMain.innerHTML = `
      <div class="atelier-progress-bar" aria-hidden="true">
        <span class="atelier-progress-fill" style="transform:scaleX(1)"></span>
      </div>
      <div class="atelier-step-head">
        <div class="atelier-step-kicker">Sfârșitul atelierului</div>
        <span class="atelier-kind-badge">${rank}</span>
      </div>
      <h3 class="atelier-prompt" style="margin-bottom:14px;">Diploma ta de făcător de pace</h3>
      <div class="result-stats">
        <span class="result-pill">Armonie: <strong>${clamped}%</strong></span>
        <span class="result-pill">Întrebări: <strong>${quizCorrect} / 3</strong></span>
      </div>

      <div class="verse-chips-label" style="margin-top:6px;">Alegeți motto-ul pentru diplomă:</div>
      <div class="motto-picker" id="mottoPicker">
        ${diplomaMottos.map((m, i) => `<button type="button" class="motto-chip ${i === selectedMottoIdx ? 'active' : ''}" data-motto="${i}">${m.label}</button>`).join('')}
      </div>

      <div class="diploma-preview-wrap">
        <canvas id="diplomaPreviewCanvas" width="1200" height="800" aria-label="Diploma de făcător de pace"></canvas>
      </div>

      <div class="diploma-controls">
        <input type="text" id="diplomaName" class="name-input" placeholder="Numele tău (opțional)" maxlength="46">
        <button type="button" class="btn btn-primary btn-sm" id="downloadDiplomaBtn">Descarcă diploma</button>
        <button type="button" class="btn btn-secondary btn-sm" id="restartAtelierBtn">Încearcă din nou</button>
      </div>
    `;

    const previewCanvas = document.getElementById('diplomaPreviewCanvas');
    const nameInput = document.getElementById('diplomaName');
    const updatePreview = () => {
      drawDiplomaOnCanvas(
        previewCanvas,
        nameInput.value,
        rank,
        clamped,
        quizCorrect,
        diplomaMottos[selectedMottoIdx].text
      );
    };
    updatePreview();

    nameInput.addEventListener('input', updatePreview);

    const diplomaWrap = atelierMain.querySelector('.diploma-preview-wrap');
    document.querySelectorAll('#mottoPicker .motto-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        selectedMottoIdx = Number(btn.dataset.motto);
        document.querySelectorAll('#mottoPicker .motto-chip').forEach((b, i) => b.classList.toggle('active', i === selectedMottoIdx));
        updatePreview();
        if (diplomaWrap && !prefersReducedMotion) {
          diplomaWrap.classList.remove('is-flashing');
          void diplomaWrap.offsetWidth;
          diplomaWrap.classList.add('is-flashing');
        }
      });
    });

    document.getElementById('downloadDiplomaBtn').addEventListener('click', () => {
      const hdCanvas = document.createElement('canvas');
      hdCanvas.width = 1600;
      hdCanvas.height = 1066;
      drawDiplomaOnCanvas(
        hdCanvas,
        nameInput.value,
        rank,
        clamped,
        quizCorrect,
        diplomaMottos[selectedMottoIdx].text
      );
      const a = document.createElement('a');
      a.download = 'Diploma_facator_de_pace.png';
      a.href = hdCanvas.toDataURL('image/png');
      a.click();
      playChime(880, 0.24);
      showToast('Diploma a fost salvată');
    });

    document.getElementById('restartAtelierBtn').addEventListener('click', () => {
      stepIdx = 0;
      harmonyScore = 0;
      displayedScore = 0;
      quizCorrect = 0;
      renderAtelierStep(true);
    });
  }

  renderAtelierStep(false);
})();
