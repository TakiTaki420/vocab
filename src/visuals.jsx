import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { BN_DIGITS } from "./lib.js";

const LATIN = "0123456789";
const TAKA_FONT = '"Anek Bangla", "Noto Sans Bengali", "Hind Siliguri", system-ui, sans-serif';

// ---------------------------------------------------------------------
// Money: every amount rolls into place like an odometer.
// ---------------------------------------------------------------------
export function Money({ value, fmt, sign = false, className = "" }) {
  // Columns start at 0 on mount, then roll to the real digits. Later changes roll
  // from the old digits because each column keeps its place (keyed from the right).
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setReady(true)));
    return () => cancelAnimationFrame(id);
  }, []);
  const text = fmt(value, { sign });
  const chars = [...text];
  const set = fmt.bangla ? BN_DIGITS : LATIN;
  return (
    <span className={`odo ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true" className="odo-row">
        {chars.map((ch, i) => {
          const pos = chars.length - i;
          const d = set.indexOf(ch);
          if (d < 0) return <span key={`s${pos}`}>{ch}</span>;
          return (
            <span key={`d${pos}`} className="odo-col">
              <span className="odo-strip" style={{ transform: `translateY(${-(ready ? d : 0) * 10}%)`, transitionDelay: `${pos * 35}ms` }}>
                {[...set].map((x) => (
                  <span key={x}>{x}</span>
                ))}
              </span>
            </span>
          );
        })}
      </span>
    </span>
  );
}

// ---------------------------------------------------------------------
// The Taka Tank: a giant ৳ that holds this month's budget as liquid.
// ---------------------------------------------------------------------
let tankSeq = 0;
function useGlyphBox(size) {
  const [box, setBox] = useState({ top: 40, bottom: 212, left: 40, right: 160 });
  useEffect(() => {
    let alive = true;
    const measure = () => {
      try {
        const c = document.createElement("canvas").getContext("2d");
        c.font = `800 ${size}px ${TAKA_FONT}`;
        const m = c.measureText("৳");
        if (!m.actualBoundingBoxAscent) return;
        const baseline = 212;
        if (alive)
          setBox({
            top: baseline - m.actualBoundingBoxAscent,
            bottom: baseline + m.actualBoundingBoxDescent,
            left: 100 - m.actualBoundingBoxLeft,
            right: 100 + m.actualBoundingBoxRight,
          });
      } catch {
        /* keep estimate */
      }
    };
    measure();
    document.fonts?.load(`800 ${size}px "Anek Bangla"`).then(measure, () => {});
    document.fonts?.ready.then(measure, () => {});
    return () => {
      alive = false;
    };
  }, [size]);
  return box;
}

function wavePath(amp, period, width) {
  let d = `M0,0`;
  for (let x = 0; x <= width; x += period / 8) d += ` L${x},${(Math.sin((x / period) * Math.PI * 2) * amp).toFixed(2)}`;
  return `${d} L${width},400 L0,400 Z`;
}

export function TakaTank({ ratio, status, label }) {
  const id = useMemo(() => `tank${++tankSeq}`, []);
  const FONT_SIZE = 250;
  const box = useGlyphBox(FONT_SIZE);
  const [level, setLevel] = useState(0);
  const [splash, setSplash] = useState(0);
  const wrap = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => setLevel(Math.max(0, Math.min(1, ratio))), 120);
    return () => clearTimeout(t);
  }, [ratio]);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const on = () => setSplash((n) => n + 1);
    el.addEventListener("fx:splash", on);
    return () => el.removeEventListener("fx:splash", on);
  }, []);
  const h = box.bottom - box.top;
  const y = box.bottom - level * h + (level > 0.98 ? -6 : 0);
  return (
    <div className={`tank tank-${status}`} ref={wrap} data-fx="tank" role="img" aria-label={label}>
      <svg viewBox="0 0 200 250" className="tank-svg">
        <defs>
          <clipPath id={`${id}-clip`}>
            <text x="100" y="212" textAnchor="middle" className="tank-glyph" style={{ fontSize: FONT_SIZE }}>
              ৳
            </text>
          </clipPath>
          <pattern id={`${id}-hatch`} width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <line x1="0" y1="0" x2="0" y2="5" className="hatch-line" />
          </pattern>
        </defs>
        <text x="100" y="212" textAnchor="middle" className="tank-glyph tank-empty" style={{ fontSize: FONT_SIZE }}>
          ৳
        </text>
        <g clipPath={`url(#${id}-clip)`}>
          <rect x="0" y="0" width="200" height="250" fill={`url(#${id}-hatch)`} />
          <g className="tank-level" style={{ transform: `translateY(${y}px)` }}>
            <g key={splash} className={splash ? "tank-splash" : ""}>
              <path className="wave wave-back" d={wavePath(5, 70, 420)} />
              <path className="wave wave-front" d={wavePath(4, 100, 420)} />
            </g>
          </g>
          <g className="bubbles">
            {[0, 1, 2, 3, 4].map((i) => (
              <circle key={i} className="bubble" cx={70 + i * 16} cy={box.bottom - 6} r={1.6 + (i % 3)} style={{ animationDelay: `${i * 0.7}s`, "--rise": `${-Math.max(10, level * h - 14)}px` }} />
            ))}
          </g>
        </g>
        <text x="100" y="212" textAnchor="middle" className="tank-glyph tank-outline" style={{ fontSize: FONT_SIZE }}>
          ৳
        </text>
      </svg>
    </div>
  );
}

// ---------------------------------------------------------------------
// Guilloche rosette: the fine engraved pattern on a banknote.
// ---------------------------------------------------------------------
function rosette(R, r, d, scale) {
  const g = (a, b) => (b ? g(b, a % b) : a);
  const loops = r / g(R, r);
  const steps = Math.min(2400, loops * 120);
  const tMax = Math.PI * 2 * loops;
  let path = "";
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * tMax;
    const x = (R - r) * Math.cos(t) + d * Math.cos(((R - r) / r) * t);
    const y = (R - r) * Math.sin(t) - d * Math.sin(((R - r) / r) * t);
    path += `${i ? "L" : "M"}${(x * scale).toFixed(1)},${(y * scale).toFixed(1)}`;
  }
  return path;
}

export function Guilloche({ className = "" }) {
  const paths = useMemo(
    () => [
      { d: rosette(96, 36, 60, 0.82), c: "g1" },
      { d: rosette(90, 21, 44, 0.9), c: "g2" },
      { d: rosette(70, 26, 30, 1.05), c: "g3" },
    ],
    []
  );
  return (
    <svg className={`guilloche ${className}`} viewBox="-110 -110 220 220" aria-hidden="true">
      {paths.map((p, i) => (
        <path key={i} d={p.d} className={p.c} />
      ))}
    </svg>
  );
}

// ---------------------------------------------------------------------
// Coin stack for savings: one coin per step toward the goal.
// ---------------------------------------------------------------------
export function CoinStack({ count }) {
  const first = useRef(true);
  const prev = useRef(0);
  const n = Math.max(0, Math.min(14, count));
  useLayoutEffect(() => {
    first.current = false;
    prev.current = n;
  });
  return (
    <div className="coin-stack" data-fx="savings" aria-hidden="true">
      <div className="coin-plate" />
      {Array.from({ length: n }, (_, i) => {
        const isNew = first.current || i >= prev.current;
        return (
          <span
            key={i}
            className={`stack-coin ${isNew ? "drop" : ""}`}
            style={{ bottom: `${10 + i * 9}px`, animationDelay: first.current ? `${i * 70}ms` : `${(i - prev.current) * 90}ms`, "--tilt": `${((i * 37) % 9) - 4}px` }}
          >
            {i === n - 1 ? "৳" : ""}
          </span>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------
// Microprint: a thin line of tiny repeating text, like the security
// lines on a note.
// ---------------------------------------------------------------------
export function Microprint({ text }) {
  const run = `${text} · `.repeat(8);
  return (
    <div className="microprint" aria-hidden="true">
      <span>{run}</span>
      <span>{run}</span>
    </div>
  );
}

export function TakaMark({ size = 30 }) {
  return (
    <span className="taka-mark" style={{ width: size, height: size, fontSize: size * 0.78 }} aria-hidden="true">
      ৳
    </span>
  );
}

/** Draws the ৳ stroke by stroke, then fills it. Used on the welcome screen. */
export function TakaDraw() {
  return (
    <div className="taka-draw" aria-hidden="true">
      <Guilloche className="spin-slow" />
      <svg viewBox="0 0 200 250">
        <text x="100" y="212" textAnchor="middle" className="draw-glyph" style={{ fontSize: 250 }}>
          ৳
        </text>
      </svg>
    </div>
  );
}
