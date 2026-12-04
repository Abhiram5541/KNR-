(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var $$ = function (s, root) { return Array.prototype.slice.call((root || document).querySelectorAll(s)); };
  // run something a moment after the page has loaded, so the first view gets the connection to itself
  var afterLoad = function (fn, ms) { window.addEventListener('load', function () { setTimeout(fn, ms); }); };
  // extras that are not needed for the first view wait for the visitor's first move, or 4 seconds after load
  var whenActive = function (fn) {
    var go = function () { if (fn) { var run = fn; fn = null; run(); } };
    ['scroll', 'pointerdown', 'pointermove', 'touchstart', 'keydown'].forEach(function (e) {
      window.addEventListener(e, go, { once: true, passive: true });
    });
    afterLoad(go, 4000);
  };

  // Areas strip: gentle scrolling, with manual and keyboard controls.
  $$('.area-scroll').forEach(function (section) {
    var toggle = section.querySelector('[data-area-toggle]');
    var paused = reduce;
    function label() {
      toggle.textContent = paused ? 'Play motion' : 'Pause motion';
      toggle.setAttribute('aria-pressed', String(paused));
    }
    label();
    toggle.addEventListener('click', function () { paused = !paused; label(); });
    var firstViewport = section.querySelector('.area-viewport');
    var secondViewport = firstViewport.cloneNode(true);
    var firstList = firstViewport.querySelector('.pills');
    var secondList = secondViewport.querySelector('.pills');
    var allItems = Array.prototype.slice.call(firstList.children);
    firstList.replaceChildren.apply(firstList, allItems.slice(0, 11));
    secondList.replaceChildren.apply(secondList, allItems.slice(11));
    secondViewport.setAttribute('aria-label', 'More areas we cover');
    section.appendChild(secondViewport);
    $$('.area-viewport', section).forEach(function (viewport, rowIndex) {
    var list = viewport.querySelector('.pills');
    var originals = Array.prototype.slice.call(list.children);
    originals.forEach(function (item, index) {
      if (index % 4 === 0) item.classList.add('area-accent');
      var copy = item.cloneNode(true);
      copy.setAttribute('aria-hidden', 'true');
      list.appendChild(copy);
    });
    var hovering = false, focused = false, position = 0, last = 0, manualUntil = 0;
    section.querySelector('[data-area-prev]').addEventListener('click', function () { viewport.scrollBy({ left: -280, behavior: reduce ? 'auto' : 'smooth' }); });
    section.querySelector('[data-area-next]').addEventListener('click', function () { viewport.scrollBy({ left: 280, behavior: reduce ? 'auto' : 'smooth' }); });
    section.addEventListener('mouseenter', function () { hovering = true; });
    section.addEventListener('mouseleave', function () { hovering = false; });
    section.addEventListener('focusin', function () { focused = true; });
    section.addEventListener('focusout', function (event) { focused = section.contains(event.relatedTarget); });
    ['touchstart', 'wheel', 'keydown', 'pointerdown'].forEach(function (event) {
      viewport.addEventListener(event, function () { manualUntil = performance.now() + 4000; }, { passive: true });
    });
    function animate(time) {
      var elapsed = last ? Math.min(time - last, 50) : 0;
      last = time;
      var cycle = list.children[originals.length].offsetLeft - list.children[0].offsetLeft;
      var bounds = viewport.getBoundingClientRect();
      if (!paused && !hovering && !focused && !document.hidden && time > manualUntil && cycle > viewport.clientWidth && bounds.bottom > 0 && bounds.top < window.innerHeight) {
        position = (position + (rowIndex ? -1 : 1) * elapsed * 0.035 + cycle) % cycle;
        viewport.scrollLeft = position;
      } else { position = viewport.scrollLeft; }
      requestAnimationFrame(animate);
    }
    requestAnimationFrame(animate);
    });
  });

  // ---------- services wheel: the pinned section turns a dial as you scroll ----------
  // Scroll sets a target that rests on each service (detents); a light spring follows it,
  // so the dial has weight and settles with a small overshoot.
  var wheelTick = null;
  var wheelSec = document.querySelector('.wheel-sec');
  if (wheelSec) {
    var wStage = wheelSec.querySelector('.wheel-stage');
    var wHub = wheelSec.querySelector('.wheel-hub');
    var wAmbient = wHub.cloneNode(true);
    wAmbient.className = 'wheel-ambient';
    wStage.prepend(wAmbient);
    var wItems = $$('.wheel-item', wheelSec), wDetails = $$('.wheel-details > li', wheelSec);
    var wHubImgs = $$('img', wHub), wAmbImgs = $$('img', wAmbient);
    // the glow is heavily blurred, so the small rim thumbnails are enough
    wAmbImgs.forEach(function (im, k) { im.dataset.src = wItems[k].querySelector('img').dataset.src; });
    whenActive(function () {
      $$('img[data-src]', wheelSec).forEach(function (im) { im.src = im.dataset.src; im.removeAttribute('data-src'); });
    });
    var wBar = wheelSec.querySelector('.wheel-bar span');
    var wArc = wheelSec.querySelector('.wheel-arc .arc-fill');
    var wGhost = wheelSec.querySelector('.wheel-ghost > span');
    var wCount = wheelSec.querySelector('.wheel-count');
    var wN = wItems.length, wStep = 360 / wN, wActive = 0, wCur = 0, wVel = 0, wLast = 0;
    var pad2 = function (v) { return String(v).padStart(2, '0'); };
    var wRun = function () { return wheelSec.offsetHeight - window.innerHeight; };
    var clamp = function (v, lo, hi) { return Math.min(hi, Math.max(lo, v)); };
    $$('.wheel-details h3', wheelSec).forEach(splitWords);
    wDetails.forEach(function (li) { Array.prototype.forEach.call(li.children, function (c, d) { c.style.setProperty('--d', d); }); });
    // jump an element to its resting (hidden) state without animating, then let `cls` animate it in
    var playIn = function (el, cls, drop) {
      el.classList.add('no-anim');
      if (drop) el.classList.remove(drop);
      void el.offsetWidth;
      el.classList.remove('no-anim');
      el.classList.add(cls);
    };
    var setActive = function (i) {
      if (i === wActive) return;
      var prev = wActive, dir = i > prev ? 1 : -1;
      wActive = i;
      wDetails.forEach(function (li) { li.classList.remove('is-leaving'); });
      wDetails[prev].style.setProperty('--dir', dir);
      wDetails[prev].classList.remove('is-active');
      wDetails[prev].classList.add('is-leaving');
      wDetails[i].style.setProperty('--dir', dir);
      playIn(wDetails[i], 'is-active');
      wHub.style.setProperty('--wy', dir > 0 ? '25%' : '75%');
      wHubImgs.forEach(function (im, k) { if (k !== prev) im.classList.remove('is-prev'); });
      wHubImgs[prev].classList.remove('is-active');
      wHubImgs[prev].classList.add('is-prev');
      playIn(wHubImgs[i], 'is-active', 'is-prev');
      [wItems, wAmbImgs].forEach(function (g) { g.forEach(function (el, k) { el.classList.toggle('is-active', k === i); }); });
      wItems.forEach(function (b, k) { b.setAttribute('aria-pressed', String(k === i)); });
      if (wCount) wCount.textContent = pad2(i + 1) + ' / ' + pad2(wN);
    };
    // rest for the first and last 20% of each step, ease through the middle 60%
    var detent = function (p) {
      var s = p * (wN - 1), i = Math.min(Math.floor(s), wN - 2), x = clamp((s - i - 0.2) / 0.6, 0, 1);
      return i + x * x * (3 - 2 * x);
    };
    wheelTick = function (t) {
      var dt = wLast ? Math.min((t - wLast) / 16.7, 3) : 1;
      wLast = t;
      var r = wheelSec.getBoundingClientRect(), vh = window.innerHeight;
      if (r.bottom < 0 || r.top > vh) return;
      var run = wRun(), target = detent(run > 0 ? clamp(-r.top / run, 0, 1) : 0);
      if (reduce) wCur = target;
      else { wVel = (wVel + (target - wCur) * 0.1 * dt) * Math.pow(0.7, dt); wCur += wVel * dt; }
      // as the section scrolls into view the dial spins in and spreads out from the hub
      var intro = reduce ? 1 : 1 - Math.pow(1 - clamp(1 - r.top / vh, 0, 1), 3);
      var rot = -wCur * wStep + (1 - intro) * 140, pos = -rot / wStep;
      wStage.style.setProperty('--rot', rot.toFixed(2) + 'deg');
      wStage.style.setProperty('--intro', intro.toFixed(3));
      wItems.forEach(function (b, k) {
        var d = (((k - pos) % wN) + wN) % wN;
        b.style.setProperty('--near', Math.max(0, 1 - Math.min(d, wN - d)).toFixed(3));
      });
      var prog = clamp(wCur / (wN - 1), 0, 1);
      if (wBar) wBar.style.transform = 'scaleX(' + prog.toFixed(4) + ')';
      if (wArc) wArc.style.strokeDashoffset = (100 - prog * 100).toFixed(2);
      if (wGhost) wGhost.style.transform = 'translate3d(0,' + (-clamp(wCur, 0, wN - 1)).toFixed(3) + 'em,0)';
      setActive(clamp(Math.round(wCur), 0, wN - 1));
    };
    // clicking a service on the rim scrolls to the point where it rests under the pointer
    wItems.forEach(function (b, k) {
      b.addEventListener('click', function () {
        var top = wheelSec.getBoundingClientRect().top + window.scrollY + wRun() * k / (wN - 1) + 2;
        if (lenis) lenis.scrollTo(top, { duration: 1.4 }); else window.scrollTo({ top: top, behavior: reduce ? 'auto' : 'smooth' });
      });
    });
  }

  // ---------- flip cards: touch screens have no hover, so a tap turns them ----------
  if (!window.matchMedia('(hover: hover)').matches) {
    $$('.flip').forEach(function (card) {
      card.addEventListener('click', function (e) {
        if (e.target.closest('a, button')) return;
        card.classList.toggle('is-flipped');
      });
    });
  }

  // ---------- smooth scroll + parallax (one rAF loop) ----------
  var lenis = null;
  var parallax = $$('[data-speed]');
  function applyParallax() {
    var vh = window.innerHeight;
    parallax.forEach(function (el) {
      var r = el.parentElement.getBoundingClientRect();
      if (r.bottom < -200 || r.top > vh + 200) return;
      var offset = (r.top + r.height / 2 - vh / 2) * parseFloat(el.dataset.speed);
      // never move further than the spare image around the frame, so no gap shows
      var slack = (el.offsetHeight - el.parentElement.offsetHeight) / 2;
      if (slack > 0) offset = Math.max(-slack, Math.min(slack, offset));
      el.style.transform = 'translate3d(0,' + offset.toFixed(1) + 'px,0)';
    });
  }
  function loop(t) {
    if (lenis) lenis.raf(t);
    if (!reduce && parallax.length) applyParallax();
    if (wheelTick) wheelTick(t);
    requestAnimationFrame(loop);
  }
  function startLenis() {
    if (reduce || !window.Lenis || lenis) return;
    lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
  }
  // smooth scrolling is for mouse wheels, so touch screens skip the download
  if (!reduce && window.matchMedia('(pointer: fine)').matches) {
    afterLoad(function () {
      var tag = document.createElement('script');
      tag.src = 'https://cdn.jsdelivr.net/npm/lenis@1.1.13/dist/lenis.min.js';
      tag.async = true;
      tag.onload = startLenis;
      document.head.appendChild(tag);
    }, 1000);
  }
  requestAnimationFrame(loop);

  // ---------- header: glass pills once scrolled, dropdown panels ----------
  var hdr = document.getElementById('hdr');
  if (hdr) {
    if ('IntersectionObserver' in window) {
      var sentinel = document.createElement('div');
      sentinel.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:40px;pointer-events:none';
      document.body.prepend(sentinel);
      new IntersectionObserver(function (e) { hdr.classList.toggle('is-scrolled', !e[0].isIntersecting); }).observe(sentinel);
    }
    var toggles = $$('[aria-controls^="m-"]', hdr);
    var tabs = $$('.tabs [aria-controls]', hdr), menuBtn = hdr.querySelector('.menu-btn');
    var panel = function (t) { return document.getElementById(t.getAttribute('aria-controls')); };
    var setMenuBtn = function (open) {
      if (!menuBtn) return;
      menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
      menuBtn.querySelector('path').setAttribute('d', open ? 'M6 6l12 12M18 6 6 18' : 'M4 9h16M4 15h16');
    };
    var closeAll = function () {
      toggles.forEach(function (t) { t.setAttribute('aria-expanded', 'false'); panel(t).hidden = true; });
      setMenuBtn(false);
    };
    var openMenu = function (t) {
      closeAll();
      t.setAttribute('aria-expanded', 'true'); panel(t).hidden = false;
      if (t === menuBtn) setMenuBtn(true);
    };
    if (menuBtn) menuBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (menuBtn.getAttribute('aria-expanded') === 'true') closeAll(); else openMenu(menuBtn);
    });
    // Services / Sectors are links: a click goes to the page. Keyboard: arrow down opens the panel.
    tabs.forEach(function (t) {
      t.addEventListener('keydown', function (e) {
        if (e.key !== 'ArrowDown') return;
        e.preventDefault(); openMenu(t); panel(t).querySelector('a').focus();
      });
    });
    // a link inside a panel may stay on this page (#anchor), so it closes the panel too
    document.addEventListener('click', function (e) { if (e.target.closest('.drop a') || !e.target.closest('.drop, .menu-btn')) closeAll(); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      var open = toggles.filter(function (t) { return t.getAttribute('aria-expanded') === 'true'; })[0];
      closeAll();
      if (open) open.focus();
    });
    hdr.addEventListener('focusout', function (e) { if (e.relatedTarget && !hdr.contains(e.relatedTarget)) closeAll(); });
    window.addEventListener('pageshow', closeAll); // the back button can restore a page with a panel open
    window.matchMedia('(max-width: 960px)').addEventListener('change', closeAll);
    // desktop: Services / Sectors open on hover, close shortly after the pointer leaves pill + panel
    if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      var left = hdr.querySelector('.hdr-left'), shut = 0;
      tabs.forEach(function (t) { t.addEventListener('mouseenter', function () { clearTimeout(shut); openMenu(t); }); });
      $$('.tabs a.tab:not([aria-controls])', hdr).forEach(function (a) { a.addEventListener('mouseenter', closeAll); });
      left.addEventListener('mouseenter', function () { clearTimeout(shut); });
      left.addEventListener('mouseleave', function () {
        if (tabs.some(function (t) { return t.getAttribute('aria-expanded') === 'true'; })) shut = setTimeout(closeAll, 250);
      });
    }
  }

  // ---------- hero slideshow ----------
  // slides 2 and 3 load after the page, so slide 1 gets the connection to itself
  whenActive(function () {
    $$('.slide img[data-srcset]').forEach(function (im) { im.srcset = im.dataset.srcset; im.src = im.dataset.src; });
  });
  var slides = $$('.hero .slide');
  var dots = $$('.hero-dots button');
  if (slides.length > 1) {
    var cur = 0, timer = null, MS = 6500;
    document.documentElement.style.setProperty('--slide-ms', MS + 'ms');
    var show = function (n) {
      if (n === cur) return;
      slides[cur].classList.remove('is-active'); slides[cur].classList.add('is-leaving');
      var prev = slides[cur];
      setTimeout(function () { prev.classList.remove('is-leaving'); }, 1400);
      dots[cur] && dots[cur].classList.remove('is-active');
      cur = (n + slides.length) % slides.length;
      slides[cur].classList.add('is-active');
      if (dots[cur]) { void dots[cur].offsetWidth; dots[cur].classList.add('is-active'); }
    };
    var play = function () { clearInterval(timer); if (!reduce) timer = setInterval(function () {
      var im = slides[(cur + 1) % slides.length].querySelector('img');
      if (im.currentSrc && im.complete) show(cur + 1);
    }, MS); };
    dots.forEach(function (d, i) { d.addEventListener('click', function () { show(i); play(); }); });
    if (dots[0]) dots[0].classList.add('is-active');
    play();
  }

  // ---------- carousels: buttons, drag, counter ----------
  $$('.carousel').forEach(function (c) {
    var track = c.querySelector('.track');
    var count = c.querySelector('.car-count');
    var items = track.children;
    var step = function () { var a = items[0], b = items[1]; return b ? b.offsetLeft - a.offsetLeft : a.offsetWidth; };
    var go = function (dir) { track.scrollBy({ left: dir * step(), behavior: reduce ? 'auto' : 'smooth' }); };
    var prev = c.querySelector('[data-prev]'), next = c.querySelector('[data-next]');
    if (prev) prev.addEventListener('click', function () { go(-1); });
    if (next) next.addEventListener('click', function () { go(1); });
    var update = function () {
      if (!count) return;
      var i = Math.round(track.scrollLeft / step());
      count.textContent = String(Math.min(i + 1, items.length)).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
    };
    track.addEventListener('scroll', function () { requestAnimationFrame(update); }, { passive: true });
    update();
    // mouse drag to scroll (touch already scrolls natively)
    var down = false, startX = 0, startLeft = 0, moved = false;
    track.addEventListener('pointerdown', function (e) {
      if (e.pointerType !== 'mouse') return;
      down = true; moved = false; startX = e.clientX; startLeft = track.scrollLeft;
    });
    window.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (Math.abs(dx) > 4) { moved = true; track.classList.add('dragging'); }
      track.scrollLeft = startLeft - dx;
    });
    window.addEventListener('pointerup', function () {
      if (!down) return; down = false;
      track.classList.remove('dragging');
      if (moved) go(0);
    });
    track.addEventListener('click', function (e) { if (moved) { e.preventDefault(); moved = false; } }, true);
  });

  // ---------- count-up numbers ----------
  function countUp(el) {
    var to = +el.dataset.to, t0 = null;
    if (reduce || !to) return;
    el.textContent = '0';
    requestAnimationFrame(function step(t) {
      t0 = t0 || t;
      var p = Math.min((t - t0) / 1600, 1);
      el.textContent = Math.round(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(step);
    });
  }

  // ---------- headings: wrap each word so it can rise into place ----------
  function splitWords(h) {
    var wi = 0, walk = function (node) {
      Array.prototype.slice.call(node.childNodes).forEach(function (c) {
        if (c.nodeType === 1) { walk(c); return; }
        if (c.nodeType !== 3 || !c.textContent.trim()) return;
        var frag = document.createDocumentFragment();
        c.textContent.split(/(\s+)/).forEach(function (part) {
          if (!part) return;
          if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); return; }
          var w = document.createElement('span'), inner = document.createElement('span');
          w.className = 'w'; w.setAttribute('aria-hidden', 'true');
          inner.textContent = part; inner.style.setProperty('--wi', wi++);
          w.appendChild(inner); frag.appendChild(w);
        });
        c.replaceWith(frag);
      });
    };
    h.setAttribute('aria-label', h.textContent.replace(/\s+/g, ' ').trim());
    walk(h);
    h.classList.add('words');
  }
  $$('main .t-display, main .t-heading, main .t-hero').forEach(function (h) {
    if (h.closest('.rv, .stagger') && !h.closest('.wheel-sec, .hero, .intro')) splitWords(h);
  });

  // ---------- background photos load shortly before they scroll into view ----------
  var bgs = $$('[data-bg]');
  var setBg = function (el) { el.style.backgroundImage = "url('" + el.dataset.bg + "')"; };
  if ('IntersectionObserver' in window) {
    var bgIO = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { setBg(en.target); bgIO.unobserve(en.target); } });
    }, { rootMargin: '600px 0px' });
    bgs.forEach(function (el) { bgIO.observe(el); });
  } else {
    bgs.forEach(setBg);
  }

  // ---------- reveal on scroll ----------
  $$('.stagger').forEach(function (g) { Array.prototype.forEach.call(g.children, function (c, i) { c.style.setProperty('--i', i); }); });
  var items = $$('.rv, .stagger');
  function reveal(el) { el.classList.add('in'); $$('.count', el).forEach(countUp); }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { reveal(en.target); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -40px 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else {
    items.forEach(reveal);
  }

  // ---------- quote form: build a WhatsApp message ----------
  var form = document.getElementById('quote-form');
  if (form) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.name.value.trim();
      var phone = form.phone.value.trim();
      var note = document.getElementById('form-note');
      if (!name || !phone) {
        note.textContent = 'Please add your name and phone number so we can reach you.';
        (name ? form.phone : form.name).focus();
        return;
      }
      var digits = phone.replace(/\D/g, '').length;
      if (digits < 10 || digits > 13) {
        note.textContent = 'Please enter a valid phone number, with at least 10 digits.';
        form.phone.focus();
        return;
      }
      var text = 'Hello KNR ENTERPRISES AND ASSOCIATES, I would like a quote.\n' +
        'Name: ' + name + '\n' +
        (form.company.value.trim() ? 'Company: ' + form.company.value.trim() + '\n' : '') +
        'Phone: ' + phone + '\n' +
        'Service: ' + form.service.value + '\n' +
        (form.message.value.trim() ? 'Site details: ' + form.message.value.trim() : '');
      var a = document.createElement('a');
      a.href = 'https://wa.me/919000101018?text=' + encodeURIComponent(text); a.target = '_blank'; a.rel = 'noopener';
      document.body.appendChild(a); a.click(); a.remove();
      note.textContent = 'WhatsApp should open with your message. If it does not, call or WhatsApp +91 90001 01018.';
    });
  }
})();
