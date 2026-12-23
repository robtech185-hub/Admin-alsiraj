/* رسائل وإشعارات لوحة الإدارة (بديل alert / confirm) */
export const esc = v =>
  String(v ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));

const ICON = { success: "✓", error: "✕", warning: "!", info: "✦", confirm: "؟" };
const TITLE = { success: "بارك الله فيك", error: "عذرًا", warning: "تنبيه", info: "إشعار", confirm: "تأكيد" };
const DUA = {
  success: "جزاك الله خيرًا وتقبّل منك",
  error: "لا حول ولا قوة إلا بالله",
  warning: "رزقك الله الحكمة والتوفيق",
  info: "جزاك الله خيرًا",
  confirm: "اللهم وفّقنا لما تحب وترضى"
};

/**
 * dialog({type,title,message,html,confirmText,cancelText,extraText,danger})
 * يرجع: true (تأكيد) | false (إلغاء) | "extra" (الزر الإضافي)
 */
export function dialog(opts = {}) {
  const { type = "info", title = TITLE[type] || TITLE.info, message = "", html = "", confirmText = "حسنًا", cancelText = null, extraText = null, danger = false } = opts;
  return new Promise(resolve => {
    const previous = document.activeElement;
    const overlay = document.createElement("div");
    overlay.className = "dlg-overlay";
    overlay.innerHTML = `
      <div class="dlg dlg-${type}" role="dialog" aria-modal="true" aria-labelledby="dlgTitle">
        <div class="dlg-icon">${ICON[type] || ICON.info}</div>
        <h3 id="dlgTitle">${esc(title)}</h3>
        ${message ? `<p class="dlg-msg">${esc(message).replace(/\n/g, "<br>")}</p>` : ""}
        ${html}
        <div class="dlg-actions">
          <button type="button" class="btn ${danger ? "danger-solid" : "primary"} block dlg-ok">${esc(confirmText)}</button>
          ${extraText ? `<button type="button" class="btn gold block dlg-extra">${esc(extraText)}</button>` : ""}
          ${cancelText ? `<button type="button" class="btn ghost block dlg-cancel">${esc(cancelText)}</button>` : ""}
        </div>
        <div class="dlg-dua">${DUA[type] || ""}</div>
      </div>`;
    document.body.appendChild(overlay);
    document.body.classList.add("no-scroll");

    const close = value => {
      document.removeEventListener("keydown", onKey, true);
      overlay.classList.add("out");
      setTimeout(() => {
        overlay.remove();
        if (!document.querySelector(".dlg-overlay")) document.body.classList.remove("no-scroll");
        if (previous && previous.focus) try { previous.focus(); } catch (e) {}
      }, 150);
      resolve(value);
    };
    const dismiss = () => (cancelText ? false : true);
    const onKey = e => {
      if (e.key === "Escape") { e.stopPropagation(); close(dismiss()); }
    };
    document.addEventListener("keydown", onKey, true);
    overlay.querySelector(".dlg-ok").onclick = () => close(true);
    const ex = overlay.querySelector(".dlg-extra");
    if (ex) ex.onclick = () => close("extra");
    const ca = overlay.querySelector(".dlg-cancel");
    if (ca) ca.onclick = () => close(false);
    overlay.addEventListener("mousedown", e => { if (e.target === overlay) close(dismiss()); });
    setTimeout(() => overlay.querySelector(".dlg-ok").focus(), 40);
  });
}

export const alertBox = (type, message, opts = {}) => dialog({ type, message, ...opts });
export const confirmBox = (message, opts = {}) =>
  dialog({ type: "confirm", message, confirmText: "نعم، متأكد", cancelText: "إلغاء", ...opts });

/** ملخص العملية داخل نافذة النجاح: summary([["الطالب","محمد"],["المهمة","..."]]) */
export const summary = pairs =>
  `<div class="sum">${pairs
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => `<div><span>${esc(k)}</span><b>${esc(v)}</b></div>`)
    .join("")}</div>`;

/** إشعار منبثق: toast(message, type, ms) */
export function toast(message, type = "info", ms = 4200) {
  let wrap = document.querySelector(".toast-wrap");
  if (!wrap) {
    wrap = document.createElement("div");
    wrap.className = "toast-wrap";
    document.body.appendChild(wrap);
  }
  const t = document.createElement("div");
  t.className = `toast toast-${type}`;
  t.innerHTML = `<span class="toast-ic">${ICON[type] || ICON.info}</span><span>${esc(message)}</span>`;
  wrap.appendChild(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 250); }, ms);
}
