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
  const step = (Math.PI * 2) / count;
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
      a = Math.atan2(Math.sin(a), Math.cos(a));
      const d = Math.abs(a);
      const x = geo.cx + geo.r * Math.sin(a);
      const y = geo.cy + geo.r * Math.cos(a);
      const s = 0.8 + 0.45 * Math.exp(-((d / 0.42) ** 2)) - 0.14 * (d / Math.PI) ** 2;
      const o = d < 1.55 ? 1 : Math.max(0.1, 1 - (d - 1.55) / 1.25);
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
      if (t >= 1) { moveStart = 0; nextAt = now + HOLD; offset = to % (Math.PI * 2); }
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
