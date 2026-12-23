/* مؤثرات صوتية مُولَّدة برمجيًا (لا تحتاج أي ملفات صوت) — ضعه في js/sound.js */
let ctx = null, muted = false, hold = 0;
try { muted = localStorage.getItem("admin-sound") === "off"; } catch (e) { /* اختياري */ }

const ac = () => {
  try {
    if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; ctx = new C(); }
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  } catch (e) { return null; }
};
function note(c, f, at, dur, type, vol) {
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.04);
}
const SOUNDS = {
  click: c => note(c, 740, 0, .07, "triangle", .06),
  nav: c => { note(c, 523, 0, .09, "sine", .07); note(c, 784, .06, .13, "sine", .06); },
  open: c => { note(c, 440, 0, .08, "sine", .06); note(c, 660, .05, .11, "sine", .06); },
  close: c => { note(c, 660, 0, .07, "sine", .05); note(c, 440, .05, .1, "sine", .05); },
  confirm: c => { note(c, 600, 0, .08, "triangle", .07); note(c, 900, .07, .13, "triangle", .06); },
  danger: c => { note(c, 330, 0, .09, "triangle", .06); note(c, 247, .07, .15, "triangle", .06); },
  success: c => [523, 659, 784, 1047].forEach((f, i) => note(c, f, i * .09, .24, "sine", .08)),
  error: c => { note(c, 220, 0, .18, "sawtooth", .04); note(c, 165, .13, .27, "sawtooth", .04); },
  warn: c => { note(c, 392, 0, .12, "square", .03); note(c, 392, .17, .12, "square", .03); },
  achieve: c => [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => note(c, f, i * .1, .34, "sine", .09))
};

export const isMuted = () => muted;
export function setMuted(v) {
  muted = !!v;
  try { localStorage.setItem("admin-sound", muted ? "off" : "on"); } catch (e) { /* اختياري */ }
}
export function playSound(name = "click") {
  if (muted || !SOUNDS[name]) return;
  if (name === "achieve") hold = Date.now();
  const c = ac(); if (c) SOUNDS[name](c);
}
const auto = name => { if (Date.now() - hold < 900) return; playSound(name); };

function kind(b) {
  const a = b.dataset?.act || "", cl = b.classList;
  if (cl.contains("danger") || cl.contains("danger-solid") || /Del$/.test(a)) return "danger";
  if (a === "nav" || cl.contains("rq-tab") || a === "monthNext" || a === "monthPrev") return "nav";
  if (a === "closeModal" || cl.contains("close") || cl.contains("dlg-cancel")) return "close";
  if (/^(save|create|pkgSave)/.test(a) || cl.contains("dlg-ok")) return "confirm";
  if (/Form$|^note$|^dayOpen$|^themeOpen$|^goalPreset$/.test(a)) return "open";
  return "click";
}

export function initSound() {
  document.addEventListener("click", e => {
    const b = e.target.closest("button, a.btn, [data-act], .code-chip");
    if (!b || b.disabled) return;
    playSound(kind(b));
  }, true);

  /* أصوات تلقائية عند ظهور رسائل النجاح والخطأ */
  try {
    new MutationObserver(list => {
      for (const m of list) for (const n of m.addedNodes) {
        if (n.nodeType !== 1) continue;
        if (n.matches(".dlg-overlay")) {
          if (n.querySelector(".dlg-success")) auto("success");
          else if (n.querySelector(".dlg-error")) auto("error");
          else if (n.querySelector(".dlg-warning")) auto("warn");
        } else if (n.matches(".toast")) {
          if (n.classList.contains("toast-success")) auto("success");
          else if (n.classList.contains("toast-error")) auto("error");
        }
      }
    }).observe(document.body, { childList: true, subtree: true });
  } catch (e) { /* اختياري */ }
}
