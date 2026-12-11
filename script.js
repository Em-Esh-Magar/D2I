document.documentElement.classList.add("js");
const root = document.documentElement;
const themeButton = document.querySelector(".theme-toggle");
const menuButton = document.querySelector(".menu-toggle");
const primaryNav = document.querySelector("#primary-nav");
const themeMeta = document.querySelector('meta[name="theme-color"]');

function setTheme(theme) {
  root.dataset.theme = theme;
  const isDark = theme === "dark";
  themeButton.setAttribute("aria-label", `Switch to ${isDark ? "light" : "dark"} theme`);
  themeButton.setAttribute("title", `Switch to ${isDark ? "light" : "dark"} theme`);
  themeMeta.setAttribute("content", isDark ? "#0a0a0a" : "#ffffff");
}

const savedTheme = localStorage.getItem("dti-theme");
if (savedTheme === "light" || savedTheme === "dark") {
  setTheme(savedTheme);
}

themeButton.addEventListener("click", () => {
  const nextTheme = root.dataset.theme === "dark" ? "light" : "dark";
  setTheme(nextTheme);
  localStorage.setItem("dti-theme", nextTheme);
});

menuButton.addEventListener("click", () => {
  const isOpen = menuButton.getAttribute("aria-expanded") === "true";
  menuButton.setAttribute("aria-expanded", String(!isOpen));
  menuButton.setAttribute("aria-label", isOpen ? "Open menu" : "Close menu");
  primaryNav.classList.toggle("is-open", !isOpen);
});

/* ---------- Nav dropdowns (Resources / Industries) ---------- */
const navDrops = [...document.querySelectorAll(".nav-drop")];
function closeDrops(except) {
  navDrops.forEach((drop) => {
    if (drop === except) return;
    drop.classList.remove("is-open");
    drop.querySelector(".nav-drop-btn").setAttribute("aria-expanded", "false");
  });
}
navDrops.forEach((drop) => {
  const btn = drop.querySelector(".nav-drop-btn");
  const hoverable = window.matchMedia("(hover: hover) and (min-width: 761px)");
  btn.addEventListener("click", () => {
    const open = !drop.classList.contains("is-open");
    closeDrops(drop);
    drop.classList.toggle("is-open", open);
    btn.setAttribute("aria-expanded", String(open));
  });
  drop.addEventListener("mouseenter", () => { if (hoverable.matches) { closeDrops(drop); drop.classList.add("is-open"); btn.setAttribute("aria-expanded", "true"); } });
  drop.addEventListener("mouseleave", () => { if (hoverable.matches) { drop.classList.remove("is-open"); btn.setAttribute("aria-expanded", "false"); } });
});
document.addEventListener("click", (event) => { if (!event.target.closest(".nav-drop")) closeDrops(); });
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeDrops(); });

/* ---------- Header: hide on scroll down, reveal on scroll up (like datatoinsights.ai) ---------- */
(() => {
  const header = document.querySelector(".site-header");
  if (!header) return;
  let lastY = window.scrollY;
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    const menuOpen = primaryNav.classList.contains("is-open") || header.querySelector(".nav-drop.is-open");
    header.classList.toggle("is-scrolled", y > 8);
    if (!menuOpen && y > lastY && y > 120) header.classList.add("is-hidden");
    else if (y < lastY - 2 || y <= 120) header.classList.remove("is-hidden");
    lastY = y;
  }, { passive: true });
})();

primaryNav.addEventListener("click", (event) => {
  if (event.target.closest("a")) {
    closeDrops();
    menuButton.setAttribute("aria-expanded", "false");
    menuButton.setAttribute("aria-label", "Open menu");
    primaryNav.classList.remove("is-open");
  }
});

/* ---------- Promo video: loops muted; the only control is sound on/off ---------- */
const promoVideo = document.querySelector(".promo-player");
const promoSound = document.querySelector(".promo-sound");
const promoSoundLabel = promoSound?.querySelector(".promo-sound-label");

if (promoVideo && promoSound) {
  promoVideo.muted = true;

  promoSound.addEventListener("click", () => {
    const unmute = promoVideo.muted;
    promoVideo.muted = !unmute;
    promoSound.setAttribute("aria-pressed", String(unmute));
    promoSound.setAttribute("aria-label", unmute ? "Mute video" : "Unmute video");
    promoSoundLabel.textContent = unmute ? "Sound on" : "Sound off";
    if (promoVideo.paused) {
      promoVideo.play().catch(() => {});
    }
  });

  // No pause control for users, but don't burn bandwidth/CPU while it's off screen.
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        promoVideo.play().catch(() => {});
      } else {
        promoVideo.pause();
      }
    }, { threshold: 0.15 }).observe(promoVideo);
  }

  // Block the browser's right-click / double-click media controls.
  promoVideo.addEventListener("contextmenu", (event) => event.preventDefault());
}

/* ---------- Testimonials: endless right-to-left train, centre card in focus ---------- */
const marquee = document.querySelector(".t-marquee");
const track = marquee?.querySelector(".t-track");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

if (marquee && track) {
  const originals = Array.from(track.children);
  let cards = originals;
  let setWidth = 0;
  let offset = 0;
  let lastTime = 0;
  let paused = false;
  let visible = true;
  const speed = 55; // px per second

  function measure() {
    const gap = parseFloat(getComputedStyle(track).columnGap) || 0;
    setWidth = originals.reduce((total, card) => total + card.offsetWidth + gap, 0);
  }

  function fillTrack() {
    // Repeat the set until it can cover the viewport plus one full set, so the loop never shows a gap.
    track.querySelectorAll("[data-clone]").forEach((clone) => clone.remove());
    measure();
    const copies = Math.max(1, Math.ceil((marquee.clientWidth + setWidth) / setWidth));
    for (let i = 0; i < copies; i += 1) {
      originals.forEach((card) => {
        const clone = card.cloneNode(true);
        clone.dataset.clone = "";
        clone.setAttribute("aria-hidden", "true");
        track.appendChild(clone);
      });
    }
    cards = Array.from(track.children);
  }

  function updateFocus() {
    const center = marquee.clientWidth / 2;
    const reach = (originals[0]?.offsetWidth || 400) * 1.15;
    cards.forEach((card) => {
      const cardCenter = card.offsetLeft + card.offsetWidth / 2 - offset;
      const focus = Math.max(0, 1 - Math.abs(cardCenter - center) / reach);
      card.style.setProperty("--focus", focus.toFixed(3));
    });
  }

  function tick(time) {
    const dt = lastTime ? Math.min((time - lastTime) / 1000, 0.1) : 0;
    lastTime = time;
    if (!paused && visible && setWidth) {
      offset = (offset + speed * dt) % setWidth;
      track.style.transform = `translate3d(${-offset}px, 0, 0)`;
      updateFocus();
    }
    requestAnimationFrame(tick);
  }

  if (reduceMotion.matches) {
    // Still list, scrollable by hand; highlight follows the scroll position.
    marquee.addEventListener("scroll", () => { offset = marquee.scrollLeft; updateFocus(); }, { passive: true });
    updateFocus();
  } else {
    fillTrack();
    updateFocus();
    marquee.addEventListener("mouseenter", () => { paused = true; });
    marquee.addEventListener("mouseleave", () => { paused = false; });
    marquee.addEventListener("focusin", () => { paused = true; });
    marquee.addEventListener("focusout", () => { paused = false; });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; }).observe(marquee);
    }
    let resizeTimer;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => { fillTrack(); offset %= setWidth; updateFocus(); }, 150);
    });
    document.fonts?.ready.then(() => { measure(); updateFocus(); });
    requestAnimationFrame(tick);
  }
}

/* ---------- Fade-up reveal on scroll ---------- */
const revealItems = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window && !reduceMotion.matches) {
  const revealObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-in");
        revealObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.2 });
  revealItems.forEach((item) => revealObserver.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-in"));
}

/* ---------- Intelligence stack: horizontal stacking cards ----------
   Same model as datatoinsights.ai's vertical version: scroll progress p runs 0→1 across the
   tall scroller; card i shrinks from 1 to 1 - (count - i) * 0.08 between p = i / count and p = 1.
   Here each later card slides in from the right instead of from below. */
const hsScroller = document.querySelector(".hs-scroller");
const hsTrack = hsScroller?.querySelector(".hs-track");
const hsCards = hsTrack ? Array.from(hsTrack.querySelectorAll(".hs-card")) : [];

if (hsScroller && hsCards.length && !reduceMotion.matches) {
  const count = hsCards.length;
  const scaleMultiplier = 0.08;
  const arriveBy = 0.85; // all cards are in place by 85% of the scroll, then the stack holds
  const clamp01 = (value) => Math.min(1, Math.max(0, value));
  const easeOut = (t) => 1 - Math.pow(1 - t, 3);
  let ticking = false;

  function layoutStack() {
    ticking = false;
    const rect = hsScroller.getBoundingClientRect();
    const scrollable = rect.height - window.innerHeight;
    const progress = scrollable > 0 ? clamp01(-rect.top / scrollable) : 1;
    const peek = parseFloat(getComputedStyle(hsTrack).getPropertyValue("--peek")) || 36;
    const trackLeft = hsTrack.getBoundingClientRect().left;
    const segment = arriveBy / Math.max(1, count - 1);

    hsCards.forEach((card, i) => {
      const arrive = i === 0 ? 1 : easeOut(clamp01((progress - (i - 1) * segment) / segment));
      const restX = i * peek;
      const startX = window.innerWidth - trackLeft + 24; // just off the right edge of the screen
      const x = restX + (1 - arrive) * (startX - restX);
      const shrinkStart = i / count;
      const shrink = clamp01((progress - shrinkStart) / (1 - shrinkStart));
      const scale = 1 - shrink * (count - i) * scaleMultiplier;
      card.style.transform = `translate3d(${x.toFixed(1)}px, 0, 0) scale(${scale.toFixed(4)})`;
    });
  }

  const requestLayout = () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(layoutStack);
    }
  };
  window.addEventListener("scroll", requestLayout, { passive: true });
  window.addEventListener("resize", requestLayout);
  layoutStack();
}

/* ---------- Hero fills exactly one screen: shrink the card on short viewports so all of it shows ---------- */
const siteHeader = document.querySelector(".site-header");
const landingHero = document.querySelector(".landing-hero");
const landingCard = document.querySelector(".landing-card");

function fitHero() {
  if (!landingHero || !landingCard) {
    return;
  }
  const headerHeight = siteHeader ? siteHeader.offsetHeight : 0;
  root.style.setProperty("--header-h", `${headerHeight}px`);
  landingCard.style.zoom = "";
  if (window.innerWidth <= 1080) {
    return; // stacked layout on tablets/phones scrolls normally
  }
  const heroStyles = getComputedStyle(landingHero);
  const available = window.innerHeight - headerHeight - parseFloat(heroStyles.paddingTop) - parseFloat(heroStyles.paddingBottom);
  const natural = landingCard.offsetHeight;
  const scale = Math.min(1, available / natural);
  if (scale < 1) {
    landingCard.style.zoom = scale.toFixed(4);
  }
}

fitHero();
window.addEventListener("resize", fitHero);
window.addEventListener("load", fitHero);
document.fonts?.ready.then(fitHero);

// Integrations: logos travel around the ring and pass through the pill under the brand mark
(() => {
  const ring = document.querySelector(".int-ring");
  if (!ring) return;
  const line = ring.querySelector(".int-ring-line");
  const logos = [...ring.querySelectorAll(".ring-logo")];
  const count = logos.length;
  if (!count) return;
  // the logos run along the visible arc only and wrap round, so all of them are always on screen
  const ARC = 3.84;
  const step = ARC / count;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobile = window.matchMedia("(max-width: 760px)");
  const HOLD = 1400, MOVE = 1000;
  let geo = null, offset = 0, from = 0, to = 0, moveStart = 0, nextAt = 0, visible = true, raf = 0;

  const measure = () => {
    const box = ring.getBoundingClientRect();
    const c = line.getBoundingClientRect();
    geo = { cx: c.left - box.left + c.width / 2, cy: c.top - box.top + c.height / 2, r: c.width / 2 };
  };
  const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const place = () => {
    if (!geo) measure();
    logos.forEach((el, i) => {
      let a = i * step + offset;
      a = ((((a + ARC / 2) % ARC) + ARC) % ARC) - ARC / 2;
      const d = Math.abs(a);
      const x = geo.cx + geo.r * Math.sin(a);
      const y = geo.cy + geo.r * Math.cos(a);
      const s = 0.8 + 0.45 * Math.exp(-((d / 0.42) ** 2)) - 0.1 * (d / (ARC / 2)) ** 2;
      const o = Math.min(1, Math.max(0, (ARC / 2 - d) / 0.42));
      el.style.transform = `translate(${(x - 35).toFixed(1)}px, ${(y - 35).toFixed(1)}px) scale(${s.toFixed(3)})`;
      el.style.opacity = o.toFixed(3);
      el.classList.toggle("is-active", d < step * 0.3);
      el.classList.toggle("is-near", d >= step * 0.3 && d < step * 1.3);
      el.style.zIndex = String(100 - Math.round(d * 10));
    });
  };
  const tick = (now) => {
    raf = 0;
    if (!visible || mobile.matches) return;
    if (!moveStart && now >= nextAt) { moveStart = now; from = offset; to = offset + step; }
    if (moveStart) {
      const t = Math.min(1, (now - moveStart) / MOVE);
      offset = from + (to - from) * ease(t);
      if (t >= 1) { moveStart = 0; nextAt = now + HOLD; offset = to % ARC; }
      place();
    }
    raf = requestAnimationFrame(tick);
  };
  const start = () => {
    if (raf || reduce.matches || mobile.matches || !visible) return;
    nextAt = performance.now() + HOLD;
    raf = requestAnimationFrame(tick);
  };
  const refresh = () => {
    if (mobile.matches) { logos.forEach((el) => { el.style.transform = ""; el.style.opacity = ""; }); return; }
    measure(); place(); start();
  };
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }, { rootMargin: "100px" }).observe(ring);
  window.addEventListener("resize", refresh);
  mobile.addEventListener?.("change", refresh);
  refresh();
})();

/* ---------- Hero: "Ask DataToInsights" demo loop ---------- */
(() => {
  const demo = document.querySelector(".dti-demo");
  if (!demo) return;
  const typed = demo.querySelector(".demo-typed");
  const steps = [...demo.querySelectorAll(".demo-step")];
  const counts = [...demo.querySelectorAll(".demo-count")];
  const question = "Why did revenue dip in March?";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timers = [], visible = true, running = false;

  const fmt = (el, v) => {
    const dec = +el.dataset.dec || 0;
    const sign = v < 0 ? "−" : (el.dataset.prefix || "");
    el.textContent = `${sign}${Math.abs(v).toFixed(dec)}${el.dataset.suffix || ""}`;
  };
  const countUp = (els, ms = 900) => {
    const t0 = performance.now();
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      const e = 1 - Math.pow(1 - t, 3);
      els.forEach((el) => fmt(el, parseFloat(el.dataset.to) * e));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const at = (ms, fn) => timers.push(setTimeout(fn, ms));
  const setStep = (n) => { demo.dataset.step = String(n); };
  const finalState = () => {
    typed.textContent = question;
    steps.forEach((s) => s.classList.add("is-on", "is-done"));
    counts.forEach((el) => fmt(el, parseFloat(el.dataset.to)));
    setStep(5);
  };
  const reset = () => {
    timers.forEach(clearTimeout); timers = [];
    typed.textContent = "";
    steps.forEach((s) => s.classList.remove("is-on", "is-done"));
    counts.forEach((el) => fmt(el, 0));
    setStep(0);
  };
  const run = () => {
    if (!visible) { running = false; return; }
    running = true;
    reset();
    [...question].forEach((ch, i) => at(300 + i * 38, () => { typed.textContent += ch; }));
    const qEnd = 300 + question.length * 38 + 250;
    const quality = demo.querySelector(".demo-quality .demo-count");
    at(qEnd, () => { setStep(1); steps[0].classList.add("is-on"); });
    at(qEnd + 900, () => { steps[0].classList.add("is-done"); setStep(2); steps[1].classList.add("is-on"); countUp([quality]); });
    at(qEnd + 1800, () => { steps[1].classList.add("is-done"); setStep(3); steps[2].classList.add("is-on"); });
    at(qEnd + 2700, () => { steps[2].classList.add("is-done"); setStep(4); countUp(counts.filter((c) => c !== quality)); });
    at(qEnd + 3700, () => setStep(5));
    at(qEnd + 7600, () => demo.classList.add("is-resetting"));
    at(qEnd + 8000, () => { demo.classList.remove("is-resetting"); run(); });
  };

  if (reduce) { finalState(); return; }
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible && !running) run();
  }, { threshold: 0.15 }).observe(demo);
})();

/* ---------- Features: start each section's animation while it is on screen ---------- */
(() => {
  const sections = [...document.querySelectorAll(".fx[data-fx]")];
  if (!sections.length) return;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const CYCLE = 10000;
  const fmt = (el, v) => {
    const dec = +el.dataset.dec || 0;
    const num = Math.abs(v).toLocaleString("en-US", { minimumFractionDigits: dec, maximumFractionDigits: dec });
    el.textContent = `${el.dataset.prefix || ""}${num}${el.dataset.suffix || ""}`;
  };
  const final = (sec) => sec.querySelectorAll("[data-count]").forEach((el) => fmt(el, parseFloat(el.dataset.to)));
  const countUp = (el) => {
    const to = parseFloat(el.dataset.to), t0 = performance.now(), ms = 1100;
    const tick = (now) => {
      const t = Math.min(1, (now - t0) / ms);
      fmt(el, to * (1 - Math.pow(1 - t, 3)));
      if (t < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };
  const state = new Map();
  const cycle = (sec) => {
    const timers = [];
    sec.querySelectorAll("[data-count]").forEach((el) => {
      fmt(el, 0);
      timers.push(setTimeout(() => countUp(el), +el.dataset.delay || 0));
    });
    state.get(sec).timers = timers;
  };
  const start = (sec) => {
    if (state.has(sec)) return;
    sec.classList.add("is-live");
    state.set(sec, { timers: [] });
    cycle(sec);
    state.get(sec).iv = setInterval(() => cycle(sec), CYCLE);
  };
  const stop = (sec) => {
    const s = state.get(sec);
    if (!s) return;
    clearInterval(s.iv);
    s.timers.forEach(clearTimeout);
    state.delete(sec);
    sec.classList.remove("is-live");
    final(sec);
  };
  if (reduce) { sections.forEach(final); return; }
  sections.forEach((s) => {
    s.addEventListener("fx:on", () => start(s));
    s.addEventListener("fx:off", () => stop(s));
  });
  const io = new IntersectionObserver((entries) => {
    if (document.documentElement.classList.contains("fx-pin-on")) return;
    entries.forEach((e) => (e.isIntersecting ? start(e.target) : stop(e.target)));
  }, { threshold: 0.3 });
  sections.forEach((s) => io.observe(s));
})();

/* =========================================================================
   Motion: Lenis smooth scroll, scrubbed statement, and the o11.ai-style
   features section (sticky list on the left, scenes scrolling on the right)
   ========================================================================= */
(() => {
  const g = window.gsap, ST = window.ScrollTrigger;
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const pad = (v) => String(v).padStart(2, "0");
  if (g && ST) g.registerPlugin(ST);

  /* ---- smooth scroll ---- */
  let lenis = null;
  if (!reduce.matches && window.Lenis) {
    lenis = new window.Lenis({ lerp: 0.085, anchors: { offset: -72 } });
    window.__lenis = lenis;
    if (g && ST) {
      lenis.on("scroll", ST.update);
      g.ticker.add((t) => lenis.raf(t * 1000));
      g.ticker.lagSmoothing(0);
    } else {
      const loop = (t) => { lenis.raf(t); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }
  }
  const scrollToY = (y) => (lenis ? lenis.scrollTo(y, { duration: 1.2 }) : window.scrollTo({ top: y, behavior: "smooth" }));

  /* ---- scrubbed statement: words fill in as you scroll ---- */
  const statement = document.querySelector(".fx-statement-text");
  if (statement && g && ST && !reduce.matches) {
    const frag = document.createDocumentFragment();
    const walk = (node, cls) => {
      node.childNodes.forEach((c) => {
        if (c.nodeType === 3) {
          c.textContent.split(/(\s+)/).forEach((tok) => {
            if (!tok) return;
            if (/^\s+$/.test(tok)) { frag.appendChild(document.createTextNode(" ")); return; }
            const s = document.createElement("span");
            s.className = "sw" + (cls ? " " + cls : "");
            s.textContent = tok;
            frag.appendChild(s);
          });
        } else if (c.nodeType === 1) walk(c, c.className);
      });
    };
    statement.setAttribute("aria-label", statement.textContent.trim());
    walk(statement, "");
    statement.textContent = "";
    statement.appendChild(frag);
    const words = statement.querySelectorAll(".sw");
    words.forEach((w) => w.setAttribute("aria-hidden", "true"));
    g.fromTo(words, { opacity: 0.16 }, { opacity: 1, ease: "none", stagger: 0.12, scrollTrigger: { trigger: statement, start: "top 82%", end: "bottom 42%", scrub: 0.8, refreshPriority: -1 } });
  }

  /* ---- features: the scene closest to the middle of the screen is the active one ---- */
  const story = document.getElementById("fx-story");
  if (story) {
    const items = [...story.querySelectorAll(".fo-item")];
    const lis = [...story.querySelectorAll(".fo-li")];
    const texts = [...story.querySelectorAll(".fo-text")];
    const n = items.length;
    const cn = story.querySelector(".fo-cn");
    const bar = story.querySelector(".fo-bar");
    const list = story.querySelector(".fo-list");
    const wide = () => window.matchMedia("(min-width: 1024px)").matches;
    let cur = -1, raf = 0;

    // wrap each product window so it can be scaled up to fill its card
    const fits = [...story.querySelectorAll(".fx-vis")].filter((vis) => vis.querySelector(".fx-win")).map((vis) => {
      const win = vis.querySelector(".fx-win");
      const fit = document.createElement("div");
      fit.className = "fo-fit";
      win.parentNode.insertBefore(fit, win);
      fit.appendChild(win);
      return { vis, fit };
    });
    const layoutFit = () => {
      fits.forEach(({ vis, fit }) => {
        if (!wide()) { fit.style.removeProperty("--s"); return; }
        const natW = 780, natH = fit.offsetHeight || 480;
        const availW = vis.clientWidth - 60, availH = vis.clientHeight - 86;
        fit.style.setProperty("--s", clamp(Math.min(availW / natW, availH / natH), 0.7, 1.5).toFixed(3));
      });
    };
    window.addEventListener("resize", layoutFit);
    window.addEventListener("load", layoutFit);
    document.fonts?.ready.then(layoutFit);
    layoutFit();

    const setActive = (i) => {
      if (i === cur) return;
      cur = i;
      lis.forEach((li, k) => {
        const on = k === i;
        li.classList.toggle("is-on", on);
        li.querySelector(".fo-btn")?.setAttribute("aria-expanded", String(on));
      });
      items.forEach((it, k) => it.classList.toggle("is-active", k === i));
      texts.forEach((t, k) => { t.classList.toggle("is-on", k === i); t.setAttribute("aria-hidden", String(k !== i)); });
      if (list && lis[i] && list.scrollHeight > list.clientHeight + 2) list.scrollTo({ top: Math.max(0, lis[i].offsetTop - 6), behavior: "smooth" });
      if (cn) cn.textContent = pad(i + 1);
      bar?.style.setProperty("--p", ((i + 1) / n).toFixed(3));
    };
    const update = () => {
      raf = 0;
      const vh = window.innerHeight;
      let best = 0, bd = Infinity;
      items.forEach((it, k) => {
        const r = it.getBoundingClientRect();
        const d = Math.abs((r.top + r.bottom) / 2 - vh * 0.5);
        if (d < bd) { bd = d; best = k; }
      });
      setActive(best);
    };
    const queue = () => { if (!raf) raf = requestAnimationFrame(update); };

    // when scrolling settles, glide the nearest scene to the middle of the screen (fills the view)
    let snapT = 0, snapping = false;
    const snap = () => {
      if (reduce.matches || !wide() || snapping) return;
      const vh = window.innerHeight, sr = story.getBoundingClientRect();
      if (sr.top > vh * 0.3 || sr.bottom < vh * 0.8) return;
      let best = null, bd = Infinity;
      items.forEach((it) => {
        const r = it.getBoundingClientRect();
        const d = (r.top + r.bottom) / 2 - vh * 0.5;
        if (Math.abs(d) < Math.abs(bd)) { bd = d; best = it; }
      });
      if (!best || Math.abs(bd) < 6) return;
      snapping = true;
      scrollToY(window.scrollY + bd);
      setTimeout(() => { snapping = false; }, 1300);
    };
    const onScrollSnap = () => { clearTimeout(snapT); snapT = setTimeout(snap, 150); };
    window.addEventListener("scroll", onScrollSnap, { passive: true });
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    window.addEventListener("load", queue);
    update();

    // clicking a name (or a chip above) scrolls that scene to the middle of the screen
    const jump = (i) => {
      const r = items[i].getBoundingClientRect();
      const y = window.scrollY + (wide() ? (r.top + r.bottom) / 2 - window.innerHeight * 0.5 : r.top - 90);
      scrollToY(Math.max(0, y));
    };
    story.addEventListener("click", (e) => {
      const b = e.target.closest(".fo-btn");
      if (b) jump(+b.dataset.i);
    });
    document.querySelector(".fx-chips")?.addEventListener("click", (e) => {
      const a = e.target.closest("a[href^='#fx-']");
      if (!a) return;
      const i = items.findIndex((s) => "#" + s.id === a.getAttribute("href"));
      if (i < 0) return;
      e.preventDefault(); e.stopPropagation();
      jump(i);
    }, true);

    // pointer tilt + glare on the product windows (mouse only)
    story.querySelectorAll(".fx-vis").forEach((vis) => {
      const win = vis.querySelector(".fx-win");
      if (!win) return;
      vis.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse" || reduce.matches) return;
        const r = win.getBoundingClientRect();
        const x = clamp((e.clientX - r.left) / r.width, 0, 1);
        const y = clamp((e.clientY - r.top) / r.height, 0, 1);
        win.style.setProperty("--ry", `${((x - 0.5) * 8).toFixed(2)}deg`);
        win.style.setProperty("--rx", `${((0.5 - y) * 6).toFixed(2)}deg`);
        win.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        win.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
        win.style.setProperty("--gl", "1");
      });
      vis.addEventListener("pointerleave", () => ["--rx", "--ry", "--gl"].forEach((p) => win.style.removeProperty(p)));
    });
  }

  if (g && ST) {
    window.addEventListener("load", () => ST.refresh());
    document.fonts?.ready.then(() => ST.refresh());
  }
})();


/* ---------- Demo diagram: animate only while it is on screen ---------- */
(() => {
  const sec = document.querySelector(".fl-section");
  if (!sec) return;
  const io = new IntersectionObserver(([e]) => sec.classList.toggle("is-live", e.isIntersecting), { threshold: 0.15 });
  io.observe(sec);
})();


/* ---------- Demo section: one screen. The big heading shrinks to the top while the diagram and cards rise in ---------- */
(() => {
  const g = window.gsap, ST = window.ScrollTrigger;
  const sec = document.querySelector(".fl-section");
  if (!g || !ST || !sec) return;
  g.registerPlugin(ST);
  const mm = g.matchMedia();
  mm.add("(min-width: 961px) and (min-height: 620px) and (prefers-reduced-motion: no-preference)", () => {
    sec.classList.add("is-pin");
    const head = sec.querySelector(".fl-head"), inner = sec.querySelector(".fl-head-in");
    const h2 = sec.querySelector(".fl-head h2"), eb = sec.querySelector(".fl-eyebrow");
    const stage = sec.querySelector(".fl-stage"), cards = sec.querySelectorAll(".fl-card");
    const compact = () => Math.min(44, Math.max(30, window.innerWidth * 0.031));
    g.set([stage, cards], { autoAlpha: 0 });
    const tl = g.timeline({
      defaults: { ease: "power2.inOut" },
      scrollTrigger: { trigger: sec, start: "top top", end: () => `+=${Math.round(window.innerHeight * 1.0)}`, pin: true, scrub: 0.6, anticipatePin: 1, invalidateOnRefresh: true, snap: { snapTo: [0, 1], duration: { min: 0.25, max: 0.6 }, delay: 0.06 } },
    });
    // start: the big heading sits in the middle of the screen
    tl.fromTo(inner, { y: () => Math.max(0, window.innerHeight * 0.5 - 110 - (head.offsetTop || 72)) }, { y: 0, duration: 0.55 }, 0);
    tl.to(h2, { fontSize: compact, duration: 0.55 }, 0);
    tl.to(eb, { fontSize: 12, marginBottom: 8, duration: 0.55 }, 0);
    tl.fromTo(stage, { autoAlpha: 0, y: 100, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, ease: "power3.out" }, 0.3);
    tl.fromTo(cards, { autoAlpha: 0, y: 80 }, { autoAlpha: 1, y: 0, duration: 0.4, stagger: 0.08, ease: "power3.out" }, 0.5);
    tl.to({}, { duration: 0.25 }, 1.0);
    return () => { sec.classList.remove("is-pin"); };
  });
  window.addEventListener("load", () => ST.refresh());
})();


/* ---------- Screenshots: feature cards cycle every 3 s; Connect zooms from picture 1 into picture 2; hero reel ---------- */
(() => {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");

  // feature cards
  const figs = [...document.querySelectorAll(".fo-shot")];
  figs.forEach((fig) => {
    const imgs = [...fig.querySelectorAll(".shot-img")];
    const dots = [...fig.querySelectorAll(".shot-dots i")];
    const zoom = fig.classList.contains("fo-shot--zoom");
    const n = zoom ? 2 : imgs.length;
    let k = 0, timer = 0;
    const show = (i) => {
      k = i;
      if (zoom) fig.classList.toggle("is-zoomed", i === 1);
      else imgs.forEach((im, j) => im.classList.toggle("is-cur", j === i));
      dots.forEach((d, j) => d.classList.toggle("is-on", j === i));
    };
    const start = () => {
      if (timer || reduce.matches) return;
      if (n > 1) timer = setInterval(() => show((k + 1) % n), 3000);
      else show(0);
    };
    const stop = () => {
      clearInterval(timer); timer = 0;
      if (!zoom && n > 1) show(0);
      else if (zoom) show(0);
      else imgs[0]?.classList.remove("is-cur");
    };
    new IntersectionObserver(([e]) => (e.isIntersecting ? start() : stop()), { threshold: 0.4 }).observe(fig);
  });

  // hero reel
  const reel = document.querySelector(".reel");
  if (reel) {
    const imgs = [...reel.querySelectorAll(".reel-img")];
    const segs = [...reel.querySelectorAll(".reel-seg i")];
    const label = reel.querySelector(".reel-label");
    const count = reel.querySelector(".reel-count");
    const n = imgs.length, STEP = 2600;
    let k = 0, timer = 0, visible = true;
    const pad = (v) => String(v).padStart(2, "0");
    const show = (i) => {
      const prev = k;
      k = i;
      imgs.forEach((im, j) => {
        im.classList.toggle("is-cur", j === i);
        im.classList.toggle("is-prev", j === prev && j !== i);
      });
      segs.forEach((s, j) => { s.classList.toggle("is-done", j < i); s.classList.toggle("is-now", false); });
      // restart the fill of the current segment
      void segs[i].offsetWidth;
      segs[i].classList.add("is-now");
      label.textContent = imgs[i].dataset.label;
      count.textContent = `${pad(i + 1)} / ${pad(n)}`;
    };
    const run = () => {
      if (timer || reduce.matches) return;
      show(k);
      timer = setInterval(() => show((k + 1) % n), STEP);
    };
    const halt = () => { clearInterval(timer); timer = 0; };
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) run(); else halt(); }, { threshold: 0.2 }).observe(reel);
    if (reduce.matches) { segs.forEach((s) => s.classList.add("is-done")); }
  }
})();


/* ---------- Logo strip: always enough copies to fill the screen, so it never runs empty at the right ---------- */
document.querySelectorAll(".logo-marquee").forEach((mq) => {
  const track = mq?.querySelector(".logo-marquee-track");
  const groups = track ? [...track.querySelectorAll(".logo-marquee-group:not([data-clone])")] : [];
  if (!groups.length) return;
  const build = () => {
    track.querySelectorAll("[data-clone]").forEach((n) => n.remove());
    const g = groups[0].getBoundingClientRect().width;
    if (!g) return;
    const total = Math.ceil(mq.clientWidth / g) + 1;
    for (let i = groups.length; i < total + 1; i++) {
      const c = groups[groups.length - 1].cloneNode(true);
      c.setAttribute("data-clone", "");
      c.setAttribute("aria-hidden", "true");
      track.appendChild(c);
    }
    track.style.setProperty("--g", `${g}px`);
    track.style.setProperty("--dur", `${(g / 44).toFixed(2)}s`);
  };
  build();
  window.addEventListener("resize", build);
  window.addEventListener("load", build);
  if ("ResizeObserver" in window) new ResizeObserver(build).observe(groups[0]);
});


/* ---------- Industries: cards rise in when they scroll into view ---------- */
(() => {
  const cards = document.querySelectorAll(".ind-card");
  if (!cards.length) return;
  if (!("IntersectionObserver" in window)) { cards.forEach((c) => c.classList.add("is-in")); return; }
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); } }), { threshold: 0.15 });
  cards.forEach((c) => io.observe(c));
})();

/* recompute scroll positions once the pinned demo section has added its spacing */
window.addEventListener("load", () => { [300, 1200].forEach((t) => setTimeout(() => window.ScrollTrigger && window.ScrollTrigger.refresh(), t)); });

/* ---------- Scattered sources diagram: curves and travelling dots, measured from the real layout ---------- */
(() => {
  const dg = document.querySelector(".fd-diagram");
  const svg = dg?.querySelector(".fd-lines");
  if (!svg) return;
  const NS = "http://www.w3.org/2000/svg";
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
  const draw = () => {
    svg.textContent = "";
    if (window.innerWidth <= 900) return;
    const b = dg.getBoundingClientRect();
    svg.setAttribute("viewBox", `0 0 ${b.width} ${b.height}`);
    const pos = (el, side) => { const r = el.getBoundingClientRect(); return [(side === "r" ? r.right : r.left) - b.left, r.top + r.height / 2 - b.top]; };
    const brain = dg.querySelector(".fd-brain").getBoundingClientRect();
    const rows = [...dg.querySelectorAll(".fd-row")].map((r) => r.getBoundingClientRect());
    const rTop = rows[0].top + rows[0].height / 2 - b.top, rBot = rows[3].top + rows[3].height / 2 - b.top;
    const srcs = [...dg.querySelectorAll(".fd-pill")], ans = [...dg.querySelectorAll(".fd-card")];
    const paths = [];
    srcs.forEach((s, i) => paths.push([pos(s, "r"), [brain.left - b.left, rTop + (rBot - rTop) * (i / 5)]]));
    ans.forEach((a, j) => paths.push([[brain.right - b.left, rTop + (rBot - rTop) * (0.2 + 0.3 * j)], pos(a, "l")]));
    paths.forEach(([[x1, y1], [x2, y2]], k) => {
      const xm = (x1 + x2) / 2, d = `M${x1} ${y1} C${xm} ${y1} ${xm} ${y2} ${x2} ${y2}`;
      const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); p.setAttribute("class", "fd-path"); svg.appendChild(p);
      if (reduce.matches) return;
      const c = document.createElementNS(NS, "circle"); c.setAttribute("r", "3"); c.setAttribute("class", "fd-pkt");
      const m = document.createElementNS(NS, "animateMotion"); m.setAttribute("dur", "3.6s"); m.setAttribute("begin", `${(k * 0.45).toFixed(2)}s`); m.setAttribute("repeatCount", "indefinite"); m.setAttribute("path", d);
      const o = document.createElementNS(NS, "animate"); o.setAttribute("attributeName", "opacity"); o.setAttribute("values", "0;1;1;0"); o.setAttribute("keyTimes", "0;.12;.88;1"); o.setAttribute("dur", "3.6s"); o.setAttribute("begin", `${(k * 0.45).toFixed(2)}s`); o.setAttribute("repeatCount", "indefinite");
      c.append(m, o); svg.appendChild(c);
    });
  };
  draw();
  window.addEventListener("resize", draw);
  window.addEventListener("load", draw);
  document.fonts?.ready.then(draw);
  if ("ResizeObserver" in window) new ResizeObserver(draw).observe(dg);
})();
