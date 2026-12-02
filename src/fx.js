// Motion effects: flying ৳ coins, rubber stamps, bursts and shakes.
// Plain DOM + Web Animations API, so they run outside React renders.

const reduced = () => {
  try {
    return matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
};

let layer;
function getLayer() {
  if (!layer || !document.body.contains(layer)) {
    layer = document.createElement("div");
    layer.className = "fx-layer";
    layer.setAttribute("aria-hidden", "true");
    document.body.appendChild(layer);
  }
  return layer;
}

const center = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, r };
};

/** First element matching the selector that is actually on screen. */
export function visible(selector) {
  return [...document.querySelectorAll(selector)].find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
}

function coin(kind) {
  const c = document.createElement("span");
  c.className = `fx-coin fx-${kind}`;
  c.textContent = "৳";
  getLayer().appendChild(c);
  return c;
}

/** Coins arc from one element into another. */
export function flyCoins(fromEl, toEl, { count = 7, kind = "gold" } = {}) {
  if (reduced() || !fromEl || !toEl) return Promise.resolve();
  const a = center(fromEl);
  const b = center(toEl);
  const runs = [];
  for (let i = 0; i < count; i++) {
    const c = coin(kind);
    const mx = (a.x + b.x) / 2 + (Math.random() - 0.5) * 220;
    const my = Math.min(a.y, b.y) - 60 - Math.random() * 160;
    const spin = (Math.random() > 0.5 ? 1 : -1) * (360 + Math.random() * 360);
    const frames = [];
    for (let k = 0; k <= 16; k++) {
      const t = k / 16;
      const x = (1 - t) ** 2 * a.x + 2 * (1 - t) * t * mx + t * t * b.x;
      const y = (1 - t) ** 2 * a.y + 2 * (1 - t) * t * my + t * t * b.y;
      const s = t < 0.15 ? 0.4 + t * 5 : 1.15 - t * 0.6;
      frames.push({ transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotateY(${t * spin}deg) scale(${s})`, opacity: t > 0.94 ? 0 : 1 });
    }
    const an = c.animate(frames, { duration: 760 + Math.random() * 260, delay: i * 55, easing: "cubic-bezier(.45,0,.55,1)", fill: "both" });
    runs.push(an.finished.then(() => c.remove(), () => c.remove()));
  }
  return Promise.all(runs).then(() => bump(toEl));
}

/** Coins fall from the top of the screen into an element (income arriving). */
export function rainInto(toEl, { count = 14, kind = "green" } = {}) {
  if (reduced() || !toEl) return Promise.resolve();
  const b = center(toEl);
  const runs = [];
  for (let i = 0; i < count; i++) {
    const c = coin(kind);
    const sx = b.x + (Math.random() - 0.5) * 260;
    const ex = b.x + (Math.random() - 0.5) * b.r.width * 0.4;
    const an = c.animate(
      [
        { transform: `translate(${sx}px, -40px) translate(-50%,-50%) rotate(0deg) scale(1)`, opacity: 1 },
        { transform: `translate(${ex}px, ${b.y}px) translate(-50%,-50%) rotate(${(Math.random() - 0.5) * 720}deg) scale(.7)`, opacity: 1, offset: 0.9 },
        { transform: `translate(${ex}px, ${b.y + 10}px) translate(-50%,-50%) scale(.2)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 400, delay: i * 60, easing: "cubic-bezier(.55,0,.85,.4)", fill: "both" }
    );
    runs.push(an.finished.then(() => c.remove(), () => c.remove()));
  }
  return Promise.all(runs).then(() => bump(toEl));
}

/** Coins explode outward from an element, then fall (celebration). */
export function burst(el, { count = 24, kind = "gold" } = {}) {
  if (reduced() || !el) return;
  const a = center(el);
  for (let i = 0; i < count; i++) {
    const c = coin(kind);
    const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const v = 90 + Math.random() * 160;
    const frames = [];
    for (let k = 0; k <= 12; k++) {
      const t = k / 12;
      const x = a.x + Math.cos(ang) * v * t;
      const y = a.y + Math.sin(ang) * v * t + 520 * t * t - 120 * t;
      frames.push({ transform: `translate(${x}px, ${y}px) translate(-50%,-50%) rotate(${t * 900}deg) scale(${1 - t * 0.4})`, opacity: 1 - t * t });
    }
    const an = c.animate(frames, { duration: 1100 + Math.random() * 300, easing: "linear", fill: "both" });
    an.finished.then(() => c.remove(), () => c.remove());
  }
}

/** A rubber stamp slams down over an element. */
export function stamp(el, text, kind = "paid") {
  if (!el) return;
  const { x, y } = center(el);
  const s = document.createElement("div");
  s.className = `fx-stamp fx-stamp-${kind}`;
  s.innerHTML = `<span class="fx-stamp-inner"></span>`;
  s.firstChild.textContent = text;
  s.style.left = `${x}px`;
  s.style.top = `${y}px`;
  getLayer().appendChild(s);
  const rot = -6 - Math.random() * 6;
  if (reduced()) {
    s.animate([{ opacity: 1 }, { opacity: 1, offset: 0.8 }, { opacity: 0 }], { duration: 1200, fill: "both" }).finished.then(() => s.remove());
    return;
  }
  s.animate(
    [
      { transform: `translate(-50%,-50%) rotate(${rot - 14}deg) scale(2.6)`, opacity: 0 },
      { transform: `translate(-50%,-50%) rotate(${rot}deg) scale(.92)`, opacity: 1, offset: 0.12 },
      { transform: `translate(-50%,-50%) rotate(${rot}deg) scale(1)`, opacity: 1, offset: 0.18 },
      { transform: `translate(-50%,-50%) rotate(${rot}deg) scale(1)`, opacity: 1, offset: 0.75 },
      { transform: `translate(-50%,-50%) rotate(${rot}deg) scale(1.08)`, opacity: 0, filter: "blur(2px)" },
    ],
    { duration: 1500, easing: "cubic-bezier(.3,0,.2,1)", fill: "both" }
  ).finished.then(() => s.remove(), () => s.remove());
  shake(el, 5);
}

export function shake(el, amp = 6) {
  if (reduced() || !el) return;
  el.animate(
    [0, -1, 1, -0.7, 0.6, -0.3, 0].map((f) => ({ transform: `translate(${f * amp}px, ${Math.abs(f) * amp * 0.4}px)` })),
    { duration: 420, delay: 70, easing: "ease-out" }
  );
}

export function bump(el) {
  if (reduced() || !el) return;
  el.animate([{ transform: "scale(1)" }, { transform: "scale(1.06)" }, { transform: "scale(.98)" }, { transform: "scale(1)" }], {
    duration: 420,
    easing: "cubic-bezier(.3,1.6,.5,1)",
  });
  el.dispatchEvent(new CustomEvent("fx:splash"));
}
