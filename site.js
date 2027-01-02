(() => {
  'use strict';

  const $ = (sel, root = document) => root.querySelector(sel);
  const one = selector => document.querySelector(selector);

  /* ==================== SITE LANGUAGE (STATIC PER-URL, NO AUTO-SWITCH) ==================== */
  const siteLang = (document.documentElement.lang || 'ru').toLowerCase().startsWith('en') ? 'en' : 'ru';
  try {
    const qLang = new URLSearchParams(location.search).get('lang');
    if (qLang === 'en' && siteLang === 'ru' && (location.pathname === '/' || location.pathname === '/index.html')) {
      location.replace('/en/' + location.hash);
      return;
    }
    if (qLang === 'ru' && siteLang === 'en' && /^\/en(\/|$)/.test(location.pathname)) {
      const target = location.pathname.replace(/^\/en/, '') || '/';
      location.replace(target + location.hash);
      return;
    }
  } catch (_) {}
  const menu = one('.toggle');
  const links = one('#links');
  const narrow = matchMedia('(max-width: 900px)');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function showMenu(open) {
    if (!menu || !links) return;
    const isOpen = narrow.matches && open;
    links.hidden = false;
    links.inert = narrow.matches && !isOpen;
    menu.setAttribute('aria-expanded', String(isOpen));
    document.body.classList.toggle('menu-open', isOpen);
  }

  if (menu && links) {
    menu.hidden = false;
    showMenu(false);
    menu.onclick = () => {
      const next = menu.getAttribute('aria-expanded') !== 'true';
      showMenu(next);
      if (next) links.querySelector('a')?.focus({ preventScroll: true });
    };
    document.addEventListener('focusin', e => {
      if (menu.getAttribute('aria-expanded') === 'true' && !links.contains(e.target) && !menu.contains(e.target)) {
        showMenu(false);
      }
    });
    narrow.addEventListener('change', () => showMenu(false));
    document.addEventListener('click', e => {
      if (menu.getAttribute('aria-expanded') === 'true' && !menu.contains(e.target)) {
        showMenu(false);
      }
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
        showMenu(false);
        menu.focus();
      }
    });
  }

  // Highlight the current section in the sticky header navigation.
  if (links && 'IntersectionObserver' in window) {
    const navAnchors = [...links.querySelectorAll('a[href^="#"]')];
    const sectionMap = new Map();
    for (const a of navAnchors) {
      const target = document.querySelector(a.getAttribute('href'));
      if (target) sectionMap.set(target, a);
    }
    const setCurrentNav = activeLink => {
      for (const a of navAnchors) {
        if (a === activeLink) a.setAttribute('aria-current', 'location');
        else a.removeAttribute('aria-current');
      }
    };
    const visible = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      if (!visible.size) {
        setCurrentNav(null);
        return;
      }
      let best = null;
      let bestTop = Infinity;
      for (const el of visible) {
        const top = Math.abs(el.getBoundingClientRect().top - 96);
        if (top < bestTop) { bestTop = top; best = el; }
      }
      setCurrentNav(best ? sectionMap.get(best) : null);
    }, { rootMargin: '-80px 0px -55% 0px', threshold: 0.05 });
    for (const sec of sectionMap.keys()) observer.observe(sec);
  }

  // Offset the crests so the signal twists as it passes behind the phone.
  const wave = one('.wave');
  if (wave) {
    for (let i = 0; i <= 64; i++) {
      const t = i / 64;
      const line = document.createElementNS(wave.namespaceURI, 'path');
      const point = (x, y) => x.toFixed(1) + ' ' + y.toFixed(1);
      line.setAttribute('d', [
        'M0 365',
        'C', point(130, 345 + 60 * t), point(156, 128 + 290 * t), point(248, 249 + 44 * t),
        'S', point(365, 529 - 530 * t), point(498, 240 - 90 * t),
        'S', point(642, -50 + 494 * t), point(728, 145 + 76 * t),
        'S', point(828, 400 - 436 * t), point(960, 100 + 45 * t)
      ].join(' '));
      line.setAttribute('opacity', (0.26 + 0.62 * Math.pow(Math.cos(t * Math.PI), 4)).toFixed(2));
      wave.append(line);
    }
  }

  const dialogState = new WeakMap();

  function canScrollInsideDialog(el, dlg, deltaY) {
    while (el && el !== document.body) {
      const oy = getComputedStyle(el).overflowY;
      if ((oy === 'auto' || oy === 'scroll') && el.scrollHeight > el.clientHeight + 1) {
        if (deltaY === 0) return true;
        if (deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
        if (deltaY < 0 && el.scrollTop > 0) return true;
      }
      if (el === dlg) break;
      el = el.parentElement;
    }
    return false;
  }

  function attachDialogScrollGuard(dlg) {
    if (!dlg || dlg.dataset.scrollGuarded) return;
    dlg.dataset.scrollGuarded = '1';
    let startX = 0;
    let startY = 0;
    let lastY = 0;
    dlg.addEventListener('touchstart', e => {
      if (e.touches.length !== 1) return;
      startX = e.touches[0].clientX;
      startY = lastY = e.touches[0].clientY;
    }, { passive: true });
    dlg.addEventListener('touchmove', e => {
      if (!dlg.open || e.touches.length !== 1) return;
      const t = e.target;
      if (t && t.closest && t.closest('input[type="range"], [data-wheel-box]')) return;
      const curX = e.touches[0].clientX;
      const curY = e.touches[0].clientY;
      const dy = lastY - curY;
      const dx = Math.abs(curX - startX);
      const totalDy = Math.abs(curY - startY);
      lastY = curY;
      if (dx > totalDy && t && t.closest && t.closest('.vt-chips')) return;
      if (t === dlg || !canScrollInsideDialog(t, dlg, dy)) {
        e.preventDefault();
      }
    }, { passive: false });
    dlg.addEventListener('wheel', e => {
      if (!dlg.open) return;
      if (e.target === dlg || !canScrollInsideDialog(e.target, dlg, e.deltaY)) {
        e.preventDefault();
      }
    }, { passive: false });
  }

  function cancelDialogAnim(dlg) {
    const st = dialogState.get(dlg);
    if (!st) return;
    if (st.raf1) cancelAnimationFrame(st.raf1);
    if (st.raf2) cancelAnimationFrame(st.raf2);
    if (st.timer) clearTimeout(st.timer);
    if (st.onEnd) dlg.removeEventListener('transitionend', st.onEnd);
    dialogState.delete(dlg);
  }

  function openModalDialog(dlg) {
    cancelDialogAnim(dlg);
    dlg.classList.remove('is-open', 'is-closing');
    if (!dlg.open) dlg.showModal();
    dlg.focus({ preventScroll: true });
    if (reducedMotion.matches) {
      dlg.classList.add('is-open');
      return;
    }
    const st = {};
    dialogState.set(dlg, st);
    st.raf1 = requestAnimationFrame(() => {
      st.raf1 = 0;
      st.raf2 = requestAnimationFrame(() => {
        st.raf2 = 0;
        if (dlg.open) dlg.classList.add('is-open');
      });
    });
  }

  function closeModalDialog(dlg, onAfterClose, immediate = false) {
    if (!dlg || !dlg.open) {
      onAfterClose?.();
      return;
    }
    cancelDialogAnim(dlg);
    const finish = () => {
      cancelDialogAnim(dlg);
      dlg.classList.remove('is-open', 'is-closing');
      if (dlg.open) dlg.close();
      onAfterClose?.();
    };
    if (immediate || reducedMotion.matches) {
      finish();
      return;
    }
    dlg.classList.remove('is-open');
    dlg.classList.add('is-closing');
    const st = {};
    st.onEnd = e => {
      if (e.target === dlg && e.propertyName === 'opacity') finish();
    };
    dlg.addEventListener('transitionend', st.onEnd);
    st.timer = setTimeout(finish, 210);
    dialogState.set(dlg, st);
  }

  const modal = one('#modal');
  const content = one('.content');
  let returnTo;
  let skipReturnFocus = false;

  function closeFeatureModal(immediate = false) {
    if (!modal.open) return;
    if (!immediate && modal.classList.contains('is-closing')) return;
    closeModalDialog(modal, null, immediate);
  }

  function openDialog(link) {
    returnTo = narrow.matches && links?.contains(link) ? menu : link;
    const article = document.querySelector(link.hash);
    if (!article) return;
    modal.setAttribute('aria-label', article.querySelector('h2').textContent);
    const copy = article.cloneNode(true);
    copy.removeAttribute('id');
    content.replaceChildren(copy);
    openModalDialog(modal);
    modal.scrollTop = 0;
  }

  if (modal && typeof modal.showModal === 'function') {
    attachDialogScrollGuard(modal);
    for (const link of document.querySelectorAll('.info')) {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', e => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        openDialog(link);
      });
    }
    modal.querySelector('form')?.addEventListener('submit', e => {
      e.preventDefault();
      closeFeatureModal();
    });
    modal.addEventListener('cancel', e => {
      e.preventDefault();
      closeFeatureModal();
    });
    const outside = target => target === modal || target === content;
    let pressedOutside = false;
    modal.addEventListener('pointerdown', e => { pressedOutside = outside(e.target); });
    modal.addEventListener('click', e => {
      if (pressedOutside && outside(e.target)) closeFeatureModal();
      pressedOutside = false;
    });
    modal.addEventListener('close', () => {
      if (modal.open) return;
      modal.classList.remove('is-open', 'is-closing');
      content.replaceChildren();
      if (!skipReturnFocus) returnTo?.focus({ preventScroll: true });
      skipReturnFocus = false;
    });
  }

  // Smooth open/close height animation for FAQ <details> accordions.
  document.querySelectorAll('#faq details').forEach(det => {
    const sum = det.querySelector('summary');
    const body = det.querySelector('p');
    if (!sum || !body || typeof det.animate !== 'function') return;
    let anim = null;
    let bodyAnim = null;
    let closing = false;
    let opening = false;

    const finishAnim = isOpen => {
      anim = null;
      bodyAnim = null;
      opening = false;
      closing = false;
      det.open = isOpen;
      det.classList.remove('is-animating', 'is-closing');
      det.style.height = '';
    };

    sum.addEventListener('click', e => {
      if (reducedMotion.matches) return;
      e.preventDefault();
      if (anim) { anim.cancel(); anim = null; }
      if (bodyAnim) { bodyAnim.cancel(); bodyAnim = null; }

      if (!det.open || closing) {
        closing = false;
        opening = true;
        det.classList.remove('is-closing');
        const startH = `${det.offsetHeight}px`;
        det.open = true;
        const endH = `${det.offsetHeight}px`;
        det.classList.add('is-animating');
        det.style.height = startH;
        anim = det.animate({ height: [startH, endH] }, { duration: 240, easing: 'cubic-bezier(.16, 1, .3, 1)' });
        bodyAnim = body.animate(
          [{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }],
          { duration: 220, easing: 'ease-out' }
        );
        anim.onfinish = () => finishAnim(true);
      } else if (det.open || opening) {
        opening = false;
        closing = true;
        det.classList.add('is-animating', 'is-closing');
        const startH = `${det.offsetHeight}px`;
        const endH = `${sum.offsetHeight}px`;
        anim = det.animate({ height: [startH, endH] }, { duration: 200, easing: 'cubic-bezier(.4, 0, .2, 1)' });
        bodyAnim = body.animate(
          [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-3px)' }],
          { duration: 150, easing: 'ease-in' }
        );
        anim.onfinish = () => finishAnim(false);
      }
    });
  });

  /* ==================== DEMO PLAYER & GENERATOR ==================== */
  class DemoAudio {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.bass = null;
      this.treble = null;
      this.delay = null;
      this.delayGain = null;
      this.timer = null;
      this.activeNodes = [];
      this.mode = null;
      this.media = null;
    }

    ensureContext() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      if (!this.ctx) {
        this.ctx = new AC();
        this.bass = this.ctx.createBiquadFilter();
        this.bass.type = 'lowshelf';
        this.bass.frequency.value = 180;

        this.treble = this.ctx.createBiquadFilter();
        this.treble.type = 'highshelf';
        this.treble.frequency.value = 2600;

        this.delay = this.ctx.createDelay(1.2);
        this.delay.delayTime.value = 0.1;
        this.delayGain = this.ctx.createGain();
        this.delayGain.gain.value = 0;

        this.master = this.ctx.createGain();
        this.master.gain.value = 0.14;

        this.bass.connect(this.treble);
        this.treble.connect(this.master);
        this.treble.connect(this.delay);
        this.delay.connect(this.delayGain);
        this.delayGain.connect(this.master);
        this.master.connect(this.ctx.destination);
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    applyEq(eq) {
      if (this.media && this.mode === 'track') {
        this.media.playbackRate = eq.enabled ? eq.speed : 1;
      }
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      if (!eq.enabled) {
        this.bass.gain.setTargetAtTime(0, now, 0.03);
        this.treble.gain.setTargetAtTime(0, now, 0.03);
        this.delayGain.gain.setTargetAtTime(0, now, 0.03);
        this.master.gain.setTargetAtTime(0.14, now, 0.03);
        return;
      }
      const bassDb = Math.round((eq.bassPct / 100) * 15);
      const trebleDb = Math.round((eq.treblePct / 100) * 15);
      this.bass.gain.setTargetAtTime(bassDb, now, 0.03);
      this.treble.gain.setTargetAtTime(trebleDb, now, 0.03);
      const boost = 1 + Math.min(1.6, (eq.overboost / 500) * 1.4);
      this.master.gain.setTargetAtTime(0.14 * boost, now, 0.03);
      if (eq.echoMs > 0) {
        this.delay.delayTime.setTargetAtTime(eq.echoMs / 1000, now, 0.03);
        this.delayGain.gain.setTargetAtTime(0.45, now, 0.03);
      } else {
        this.delayGain.gain.setTargetAtTime(0, now, 0.03);
      }
    }

    stop() {
      if (this.media) {
        const old = this.media;
        this.media = null;
        old.pause();
        old.removeAttribute('src');
        old.load();
      }
      if (this.timer) {
        clearTimeout(this.timer);
        clearInterval(this.timer);
        this.timer = null;
      }
      for (const n of this.activeNodes) {
        try { n.stop?.(); } catch (_) {}
        try { n.disconnect?.(); } catch (_) {}
      }
      this.activeNodes = [];
      this.mode = null;
    }

    createNoiseBuffer(ctx, sec = 1.5) {
      const len = Math.floor(ctx.sampleRate * sec);
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      return buf;
    }

    playPulse(gen, eq, durSec) {
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.applyEq(eq);
      const now = ctx.currentTime;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.001, now);
      env.gain.linearRampToValueAtTime(0.85, now + Math.min(0.025, durSec * 0.25));
      env.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.05, durSec));
      env.connect(this.bass);

      if (gen.signal === 'noise') {
        const src = ctx.createBufferSource();
        src.buffer = this.createNoiseBuffer(ctx, Math.max(0.4, durSec + 0.1));
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 900;
        src.connect(filter);
        filter.connect(env);
        src.start(now);
        src.stop(now + durSec + 0.05);
      } else {
        const osc = ctx.createOscillator();
        const speed = eq.enabled ? eq.speed : 1;
        const semiOffset = gen.motion > 0 ? (Math.random() * 2 - 1) * gen.motion : 0;
        const freq = Math.max(20, gen.hz * Math.pow(2, semiOffset / 12) * speed);
        osc.type = gen.signal === 'sub' ? 'sine' : gen.signal === 'low' ? 'triangle' : 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.connect(env);
        osc.start(now);
        osc.stop(now + durSec + 0.05);
      }
    }

    startGenerator(getGen, getEq) {
      this.stop();
      const ctx = this.ensureContext();
      if (!ctx) return;
      this.mode = 'generator';
      const gen = getGen();
      this.applyEq(getEq());

      if (gen.rhythm === 'continuous') {
        const now = ctx.currentTime;
        const env = ctx.createGain();
        env.gain.setValueAtTime(0.001, now);
        env.gain.linearRampToValueAtTime(0.65, now + 0.08);
        env.connect(this.bass);
        if (gen.signal === 'noise') {
          const src = ctx.createBufferSource();
          src.buffer = this.createNoiseBuffer(ctx, 2);
          src.loop = true;
          const lp = ctx.createBiquadFilter();
          lp.type = 'lowpass';
          lp.frequency.value = 1800;
          src.connect(lp);
          lp.connect(env);
          src.start(now);
          this.activeNodes.push(src, lp, env);
        } else {
          const osc = ctx.createOscillator();
          const eq = getEq();
          osc.type = gen.signal === 'sub' ? 'sine' : gen.signal === 'low' ? 'triangle' : 'sine';
          osc.frequency.value = gen.hz * (eq.enabled ? eq.speed : 1);
          osc.connect(env);
          osc.start(now);
          this.activeNodes.push(osc, env);
        }
        return;
      }

      const tick = () => {
        if (this.mode !== 'generator') return;
        const g = getGen();
        const eq = getEq();
        const speed = eq.enabled ? eq.speed : 1;
        let gapMs;
        if (g.rhythm === 'random') {
          gapMs = (g.minGapMs + Math.random() * Math.max(50, g.maxGapMs - g.minGapMs)) / speed;
        } else {
          gapMs = (60000 / Math.max(30, g.bpm)) / speed;
        }
        const durSec = Math.max(0.06, (gapMs / 1000) * (g.length / 100));
        this.playPulse(g, eq, durSec);
        this.timer = setTimeout(tick, Math.max(90, gapMs));
      };
      tick();
    }

    playFile(track, preview = false) {
      this.stop();
      const media = new Audio();
      this.media = media;
      this.mode = preview ? 'preview' : 'track';
      // GitHub Releases doesn't grant CORS. Routing those streams through
      // createMediaElementSource would silence them in the browser.
      if (!preview && track.source !== 'catalog' && this.ensureContext()) {
        const source = this.ctx.createMediaElementSource(media);
        source.connect(this.bass);
        this.activeNodes.push(source);
      } else {
        media.volume = preview ? 0.35 : 0.22;
      }
      media.src = track.url;
      if (!preview) {
        this.applyEq(state.eq);
        media.ondurationchange = () => {
          if (this.media !== media || !Number.isFinite(media.duration)) return;
          track.durationSec = media.duration;
          updateProgress(track);
        };
        media.ontimeupdate = () => {
          if (this.media !== media) return;
          state.player.positionSec = media.currentTime;
          updateProgress(track);
        };
        if (state.player.positionSec) media.currentTime = state.player.positionSec;
      }
      media.onended = () => {
        if (this.media !== media) return;
        if (preview) {
          stopPreview();
          render();
        } else if (state.player.mode === 'repeat_one') {
          media.currentTime = 0;
          this.resume();
        } else {
          playNextTrack(1, true);
        }
      };
      media.onerror = () => this.failed(media);
      this.resume();
    }

    resume() {
      const media = this.media;
      media.play().catch(error => {
        if (error.name !== 'AbortError') this.failed(media);
      });
    }

    failed(media) {
      if (this.media !== media) return;
      if (this.mode === 'preview') stopPreview();
      else {
        this.stop();
        state.player.playing = false;
        syncPlaybackTicker();
      }
      showSnackbar(tr('Не удалось воспроизвести запись. Попробуйте другой трек или звук.', 'Could not play the audio. Try another track or sound.'));
      render();
    }
  }

  const audio = new DemoAudio();

  /* ==================== OFFICIAL MATERIAL ICONS (EXACT ANDROID VECTORS) ==================== */
  const ICONS = {
    music: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 3v10.55c-.59-.34-1.27-.55-2-.55-2.21 0-4 1.79-4 4s1.79 4 4 4 4-1.79 4-4V7h4V3h-6z"/></svg>',
    graphicEq: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 18h2V6H7v12zm4 4h2V2h-2v20zm-8-8h2v-4H3v4zm12 4h2V6h-2v12zm4-8v4h2v-4h-2z"/></svg>',
    schedule: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zM12 20c-4.42 0-8-3.58-8-8s3.58-8 8-8 8 3.58 8 8-3.58 8-8 8zm.5-13H11v6l5.25 3.15.75-1.23-4.5-2.67z"/></svg>',
    equalizer: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10 20h4V4h-4v16zm-6 0h4v-8H4v8zM16 9v11h4V9h-4z"/></svg>',
    tune: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 17v2h6v-2H3zM3 5v2h10V5H3zm10 16v-2h8v-2h-8v-2h-2v6h2zM7 9v2H3v2h4v2h2V9H7zm14 4v-2H11v2h10zm-6-4h2V7h4V5h-4V3h-2v6z"/></svg>',
    speaker: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 2H7c-1.1 0-2 .9-2 2v16c0 1.1.9 1.99 2 1.99L17 22c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2zm-5 2c1.1 0 2 .9 2 2s-.9 2-2 2c-1.11 0-2-.9-2-2s.89-2 2-2zm0 16c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5zm0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>',
    hearing: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 20c-.29 0-.56-.06-.76-.15-.71-.37-1.21-.88-1.71-2.38-.51-1.56-1.47-2.29-2.39-3-.79-.61-1.61-1.24-2.32-2.53C9.29 10.98 9 9.93 9 9c0-2.8 2.2-5 5-5s5 2.2 5 5h2c0-3.93-3.07-7-7-7S7 5.07 7 9c0 1.26.38 2.65 1.07 3.9.91 1.65 1.98 2.48 2.85 3.15.81.62 1.39 1.07 1.71 2.05.6 1.82 1.37 2.84 2.73 3.55.51.23 1.07.35 1.64.35 2.21 0 4-1.79 4-4h-2c0 1.1-.9 2-2 2zM7.64 2.64 6.22 1.22C4.23 3.21 3 5.96 3 9s1.23 5.79 3.22 7.78l1.41-1.41C6.01 13.74 5 11.49 5 9s1.01-4.74 2.64-6.36zM11.5 9a2.5 2.5 0 0 0 5 0 2.5 2.5 0 0 0-5 0z"/></svg>',
    volumeUp: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>',
    speed: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m20.38 8.57-1.23 1.85a8 8 0 0 1-.22 7.58H5.07A8 8 0 0 1 15.58 6.85l1.85-1.23A10 10 0 0 0 3.35 19a2 2 0 0 0 1.72 1h13.85a2 2 0 0 0 1.74-1 10 10 0 0 0-.27-10.44zm-9.79 6.84a2 2 0 0 0 2.83 0l5.66-8.49-8.49 5.66a2 2 0 0 0 0 2.83z"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17.65 6.35A7.958 7.958 0 0 0 12 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0 1 12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 3c-1.74 0-3.41.81-4.5 2.09C10.91 3.81 9.24 3 7.5 3 4.42 3 2 5.42 2 8.5c0 3.78 3.4 6.86 8.55 11.54L12 21.35l1.45-1.32C18.6 15.36 22 12.28 22 8.5 22 5.42 19.58 3 16.5 3zm-4.4 15.55-.1.1-.1-.1C7.14 14.24 4 11.39 4 8.5 4 6.5 5.5 5 7.5 5c1.54 0 3.04.99 3.57 2.36h1.87C13.46 5.99 14.96 5 16.5 5c2 0 3.5 1.5 3.5 3.5 0 2.89-3.14 5.74-7.9 10.05z"/></svg>',
    heartFill: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m12 21.35-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>',
    save: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14c1.1 0 2-.9 2-2V7l-4-4zm-5 16c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3zm3-10H5V5h10v4z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    stop: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h12v12H6z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 6h2v12H6zm3.5 6 8.5 6V6z"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m6 18 8.5-6L6 6v12zM16 6v12h2V6h-2z"/></svg>',
    repeat: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z"/></svg>',
    repeatOne: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4zm-4-2V9h-1l-2 1v1h1.5v4H13z"/></svg>',
    info: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M11 7h2v2h-2zm0 4h2v6h-2zm1-9C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>',
    timer: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 1H9v2h6V1zm-4 13h2V8h-2v6zm8.03-6.61 1.42-1.42c-.43-.51-.9-.99-1.41-1.41l-1.42 1.42A8.962 8.962 0 0 0 12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9a8.994 8.994 0 0 0 7.03-14.61zM12 20c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 13h-6v6h-2v-6H5v-2h6V5h2v6h6v2z"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 13H5v-2h14v2z"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9 16.17 4.83 12l-1.42 1.41L9 19 21 7l-1.41-1.41z"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20v-2z"/></svg>',
    more: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z"/></svg>',
    edit: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25zM20.71 7.04a.996.996 0 0 0 0-1.41l-2.34-2.34a.996.996 0 0 0-1.41 0l-1.83 1.83 3.75 3.75 1.83-1.83z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/></svg>',
    dropDown: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m7 10 5 5 5-5z"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18 8h-1V6c0-2.76-2.24-5-5-5S7 3.24 7 6v2H6c-1.1 0-2 .9-2 2v10c0 1.1.9 2 2 2h12c1.1 0 2-.9 2-2V10c0-1.1-.9-2-2-2zm-6 9c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm3.1-9H8.9V6c0-1.71 1.39-3.1 3.1-3.1 1.71 0 3.1 1.39 3.1 3.1v2z"/></svg>',
    alarm: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="m22 5.72-4.6-3.86-1.29 1.53 4.6 3.86L22 5.72zM7.88 3.39 6.6 1.86 2 5.71l1.29 1.53 4.59-3.85zM12.5 8H11v6l4.75 2.85.75-1.23-4-2.37V8zM12 4c-4.97 0-9 4.03-9 9s4.02 9 9 9a9 9 0 0 0 0-18zm0 16c-3.87 0-7-3.13-7-7s3.13-7 7-7 7 3.13 7 7-3.13 7-7 7z"/></svg>',
    notifications: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 22c1.1 0 2-.9 2-2h-4a2 2 0 0 0 2 2zm6-6v-5c0-3.07-1.64-5.64-4.5-6.32V4c0-.83-.67-1.5-1.5-1.5s-1.5.67-1.5 1.5v.68C7.63 5.36 6 7.92 6 11v5l-2 2v1h16v-1l-2-2z"/></svg>',
    batteryAlert: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15.67 4H14V2h-4v2H8.33C7.6 4 7 4.6 7 5.33v15.33C7 21.4 7.6 22 8.33 22h7.33c.74 0 1.34-.6 1.34-1.33V5.33C17 4.6 16.4 4 15.67 4zM13 18h-2v-2h2v2zm0-4h-2V9h2v5z"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 9h-4V3H9v6H5l7 7 7-7zm-8 2V5h2v6h1.17L12 13.17 9.83 11H11zm-6 7h14v2H5z"/></svg>',
    downloadDone: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M5 18h14v2H5v-2zm4.6-2.7L5 10.7l2-1.9 2.6 2.6L17 4l2 2-9.4 9.3z"/></svg>',
    smartphone: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M17 1.01 7 1c-1.1 0-2 .9-2 2v18c0 1.1.9 2 2 2h10c1.1 0 2-.9 2-2V3c0-1.1-.9-1.99-2-1.99zM17 19H7V5h10v14z"/></svg>',
    smartDisplay: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M9.5 7.5v9l7-4.5-7-4.5zM20 4H4c-1.1 0-2 .9-2 2v12c0 1.1.9 2 2 2h16c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2zm0 14.01H4V5.99h16v12.02z"/></svg>',
    queueMusic: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M15 6H3v2h12V6zm0 4H3v2h12v-2zM3 16h8v-2H3v2zM17 6v8.18c-.31-.11-.65-.18-1-.18-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3V8h3V6h-5z"/></svg>',
    generatedPlaylist: '<svg viewBox="0 0 960 960" fill="currentColor"><path d="M200,800v-280h-80v-80h240v80h-80v280h-80ZM200,360v-200h80v200h-80ZM360,360v-80h80v-120h80v120h80v80H360ZM440,800v-360h80v360h-80ZM680,800v-120h-80v-80h240v80h-80v120h-80ZM680,520v-360h80v360h-80Z"/></svg>'
  };

  function renderPlaylistIcon(pl) {
    if (pl.isFav) return `<span class="vt-pl-ico">${ICONS.heartFill}</span>`;
    if (pl.isGenerated) return `<span class="vt-pl-ico">${ICONS.generatedPlaylist}</span>`;
    if (pl.iconPng || pl.iconUrl) {
      const src = pl.iconUrl || `/icons/${pl.iconPng}.png`;
      return `<span class="vt-pl-ico"><span class="vt-pl-png" style="-webkit-mask-image:url('${src}');mask-image:url('${src}')"></span></span>`;
    }
    return `<span class="vt-pl-ico">${ICONS.queueMusic}</span>`;
  }

  /* ==================== CONSTANTS MIRRORING KOTLIN APP ==================== */
  function demoLang() {
    return state.settings.language === 'system' ? siteLang : state.settings.language;
  }
  const isEn = () => demoLang() === 'en';
  const tr = (ru, en) => (isEn() ? en : ru);
  const labelOf = item => (isEn() && item.labelEn ? item.labelEn : item.label);

  const EQ_PRESETS = [
    { id: 'neutral', label: 'Нейтрально', labelEn: 'Neutral', bassPct: 0, treblePct: 0, overboost: 0, echoMs: 0 },
    { id: 'bass', label: 'Басы', labelEn: 'Bass', bassPct: 70, treblePct: -80, overboost: 0, echoMs: 0 },
    { id: 'treble', label: 'Высокие', labelEn: 'Highs', bassPct: -60, treblePct: 70, overboost: 0, echoMs: 0 },
    { id: 'echo', label: 'Эхо', labelEn: 'Echo', bassPct: 60, treblePct: -40, overboost: 0, echoMs: 100 }
  ];

  const SPEED_TICK_VALUES = [0.25, 0.5, 0.75, 1.0, 1.5, 2.0, 3.0, 4.0];
  function sliderFromSpeed(speed) {
    const clamped = Math.max(0.25, Math.min(4.0, speed));
    const t = (Math.log2(clamped) + 2) / 4;
    return Math.abs(t - 0.5) <= 0.02 ? 0.5 : t;
  }
  function speedFromSlider(t) {
    const clamped = Math.max(0, Math.min(1, t));
    if (Math.abs(clamped - 0.5) <= 0.025) return 1.0;
    const raw = Math.pow(4, 2 * clamped - 1);
    for (const v of SPEED_TICK_VALUES) {
      if (Math.abs(sliderFromSpeed(v) - clamped) <= 0.025) return v;
    }
    return Math.round(raw * 100) / 100;
  }

  const GEN_SIGNALS = [
    { id: 'low', label: 'Низкий тон', labelEn: 'Low tone', initHz: 100, minHz: 20, maxHz: 250, isBass: true, log: false },
    { id: 'sub', label: 'Сабвуфер', labelEn: 'Subwoofer', initHz: 40, minHz: 15, maxHz: 80, isBass: true, log: false },
    { id: 'high', label: 'Высокий тон', labelEn: 'High tone', initHz: 360, minHz: 250, maxHz: 16000, isBass: false, log: true },
    { id: 'noise', label: 'Белый шум', labelEn: 'White noise', initHz: 0, minHz: 0, maxHz: 0, isBass: false, log: false }
  ];

  const GEN_RHYTHMS = [
    { id: 'groove', label: 'Бит', labelEn: 'Beat' },
    { id: 'beats', label: 'Пульсация', labelEn: 'Pulse' },
    { id: 'hits', label: 'Удары', labelEn: 'Hits' },
    { id: 'random', label: 'Случайный', labelEn: 'Random' },
    { id: 'continuous', label: 'Непрерывный', labelEn: 'Continuous' }
  ];

  const GEN_PRESETS = [
    { id: 'pulse', label: 'Пульс', labelEn: 'Pulse', signal: 'low', hz: 52, rhythm: 'groove', bpm: 128, motion: 7, variety: 70, percussion: 75, length: 60 },
    { id: 'deep', label: 'Глубина', labelEn: 'Deep', signal: 'sub', hz: 36, rhythm: 'groove', bpm: 84, motion: 10, variety: 80, percussion: 65, length: 95 },
    { id: 'rush', label: 'Разгон', labelEn: 'Rush', signal: 'low', hz: 62, rhythm: 'groove', bpm: 148, motion: 12, variety: 95, percussion: 90, length: 50 },
    { id: 'chaos', label: 'Хаос', labelEn: 'Chaos', signal: 'sub', hz: 44, rhythm: 'random', bpm: 90, motion: 12, variety: 65, percussion: 50, length: 80, minGapMs: 70, maxGapMs: 820 },
    { id: 'drone', label: 'Гул', labelEn: 'Drone', signal: 'sub', hz: 34, rhythm: 'continuous', bpm: 90, motion: 8, variety: 65, percussion: 50, length: 75 },
    { id: 'tone', label: 'Тон', labelEn: 'Tone', signal: 'low', hz: 100, rhythm: 'continuous', bpm: 90, motion: 0, variety: 65, percussion: 50, length: 75 }
  ];

  const BUILTIN_MICROSOUNDS = [
    { id: 's3_power_on', title: 'Включение устройства', titleEn: 'Device power on', group: 'speaker' },
    { id: 'ardilla', title: 'Ardilla', group: 'speaker' },
    { id: 'astra', title: 'Astra', group: 'speaker' },
    { id: 'bubbles', title: 'Bubbles', group: 'speaker' },
    { id: 'dong', title: 'Dong', group: 'speaker' },
    { id: 'galaxy', title: 'Galaxy', group: 'speaker' },
    { id: 'marimba', title: 'Маримба', titleEn: 'Marimba', group: 'speaker' },
    { id: 'nokiapower', title: 'Nokia Power', group: 'speaker' },
    { id: 'outlook', title: 'Outlook', group: 'speaker' },
    { id: 'powerranger', title: 'Power Ranger', group: 'speaker' },
    { id: 'vivobullet', title: 'Vivo Bullet', group: 'speaker' },
    { id: 'whippl', title: 'Whippl', group: 'speaker' },
    { id: 'windows', title: 'Windows', group: 'speaker' },
    { id: 'telegram', title: 'Telegram', group: 'regular' },
    { id: 'notification', title: 'Уведомление', titleEn: 'Notification', group: 'regular' },
    { id: 'notification_2', title: 'Notification', group: 'speaker' },
    { id: 'notification_3', title: 'Hello', group: 'speaker' },
    { id: 'bluetooth_connected', title: 'Bluetooth подключён', titleEn: 'Bluetooth connected', group: 'both' },
    { id: 'iphone_ringtone', title: 'Рингтон iPhone', titleEn: 'iPhone ringtone', group: 'regular' },
    { id: 'phone_vibration', title: 'Вибрация телефона', titleEn: 'Phone vibration', group: 'regular' },
    { id: 'short_triple_vibration', title: 'Короткая тройная вибрация', titleEn: 'Short triple vibration', group: 'regular' },
    { id: 'doorbell', title: 'Дверной звонок', titleEn: 'Doorbell', group: 'regular' },
    { id: 'door_slam', title: 'Удар дверью', titleEn: 'Door slam', group: 'regular' },
    { id: 'furniture_move', title: 'Передвижение мебели', titleEn: 'Moving furniture', group: 'regular' },
    { id: 'item_fall', title: 'Падение предмета', titleEn: 'Falling object', group: 'regular' },
    { id: 'smoke_detector', title: 'Датчик дыма', titleEn: 'Smoke detector', group: 'regular' },
    { id: 'desk_alarm_clock', title: 'Настольный будильник', titleEn: 'Desk alarm clock', group: 'regular' },
    { id: 'glass_knock', title: 'Стук по стеклу', titleEn: 'Knock on glass', group: 'regular' },
    { id: 'knocks_15s', title: 'Удары 15 секунд', titleEn: 'Knocks (15 sec)', group: 'regular' },
    { id: 'perforator_1', title: 'Перфоратор 1', titleEn: 'Hammer drill 1', group: 'regular' },
    { id: 'perforator_2', title: 'Перфоратор 2', titleEn: 'Hammer drill 2', group: 'regular' },
    { id: 'yandex_speaker_activation', title: 'Активация Яндекс колонки', titleEn: 'Yandex Speaker activation', group: 'both' },
    { id: 'squeak', title: 'Писк', titleEn: 'High-pitched squeak', group: 'regular' },
    { id: 'arabian_mystery', title: 'Восточная мелодия', titleEn: 'Eastern melody', group: 'speaker' },
  ].map(sound => ({ ...sound, url: `/audio/${sound.id}.mp3` }));

  const CATALOG_EN_NAMES = {
    'nizkie-chastoty-basy': 'Low Frequencies & Bass',
    'razdrazhayushchee': 'Annoying',
    'ariya-kipelov': 'Aria & Kipelov',
    'basy-elektronika-pop': 'Bass, Electronic & Pop',
    'gul-nlo-srednie-chastoty': 'Hum, UFO & Mid Frequencies',
    'zhivotnye': 'Animals',
    'zvuki-iz-durki': 'Sounds from the Madhouse',
    'zvuki-iz-igr': 'Game Sounds',
    'kriki-detey': 'Screaming Kids',
    'neyronnye-poslaniya': 'Neural Messages',
    'nochnye-zvuki': 'Night Sounds',
    'pisk-vysokie-chastoty': 'Squeal & High Frequencies',
    'pyatki': 'Heel Stomping',
    'razgovory-na-kukhne-karaoke-posidelki-pod-rybku': 'Kitchen Talk, Karaoke & Drinking Hangouts',
    'remont': 'Renovation',
    'rok-i-metal': 'Rock & Metal',
    'sport-tv': 'Sports TV',
    'televizor-peredachi-multiki-filmy': 'TV Shows, Cartoons & Movies',
    'tekhnika-zavod-elektronika': 'Machinery, Factory & Electronics',
    'tekhno-i-dabstep': 'Techno & Dubstep',
    'tresh-pesni': 'Trash Songs',
    'uspokaivayushchaya-muzyka': 'Calming Music',
    'khardbass': 'Hardbass',
    'shum-bytovoy-i-ne-tolko': 'Household Noise & More',
    'epicheskaya-muzyka': 'Epic Music',
    'afganskie-pesni': 'Afghan Songs',
    'vesyolaya-muzyka': 'Upbeat Music',
    'zhyostkiy-peregruz': 'Hard Overload',
    'indiyskaya': 'Indian',
    'maty-i-rugayushchiysya-golos': 'Swearing & Yelling Voice',
    'muzyka-raznykh-narodov': 'World Music',
    'otkrovennaya-dolbyozhka': 'Relentless Pounding',
    'chastushki': 'Chastushki',
    'shanson': 'Russian Chanson'
  };

  function soundTitle(id, fallback = '') {
    const found = BUILTIN_MICROSOUNDS.find(s => s.id === id);
    if (found) return isEn() && found.titleEn ? found.titleEn : found.title;
    return fallback || tr('Не выбран', 'Not selected');
  }

  function trackTitle(track) {
    if (!track) return '';
    if (track.isGenerated && track.snapshot) return generatorTrackName(track.snapshot);
    return isEn() && track.titleEn ? track.titleEn : track.title;
  }

  function playlistTitle(pl) {
    if (!pl) return '';
    if (pl.isFav) return tr('Любимое', 'Favorites');
    if (pl.isGenerated) return tr('Созданные треки', 'Generated Tracks');
    if (isEn()) {
      if (pl.titleEn) return pl.titleEn;
      const slug = (pl.catalogId || pl.id || '').replace(/^github-/, '');
      if (CATALOG_EN_NAMES[slug]) return CATALOG_EN_NAMES[slug];
    }
    return pl.title;
  }

  function soundPicker(speaker, pendingKey) {
    return {
      type: 'soundPicker', pendingKey, allowImport: true,
      title: speaker ? tr('Звук включения колонки', 'Speaker power-on sound') : tr('Выберите звук', 'Choose a sound'),
      onApply: speaker ? 'pinnedSound' : 'microSound',
      items: BUILTIN_MICROSOUNDS.filter(s => s.group !== (speaker ? 'regular' : 'speaker'))
        .map(s => ({ key: s.id, title: soundTitle(s.id, s.title), previewTrackId: s.id }))
    };
  }

  const HELP_TOPICS = {
    speaker: {
      ru: {
        title: 'Звук включения колонки',
        paragraphs: [
          'Нужно для вырабатывания рефлекса у шуманоидов. Звук проигрывается автоматически при каждом старте по расписанию: сначала играет звук включения колонки, а через 10 секунд включается музыка по расписанию. Не действует на ручные включения и микрозвуки.',
          'Громкость рекомендуется ставить на 80-100% и выбирать сигнал, похожий на реальное включение колонки (не шум, а короткий и звонкий сигнал!)',
          'В чём задумка:\nС течением времени, шуманоиды начнут ассоциировать «звук включения колонки» с вашей музыкой. И каждый раз, когда они будут слышать звук включения вашей колонки, они будут ожидать вашу музыку. Это вгоняет в тревогу.',
          'А функция «фейк-включения колонки» позволяет добиться ещё большего эффекта.'
        ]
      },
      en: {
        title: 'Speaker power-on sound',
        paragraphs: [
          'Used to condition a reflex in noiseoids. The sound plays automatically at every scheduled start: first the speaker power-on sound plays, and 10 seconds later the scheduled music kicks in. Does not apply to manual playback or microsounds.',
          'It is recommended to set the volume to 80–100% and choose a chime that sounds like a real speaker turning on (not noise, but a short, crisp chime!).',
          'Here\'s the idea:\nOver time, the noiseoids will start associating the "speaker power-on sound" with your music. And every time they hear your speaker turn on, they will expect your music to start. That drives them into anxiety.',
          'And the "fake speaker power-on" feature lets you push this effect even further.'
        ]
      }
    },
    fakeSpeaker: {
      ru: {
        title: 'Фейк-включение колонки',
        paragraphs: [
          'Создано, чтобы работать в паре со звуком включения колонки. Если первый вырабатывает простую ассоциацию между включением вашей колонки и последующей музыкой, то фейк-включение колонки - разрушает эту ассоциацию.',
          'Издаётся только 1-3 секундный звонкий звук включения... и тишина. Музыка не включилась, но этого может быть достаточно, чтобы нарушить покой шуманоида, ведь ассоциация уже выстроена. Рекомендуемый интервал фейк-включения колонки - 2-3 раза в сутки (например, 400-700 минут).'
        ]
      },
      en: {
        title: 'Fake speaker power-on',
        paragraphs: [
          'Made to work as a pair with the speaker power-on sound. While the first builds a simple association between your speaker turning on and the music that follows, fake speaker power-on breaks that association.',
          'Only a 1–3 second crisp power-on chime plays... and then silence. The music didn\'t turn on, yet that alone can be enough to wreck a noiseoid\'s peace of mind because the association is already built. Recommended interval for fake speaker power-on: 2–3 times a day (e.g., 400–700 minutes).'
        ]
      }
    },
    choppy: {
      ru: {
        title: 'Прерывистая музыка',
        paragraphs: [
          'Представьте, что кто-то постоянно включает и выключает музыку - каждое его включение музыки триггерит вас сильнее, чем если бы музыка у него играла непрерывно.',
          'Постоянная музыка утомляет, но к ней адаптируются. Прерывистая музыка дарит ложную надежду на тишину и через несколько минут забирает её назад. Два часа прерывистой музыки выматывают сильнее, чем два часа непрерывной. Ломает попытки сосредоточиться или уснуть.',
          'Например, можно поставить 10 минут музыки и 15 тишины, или 5 музыки и 20 тишины - как хотите.'
        ]
      },
      en: {
        title: 'Intermittent music',
        paragraphs: [
          'Imagine someone constantly turning music on and off — every time they turn it back on, it triggers you harder than if the music were just playing nonstop.',
          'Constant music is tiring, but people adapt to it. Intermittent music gives false hope of silence and takes it back a few minutes later. Two hours of intermittent music wear people down harder than two hours of continuous music. It wrecks any attempt to focus or fall asleep.',
          'For example, you can set 10 minutes of music and 15 of silence, or 5 of music and 20 of silence — whatever you want.'
        ]
      }
    },
    microsounds: {
      ru: {
        title: 'Что такое микрозвуки?',
        paragraphs: [
          'Это короткие повторяющиеся звуки вместо длинных записей с шумом и тишиной.',
          'Выберите любой звук в качестве микрозвука (как правило - короткий и громкий), настройте желаемое время работы и интервал повтора. Например, это может быть звук шагов или удара, звук уведомлений, гудение или басовая отбивка.',
          'Эффективность микрозвуков повышается со временем, главное - чтобы они работали регулярно и не слишком часто (настройте и не отключайте).'
        ]
      },
      en: {
        title: 'What are microsounds?',
        paragraphs: [
          'They are short repeating sounds instead of long recordings padded with noise and silence.',
          'Pick any sound as a microsound (usually short and loud), set the active hours you want, and set the repeat interval. For example, footsteps or a thud, notification sounds, a hum, or a bass hit.',
          'Microsounds become more effective over time—the key is that they run regularly and not too often (set them up and don\'t turn them off).'
        ]
      }
    }
  };

  const DAYS_SHORT = {
    ru: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'],
    en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
  };
  const SLEEP_PRESETS = [10, 30, 60, 120, 240, 360];
  const DURATION_PRESETS = [15, 30, 60, 120, 240, 480, 720, 1440];

  function createInitialState() {
    return {
      tab: 'equalizer', // music | micro | schedule | equalizer | settings
      musicTab: 'library', // library | catalog | generator
      subView: null, // null | { type: 'playlist', id, fromCatalog } | { type: 'storage' } | { type: 'reliability' }
      overlay: null,
      subOverlay: null, // nested picker/sheet over dialog
      snackbar: null,
      filter: 'all', // all | downloaded | imported | youtube

      playlists: [{ id: 'fav', title: 'Любимое', isFav: true }],
      catalog: [],
      catalogStatus: 'loading',
      randomTrackOrder: [],
      tracks: BUILTIN_MICROSOUNDS.map(s => ({
        ...s, source: 'builtin', favorite: false, durationSec: 0
      })),

      generator: {
        signal: 'sub',
        hz: 40,
        rhythm: 'groove',
        bpm: 128,
        minGapMs: 100,
        maxGapMs: 2000,
        length: 75,
        motion: 7,
        variety: 65,
        percussion: 50,
        playing: false,
        editingTrackId: null,
        randomizedFlash: false,
        savedTracks: []
      },

      player: {
        trackId: null, // null | trackId | '__live_gen__'
        playing: false,
        positionSec: 0,
        queue: [],
        mode: 'off', // off | shuffle | repeat_one
        sleepTimerMin: 0,
        sleepTimerSecLeft: 0
      },

      microsounds: {
        quietEnabled: false,
        quietStart: '23:00',
        quietEnd: '07:00',
        pinned: {
          enabled: false,
          soundId: 's3_power_on',
          soundLabel: 'Включение устройства',
          gain: 80,
          windowEnabled: false,
          windowStart: '09:00',
          windowEnd: '21:00',
          fakeEnabled: false,
          fakeMin: 400,
          fakeMax: 700,
          fakeWindowEnabled: false,
          fakeWindowStart: '09:00',
          fakeWindowEnd: '21:00'
        },
        items: [
          { id: 'm1', soundId: 'phone_vibration', title: 'Вибрация телефона', min: 60, max: 300, gain: 80, enabled: true, windowEnabled: false, windowStart: '09:00', windowEnd: '21:00' },
          { id: 'm2', soundId: 'door_slam', title: 'Удар дверью', min: 80, max: 400, gain: 60, enabled: true, windowEnabled: false, windowStart: '09:00', windowEnd: '21:00' },
          { id: 'm3', soundId: 'yandex_speaker_activation', title: 'Активация Яндекс колонки', min: 20, max: 120, gain: 80, enabled: true, windowEnabled: false, windowStart: '09:00', windowEnd: '21:00' }
        ]
      },

      alarms: [
        { id: 'a1', hour: 9, minute: 5, durationMin: 30, days: [0, 1, 2, 3, 4], sourceType: 'playlist', sourceId: 'github-nizkie-chastoty-basy', shuffle: false, volume: 85, enabled: true },
        { id: 'a2', hour: 11, minute: 15, durationMin: 60, days: [5, 6], sourceType: 'playlist', sourceId: 'github-remont', shuffle: false, volume: 80, enabled: false },
        { id: 'a3', hour: 12, minute: 0, durationMin: 30, days: [1, 3, 4], sourceType: 'track', sourceId: 'all', shuffle: false, volume: 75, enabled: true },
        { id: 'a4', hour: 17, minute: 0, durationMin: 240, days: [0, 1, 2, 3, 4], sourceType: 'playlist', sourceId: 'github-rok-i-metal', shuffle: true, volume: 90, enabled: true }
      ],

      eq: {
        enabled: true,
        bassPct: 70, // +11 дБ (matches Equalizer.jpg!)
        treblePct: -80, // -12 дБ (matches Equalizer.jpg!)
        overboost: 0, // +0%
        speed: 1.0, // x1
        echoMs: 0 // Выкл.
      },

      settings: {
        rampSec: 10,
        scheduledFromMax: true,
        choppyEnabled: false,
        choppyPlayMin: 6,
        choppyPauseMin: 1,
        btOnly: true,
        btDevice: 'ADIN S8BT',
        btConnected: true,
        ytEnabled: true,
        ytVersion: '2026.12',
        autoUpdate: true,
        language: 'system', // system | ru | en
        cacheMb: 14.6,
        reliability: {
          exactAlarm: true,
          notifications: true,
          batteryUnrestricted: true
        }
      },

      previewingSoundKey: null
    };
  }

  const state = createInitialState();
  let snackbarTimer = null;
  let playbackTicker = null;
  let nextId = 100;

  /* ==================== HELPERS ==================== */
  const pad2 = n => String(n).padStart(2, '0');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function parseTimeStr(str) {
    const [h, m] = String(str || '00:00').split(':').map(Number);
    return { hour: Number.isFinite(h) ? h : 0, minute: Number.isFinite(m) ? m : 0 };
  }

  function pluralRu(n, one, few, many) {
    const abs = Math.abs(n) % 100;
    const mod10 = abs % 10;
    if (abs >= 11 && abs <= 19) return many;
    if (mod10 === 1) return one;
    if (mod10 >= 2 && mod10 <= 4) return few;
    return many;
  }

  function formatTrackCount(n) {
    if (isEn()) return `${n} ${n === 1 ? 'track' : 'tracks'}`;
    return `${n} ${pluralRu(n, 'трек', 'трека', 'треков')}`;
  }

  function formatDurationShort(sec) {
    if (!Number.isFinite(sec)) return '—';
    const seconds = Math.floor(sec);
    return Math.floor(seconds / 60) + ':' + pad2(seconds % 60);
  }

  function formatAlarmDuration(min) {
    if (isEn()) {
      if (min < 60) return `${min} min`;
      const h = Math.floor(min / 60);
      const r = min % 60;
      return r === 0 ? `${h} ${h === 1 ? 'hr' : 'hrs'}` : `${h}h ${r}m`;
    }
    if (min < 60) return `${min} мин`;
    const h = Math.floor(min / 60);
    const r = min % 60;
    const hWord = pluralRu(h, 'час', 'часа', 'часов');
    return r === 0 ? `${h} ${hWord}` : `${h} ч ${r} мин`;
  }

  function formatEndTime(hour, minute, durationMin) {
    const total = (hour * 60 + minute + durationMin) % 1440;
    return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
  }

  function formatCountdown(sec) {
    const s = Math.max(0, sec);
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const r = s % 60;
    return h > 0 ? `${h}:${pad2(m)}:${pad2(r)}` : `${pad2(m)}:${pad2(r)}`;
  }

  function formatDays(days) {
    if (!days || days.length === 0) return tr('Однократно', 'Once');
    if (days.length === 7) return tr('Ежедневно', 'Every day');
    const key = [...days].sort((a, b) => a - b).join(',');
    if (key === '0,1,2,3,4') return tr('Будни', 'Weekdays');
    if (key === '5,6') return tr('Выходные', 'Weekends');
    const labels = DAYS_SHORT[demoLang()];
    return [...days].sort((a, b) => a - b).map(d => labels[d]).join(', ');
  }

  function formatSpeed(sp) {
    const rounded = Math.round(sp * 100) / 100;
    let str = String(rounded).replace(/\.?0+$/, '');
    if (!isEn()) str = str.replace('.', ',');
    return `x${str}`;
  }

  function formatMb(n) {
    const num = n.toFixed(1);
    return isEn() ? `${num} MB` : `${num.replace('.', ',')} МБ`;
  }

  function toneDbFromPct(pct) {
    return Math.round((pct / 100) * 15);
  }

  function formatToneDb(pct) {
    const db = toneDbFromPct(pct);
    const unit = tr('дБ', 'dB');
    if (db > 0) return `+${db} ${unit}`;
    if (db < 0) return `-${Math.abs(db)} ${unit}`;
    return `0 ${unit}`;
  }

  function generatorTrackName(g) {
    const sig = GEN_SIGNALS.find(s => s.id === g.signal) || GEN_SIGNALS[0];
    const tone = g.signal === 'noise' ? labelOf(sig) : `${labelOf(sig)} ${g.hz} ${tr('Гц', 'Hz')}`;
    if (g.rhythm === 'continuous') return tone;
    if (g.rhythm === 'random') return `${tone} · ${tr('Удары', 'Hits')} ${g.minGapMs}–${g.maxGapMs} ${tr('мс', 'ms')}`;
    if (g.rhythm === 'groove') return `${tone} · ${tr('Бит', 'Beat')} ${g.bpm} ${tr('уд/мин', 'BPM')}`;
    const r = GEN_RHYTHMS.find(x => x.id === g.rhythm) || GEN_RHYTHMS[0];
    return `${tone} · ${labelOf(r)} ${g.bpm} ${tr('уд/мин', 'BPM')}`;
  }

  const CATALOG_ROOT = 'https://raw.githubusercontent.com/anichivo/playlists/main/';
  const DEFAULT_PLAYLISTS = [
    'nizkie-chastoty-basy',
    'shanson',
    'rok-i-metal',
    'nochnye-zvuki',
    'razdrazhayushchee',
    'sport-tv',
    'remont'
  ];
  const NON_MUSIC_DEFAULT_PLAYLISTS = new Set([
    'github-nochnye-zvuki',
    'github-sport-tv',
    'github-remont'
  ]);
  const DEFAULT_PLAYLIST_RU_NAMES = {
    'nizkie-chastoty-basy': 'низкие частоты басы',
    'shanson': 'шансон',
    'rok-i-metal': 'Рок и Метал',
    'nochnye-zvuki': 'ночные звуки',
    'razdrazhayushchee': 'Раздражающее',
    'sport-tv': 'Спорт ТВ',
    'remont': 'Ремонт'
  };

  function shuffleList(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function isHashTitle(title) {
    const s = String(title || '').trim();
    return /^[a-f0-9]{24,}$/i.test(s)
      || (/^[A-Za-z0-9+/_]{28,}$/.test(s) && /\d/.test(s) && /[A-Z]/.test(s) && /[a-z]/.test(s));
  }

  function buildRandomMusicOrder(trackMap) {
    const musicPlaylists = shuffleList(
      state.playlists.filter(p => !p.isFav && !NON_MUSIC_DEFAULT_PLAYLISTS.has(p.id) && p.trackIds?.length)
    );
    const readableBuckets = [];
    const hashIds = [];
    for (const pl of musicPlaylists) {
      const readable = [];
      for (const tid of pl.trackIds) {
        const trk = trackMap.get(tid);
        if (!trk) continue;
        if (isHashTitle(trk.title)) hashIds.push(tid);
        else readable.push(tid);
      }
      if (readable.length) readableBuckets.push(shuffleList(readable));
    }
    const order = [];
    let added = true;
    for (let idx = 0; added; idx++) {
      added = false;
      for (const bucket of readableBuckets) {
        if (idx < bucket.length) {
          order.push(bucket[idx]);
          added = true;
        }
      }
    }
    order.push(...shuffleList(hashIds));
    return order;
  }

  function addToCollection(pl) {
    pl.added = true;
    state.playlists.push({ ...pl, catalogId: pl.id, trackIds: [...pl.trackIds] });
    if (state.randomTrackOrder.length && !NON_MUSIC_DEFAULT_PLAYLISTS.has(pl.id)) {
      const known = new Set(state.randomTrackOrder);
      const extra = shuffleList((pl.trackIds || []).filter(id => !known.has(id)));
      state.randomTrackOrder.unshift(...extra);
    }
  }

  async function loadCatalog(refresh = false) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    state.catalogStatus = 'loading';
    if (refresh) render();
    try {
      const response = await fetch(CATALOG_ROOT + 'manifest.json', {
        signal: controller.signal, cache: refresh ? 'reload' : 'default'
      });
      if (!response.ok) throw new Error('Catalog HTTP ' + response.status);
      const manifest = await response.json();
      const tracks = new Map(state.tracks.map(t => [t.id, t]));
      const catalog = [];
      const catalogBySlug = new Map();
      for (const pl of manifest.playlists) {
        if (typeof pl.id !== 'string' || !/^[a-z0-9-]+$/.test(pl.id) || !pl.name || !Array.isArray(pl.tracks)) continue;
        const id = 'github-' + pl.id;
        const trackIds = [];
        for (const { title, url } of pl.tracks) {
          if (!title || typeof url !== 'string' || !/^https:\/\/github\.com\/anichivo\/playlists\/releases\/download\/[\w-]+\/[\w.-]+\.mp3$/i.test(url)) continue;
          const key = id + '/' + url.split('/').pop();
          tracks.set(key, { ...tracks.get(key), id: key, title, url, source: 'catalog' });
          trackIds.push(key);
        }
        if (!trackIds.length) continue;
        const iconUrl = /^icons\/[\w-]+\.png$/.test(pl.icon) ? CATALOG_ROOT + pl.icon : null;
        const existing = state.playlists.find(p => p.catalogId === id);
        if (existing) {
          existing.title = pl.name;
          existing.iconUrl = iconUrl;
          existing.count = trackIds.length;
          existing.trackIds = [...trackIds];
        }
        const item = { id, title: pl.name, iconUrl, count: trackIds.length, trackIds, added: !!existing };
        catalog.push(item);
        catalogBySlug.set(pl.id, item);
      }
      if (!catalog.length) throw new Error('Empty catalog');
      for (const slug of DEFAULT_PLAYLISTS) {
        const item = catalogBySlug.get(slug);
        if (item && !item.added) addToCollection(item);
      }
      if (!state.randomTrackOrder.length || refresh) {
        state.randomTrackOrder = buildRandomMusicOrder(tracks);
      }
      const hasFav = [...tracks.values()].some(t => t.favorite);
      if (!hasFav) {
        for (const slug of ['nizkie-chastoty-basy', 'rok-i-metal', 'shanson']) {
          const item = catalogBySlug.get(slug);
          const pick = item?.trackIds.find(tid => !isHashTitle(tracks.get(tid)?.title));
          if (pick && tracks.has(pick)) tracks.get(pick).favorite = true;
        }
      }
      state.tracks = [...tracks.values()];
      state.catalog = catalog;
      state.catalogStatus = 'ready';
      if (refresh) showSnackbar(tr('Каталог обновлён', 'Catalog updated'));
    } catch {
      state.catalogStatus = 'error';
    } finally {
      clearTimeout(timeout);
      if (!state.overlay && !state.subView && ((state.tab === 'music' && state.musicTab !== 'generator') || state.tab === 'schedule')) {
        render();
      }
    }
  }

  function libraryTracks(filter = 'all') {
    const included = new Set(
      state.playlists
        .filter(p => !NON_MUSIC_DEFAULT_PLAYLISTS.has(p.id))
        .flatMap(p => p.trackIds || [])
    );
    const list = state.tracks.filter(t =>
      !t.hidden &&
      t.source !== 'builtin' &&
      (t.source !== 'catalog' || included.has(t.id) || t.favorite) &&
      (filter === 'all' || t.source === filter)
    );
    const order = new Map(state.randomTrackOrder.map((id, idx) => [id, idx]));
    return list.sort((a, b) => {
      const aUser = a.source === 'imported' || a.source === 'youtube' ? 0 : 1;
      const bUser = b.source === 'imported' || b.source === 'youtube' ? 0 : 1;
      if (aUser !== bUser) return aUser - bUser;
      const ai = order.has(a.id) ? order.get(a.id) : Number.MAX_SAFE_INTEGER;
      const bi = order.has(b.id) ? order.get(b.id) : Number.MAX_SAFE_INTEGER;
      return ai - bi;
    });
  }

  function getVisiblePlaylists() {
    const list = [];
    const fav = state.playlists.find(p => p.isFav);
    if (fav) list.push(fav);
    if (state.generator.savedTracks.length > 0) {
      list.push({
        id: '__generated__',
        title: 'Созданные треки',
        isGenerated: true,
        isSystem: true,
        downloaded: false,
        sizeMb: 0
      });
    }
    state.playlists.forEach(p => { if (!p.isFav) list.push(p); });
    return list;
  }

  function getPlaylistTracks(pl) {
    if (pl.isFav) return state.tracks.filter(t => t.favorite);
    if (pl.isGenerated) {
      return state.generator.savedTracks.map(st => ({
        id: st.id,
        title: st.title,
        snapshot: st.snapshot,
        durationSec: 0,
        source: 'generated',
        favorite: false,
        isGenerated: true
      }));
    }
    return (pl.trackIds || []).map(id => state.tracks.find(t => t.id === id)).filter(Boolean);
  }

  function getAlarmSourceLabel(alarm) {
    if (alarm.sourceType === 'playlist') {
      const pl = getVisiblePlaylists().find(p => p.id === alarm.sourceId);
      if (pl) return `${tr('Плейлист', 'Playlist')}: ${playlistTitle(pl)}`;
      const slug = String(alarm.sourceId || '').replace(/^github-/, '');
      const fallback = isEn() ? CATALOG_EN_NAMES[slug] : DEFAULT_PLAYLIST_RU_NAMES[slug];
      if (fallback) return `${tr('Плейлист', 'Playlist')}: ${fallback}`;
      return tr('Плейлист не найден', 'Playlist not found');
    }
    if (alarm.sourceId === 'all') return tr('Трек: Вся библиотека', 'Track: Full library');
    const trk = state.tracks.find(t => t.id === alarm.sourceId);
    return trk ? `${tr('Трек', 'Track')}: ${trackTitle(trk)}` : tr('Трек не найден', 'Track not found');
  }

  function getGenControlSpec(key) {
    const g = state.generator;
    const sig = GEN_SIGNALS.find(s => s.id === g.signal) || GEN_SIGNALS[0];
    if (key === 'hz') return { label: tr('Частота', 'Frequency'), value: g.hz, min: sig.minHz, max: sig.maxHz, log: sig.log, fmt: v => `${v} ${tr('Гц', 'Hz')}` };
    if (key === 'motion') return { label: tr('Перепады тона', 'Pitch swing'), value: g.motion, min: 0, max: 12, log: false, fmt: v => v === 0 ? tr('Выкл.', 'Off') : `±${v}` };
    if (key === 'bpm') return { label: tr('Темп', 'Tempo'), value: g.bpm, min: 30, max: 240, log: false, fmt: v => `${v} ${tr('уд/мин', 'BPM')}` };
    if (key === 'minGapMs') return { label: tr('Интервал от', 'Min gap'), value: g.minGapMs, min: 50, max: 5000, log: true, fmt: v => `${v} ${tr('мс', 'ms')}` };
    if (key === 'maxGapMs') return { label: tr('Интервал до', 'Max gap'), value: g.maxGapMs, min: 50, max: 5000, log: true, fmt: v => `${v} ${tr('мс', 'ms')}` };
    if (key === 'length') return { label: tr('Длина удара', 'Hit length'), value: g.length, min: 10, max: 100, log: false, fmt: v => `${v}%` };
    if (key === 'variety') return { label: tr('Разнообразие', 'Variety'), value: g.variety, min: 0, max: 100, log: false, fmt: v => `${v}%` };
    if (key === 'percussion') return { label: tr('Барабаны', 'Drums'), value: g.percussion, min: 0, max: 100, log: false, fmt: v => `${v}%` };
    return null;
  }

  function genFraction(val, min, max, log) {
    if (max <= min) return 0;
    const c = Math.max(min, Math.min(max, val));
    if (log && min > 0) return Math.log(c / min) / Math.log(max / min);
    return (c - min) / (max - min);
  }

  function genValFromFraction(frac, min, max, log) {
    const f = Math.max(0, Math.min(1, frac));
    const raw = (log && min > 0) ? min * Math.pow(max / min, f) : min + (max - min) * f;
    const step = (max - min) > 600 ? 10 : 1;
    return Math.max(min, Math.min(max, Math.round(raw / step) * step));
  }

  function baseStepForRange(min, max) {
    const span = max - min;
    if (span <= 20) return 1;
    if (span <= 80) return 2;
    if (span <= 600) return 5;
    if (span <= 6000) return 50;
    return 100;
  }

  function showSnackbar(text) {
    state.snackbar = text;
    clearTimeout(snackbarTimer);
    renderSnackbar();
    snackbarTimer = setTimeout(() => {
      state.snackbar = null;
      renderSnackbar();
    }, 2600);
  }

  function updateStatusBar() {
    const btBadge = $('#demo-status-bt');
    if (!btBadge) return;
    const connected = state.settings.btConnected;
    btBadge.classList.toggle('is-off', !connected);
    btBadge.title = connected
      ? tr(`Подключено к «${state.settings.btDevice}»`, `Connected to "${state.settings.btDevice}"`)
      : tr('Колонка отключена', 'Speaker disconnected');
  }

  function syncPlaybackTicker() {
    clearInterval(playbackTicker);
    if (state.player.sleepTimerSecLeft <= 0) return;
    playbackTicker = setInterval(() => {
      if (state.player.sleepTimerSecLeft > 0) {
        state.player.sleepTimerSecLeft -= 1;
        const badge = $('.vt-sleep-btn span', appRoot);
        if (badge) badge.textContent = formatCountdown(state.player.sleepTimerSecLeft);
        if (state.player.sleepTimerSecLeft <= 0) {
          clearInterval(playbackTicker);
          state.player.sleepTimerMin = 0;
          stopPreview();
          pausePlayback();
          showSnackbar(tr('Воспроизведение остановлено по таймеру', 'Playback stopped by timer'));
          render();
          return;
        }
      }
    }, 1000);
  }

  function updateProgress(track) {
    const duration = track.durationSec;
    const elapsed = state.player.positionSec;
    const pct = duration ? Math.min(100, elapsed / duration * 100) : 0;
    const fill = $('.vt-mini-fill', appRoot);
    const dot = $('.vt-mini-dot', appRoot);
    const range = $('.vt-mini-seek input', appRoot);
    if (fill) fill.style.width = pct + '%';
    if (dot) dot.style.left = pct + '%';
    if (range) {
      range.disabled = !duration;
      range.value = String(Math.round(pct));
    }
    const time = $('.vt-mini-time', appRoot);
    if (time && duration) time.textContent = formatDurationShort(elapsed) + ' / ' + formatDurationShort(duration);
    const label = $('.vt-track-row.is-active .vt-duration', appRoot);
    if (label && duration) label.textContent = formatDurationShort(duration);
  }

  function stopPreview() {
    if (audio.mode === 'preview') audio.stop();
    state.previewingSoundKey = null;
  }

  function pausePlayback() {
    state.player.playing = false;
    state.generator.playing = false;
    if (audio.mode === 'track') {
      state.player.positionSec = audio.media.currentTime;
      audio.media.pause();
    } else audio.stop();
  }

  function startTrackPlayback(trackId, queue = null, restart = false) {
    const tr = state.tracks.find(t => t.id === trackId);
    if (!tr) return;
    stopPreview();
    const player = state.player;
    if (queue) player.queue = queue;
    const same = player.trackId === trackId && !restart;
    if (same && player.playing) {
      pausePlayback();
    } else {
      state.generator.playing = false;
      player.trackId = trackId;
      player.playing = true;
      if (!same) player.positionSec = 0;
      if (same && audio.mode === 'track') audio.resume();
      else audio.playFile(tr);
    }
    render();
  }

  function playNextTrack(dir, automatic = false) {
    const player = state.player;
    const queue = player.queue.filter(id => state.tracks.some(t => t.id === id));
    if (!queue.length) return;
    const idx = queue.indexOf(player.trackId);
    let next = (idx + dir + queue.length) % queue.length;
    if (player.mode === 'shuffle' && queue.length > 1) {
      do { next = Math.floor(Math.random() * queue.length); } while (next === idx);
    } else if (automatic && next === 0) {
      audio.stop();
      player.playing = false;
      player.positionSec = 0;
      render();
      return;
    }
    startTrackPlayback(queue[next], queue, true);
  }

  function toggleGeneratorPlayback() {
    stopPreview();
    if (state.generator.playing) {
      state.generator.playing = false;
      if (state.player.trackId === '__live_gen__') {
        state.player.playing = false;
      }
      audio.stop();
    } else {
      state.generator.playing = true;
      state.player.trackId = '__live_gen__';
      state.player.playing = true;
      audio.startGenerator(() => state.generator, () => state.eq);
    }
    syncPlaybackTicker();
    render();
  }

  /* ==================== MATERIAL 3 EXPRESSIVE SLIDER ==================== */
  function renderM3Slider({ id, title, min, max, step = 1, value, tickFractions = [], neutralFraction = -1, disabled = false }) {
    const frac = Math.max(0, Math.min(1, (value - min) / (max - min)));
    const pct = frac * 100;
    const atStart = frac <= 0.008;
    const atEnd = frac >= 0.992;

    const ticksHtml = tickFractions.map(tf => {
      const isCenter = neutralFraction > 0 && Math.abs(tf - neutralFraction) < 0.005;
      const hidden = Math.abs(tf - frac) <= 0.042;
      const onActive = tf < frac;
      return `<span class="vt-slider-tick ${isCenter ? 'is-center' : ''} ${onActive ? 'is-on-active' : ''} ${hidden ? 'is-hidden' : ''}" data-tf="${tf.toFixed(4)}" style="left:${(tf * 100).toFixed(2)}%"></span>`;
    }).join('');

    return `
      <div class="vt-slider-wrap ${atStart ? 'is-at-start' : ''} ${atEnd ? 'is-at-end' : ''} ${disabled ? 'is-disabled' : ''}" data-slider-wrap="${id}" style="--pct:${pct.toFixed(2)}%">
        <div class="vt-slider-active"></div>
        <div class="vt-slider-inactive"></div>
        <div class="vt-slider-ticks">${ticksHtml}</div>
        <div class="vt-slider-thumb"></div>
        <input type="range" class="vt-range" aria-label="${esc(title)}" data-slider="${id}" min="${min}" max="${max}" step="${step}" value="${value}" ${disabled ? 'disabled' : ''}>
      </div>
    `;
  }

  function updateSliderVisual(input) {
    const wrap = input.closest('.vt-slider-wrap');
    if (!wrap) return;
    const min = Number(input.min);
    const max = Number(input.max);
    const val = Number(input.value);
    const frac = Math.max(0, Math.min(1, (val - min) / (max - min)));
    wrap.style.setProperty('--pct', (frac * 100).toFixed(2) + '%');
    wrap.classList.toggle('is-at-start', frac <= 0.008);
    wrap.classList.toggle('is-at-end', frac >= 0.992);
    wrap.querySelectorAll('.vt-slider-tick').forEach(el => {
      const tf = Number(el.dataset.tf);
      el.classList.toggle('is-on-active', tf < frac);
      el.classList.toggle('is-hidden', Math.abs(tf - frac) <= 0.042);
    });
  }

  /* ==================== SCREEN RENDERERS ==================== */
  const appRoot = $('#vt-app');

  function renderEqualizerScreen() {
    const { eq } = state;
    const matchedPreset = EQ_PRESETS.find(p =>
      p.bassPct === eq.bassPct && p.treblePct === eq.treblePct &&
      p.overboost === eq.overboost && p.echoMs === eq.echoMs
    )?.id || null;

    const toneTicks = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
    const overboostTicks = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
    const speedTicks = SPEED_TICK_VALUES.map(sliderFromSpeed);
    const echoTicks = [0, 0.25, 0.5, 0.75, 1.0];

    const speedSliderPos = sliderFromSpeed(eq.speed);

    const cards = [
      {
        id: 'bassPct', icon: 'speaker', title: tr('Басы', 'Bass'),
        val: formatToneDb(eq.bassPct), min: -100, max: 100, step: 1, value: eq.bassPct,
        neutral: 0, tickFractions: toneTicks, neutralFraction: 0.5
      },
      {
        id: 'treblePct', icon: 'hearing', title: tr('Высокие частоты', 'High frequencies'),
        val: formatToneDb(eq.treblePct), min: -100, max: 100, step: 1, value: eq.treblePct,
        neutral: 0, tickFractions: toneTicks, neutralFraction: 0.5
      },
      {
        id: 'overboost', icon: 'volumeUp', title: tr('Усиление громкости', 'Volume boost'),
        val: `+${eq.overboost}%`, min: 0, max: 500, step: 5, value: eq.overboost,
        neutral: 0, tickFractions: overboostTicks, neutralFraction: -1
      },
      {
        id: 'speedPos', icon: 'speed', title: tr('Скорость', 'Speed'),
        val: formatSpeed(eq.speed), min: 0, max: 1, step: 0.005, value: speedSliderPos,
        neutral: 0.5, tickFractions: speedTicks, neutralFraction: 0.5
      },
      {
        id: 'echoMs', icon: 'graphicEq', title: tr('Эхо', 'Echo'),
        val: eq.echoMs === 0 ? tr('Выкл.', 'Off') : `${eq.echoMs} ${tr('мс', 'ms')}`, min: 0, max: 1000, step: 10, value: eq.echoMs,
        neutral: 0, tickFractions: echoTicks, neutralFraction: -1
      }
    ];

    return `
      <div class="vt-h1">${tr('Эквалайзер', 'Equalizer')}</div>
      <div class="vt-card is-compact">
        <div class="vt-row-between">
          <div class="vt-grow">
            <div class="vt-title">${tr('Обработка звука', 'Audio processing')}</div>
            <div class="vt-subtitle is-sm">${!eq.enabled
              ? tr('Эффекты выключены', 'Effects disabled')
              : state.tracks.find(t => t.id === state.player.trackId)?.source === 'catalog'
                ? tr('Для треков с GitHub в демо меняется только скорость', 'In the demo, only speed applies to GitHub tracks')
                : tr('Эффекты применяются к звукам и трекам с устройства', 'Effects apply to built-in sounds and device tracks')}</div>
          </div>
          <button type="button" class="vt-switch" role="switch" aria-checked="${eq.enabled}" aria-label="${tr('Обработка звука', 'Audio processing')}" data-action="eq-toggle"></button>
        </div>
      </div>

      <div class="vt-chips" role="group" aria-label="${tr('Пресеты эквалайзера', 'Equalizer presets')}">
        ${EQ_PRESETS.map(p => `
          <button type="button" class="vt-chip ${matchedPreset === p.id && eq.enabled ? 'is-selected' : ''}" data-action="eq-preset" data-id="${p.id}" ${eq.enabled ? '' : 'disabled'}>${labelOf(p)}</button>
        `).join('')}
      </div>

      ${cards.map(c => {
        const isActive = eq.enabled && Math.abs(c.value - c.neutral) > 0.008;
        return `
          <div class="vt-card vt-eq-card ${eq.enabled ? '' : 'is-disabled'}" data-eq-card="${c.id}">
            <div class="vt-eq-head">
              <span class="vt-eq-icon ${isActive ? 'is-active' : ''}">${ICONS[c.icon]}</span>
              <span class="vt-title vt-grow">${c.title}</span>
              <span class="vt-eq-val" data-eq-val="${c.id}">${c.val}</span>
              <button type="button" class="vt-icon-btn ${isActive ? 'is-accent' : ''}" data-action="eq-reset" data-id="${c.id}" aria-label="${tr('Сбросить', 'Reset')}: ${c.title}" ${isActive ? '' : 'disabled'}>${ICONS.refresh}</button>
            </div>
            ${renderM3Slider({ ...c, disabled: !eq.enabled })}
          </div>
        `;
      }).join('')}
    `;
  }

  function renderBluetoothStatusText() {
    const s = state.settings;
    if (!s.btOnly) return '';
    if (!s.btDevice.trim()) {
      return `<div class="vt-subtitle vt-soft-text" style="margin-bottom:10px">${tr('Укажите название устройства.', 'Enter a device name.')}</div>`;
    }
    if (s.btConnected) return '';
    return `
      <div class="vt-row-between" style="margin-bottom:10px;gap:8px">
        <div class="vt-subtitle vt-soft-text" style="margin:0">${tr(`Расписание приостановлено. Подключите «${esc(s.btDevice)}» по Bluetooth.`, `Schedule paused. Connect "${esc(s.btDevice)}" via Bluetooth.`)}</div>
        <button type="button" class="vt-text-btn" style="flex:none" data-action="bt-reconnect">${tr('Подкл.', 'Connect')}</button>
      </div>
    `;
  }

  function renderScheduleScreen() {
    if (state.alarms.length === 0) {
      return `
        <div class="vt-empty" style="padding-top:46px">
          <div class="vt-empty-ico">${ICONS.schedule}</div>
          <div class="vt-title is-lg">${tr('График терапии шуманоидов', 'Noiseoid therapy schedule')}</div>
          <div class="vt-subtitle" style="margin:8px 0 20px">${tr('Больше никаких ручных включений - приложение будет само включать выбранные композиции или плейлист, согласно заданному расписанию', 'No more manual playback — the app will automatically play your chosen tracks or playlist according to the schedule')}</div>
          <button type="button" class="vt-btn-primary vt-btn-auto" data-action="alarm-add">${tr('Добавить сеанс', 'Add session')}</button>
        </div>
      `;
    }
    return `
      <div class="vt-h1">${tr('Расписание', 'Schedule')}</div>
      ${state.alarms.some(a => a.enabled) ? renderBluetoothStatusText() : ''}
      ${state.alarms.map(a => `
        <div class="vt-card is-clickable" data-action="alarm-edit" data-id="${a.id}">
          <div class="vt-row-between">
            <div class="vt-grow">
              <div class="vt-alarm-time ${a.enabled ? '' : 'is-off'}">${pad2(a.hour)}:${pad2(a.minute)}</div>
              <div class="vt-alarm-meta">${tr('Играет', 'Plays')} ${formatAlarmDuration(a.durationMin)} (${tr('до', 'until')} ${formatEndTime(a.hour, a.minute, a.durationMin)}) • ${formatDays(a.days)}</div>
              <div class="vt-alarm-src vt-ellipsis">${esc(getAlarmSourceLabel(a))}</div>
            </div>
            <button type="button" class="vt-switch" role="switch" aria-checked="${a.enabled}" aria-label="${tr('Включить сеанс', 'Toggle session')} ${pad2(a.hour)}:${pad2(a.minute)}" data-action="alarm-toggle" data-id="${a.id}"></button>
          </div>
        </div>
      `).join('')}
    `;
  }

  function renderMicrosoundsScreen() {
    const m = state.microsounds;
    const anyOn = m.pinned.enabled || m.items.some(i => i.enabled);
    const pinnedSoundTitle = soundTitle(m.pinned.soundId, m.pinned.soundLabel);
    const pinnedSummary = m.pinned.windowEnabled
      ? `${m.pinned.gain}% • ${m.pinned.windowStart}–${m.pinned.windowEnd} • ${pinnedSoundTitle}`
      : `${m.pinned.gain}% • ${pinnedSoundTitle}`;
    const fakeSummary = m.pinned.fakeWindowEnabled
      ? `${tr('Каждые', 'Every')} ${m.pinned.fakeMin}–${m.pinned.fakeMax} ${tr('мин', 'min')} • ${m.pinned.fakeWindowStart}–${m.pinned.fakeWindowEnd}`
      : `${tr('Каждые', 'Every')} ${m.pinned.fakeMin}–${m.pinned.fakeMax} ${tr('мин', 'min')}`;

    return `
      <div class="vt-card">
        <div class="vt-row-between">
          <div class="vt-grow">
            <div class="vt-title is-lg">${tr('Часы тишины', 'Quiet hours')}</div>
            <div class="vt-subtitle">${tr('В это время микрозвуки не воспроизводятся', 'Microsounds do not play during these hours')}</div>
          </div>
          <button type="button" class="vt-switch" role="switch" aria-checked="${m.quietEnabled}" aria-label="${tr('Часы тишины', 'Quiet hours')}" data-action="quiet-toggle"></button>
        </div>
        <div class="vt-time-grid">
          <button type="button" class="vt-time-box" data-action="quiet-time" data-which="start">
            <small>${tr('С', 'From')}</small>
            <strong>${m.quietStart}</strong>
          </button>
          <button type="button" class="vt-time-box" data-action="quiet-time" data-which="end">
            <small>${tr('До', 'Until')}</small>
            <strong>${m.quietEnd}</strong>
          </button>
        </div>
      </div>

      ${anyOn ? renderBluetoothStatusText() : ''}

      <div class="vt-card is-clickable" data-action="pinned-edit">
        <div class="vt-row-between">
          <div class="vt-grow">
            <div class="vt-title is-bold ${m.pinned.enabled ? '' : 'is-muted'}">${tr('Включение колонки', 'Speaker power-on')}</div>
            <div class="vt-subtitle vt-ellipsis">${esc(pinnedSummary)}</div>
          </div>
          ${m.pinned.soundId ? previewButton(m.pinned.soundId, pinnedSoundTitle) : ''}
          <button type="button" class="vt-icon-btn is-sm" data-action="help-topic" data-topic="speaker" aria-label="${tr('Справка', 'Help')}">${ICONS.info}</button>
          <button type="button" class="vt-switch" role="switch" aria-checked="${m.pinned.enabled}" aria-label="${tr('Включение колонки', 'Speaker power-on')}" data-action="pinned-toggle"></button>
        </div>
      </div>

      ${m.pinned.enabled ? `
        <div class="vt-card is-clickable" data-action="fake-edit">
          <div class="vt-row-between">
            <div class="vt-grow">
              <div class="vt-title is-bold ${m.pinned.fakeEnabled ? '' : 'is-muted'}">${tr('Фейк-включение колонки', 'Fake speaker power-on')}</div>
              <div class="vt-subtitle vt-ellipsis">${esc(fakeSummary)}</div>
            </div>
            <button type="button" class="vt-icon-btn is-sm" data-action="help-topic" data-topic="fakeSpeaker" aria-label="${tr('Справка', 'Help')}">${ICONS.info}</button>
            <button type="button" class="vt-switch" role="switch" aria-checked="${m.pinned.fakeEnabled}" aria-label="${tr('Фейк-включение колонки', 'Fake speaker power-on')}" data-action="fake-toggle"></button>
          </div>
        </div>
      ` : ''}

      ${m.items.length === 0 ? `
        <button type="button" class="vt-btn-primary" style="margin-top:4px" data-action="micro-add">
          ${ICONS.plus}
          ${tr('Добавить микрозвук', 'Add microsound')}
        </button>
        <div style="text-align:center;margin-top:10px">
          <button type="button" class="vt-text-btn" data-action="help-topic" data-topic="microsounds">
            ${ICONS.info}
            ${tr('Что такое микрозвуки?', 'What are microsounds?')}
          </button>
        </div>
      ` : m.items.map(item => {
        const title = soundTitle(item.soundId, item.title);
        const sum = item.windowEnabled
          ? `${item.min}–${item.max} ${tr('мин', 'min')} • ${item.gain}% • ${item.windowStart}–${item.windowEnd}`
          : `${item.min}–${item.max} ${tr('мин', 'min')} • ${item.gain}%`;
        return `
          <div class="vt-card is-clickable" data-action="micro-edit" data-id="${item.id}">
            <div class="vt-row-between">
              <div class="vt-grow">
                <div class="vt-title is-bold ${item.enabled ? '' : 'is-muted'}">${esc(title)}</div>
                <div class="vt-subtitle vt-ellipsis">${esc(sum)}</div>
              </div>
              ${previewButton(item.soundId, title)}
              <button type="button" class="vt-switch" role="switch" aria-checked="${item.enabled}" aria-label="${esc(title)}" data-action="micro-toggle" data-id="${item.id}"></button>
            </div>
          </div>
        `;
      }).join('')}
    `;
  }

  function previewButton(key, title) {
    const playing = state.previewingSoundKey === key;
    return `<button type="button" class="vt-preview-btn ${playing ? 'is-playing' : ''}" data-action="picker-preview" data-key="${esc(key)}" aria-label="${playing ? tr('Остановить', 'Stop') : tr('Прослушать', 'Preview')} «${esc(title)}»">
      ${playing ? ICONS.pause : ICONS.play}
    </button>`;
  }

  function renderTrackRow(t, { showFav = true, showSourceIcon = false, menuContext = 'library' } = {}) {
    const active = state.player.trackId === t.id;
    const playing = active && state.player.playing;
    const title = trackTitle(t);
    const srcIcon = t.source === 'youtube' ? ICONS.smartDisplay
      : t.source === 'catalog' ? ICONS.queueMusic
      : t.source === 'generated' ? ICONS.graphicEq
      : ICONS.smartphone;
    const indicator = playing
      ? '<span class="vt-bars"><i></i><i></i><i></i></span>'
      : ICONS.play;

    return `
      <div class="vt-track-row ${active ? 'is-active' : ''}">
        <button type="button" class="vt-track-main" data-action="${t.isGenerated ? 'gen-play-saved' : 'track-play'}" data-id="${t.id}" aria-label="${playing ? tr('Пауза', 'Pause') : tr('Слушать', 'Play')} «${esc(title)}»">
          <span class="vt-track-icon">${indicator}</span>
          <span class="vt-grow">
            <span class="vt-track-name" style="display:block">${esc(title)}</span>
            <span class="vt-track-meta">
              ${showSourceIcon ? `<span class="vt-track-src-ico">${srcIcon}</span>` : ''}
              <span class="vt-duration">${t.durationSec ? formatDurationShort(t.durationSec) : t.isGenerated ? tr('сейчас', 'now') : t.source === 'catalog' ? 'GitHub' : t.source === 'builtin' ? tr('Встроенный звук', 'Built-in sound') : tr('С устройства', 'From device')}</span>
            </span>
          </span>
        </button>
        ${showFav ? `
          <button type="button" class="vt-icon-btn is-sm ${t.favorite ? 'is-accent' : ''}" data-action="track-fav" data-id="${t.id}" aria-label="${t.favorite ? tr('Убрать из избранного', 'Remove from favorites') : tr('Добавить в избранное', 'Add to favorites')}">
            ${t.favorite ? ICONS.heartFill : ICONS.heart}
          </button>
        ` : ''}
        <button type="button" class="vt-icon-btn is-sm" data-action="track-menu" data-id="${t.id}" data-ctx="${menuContext}" aria-label="${tr('Действия с треком', 'Track actions')}">${ICONS.more}</button>
      </div>
    `;
  }

  function renderMusicScreen() {
    const tabs = [
      { id: 'library', label: tr('Моя коллекция', 'My Collection') },
      { id: 'catalog', label: tr('Каталог', 'Catalog') },
      { id: 'generator', label: tr('Генератор', 'Generator') }
    ];

    let body = '';
    if (state.musicTab === 'library') {
      const visiblePlaylists = getVisiblePlaylists();
      const showYtFilter = state.settings.ytEnabled || state.tracks.some(t => t.source === 'youtube');
      const filters = [
        { id: 'all', label: tr('Все', 'All') },
        { id: 'catalog', label: tr('Из каталога', 'Catalog') },
        { id: 'imported', label: tr('С устройства', 'Device') },
        ...(showYtFilter ? [{ id: 'youtube', label: tr('Скачано с YouTube', 'YouTube') }] : [])
      ];
      const filteredTracks = libraryTracks(state.filter);
      const emptyTexts = {
        all: tr('Треков пока нет. Добавьте файлы с устройства или скачайте трек из каталога.', 'No tracks yet. Add files from your device or grab a playlist from the catalog.'),
        catalog: tr('Добавьте плейлист из каталога.', 'Add a playlist from the catalog.'),
        imported: tr('Треков с устройства пока нет. Нажмите «+ Добавить».', 'No device tracks yet. Tap "+ Add".'),
        youtube: tr('Треков с YouTube пока нет.', 'No YouTube tracks yet.')
      };

      body = `
        <div class="vt-sec-title"><span>${tr('Плейлисты', 'Playlists')}</span></div>
        <div class="vt-pl-grid">
          ${visiblePlaylists.map(pl => {
            return `
              <button type="button" class="vt-pl-card ${pl.isFav ? 'is-fav' : ''}" data-action="open-playlist" data-id="${pl.id}">
                ${renderPlaylistIcon(pl)}
                <span class="vt-pl-card-title">${esc(playlistTitle(pl))}</span>
              </button>
            `;
          }).join('')}
        </div>
        ${visiblePlaylists.length <= 1 && state.catalogStatus === 'loading' ? `<div class="vt-subtitle is-sm" role="status" style="margin:2px 0 12px">${tr('Загружаем плейлисты с GitHub…', 'Loading playlists from GitHub…')}</div>` : ''}
        ${visiblePlaylists.length <= 1 && state.catalogStatus === 'error' ? `<div class="vt-row-between" style="margin:2px 0 12px;gap:8px"><div class="vt-subtitle is-sm" role="status" style="margin:0">${tr('Не удалось загрузить плейлисты с GitHub.', 'Could not load playlists from GitHub.')}</div><button type="button" class="vt-text-btn" style="flex:none" data-action="catalog-refresh">${tr('Обновить', 'Retry')}</button></div>` : ''}

        <div class="vt-sec-title">
          <span>${tr('Треки', 'Tracks')}</span>
          <button type="button" class="vt-text-btn" data-action="open-add-track">${tr('+ Добавить', '+ Add')}</button>
        </div>

        <div class="vt-lib-filters" role="tablist">
          ${filters.map(f => `
            <button type="button" class="vt-lib-chip ${state.filter === f.id ? 'is-selected' : ''}" data-action="set-filter" data-id="${f.id}">${f.label}</button>
          `).join('')}
        </div>

        ${filteredTracks.length > 0 ? `<div class="vt-subtitle is-sm" style="margin:2px 0 10px">${tr('Удерживайте трек, чтобы создать сеанс', 'Hold a track to create a session')}</div>` : ''}

        ${filteredTracks.length === 0 ? `
          <div class="vt-subtitle is-sm" style="padding:8px 0">${(state.filter === 'all' || state.filter === 'catalog') && state.catalogStatus === 'loading' ? tr('Загружаем треки с GitHub…', 'Loading tracks from GitHub…') : emptyTexts[state.filter]}</div>
        ` : filteredTracks.map(t => renderTrackRow(t, {
          showFav: true,
          showSourceIcon: state.filter === 'all',
          menuContext: 'library'
        })).join('')}
      `;
    } else if (state.musicTab === 'catalog') {
      body = `
        <div class="vt-sec-title">
          <span>${tr('От автора', 'From the author')}</span>
          <button type="button" class="vt-icon-btn" data-action="catalog-refresh" aria-label="${tr('Обновить плейлисты', 'Refresh playlists')}" ${state.catalogStatus === 'loading' ? 'disabled' : ''}>${ICONS.refresh}</button>
        </div>
        ${state.catalogStatus === 'loading' ? `<div class="vt-subtitle" role="status">${tr('Загружаем плейлисты с GitHub…', 'Loading playlists from GitHub…')}</div>` : ''}
        ${state.catalogStatus === 'error' ? `<div class="vt-subtitle" role="status">${tr('GitHub недоступен. Попробуйте обновить каталог или добавьте файлы с устройства.', 'GitHub is unavailable. Try refreshing the catalog or add files from your device.')}</div>` : ''}
        ${state.catalog.map(c => `
          <div class="vt-cat-card">
            <button type="button" class="vt-cat-top" data-action="open-catalog-playlist" data-id="${c.id}">
              <span class="vt-cat-icon">${renderPlaylistIcon(c)}</span>
              <span class="vt-grow">
                <span class="vt-title" style="display:block">${esc(playlistTitle(c))}</span>
                <span class="vt-subtitle" style="display:block;margin-top:1px">${formatTrackCount(c.count)}</span>
              </span>
            </button>
            ${c.added ? `
              <span class="vt-added-pill">${ICONS.check}${tr('Добавлено', 'Added')}</span>
            ` : `
              <button type="button" class="vt-btn-outline" data-action="catalog-add" data-id="${c.id}">
                ${ICONS.plus}${tr('Добавить к себе', 'Add to collection')}
              </button>
            `}
          </div>
        `).join('')}
      `;
    } else {
      const g = state.generator;
      const editingTrack = g.savedTracks.find(t => t.id === g.editingTrackId);
      body = `
        ${editingTrack ? `
          <div class="vt-edit-banner">
            <span class="vt-accent-text" style="display:grid;place-items:center;flex:none">${ICONS.edit}</span>
            <div class="vt-grow">
              <div class="vt-subtitle is-sm vt-accent-text" style="margin:0;font-weight:500">${tr('Режим редактирования', 'Editing mode')}</div>
              <div class="vt-title vt-ellipsis" style="font-size:12.5px">${esc(generatorTrackName(editingTrack.snapshot))}</div>
            </div>
            <button type="button" class="vt-text-btn" data-action="gen-exit-edit">${tr('Выйти', 'Exit')}</button>
          </div>
        ` : ''}

        <div class="vt-sec-title"><span>${tr('Тип звука', 'Sound type')}</span></div>

        <div class="vt-card ${editingTrack ? 'is-highlight' : ''}">
          <div class="vt-gen-grid">
            ${GEN_SIGNALS.map(s => `
              <button type="button" class="vt-choice ${g.signal === s.id ? 'is-selected' : ''}" data-action="gen-signal" data-id="${s.id}">${labelOf(s)}</button>
            `).join('')}
          </div>
          <div class="vt-gen-grid">
            <button type="button" class="vt-gen-tile" data-action="gen-random">
              ${g.randomizedFlash ? ICONS.check : ICONS.shuffle}
              <span>${tr('Случайно', 'Random')}</span>
            </button>
            <button type="button" class="vt-gen-tile" data-action="gen-editor">
              ${ICONS.tune}
              <span>${tr('Редактор', 'Editor')}</span>
            </button>
          </div>
          <button type="button" class="vt-btn-primary" data-action="gen-play" style="margin-bottom:8px">
            ${g.playing ? ICONS.stop : ICONS.play}
            ${g.playing ? tr('Стоп', 'Stop') : tr('Слушать', 'Listen')}
          </button>
          ${editingTrack ? `
            <button type="button" class="vt-btn-primary" data-action="gen-update" style="margin-bottom:8px">
              ${ICONS.save}${tr('Сохранить изменения', 'Save changes')}
            </button>
            <button type="button" class="vt-btn-outline" data-action="gen-save">
              ${tr('Сохранить как новый', 'Save as new')}
            </button>
          ` : `
            <button type="button" class="vt-btn-outline" data-action="gen-save">
              ${ICONS.save}${tr('Сохранить трек', 'Save track')}
            </button>
          `}
        </div>

        ${g.savedTracks.length === 0 ? `
          <div class="vt-empty">
            <div class="vt-empty-ico">${ICONS.graphicEq}</div>
            <div class="vt-title is-lg">${tr('Созданные треки', 'Generated tracks')}</div>
            <div class="vt-subtitle" style="margin-top:6px">${tr('Сохранённые треки появятся здесь', 'Saved tracks will appear here')}</div>
          </div>
        ` : `
          <div class="vt-sec-title"><span>${tr('Созданные треки', 'Generated tracks')}</span></div>
          ${g.savedTracks.map(st => {
            const isEd = g.editingTrackId === st.id;
            const isAct = state.player.trackId === st.id;
            const isPl = isAct && state.player.playing;
            return `
              <div class="vt-track-row ${isEd || isAct ? 'is-active' : ''}">
                <button type="button" class="vt-track-main" data-action="gen-play-saved" data-id="${st.id}">
                  <span class="vt-track-icon">${isAct ? (isPl ? '<span class="vt-bars"><i></i><i></i><i></i></span>' : ICONS.pause) : ICONS.music}</span>
                  <span class="vt-grow">
                    <span class="vt-track-name" style="display:block;white-space:normal">${esc(generatorTrackName(st.snapshot))}</span>
                    <span class="vt-track-meta">${tr('сейчас', 'now')}</span>
                    ${isEd ? `<span class="vt-accent-text" style="display:block;font-size:10.5px;font-weight:500">${tr('Редактируется', 'Editing')}</span>` : ''}
                  </span>
                </button>
                <button type="button" class="vt-icon-btn is-sm" data-action="gen-track-menu" data-id="${st.id}" aria-label="${tr('Действия с треком', 'Track actions')}">${ICONS.more}</button>
              </div>
            `;
          }).join('')}
        `}
      `;
    }

    return `
      <div class="vt-h1" style="margin-bottom:10px">VibraTuner</div>
      <div class="vt-tabs" role="tablist">
        ${tabs.map(t => `
          <button type="button" role="tab" aria-selected="${state.musicTab === t.id}" class="vt-tab ${state.musicTab === t.id ? 'is-active' : ''}" data-action="music-tab" data-id="${t.id}"><span class="vt-tab-label">${t.label}</span></button>
        `).join('')}
      </div>
      ${body}
    `;
  }

  function renderPlaylistDetailView() {
    const sv = state.subView;
    const pl = sv.fromCatalog
      ? state.catalog.find(c => c.id === sv.id)
      : getVisiblePlaylists().find(p => p.id === sv.id);
    if (!pl) {
      state.subView = null;
      return renderMusicScreen();
    }
    const tracks = getPlaylistTracks(pl);
    const current = tracks.find(t => t.id === state.player.trackId);
    const summaryStr = formatTrackCount(tracks.length);
    const canRename = !sv.fromCatalog && !pl.isFav && !pl.isGenerated;

    return `
      <div class="vt-sub-header">
        <button type="button" class="vt-back-btn" data-action="sub-back" aria-label="${tr('Назад', 'Back')}">${ICONS.back}</button>
        <div class="vt-grow">
          <div class="vt-h1">${esc(playlistTitle(pl))}</div>
          <div class="vt-pl-summary">${summaryStr}</div>
        </div>
        ${canRename ? `<button type="button" class="vt-icon-btn is-sm" data-action="playlist-rename" data-id="${pl.id}" aria-label="${tr('Ещё', 'More')}">${ICONS.more}</button>` : ''}
      </div>

      ${sv.fromCatalog && !pl.added ? `
        <div class="vt-card" style="background:#262624">
          <div class="vt-row" style="gap:10px">
            <div class="vt-subtitle" style="margin:0;color:#FAF9F5;flex:1">${tr('Плейлист останется в коллекции до обновления страницы', 'Playlist stays in your collection until the page is refreshed')}</div>
            <button type="button" class="vt-btn-primary vt-btn-auto" data-action="catalog-add" data-id="${pl.id}">${ICONS.plus}${tr('Добавить', 'Add')}</button>
          </div>
        </div>
      ` : ''}

      ${tracks.length && !pl.isGenerated ? `
        <button type="button" class="vt-btn-primary" style="margin-bottom:8px" data-action="playlist-play" data-id="${(current || tracks[0]).id}">
          ${current && state.player.playing ? ICONS.pause + tr('Пауза', 'Pause') : ICONS.play + (current ? tr('Продолжить', 'Resume') : tr('Слушать плейлист', 'Play playlist'))}
        </button>
      ` : ''}
      <button type="button" class="vt-btn-outline" style="margin-bottom:8px" data-action="playlist-schedule" data-id="${pl.id}" ${tracks.length === 0 ? 'disabled' : ''}>
        ${ICONS.alarm}${tr('Запланировать', 'Schedule')}
      </button>

      ${pl.catalogId || sv.fromCatalog ? `
        <div class="vt-subtitle is-sm" style="margin:4px 0 12px">${tr('Треки играют онлайн с GitHub. Скачать их можно в приложении.', 'Tracks stream online from GitHub. You can download them in the app.')}</div>
      ` : '<div style="height:6px"></div>'}

      ${tracks.length === 0 ? `
        <div class="vt-empty">
          <div class="vt-empty-ico">${ICONS.queueMusic}</div>
          <div class="vt-title is-lg">${tr('Плейлист пуст', 'Playlist is empty')}</div>
          <div class="vt-subtitle" style="margin-top:6px">${tr('Добавьте треки из «Моей коллекции» через меню трека', 'Add tracks from "My Collection" via the track menu')}</div>
        </div>
      ` : tracks.map(t => renderTrackRow(t, {
        showFav: !sv.fromCatalog && !pl.isGenerated,
        showSourceIcon: false,
        menuContext: sv.fromCatalog ? 'catalog' : 'playlist'
      })).join('')}
    `;
  }

  function renderSettingsScreen() {
    const s = state.settings;
    const langLabels = { system: tr('Системный', 'System'), ru: 'Русский', en: 'English' };
    const puckName = tr('Шайба 26W', 'Puck 26W');
    const otherBt = s.btDevice === 'ADIN S8BT' ? puckName : 'ADIN S8BT';

    return `
      <div class="vt-h1" style="margin-bottom:6px">${tr('Настройки', 'Settings')}</div>

      <div class="vt-settings-sec">${tr('Громкость', 'Volume')}</div>
      <div class="vt-card">
        <div class="vt-title">${tr('Длительность нарастания', 'Fade-in duration')}</div>
        <div class="vt-subtitle">${tr('Плавное увеличение громкости нужно для вашего комфорта - чтобы не вздрагивать, когда ваш вибродинамик включается по расписанию.', 'Smooth volume fade-in is for your own comfort — so you don\'t flinch when your vibration speaker kicks on by schedule.')}</div>
        <div class="vt-eq-val" data-eq-val="rampSec" style="width:100%;margin-top:8px">${s.rampSec === 0 ? tr('Без нарастания', 'No fade-in') : `${s.rampSec} ${tr('с', 's')}`}</div>
        ${renderM3Slider({ id: 'rampSec', title: tr('Длительность нарастания', 'Fade-in duration'), min: 0, max: 60, step: 1, value: s.rampSec })}
      </div>

      <div class="vt-card">
        <div class="vt-row-between">
          <span class="vt-title vt-grow">${tr('Изменять системную громкость', 'Change system volume')}</span>
          <button type="button" class="vt-switch" role="switch" aria-checked="${s.scheduledFromMax}" aria-label="${tr('Изменять системную громкость', 'Change system volume')}" data-action="set-toggle" data-key="scheduledFromMax"></button>
        </div>
        <div class="vt-subtitle">${tr('Переключите при проблемах со звуком — например, если звуки не играют, или играют слишком громко или слабо.', 'Toggle if you have audio issues — for example, if sounds don\'t play, or play too loud or too quiet.')}</div>
      </div>

      <div class="vt-settings-sec" id="vt-sec-choppy">
        <span>${tr('Прерывистая музыка', 'Intermittent music')}</span>
        <button type="button" class="vt-icon-btn is-sm" data-action="help-topic" data-topic="choppy" aria-label="${tr('Справка', 'Help')}">${ICONS.info}</button>
      </div>
      <div class="vt-card">
        <div class="vt-row-between">
          <span class="vt-title vt-grow">${tr('Включить прерывистую музыку', 'Enable intermittent music')}</span>
          <button type="button" class="vt-switch" role="switch" aria-checked="${s.choppyEnabled}" aria-label="${tr('Прерывистая музыка', 'Intermittent music')}" data-action="set-toggle" data-key="choppyEnabled"></button>
        </div>
        <div class="vt-field-grid">
          <div class="vt-field">
            <label for="vt-chop-play">${tr('Интервал музыки (мин)', 'Music interval (min)')}</label>
            <input id="vt-chop-play" class="vt-input" type="number" min="1" max="999" value="${s.choppyPlayMin}" data-input="choppyPlayMin">
          </div>
          <div class="vt-field">
            <label for="vt-chop-pause">${tr('Пауза (мин)', 'Pause (min)')}</label>
            <input id="vt-chop-pause" class="vt-input" type="number" min="1" max="999" value="${s.choppyPauseMin}" data-input="choppyPauseMin">
          </div>
        </div>
        <div class="vt-subtitle" style="margin-top:8px" id="vt-choppy-desc">${tr(
          `Каждые ${s.choppyPlayMin} мин музыка внезапно прерывается на ${s.choppyPauseMin} мин, затем продолжается с той же позиции.`,
          `Every ${s.choppyPlayMin} min the music abruptly stops for ${s.choppyPauseMin} min, then resumes from the same spot.`
        )}</div>
      </div>

      <div class="vt-settings-sec" id="vt-sec-bt">Bluetooth</div>
      <div class="vt-card">
        <div class="vt-row-between">
          <span class="vt-title vt-grow">${tr('Только с выбранной колонкой', 'Only with selected speaker')}</span>
          <button type="button" class="vt-switch" role="switch" aria-checked="${s.btOnly}" aria-label="${tr('Только с выбранной колонкой', 'Only with selected speaker')}" data-action="set-toggle" data-key="btOnly"></button>
        </div>
        <div class="vt-subtitle">${tr('Сеансы и микрозвуки запускаются только при подключении к выбранной колонке по Bluetooth. Уходя из дома, просто отключитесь от неё. Останавливать расписание не нужно.', 'Sessions and microsounds only start when connected to the selected speaker over Bluetooth. When leaving home, just disconnect from it. No need to turn off the schedule.')}</div>
        ${s.btOnly ? `
          <div class="vt-field" style="margin-top:10px">
            <label for="vt-bt-name">${tr('Название устройства', 'Device name')}</label>
            <input id="vt-bt-name" class="vt-input" type="text" value="${esc(s.btDevice)}" data-input="btDevice">
          </div>
          <div class="vt-chips" style="margin:8px 0 4px">
            <button type="button" class="vt-chip" data-action="bt-device" data-id="${otherBt}">${otherBt}</button>
          </div>
          <div class="vt-row-between" style="margin-top:4px">
            <span class="vt-subtitle ${s.btConnected ? 'vt-accent-text' : 'vt-soft-text'}" style="margin:0">
              ${!s.btDevice.trim()
                ? tr('Укажите название устройства.', 'Enter a device name.')
                : s.btConnected
                  ? tr(`Подключено к «${esc(s.btDevice)}»`, `Connected to "${esc(s.btDevice)}"`)
                  : tr(`Расписание приостановлено. Подключите «${esc(s.btDevice)}» по Bluetooth.`, `Schedule paused. Connect "${esc(s.btDevice)}" via Bluetooth.`)}
            </span>
            <button type="button" class="vt-text-btn" style="flex:none" data-action="bt-sim-toggle">
              ${s.btConnected ? tr('Откл.', 'Disconn.') : tr('Подкл.', 'Connect')}
            </button>
          </div>
        ` : ''}
      </div>

      <div class="vt-settings-sec">${tr('Загрузка с YouTube (бета)', 'YouTube downloads (beta)')}</div>
      <div class="vt-card">
        <div class="vt-row-between">
          <span class="vt-title vt-grow">${tr('Включить плагин', 'Enable plugin')}</span>
          <button type="button" class="vt-switch" role="switch" aria-checked="${s.ytEnabled}" aria-label="${tr('Включить плагин YouTube', 'Enable YouTube plugin')}" data-action="set-toggle" data-key="ytEnabled"></button>
        </div>
        <div class="vt-subtitle">${tr('Плагин позволяет скачивать аудиодорожки с YouTube по ссылке прямо в «Мою коллекцию». Чтобы загрузить трек, нажмите «+ Добавить» на вкладке «Моя коллекция».', 'The plugin lets you download audio tracks from YouTube by link straight into "My Collection". To download a track, tap "+ Add" on the "My Collection" tab.')}</div>
        ${s.ytEnabled ? `
          <div class="vt-subtitle" style="margin:12px 0 8px;color:#FAF9F5">${tr('Готово', 'Ready')} · yt-dlp ${s.ytVersion}</div>
          <button type="button" class="vt-btn-outline" style="margin-bottom:8px" data-action="yt-check-update">${tr('Обновить yt-dlp', 'Update yt-dlp')}</button>
        ` : '<div style="height:8px"></div>'}
        <button type="button" class="vt-btn-outline" data-action="yt-manage">${tr('Удалить плагин', 'Uninstall plugin')}</button>
      </div>

      <div class="vt-settings-sec">${tr('Память', 'Storage')}</div>
      <button type="button" class="vt-card is-clickable" data-action="open-storage">
        <div class="vt-title">${tr('Управление памятью', 'Storage management')}</div>
        <div class="vt-subtitle is-sm">${tr('Плагин YouTube, скачанные плейлисты, треки и кеш', 'YouTube plugin, downloaded playlists, tracks, and cache')}</div>
      </button>

      <div class="vt-settings-sec">${tr('Надёжность', 'Reliability')}</div>
      <button type="button" class="vt-card is-clickable" data-action="open-reliability">
        <div class="vt-title">${tr('Проверка надёжности в фоне', 'Background reliability check')}</div>
        <div class="vt-subtitle is-sm">${tr('Статусы точных будильников, уведомлений и оптимизации батареи', 'Status of exact alarms, notifications, and battery optimization')}</div>
      </button>

      <div class="vt-settings-sec">${tr('Обновления', 'Updates')}</div>
      <div class="vt-card">
        <div class="vt-row-between">
          <span class="vt-title vt-grow">${tr('Автопроверка обновлений', 'Auto-check for updates')}</span>
          <button type="button" class="vt-switch" role="switch" aria-checked="${s.autoUpdate}" aria-label="${tr('Автопроверка обновлений', 'Auto-check for updates')}" data-action="set-toggle" data-key="autoUpdate"></button>
        </div>
        <div class="vt-subtitle">${tr('Раз в сутки, через GitHub Releases', 'Once a day, via GitHub Releases')}</div>
      </div>

      <div class="vt-settings-sec">${tr('Язык', 'Language')}</div>
      <button type="button" class="vt-card is-clickable" data-action="open-language">
        <div class="vt-row-between">
          <div class="vt-grow">
            <div class="vt-title">${langLabels[s.language]}</div>
            <div class="vt-subtitle is-sm">${tr('По умолчанию зависит от языка системы', 'Follows system language by default')}</div>
          </div>
          <span class="vt-icon-btn" style="width:24px;height:24px;pointer-events:none">${ICONS.dropDown}</span>
        </div>
      </button>

      <div class="vt-settings-sec">${tr('О приложении', 'About')}</div>
      <div class="vt-card">
        <div class="vt-subtitle" style="margin:0 0 8px">${tr('Приложение в тестировании: ошибки возможны, и некоторые функции могут работать не так, как задумано. Если что-то пошло не так — напишите об этом.', 'The app is in testing: bugs are possible, and some features may not work as intended. If something goes wrong, let me know.')}</div>
        <a class="vt-web-link" href="https://t.me/VibraTuner?direct" target="_blank" rel="noopener">${tr('Написать в Telegram', 'Message on Telegram')}</a>
        <a class="vt-web-link" href="https://vibratuner.github.io/" target="_blank" rel="noopener">${tr('Сайт VibraTuner', 'VibraTuner website')}</a>
        <a class="vt-web-link" href="https://github.com/anichivo/VibraTuner" target="_blank" rel="noopener">GitHub</a>
        <div class="vt-subtitle" style="margin-top:8px">${tr('Версия: 1.0', 'Version: 1.0')}</div>
      </div>
    `;
  }

  function renderStorageSubView() {
    const dlPlaylists = state.playlists.filter(p => p.downloaded && p.sizeMb > 0);
    const ytTracks = state.tracks.filter(t => t.source === 'youtube');
    const plMb = dlPlaylists.reduce((s, p) => s + p.sizeMb, 0);
    const ytMb = ytTracks.length * 4.2;
    const pluginMb = 98.6;
    const totalMb = plMb + ytMb + pluginMb + state.settings.cacheMb;
    const fmt = formatMb;

    return `
      <div class="vt-sub-header is-center">
        <button type="button" class="vt-back-btn" data-action="sub-back" aria-label="${tr('Назад', 'Back')}">${ICONS.back}</button>
        <div class="vt-h1">${tr('Память', 'Storage')}</div>
      </div>

      <div class="vt-card">
        <div class="vt-subtitle" style="margin:0">${tr('Занято на устройстве', 'Used on device')}</div>
        <div class="vt-accent-text vt-tnum" style="font-size:20px;font-weight:600;margin:4px 0 8px">${fmt(totalMb)}</div>
        <div class="vt-row-between vt-subtitle"><span>${tr('Скачанные плейлисты', 'Downloaded playlists')}</span><span style="color:#FAF9F5;font-weight:500">${fmt(plMb)}</span></div>
        <div class="vt-row-between vt-subtitle"><span>${tr('Треки с YouTube', 'YouTube tracks')}</span><span style="color:#FAF9F5;font-weight:500">${fmt(ytMb)}</span></div>
        <div class="vt-row-between vt-subtitle"><span>${tr('Плагин YouTube', 'YouTube plugin')}</span><span style="color:#FAF9F5;font-weight:500">${fmt(pluginMb)}</span></div>
        <div class="vt-row-between vt-subtitle"><span>${tr('Кеш приложения', 'App cache')}</span><span style="color:#FAF9F5;font-weight:500">${fmt(state.settings.cacheMb)}</span></div>
      </div>

      <div class="vt-settings-sec">${tr('Плагин YouTube', 'YouTube plugin')}</div>
      <div class="vt-card">
        <div class="vt-title">${tr('Установлен', 'Installed')} · ${fmt(pluginMb)}</div>
        <div class="vt-subtitle is-sm" style="margin-bottom:10px">${tr('Размер APK и библиотек плагина; данные движка управляются системой', 'Size of plugin APK and libraries; engine data is managed by the system')}</div>
        <button type="button" class="vt-btn-outline" data-action="yt-manage">${tr('Удалить плагин', 'Uninstall plugin')}</button>
      </div>

      <div class="vt-settings-sec">${tr('Скачанные плейлисты', 'Downloaded playlists')}</div>
      <div class="vt-card">
        ${dlPlaylists.length === 0 ? `<div class="vt-subtitle" style="margin:0">${tr('Скачанных плейлистов нет', 'No downloaded playlists')}</div>` : dlPlaylists.map((p, idx) => `
          ${idx > 0 ? '<div class="vt-divider"></div>' : ''}
          <div class="vt-row-between" style="padding:3px 0">
            <div class="vt-grow">
              <div class="vt-title">${esc(playlistTitle(p))}</div>
              <div class="vt-subtitle is-sm">${formatTrackCount((p.trackIds || []).length)} · ${fmt(p.sizeMb)}</div>
            </div>
            <button type="button" class="vt-icon-btn is-sm is-error" data-action="storage-del-pl" data-id="${p.id}" aria-label="${tr('Удалить', 'Delete')} «${esc(playlistTitle(p))}»">${ICONS.trash}</button>
          </div>
        `).join('')}
      </div>

      <div class="vt-settings-sec">${tr('Треки с YouTube', 'YouTube tracks')}</div>
      <div class="vt-card">
        ${ytTracks.length === 0 ? `<div class="vt-subtitle" style="margin:0">${tr('Скачанных треков с YouTube нет', 'No downloaded YouTube tracks')}</div>` : ytTracks.map((t, idx) => `
          ${idx > 0 ? '<div class="vt-divider"></div>' : ''}
          <div class="vt-row-between" style="padding:3px 0">
            <div class="vt-grow">
              <div class="vt-title vt-ellipsis">${esc(trackTitle(t))}</div>
              <div class="vt-subtitle is-sm">${fmt(4.2)}</div>
            </div>
            <button type="button" class="vt-icon-btn is-sm is-error" data-action="track-delete" data-id="${t.id}" aria-label="${tr('Удалить', 'Delete')} «${esc(trackTitle(t))}»">${ICONS.trash}</button>
          </div>
        `).join('')}
      </div>

      <div class="vt-settings-sec">${tr('Кеш приложения', 'App cache')}</div>
      <div class="vt-card">
        <div class="vt-title">${fmt(state.settings.cacheMb)}</div>
        <div class="vt-subtitle is-sm" style="margin-bottom:10px">${tr('Иконки плейлистов и временные файлы', 'Playlist icons and temporary files')}</div>
        <button type="button" class="vt-btn-outline" data-action="storage-clear-cache" ${state.settings.cacheMb === 0 ? 'disabled' : ''}>${tr('Очистить кеш', 'Clear cache')}</button>
      </div>
    `;
  }

  function renderReliabilitySubView() {
    const r = state.settings.reliability;
    const rows = [
      {
        key: 'exactAlarm', icon: 'alarm', title: tr('Точные будильники', 'Exact alarms'),
        ok: r.exactAlarm, okText: tr('Выдано', 'Granted'), badText: tr('Не выдано', 'Not granted'),
        okDesc: tr('Сеансы будут срабатывать строго в назначенное время.', 'Sessions will trigger right on schedule.'),
        badDesc: tr('Необходимо предоставить разрешение для точного срабатывания сеансов.', 'Permission is required so sessions trigger on time.'),
        btnText: r.exactAlarm ? null : tr('Открыть настройки', 'Open settings')
      },
      {
        key: 'notifications', icon: 'notifications', title: tr('Уведомления', 'Notifications'),
        ok: r.notifications, okText: tr('Выдано', 'Granted'), badText: tr('Отключены', 'Disabled'),
        okDesc: tr('Уведомление с текущим звуком и кнопкой «Остановить» доступно в шторке.', 'A notification showing the current sound and a "Stop" button is available in the shade.'),
        badDesc: tr('Без разрешения уведомление о текущем звуке не появится; воспроизведение продолжает работать.', 'Without permission, the playback notification will not appear; playback still works.'),
        btnText: r.notifications ? null : tr('Открыть настройки', 'Open settings')
      },
      {
        key: 'batteryUnrestricted', icon: 'batteryAlert', title: tr('Оптимизация батареи', 'Battery optimization'),
        ok: r.batteryUnrestricted, okText: tr('Отключена', 'Disabled'), badText: tr('Включена', 'Enabled'),
        okDesc: tr('Система не ограничивает работу сеансов в фоне.', 'The system does not restrict background sessions.'),
        badDesc: tr('Рекомендуется отключить оптимизацию заряда, чтобы система не откладывала срабатывание сеансов.', 'It is recommended to disable battery optimization so Android does not delay scheduled sessions.'),
        btnText: tr('Настройки батареи', 'Battery settings')
      }
    ];
    return `
      <div class="vt-sub-header is-center">
        <button type="button" class="vt-back-btn" data-action="sub-back" aria-label="${tr('Назад', 'Back')}">${ICONS.back}</button>
        <div class="vt-h1">${tr('Надёжность работы', 'Background reliability')}</div>
      </div>
      ${rows.map(item => `
        <div class="vt-card">
          <div class="vt-row" style="margin-bottom:6px">
            <span class="${item.ok ? 'vt-accent-text' : 'vt-error-text'}" style="width:20px;height:20px;flex:none;display:grid;place-items:center">${ICONS[item.icon]}</span>
            <span class="vt-title vt-grow">${item.title}</span>
            <span class="${item.ok ? 'vt-accent-text' : 'vt-error-text'}" style="font-size:11.5px;font-weight:500">${item.ok ? item.okText : item.badText}</span>
          </div>
          <div class="vt-subtitle" style="margin:0${item.btnText ? ';margin-bottom:10px' : ''}">${item.ok ? item.okDesc : item.badDesc}</div>
          ${item.btnText ? `<button type="button" class="vt-btn-outline" data-action="rel-toggle" data-key="${item.key}">${item.btnText}</button>` : ''}
        </div>
      `).join('')}
    `;
  }

  function renderMiniPlayer() {
    if (!state.player.trackId) return '';
    const sleepActive = state.player.sleepTimerSecLeft > 0;
    const sleepBtn = `
      <button type="button" class="vt-sleep-btn ${sleepActive ? 'is-on' : ''}" data-action="open-sleep-timer" aria-label="${tr('Таймер выключения', 'Sleep timer')}">
        ${ICONS.timer}
        ${sleepActive ? `<span>${formatCountdown(state.player.sleepTimerSecLeft)}</span>` : ''}
      </button>
    `;

    if (state.player.trackId === '__live_gen__') {
      return `
        <div class="vt-mini is-live">
          <div class="vt-mini-top">
            <button type="button" class="vt-mini-title" data-action="mini-open-gen">${tr('Генератор', 'Generator')}</button>
            <button type="button" class="vt-icon-btn is-accent" data-action="gen-play" aria-label="${state.generator.playing ? tr('Пауза', 'Pause') : tr('Воспроизвести', 'Play')}">${state.generator.playing ? ICONS.pause : ICONS.play}</button>
            ${sleepBtn}
          </div>
        </div>
      `;
    }
    const trk = state.tracks.find(t => t.id === state.player.trackId);
    if (!trk) return '';
    const pct = trk.durationSec ? Math.min(100, Math.round(state.player.positionSec / trk.durationSec * 100)) : 0;
    const modeIcon = state.player.mode === 'shuffle' ? ICONS.shuffle
      : state.player.mode === 'repeat_one' ? ICONS.repeatOne : ICONS.repeat;

    return `
      <div class="vt-mini">
        <div class="vt-mini-top">
          <button type="button" class="vt-mini-title" data-action="mini-jump"><span class="vt-mini-time">${trk.durationSec ? formatDurationShort(state.player.positionSec) + ' / ' + formatDurationShort(trk.durationSec) : state.player.playing ? tr('Загрузка…', 'Loading…') : tr('Пауза', 'Paused')}</span> · ${esc(trackTitle(trk))}</button>
          ${sleepBtn}
        </div>
        <div class="vt-mini-seek">
          <div class="vt-mini-track"><div class="vt-mini-fill" style="width:${pct}%"></div></div>
          <div class="vt-mini-dot" style="left:${pct}%"></div>
          <input type="range" class="vt-range" data-slider="miniSeek" min="0" max="100" value="${pct}" ${trk.durationSec ? '' : 'disabled'} aria-label="${tr('Позиция воспроизведения', 'Playback position')}">
        </div>
        <div class="vt-mini-controls">
          <button type="button" class="vt-icon-btn ${state.player.mode !== 'off' ? 'is-accent' : ''}" data-action="mini-mode" aria-label="${tr('Режим воспроизведения', 'Playback mode')}">${modeIcon}</button>
          <div class="vt-mini-center">
            <button type="button" class="vt-icon-btn" style="color:#FAF9F5" data-action="mini-prev" aria-label="${tr('Предыдущий', 'Previous')}">${ICONS.prev}</button>
            <button type="button" class="vt-play-circle" data-action="mini-toggle" aria-label="${state.player.playing ? tr('Пауза', 'Pause') : tr('Воспроизвести', 'Play')}">${state.player.playing ? ICONS.pause : ICONS.play}</button>
            <button type="button" class="vt-icon-btn" style="color:#FAF9F5" data-action="mini-next" aria-label="${tr('Следующий', 'Next')}">${ICONS.next}</button>
          </div>
          <button type="button" class="vt-icon-btn ${trk.favorite ? 'is-accent' : ''}" data-action="track-fav" data-id="${trk.id}" aria-label="${tr('Избранное', 'Favorites')}">${trk.favorite ? ICONS.heartFill : ICONS.heart}</button>
        </div>
      </div>
    `;
  }

  /* ==================== GENERATOR STEPPER & PICKERS ==================== */
  function renderGenStepper(key) {
    const spec = getGenControlSpec(key);
    if (!spec) return '';
    const frac = genFraction(spec.value, spec.min, spec.max, spec.log);
    const canDec = spec.value > spec.min;
    const canInc = spec.value < spec.max;
    return `
      <div class="vt-stepper-row">
        <span class="vt-stepper-label">${spec.label}</span>
        <div class="vt-stepper">
          <button type="button" class="vt-stepper-btn" data-action="gen-step" data-key="${key}" data-dir="-1" aria-label="${spec.label}, ${tr('уменьшить', 'decrease')}" ${canDec ? '' : 'disabled'}>${ICONS.minus}</button>
          <span class="vt-stepper-div"></span>
          <button type="button" class="vt-stepper-val" data-action="gen-open-slider" data-key="${key}" aria-label="${tr('Открыть ползунок', 'Open slider')}: ${spec.label}">
            <strong data-gen-val="${key}">${spec.fmt(spec.value)}</strong>
            <span class="vt-stepper-bar"><span data-gen-bar="${key}" style="width:${(frac * 100).toFixed(1)}%"></span></span>
          </button>
          <span class="vt-stepper-div"></span>
          <button type="button" class="vt-stepper-btn" data-action="gen-step" data-key="${key}" data-dir="1" aria-label="${spec.label}, ${tr('увеличить', 'increase')}" ${canInc ? '' : 'disabled'}>${ICONS.plus}</button>
        </div>
      </div>
    `;
  }

  function renderWheelHtml(id, values, selected, disabled = false) {
    const idx = Math.max(0, values.indexOf(selected));
    const offsets = [-2, -1, 0, 1, 2];
    const items = offsets.map(off => {
      const i = (idx + off + values.length) % values.length;
      const val = values[i];
      return `<button type="button" class="vt-wheel-item ${off === 0 ? 'is-selected' : ''}" data-action="wheel-pick" data-wheel="${id}" data-val="${val}">${pad2(val)}</button>`;
    }).join('');
    return `
      <div class="vt-wheel ${disabled ? 'is-disabled' : ''}" data-wheel-box="${id}">
        <div class="vt-wheel-band"></div>
        ${items}
      </div>
    `;
  }

  /* ==================== OVERLAYS & SUB-OVERLAYS ==================== */
  function renderOverlayBox(ov, isSub = false) {
    if (!ov) return '';
    const backdropAttr = isSub ? 'data-sub-backdrop' : 'data-overlay-backdrop';
    const closeAct = isSub ? 'close-sub' : 'close-overlay';

    // Dropdown menus (AppActionMenu)
    if (ov.type === 'addMenu') {
      const ytLocked = !state.settings.ytEnabled;
      return `
        <div class="vt-overlay is-menu" ${backdropAttr}>
          <div class="vt-dropdown" style="top:195px;right:14px">
            <button type="button" class="vt-dropdown-item" data-action="import-file">${tr('Выбрать файлы', 'Choose files')}</button>
            <button type="button" class="vt-dropdown-item" data-action="import-folder">${tr('Выбрать папку целиком', 'Choose entire folder')}</button>
            <button type="button" class="vt-dropdown-item" data-action="open-yt-dialog">
              <span>${tr('Скачать с YouTube', 'Download from YouTube')}</span>
              ${ytLocked ? ICONS.lock : ''}
            </button>
          </div>
        </div>
      `;
    }

    if (ov.type === 'trackMenu') {
      const trk = state.tracks.find(t => t.id === ov.trackId);
      if (!trk) return '';
      return `
        <div class="vt-overlay is-menu" ${backdropAttr}>
          <div class="vt-dropdown" style="bottom:120px;right:14px">
            <button type="button" class="vt-dropdown-item" data-action="track-schedule" data-id="${trk.id}">${tr('Создать сеанс…', 'Create session…')}</button>
            <button type="button" class="vt-dropdown-item" data-action="track-add-to-pl" data-id="${trk.id}">${tr('Добавить в плейлист…', 'Add to playlist…')}</button>
            ${ov.ctx === 'library' ? `
              <div class="vt-dropdown-div"></div>
              <button type="button" class="vt-dropdown-item is-danger" data-action="track-delete" data-id="${trk.id}">${tr('Удалить', 'Delete')}</button>
            ` : ov.ctx === 'playlist' ? `
              <div class="vt-dropdown-div"></div>
              <button type="button" class="vt-dropdown-item is-danger" data-action="track-remove-pl" data-id="${trk.id}">${tr('Удалить из плейлиста', 'Remove from playlist')}</button>
            ` : ''}
          </div>
        </div>
      `;
    }

    if (ov.type === 'genTrackMenu') {
      const st = state.generator.savedTracks.find(t => t.id === ov.trackId);
      if (!st) return '';
      const isEd = state.generator.editingTrackId === st.id;
      return `
        <div class="vt-overlay is-menu" ${backdropAttr}>
          <div class="vt-dropdown" style="bottom:120px;right:14px">
            <button type="button" class="vt-dropdown-item" data-action="${isEd ? 'gen-exit-edit' : 'gen-edit-saved'}" data-id="${st.id}">${isEd ? tr('Выйти из редактирования', 'Exit editing') : tr('Редактировать', 'Edit')}</button>
            <div class="vt-dropdown-div"></div>
            <button type="button" class="vt-dropdown-item is-danger" data-action="gen-del-saved" data-id="${st.id}">${tr('Удалить', 'Delete')}</button>
          </div>
        </div>
      `;
    }

    // Generator Settings Bottom Sheet (matches editor.png 1:1!)
    if (ov.type === 'genEditor') {
      const g = state.generator;
      const sig = GEN_SIGNALS.find(s => s.id === g.signal) || GEN_SIGNALS[0];
      const matchedPreset = GEN_PRESETS.find(p =>
        p.signal === g.signal && p.hz === g.hz && p.rhythm === g.rhythm &&
        p.length === g.length && p.motion === g.motion &&
        (p.rhythm === 'continuous' || p.rhythm === 'random' || p.bpm === g.bpm)
      )?.id || null;

      return `
        <div class="vt-overlay" ${backdropAttr}>
          <div class="vt-bsheet">
            <div class="vt-drag-handle"></div>
            <div class="vt-sheet-title">${tr('Редактор', 'Editor')}</div>
            <div class="vt-sheet-body">
              <div class="vt-card">
                <div class="vt-title" style="margin-bottom:8px">${tr('Пресеты', 'Presets')}</div>
                <div class="vt-gen-grid is-3">
                  ${GEN_PRESETS.map(p => `
                    <button type="button" class="vt-choice ${matchedPreset === p.id ? 'is-selected' : ''}" data-action="gen-preset" data-id="${p.id}">${labelOf(p)}</button>
                  `).join('')}
                </div>
              </div>

              <div class="vt-card">
                <div class="vt-title" style="margin-bottom:8px">${tr('Ритм', 'Rhythm')}</div>
                <div class="vt-gen-rhythm-rows">
                  <div class="vt-gen-rhythm-row cols-3">
                    ${GEN_RHYTHMS.slice(0, 3).map(r => `
                      <button type="button" class="vt-choice ${g.rhythm === r.id ? 'is-selected' : ''}" data-action="gen-rhythm" data-id="${r.id}">${labelOf(r)}</button>
                    `).join('')}
                  </div>
                  <div class="vt-gen-rhythm-row cols-2">
                    ${GEN_RHYTHMS.slice(3).map(r => `
                      <button type="button" class="vt-choice ${g.rhythm === r.id ? 'is-selected' : ''}" data-action="gen-rhythm" data-id="${r.id}">${labelOf(r)}</button>
                    `).join('')}
                  </div>
                </div>
              </div>

              ${g.signal !== 'noise' ? `
                <div class="vt-card">
                  ${renderGenStepper('hz')}
                  ${sig.isBass ? renderGenStepper('motion') : ''}
                </div>
              ` : ''}

              ${g.rhythm !== 'continuous' ? `
                <div class="vt-card">
                  ${g.rhythm === 'random' ? `
                    ${renderGenStepper('minGapMs')}
                    ${renderGenStepper('maxGapMs')}
                  ` : renderGenStepper('bpm')}
                  ${renderGenStepper('length')}
                  ${g.rhythm === 'groove' ? `
                    ${renderGenStepper('variety')}
                    ${renderGenStepper('percussion')}
                  ` : ''}
                </div>
              ` : ''}
            </div>
            <div class="vt-sheet-actions is-equal">
              <button type="button" class="vt-btn-outline" data-action="gen-play">${g.playing ? ICONS.stop : ICONS.play}${g.playing ? tr('Стоп', 'Stop') : tr('Слушать', 'Listen')}</button>
              <button type="button" class="vt-btn-primary" data-action="${closeAct}">${tr('Готово', 'Done')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // GeneratorControl Slider Dialog (AlertDialog opened when tapping value slot)
    if (ov.type === 'genSliderDialog') {
      const spec = getGenControlSpec(ov.key);
      if (!spec) return '';
      const frac = genFraction(spec.value, spec.min, spec.max, spec.log);
      return `
        <div class="vt-overlay is-center" ${backdropAttr}>
          <div class="vt-dialog">
            <div class="vt-sheet-title">${spec.label}</div>
            <div class="vt-row-between">
              <button type="button" class="vt-stepper-btn" data-action="gen-step" data-key="${ov.key}" data-dir="-1">${ICONS.minus}</button>
              <span class="vt-accent-text vt-tnum" style="font-size:21px;font-weight:600" data-eq-val="genDialogVal">${spec.fmt(spec.value)}</span>
              <button type="button" class="vt-stepper-btn" data-action="gen-step" data-key="${ov.key}" data-dir="1">${ICONS.plus}</button>
            </div>
            <div>
              ${renderM3Slider({ id: `genDlg:${ov.key}`, title: spec.label, min: 0, max: 1, step: 0.004, value: frac })}
              <div class="vt-row-between vt-subtitle is-sm" style="margin-top:0">
                <span>${spec.fmt(spec.min)}</span>
                <span>${spec.fmt(spec.max)}</span>
              </div>
            </div>
            <div class="vt-sheet-actions">
              <button type="button" class="vt-text-btn" data-action="${closeAct}">${tr('Готово', 'Done')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // TimePickerSheet (WheelPickerSheet — 2 wheels HH : MM)
    if (ov.type === 'timeWheel') {
      const hours = Array.from({ length: 24 }, (_, i) => i);
      const mins = Array.from({ length: 60 }, (_, i) => i);
      return `
        <div class="vt-overlay" ${backdropAttr}>
          <div class="vt-bsheet">
            <div class="vt-drag-handle"></div>
            <div class="vt-sheet-title">${esc(ov.title || tr('Выбор времени', 'Select time'))}</div>
            <div class="vt-wheels">
              ${renderWheelHtml('hour', hours, ov.hour)}
              <span class="vt-wheel-colon">:</span>
              ${renderWheelHtml('minute', mins, ov.minute)}
            </div>
            <div class="vt-sheet-actions">
              <button type="button" class="vt-btn-outline vt-btn-auto" data-action="${closeAct}">${tr('Отмена', 'Cancel')}</button>
              <button type="button" class="vt-btn-primary vt-btn-auto" data-action="time-wheel-confirm">${tr('Готово', 'Done')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // AlarmDurationPickerSheet (Preset chips + 2 wheels HH MM + live preview)
    if (ov.type === 'durationWheel') {
      const totalMin = Math.max(1, Math.min(1440, ov.hours * 60 + ov.minutes));
      const hours = Array.from({ length: 25 }, (_, i) => i);
      const mins = Array.from({ length: 60 }, (_, i) => i);
      const minDisabled = ov.hours === 24;
      return `
        <div class="vt-overlay" ${backdropAttr}>
          <div class="vt-bsheet">
            <div class="vt-drag-handle"></div>
            <div class="vt-sheet-title">${esc(ov.title || tr('Длительность', 'Duration'))}</div>
            <div class="vt-sheet-body">
              ${ov.showPresets ? `
                <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
                  ${DURATION_PRESETS.map(p => `
                    <button type="button" class="vt-chip ${totalMin === p ? 'is-selected' : ''}" style="min-height:30px;padding:0 10px;font-size:11.5px" data-action="dur-preset" data-min="${p}">${formatAlarmDuration(p)}</button>
                  `).join('')}
                </div>
              ` : ''}
              <div class="vt-wheels">
                ${renderWheelHtml('durHour', hours, ov.hours)}
                ${renderWheelHtml('durMin', mins, minDisabled ? 0 : ov.minutes, minDisabled)}
              </div>
              <div class="vt-wheel-preview">${formatAlarmDuration(totalMin)}</div>
            </div>
            <div class="vt-sheet-actions">
              <button type="button" class="vt-btn-outline vt-btn-auto" data-action="${closeAct}">${tr('Отмена', 'Cancel')}</button>
              <button type="button" class="vt-btn-primary vt-btn-auto" data-action="dur-wheel-confirm">${tr('Готово', 'Done')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // SoundPickerDialog (shared picker for tracks, playlists, microsounds, speaker sound)
    if (ov.type === 'soundPicker') {
      return `
        <div class="vt-overlay is-center" ${backdropAttr}>
          <div class="vt-picker-dialog">
            <div class="vt-picker-head">
              <div class="vt-sheet-title">${esc(ov.title)}</div>
              ${ov.allowImport ? `
                <button type="button" class="vt-picker-import" data-action="picker-import">
                  ${ICONS.plus}${tr('Добавить с устройства', 'Add from device')}
                </button>
              ` : ''}
            </div>
            <div class="vt-picker-list">
              ${ov.items.map(it => {
                const sel = ov.pendingKey === it.key;
                return `
                  <div class="vt-picker-row ${sel ? 'is-selected' : ''} ${it.disabled ? 'is-disabled' : ''}" data-action="picker-select" data-key="${esc(it.key)}">
                    <span class="vt-radio-circle">${sel ? ICONS.check : ''}</span>
                    <div class="vt-grow">
                      <div class="vt-title" style="font-weight:${sel ? 500 : 400}">${esc(it.title)}</div>
                      ${it.subtitle ? `<div class="vt-subtitle is-sm" style="margin-top:1px">${esc(it.subtitle)}</div>` : ''}
                    </div>
                    ${it.previewTrackId ? previewButton(it.key, it.title) : ''}
                  </div>
                `;
              }).join('')}
            </div>
            <div class="vt-picker-foot">
              <div class="vt-sheet-actions">
                <button type="button" class="vt-btn-outline vt-btn-auto" data-action="${closeAct}">${tr('Отмена', 'Cancel')}</button>
                <button type="button" class="vt-btn-primary vt-btn-auto" data-action="picker-confirm" ${ov.pendingKey ? '' : 'disabled'}>${tr('Сохранить', 'Save')}</button>
              </div>
            </div>
          </div>
        </div>
      `;
    }

    // AlarmEditDialog (matches AlarmEditDialog.kt 1:1)
    if (ov.type === 'alarmEdit') {
      const d = ov.draft;
      const isPl = d.sourceType === 'playlist';
      const selPl = getVisiblePlaylists().find(p => p.id === d.sourceId);
      const selTr = state.tracks.find(t => t.id === d.sourceId);
      const srcTitle = isPl
        ? (selPl ? playlistTitle(selPl) : tr('Выберите плейлист', 'Choose a playlist'))
        : (d.sourceId === 'all' ? tr('Вся библиотека', 'Full library') : (selTr ? trackTitle(selTr) : tr('Вся библиотека', 'Full library')));
      const srcDetail = isPl
        ? (selPl ? formatTrackCount(getPlaylistTracks(selPl).length) : '')
        : (selTr ? formatDurationShort(selTr.durationSec) : '');
      const volTicks = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];

      return `
        <div class="vt-overlay is-center" ${backdropAttr}>
          <div class="vt-dialog">
            <div class="vt-row-between">
              <div class="vt-sheet-title">${d.id ? tr('Редактировать сеанс', 'Edit session') : tr('Добавить сеанс', 'Add session')}</div>
              ${d.id ? `<button type="button" class="vt-icon-btn is-sm is-error" data-action="alarm-delete" data-id="${d.id}" aria-label="${tr('Удалить сеанс', 'Delete session')}">${ICONS.trash}</button>` : ''}
            </div>
            <div class="vt-sheet-body">
              <div class="vt-time-grid" style="margin-top:0">
                <button type="button" class="vt-time-box" data-action="draft-open-time">
                  <small>${tr('Начало', 'Start')}</small>
                  <strong>${pad2(d.hour)}:${pad2(d.minute)}</strong>
                </button>
                <button type="button" class="vt-time-box" data-action="draft-open-dur">
                  <small>${tr('Длительность', 'Duration')}</small>
                  <strong class="is-dur">${formatAlarmDuration(d.durationMin)}</strong>
                </button>
              </div>

              <div style="margin-top:12px">
                <div class="vt-subtitle" style="margin:0;font-weight:500">${formatDays(d.days)}</div>
                <div class="vt-days">
                  ${DAYS_SHORT[demoLang()].map((lbl, idx) => `
                    <button type="button" class="vt-day ${d.days.includes(idx) ? 'is-on' : ''}" data-action="draft-day" data-idx="${idx}">${lbl}</button>
                  `).join('')}
                </div>
              </div>

              <div style="margin-top:12px">
                <div class="vt-seg-row" role="radiogroup">
                  <button type="button" role="radio" aria-checked="${!isPl}" class="vt-seg-btn ${!isPl ? 'is-selected' : ''}" data-action="draft-src-type" data-val="track">${!isPl ? ICONS.check : ''}${tr('Один трек', 'Single track')}</button>
                  <button type="button" role="radio" aria-checked="${isPl}" class="vt-seg-btn ${isPl ? 'is-selected' : ''}" data-action="draft-src-type" data-val="playlist">${isPl ? ICONS.check : ''}${tr('Плейлист', 'Playlist')}</button>
                </div>
                <button type="button" class="vt-picker-trigger" style="margin-top:8px" data-action="draft-open-source">
                  <div class="vt-grow">
                    <div class="vt-title vt-ellipsis" style="font-weight:400">${esc(srcTitle)}</div>
                    ${srcDetail ? `<div class="vt-subtitle is-sm" style="margin-top:1px">${srcDetail}</div>` : ''}
                  </div>
                  ${ICONS.edit}
                </button>
                ${isPl ? `
                  <div class="vt-row-between" style="margin-top:8px">
                    <span class="vt-title" style="font-weight:400">${tr('Случайный порядок', 'Shuffle')}</span>
                    <button type="button" class="vt-switch" role="switch" aria-checked="${!!d.shuffle}" aria-label="${tr('Случайный порядок', 'Shuffle')}" data-action="draft-shuffle"></button>
                  </div>
                ` : ''}
              </div>

              <div style="margin-top:12px">
                <div class="vt-row-between">
                  <span class="vt-title" style="font-weight:400">${tr('Громкость', 'Volume')}</span>
                  <span class="vt-accent-text vt-tnum" style="font-size:13px;font-weight:500" data-eq-val="draftVol">${d.volume}%</span>
                </div>
                ${renderM3Slider({ id: 'draftVol', title: tr('Громкость', 'Volume'), min: 0, max: 100, step: 1, value: d.volume, tickFractions: volTicks })}
              </div>
            </div>
            <div class="vt-sheet-actions">
              <button type="button" class="vt-btn-outline vt-btn-auto" data-action="${closeAct}">${tr('Отмена', 'Cancel')}</button>
              <button type="button" class="vt-btn-primary vt-btn-auto" data-action="alarm-save">${tr('Сохранить', 'Save')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // MicrosoundEditDialog (matches MicrosoundsScreen.kt 1:1)
    if (ov.type === 'microEdit') {
      const d = ov.draft;
      const soundLabel = soundTitle(d.soundId, d.customTitle);
      const volTicks = [0, 0.0526, 0.1579, 0.2632, 0.3684, 0.4737, 0.5789, 0.6842, 0.7895, 0.8947, 1.0];
      return `
        <div class="vt-overlay is-center" ${backdropAttr}>
          <div class="vt-dialog">
            <div class="vt-row-between">
              <div class="vt-sheet-title">${d.id ? tr('Редактировать микрозвук', 'Edit microsound') : tr('Новый микрозвук', 'New microsound')}</div>
              ${d.id ? `<button type="button" class="vt-icon-btn is-sm is-error" data-action="micro-delete" data-id="${d.id}" aria-label="${tr('Удалить', 'Delete')}">${ICONS.trash}</button>` : ''}
            </div>
            <div class="vt-sheet-body">
              <div class="vt-title" style="font-size:12.5px;font-weight:600;margin-bottom:5px">${tr('Звук', 'Sound')}</div>
              <button type="button" class="vt-picker-trigger is-raised" data-action="micro-open-sound">
                <span class="vt-grow vt-ellipsis" style="font-size:13.5px">${esc(soundLabel)}</span>
                ${ICONS.dropDown}
              </button>

              <div style="margin-top:12px">
                <div class="vt-row-between">
                  <span class="vt-title" style="font-weight:400">${tr('Громкость', 'Volume')}</span>
                  <span class="vt-accent-text vt-tnum" style="font-size:13px;font-weight:500" data-eq-val="microGain">${d.gain}%</span>
                </div>
                ${renderM3Slider({ id: 'microGain', title: tr('Громкость', 'Volume'), min: 5, max: 100, step: 1, value: d.gain, tickFractions: volTicks })}
              </div>

              <div style="margin-top:8px">
                <div class="vt-title" style="font-size:12.5px;font-weight:600">${tr('Случайный интервал повтора', 'Random repeat interval')}</div>
                <div class="vt-field-grid" style="margin-top:6px">
                  <div class="vt-field">
                    <label for="vt-ms-min">${tr('Мин (мин)', 'Min (min)')}</label>
                    <input id="vt-ms-min" class="vt-input" type="number" min="1" max="1440" value="${d.min}" data-draft="min">
                  </div>
                  <div class="vt-field">
                    <label for="vt-ms-max">${tr('Макс (мин)', 'Max (min)')}</label>
                    <input id="vt-ms-max" class="vt-input" type="number" min="1" max="1440" value="${d.max}" data-draft="max">
                  </div>
                </div>
              </div>

              <div style="margin-top:12px">
                <div class="vt-row-between">
                  <div class="vt-grow">
                    <div class="vt-title" style="font-size:12.5px;font-weight:600">${tr('Свое время работы', 'Custom active hours')}</div>
                    <div class="vt-subtitle is-sm">${d.windowEnabled ? tr('Микрозвук звучит только в этом интервале', 'Microsound plays only during this window') : tr('Весь день', 'All day')}</div>
                  </div>
                  <button type="button" class="vt-switch" role="switch" aria-checked="${!!d.windowEnabled}" data-action="draft-win-toggle"></button>
                </div>
                ${d.windowEnabled ? `
                  <div class="vt-time-grid" style="margin-top:8px">
                    <button type="button" class="vt-time-box" data-action="draft-win-time" data-which="start">
                      <small>${tr('С', 'From')}</small>
                      <strong>${d.windowStart}</strong>
                    </button>
                    <button type="button" class="vt-time-box" data-action="draft-win-time" data-which="end">
                      <small>${tr('До', 'Until')}</small>
                      <strong>${d.windowEnd}</strong>
                    </button>
                  </div>
                ` : ''}
              </div>
            </div>
            <div class="vt-sheet-actions">
              <button type="button" class="vt-btn-outline vt-btn-auto" data-action="${closeAct}">${tr('Отмена', 'Cancel')}</button>
              <button type="button" class="vt-btn-primary vt-btn-auto" data-action="micro-save">${tr('Сохранить', 'Save')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // PinnedMicrosoundDetailsDialog («Включение колонки»)
    if (ov.type === 'pinnedEdit') {
      const p = state.microsounds.pinned;
      const volTicks = [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1.0];
      return `
        <div class="vt-overlay is-center" ${backdropAttr}>
          <div class="vt-dialog">
            <div class="vt-sheet-title">${tr('Включение колонки', 'Speaker power-on')}</div>
            <div class="vt-sheet-body">
              <div class="vt-subtitle is-sm" style="margin:0 0 8px">${tr('Звучит перед каждым сеансом', 'Plays before every scheduled session')}</div>
              <div class="vt-title" style="font-size:12.5px;font-weight:600">${tr('Звук включения колонки', 'Speaker power-on sound')}</div>
              <div class="vt-subtitle is-sm" style="margin:2px 0 8px">${tr('Выберите встроенный звук или свой файл. Фейк-включение играет этот же звук.', 'Choose a built-in sound or your own file. Fake power-on plays the same sound.')}</div>
              <button type="button" class="vt-picker-trigger is-raised" data-action="pinned-open-sound">
                <span class="vt-grow vt-ellipsis" style="font-size:13.5px">${esc(soundTitle(p.soundId, p.soundLabel))}</span>
                ${ICONS.dropDown}
              </button>

              <div style="margin-top:12px">
                <div class="vt-row-between">
                  <span class="vt-title" style="font-weight:400">${tr('Громкость', 'Volume')}</span>
                  <span class="vt-accent-text vt-tnum" style="font-size:13px;font-weight:500" data-eq-val="pinnedGain">${p.gain}%</span>
                </div>
                ${renderM3Slider({ id: 'pinnedGain', title: tr('Громкость', 'Volume'), min: 10, max: 100, step: 1, value: p.gain, tickFractions: volTicks })}
              </div>

              <div style="margin-top:10px">
                <div class="vt-row-between">
                  <div class="vt-grow">
                    <div class="vt-title" style="font-size:12.5px;font-weight:600">${tr('Свое время работы', 'Custom active hours')}</div>
                    <div class="vt-subtitle is-sm">${p.windowEnabled ? tr('Микрозвук звучит только в этом интервале', 'Microsound plays only during this window') : tr('Весь день', 'All day')}</div>
                  </div>
                  <button type="button" class="vt-switch" role="switch" aria-checked="${p.windowEnabled}" data-action="pinned-win-toggle"></button>
                </div>
                ${p.windowEnabled ? `
                  <div class="vt-time-grid" style="margin-top:8px">
                    <button type="button" class="vt-time-box" data-action="pinned-win-time" data-which="start">
                      <small>${tr('С', 'From')}</small>
                      <strong>${p.windowStart}</strong>
                    </button>
                    <button type="button" class="vt-time-box" data-action="pinned-win-time" data-which="end">
                      <small>${tr('До', 'Until')}</small>
                      <strong>${p.windowEnd}</strong>
                    </button>
                  </div>
                ` : ''}
              </div>
            </div>
            <div class="vt-sheet-actions">
              <button type="button" class="vt-btn-primary vt-btn-auto" data-action="${closeAct}">${tr('Готово', 'Done')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // FakePinnedMicrosoundDetailsDialog («Фейк-включение колонки»)
    if (ov.type === 'fakeEdit') {
      const p = state.microsounds.pinned;
      return `
        <div class="vt-overlay is-center" ${backdropAttr}>
          <div class="vt-dialog">
            <div class="vt-sheet-title">${tr('Фейк-включение колонки', 'Fake speaker power-on')}</div>
            <div class="vt-sheet-body">
              <div class="vt-subtitle is-sm" style="margin:0 0 10px">${tr('Тот же звук и громкость, что у «Включения колонки», но запуск по случайному интервалу и без сеансов', 'Same sound and volume as "Speaker power-on", but triggered at random intervals without starting a session')}</div>
              <div class="vt-title" style="font-size:12.5px;font-weight:600">${tr('Случайный интервал повтора', 'Random repeat interval')}</div>
              <div class="vt-field-grid" style="margin-top:6px">
                <div class="vt-field">
                  <label for="vt-fk-min">${tr('Мин (мин)', 'Min (min)')}</label>
                  <input id="vt-fk-min" class="vt-input" type="number" min="1" max="1440" value="${p.fakeMin}" data-input="fakeMin">
                </div>
                <div class="vt-field">
                  <label for="vt-fk-max">${tr('Макс (мин)', 'Max (min)')}</label>
                  <input id="vt-fk-max" class="vt-input" type="number" min="1" max="1440" value="${p.fakeMax}" data-input="fakeMax">
                </div>
              </div>
              <div class="vt-subtitle is-sm" style="margin-top:10px">${tr('Звук и громкость — как у «Включения колонки», отдельного выбора нет.', 'Sound and volume match "Speaker power-on"; there is no separate selection.')}</div>
            </div>
            <div class="vt-sheet-actions">
              <button type="button" class="vt-btn-primary vt-btn-auto" data-action="${closeAct}">${tr('Готово', 'Done')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // YouTubeDialog (matches YouTubeDialog.kt 1:1)
    if (ov.type === 'youtube') {
      const clipRatio = ov.endSec / 222;
      const estMb = formatMb(4.2 * clipRatio);
      return `
        <div class="vt-overlay is-center" ${backdropAttr}>
          <div class="vt-dialog">
            <div>
              <div class="vt-sheet-title">${tr('Скачать с YouTube', 'Download from YouTube')}</div>
              <div class="vt-soft-text" style="font-size:12.5px;font-weight:500;margin-top:2px">${tr('Пример работы плагина. Скачивание доступно на Android.', 'Plugin preview. Downloading is available on Android.')}</div>
            </div>
            <div class="vt-sheet-body">
              <div class="vt-field">
                <label for="vt-yt-url">${tr('Ссылка на видео', 'Video link')}</label>
                <input id="vt-yt-url" class="vt-input" type="url" value="${esc(ov.url)}" placeholder="https://youtu.be/...">
              </div>
              ${ov.inspected ? `
                <div style="margin-top:12px">
                  <div class="vt-title">${esc(ov.title)}</div>
                  <div class="vt-row" style="margin-top:3px">
                    <span class="vt-subtitle" style="margin:0">${tr('Длительность', 'Duration')}</span>
                    <span class="vt-soft-text vt-tnum" style="font-size:12.5px;font-weight:500">03:42</span>
                  </div>
                </div>
                ${ov.downloading ? `
                  <div style="margin-top:12px">
                    <div class="vt-progress"><span style="width:${ov.progress}%"></span></div>
                    <div class="vt-subtitle" style="margin-top:6px;color:#FAF9F5">${ov.progress}% · ${formatMb((4.2 * clipRatio * ov.progress) / 100)} ${tr('из', 'of')} ${estMb}</div>
                  </div>
                ` : `
                  <div class="vt-card" style="margin-top:10px;margin-bottom:0">
                    <div class="vt-subtitle" style="margin:0">${tr('Выберите фрагмент ползунком или оставьте всю запись.', 'Pick a clip with the slider or keep the whole track.')}</div>
                    <div class="vt-title vt-tnum" style="margin-top:8px" data-eq-val="ytCut">00:00 – ${ov.endText}</div>
                    ${renderM3Slider({ id: 'ytCut', title: tr('Фрагмент', 'Clip'), min: 30, max: 222, step: 6, value: ov.endSec })}
                    <div class="vt-divider"></div>
                    <div class="vt-row">
                      <span class="vt-subtitle" style="margin:0">${tr('Выбрано', 'Selected')}</span>
                      <span class="vt-soft-text vt-tnum" style="font-size:12.5px;font-weight:500" data-eq-val="ytSel">${ov.endText} · ${estMb}</span>
                    </div>
                  </div>
                `}
              ` : ''}
            </div>
            <div class="vt-sheet-actions">
              <button type="button" class="vt-text-btn" data-action="${closeAct}">${tr('Отмена', 'Cancel')}</button>
              ${!ov.inspected ? `
                <button type="button" class="vt-btn-primary vt-btn-auto" data-action="yt-inspect">${tr('Получить сведения', 'Get info')}</button>
              ` : ov.downloading ? `
                <button type="button" class="vt-text-btn" data-action="${closeAct}">${tr('Свернуть', 'Minimize')}</button>
              ` : `
                <button type="button" class="vt-btn-primary vt-btn-auto" data-action="yt-download">${tr('Скачать', 'Download')}</button>
              `}
            </div>
          </div>
        </div>
      `;
    }

    // SleepTimerDialog (matches SleepTimerButton.kt 1:1)
    if (ov.type === 'sleepTimer') {
      const rem = state.player.sleepTimerSecLeft;
      return `
        <div class="vt-overlay is-center" ${backdropAttr}>
          <div class="vt-dialog">
            <div class="vt-sheet-title">${tr('Таймер выключения', 'Sleep timer')}</div>
            <div class="vt-sheet-body">
              <div class="vt-subtitle" style="margin:0 0 10px;color:#FAF9F5">
                ${rem > 0 ? tr(`Музыка остановится через ${formatCountdown(rem)}`, `Music stops in ${formatCountdown(rem)}`) : tr('Через сколько остановить музыку?', 'Stop the music after how long?')}
              </div>
              <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px">
                ${SLEEP_PRESETS.map(m => `
                  <button type="button" class="vt-chip ${state.player.sleepTimerMin === m ? 'is-selected' : ''}" data-action="sleep-set" data-min="${m}">${formatAlarmDuration(m)}</button>
                `).join('')}
              </div>
              <button type="button" class="vt-btn-outline" data-action="sleep-custom">${ICONS.edit}${tr('Своё время', 'Custom time')}</button>
            </div>
            <div class="vt-sheet-actions">
              ${rem > 0 ? `<button type="button" class="vt-text-btn" data-action="sleep-set" data-min="0">${tr('Отключить таймер', 'Turn off timer')}</button>` : ''}
              <button type="button" class="vt-text-btn" data-action="${closeAct}">${tr('Отмена', 'Cancel')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // Language Radio Dialog (matches SettingsScreen.kt 1:1)
    if (ov.type === 'language') {
      const opts = [
        { id: 'system', label: tr('Системный', 'System') },
        { id: 'ru', label: 'Русский' },
        { id: 'en', label: 'English' }
      ];
      return `
        <div class="vt-overlay is-center" ${backdropAttr}>
          <div class="vt-dialog">
            <div class="vt-sheet-title">${tr('Язык', 'Language')}</div>
            <div>
              ${opts.map(o => `
                <button type="button" class="vt-radio-opt ${state.settings.language === o.id ? 'is-selected' : ''}" data-action="set-lang" data-id="${o.id}">
                  <span class="vt-m3-radio"></span>
                  <span>${o.label}</span>
                </button>
              `).join('')}
            </div>
            <div class="vt-sheet-actions">
              <button type="button" class="vt-text-btn is-muted" data-action="${closeAct}">${tr('Не сейчас', 'Not now')}</button>
            </div>
          </div>
        </div>
      `;
    }

    // HelpDialog (matches HelpDialog.kt + help_texts.xml)
    if (ov.type === 'help') {
      const topicObj = HELP_TOPICS[ov.topic] || HELP_TOPICS.speaker;
      const t = topicObj[demoLang()] || topicObj.ru;
      return `
        <div class="vt-overlay is-center" ${backdropAttr}>
          <div class="vt-dialog">
            <div class="vt-sheet-title">${esc(t.title)}</div>
            <div class="vt-sheet-body">
              ${t.paragraphs.map(p => `<p style="font-size:12.5px;color:#B0AEA5;line-height:1.5;margin-bottom:10px;white-space:pre-line">${esc(p)}</p>`).join('')}
            </div>
            <div class="vt-sheet-actions">
              <button type="button" class="vt-btn-primary vt-btn-auto" data-action="${closeAct}">${tr('Понятно', 'Got it')}</button>
            </div>
          </div>
        </div>
      `;
    }

    return '';
  }

  let prevOverlayRef = null;
  let prevSubOverlayRef = null;
  let snackLeaveTimer = null;

  function renderSnackbar() {
    if (!appRoot) return;
    const existing = $('.vt-snackbar', appRoot);
    if (!state.snackbar) {
      if (existing && !existing.classList.contains('is-leaving')) {
        if (reducedMotion.matches) {
          existing.remove();
        } else {
          existing.classList.add('is-leaving');
          if (snackLeaveTimer) clearTimeout(snackLeaveTimer);
          snackLeaveTimer = setTimeout(() => {
            snackLeaveTimer = null;
            if (!state.snackbar) $('.vt-snackbar', appRoot)?.remove();
          }, 170);
        }
      }
      return;
    }
    if (snackLeaveTimer) { clearTimeout(snackLeaveTimer); snackLeaveTimer = null; }
    const isLive = state.player.trackId === '__live_gen__';
    const cls = `vt-snackbar ${state.player.trackId ? (isLive ? 'with-live-mini' : 'with-mini') : ''}`;
    if (existing) {
      existing.className = cls;
      existing.textContent = state.snackbar;
    } else {
      const el = document.createElement('div');
      el.className = cls;
      el.setAttribute('role', 'status');
      el.setAttribute('aria-live', 'polite');
      el.textContent = state.snackbar;
      appRoot.append(el);
    }
  }

  let overlayCloseTimer = null;
  function closeDemoOverlay(isSub) {
    if (overlayCloseTimer) { clearTimeout(overlayCloseTimer); overlayCloseTimer = null; }
    const targetRef = isSub ? state.subOverlay : state.overlay;
    if (!targetRef) return;
    const selector = isSub ? '[data-sub-backdrop]' : '[data-overlay-backdrop]';
    const node = $(selector, appRoot);
    const finish = () => {
      overlayCloseTimer = null;
      if ((isSub ? state.subOverlay : state.overlay) !== targetRef) return;
      if (isSub) state.subOverlay = null;
      else { state.overlay = null; state.subOverlay = null; }
      stopPreview();
      render();
    };
    if (!node || reducedMotion.matches) {
      finish();
      return;
    }
    node.classList.remove('is-entering');
    node.classList.add('is-leaving');
    overlayCloseTimer = setTimeout(finish, 165);
  }

  function render() {
    if (!appRoot) return;
    const isNewOverlay = Boolean(state.overlay && state.overlay !== prevOverlayRef);
    const isNewSubOverlay = Boolean(state.subOverlay && state.subOverlay !== prevSubOverlayRef);
    prevOverlayRef = state.overlay;
    prevSubOverlayRef = state.subOverlay;
    const pickerScroll = $('.vt-picker-list', appRoot)?.scrollTop || 0;
    const prevScroll = $('.vt-viewport', appRoot)?.scrollTop || 0;
    const prevViewKey = appRoot.dataset.viewKey || '';
    const viewKey = state.subView ? `${state.tab}:${state.subView.type}:${state.subView.id || ''}` : `${state.tab}:${state.musicTab}`;

    let content = '';
    let hasFab = false;
    let fabAction = '';
    let fabLabel = '';
    const isPlDetail = state.subView?.type === 'playlist';

    if (isPlDetail) {
      content = renderPlaylistDetailView();
    } else if (state.subView?.type === 'storage') {
      content = renderStorageSubView();
    } else if (state.subView?.type === 'reliability') {
      content = renderReliabilitySubView();
    } else if (state.tab === 'music') {
      content = renderMusicScreen();
    } else if (state.tab === 'micro') {
      content = renderMicrosoundsScreen();
      hasFab = state.microsounds.items.length > 0;
      fabAction = 'micro-add';
      fabLabel = tr('Добавить микрозвук', 'Add microsound');
    } else if (state.tab === 'schedule') {
      content = renderScheduleScreen();
      hasFab = state.alarms.length > 0;
      fabAction = 'alarm-add';
      fabLabel = tr('Добавить сеанс', 'Add session');
    } else if (state.tab === 'equalizer') {
      content = renderEqualizerScreen();
    } else if (state.tab === 'settings') {
      content = renderSettingsScreen();
    }

    const navItems = [
      { id: 'music', label: tr('Звуки', 'Sounds'), icon: 'music' },
      { id: 'micro', label: tr('Микрозвуки', 'Microsounds'), icon: 'graphicEq' },
      { id: 'schedule', label: tr('Расписание', 'Schedule'), icon: 'schedule' },
      { id: 'equalizer', label: tr('Эквалайзер', 'Equalizer'), icon: 'equalizer', dot: state.eq.enabled },
      { id: 'settings', label: tr('Настройки', 'Settings'), icon: 'tune' }
    ];

    const isLive = state.player.trackId === '__live_gen__';
    const fabPosCls = state.player.trackId ? (isLive ? 'with-live-mini' : 'with-mini') : '';

    appRoot.dataset.viewKey = viewKey;
    appRoot.innerHTML = `
      <div class="vt-viewport ${hasFab ? 'has-fab' : ''} ${isPlDetail ? 'is-playlist-detail' : ''}">${content}</div>
      ${hasFab ? `<button type="button" class="vt-fab ${fabPosCls}" data-action="${fabAction}" aria-label="${fabLabel}">${ICONS.plus}</button>` : ''}
      ${renderMiniPlayer()}
      <nav class="vt-nav" aria-label="${tr('Разделы приложения', 'App sections')}">
        ${navItems.map(n => `
          <button type="button" class="vt-nav-item ${state.tab === n.id ? 'is-active' : ''}" data-action="nav" data-tab="${n.id}" aria-current="${state.tab === n.id ? 'page' : 'false'}">
            <span class="vt-nav-pill">
              ${ICONS[n.icon]}
              ${n.dot ? '<span class="vt-eq-dot" aria-hidden="true"></span>' : ''}
            </span>
            <span>${n.label}</span>
          </button>
        `).join('')}
      </nav>
      ${renderOverlayBox(state.overlay, false)}
      ${renderOverlayBox(state.subOverlay, true)}
    `;

    const vp = $('.vt-viewport', appRoot);
    if (vp && prevViewKey === viewKey) vp.scrollTop = prevScroll;
    const picker = $('.vt-picker-list', appRoot);
    if (picker) picker.scrollTop = pickerScroll;
    if (isNewOverlay) $('[data-overlay-backdrop]', appRoot)?.classList.add('is-entering');
    if (isNewSubOverlay) $('[data-sub-backdrop]', appRoot)?.classList.add('is-entering');

    renderSnackbar();
    updateStatusBar();
  }

  /* ==================== WHEEL SCROLL INTERACTION ==================== */
  appRoot?.addEventListener('wheel', e => {
    const wheelBox = e.target.closest('[data-wheel-box]');
    if (!wheelBox) return;
    e.preventDefault();
    const id = wheelBox.dataset.wheelBox;
    const dir = e.deltaY > 0 ? 1 : -1;
    const target = state.subOverlay || state.overlay;
    if (!target) return;
    if (id === 'hour') target.hour = (target.hour + dir + 24) % 24;
    else if (id === 'minute') target.minute = (target.minute + dir + 60) % 60;
    else if (id === 'durHour') {
      target.hours = (target.hours + dir + 25) % 25;
      if (target.hours === 24) target.minutes = 0;
    } else if (id === 'durMin' && target.hours < 24) {
      target.minutes = (target.minutes + dir + 60) % 60;
    }
    render();
  }, { passive: false });

  /* ==================== LIVE SLIDER & INPUT HANDLING ==================== */
  function snapToTicks(val, ticks, min, max, threshold = 0.025) {
    const span = max - min;
    let best = val;
    let bestDist = Infinity;
    for (const t of ticks) {
      const d = Math.abs(t - val);
      if (d < bestDist) { bestDist = d; best = t; }
    }
    return bestDist <= span * threshold ? best : val;
  }

  appRoot?.addEventListener('input', e => {
    const target = e.target;

    if (target.matches('input[data-slider]')) {
      const id = target.dataset.slider;
      let val = Number(target.value);

      if (id === 'miniSeek') {
        const tr = state.tracks.find(t => t.id === state.player.trackId);
        if (tr?.durationSec) {
          state.player.positionSec = val / 100 * tr.durationSec;
          if (audio.mode === 'track') audio.media.currentTime = state.player.positionSec;
          updateProgress(tr);
        }
        return;
      }

      if (id === 'bassPct' || id === 'treblePct') {
        val = snapToTicks(val, [-100, -80, -60, -40, -20, 0, 20, 40, 60, 80, 100], -100, 100);
        target.value = String(val);
        state.eq[id] = val;
      } else if (id === 'overboost') {
        val = snapToTicks(val, [0, 100, 200, 300, 400, 500], 0, 500);
        target.value = String(val);
        state.eq.overboost = val;
      } else if (id === 'speedPos') {
        state.eq.speed = speedFromSlider(val);
        val = sliderFromSpeed(state.eq.speed);
        target.value = String(val);
      } else if (id === 'echoMs') {
        val = snapToTicks(val, [0, 250, 500, 750, 1000], 0, 1000);
        target.value = String(val);
        state.eq.echoMs = val;
      }

      updateSliderVisual(target);

      if (['bassPct', 'treblePct', 'overboost', 'speedPos', 'echoMs'].includes(id)) {
        audio.applyEq(state.eq);
        const readout = $(`[data-eq-val="${id}"]`, appRoot);
        if (readout) {
          readout.textContent = (id === 'bassPct' || id === 'treblePct') ? formatToneDb(state.eq[id])
            : id === 'overboost' ? `+${state.eq.overboost}%`
            : id === 'speedPos' ? formatSpeed(state.eq.speed)
            : state.eq.echoMs === 0 ? tr('Выкл.', 'Off') : `${state.eq.echoMs} ${tr('мс', 'ms')}`;
        }
        const neutral = id === 'speedPos' ? 0.5 : 0;
        const active = Math.abs(val - neutral) > 0.008;
        const card = $(`[data-eq-card="${id}"]`, appRoot);
        if (card) {
          $('.vt-eq-icon', card)?.classList.toggle('is-active', active);
          const resetBtn = $('[data-action="eq-reset"]', card);
          if (resetBtn) {
            resetBtn.disabled = !active;
            resetBtn.classList.toggle('is-accent', active);
          }
        }
        const matched = EQ_PRESETS.find(p =>
          p.bassPct === state.eq.bassPct && p.treblePct === state.eq.treblePct &&
          p.overboost === state.eq.overboost && p.echoMs === state.eq.echoMs
        )?.id;
        appRoot.querySelectorAll('[data-action="eq-preset"]').forEach(btn => {
          btn.classList.toggle('is-selected', btn.dataset.id === matched);
        });
        return;
      }

      if (id === 'rampSec') {
        state.settings.rampSec = val;
        const r = $('[data-eq-val="rampSec"]', appRoot);
        if (r) r.textContent = val === 0 ? tr('Без нарастания', 'No fade-in') : `${val} ${tr('с', 's')}`;
        return;
      }

      if (id.startsWith('genDlg:')) {
        const key = id.slice(7);
        const spec = getGenControlSpec(key);
        if (spec) {
          const nextVal = genValFromFraction(val, spec.min, spec.max, spec.log);
          state.generator[key] = nextVal;
          if (key === 'minGapMs' && state.generator.maxGapMs < nextVal) state.generator.maxGapMs = nextVal;
          if (key === 'maxGapMs' && state.generator.minGapMs > nextVal) state.generator.minGapMs = nextVal;
          const r = $('[data-eq-val="genDialogVal"]', appRoot);
          if (r) r.textContent = spec.fmt(nextVal);
          const stVal = $(`[data-gen-val="${key}"]`, appRoot);
          if (stVal) stVal.textContent = spec.fmt(nextVal);
          const stBar = $(`[data-gen-bar="${key}"]`, appRoot);
          if (stBar) stBar.style.width = `${(genFraction(nextVal, spec.min, spec.max, spec.log) * 100).toFixed(1)}%`;
          if (state.generator.playing) audio.startGenerator(() => state.generator, () => state.eq);
        }
        return;
      }

      if (id === 'draftVol' && state.overlay?.draft) {
        val = snapToTicks(val, [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 0, 100, 0.02);
        target.value = String(val);
        updateSliderVisual(target);
        state.overlay.draft.volume = val;
        const r = $('[data-eq-val="draftVol"]', appRoot);
        if (r) r.textContent = `${val}%`;
        return;
      }
      if (id === 'microGain' && state.overlay?.draft) {
        val = snapToTicks(val, [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 5, 100, 0.02);
        target.value = String(val);
        updateSliderVisual(target);
        state.overlay.draft.gain = val;
        const r = $('[data-eq-val="microGain"]', appRoot);
        if (r) r.textContent = `${val}%`;
        return;
      }
      if (id === 'pinnedGain') {
        val = snapToTicks(val, [10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 10, 100, 0.02);
        target.value = String(val);
        updateSliderVisual(target);
        state.microsounds.pinned.gain = val;
        const r = $('[data-eq-val="pinnedGain"]', appRoot);
        if (r) r.textContent = `${val}%`;
        return;
      }
      if (id === 'ytCut' && state.overlay?.type === 'youtube') {
        state.overlay.endSec = val;
        state.overlay.endText = `${pad2(Math.floor(val / 60))}:${pad2(val % 60)}`;
        const estMb = formatMb(4.2 * (val / 222));
        const r = $('[data-eq-val="ytCut"]', appRoot);
        if (r) r.textContent = `00:00 – ${state.overlay.endText}`;
        const r2 = $('[data-eq-val="ytSel"]', appRoot);
        if (r2) r2.textContent = `${state.overlay.endText} · ${estMb}`;
      }
      return;
    }

    if (target.matches('input[data-input]')) {
      const key = target.dataset.input;
      if (key === 'btDevice') {
        state.settings.btDevice = target.value;
        updateStatusBar();
        return;
      }
      if (key === 'fakeMin' || key === 'fakeMax') {
        const num = Math.max(1, Math.min(1440, parseInt(target.value, 10) || 1));
        state.microsounds.pinned[key] = num;
        return;
      }
      const num = Math.max(1, Math.min(999, parseInt(target.value, 10) || 1));
      state.settings[key] = num;
      const desc = $('#vt-choppy-desc', appRoot);
      if (desc) {
        desc.textContent = tr(
          `Каждые ${state.settings.choppyPlayMin} мин музыка внезапно прерывается на ${state.settings.choppyPauseMin} мин, затем продолжается с той же позиции.`,
          `Every ${state.settings.choppyPlayMin} min the music abruptly stops for ${state.settings.choppyPauseMin} min, then resumes from the same spot.`
        );
      }
      return;
    }

    if (target.matches('[data-draft]') && state.overlay?.draft) {
      const k = target.dataset.draft;
      state.overlay.draft[k] = Math.max(1, parseInt(target.value, 10) || 1);
    }
  });

  /* ==================== CLICK ACTIONS INSIDE PHONE ==================== */
  appRoot?.addEventListener('click', e => {
    if (e.target.hasAttribute('data-sub-backdrop')) {
      closeDemoOverlay(true);
      return;
    }
    if (e.target.hasAttribute('data-overlay-backdrop')) {
      closeDemoOverlay(false);
      return;
    }

    const el = e.target.closest('[data-action]');
    if (!el) return;
    const action = el.dataset.action;

    if (['alarm-toggle', 'micro-toggle', 'pinned-toggle', 'fake-toggle', 'help-topic', 'picker-preview'].includes(action)) {
      e.stopPropagation();
    }

    switch (action) {
      case 'nav':
        stopPreview();
        if (el.dataset.tab === 'music' && state.tab === 'music') {
          state.musicTab = 'library';
        }
        state.tab = el.dataset.tab;
        state.subView = null;
        state.overlay = null;
        state.subOverlay = null;
        render();
        break;

      case 'sub-back':
        state.subView = null;
        render();
        break;

      case 'close-overlay':
        closeDemoOverlay(false);
        break;

      case 'close-sub':
        closeDemoOverlay(true);
        break;

      case 'music-tab':
        state.musicTab = el.dataset.id;
        state.subView = null;
        render();
        break;

      case 'set-filter':
        state.filter = el.dataset.id;
        render();
        break;

      case 'open-playlist':
        state.subView = { type: 'playlist', id: el.dataset.id, fromCatalog: false };
        render();
        break;

      case 'open-catalog-playlist':
        state.subView = { type: 'playlist', id: el.dataset.id, fromCatalog: true };
        render();
        break;

      case 'catalog-refresh':
        loadCatalog(true);
        break;

      case 'catalog-add': {
        const cat = state.catalog.find(c => c.id === el.dataset.id);
        if (cat && !cat.added) {
          addToCollection(cat);
          showSnackbar(tr(`Плейлист «${playlistTitle(cat)}» добавлен в «Мою коллекцию»`, `Playlist "${playlistTitle(cat)}" added to "My Collection"`));
          render();
        }
        break;
      }

      case 'playlist-rename':
        showSnackbar(tr('Переименование доступно в приложении', 'Renaming is available in the app'));
        break;

      case 'playlist-schedule': {
        const pl = getVisiblePlaylists().find(p => p.id === el.dataset.id) || state.catalog.find(p => p.id === el.dataset.id);
        if (pl && !state.playlists.includes(pl)) addToCollection(pl);
        state.overlay = {
          type: 'alarmEdit',
          draft: {
            id: null, hour: 10, minute: 0, durationMin: 120,
            days: [0, 1, 2, 3, 4], sourceType: 'playlist',
            sourceId: pl ? pl.id : (state.playlists[1]?.id || state.playlists[0].id), shuffle: false, volume: 85
          }
        };
        render();
        break;
      }

      case 'open-add-track':
        state.overlay = { type: 'addMenu' };
        render();
        break;

      case 'import-file':
      case 'import-folder':
      case 'picker-import': {
        const picker = action === 'picker-import' ? state.subOverlay || state.overlay : null;
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'audio/*';
        input.multiple = !picker;
        if (action === 'import-folder') input.webkitdirectory = true;
        input.onchange = () => {
          const tracks = [...input.files].filter(file => file.type.startsWith('audio/')).map(file => ({
            id: 'local_' + (++nextId), title: file.name, source: 'imported',
            url: URL.createObjectURL(file), durationSec: 0, favorite: false
          }));
          if (!tracks.length) return showSnackbar(tr('Выберите аудиофайл', 'Select an audio file'));
          state.tracks.unshift(...tracks);
          if (picker) {
            const trk = tracks[0];
            if (picker.onApply !== 'alarmSource') BUILTIN_MICROSOUNDS.push({ ...trk, group: 'both' });
            picker.items.unshift({ key: trk.id, title: trk.title, previewTrackId: trk.id });
            picker.pendingKey = trk.id;
          } else {
            state.overlay = null;
            state.filter = 'all';
            showSnackbar(tr('Файлы доступны до перезагрузки страницы', 'Files stay available until the page is reloaded'));
          }
          render();
        };
        input.click();
        break;
      }

      case 'open-yt-dialog':
        if (!state.settings.ytEnabled) {
          state.overlay = null;
          showSnackbar(tr('Чтобы скачивать с YouTube, включите плагин в «Настройках»', 'To download from YouTube, enable the plugin in Settings'));
          render();
          break;
        }
        state.overlay = {
          type: 'youtube',
          url: 'https://youtu.be/dQw4w9WgXcQ',
          inspected: false,
          downloading: false,
          progress: 0,
          title: 'Bass Boosted Vibration Mix 60Hz',
          endSec: 150,
          endText: '02:30'
        };
        render();
        break;

      case 'yt-inspect': {
        const urlInput = $('#vt-yt-url', appRoot);
        if (state.overlay) {
          state.overlay.url = urlInput?.value || state.overlay.url;
          state.overlay.inspected = true;
          render();
        }
        break;
      }

      case 'yt-download':
        state.overlay = null;
        showSnackbar(tr('Скачивание с YouTube доступно в приложении с плагином', 'YouTube downloads are available in the Android app with the plugin'));
        render();
        break;

      case 'playlist-play':
      case 'track-play': {
        const sv = state.subView;
        const pl = sv && (sv.fromCatalog ? state.catalog : getVisiblePlaylists()).find(p => p.id === sv.id);
        const tracks = pl ? getPlaylistTracks(pl) : libraryTracks(state.filter);
        startTrackPlayback(el.dataset.id, tracks.map(t => t.id));
        break;
      }

      case 'track-fav': {
        const tr = state.tracks.find(t => t.id === el.dataset.id);
        if (tr) {
          tr.favorite = !tr.favorite;
          render();
        }
        break;
      }

      case 'track-menu':
        state.overlay = { type: 'trackMenu', trackId: el.dataset.id, ctx: el.dataset.ctx || 'library' };
        render();
        break;

      case 'track-add-to-pl': {
        const trk = state.tracks.find(t => t.id === el.dataset.id);
        state.overlay = null;
        if (trk) {
          const targetPl = state.playlists.find(p => !p.isFav);
          if (targetPl && !targetPl.trackIds.includes(trk.id)) {
            targetPl.trackIds.push(trk.id);
            showSnackbar(tr(`Добавлено в «${playlistTitle(targetPl)}»`, `Added to "${playlistTitle(targetPl)}"`));
          } else if (targetPl) {
            showSnackbar(tr(`Уже есть в «${playlistTitle(targetPl)}»`, `Already in "${playlistTitle(targetPl)}"`));
          }
        }
        render();
        break;
      }

      case 'track-remove-pl': {
        const pl = state.subView?.type === 'playlist' ? state.playlists.find(p => p.id === state.subView.id) : null;
        if (pl && pl.trackIds) {
          pl.trackIds = pl.trackIds.filter(id => id !== el.dataset.id);
          showSnackbar(tr('Трек убран из плейлиста', 'Track removed from playlist'));
        }
        state.overlay = null;
        render();
        break;
      }

      case 'track-schedule':
        state.overlay = {
          type: 'alarmEdit',
          draft: {
            id: null, hour: 14, minute: 0, durationMin: 60,
            days: [0, 1, 2, 3, 4], sourceType: 'track',
            sourceId: el.dataset.id, shuffle: false, volume: 80
          }
        };
        render();
        break;

      case 'track-delete': {
        const id = el.dataset.id;
        const track = state.tracks.find(t => t.id === id);
        if (track) {
          track.hidden = true;
          track.favorite = false;
        }
        state.playlists.forEach(p => {
          if (p.trackIds) p.trackIds = p.trackIds.filter(t => t !== id);
        });
        state.player.queue = state.player.queue.filter(t => t !== id);
        if (state.player.trackId === id) {
          state.player.trackId = null;
          state.player.playing = false;
          audio.stop();
        }
        state.overlay = null;
        showSnackbar(tr('Трек удалён', 'Track deleted'));
        render();
        break;
      }

      // Generator actions
      case 'gen-signal': {
        const sig = GEN_SIGNALS.find(s => s.id === el.dataset.id);
        if (sig) {
          state.generator.signal = sig.id;
          state.generator.hz = sig.initHz;
          if (state.generator.playing) audio.startGenerator(() => state.generator, () => state.eq);
          render();
        }
        break;
      }

      case 'gen-random': {
        const sig = GEN_SIGNALS.find(s => s.id === state.generator.signal) || GEN_SIGNALS[0];
        const rhy = GEN_RHYTHMS[Math.floor(Math.random() * GEN_RHYTHMS.length)];
        state.generator.hz = sig.id === 'noise' ? 0 : Math.round(sig.minHz + Math.random() * (sig.maxHz - sig.minHz));
        state.generator.rhythm = rhy.id;
        state.generator.bpm = 66 + Math.floor(Math.random() * 90);
        state.generator.motion = sig.isBass ? 4 + Math.floor(Math.random() * 9) : 0;
        state.generator.randomizedFlash = true;
        if (state.generator.playing) audio.startGenerator(() => state.generator, () => state.eq);
        showSnackbar(tr('Новый трек готов', 'New track ready'));
        render();
        setTimeout(() => {
          state.generator.randomizedFlash = false;
          render();
        }, 700);
        break;
      }

      case 'gen-editor':
        state.overlay = { type: 'genEditor' };
        render();
        break;

      case 'gen-step': {
        const key = el.dataset.key;
        const dir = Number(el.dataset.dir);
        const spec = getGenControlSpec(key);
        if (spec) {
          const step = baseStepForRange(spec.min, spec.max);
          const next = Math.max(spec.min, Math.min(spec.max, spec.value + dir * step));
          state.generator[key] = next;
          if (key === 'minGapMs' && state.generator.maxGapMs < next) state.generator.maxGapMs = next;
          if (key === 'maxGapMs' && state.generator.minGapMs > next) state.generator.minGapMs = next;
          if (state.generator.playing) audio.startGenerator(() => state.generator, () => state.eq);
          render();
        }
        break;
      }

      case 'gen-open-slider':
        state.subOverlay = { type: 'genSliderDialog', key: el.dataset.key };
        render();
        break;

      case 'gen-preset': {
        const p = GEN_PRESETS.find(x => x.id === el.dataset.id);
        if (p) {
          Object.assign(state.generator, {
            signal: p.signal, hz: p.hz, rhythm: p.rhythm,
            bpm: p.bpm, motion: p.motion, variety: p.variety,
            percussion: p.percussion, length: p.length,
            ...(p.minGapMs ? { minGapMs: p.minGapMs, maxGapMs: p.maxGapMs } : {})
          });
          if (state.generator.playing) audio.startGenerator(() => state.generator, () => state.eq);
          render();
        }
        break;
      }

      case 'gen-rhythm':
        state.generator.rhythm = el.dataset.id;
        if (state.generator.playing) audio.startGenerator(() => state.generator, () => state.eq);
        render();
        break;

      case 'gen-play':
        toggleGeneratorPlayback();
        break;

      case 'gen-save': {
        const g = state.generator;
        const id = 'g' + (++nextId);
        const title = generatorTrackName(g);
        g.savedTracks.unshift({
          id, title,
          snapshot: { signal: g.signal, hz: g.hz, rhythm: g.rhythm, bpm: g.bpm, minGapMs: g.minGapMs, maxGapMs: g.maxGapMs, length: g.length, motion: g.motion, variety: g.variety, percussion: g.percussion }
        });
        showSnackbar(tr('Трек сохранён в «Созданные треки»', 'Track saved to "Generated Tracks"'));
        render();
        break;
      }

      case 'gen-track-menu':
        state.overlay = { type: 'genTrackMenu', trackId: el.dataset.id };
        render();
        break;

      case 'gen-edit-saved': {
        const item = state.generator.savedTracks.find(t => t.id === el.dataset.id);
        if (item) {
          Object.assign(state.generator, item.snapshot, { editingTrackId: item.id });
          state.overlay = null;
          render();
        }
        break;
      }

      case 'gen-update': {
        const item = state.generator.savedTracks.find(t => t.id === state.generator.editingTrackId);
        if (item) {
          const g = state.generator;
          item.title = generatorTrackName(g);
          item.snapshot = { signal: g.signal, hz: g.hz, rhythm: g.rhythm, bpm: g.bpm, minGapMs: g.minGapMs, maxGapMs: g.maxGapMs, length: g.length, motion: g.motion, variety: g.variety, percussion: g.percussion };
          g.editingTrackId = null;
          showSnackbar(tr('Изменения трека сохранены', 'Track changes saved'));
          render();
        }
        break;
      }

      case 'gen-exit-edit':
        state.generator.editingTrackId = null;
        state.overlay = null;
        render();
        break;

      case 'gen-play-saved': {
        const item = state.generator.savedTracks.find(t => t.id === el.dataset.id);
        if (item) {
          Object.assign(state.generator, item.snapshot);
          if (!state.generator.playing) toggleGeneratorPlayback();
          else {
            audio.startGenerator(() => state.generator, () => state.eq);
            render();
          }
        }
        break;
      }

      case 'gen-del-saved':
        state.generator.savedTracks = state.generator.savedTracks.filter(t => t.id !== el.dataset.id);
        if (state.generator.editingTrackId === el.dataset.id) state.generator.editingTrackId = null;
        state.overlay = null;
        showSnackbar(tr('Трек удалён', 'Track deleted'));
        render();
        break;

      // Equalizer actions
      case 'eq-toggle':
        state.eq.enabled = !state.eq.enabled;
        audio.applyEq(state.eq);
        render();
        break;

      case 'eq-preset': {
        const p = EQ_PRESETS.find(x => x.id === el.dataset.id);
        if (p) {
          state.eq.bassPct = p.bassPct;
          state.eq.treblePct = p.treblePct;
          state.eq.overboost = p.overboost;
          state.eq.echoMs = p.echoMs;
          audio.applyEq(state.eq);
          render();
        }
        break;
      }

      case 'eq-reset': {
        const k = el.dataset.id;
        if (k === 'speedPos') state.eq.speed = 1.0;
        else state.eq[k] = 0;
        audio.applyEq(state.eq);
        render();
        break;
      }

      // Wheel pickers
      case 'wheel-pick': {
        const target = state.subOverlay || state.overlay;
        if (!target) break;
        const w = el.dataset.wheel;
        const v = Number(el.dataset.val);
        if (w === 'hour') target.hour = v;
        else if (w === 'minute') target.minute = v;
        else if (w === 'durHour') {
          target.hours = v;
          if (v === 24) target.minutes = 0;
        } else if (w === 'durMin') target.minutes = v;
        render();
        break;
      }

      case 'time-wheel-confirm': {
        const w = state.subOverlay || state.overlay;
        if (!w) break;
        const formatted = `${pad2(w.hour)}:${pad2(w.minute)}`;
        if (w.onApply === 'quietStart') state.microsounds.quietStart = formatted;
        else if (w.onApply === 'quietEnd') state.microsounds.quietEnd = formatted;
        else if (w.onApply === 'alarmTime' && state.overlay?.draft) {
          state.overlay.draft.hour = w.hour;
          state.overlay.draft.minute = w.minute;
        } else if (w.onApply === 'draftWinStart' && state.overlay?.draft) {
          state.overlay.draft.windowStart = formatted;
        } else if (w.onApply === 'draftWinEnd' && state.overlay?.draft) {
          state.overlay.draft.windowEnd = formatted;
        } else if (w.onApply === 'pinnedWinStart') {
          state.microsounds.pinned.windowStart = formatted;
        } else if (w.onApply === 'pinnedWinEnd') {
          state.microsounds.pinned.windowEnd = formatted;
        }
        if (state.subOverlay) state.subOverlay = null;
        else state.overlay = null;
        render();
        break;
      }

      case 'dur-preset': {
        const w = state.subOverlay || state.overlay;
        if (!w) break;
        const m = Number(el.dataset.min);
        w.hours = Math.floor(m / 60);
        w.minutes = m % 60;
        render();
        break;
      }

      case 'dur-wheel-confirm': {
        const w = state.subOverlay || state.overlay;
        if (!w) break;
        const total = Math.max(1, Math.min(1440, w.hours * 60 + w.minutes));
        if (w.onApply === 'alarmDur' && state.overlay?.draft) {
          state.overlay.draft.durationMin = total;
          state.subOverlay = null;
        } else if (w.onApply === 'sleepTimer') {
          state.player.sleepTimerMin = total;
          state.player.sleepTimerSecLeft = total * 60;
          state.subOverlay = null;
          state.overlay = null;
          syncPlaybackTicker();
          showSnackbar(tr(`Музыка остановится через ${formatAlarmDuration(total)}`, `Music will stop in ${formatAlarmDuration(total)}`));
        }
        render();
        break;
      }

      // SoundPickerDialog actions
      case 'picker-select': {
        const pk = state.subOverlay || state.overlay;
        if (pk && pk.type === 'soundPicker') {
          pk.pendingKey = el.dataset.key;
          render();
        }
        break;
      }

      case 'picker-preview': {
        const key = el.dataset.key;
        if (state.previewingSoundKey === key) {
          stopPreview();
        } else {
          const tr = state.tracks.find(t => t.id === key);
          if (!tr) break;
          pausePlayback();
          state.previewingSoundKey = key;
          audio.playFile(tr, true);
        }
        render();
        break;
      }

      case 'picker-confirm': {
        const pk = state.subOverlay || state.overlay;
        if (!pk || !pk.pendingKey) break;
        const chosen = pk.items.find(x => x.key === pk.pendingKey);
        stopPreview();
        if (chosen) {
          if (pk.onApply === 'alarmSource' && state.overlay?.draft) {
            state.overlay.draft.sourceId = chosen.key;
          } else if (pk.onApply === 'microSound' && state.overlay?.draft) {
            state.overlay.draft.soundId = chosen.key;
            state.overlay.draft.customTitle = chosen.title;
          } else if (pk.onApply === 'pinnedSound') {
            state.microsounds.pinned.soundId = chosen.key;
            state.microsounds.pinned.soundLabel = chosen.title;
          }
        }
        state.subOverlay = null;
        render();
        break;
      }

      // Schedule actions
      case 'alarm-toggle': {
        const a = state.alarms.find(x => x.id === el.dataset.id);
        if (a) { a.enabled = !a.enabled; render(); }
        break;
      }

      case 'alarm-add':
        state.overlay = {
          type: 'alarmEdit',
          draft: {
            id: null, hour: 12, minute: 0, durationMin: 60,
            days: [], sourceType: 'playlist',
            sourceId: state.playlists[1]?.id || state.playlists[0].id, shuffle: false, volume: 85
          }
        };
        render();
        break;

      case 'alarm-edit': {
        const a = state.alarms.find(x => x.id === el.dataset.id);
        if (a) {
          state.overlay = { type: 'alarmEdit', draft: { ...a, days: [...a.days] } };
          render();
        }
        break;
      }

      case 'draft-open-time':
        if (state.overlay?.draft) {
          state.subOverlay = {
            type: 'timeWheel', title: tr('Начало', 'Start'),
            hour: state.overlay.draft.hour, minute: state.overlay.draft.minute,
            onApply: 'alarmTime'
          };
          render();
        }
        break;

      case 'draft-open-dur':
        if (state.overlay?.draft) {
          const m = state.overlay.draft.durationMin;
          state.subOverlay = {
            type: 'durationWheel', title: tr('Длительность', 'Duration'), showPresets: true,
            hours: Math.floor(m / 60), minutes: m % 60,
            onApply: 'alarmDur'
          };
          render();
        }
        break;

      case 'draft-open-source':
        if (state.overlay?.draft) {
          const d = state.overlay.draft;
          if (d.sourceType === 'playlist') {
            state.subOverlay = {
              type: 'soundPicker', title: tr('Выберите плейлист', 'Choose a playlist'), allowImport: false,
              pendingKey: d.sourceId, onApply: 'alarmSource',
              items: getVisiblePlaylists().map(p => {
                const cnt = getPlaylistTracks(p).length;
                return { key: p.id, title: playlistTitle(p), subtitle: formatTrackCount(cnt), disabled: cnt === 0 };
              })
            };
          } else {
            state.subOverlay = {
              type: 'soundPicker', title: tr('Выберите мелодию', 'Choose a track'), allowImport: true,
              pendingKey: d.sourceId, onApply: 'alarmSource',
              items: [
                { key: 'all', title: tr('Вся библиотека', 'Full library') },
                ...libraryTracks().map(t => ({ key: t.id, title: trackTitle(t), previewTrackId: t.id }))
              ]
            };
          }
          render();
        }
        break;

      case 'draft-day': {
        const idx = Number(el.dataset.idx);
        const days = state.overlay?.draft?.days;
        if (days) {
          const pos = days.indexOf(idx);
          if (pos >= 0) days.splice(pos, 1);
          else days.push(idx);
          render();
        }
        break;
      }

      case 'draft-src-type':
        if (state.overlay?.draft) {
          state.overlay.draft.sourceType = el.dataset.val;
          state.overlay.draft.sourceId = el.dataset.val === 'playlist' ? (state.playlists[1]?.id || state.playlists[0].id) : 'all';
          render();
        }
        break;

      case 'draft-shuffle':
        if (state.overlay?.draft) {
          state.overlay.draft.shuffle = !state.overlay.draft.shuffle;
          render();
        }
        break;

      case 'alarm-save': {
        const d = state.overlay?.draft;
        if (!d) break;
        if (d.id) {
          const idx = state.alarms.findIndex(a => a.id === d.id);
          if (idx >= 0) state.alarms[idx] = { ...d };
          showSnackbar(tr('Сеанс сохранён', 'Session saved'));
        } else {
          state.alarms.push({ ...d, id: 'a' + (++nextId), enabled: true });
          showSnackbar(tr('Сеанс создан', 'Session created'));
        }
        state.overlay = null;
        state.tab = 'schedule';
        state.subView = null;
        render();
        break;
      }

      case 'alarm-delete':
        state.alarms = state.alarms.filter(a => a.id !== el.dataset.id);
        state.overlay = null;
        showSnackbar(tr('Сеанс удалён', 'Session deleted'));
        render();
        break;

      // Microsounds actions
      case 'quiet-toggle':
        state.microsounds.quietEnabled = !state.microsounds.quietEnabled;
        render();
        break;

      case 'quiet-time': {
        const which = el.dataset.which;
        const t = parseTimeStr(which === 'start' ? state.microsounds.quietStart : state.microsounds.quietEnd);
        state.overlay = {
          type: 'timeWheel', title: tr('Выбор времени', 'Select time'),
          hour: t.hour, minute: t.minute,
          onApply: which === 'start' ? 'quietStart' : 'quietEnd'
        };
        render();
        break;
      }

      case 'pinned-toggle':
        state.microsounds.pinned.enabled = !state.microsounds.pinned.enabled;
        render();
        break;

      case 'pinned-edit':
        state.overlay = { type: 'pinnedEdit' };
        render();
        break;

      case 'pinned-open-sound':
        state.subOverlay = soundPicker(true, state.microsounds.pinned.soundId || null);
        render();
        break;

      case 'pinned-win-toggle':
        state.microsounds.pinned.windowEnabled = !state.microsounds.pinned.windowEnabled;
        render();
        break;

      case 'pinned-win-time': {
        const which = el.dataset.which;
        const t = parseTimeStr(which === 'start' ? state.microsounds.pinned.windowStart : state.microsounds.pinned.windowEnd);
        state.subOverlay = {
          type: 'timeWheel', title: tr('Выбор времени', 'Select time'),
          hour: t.hour, minute: t.minute,
          onApply: which === 'start' ? 'pinnedWinStart' : 'pinnedWinEnd'
        };
        render();
        break;
      }

      case 'fake-toggle':
        state.microsounds.pinned.fakeEnabled = !state.microsounds.pinned.fakeEnabled;
        render();
        break;

      case 'fake-edit':
        state.overlay = { type: 'fakeEdit' };
        render();
        break;

      case 'micro-toggle': {
        const item = state.microsounds.items.find(x => x.id === el.dataset.id);
        if (item) { item.enabled = !item.enabled; render(); }
        break;
      }

      case 'micro-add':
        state.overlay = {
          type: 'microEdit',
          draft: { id: null, soundId: 'doorbell', min: 60, max: 120, gain: 80, windowEnabled: false, windowStart: '09:00', windowEnd: '21:00' }
        };
        render();
        break;

      case 'micro-edit': {
        const item = state.microsounds.items.find(x => x.id === el.dataset.id);
        if (item) {
          state.overlay = { type: 'microEdit', draft: { ...item } };
          render();
        }
        break;
      }

      case 'micro-open-sound':
        if (state.overlay?.draft) {
          state.subOverlay = soundPicker(false, state.overlay.draft.soundId);
          render();
        }
        break;

      case 'draft-win-toggle':
        if (state.overlay?.draft) {
          state.overlay.draft.windowEnabled = !state.overlay.draft.windowEnabled;
          render();
        }
        break;

      case 'draft-win-time':
        if (state.overlay?.draft) {
          const which = el.dataset.which;
          const t = parseTimeStr(which === 'start' ? state.overlay.draft.windowStart : state.overlay.draft.windowEnd);
          state.subOverlay = {
            type: 'timeWheel', title: tr('Выбор времени', 'Select time'),
            hour: t.hour, minute: t.minute,
            onApply: which === 'start' ? 'draftWinStart' : 'draftWinEnd'
          };
          render();
        }
        break;

      case 'micro-save': {
        const d = state.overlay?.draft;
        if (!d) break;
        const title = soundTitle(d.soundId, d.customTitle || tr('Свой звук', 'Custom sound'));
        const min = Math.max(1, d.min);
        const max = Math.max(min, d.max);
        if (d.id) {
          const idx = state.microsounds.items.findIndex(x => x.id === d.id);
          if (idx >= 0) state.microsounds.items[idx] = { ...state.microsounds.items[idx], soundId: d.soundId, title, min, max, gain: d.gain, windowEnabled: d.windowEnabled, windowStart: d.windowStart, windowEnd: d.windowEnd };
          showSnackbar(tr('Микрозвук сохранён', 'Microsound saved'));
        } else {
          state.microsounds.items.push({ id: 'm' + (++nextId), soundId: d.soundId, title, min, max, gain: d.gain, enabled: true, windowEnabled: d.windowEnabled, windowStart: d.windowStart, windowEnd: d.windowEnd });
          showSnackbar(tr('Микрозвук добавлен', 'Microsound added'));
        }
        state.overlay = null;
        render();
        break;
      }

      case 'micro-delete':
        state.microsounds.items = state.microsounds.items.filter(x => x.id !== el.dataset.id);
        state.overlay = null;
        showSnackbar(tr('Микрозвук удалён', 'Microsound deleted'));
        render();
        break;

      // Settings actions
      case 'set-toggle':
        state.settings[el.dataset.key] = !state.settings[el.dataset.key];
        render();
        break;

      case 'bt-device':
        state.settings.btDevice = el.dataset.id;
        render();
        break;

      case 'bt-sim-toggle':
        state.settings.btConnected = !state.settings.btConnected;
        showSnackbar(state.settings.btConnected
          ? tr(`Подключено к «${state.settings.btDevice}»`, `Connected to "${state.settings.btDevice}"`)
          : tr(`«${state.settings.btDevice}» отключена`, `"${state.settings.btDevice}" disconnected`));
        render();
        break;

      case 'bt-reconnect':
        state.settings.btConnected = true;
        showSnackbar(tr(`Подключено к «${state.settings.btDevice}»`, `Connected to "${state.settings.btDevice}"`));
        render();
        break;

      case 'yt-check-update':
        showSnackbar(tr(`Установлена последняя версия yt-dlp ${state.settings.ytVersion}`, `Latest yt-dlp ${state.settings.ytVersion} is installed`));
        break;

      case 'yt-manage':
        showSnackbar(tr('Открывает системные настройки плагина Android', 'Opens Android system settings for the plugin'));
        break;

      case 'open-storage':
        state.subView = { type: 'storage' };
        render();
        break;

      case 'storage-del-pl': {
        const pl = state.playlists.find(p => p.id === el.dataset.id);
        if (pl) {
          pl.downloaded = false;
          showSnackbar(tr('Файлы удалены', 'Files deleted'));
          render();
        }
        break;
      }

      case 'storage-clear-cache':
        state.settings.cacheMb = 0;
        showSnackbar(tr('Кеш очищен', 'Cache cleared'));
        render();
        break;

      case 'open-reliability':
        state.subView = { type: 'reliability' };
        render();
        break;

      case 'rel-toggle':
        state.settings.reliability[el.dataset.key] = !state.settings.reliability[el.dataset.key];
        render();
        break;

      case 'open-language':
        state.overlay = { type: 'language' };
        render();
        break;

      case 'set-lang':
        state.settings.language = el.dataset.id;
        state.overlay = null;
        render();
        break;

      case 'help-topic':
        state.overlay = { type: 'help', topic: el.dataset.topic };
        render();
        break;

      // Mini-player actions
      case 'mini-toggle':
        if (state.player.trackId && state.player.trackId !== '__live_gen__') {
          startTrackPlayback(state.player.trackId);
        }
        break;

      case 'mini-prev':
        playNextTrack(-1);
        break;

      case 'mini-next':
        playNextTrack(1);
        break;

      case 'mini-mode': {
        const order = ['off', 'shuffle', 'repeat_one'];
        state.player.mode = order[(order.indexOf(state.player.mode) + 1) % order.length];
        const msgs = {
          off: tr('Режим повтора выключен', 'Repeat mode off'),
          shuffle: tr('Случайный порядок включён', 'Shuffle enabled'),
          repeat_one: tr('Повтор текущего трека включён', 'Repeat current track enabled')
        };
        showSnackbar(msgs[state.player.mode]);
        render();
        break;
      }

      case 'mini-jump':
        state.tab = 'music';
        state.musicTab = 'library';
        state.subView = null;
        render();
        break;

      case 'mini-open-gen':
        state.tab = 'music';
        state.musicTab = 'generator';
        state.subView = null;
        render();
        break;

      case 'open-sleep-timer':
        state.overlay = { type: 'sleepTimer' };
        render();
        break;

      case 'sleep-custom':
        state.subOverlay = {
          type: 'durationWheel', title: tr('Длительность воспроизведения', 'Playback duration'), showPresets: false,
          hours: Math.floor((state.player.sleepTimerMin || 30) / 60),
          minutes: (state.player.sleepTimerMin || 30) % 60,
          onApply: 'sleepTimer'
        };
        render();
        break;

      case 'sleep-set': {
        const min = Number(el.dataset.min);
        state.player.sleepTimerMin = min;
        state.player.sleepTimerSecLeft = min * 60;
        state.overlay = null;
        syncPlaybackTicker();
        showSnackbar(min > 0
          ? tr(`Музыка остановится через ${formatAlarmDuration(min)}`, `Music will stop in ${formatAlarmDuration(min)}`)
          : tr('Таймер отключён', 'Timer turned off'));
        render();
        break;
      }
    }
  });

  // Long press on track row creates session (matches "Удерживайте трек, чтобы создать сеанс")
  let longPressTimer = null;
  appRoot?.addEventListener('pointerdown', e => {
    const mainBtn = e.target.closest('.vt-track-main[data-action="track-play"]');
    if (!mainBtn) return;
    const id = mainBtn.dataset.id;
    longPressTimer = setTimeout(() => {
      longPressTimer = null;
      state.overlay = {
        type: 'alarmEdit',
        draft: {
          id: null, hour: 12, minute: 0, durationMin: 60,
          days: [], sourceType: 'track', sourceId: id, shuffle: false, volume: 85
        }
      };
      render();
    }, 520);
  });
  ['pointerup', 'pointerleave', 'pointercancel'].forEach(ev => {
    appRoot?.addEventListener(ev, () => {
      if (longPressTimer) { clearTimeout(longPressTimer); longPressTimer = null; }
    });
  });

  // Keep the phone inert while browsing on touch screens. Move the same
  // running app into a native dialog only after an intentional tap.
  const compactDemo = matchMedia('(max-width: 900px), (pointer: coarse)');
  const demoDialog = $('#demo-dialog');
  const launch = $('.demo-launch');
  const frame = $('.device-frame');
  const homePill = $('.android-nav-pill');
  const showcase = $('.showcase');

  if (appRoot && demoDialog && launch && frame) {
    function syncDemoMode() {
      const preview = compactDemo.matches && typeof demoDialog.showModal === 'function';
      if (!preview && demoDialog.open) closeDemo(true);
      frame.inert = preview;
      launch.hidden = !preview;
      if (showcase) {
        if (preview) showcase.setAttribute('aria-haspopup', 'dialog');
        else showcase.removeAttribute('aria-haspopup');
      }
    }
    compactDemo.addEventListener('change', syncDemoMode);
    syncDemoMode();

    function openDemo() {
      const scroll = $('.vt-viewport', appRoot).scrollTop;
      demoDialog.append(appRoot);
      openModalDialog(demoDialog);
      $('.vt-viewport', appRoot).scrollTop = scroll;
    }
    attachDialogScrollGuard(demoDialog);
    launch.addEventListener('click', openDemo);
    showcase?.addEventListener('click', e => {
      if (launch.hidden || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      openDemo();
    });
    function closeDemo(immediate = false) {
      if (!demoDialog.open) return;
      if (!immediate && demoDialog.classList.contains('is-closing')) return;
      // A closed dialog has no layout, so read the list offset before hiding it.
      const scroll = $('.vt-viewport', appRoot).scrollTop;
      if (audio.mode === 'track') state.player.positionSec = audio.media.currentTime;
      audio.stop();
      if (state.player.playing || state.generator.playing || state.previewingSoundKey) {
        state.player.playing = false;
        state.generator.playing = false;
        state.previewingSoundKey = null;
        syncPlaybackTicker();
        render();
      }
      closeModalDialog(demoDialog, () => {
        if (demoDialog.open) return;
        homePill.before(appRoot);
        $('.vt-viewport', appRoot).scrollTop = scroll;
      }, immediate);
    }
    $('.demo-toolbar button')?.addEventListener('click', () => closeDemo());
    demoDialog.addEventListener('click', e => {
      if (e.target === demoDialog) closeDemo();
    });

    function dismissOverlay(e) {
      if (!state.overlay && !state.subOverlay) return;
      e.preventDefault();
      closeDemoOverlay(Boolean(state.subOverlay));
    }
    demoDialog.addEventListener('cancel', e => {
      e.preventDefault();
      if (state.overlay || state.subOverlay) dismissOverlay(e);
      else closeDemo();
    });
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && !modal?.open && !demoDialog.open && launch.hidden) dismissOverlay(e);
    });

    /* ==================== DEEP LINKS FROM FEATURES TO LIVE DEMO ==================== */
    document.addEventListener('click', e => {
      const btn = e.target.closest('[data-demo-target]');
      if (!btn) return;
      if (modal?.open) { skipReturnFocus = true; closeFeatureModal(true); }
      const target = btn.dataset.demoTarget;
      stopPreview();
      state.subView = null;
      state.overlay = null;
      state.subOverlay = null;

      if (target === 'schedule') {
        state.tab = 'schedule';
      } else if (target === 'schedule-new') {
        state.tab = 'schedule';
        state.overlay = {
          type: 'alarmEdit',
          draft: {
            id: null, hour: 10, minute: 0, durationMin: 120,
            days: [0, 1, 2, 3, 4], sourceType: 'playlist',
            sourceId: state.playlists[2]?.id || state.playlists[0].id, shuffle: false, volume: 85
          }
        };
      } else if (target === 'bluetooth') {
        state.tab = 'settings';
      } else if (target === 'micro') {
        state.tab = 'micro';
      } else if (target === 'collection') {
        state.tab = 'music';
        state.musicTab = 'library';
      } else if (target === 'youtube') {
        state.tab = 'music';
        state.musicTab = 'library';
        state.settings.ytEnabled = true;
        state.overlay = {
          type: 'youtube',
          url: 'https://youtu.be/dQw4w9WgXcQ',
          inspected: false,
          downloading: false,
          progress: 0,
          title: 'Bass Boosted Vibration Mix 60Hz',
          endSec: 150,
          endText: '02:30'
        };
      } else if (target === 'generator') {
        state.tab = 'music';
        state.musicTab = 'generator';
      } else if (target === 'equalizer') {
        state.tab = 'equalizer';
      } else if (target === 'echo') {
        state.tab = 'equalizer';
        state.eq.enabled = true;
        state.eq.echoMs = 100;
        audio.applyEq(state.eq);
        showSnackbar(tr('Эхо включено · 100 мс', 'Echo enabled · 100 ms'));
      } else if (target === 'choppy') {
        state.tab = 'settings';
        state.settings.choppyEnabled = true;
        showSnackbar(tr('Прерывистая музыка включена', 'Intermittent music enabled'));
      }

      render();

      if (!launch.hidden) openDemo();
      if (target === 'bluetooth' || target === 'choppy') {
        const anchor = $(target === 'bluetooth' ? '#vt-sec-bt' : '#vt-sec-choppy', appRoot);
        const viewport = $('.vt-viewport', appRoot);
        if (anchor) viewport.scrollTop += anchor.getBoundingClientRect().top - viewport.getBoundingClientRect().top;
      }

      if (demoDialog.open) return;
      frame.scrollIntoView({ block: 'center' });
      frame.classList.add('is-focused');
      setTimeout(() => frame.classList.remove('is-focused'), 950);
    });

    if (location.hash === '#demo-collection') {
      state.tab = 'music';
      state.musicTab = 'library';
      requestAnimationFrame(() => frame.scrollIntoView({ block: 'center' }));
    }
    render();
    loadCatalog();
  }

  /* ==================== CATALOG PAGE PLAYER (/sounds/) ==================== */
  const catalogCards = [...document.querySelectorAll('.cat-card[id]')];
  if (catalogCards.length) {
    const enPage = siteLang === 'en';
    const ct = (ru, en) => (enPage ? en : ru);
    const VOLUME_OFF_SVG = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg>';
    const TRACK_URL_RE = /^https:\/\/github\.com\/anichivo\/playlists\/releases\/download\/[\w-]+\/[\w.-]+\.mp3$/i;

    const cardMap = new Map();
    const manifestMap = new Map();
    let manifestPromise = null;
    let manifestReady = false;

    const cp = {
      slug: null,
      trackIdx: 0,
      playing: false,
      loading: false,
      mode: 'loop', // loop | repeat_one | shuffle
      seeking: false,
      volume: 0.75,
      muted: false,
      playReqId: 0
    };

    try {
      const rawVol = localStorage.getItem('vt_cat_vol');
      if (rawVol !== null && rawVol !== '') {
        const savedVol = Number(rawVol);
        if (Number.isFinite(savedVol) && savedVol >= 0 && savedVol <= 1) {
          cp.volume = savedVol;
          cp.muted = savedVol === 0;
        }
      }
    } catch (_) {}

    const media = new Audio();
    media.preload = 'metadata';
    media.volume = cp.volume;
    media.muted = cp.muted;

    let toastTimer = null;
    const toastEl = document.createElement('div');
    toastEl.className = 'cat-player-toast';
    toastEl.setAttribute('role', 'status');
    toastEl.setAttribute('aria-live', 'polite');
    document.body.append(toastEl);

    function showToast(msg) {
      toastEl.textContent = msg;
      toastEl.classList.add('is-open');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toastEl.classList.remove('is-open'), 2400);
    }

    function fetchManifest() {
      if (manifestReady) return Promise.resolve(manifestMap);
      if (manifestPromise) return manifestPromise;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 14000);
      manifestPromise = fetch(CATALOG_ROOT + 'manifest.json', { signal: controller.signal })
        .then(res => {
          if (!res.ok) throw new Error('HTTP ' + res.status);
          return res.json();
        })
        .then(data => {
          manifestMap.clear();
          for (const pl of data.playlists || []) {
            if (typeof pl.id !== 'string' || !Array.isArray(pl.tracks)) continue;
            const urls = [];
            for (const item of pl.tracks) {
              if (item && typeof item.url === 'string' && TRACK_URL_RE.test(item.url)) {
                urls.push(item.url);
              }
            }
            if (urls.length) manifestMap.set(pl.id, urls);
          }
          manifestReady = manifestMap.size > 0;
          if (!manifestReady) throw new Error('Empty manifest');
          // Mark single-track cards accurately once manifest arrives
          for (const [slug, info] of cardMap.entries()) {
            const urls = manifestMap.get(slug);
            if (urls) info.card.classList.toggle('is-single', urls.length <= 1);
          }
          return manifestMap;
        })
        .catch(err => {
          manifestPromise = null;
          throw err;
        })
        .finally(() => clearTimeout(timeout));
      return manifestPromise;
    }

    // Build sticky mini-player DOM
    const bar = document.createElement('section');
    bar.className = 'cat-player';
    bar.setAttribute('aria-label', ct('Мини-проигрыватель каталога', 'Catalog mini player'));
    bar.innerHTML = `
      <div class="cat-player-seek">
        <div class="cat-player-seek-fill" data-cp="fill"></div>
        <div class="cat-player-seek-thumb" data-cp="thumb"></div>
        <input type="range" min="0" max="1000" value="0" step="1" disabled data-cp="seek" aria-label="${ct('Перемотка', 'Seek')}">
      </div>
      <div class="wrap cat-player-inner">
        <div class="cat-player-info">
          <span class="cat-player-ico" aria-hidden="true"><span class="cat-card-mask" data-cp="icon"></span></span>
          <div class="cat-player-meta">
            <button type="button" class="cat-player-title" data-cp="scroll" title="${ct('Перейти к плейлисту', 'Scroll to playlist')}"></button>
            <div class="cat-player-sub" data-cp="track-label"></div>
          </div>
        </div>
        <div class="cat-player-ctrls">
          <button type="button" class="cat-pbtn" data-cp="mode" aria-label="${ct('Режим воспроизведения', 'Playback mode')}"></button>
          <button type="button" class="cat-pbtn" data-cp="prev" aria-label="${ct('Предыдущий трек', 'Previous track')}">${ICONS.prev}</button>
          <button type="button" class="cat-pbtn cat-pbtn-main" data-cp="toggle" aria-label="${ct('Воспроизвести', 'Play')}">${ICONS.play}</button>
          <button type="button" class="cat-pbtn" data-cp="next" aria-label="${ct('Следующий трек', 'Next track')}">${ICONS.next}</button>
          <button type="button" class="cat-pbtn cat-player-close-sm" data-cp="close" aria-label="${ct('Остановить и закрыть', 'Stop and close')}">${ICONS.close}</button>
        </div>
        <div class="cat-player-right">
          <span class="cat-player-time" data-cp="time">0:00</span>
          <div class="cat-player-vol">
            <button type="button" class="cat-pbtn" data-cp="mute" aria-label="${ct('Звук', 'Mute')}">${ICONS.volumeUp}</button>
            <input type="range" min="0" max="100" value="${Math.round(cp.volume * 100)}" data-cp="vol" aria-label="${ct('Громкость', 'Volume')}">
          </div>
          <button type="button" class="cat-pbtn" data-cp="close" aria-label="${ct('Остановить и закрыть', 'Stop and close')}">${ICONS.close}</button>
        </div>
      </div>
    `;
    document.body.append(bar);

    const cpEls = {
      fill: $('[data-cp="fill"]', bar),
      thumb: $('[data-cp="thumb"]', bar),
      seek: $('[data-cp="seek"]', bar),
      icon: $('[data-cp="icon"]', bar),
      title: $('[data-cp="scroll"]', bar),
      trackLabel: $('[data-cp="track-label"]', bar),
      mode: $('[data-cp="mode"]', bar),
      prev: $('[data-cp="prev"]', bar),
      toggle: $('[data-cp="toggle"]', bar),
      next: $('[data-cp="next"]', bar),
      time: $('[data-cp="time"]', bar),
      mute: $('[data-cp="mute"]', bar),
      vol: $('[data-cp="vol"]', bar)
    };

    // Enhance every playlist card with dynamic playback controls
    for (const card of catalogCards) {
      const slug = card.id;
      const title = card.querySelector('h3')?.textContent?.trim() || slug;
      const maskEl = card.querySelector('.cat-card-mask');
      const iconStyle = maskEl ? maskEl.getAttribute('style') || '' : '';
      const foot = card.querySelector('.cat-card-foot');
      const countEl = foot?.querySelector('.cat-count') || card.querySelector('.cat-count');
      const parsedCount = parseInt(countEl?.textContent || '0', 10) || 0;

      card.classList.add('is-playable');
      if (parsedCount === 1) card.classList.add('is-single');

      const statWrap = document.createElement('div');
      statWrap.className = 'cat-card-stat';
      if (countEl) statWrap.append(countEl);
      const liveEl = document.createElement('span');
      liveEl.className = 'cat-card-live';
      liveEl.innerHTML = '<span class="cat-eq-bars" aria-hidden="true"><i></i><i></i><i></i></span><span class="cat-live-txt"></span>';
      statWrap.append(liveEl);

      const ctrls = document.createElement('div');
      ctrls.className = 'cat-card-ctrls';
      ctrls.innerHTML = `
        <button type="button" class="cat-ctrl cat-prev" data-card-act="prev" aria-label="${esc(ct('Предыдущий трек', 'Previous track'))}">${ICONS.prev}</button>
        <button type="button" class="cat-ctrl cat-play" data-card-act="play" aria-label="${esc(ct(`Воспроизвести «${title}»`, `Play "${title}"`))}">${ICONS.play}</button>
        <button type="button" class="cat-ctrl cat-next" data-card-act="next" aria-label="${esc(ct('Следующий трек', 'Next track'))}">${ICONS.next}</button>
      `;

      if (foot) {
        foot.replaceChildren(statWrap, ctrls);
      } else {
        const newFoot = document.createElement('div');
        newFoot.className = 'cat-card-foot';
        newFoot.append(statWrap, ctrls);
        card.append(newFoot);
      }

      const info = {
        slug,
        title,
        iconStyle,
        count: parsedCount,
        card,
        liveTxt: liveEl.querySelector('.cat-live-txt'),
        playBtn: ctrls.querySelector('.cat-play'),
        prevBtn: ctrls.querySelector('.cat-prev'),
        nextBtn: ctrls.querySelector('.cat-next')
      };
      cardMap.set(slug, info);

      card.addEventListener('click', e => {
        if (window.getSelection?.().toString()) return;
        const btn = e.target.closest('[data-card-act]');
        if (btn) {
          e.stopPropagation();
          const act = btn.dataset.cardAct;
          if (act === 'play') handleCardPlayToggle(slug);
          else if (act === 'prev') stepTrack(-1, slug);
          else if (act === 'next') stepTrack(1, slug);
          return;
        }
        handleCardPlayToggle(slug);
      });
    }

    function modeMeta() {
      if (cp.mode === 'repeat_one') {
        return {
          icon: ICONS.repeatOne,
          active: true,
          label: ct('Повтор одного трека', 'Repeat current track')
        };
      }
      if (cp.mode === 'shuffle') {
        return {
          icon: ICONS.shuffle,
          active: true,
          label: ct('Случайный порядок', 'Shuffle')
        };
      }
      return {
        icon: ICONS.repeat,
        active: false,
        label: ct('Повтор плейлиста', 'Loop playlist')
      };
    }

    function updateProgressUI() {
      const dur = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 0;
      const cur = Number.isFinite(media.currentTime) ? media.currentTime : 0;
      const pct = dur ? Math.min(100, (cur / dur) * 100) : 0;
      if (!cp.seeking) {
        cpEls.fill.style.width = pct.toFixed(2) + '%';
        cpEls.thumb.style.left = pct.toFixed(2) + '%';
        cpEls.seek.value = String(Math.round(pct * 10));
      }
      cpEls.seek.disabled = !dur;
      cpEls.time.textContent = dur
        ? `${formatDurationShort(cur)} / ${formatDurationShort(dur)}`
        : formatDurationShort(cur);
    }

    function updateMediaSession() {
      if (!('mediaSession' in navigator)) return;
      const info = cp.slug ? cardMap.get(cp.slug) : null;
      const urls = cp.slug ? manifestMap.get(cp.slug) : null;
      if (!info) {
        navigator.mediaSession.playbackState = 'none';
        return;
      }
      const total = urls?.length || info.count || 1;
      try {
        navigator.mediaSession.metadata = new MediaMetadata({
          title: info.title,
          artist: `VibraTuner · ${ct(`Трек ${cp.trackIdx + 1} из ${total}`, `Track ${cp.trackIdx + 1} of ${total}`)}`,
          artwork: [
            { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: '/icon-512.png', sizes: '512x512', type: 'image/png' }
          ]
        });
      } catch (_) {}
      navigator.mediaSession.playbackState = cp.playing ? 'playing' : 'paused';
    }

    function syncUI() {
      const activeInfo = cp.slug ? cardMap.get(cp.slug) : null;
      const urls = cp.slug ? manifestMap.get(cp.slug) : null;
      const total = urls?.length || activeInfo?.count || 0;

      for (const [slug, info] of cardMap.entries()) {
        const isActive = slug === cp.slug;
        const isPlaying = isActive && cp.playing;
        const isLoading = isActive && cp.loading;
        info.card.classList.toggle('is-active', isActive);
        info.card.classList.toggle('is-playing', isPlaying);
        info.card.classList.toggle('is-loading', isLoading);

        if (isLoading) {
          info.playBtn.innerHTML = '<span class="cat-spin" aria-hidden="true"></span>';
          info.playBtn.setAttribute('aria-label', ct('Загрузка…', 'Loading…'));
          info.liveTxt.textContent = ct('Загрузка…', 'Loading…');
        } else if (isPlaying) {
          info.playBtn.innerHTML = ICONS.pause;
          info.playBtn.setAttribute('aria-label', ct(`Пауза «${info.title}»`, `Pause "${info.title}"`));
          info.liveTxt.textContent = total ? `${cp.trackIdx + 1} / ${total}` : '';
        } else {
          info.playBtn.innerHTML = ICONS.play;
          info.playBtn.setAttribute('aria-label', ct(`Воспроизвести «${info.title}»`, `Play "${info.title}"`));
          if (isActive && total) info.liveTxt.textContent = `${cp.trackIdx + 1} / ${total}`;
        }
      }

      const visible = Boolean(activeInfo);
      bar.classList.toggle('is-visible', visible);
      bar.classList.toggle('is-playing', cp.playing);
      document.body.classList.toggle('has-cat-player', visible);

      if (activeInfo) {
        cpEls.icon.setAttribute('style', activeInfo.iconStyle);
        cpEls.title.textContent = activeInfo.title;
        cpEls.trackLabel.textContent = cp.loading
          ? ct('Загрузка…', 'Loading…')
          : ct(`Трек ${cp.trackIdx + 1} из ${total || 1}`, `Track ${cp.trackIdx + 1} of ${total || 1}`);

        if (cp.loading) {
          cpEls.toggle.innerHTML = '<span class="cat-spin" aria-hidden="true"></span>';
          cpEls.toggle.setAttribute('aria-label', ct('Загрузка…', 'Loading…'));
        } else if (cp.playing) {
          cpEls.toggle.innerHTML = ICONS.pause;
          cpEls.toggle.setAttribute('aria-label', ct('Пауза', 'Pause'));
        } else {
          cpEls.toggle.innerHTML = ICONS.play;
          cpEls.toggle.setAttribute('aria-label', ct('Воспроизвести', 'Play'));
        }

        const single = total <= 1;
        cpEls.prev.disabled = single;
        cpEls.next.disabled = single;

        const mm = modeMeta();
        cpEls.mode.innerHTML = mm.icon;
        cpEls.mode.classList.toggle('is-on', mm.active);
        cpEls.mode.title = mm.label;
        cpEls.mode.setAttribute('aria-label', mm.label);

        cpEls.mute.innerHTML = (cp.muted || cp.volume === 0) ? VOLUME_OFF_SVG : ICONS.volumeUp;
        cpEls.vol.value = String(Math.round((cp.muted ? 0 : cp.volume) * 100));
      }

      updateMediaSession();
    }

    function playUrlAt(slug, index) {
      const urls = manifestMap.get(slug);
      if (!urls || !urls.length) return;
      const safeIdx = ((index % urls.length) + urls.length) % urls.length;
      const reqId = ++cp.playReqId;
      cp.slug = slug;
      cp.trackIdx = safeIdx;
      cp.loading = true;
      cp.playing = false;
      cpEls.fill.style.width = '0%';
      cpEls.thumb.style.left = '0%';
      cpEls.seek.value = '0';
      cpEls.seek.disabled = true;
      cpEls.time.textContent = '0:00';
      syncUI();

      media.src = urls[safeIdx];
      media.currentTime = 0;
      const promise = media.play();
      if (promise && typeof promise.catch === 'function') {
        promise.catch(err => {
          if (reqId !== cp.playReqId) return;
          if (err && err.name === 'AbortError') return;
          cp.loading = false;
          cp.playing = false;
          syncUI();
          if (err && err.name === 'NotAllowedError') {
            showToast(ct('Нажмите Play ещё раз для запуска звука', 'Tap Play again to start audio'));
          } else {
            showToast(ct('Не удалось воспроизвести трек. Попробуйте следующий.', 'Could not play this track. Try the next one.'));
          }
        });
      }
    }

    async function startPlaylist(slug, startIdx = null) {
      const reqId = ++cp.playReqId;
      cp.slug = slug;
      cp.loading = true;
      cp.playing = false;
      syncUI();
      try {
        await fetchManifest();
        if (reqId !== cp.playReqId) return;
        const urls = manifestMap.get(slug);
        if (!urls || !urls.length) throw new Error('Playlist missing');
        let idx = startIdx;
        if (idx === null) {
          idx = (cp.mode === 'shuffle' && urls.length > 1) ? Math.floor(Math.random() * urls.length) : 0;
        }
        playUrlAt(slug, idx);
      } catch (_) {
        if (reqId !== cp.playReqId) return;
        cp.loading = false;
        cp.playing = false;
        cp.slug = null;
        syncUI();
        showToast(ct('Не удалось загрузить каталог треков. Проверьте соединение.', 'Could not load tracks. Check your connection.'));
      }
    }

    function handleCardPlayToggle(slug) {
      if (cp.slug !== slug) {
        if (manifestReady) {
          const urls = manifestMap.get(slug);
          if (urls && urls.length) {
            const idx = (cp.mode === 'shuffle' && urls.length > 1) ? Math.floor(Math.random() * urls.length) : 0;
            playUrlAt(slug, idx);
            return;
          }
        }
        startPlaylist(slug);
        return;
      }
      togglePlayPause();
    }

    function togglePlayPause() {
      if (!cp.slug) return;
      if (cp.loading) return;
      if (cp.playing) {
        media.pause();
        cp.playing = false;
        syncUI();
      } else {
        if (!media.src) {
          startPlaylist(cp.slug, cp.trackIdx);
          return;
        }
        const reqId = ++cp.playReqId;
        cp.loading = true;
        syncUI();
        media.play().catch(err => {
          if (reqId !== cp.playReqId || (err && err.name === 'AbortError')) return;
          cp.loading = false;
          cp.playing = false;
          syncUI();
          showToast(ct('Не удалось возобновить воспроизведение', 'Could not resume playback'));
        });
      }
    }

    function stepTrack(dir, targetSlug = cp.slug) {
      if (!targetSlug) return;
      if (!manifestReady) {
        startPlaylist(targetSlug);
        return;
      }
      const urls = manifestMap.get(targetSlug);
      if (!urls || !urls.length) return;
      if (targetSlug !== cp.slug) {
        playUrlAt(targetSlug, 0);
        return;
      }
      if (urls.length === 1) {
        media.currentTime = 0;
        if (!cp.playing) togglePlayPause();
        return;
      }
      let nextIdx;
      if (cp.mode === 'shuffle') {
        do { nextIdx = Math.floor(Math.random() * urls.length); } while (nextIdx === cp.trackIdx);
      } else {
        nextIdx = (cp.trackIdx + dir + urls.length) % urls.length;
      }
      playUrlAt(targetSlug, nextIdx);
    }

    function stopAndClose() {
      cp.playReqId++;
      media.pause();
      media.removeAttribute('src');
      media.load();
      cp.slug = null;
      cp.trackIdx = 0;
      cp.playing = false;
      cp.loading = false;
      syncUI();
    }

    function cycleMode() {
      const order = ['loop', 'repeat_one', 'shuffle'];
      cp.mode = order[(order.indexOf(cp.mode) + 1) % order.length];
      showToast(modeMeta().label);
      syncUI();
    }

    // Audio element events
    media.addEventListener('playing', () => {
      cp.loading = false;
      cp.playing = true;
      syncUI();
    });
    media.addEventListener('waiting', () => {
      if (cp.slug) {
        cp.loading = true;
        syncUI();
      }
    });
    media.addEventListener('canplay', () => {
      if (cp.loading && !media.paused) {
        cp.loading = false;
        cp.playing = true;
        syncUI();
      }
    });
    media.addEventListener('pause', () => {
      if (cp.slug && !media.ended && !cp.loading) {
        cp.playing = false;
        syncUI();
      }
    });
    media.addEventListener('loadedmetadata', updateProgressUI);
    media.addEventListener('durationchange', updateProgressUI);
    media.addEventListener('timeupdate', updateProgressUI);
    media.addEventListener('ended', () => {
      if (!cp.slug) return;
      if (cp.mode === 'repeat_one') {
        media.currentTime = 0;
        media.play().catch(() => {});
        return;
      }
      stepTrack(1, cp.slug);
    });
    media.addEventListener('error', () => {
      if (!cp.slug || !media.getAttribute('src')) return;
      cp.loading = false;
      cp.playing = false;
      syncUI();
      showToast(ct('Не удалось загрузить трек. Попробуйте переключить на следующий.', 'Failed to load track. Try skipping to the next one.'));
    });

    // Mini-player UI interactions
    bar.addEventListener('click', e => {
      const btn = e.target.closest('button[data-cp]');
      if (!btn) return;
      const act = btn.dataset.cp;
      if (act === 'toggle') togglePlayPause();
      else if (act === 'prev') stepTrack(-1);
      else if (act === 'next') stepTrack(1);
      else if (act === 'close') stopAndClose();
      else if (act === 'mode') cycleMode();
      else if (act === 'scroll' && cp.slug) {
        cardMap.get(cp.slug)?.card.scrollIntoView({ behavior: reducedMotion.matches ? 'auto' : 'smooth', block: 'center' });
      } else if (act === 'mute') {
        cp.muted = !cp.muted;
        if (!cp.muted && cp.volume === 0) cp.volume = 0.75;
        media.muted = cp.muted;
        media.volume = cp.volume;
        syncUI();
      }
    });

    cpEls.seek.addEventListener('input', () => {
      const dur = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 0;
      if (!dur) return;
      cp.seeking = true;
      const pct = Number(cpEls.seek.value) / 10;
      cpEls.fill.style.width = pct.toFixed(2) + '%';
      cpEls.thumb.style.left = pct.toFixed(2) + '%';
      cpEls.time.textContent = `${formatDurationShort((pct / 100) * dur)} / ${formatDurationShort(dur)}`;
    });
    cpEls.seek.addEventListener('change', () => {
      const dur = Number.isFinite(media.duration) && media.duration > 0 ? media.duration : 0;
      if (dur) media.currentTime = (Number(cpEls.seek.value) / 1000) * dur;
      cp.seeking = false;
      updateProgressUI();
    });

    cpEls.vol.addEventListener('input', () => {
      const v = Math.max(0, Math.min(1, Number(cpEls.vol.value) / 100));
      cp.volume = v;
      cp.muted = v === 0;
      media.volume = v;
      media.muted = cp.muted;
      try { localStorage.setItem('vt_cat_vol', String(v)); } catch (_) {}
      cpEls.mute.innerHTML = cp.muted ? VOLUME_OFF_SVG : ICONS.volumeUp;
    });

    document.addEventListener('keydown', e => {
      if (e.code === 'Space' && cp.slug && document.activeElement === document.body) {
        e.preventDefault();
        togglePlayPause();
      }
    });

    if ('mediaSession' in navigator) {
      const safeSet = (action, fn) => { try { navigator.mediaSession.setActionHandler(action, fn); } catch (_) {} };
      safeSet('play', () => { if (cp.slug && !cp.playing) togglePlayPause(); });
      safeSet('pause', () => { if (cp.slug && cp.playing) togglePlayPause(); });
      safeSet('previoustrack', () => stepTrack(-1));
      safeSet('nexttrack', () => stepTrack(1));
      safeSet('stop', () => stopAndClose());
      safeSet('seekto', details => {
        if (details && Number.isFinite(details.seekTime) && Number.isFinite(media.duration)) {
          media.currentTime = Math.max(0, Math.min(media.duration, details.seekTime));
          updateProgressUI();
        }
      });
    }

    // Preload manifest in background so first click plays instantly (including on iOS Safari)
    fetchManifest().catch(() => {});
  }
})();
