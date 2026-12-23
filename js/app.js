import { supabase, configured } from "./supabase.js";
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUBSCRIPTION_SUPABASE_URL, SUBSCRIPTION_SUPABASE_KEY, SUBSCRIPTION_TABLE, SUBSCRIPTION_CLIENT_ID } from "./subscription-config.js";
const subscriptionConfigured = !!SUBSCRIPTION_SUPABASE_URL && !!SUBSCRIPTION_SUPABASE_KEY && !SUBSCRIPTION_SUPABASE_URL.includes("YOUR_") && !SUBSCRIPTION_SUPABASE_KEY.includes("YOUR_");
const subscriptionDb = subscriptionConfigured ? createClient(SUBSCRIPTION_SUPABASE_URL, SUBSCRIPTION_SUPABASE_KEY) : null;
import { esc, toast, dialog, alertBox, confirmBox, summary } from "./ui.js";
import { initSound, playSound, isMuted, setMuted } from "./sound.js";
import { art } from "./art.js";
initSound();
{ const l = document.createElement("link"); l.rel = "stylesheet"; l.href = "https://fonts.googleapis.com/css2?family=Reem+Kufi:wght@500;700&display=swap"; document.head.appendChild(l); }

/* ================= الحالة العامة ================= */
const app = document.getElementById("app");

/* ================= الطوابع اللونية ================= */
const THEMES = [["navy", "ملكي", "#16244f", "#d6a947"], ["emerald", "زمردي", "#0a3a2c", "#c9a34e"], ["burgundy", "عنابي", "#5b1a2c", "#d6a947"], ["teal", "فيروزي", "#0b4651", "#e2a548"], ["violet", "بنفسجي", "#3b1f66", "#d9a93f"]];
const applyTheme = t => { document.documentElement.dataset.theme = t; try { localStorage.setItem("admin-theme", t); } catch (e) { /* تخزين اختياري */ } };
{ let t = "navy"; try { t = localStorage.getItem("admin-theme") || "navy"; } catch (e) { /* تخزين اختياري */ } applyTheme(THEMES.some(x => x[0] === t) ? t : "navy"); }
const S = { section: "home", subscription: null, subscriptionError: "", subscriptionChecked: false, students: [], teachers: [], requests: [], posts: [], exams: [], questions: [], notes: [], results: [], sessions: [], f: {}, lim: {}, month: null };
const PAGE = 10;
const TBL = { students: "students", exams: "exams", posts: "posts", teachers: "teachers", notes: "student_notebook", questions: "exam_questions", results: "exam_results", sessions: "sessions", requests: "student_join_requests" };
const TITLES = {
  achievements: "الإنجازات والأهداف", notifications: "مركز التنبيهات", subscription: "حالة الاشتراك",
  home: "لوحة التحكم", requests: "طلبات الانضمام", students: "إدارة الطلاب", notes: "التسميعات وكراسة الطالب", sessions: "جدول الحصص", calendar: "التقويم الشهري", completed: "الحصص التامة", exams: "إدارة الاختبارات",
  results: "نتائج الاختبارات والترتيب", posts: "المنشورات", teachers: "المعلمون"
};
const NAV_GROUPS = [
  ["المكتب", [["home", "🏠", "لوحة التحكم"], ["subscription", "💳", "حالة الاشتراك"], ["notifications", "🔔", "التنبيهات"], ["requests", "📨", "طلبات الانضمام"], ["achievements", "🎯", "الإنجازات"]]],
  ["الطلاب والتعليم", [["students", "👨‍🎓", "الطلاب"], ["notes", "📚", "التسميعات والكراسة"], ["sessions", "🗓️", "الحصص"], ["calendar", "📆", "التقويم"], ["completed", "✅", "الحصص التامة"], ["exams", "🏆", "الاختبارات"], ["results", "🥇", "نتائج الاختبارات"]]],
  ["المحتوى والفريق", [["posts", "📰", "المنشورات"], ["teachers", "👨‍🏫", "المعلمون"]]]
];
const NAV = NAV_GROUPS.flatMap(g => g[1]);

/* ================= أدوات ================= */
const $ = id => document.getElementById(id);
const val = id => ($(id)?.value || "").trim();
const fmtDate = d => (d ? new Date(d).toLocaleString("ar-EG", { dateStyle: "medium", timeStyle: "short" }) : "—");
const fmtDay = d => (d ? new Date(d).toLocaleDateString("ar-EG", { dateStyle: "medium" }) : "—");
const arDay = d => { try { return new Date(d + "T12:00:00").toLocaleDateString("ar-EG", { weekday: "long" }); } catch (e) { return ""; } };
const waLink = n => "https://wa.me/" + String(n || "").replace(/[^\d]/g, "");
const ini = n => esc(String(n || "ط").trim()[0] || "ط");
const tag = (txt, cls = "") => `<span class="tag ${cls}">${txt}</span>`;
const lvlCls = l => (/ممتاز/.test(l) ? "ok" : /جيد جد/.test(l) ? "ok2" : /جيد/.test(l) ? "info" : /مقبول/.test(l) ? "warn" : l ? "bad" : "");
const td = (label, html, cls = "") => `<td data-label="${label}" class="${cls}"><div class="cell">${html}</div></td>`;
const empty = (icon, msg) => `<div class="empty"><div class="e-ic">${icon}</div><p>${msg}</p></div>`;
const when = r => r.completed_at || r.submitted_at || r.created_at;
const busy = (btn, txt) => { const o = btn.innerHTML; btn.disabled = true; btn.textContent = txt; return () => { btn.disabled = false; btn.innerHTML = o; }; };
const teacherName = id => S.teachers.find(t => t.id == id)?.full_name;
const pager = (key, total, shown) =>
  total > shown ? `<div class="pager"><button class="btn ghost" data-act="more" data-k="${key}">عرض المزيد (${total - shown} متبقٍّ)</button></div>` : "";
function dataTable(heads, rows, emptyHtml) {
  if (!rows.length) return emptyHtml;
  return `<div class="table-wrap"><table class="dtable"><thead><tr>${heads.map(h => `<th>${h}</th>`).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`;
}
const LOGO = `<img class="logo" src="assets/logo-placeholder.png" alt="السراج المنير" onerror="this.onerror=null;this.src='assets/logo-placeholder.svg'">`;

/* ================= البيانات ================= */
async function load() {
  if (!configured) {
    if (S.students.length) return;
    S.students = [
      { id: "1", full_name: "محمد أحمد علي", whatsapp: "+20 1000000000", code: "1234", created_at: "2026-09-20T10:00:00" },
      { id: "2", full_name: "عبدالرحمن محمود حسن", whatsapp: "+20 1111111111", code: "4821", created_at: "2026-09-22T10:00:00" },
      { id: "3", full_name: "يوسف إبراهيم سعيد", whatsapp: "+20 1222222222", code: "7305", created_at: "2026-09-25T10:00:00" }
    ];
    S.requests = [];
    S.teachers = [{ id: 1, full_name: "الشيخ أحمد محمد", whatsapp: "+20 1222222222", access_code: "1111" }];
    S.posts = [
      { id: 1, type: "video", title: "فضل حفظ القرآن الكريم", description: "درس إيماني للطلاب", media_url: "https://www.youtube.com/watch?v=abcdefghijk", published: true, pinned: true, created_at: "2026-10-01T10:00:00" },
      { id: 2, type: "article", title: "آداب حامل القرآن", description: "مقال قصير للطلاب", body: "نص تجريبي للمقال.\n\nفقرة ثانية.", published: true, pinned: false, created_at: "2026-10-03T10:00:00" }
    ];
    S.exams = [{ id: 1, title: "اختبار جزء عم", teacher_id: 1, duration: 30, status: "active", password: "2026", description: "اختبار تجريبي" }];
    S.questions = [
      { id: 1, exam_id: 1, question: "ما هي السورة التي تبدأ بـ الحمد لله رب العالمين؟", option_a: "الفاتحة", option_b: "البقرة", option_c: "الإخلاص", option_d: "الناس", correct_answer: "A", points: 5 },
      { id: 2, exam_id: 1, question: "كم عدد آيات سورة الإخلاص؟", option_a: "3", option_b: "4", option_c: "5", option_d: "6", correct_answer: "B", points: 5 }
    ];
    S.notes = [{ id: 1, student_id: "1", day: "الأحد", task: "حفظ سورة النبأ", notes: "أداء متقن", level: "ممتاز", date: "2026-10-04", students: { full_name: "محمد أحمد علي" }, teachers: { full_name: "الشيخ أحمد محمد" } }];
    { const t = todayStr(); S.sessions = [
      { id: 1, student_id: "1", teacher_id: 1, session_date: t, start_time: "16:00", duration: 45, done: true },
      { id: 2, student_id: "2", teacher_id: 1, session_date: t, start_time: "17:00", duration: 30, done: false },
      { id: 3, student_id: "3", teacher_id: 1, session_date: shiftDay(t, 2), start_time: "18:00", duration: 60, done: false }
    ]; }
    S.results = [
      { id: 1, exam_id: 1, student_id: "1", score: 10, total_points: 10, submitted_at: "2026-10-03T10:15:00", students: { full_name: "محمد أحمد علي", whatsapp: "+20 1000000000" }, exams: { title: "اختبار جزء عم" } },
      { id: 2, exam_id: 1, student_id: "2", score: 5, total_points: 10, submitted_at: "2026-10-03T11:00:00", students: { full_name: "عبدالرحمن محمود حسن", whatsapp: "+20 1111111111" }, exams: { title: "اختبار جزء عم" } },
      { id: 3, exam_id: 1, student_id: "3", score: 8, total_points: 10, submitted_at: "2026-10-03T09:40:00", students: { full_name: "يوسف إبراهيم سعيد", whatsapp: "+20 1222222222" }, exams: { title: "اختبار جزء عم" } }
    ];
    return;
  }
  const r = await Promise.all([
    supabase.from("sessions").select("*").order("session_date", { ascending: true }),
    supabase.from("students").select("*").order("created_at", { ascending: false }),
    supabase.from("student_join_requests").select("*").order("created_at", { ascending: false }),
    supabase.from("teachers").select("*").order("created_at", { ascending: false }),
    supabase.from("posts").select("*").order("pinned", { ascending: false }).order("created_at", { ascending: false }),
    supabase.from("exams").select("*").order("created_at", { ascending: false }),
    supabase.from("student_notebook").select("*,students(full_name),teachers(full_name)").order("created_at", { ascending: false }),
    supabase.from("exam_questions").select("*").order("created_at", { ascending: true }),
    supabase.from("exam_results").select("*,students(full_name,whatsapp),exams(title)").order("score", { ascending: false })
  ]);
  [S.sessions, S.students, S.requests, S.teachers, S.posts, S.exams, S.notes, S.questions, S.results] = r.map(x => x.data || []);
  const names = ["الحصص", "الطلاب", "طلبات الانضمام", "المعلمين", "المنشورات", "الاختبارات", "التسميعات", "الأسئلة", "النتائج"];
  S.loadErr = r.map((x, i) => x.error ? `${names[i]}: ${x.error.message || x.error.code || "خطأ غير معروف"}${x.error.code ? " (" + x.error.code + ")" : ""}` : null).filter(Boolean);
  if (S.loadErr.length) { console.error("load errors", S.loadErr); toast("تعذّر تحميل: " + S.loadErr.join(" | "), "error", 12000); }
}

async function dbSave(key, id, p) {
  if (!TBL[key]) return { error: { message: `الجدول غير معروف: ${key}` } };
  if (!configured) {
    const arr = S[key];
    if (!Array.isArray(arr)) return { error: { message: `بيانات ${key} غير متاحة في وضع المعاينة.` } };
    if (id) {
      const item = arr.find(x => String(x.id) === String(id));
      if (!item) return { error: { message: "لم يتم العثور على السجل المطلوب تعديله." } };
      Object.assign(item, p);
      return { data: { id } };
    }
    const item = { created_at: new Date().toISOString(), ...p, id: Date.now() };
    arr.unshift(item);
    return { data: { id: item.id } };
  }
  const t = supabase.from(TBL[key]);
  if (id) {
    const r = await t.update(p).eq("id", id).select("id").maybeSingle();
    if (r.error) return r;
    if (!r.data) return { error: { message: "لم يتم تعديل السجل. قد تكون صلاحيات UPDATE (RLS) تمنع التعديل، أو أن السجل غير موجود." } };
    return { ...r, data: r.data };
  }
  return await t.insert(p).select("id").single();
}
async function dbDelete(key, id) {
  if (key === "students" && configured) {
    const stu = S.students.find(x => x.id == id) || {};
    /* الحذف النهائي الكامل (حساب الدخول + الطلب + كل البيانات) عبر دالة SQL: ملف delete-student.sql */
    try {
      const rp = await supabase.rpc("delete_student_completely", { p_student_id: id });
      if (!rp.error) return {};
      if (!(rp.error.code === "PGRST202" || /could not find the function|does not exist|schema cache/i.test(rp.error.message || "")))
        return { error: { message: "تعذّر الحذف النهائي: " + rp.error.message } };
    } catch (e) { /* ننتقل للحذف الاحتياطي أدناه */ }
    /* احتياطي إن لم تُنفَّذ الدالة بعد: نحذف كل ما نستطيع، وسيُمنع الطالب من الدخول لغياب سجله */
    // نحذف تسميعات الطالب ونتائجه أولًا ثم الطالب نفسه
    const expected = { exam_results: S.results.filter(r => r.student_id == id).length, student_notebook: S.notes.filter(n => n.student_id == id).length };
    for (const t of ["exam_results", "student_notebook", "sessions"]) {
      const x = await supabase.from(t).delete().eq("student_id", id).select("id");
      if (x.error) {
        // جدول الحصص اختياري: لو لم يُنشأ بعد لا نمنع حذف الطالب
        if (t === "sessions" && (x.error.code === "42P01" || x.error.code === "PGRST205" || /does not exist|schema cache/i.test(x.error.message || ""))) continue;
        return { error: { message: `تعذّر حذف بيانات الطالب من جدول ${t}: ${x.error.message}` } };
      }
      // لو الصفوف موجودة ولم تُحذف فهذا يعني أن سياسة الصلاحيات (RLS) تمنع الحذف
      if (expected[t] && (x.data || []).length < expected[t])
        return { error: { message: `لم يتم حذف ${t === "exam_results" ? "نتائج الاختبارات" : "التسميعات"} الخاصة بالطالب لأن الصلاحيات تمنع الحذف. شغّل ملف fix-delete.sql في Supabase ثم أعد المحاولة.` } };
    }
    const del = await supabase.from("students").delete().eq("id", id).select("id");
    if (del.error) return { error: { message: del.error.code === "23503" ? "الطالب مرتبط ببيانات أخرى في قاعدة البيانات تمنع حذفه: " + del.error.message : del.error.message } };
    if (!(del.data || []).length) return { error: { message: "لم يتم حذف الطالب لأن الصلاحيات تمنع ذلك. شغّل ملف fix-delete.sql في Supabase ثم أعد المحاولة." } };
    /* حذف طلبات الانضمام المرتبطة حتى لا يُعاد إنشاء الحساب بالكود */
    try { await supabase.from("student_join_requests").delete().eq("student_id", id); } catch (e) {}
    if (stu.whatsapp) { try { await supabase.from("student_join_requests").delete().eq("whatsapp", stu.whatsapp); } catch (e) {} }
    return { partial: true };
  }
  if (!configured) {
    S[key] = S[key].filter(x => x.id != id);
    if (key === "students") { S.sessions = S.sessions.filter(n => n.student_id != id); S.notes = S.notes.filter(n => n.student_id != id); S.results = S.results.filter(r => r.student_id != id); }
    if (key === "exams") { S.questions = S.questions.filter(q => q.exam_id != id); S.results = S.results.filter(r => r.exam_id != id); }
    return {};
  }
  if (!TBL[key]) return { error: { message: `الجدول غير معروف: ${key}` } };
  const r = await supabase.from(TBL[key]).delete().eq("id", id).select("id");
  if (r.error) return r;
  if (!(r.data || []).length) return { error: { message: `لم يتم حذف السجل من ${TBL[key]}. تحقق من صلاحية DELETE وسياسة SELECT (RLS)، أو تأكد أن السجل موجود.` } };
  return r;
}
async function refresh() { if (configured) await load(); render(); }

/* ================= الهيكل ================= */
function hijri() {
  try { return new Date().toLocaleDateString("ar-SA-u-ca-islamic-umalqura", { day: "numeric", month: "long", year: "numeric" }); } catch (e) { return ""; }
}
function shell() {
  app.innerHTML = `
  <div class="backdrop" id="backdrop"></div>
  <aside class="side" id="side">
    <div class="brand">${LOGO}<div><strong>السراج المنير</strong><small>لوحة إدارة المعلم</small></div></div>
    <nav class="nav">${NAV_GROUPS.map(([h, items]) => `<div class="nav-h">${h}</div>` + items.map(([k, ic, l]) => `<button data-act="nav" data-s="${k}"><span class="ni">${ic}</span><span class="nl">${l}</span><span class="nb" id="nb-${k}"></span></button>`).join("")).join("")}</nav>
    <div class="side-art">${art.mini()}${art.mushaf()}${art.heart()}</div><div class="side-foot">﴿ وَرَتِّلِ الْقُرْآنَ تَرْتِيلًا ﴾</div>
  </aside>
  <main class="main">
    <header class="top">
      <button class="hamb" data-act="menu" aria-label="القائمة">☰</button>
      <h1 id="title"></h1>
      <div class="top-tools">
        <span class="date-chip" title="التاريخ"><b>${hijri()}</b><small>${new Date().toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long" })}</small></span>
        <button class="bell" id="bell" data-act="nav" data-s="notifications" aria-label="التنبيهات" title="التنبيهات"><span class="bell-ic">🔔</span><i class="bell-dot" id="bellDot" hidden>0</i></button>
        <button class="btn ghost sm" data-act="soundToggle" id="sndBtn" title="المؤثرات الصوتية">${isMuted() ? "🔇" : "🔊"}</button>
        <button class="btn ghost sm" data-act="themeOpen" title="تغيير الألوان">🎨 <span class="hide-m">الألوان</span></button>
        <button class="btn ghost sm" data-act="refresh" title="تحديث البيانات">🔄 <span class="hide-m">تحديث</span></button>
      </div>
    </header>
    <div id="content"></div>
  </main>
  <div class="modal" id="modal"><div class="modal-card" id="modalCard"></div></div>`;
}
function setNav() {
  const counts = { requests: S.requests.filter(r => (r.status || "pending") === "pending").length, students: S.students.length, notes: S.notes.length, sessions: S.sessions.filter(x => !x.done).length, calendar: monthSessions().length, completed: S.sessions.filter(x => x.done).length, exams: S.exams.length, results: S.results.length, posts: S.posts.length, teachers: S.teachers.length, achievements: goals().length, notifications: unreadCount() };
  document.querySelectorAll(".nav button").forEach(b => {
    b.classList.toggle("active", b.dataset.s === S.section);
    const nb = $("nb-" + b.dataset.s); if (nb) nb.textContent = counts[b.dataset.s] ?? "";
    b.hidden = !!(S.subscriptionChecked && !isSubscriptionActive() && b.dataset.s !== "subscription");
  });
  updateBell();
  document.querySelectorAll(".nav-h").forEach(h => {
    let next = h.nextElementSibling, visible = false;
    while (next && !next.classList.contains("nav-h")) { if (next.matches("button") && !next.hidden) visible = true; next = next.nextElementSibling; }
    h.hidden = !!(S.subscriptionChecked && !isSubscriptionActive() && !visible);
  });
}
const VIEWS = { home, notifications, requests, students, notes, sessions, calendar: calendarView, completed: completedView, exams, results, posts, teachers, achievements, subscription: () => { $("content").innerHTML = subscriptionView(); } };
/* ================= اشتراك الأكاديمية ================= */
const planPrices = [
  { key: "month", name: "باقة الشهر", months: 1, price: 4, desc: "وصول كامل لمدة شهر" },
  { key: "two_months", name: "باقة الشهرين", months: 2, price: 7, desc: "توفير أفضل لمدة شهرين" },
  { key: "three_months", name: "باقة الثلاثة شهور", months: 3, price: 10, desc: "أفضل قيمة لمدة 3 أشهر" }
];
const parseDate = v => { if (!v) return null; const d = new Date(v); return Number.isNaN(d.getTime()) ? null : d; };
const addMonths = (date, months) => { const d = new Date(date); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth()+months); const last = new Date(d.getFullYear(), d.getMonth()+1, 0).getDate(); d.setDate(Math.min(day,last)); return d; };
function subscriptionInfo(row) {
  if (!row) return { label: "تعذّر تحديد الاشتراك", active: false, start: null, end: null };
  const status = String(row.subscription_status || row.status || "").trim();
  const start = parseDate(row.subscription_start_date || row.started_at || row.start_date || row.trial_started_at || row.created_at || row.updated_at);
  const trial = /تجرب|trial|free/i.test(status);
  let end = trial
    ? parseDate(row.trial_ends_at)
    : parseDate(row.subscription_end_date || row.expires_at || row.expiry_date || row.end_date || row.valid_until);
  const months = /ثلاث|3\s*شهر|three|3.month/i.test(status) ? 3 : /شهرين|شهران|2\s*شهر|two.month|2.month/i.test(status) ? 2 : /شهر|month|1.month/i.test(status) ? 1 : 0;
  if (!end && start && months) end = addMonths(start, months);
  if (!end && start && trial) { end = new Date(start); end.setDate(end.getDate() + 7); }
  const explicitExpired = /منته|expired|cancel|موقوف/i.test(status);
  const active = !explicitExpired && (!end || end.getTime() >= new Date().setHours(0,0,0,0)) && /تجرب|trial|free|شهر|month|active|نشط/i.test(status);
  return { label: status || "غير محدد", active, start, end, trial, months };
}
async function loadSubscription() {
  S.subscriptionChecked = true;
  if (!subscriptionConfigured) { S.subscriptionError = "أدخل رابط ومفتاح مشروع الاشتراكات في js/subscription-config.js."; S.subscription = null; return; }
  try {
    let q = subscriptionDb.from(SUBSCRIPTION_TABLE).select("*");
    if (SUBSCRIPTION_CLIENT_ID) q = q.eq("client_id", SUBSCRIPTION_CLIENT_ID);
    const { data, error } = await q.limit(1).maybeSingle();
    if (error) throw error;
    if (!data) throw new Error("لم يتم العثور على سجل الأكاديمية في جدول " + SUBSCRIPTION_TABLE + ".");
    S.subscription = data; S.subscriptionError = "";
  } catch (e) { S.subscription = null; S.subscriptionError = e?.message || "تعذّر قراءة بيانات الاشتراك."; }
}
function isSubscriptionActive() { return subscriptionInfo(S.subscription).active; }
function subscriptionView() {
  const r = S.subscription || {}, info = subscriptionInfo(r), end = info.end, expired = !info.active;
  const today = new Date(); today.setHours(0,0,0,0);
  const start = info.start || today, calendarStart = new Date(start.getFullYear(), start.getMonth(), 1);
  const calendarEnd = new Date((end || addMonths(today,1)).getFullYear(), (end || addMonths(today,1)).getMonth()+1, 0);
  const monthList = []; let cursor = new Date(calendarStart.getFullYear(), calendarStart.getMonth(), 1);
  while (cursor <= calendarEnd && monthList.length < 15) { monthList.push(new Date(cursor)); cursor.setMonth(cursor.getMonth()+1); }
  const calendar = monthList.map(m => {
    const first = new Date(m.getFullYear(),m.getMonth(),1), days = new Date(m.getFullYear(),m.getMonth()+1,0).getDate(), offset = first.getDay();
    const cells = Array(offset).fill('<span class="sub-day empty"></span>');
    for(let d=1;d<=days;d++){ const date = new Date(m.getFullYear(),m.getMonth(),d); date.setHours(0,0,0,0); const allowed = !expired && date >= new Date(start.getFullYear(),start.getMonth(),start.getDate()) && (!end || date <= new Date(end.getFullYear(),end.getMonth(),end.getDate())); cells.push(`<span class="sub-day ${allowed?'allowed':''} ${date.getTime()===today.getTime()?'today':''}" title="${allowed?'يوم متاح للاستخدام':'غير مشمول بالاشتراك'}">${d}</span>`); }
    return `<section class="sub-month"><h3>${m.toLocaleDateString('ar-EG',{month:'long',year:'numeric'})}</h3><div class="sub-week">${['الأحد','الإثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'].map(x=>`<span>${x}</span>`).join('')}</div><div class="sub-days">${cells.join('')}</div></section>`;
  }).join('');
  const plans = planPrices.map(p=>`<article class="sub-plan"><div class="sub-plan-icon">✦</div><h3>${p.name}</h3><p>${p.desc}</p><div class="sub-price">$${p.price}<small> / ${p.months===1?'شهر':p.months+' أشهر'}</small></div><a class="btn primary sub-pay" href="#" data-act="payPlaceholder" data-plan="${p.key}">رابط الدفع قريبًا</a><small class="sub-link-note">مكان مخصص لإضافة رابط الدفع</small></article>`).join('');
  const logo = r.logo_url || r.academy_logo || 'assets/logo-placeholder.png';
  return `<div class="subscription-page">${S.subscriptionError ? `<div class="notice sub-error">⚠️ ${esc(S.subscriptionError)}<br><small>راجع js/subscription-config.js وسياسة SELECT في Supabase.</small></div>`:''}
  <section class="sub-hero"><div class="sub-glow"></div><div class="sub-academy"><img src="${esc(logo)}" onerror="this.onerror=null;this.src='assets/logo-placeholder.png'" alt="شعار الأكاديمية"><div><span class="sub-kicker">بوابة اشتراك الأكاديمية</span><h2>${esc(r.academy_name || 'أكاديمية السراج المنير')}</h2><p>📍 ${esc(r.country || 'الدولة غير محددة')}</p></div></div><div class="sub-status ${info.active?'is-on':'is-off'}"><span class="sub-status-dot"></span><div><small>حالة الاشتراك</small><strong>${esc(info.label)}</strong></div></div></section>
  <div class="sub-stats"><div><span>تاريخ البداية</span><b>${info.start?fmtDay(info.start):'غير مسجل'}</b></div><div><span>تاريخ الانتهاء</span><b>${end?fmtDay(end):'غير مسجل'}</b></div><div><span>الوقت المتبقي</span><b>${end && !expired?`${Math.max(0,Math.ceil((end-today)/86400000))} يوم`:'—'}</b></div></div>
  ${expired ? `<section class="sub-expired"><div class="sub-expired-icon">🔒</div><div><h2>انتهت صلاحية الاشتراك</h2><p>لحماية بيانات الأكاديمية، تم إيقاف الوصول إلى بقية صفحات الإدارة. اختر إحدى الباقات لاستعادة الوصول بعد تأكيد الدفع وتحديث حالة الاشتراك.</p></div></section><h2 class="sub-section-title">اختر باقتك المناسبة</h2><div class="sub-plans">${plans}</div>`:`<section class="sub-welcome"><span>✓</span><div><b>اشتراكك فعّال</b><p>يمكنك استخدام صفحات الأكاديمية خلال الأيام المحددة باللون الأخضر في التقويم.</p></div></section>`}
  <section class="sub-calendar-wrap"><div class="sub-calendar-heading"><div><span class="sub-kicker">التقويم الشهري</span><h2>أيام الاشتراك المسموح بها</h2></div><span class="sub-legend"><i></i> يوم متاح</span></div><div class="sub-calendars">${calendar || '<p>لا توجد أيام لعرضها.</p>'}</div><p class="sub-footnote">تُحدد الأيام الخضراء وفق تاريخ بداية الاشتراك ونهايته المسجلين في قاعدة البيانات.</p></section></div>`;
}
function payPlaceholder() { toast("سيتم إضافة رابط الدفع لهذه الباقة عند جاهزيته.", "info", 3500); }

/* يصغّر خط اسم الطالب ليظهر كاملًا في سطر واحد مهما طال */
function fitNames() {
  document.querySelectorAll(".dtable .who b").forEach(b => {
    b.style.fontSize = ""; let fs = parseFloat(getComputedStyle(b).fontSize) || 14;
    while (b.scrollWidth > b.clientWidth + 1 && fs > 9) { fs -= 0.5; b.style.fontSize = fs + "px"; }
  });
}
let fitQ = 0;
const fitSoon = () => { cancelAnimationFrame(fitQ); fitQ = requestAnimationFrame(fitNames); };
window.addEventListener("resize", fitSoon);
new MutationObserver(fitSoon).observe(document.documentElement, { childList: true, subtree: true }); // #content يُنشأ لاحقًا، فنراقب الصفحة كلها
function render() {
  if (S.subscriptionChecked && !isSubscriptionActive() && S.section !== "subscription") S.section = "subscription";
  $("title").textContent = TITLES[S.section] || "حالة الاشتراك";
  try { setNav(); VIEWS[S.section](); }
  catch (e) {
    console.error(e);
    $("content").innerHTML = `<section class="panel"><div class="notice" style="background:#fff0ee;color:#a52b20;border-color:#e8b4ae" dir="ltr"><b>⚠ Render error (${esc(S.section)}):</b><br>${esc(e?.message || e)}<br><small>${esc(String(e?.stack || "").split("\n").slice(0, 4).join(" | "))}</small></div></section>`;
  }
  try { const fresh = syncGoals(); if (fresh.length) celebrate(fresh); } catch (e) { console.error(e); }
  window.scrollTo({ top: 0 });
}
const go = s => { if (S.subscriptionChecked && !isSubscriptionActive() && s !== "subscription") { S.section = "subscription"; toast("انتهى الاشتراك؛ جدّد الباقة لاستعادة الوصول.", "warning", 3000); } else S.section = s; document.body.classList.remove("menu-open"); render(); };

/* نوافذ النماذج */
const modal = () => $("modal");
function openModal(html) { $("modalCard").innerHTML = html; modal().classList.add("open"); document.body.classList.add("no-scroll"); }
function themeOpen() {
  const cur = document.documentElement.dataset.theme || "navy";
  openModal(`${mhead("🎨 ألوان اللوحة")}<p class="muted">اختر الطابع الذي يعجبك، ويُحفظ تلقائيًا على هذا الجهاز.</p>
  <div class="th-grid">${THEMES.map(([k, l, a, b]) => `<button class="th-opt ${k === cur ? "on" : ""}" data-act="setTheme" data-t="${k}"><span class="th-sw" style="background:linear-gradient(135deg,${a} 55%,${b} 55%)"></span><b>${l}</b></button>`).join("")}</div>`);
}
function closeModal() { modal().classList.remove("open"); if (!document.querySelector(".dlg-overlay")) document.body.classList.remove("no-scroll"); }
const mhead = t => `<div class="modal-head"><h2>${t}</h2><button class="close" data-act="closeModal" aria-label="إغلاق">✕</button></div>`;

/* ================= لوحة التحكم ================= */
function home() {
  const now = new Date(), cur = now.getFullYear(), nowM = now.getMonth(), m = curMonth(), pm = shiftMonth(m, -1), today = todayStr();
  const arch = rollArchive();
  const years = [...new Set([cur, ...Object.keys(arch).map(Number)])].sort((a, b) => b - a);
  if (!years.includes(S.chartYear)) S.chartYear = cur;
  const Y = S.chartYear, live = Y === cur, d = live ? computeYear(Y) : (arch[Y] || computeYear(Y)), last = live ? nowM : 11;
  const cs = monthStats(m), ps = monthStats(pm);
  const states = { active: 0, expired: 0, none: 0 };
  S.students.forEach(s => { states[pkgInfo(s).state]++; });
  const monthName = new Date(now.getFullYear(), now.getMonth(), 1).toLocaleDateString("ar-EG", { month: "long", year: "numeric" });
  const h = now.getHours(), greet = h < 12 ? "صباح الخير" : h < 18 ? "طاب يومك" : "مساء الخير";
  const sumNew = d.new.reduce((t, v) => t + v, 0), best = Math.max(0, ...d.new.slice(0, last + 1)), bestI = d.new.indexOf(best);
  const avg = (sumNew / (last + 1)).toFixed(1);

  /* ---- المهام العاجلة ---- */
  const pendingReq = S.requests.filter(r => (r.status || "pending") === "pending").length;
  const late = S.sessions.filter(x => !x.done && String(x.session_date).slice(0, 10) < today).length;
  const noPlan = S.students.filter(s => !s.plan_code).length;
  const attn = [[pendingReq, "📨", "طلبات انضمام بانتظار المراجعة", "requests"], [states.expired, "🔄", "باقات منتهية تحتاج تجديد", "students"], [late, "⏰", "حصص متأخرة لم تُسجَّل", "sessions"], [noPlan, "📦", "طلاب بلا باقة محددة", "students"]].filter(a => a[0]);
  const attnHtml = attn.length
    ? attn.map(([n, ic, l, k]) => `<button class="attn-i" data-act="nav" data-s="${k}"><span class="attn-ic">${ic}</span><b>${n}</b><small>${l}</small></button>`).join("")
    : `<div class="attn-ok">✅ لا توجد مهام عاجلة — كل شيء مرتّب</div>`;

  /* ---- جدول اليوم ---- */
  const todaySes = S.sessions.filter(x => String(x.session_date).slice(0, 10) === today).sort(bySlot);
  const agenda = todaySes.map(s => `<li class="${s.done ? "done" : ""}"><span class="ag-t" dir="ltr">${fmtTime(s.start_time)}</span><div class="li-body"><b>${esc(sName(s.student_id))}</b><small>${s.title ? esc(s.title) + " · " : ""}${esc(teacherName(s.teacher_id) || "بدون معلم")} · ${+s.duration || 0} دقيقة</small></div><button class="btn ${s.done ? "ghost" : "gold"} sm" data-act="sessToggle" data-id="${esc(s.id)}">${s.done ? "↩ إلغاء" : "✔ تمت"}</button></li>`).join("");

  /* ---- الميزانية ---- */
  const bud = budget(), rev = cs.revenue, spend = bud.salaries + bud.other, net = rev - spend;
  const pctT = bud.target ? Math.min(100, Math.round(rev / bud.target * 100)) : 0;
  const byPlan = {};
  monthPackages(m).forEach(p => { const e = (byPlan[p.plan.code] = byPlan[p.plan.code] || { plan: p.plan, n: 0, sum: 0 }); e.n++; e.sum += p.price; });
  const planRows = Object.values(byPlan).sort((a, b) => b.sum - a.sum).map(e => `<tr><td>${esc(planLabel(e.plan))}</td><td>${e.n}</td><td><b>${money(e.sum)}</b></td></tr>`).join("");
  const renewals = S.students.filter(s => pkgInfo(s).state === "expired"), renewVal = renewals.reduce((t, s) => t + planPrice(s), 0);
  const spark = Array.from({ length: 6 }, (_, i) => { const k = shiftMonth(m, i - 5); return { k, v: monthPackages(k).reduce((t, x) => t + x.price, 0) }; });
  const sMax = Math.max(1, ...spark.map(x => x.v));

  /* ---- الإنجازات ---- */
  const gl = goals().map(g => ({ g, s: goalState(g) }));
  const glRun = gl.filter(x => !x.s.done && !x.s.over).slice(0, 3), glDone = gl.filter(x => x.s.done).length;

  const rep = (ic, l, a, b, fmt = v => v) => `<div class="rep"><span class="rep-ic">${ic}</span><div><b class="rep-n">${fmt(a)}</b><small>${l}</small>${delta(a, b)}</div></div>`;
  const stat = (k, ic, n, l) => `<button class="stat" data-act="nav" data-s="${k}"><div class="s-ic">${ic}</div><div class="num">${n}</div><small>${l}</small></button>`;
  const recentNotes = S.notes.slice(0, 5).map(n => `<li><div class="avatar sm">${ini(n.students?.full_name)}</div><div class="li-body"><b>${esc(n.students?.full_name || "—")}</b><small>${esc(n.task || "—")}</small></div>${n.level ? tag(esc(n.level), lvlCls(n.level)) : ""}</li>`).join("");
  const recentRes = [...S.results].sort((a, b) => new Date(when(b) || 0) - new Date(when(a) || 0)).slice(0, 5).map(r => {
    const t = examTotal(r), pct = t ? Math.round(r.score / t * 100) : 0;
    return `<li><div class="avatar sm">${ini(r.students?.full_name)}</div><div class="li-body"><b>${esc(r.students?.full_name || "—")}</b><small>${esc(r.exams?.title || "—")} · ${fmtDay(when(r))}</small></div>${tag(`${r.score}/${t}`, pct >= 50 ? "ok" : "bad")}</li>`;
  }).join("");

  const T = S.homeTab || "overview";
  const hTab = (k, ic, l) => `<button class="ht ${T === k ? "on" : ""}" data-act="homeTab" data-t="${k}"><span>${ic}</span>${l}</button>`;
  $("content").innerHTML = `
  <section class="welcome">
    <div class="w-txt"><h2>${greet}، أهلًا بك في مكتب المدير</h2><p>${esc(hijri())} · ${esc(now.toLocaleDateString("ar-EG", { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</p></div>
    <div class="w-act"><button class="btn gold sm" data-act="studentAdd">➕ إضافة طالب</button><button class="btn ghost sm" data-act="note">📚 تسميع</button></div>
  </section>
  ${configured ? "" : `<div class="notice">وضع المعاينة مفعّل. ضع بيانات Supabase في js/config.js لتظهر البيانات الحقيقية.</div>`}
  <nav class="home-tabs" aria-label="أقسام اللوحة">${hTab("overview", "🏠", "نظرة عامة")}${hTab("analytics", "📈", "التحليلات")}${hTab("finance", "💰", "المالية")}${hTab("report", "🗂️", "تقرير الشهر")}</nav>
  ${T === "overview" ? `
  <div class="stats">
    ${stat("students", "👨‍🎓", S.students.length, "إجمالي الطلاب")}${stat("students", "🟢", states.active, "باقات نشطة")}${stat("notes", "📚", S.notes.length, "مجالس التسميع")}
    ${stat("exams", "🏆", S.exams.length, "الاختبارات")}${stat("results", "📝", S.results.length, "محاولات الاختبار")}${stat("posts", "📰", S.posts.length, "المنشورات")}
    ${stat("sessions", "🗓️", S.sessions.filter(x => !x.done && String(x.session_date).slice(0, 10) === today).length, "حصص اليوم المتبقية")}${stat("requests", "📨", pendingReq, "طلبات بانتظار المراجعة")}
  </div>

  <section class="panel attn-panel"><h2>🚨 يحتاج انتباهك الآن</h2><div class="attn">${attnHtml}</div></section>

  <div class="two-col">
    <section class="panel agenda">
      <h2>📅 جدول اليوم</h2>
      ${agenda ? `<ul class="feed ag-list">${agenda}</ul>` : empty("🌿", "لا توجد حصص مجدولة اليوم.")}
      <button class="btn ghost sm" style="width:100%;margin-top:8px" data-act="nav" data-s="sessions">🗓️ فتح جدول الحصص</button>
    </section>
    <section class="panel goals-mini">
    <div class="bud-head"><h2>🎯 الإنجازات والأهداف</h2><button class="btn ghost sm" data-act="nav" data-s="achievements">فتح صفحة الإنجازات</button></div>
    ${gl.length ? `<p class="muted rep-sub">أنجزتَ <b>${glDone}</b> من <b>${gl.length}</b> هدفًا.</p>` : ""}
    ${glRun.length ? `<div class="gm-list">${glRun.map(({ g, s }) => `<div class="gm"><b>${esc(g.title)}</b><div class="bar"><i style="width:${s.pct}%"></i></div><small>${g.metric === "revenue" ? money(s.v) : s.v} / ${g.metric === "revenue" ? money(s.t) : s.t} · ${s.pct}٪</small></div>`).join("")}</div>`
      : empty("🎯", gl.length ? "كل أهدافك الجارية مكتملة، أحسنت!" : "لم تحدد أهدافًا بعد. ابدأ بهدفك الأول.")}
    <button class="btn gold sm" data-act="goalForm">➕ هدف جديد</button>
  </section>
  </div>
  <section class="panel"><h2>إجراءات سريعة</h2>
    <div class="qa-grid">
      <button class="qa" data-act="note"><span>📚</span><b>إرسال تسميع</b><small>سجّل تسميع طالب</small></button>
      <button class="qa" data-act="examForm"><span>🏆</span><b>إضافة اختبار</b><small>اختبار جديد بأسئلة</small></button>
      <button class="qa" data-act="postForm"><span>📰</span><b>إضافة منشور</b><small>مقال أو صورة أو فيديو</small></button>
      <button class="qa" data-act="teacherForm"><span>👨‍🏫</span><b>إضافة معلم</b><small>معلم جديد في المكتب</small></button>
      <button class="qa" data-act="goalForm"><span>🎯</span><b>هدف جديد</b><small>حدّد إنجازًا تسعى إليه</small></button>
    </div>
  </section>
  <div class="two-col">
    <section class="panel"><h2>آخر التسميعات</h2>${recentNotes ? `<ul class="feed">${recentNotes}</ul>` : empty("📚", "لا توجد تسميعات بعد.")}</section>
    <section class="panel"><h2>آخر نتائج الاختبارات</h2>${recentRes ? `<ul class="feed">${recentRes}</ul>` : empty("📝", "لم يدخل أي طالب اختبارًا بعد.")}</section>
  </div>` : ""}
  ${T === "analytics" ? `
  <div class="chart-row">
    <section class="panel chart-panel">
      <div class="ch-head">
        <div><h2>📈 نمو عدد الطلاب — عام ${Y}</h2><p class="muted ch-sub">محور السنة: ١٢ شهرًا · المحور الرأسي: عدد الطلاب</p></div>
        <div class="rq-tabs">${years.map(y => `<button class="rq-tab ${y === Y ? "on" : ""}" data-act="chartYear" data-y="${y}"><span>${y}</span><b>${y === cur ? "الحالي" : "أرشيف"}</b></button>`).join("")}</div>
      </div>
      <div class="ch-kpis">
        <div class="chk-i"><small>إجمالي الطلاب ${live ? "حاليًا" : "نهاية العام"}</small><b>${d.total[last]}</b></div>
        <div class="chk-i"><small>طلاب جدد في ${Y}</small><b>${sumNew}</b></div>
        <div class="chk-i"><small>متوسط الانضمام شهريًا</small><b>${avg}</b></div>
        <div class="chk-i"><small>أفضل شهر</small><b>${best ? MONTHS_AR[bestI] : "—"}</b></div>
      </div>
      <div class="ch-legend"><span class="lg-b">أعمدة: طلاب جدد في الشهر</span><span class="lg-l">خط: إجمالي الطلاب التراكمي</span></div>
      ${chartSVG({ id: "c1", labels: MONTHS_AR, bars: d.new, line: d.total.map((v, i) => (i <= last ? v : null)), upto: last, now: live ? nowM : -1, barName: "طالب جديد", lineName: "طالب", aria: "رسم بياني لعدد الطلاب خلال السنة" })}
      <p class="ch-foot">${live
        ? `🔁 الفترة الحالية: يناير – ديسمبر ${cur}. تُحفظ نسختها في الأرشيف تلقائيًا عند انتهاء العام، ثم يبدأ رسم جديد لعام ${cur + 1} دون أي تدخل.`
        : `🗂️ نسخة محفوظة في الأرشيف لعام ${Y} بعد انتهاء الفترة${arch[Y]?.savedAt ? " (حُفظت في " + fmtDay(arch[Y].savedAt) + ")" : ""}. اختر «${cur}» للعودة إلى الرسم الحالي.`}</p>
    </section>
    <section class="panel">
      <h2>📦 حالة الباقات الشهرية</h2>
      <div class="dn-wrap">${donutSVG([{ n: states.active, cls: "a", l: "نشطة" }, { n: states.expired, cls: "e", l: "منتهية" }, { n: states.none, cls: "n", l: "غير مفعّلة" }])}
        <ul class="dn-leg">
          <li><i class="a"></i>نشطة<b>${states.active}</b></li>
          <li><i class="e"></i>منتهية — تحتاج تجديد<b>${states.expired}</b></li>
          <li><i class="n"></i>بلا باقة / لم تُنشأ<b>${states.none}</b></li>
        </ul></div>
      <button class="btn primary sm grow" style="width:100%" data-act="nav" data-s="students">👨‍🎓 عرض بطاقات الطلاب</button>
    </section>
  
  </div>
  <section class="panel chart-panel">
      <div class="ch-head"><div><h2>🗓️ الحصص والتسميعات — عام ${Y}</h2><p class="muted ch-sub">الأعمدة: حصص تمت · الخط: تسميعات مسجّلة</p></div></div>
      ${chartSVG({ id: "c2", labels: MONTHS_AR, bars: d.sessions, line: d.notes.map((v, i) => (i <= last ? v : null)), upto: last, now: live ? nowM : -1, barName: "حصة", lineName: "تسميع", aria: "رسم بياني للحصص والتسميعات" })}
    </section>` : ""}
  ${T === "finance" ? `
  <section class="panel bud">
    <div class="bud-head"><h2>💰 الميزانية الشهرية — ${esc(monthName)}</h2><button class="btn ghost sm" data-act="budgetForm">⚙️ تعديل الميزانية</button></div>
    <p class="muted rep-sub">الإيراد تقديري ويُحسب من أسعار الباقات التي بدأت حصصها هذا الشهر. الهدف والمصروفات تُدخلهما أنت من زر «تعديل الميزانية».</p>
    <div class="bud-kpis">
      <div class="bk in"><small>الإيراد المتوقع</small><b>${money(rev)}</b><em>${monthPackages(m).length} باقة بدأت هذا الشهر</em></div>
      <div class="bk out"><small>المصروفات</small><b>${money(spend)}</b><em>رواتب ${money(bud.salaries)} · أخرى ${money(bud.other)}</em></div>
      <div class="bk net ${net < 0 ? "neg" : ""}"><small>صافي الشهر</small><b>${net < 0 ? "−" : ""}${money(Math.abs(net))}</b><em>${net >= 0 ? "فائض بعد المصروفات" : "عجز يحتاج مراجعة"}</em></div>
      <div class="bk tg"><small>هدف الإيراد</small><b>${bud.target ? money(bud.target) : "غير محدد"}</b>
        <div class="bar"><i style="width:${pctT}%"></i></div><em>${bud.target ? pctT + "٪ من الهدف" : "حدّد هدفك الشهري"}</em></div>
    </div>
    <div class="bud-cols">
      <div><h3 class="ss-h">توزيع الإيراد حسب الباقة</h3>
        ${planRows ? `<div class="table-wrap"><table class="dtable"><thead><tr><th>الباقة</th><th>العدد</th><th>الإيراد</th></tr></thead><tbody>${planRows}</tbody></table></div>` : empty("🧾", "لا توجد باقات بدأت هذا الشهر.")}</div>
      <div><h3 class="ss-h">الإيراد خلال آخر ٦ أشهر</h3>
        <div class="spark">${spark.map(x => `<div class="sp"><i style="height:${Math.max(4, Math.round(x.v / sMax * 100))}%" title="${esc(money(x.v))}"></i><b>${x.v ? Math.round(x.v / 1000) + "k" : "0"}</b><small>${MONTHS_AR[+x.k.slice(5) - 1]}</small></div>`).join("")}</div>
        <div class="bud-note">🔄 <b>${renewals.length}</b> باقة منتهية بانتظار التجديد — إيراد محتمل <b>${money(renewVal)}</b></div>
        <div class="bud-note">👥 متوسط الإيراد للباقة: <b>${monthPackages(m).length ? money(Math.round(rev / monthPackages(m).length)) : "—"}</b></div></div>
    </div>
  </section>

` : ""}
  ${T === "report" ? `
  <section class="panel">
    <h2>🗂️ تقرير شهر ${esc(monthName)}</h2>
    <p class="muted rep-sub">ملخص ما تم خلال الشهر الحالي مقارنةً بالشهر الماضي.</p>
    <div class="rep-grid">
      ${rep("👨‍🎓", "طلاب جدد", cs.students, ps.students)}${rep("📨", "طلبات انضمام", cs.requests, ps.requests)}${rep("✅", "طلبات مقبولة", cs.accepted, ps.accepted)}
      ${rep("🗓️", "حصص مجدولة", cs.sessions, ps.sessions)}${rep("✔", "حصص تمت", cs.done, ps.done)}${rep("⏱️", "ساعات التدريس", +cs.hours.toFixed(1), +ps.hours.toFixed(1))}
      ${rep("📚", "تسميعات", cs.notes, ps.notes)}${rep("🏆", "محاولات اختبار", cs.exams, ps.exams)}${rep("📰", "منشورات جديدة", cs.posts, ps.posts)}
    </div>
  </section>

` : ""}`;
}

/* ================= أدوات اللوحة الرئيسية ================= */
const MONTHS_AR = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* تخزين اختياري */ } };
/* مفتاح الشهر YYYY-MM من تاريخ أو طابع زمني */
const mk = d => {
  if (!d) return "";
  if (typeof d === "string" && d.length <= 10) return d.slice(0, 7);
  const x = new Date(d);
  return isNaN(x) ? String(d).slice(0, 7) : `${x.getFullYear()}-${pad(x.getMonth() + 1)}`;
};
const delta = (a, b) => { const x = +(a - b).toFixed(1); return `<span class="dl ${x > 0 ? "up" : x < 0 ? "down" : "flat"}">${x > 0 ? "▲" : x < 0 ? "▼" : "■"} ${Math.abs(x)} عن الشهر الماضي</span>`; };
const planPrice = s => Number(s.plan_price_dzd ?? PLAN_BY[s.plan_code]?.price ?? 0) || 0;

/* كل باقة بدأت: نقسّم حصص الطالب إلى مجموعات بحجم باقته، وتُنسب الباقة لشهر أول حصة فيها */
function allPackages() {
  const by = new Map();
  S.sessions.forEach(x => { const k = String(x.student_id); (by.get(k) || by.set(k, []).get(k)).push(x); });
  const out = [];
  S.students.forEach(s => {
    const plan = PLAN_BY[s.plan_code], mine = (by.get(String(s.id)) || []).sort(bySlot);
    if (!plan) return;
    for (let i = 0; i < mine.length; i += plan.sessions) out.push({ s, plan, price: planPrice(s), m: String(mine[i].session_date).slice(0, 7) });
  });
  return out;
}
const monthPackages = m => allPackages().filter(p => p.m === m);

function monthStats(m) {
  const ses = S.sessions.filter(x => String(x.session_date).slice(0, 7) === m), done = ses.filter(x => x.done);
  return {
    students: S.students.filter(s => mk(s.created_at) === m).length,
    requests: S.requests.filter(r => mk(r.created_at) === m).length,
    accepted: S.requests.filter(r => (r.status || "pending") === "accepted" && mk(r.accepted_at || r.created_at) === m).length,
    sessions: ses.length, done: done.length, hours: done.reduce((t, x) => t + (+x.duration || 0), 0) / 60,
    notes: S.notes.filter(n => mk(n.date || n.created_at) === m).length,
    exams: S.results.filter(r => mk(when(r)) === m).length,
    posts: S.posts.filter(p => p.published !== false && mk(p.created_at) === m).length,
    revenue: monthPackages(m).reduce((t, x) => t + x.price, 0)
  };
}

/* بيانات سنة كاملة (١٢ شهرًا) */
function computeYear(y) {
  const Y = String(y), z = () => Array(12).fill(0), nw = z(), sd = z(), nt = z(), ex = z(), rv = z();
  const idx = k => (k && k.slice(0, 4) === Y ? +k.slice(5, 7) - 1 : -1);
  let before = 0;
  S.students.forEach(s => { const k = mk(s.created_at); if (!k) return; if (k.slice(0, 4) < Y) before++; else { const i = idx(k); if (i >= 0) nw[i]++; } });
  S.sessions.forEach(x => { if (!x.done) return; const i = idx(String(x.session_date).slice(0, 7)); if (i >= 0) sd[i]++; });
  S.notes.forEach(n => { const i = idx(mk(n.date || n.created_at)); if (i >= 0) nt[i]++; });
  S.results.forEach(r => { const i = idx(mk(when(r))); if (i >= 0) ex[i]++; });
  allPackages().forEach(p => { const i = idx(p.m); if (i >= 0) rv[i] += p.price; });
  let run = before; const total = nw.map(v => (run += v));
  return { year: +y, new: nw, total, sessions: sd, notes: nt, exams: ex, revenue: rv };
}

/* أرشفة تلقائية: أي سنة انتهت تُحفظ نسختها كما هي، ويبدأ رسم جديد للسنة الحالية */
const ARCH_KEY = "admin-chart-archive";
function rollArchive() {
  const arch = lsGet(ARCH_KEY, {});
  if (!configured || !S.students.length) return arch;
  const cur = new Date().getFullYear();
  const ys = [...S.students.map(s => mk(s.created_at)), ...S.sessions.map(x => String(x.session_date).slice(0, 7))].map(k => +String(k).slice(0, 4)).filter(y => y > 2000 && y <= cur);
  let changed = false;
  for (let y = Math.min(cur, ...ys); y < cur; y++) {
    if (arch[y]) continue;
    const d = computeYear(y);
    if ([d.new, d.sessions, d.notes, d.total].some(a => a.some(Boolean))) { arch[y] = { ...d, savedAt: new Date().toISOString() }; changed = true; }
  }
  if (changed) lsSet(ARCH_KEY, arch);
  return arch;
}

function niceScale(max) {
  const rough = Math.max(max, 1) / 4, mag = Math.pow(10, Math.floor(Math.log10(rough)));
  const step = Math.max(1, [1, 2, 5, 10].map(f => f * mag).find(v => v >= rough) || mag * 10);
  return { step, max: step * 4 };
}
/* رسم بياني مركّب (أعمدة + خط) بأسلوب لوحات الشركات — الشهور من اليمين لليسار */
function chartSVG(o) {
  const W = 760, H = 330, L = 16, R = 46, T = 30, B = 52, iw = W - L - R, ih = H - T - B, step = iw / 12;
  const sc = niceScale(Math.max(0, ...o.bars, ...o.line.filter(v => v != null)));
  const xc = i => W - R - step * (i + .5), yv = v => T + ih - (v / sc.max) * ih;
  let grid = "", cols = "", bars = "", line = "";
  for (let k = 0; k <= 4; k++) { const v = sc.step * k, yy = yv(v); grid += `<line class="c-grid" x1="${L}" x2="${W - R}" y1="${yy}" y2="${yy}"/><text class="c-ytxt" x="${W - R + 8}" y="${yy + 4}">${v}</text>`; }
  for (let i = 0; i < 12; i++) {
    const x = xc(i), on = o.now === i;
    if (on) cols += `<rect class="c-now" x="${x - step / 2 + 2}" y="${T}" width="${step - 4}" height="${ih}" rx="8"/>`;
    cols += `<text class="c-xtxt${on ? " on" : ""}" x="${x}" y="${H - B + 20}" text-anchor="middle">${o.labels[i]}</text>`;
    if (i <= o.upto && o.bars[i] > 0) cols += `<text class="c-xsub" x="${x}" y="${H - B + 37}" text-anchor="middle">+${o.bars[i]}</text>`;
  }
  for (let i = 0; i <= o.upto; i++) {
    const v = o.bars[i]; if (!v) continue;
    const w = Math.min(34, step * .5);
    bars += `<rect class="c-bar" x="${(xc(i) - w / 2).toFixed(1)}" y="${yv(v).toFixed(1)}" width="${w.toFixed(1)}" height="${(T + ih - yv(v)).toFixed(1)}" rx="5" fill="url(#${o.id}b)"><title>${o.labels[i]}: ${v} ${o.barName}</title></rect>`;
  }
  const pts = [];
  for (let i = 0; i <= o.upto; i++) if (o.line[i] != null) pts.push([xc(i), yv(o.line[i]), i]);
  if (pts.length) {
    const dd = pts.map((p, k) => (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1)).join(" ");
    line += `<path d="${dd} L${pts[pts.length - 1][0].toFixed(1)} ${T + ih} L${pts[0][0].toFixed(1)} ${T + ih} Z" fill="url(#${o.id}a)"/><path class="c-line" d="${dd}"/>`;
    line += pts.map(p => `<circle class="c-dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="4.5"><title>${o.labels[p[2]]}: ${o.line[p[2]]} ${o.lineName}</title></circle><text class="c-val" x="${p[0].toFixed(1)}" y="${(p[1] - 11).toFixed(1)}" text-anchor="middle">${o.line[p[2]]}</text>`).join("");
  }
  return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.aria)}">
    <defs><linearGradient id="${o.id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--gold2)"/><stop offset="1" style="stop-color:var(--gold)"/></linearGradient>
    <linearGradient id="${o.id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--g3);stop-opacity:.28"/><stop offset="1" style="stop-color:var(--g3);stop-opacity:0"/></linearGradient></defs>
    ${grid}${cols}${bars}${line}</svg>`;
}
function donutSVG(parts) {
  const tot = parts.reduce((t, p) => t + p.n, 0), C = 2 * Math.PI * 52;
  let off = 0;
  const arcs = tot ? parts.filter(p => p.n).map(p => { const len = p.n / tot * C, s = `<circle class="dn ${p.cls}" cx="70" cy="70" r="52" stroke-dasharray="${len.toFixed(2)} ${(C - len).toFixed(2)}" stroke-dashoffset="${(-off).toFixed(2)}"><title>${p.l}: ${p.n}</title></circle>`; off += len; return s; }).join("") : "";
  return `<svg class="donut" viewBox="0 0 140 140" role="img" aria-label="حالة الباقات"><circle class="dn-bg" cx="70" cy="70" r="52"/><g transform="rotate(-90 70 70)">${arcs}</g><text x="70" y="70" text-anchor="middle" class="dn-n">${tot}</text><text x="70" y="90" text-anchor="middle" class="dn-l">طالب</text></svg>`;
}

/* ---- الميزانية الشهرية (تُحفظ على هذا الجهاز) ---- */
const BUD_KEY = "admin-budget";
const budget = () => { const b = lsGet(BUD_KEY, {}); return { target: +b.target || 0, salaries: +b.salaries || 0, other: +b.other || 0 }; };
function budgetForm() {
  const b = budget();
  openModal(`${mhead("💰 تعديل الميزانية الشهرية")}
  <p class="muted">تُطبَّق هذه القيم على كل شهر، وتظهر في صفحة لوحة التحكم مع الإيراد المتوقع من الباقات.</p>
  <div class="form-grid">
    <div class="field full"><label>هدف الإيراد الشهري (دج)</label><input id="bd-t" class="input" type="number" min="0" inputmode="numeric" value="${esc(b.target || "")}"></div>
    <div class="field"><label>رواتب المعلمين شهريًا (دج)</label><input id="bd-s" class="input" type="number" min="0" inputmode="numeric" value="${esc(b.salaries || "")}"></div>
    <div class="field"><label>مصروفات أخرى شهريًا (دج)</label><input id="bd-o" class="input" type="number" min="0" inputmode="numeric" value="${esc(b.other || "")}"><small class="muted">إيجار، اشتراكات، تسويق…</small></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="saveBudget">✔ حفظ الميزانية</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
}
function saveBudget() {
  lsSet(BUD_KEY, { target: Math.max(0, +val("bd-t") || 0), salaries: Math.max(0, +val("bd-s") || 0), other: Math.max(0, +val("bd-o") || 0) });
  closeModal(); render(); toast("تم حفظ الميزانية الشهرية", "success");
}

/* ================= طلبات الانضمام ================= */
// الباقات (نفس القيم الموجودة في موقع التسجيل وجدول join_plans)
const PLANS = [
  { code: "A-I-4", age: "adult", fmt: "individual", title: "تلقين + حفظ", sessions: 4, price: 2000 },
  { code: "A-I-8", age: "adult", fmt: "individual", title: "تلقين + حفظ", sessions: 8, price: 2800 },
  { code: "A-I-8M", age: "adult", fmt: "individual", title: "تلقين وحفظ فردي + أحكام جماعي (4 تلقين وحفظ فردي + 4 أحكام جماعي)", sessions: 8, price: 3500 },
  { code: "A-G-4H", age: "adult", fmt: "group", title: "تلقين وحفظ", sessions: 4, price: 1000 },
  { code: "A-G-4A", age: "adult", fmt: "group", title: "أحكام", sessions: 4, price: 2000 },
  { code: "A-G-8M", age: "adult", fmt: "group", title: "حفظ + أحكام (4 حفظ + 4 أحكام)", sessions: 8, price: 3000 },
  { code: "A-G-TJ", age: "adult", fmt: "group", title: "دروس أحكام التجويد (برنامج كامل)", sessions: 4, price: 2000 },
  { code: "K-I-4", age: "child", fmt: "individual", title: "تلقين وحفظ", sessions: 4, price: 2000 },
  { code: "K-I-8", age: "child", fmt: "individual", title: "تلقين وحفظ", sessions: 8, price: 3000 },
  { code: "K-G-4", age: "child", fmt: "group", title: "تلقين وحفظ", sessions: 4, price: 1000 },
  { code: "K-G-8", age: "child", fmt: "group", title: "تلقين وحفظ", sessions: 8, price: 2000 }
];
const PLAN_BY = Object.fromEntries(PLANS.map(p => [p.code, p]));
const AGE_AR = { adult: "كبار", child: "صغار" }, FMT_AR = { individual: "فردي", group: "جماعي" };
const planLabel = p => `${AGE_AR[p.age]} · ${FMT_AR[p.fmt]} — ${p.title}`;
const planFields = p => p
  ? { plan_code: p.code, plan_title: p.title, plan_price_dzd: p.price, age_group: p.age, class_format: p.fmt, sessions_per_month: p.sessions }
  : { plan_code: null, plan_title: null, plan_price_dzd: null, age_group: null, class_format: null, sessions_per_month: null };
const money = n => Number(n).toLocaleString("en-US") + " دج";
const DAY_CODE = { sun: "الأحد", mon: "الاثنين", tue: "الثلاثاء", wed: "الأربعاء", thu: "الخميس", fri: "الجمعة", sat: "السبت" };
const reqDays = r => (Array.isArray(r.preferred_days) ? r.preferred_days : String(r.preferred_days || "").replace(/[{}"]/g, "").split(","))
  .map(x => String(x).trim()).filter(Boolean).map(x => DAY_CODE[x] || x);
const COUNTRIES = { 213: "الجزائر", 212: "المغرب", 216: "تونس", 218: "ليبيا", 222: "موريتانيا", 20: "مصر", 966: "السعودية", 971: "الإمارات", 974: "قطر", 965: "الكويت", 33: "فرنسا", 34: "إسبانيا", 39: "إيطاليا", 49: "ألمانيا", 44: "بريطانيا", 1: "أمريكا / كندا", 90: "تركيا" };
function countryOf(w) {
  const d = String(w || "").replace(/\D/g, "");
  for (const n of [3, 2, 1]) if (COUNTRIES[d.slice(0, n)]) return COUNTRIES[d.slice(0, n)];
  return "—";
}
const STATUS_AR = { pending: "قيد المراجعة", accepted: "مقبول", rejected: "مرفوض" };
const GENDER_AR = { male: "ذكر", female: "أنثى" };
const gTag = g => (g ? tag((g === "female" ? "👩 " : "👨 ") + esc(GENDER_AR[g] || g), g === "female" ? "info" : "ok2") : "");

/* يحسب مواعيد باقة الطلب مع معلم معيّن؛ يعيد القائمة (قد تكون أقل من المطلوب إن لم تتوفر مواعيد) */
function planDates(r, t, opts = {}) {
  const days = reqDays(r), plan = opts.plan || PLAN_BY[r.plan_code], count = plan ? plan.sessions : 4;
  const st = toMin(String(r.preferred_time || "").slice(0, 5)), duration = Number(r.duration_minutes || 45);
  const dates = [];
  if (st == null || !days.length || !t) return dates;
  if (!opts.force) { // المعلم المتاح: يعمل في كل الأيام المختارة وضمن ساعات عمله
    const wd = t.work_days || [], ws = toMin(t.work_start), we = toMin(t.work_end);
    if (!days.every(d => wd.includes(d))) return dates;
    if ((ws != null && st < ws) || (we != null && st + duration > we)) return dates;
  }
  const d = new Date(); d.setDate(d.getDate() + 1);
  for (let i = 0; i < 180 && dates.length < count; i++, d.setDate(d.getDate() + 1)) {
    const ds = ymd(d);
    if (!days.includes(daysForDate(ds))) continue;
    const conflict = S.sessions.some(s => s.session_date === ds && !s.done && overlaps(st, duration, toMin(s.start_time), Number(s.duration || 45)) &&
      (s.teacher_id == t.id || (r.student_id && String(s.student_id) === String(r.student_id))));
    if (!conflict) dates.push(ds);
  }
  return dates;
}
function matchingTeachers(r) {
  const count = PLAN_BY[r.plan_code]?.sessions || 4;
  return S.teachers.filter(t => (!t.status || t.status === "active") && planDates(r, t).length >= count);
}

function requests() {
  const f = S.f.rqs || "";
  const stOf = r => r.status || "pending";
  const cnt = k => S.requests.filter(r => stOf(r) === k).length;
  const list = S.requests.filter(r => !f || stOf(r) === f);
  const STATUS_CLS = { pending: "warn", accepted: "ok", rejected: "bad" };
  const STATUS_IC = { pending: "⏳", accepted: "✔", rejected: "✖" };
  const planOpts = `<option value="">— اختر الباقة —</option>` + ["adult", "child"].map(g => `<optgroup label="${AGE_AR[g]}">${PLANS.filter(x => x.age === g).map(x => `<option value="${x.code}">${esc(FMT_AR[x.fmt] + " — " + x.title + " — " + x.sessions + " حصص — " + money(x.price))}</option>`).join("")}</optgroup>`).join("");
  const everyone = S.teachers.filter(t => !t.status || t.status === "active");

  const cards = list.map(r => {
    const st = stOf(r), plan = PLAN_BY[r.plan_code];
    const candidates = st === "rejected" ? [] : matchingTeachers(r);
    const assigned = teacherName(r.assigned_teacher_id);
    const time = String(r.preferred_time || "").slice(0, 5);
    const days = reqDays(r);
    const canCreate = !r.sessions_created && st !== "rejected";

    const planBlock = (plan
      ? `<div class="rq-plan-title rq-clamp" title="${esc(planLabel(plan))}">${esc(planLabel(plan))}</div>
         <div class="rq-chips"><span class="rq-chip">🗓️ ${plan.sessions} حصص شهريًا</span><span class="rq-chip gold">💰 ${money(plan.price)}</span></div>`
      : `${tag("لم يحدد الطالب باقة", "warn")}<select class="select" id="reqplan-${esc(r.id)}">${planOpts}</select>`) +
      (r.sessions_created ? `<div class="rq-done">${tag("✔ تم إنشاء الحصص" + (assigned ? " مع " + esc(assigned) : ""), "ok")}</div>`
        : canCreate ? `<button class="btn gold sm rq-create" data-act="createPlan" data-id="${esc(r.id)}">🗓️ إنشاء ${plan ? plan.sessions + " حصص" : "الباقة"} على الجدول</button>` : "");

    const teacherBlock = r.sessions_created ? `<div class="rq-teacher-name">${esc(assigned || "—")}</div>`
      : st === "rejected" ? `<div class="rq-teacher-name">—</div>`
      : candidates.length ? `<div class="cands">${candidates.map(t => tag(esc(t.full_name), "ok")).join(" ")}</div>
          <select class="select" id="candidate-${esc(r.id)}">${candidates.map(t => `<option value="${esc(t.id)}" ${t.id == r.assigned_teacher_id ? "selected" : ""}>${esc(t.full_name)}</option>`).join("")}</select>`
      : `${tag("لا يوجد معلم متفرغ في كل هذه الأيام والوقت", "bad")}${everyone.length ? `<select class="select" id="candidate-${esc(r.id)}"><option value="">— اختر معلمًا يدويًا —</option>${everyone.map(t => `<option value="${esc(t.id)}">${esc(t.full_name)}</option>`).join("")}</select>` : ""}`;

    return `<article class="rq st-${st}">
      <header class="rq-head">
        <div class="avatar lg">${ini(r.full_name)}</div>
        <div class="rq-who"><h3 class="rq-name rq-clamp" title="${esc(r.full_name || "")}">${esc(r.full_name || "—")}</h3><small class="muted">قُدِّم في ${fmtDay(r.created_at)}</small>${r.gender ? `<div class="rq-g">${gTag(r.gender)}</div>` : ""}</div>
        ${tag(STATUS_IC[st] + " " + STATUS_AR[st], STATUS_CLS[st])}
      </header>
      <div class="rq-info">
        <div class="rq-box"><span class="rq-lbl">📱 الواتساب</span><a class="wa" href="${waLink(r.whatsapp)}" target="_blank" rel="noopener" dir="ltr">${esc(r.whatsapp || "—")}</a><small class="muted">${esc(countryOf(r.whatsapp))}</small></div>
        <div class="rq-box"><span class="rq-lbl">🕒 الوقت المفضل</span><b>${esc(fmtTime(r.preferred_time))}</b>${time ? `<small class="muted" dir="ltr">${esc(time)}</small>` : ""}</div>
      </div>
      <div class="rq-sec"><span class="rq-lbl">📅 الأيام المفضلة</span>
        <div class="rq-chips">${days.length ? days.map(d => `<span class="rq-chip day">${esc(d)}</span>`).join("") : `<span class="muted">—</span>`}</div></div>
      <div class="rq-sec"><span class="rq-lbl">📦 الباقة</span>${planBlock}</div>
      <div class="rq-sec"><span class="rq-lbl">👨‍🏫 المعلمون المتاحون</span>${teacherBlock}</div>
      <footer class="rq-foot">
        <label class="rq-lbl" for="rst-${esc(r.id)}">حالة الطلب</label>
        <select class="select" id="rst-${esc(r.id)}" data-rst="${esc(r.id)}">${Object.entries(STATUS_AR).map(([k, v]) => `<option value="${k}" ${k === st ? "selected" : ""}>${v}</option>`).join("")}</select>
        <button class="btn danger sm" data-act="requestDel" data-id="${esc(r.id)}">🗑️ حذف</button>
      </footer>
    </article>`;
  }).join("");

  const tab = (k, label, n) => `<button class="rq-tab ${f === k ? "on" : ""}" data-act="rqFilter" data-v="${k}"><span>${label}</span><b>${n}</b></button>`;
  $("content").innerHTML = `<section class="panel">
    <div class="rq-bar">
      <div class="rq-tabs">${tab("", "كل الطلبات", S.requests.length)}${tab("pending", "قيد المراجعة", cnt("pending"))}${tab("accepted", "مقبول", cnt("accepted"))}${tab("rejected", "مرفوض", cnt("rejected"))}</div>
      <button class="btn ghost sm" data-act="refresh">🔄 تحديث الطلبات</button>
    </div>
    <p class="rq-note" dir="ltr" style="text-align:left">🔎 ${esc(S.who || "—")} · loaded requests: ${S.requests.length}</p>
    <p class="rq-note">المعلمون المعروضون هم من يعملون في كل الأيام والوقت الذي اختاره الطالب دون تعارض مع حصصهم. اختر المعلم الافتراضي ثم اضغط «إنشاء» بجانب الباقة؛ ستفتح نافذة فيها صندوق لكل حصة (التاريخ، الوقت، المدة، المعلم) تعدّله بنفسك ثم تُضاف الحصص في الجدول باسم الطالب. عند اختيار «مقبول» يُضاف الطالب إلى قسم الطلاب مع باقته.</p>
    ${(S.loadErr || []).length ? `<div class="notice" style="background:#fff0ee;color:#a52b20;border-color:#e8b4ae" dir="ltr">⚠ ${S.loadErr.map(esc).join("<br>⚠ ")}</div>` : ""}
    ${cards ? `<div class="rq-grid">${cards}</div>` : empty("📨", "لا توجد طلبات.")}</section>`;
}
function daysForDate(date) { const d = new Date(String(date).slice(0, 10) + "T12:00:00"); return ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"][d.getDay()]; }
function overlaps(a, ad, b, bd) { return b != null && a < b + bd && b < a + ad; }

/* حساب دخول الطالب: يجب أن تطابق هذه القيم ما في js/auth.js الخاص بتطبيق الطالب تمامًا */
const AUTH_SECRET = "talawa-2026";
const studentEmail = code => `student-${code}@example.com`;
const studentPassword = code => `Tl#${code}#${AUTH_SECRET}`;

/* ينشئ مستخدمًا في Supabase Auth بكود فريد (عبر REST مباشرة حتى لا تتأثر جلسة الإدارة) */
async function createStudentAuth(req, wanted) {
  const url = supabase.supabaseUrl, key = supabase.supabaseKey;
  if (!url || !key) return { error: { message: "تعذّر قراءة إعدادات Supabase من supabase.js" } };
  const used = new Set(S.students.map(x => String(x.code)));
  const taken = { error: { message: "هذا الكود مستخدم مسبقًا، اختر كودًا آخر." } };
  if (wanted && used.has(String(wanted))) return taken;
  for (let i = 0; i < (wanted ? 1 : 30); i++) {
    const code = wanted ? String(wanted) : String(Math.floor(1000 + Math.random() * 9000));
    if (!wanted && used.has(code)) continue;
    const res = await fetch(url.replace(/\/$/, "") + "/auth/v1/signup", {
      method: "POST",
      headers: { apikey: key, "Content-Type": "application/json" },
      body: JSON.stringify({ email: studentEmail(code), password: studentPassword(code), data: { full_name: req.full_name, whatsapp: req.whatsapp, code } })
    });
    const j = await res.json().catch(() => ({}));
    const msg = j.msg || j.message || j.error_description || j.error || "";
    if (!res.ok) {
      if (/already|registered|exists/i.test(msg)) { if (wanted) return taken; used.add(code); continue; }
      return { error: { message: "تعذّر إنشاء حساب دخول الطالب: " + (msg || "HTTP " + res.status) } };
    }
    const user = j.user || (j.id ? j : null);
    if (!user?.id || (Array.isArray(user.identities) && user.identities.length === 0)) { if (wanted) return taken; used.add(code); continue; }
    return { id: user.id, code };
  }
  return { error: { message: "تعذّر توليد كود فريد للطالب، حاول مرة أخرى." } };
}

/* ينشئ سجل الطالب (أو يعيد الموجود بنفس الواتساب) ويثبّت عليه الباقة */
async function ensureStudent(req, wantedCode) {
  const plan = planFields(PLAN_BY[req.plan_code]);
  let sid = req.student_id || S.students.find(s => s.whatsapp === req.whatsapp)?.id;
  if (sid) {
    const u = await supabase.from("students").update({ ...plan, ...(req.gender ? { gender: req.gender } : {}) }).eq("id", sid);
    return u.error ? { error: u.error } : { id: sid, code: S.students.find(x => x.id == sid)?.code };
  }
  // طالب جديد: حساب دخول (Auth) بكود فريد ثم سجله في جدول students بنفس الرقم
  const auth = await createStudentAuth(req, wantedCode);
  if (auth.error) return { error: auth.error };
  const row = { id: auth.id, full_name: req.full_name, whatsapp: req.whatsapp, code: auth.code, gender: req.gender || null, ...plan };
  let ins = await supabase.from("students").insert(row);
  if (ins.error && ins.error.code === "23505") ins = await supabase.from("students").update(row).eq("id", auth.id); // أنشأه Trigger مسبقًا
  if (ins.error) return { error: { message: ins.error.message + " (أُنشئ حساب الدخول بكود " + auth.code + " لكن تعذّر حفظ سجل الطالب)" } };
  return { id: auth.id, code: auth.code };
}

/* ===== كود دخول يدوي ===== */
const needsCode = req => !req.student_id && !S.students.find(s => s.whatsapp === req.whatsapp);
const codeOk = c => /^\d{4,8}$/.test(c);
function freeCode() {
  const used = new Set(S.students.map(x => String(x.code)));
  let c; do { c = String(Math.floor(1000 + Math.random() * 9000)); } while (used.has(c));
  return c;
}
/* نافذة صغيرة: المدير يكتب كود الطالب بنفسه (أو يقترح كودًا) — تُرجع الكود أو null عند الإلغاء */
function askStudentCode(name) {
  return new Promise(resolve => {
    const ov = document.createElement("div"); ov.className = "code-ov";
    ov.innerHTML = `<div class="code-card" role="dialog" aria-modal="true" aria-label="كود الطالب">
      <div class="code-ic">🔑</div><h3>إنشاء كود دخول الطالب</h3>
      <p>اكتب الكود الذي سيدخل به «${esc(name || "الطالب")}» إلى التطبيق (من ٤ إلى ٨ أرقام). يجب ألا يتكرر مع طالب آخر.</p>
      <div class="code-row"><input id="cc-in" class="input code-in" dir="ltr" inputmode="numeric" maxlength="8" placeholder="مثال: 4821" autocomplete="off"><button type="button" class="btn ghost sm" id="cc-gen">🎲 اقتراح</button></div>
      <small id="cc-err" class="cc-err" role="alert"></small>
      <div class="form-actions"><button type="button" class="btn primary grow" id="cc-ok">✔ تأكيد وقبول الطلب</button><button type="button" class="btn ghost" id="cc-no">إلغاء</button></div></div>`;
    document.body.appendChild(ov);
    const inp = ov.querySelector("#cc-in"), err = ov.querySelector("#cc-err");
    const close = v => { document.removeEventListener("keydown", onKey, true); ov.remove(); resolve(v); };
    const onKey = e => { if (e.key === "Escape") { e.stopPropagation(); close(null); } if (e.key === "Enter") { e.preventDefault(); ok(); } };
    const ok = () => {
      const c = inp.value.trim();
      if (!codeOk(c)) { err.textContent = "الكود يجب أن يكون أرقامًا فقط (٤ إلى ٨ خانات)."; return inp.focus(); }
      if (S.students.some(x => String(x.code) === c)) { err.textContent = "هذا الكود مستخدم مع طالب آخر، اختر غيره."; return inp.focus(); }
      close(c);
    };
    ov.querySelector("#cc-gen").onclick = () => { inp.value = freeCode(); err.textContent = ""; };
    ov.querySelector("#cc-ok").onclick = ok; ov.querySelector("#cc-no").onclick = () => close(null);
    ov.addEventListener("mousedown", e => { if (e.target === ov) close(null); });
    document.addEventListener("keydown", onKey, true);
    setTimeout(() => inp.focus(), 30);
  });
}
async function acceptCore(req, extra = {}, wantedCode) {
  const s = await ensureStudent(req, wantedCode);
  if (s.error) return { error: "تعذّر إضافة الطالب: " + s.error.message };
  const upd = await supabase.from("student_join_requests")
    .update({ status: "accepted", student_id: s.id, accepted_at: new Date().toISOString(), ...extra })
    .eq("id", req.id).select("id,status").maybeSingle();
  if (upd.error) return { error: "تم إضافة/تحديث سجل الطالب لكن تعذّر تحديث حالة الطلب: " + upd.error.message };
  if (!upd.data) return { error: "تم تجهيز سجل الطالب لكن حالة الطلب لم تتغير. تحقق من صلاحيات UPDATE وSELECT على student_join_requests (RLS) في Supabase." };
  return { id: s.id, code: s.code };
}
async function setRequestStatus(sel) {
  const req = S.requests.find(x => String(x.id) === String(sel.dataset.rst));
  if (!req) return;
  const to = sel.value, from = req.status || "pending";
  if (to === from) return;
  sel.disabled = true;
  try {
    if (!configured) {
      sel.value = from; sel.disabled = false;
      return alertBox("warning", "قاعدة Supabase غير مضبوطة؛ لم يتم تغيير الحالة الحقيقية.");
    }
    if (to === "rejected" && !await confirmBox("هل تريد رفض طلب الانضمام؟", { title: "رفض الطلب", confirmText: "نعم، ارفض", danger: true })) {
      sel.value = from; sel.disabled = false; return;
    }
    let err = null, newCode = null;
    if (to === "accepted") {
      const teacherId = $("candidate-" + req.id)?.value;
      let manual = null;
      if (needsCode(req)) {
        manual = await askStudentCode(req.full_name);
        if (!manual) { sel.value = from; sel.disabled = false; return; }
      }
      const r = await acceptCore(req, teacherId ? { assigned_teacher_id: teacherId } : {}, manual);
      err = r.error;
      if (!err) newCode = r.code;
    } else {
      const r = await supabase.from("student_join_requests")
        .update({ status: to }).eq("id", req.id).select("id,status").maybeSingle();
      err = r.error?.message || (!r.data ? "لم تتغير الحالة. تحقق من سياسة UPDATE/SELECT لجدول student_join_requests في Supabase (RLS)." : null);
    }
    if (err) {
      sel.value = from; sel.disabled = false;
      return alertBox("error", err, { title: "تعذّر تحديث حالة الطلب" });
    }
    await load(); render();
    if (to === "accepted" && newCode) dialog({ type: "success", title: "تم قبول الطلب", message: `أُضيف «${req.full_name}» إلى قسم الطلاب. كود دخوله:`, html: `<div class="code-reveal" dir="ltr">${esc(newCode)}</div>` });
    else toast(to === "accepted" ? "تم قبول الطلب وإضافة الطالب إلى قسم الطلاب" : to === "rejected" ? "تم رفض الطلب" : "أُعيد الطلب لقيد المراجعة", "success");
  } catch (e) {
    sel.value = from; sel.disabled = false;
    alertBox("error", e?.message || "حدث خطأ غير متوقع أثناء تحديث حالة الطلب.");
  }
}
async function requestDel(btn) {
  const req = S.requests.find(x => x.id == btn.dataset.id); if (!req) return;
  const extra = req.student_id ? "\nلن يُحذف الطالب ولا حصصه، سيُحذف الطلب فقط." : "";
  if (!await confirmBox(`هل تريد حذف طلب «${req.full_name || ""}» نهائيًا؟${extra}`, { title: "حذف الطلب", confirmText: "نعم، احذف", danger: true })) return;
  if (!configured) return alertBox("warning", "قاعدة Supabase غير مضبوطة؛ لم يتم حذف أي طلب حقيقي.");
  const done = busy(btn, "جاري الحذف...");
  try {
    const r = await supabase.from("student_join_requests").delete().eq("id", req.id).select("id");
    done();
    if (r.error) return alertBox("error", `تعذّر حذف الطلب: ${r.error.message}`);
    if (!(r.data || []).length) return alertBox("error", "لم يُحذف الطلب. تحقق من صلاحية DELETE وسياسة SELECT على student_join_requests في Supabase (RLS)، أو تأكد أن الطلب ما زال موجودًا.");
    await load(); render(); toast("تم حذف الطلب", "success");
  } catch (e) {
    done();
    alertBox("error", e?.message || "حدث خطأ غير متوقع أثناء حذف الطلب.");
  }
}
/* ===== مخطط الحصص: صندوق مستقل لكل حصة (التاريخ، الوقت، المدة، المعلم) والمدير هو من يتحكم في كل حصة ===== */
const checkedDays = p => [...document.querySelectorAll(`input[name="${p}d"]:checked`)].map(x => x.value);
function teacherFits(t, day, time, duration) {
  const wd = t.work_days || [], ws = toMin(t.work_start), we = toMin(t.work_end), st = toMin(time);
  if (wd.length && !wd.includes(day)) return false;
  if (st != null && ((ws != null && st < ws) || (we != null && st + duration > we))) return false;
  return true;
}
let pkgStudentId = null, planCtx = null;
const SESS_KINDS = ["تلقين", "حفظ", "تلقين وحفظ", "أحكام", "مراجعة", "تسميع", "اختبار"];
const KIND_ICON = { "تلقين": "🎙️", "حفظ": "📖", "تلقين وحفظ": "📿", "أحكام": "📜", "مراجعة": "🔁", "تسميع": "🎧", "اختبار": "📝" };
/* اختيار نوع الحصة بأزرار أنيقة + خانة لكتابة عنوان آخر */
const kindPicker = (id, value) => `<div class="kind-pick"><div class="kind-chips">${SESS_KINDS.map(k => `<button type="button" class="kind-chip ${k === value ? "on" : ""}" data-act="pickKind" data-i="${id}" data-v="${k}"><span>${KIND_ICON[k]}</span>${k}</button>`).join("")}</div><input id="${id}" data-kind="1" class="input" placeholder="أو اكتب عنوانًا آخر للحصة" value="${esc(value || "")}"></div>`;
/* عنوان مقترح للحصة حسب الباقة؛ في الباقات المختلطة اليوم الأول للحفظ واليوم الثاني للأحكام */
function defaultTitle(plan, k) {
  const mixed = { "A-I-8M": ["تلقين وحفظ", "أحكام"], "A-G-8M": ["حفظ", "أحكام"] }[plan.code];
  if (mixed) return mixed[k % 2];
  return plan.code === "A-G-4A" || plan.code === "A-G-TJ" ? "أحكام" : "تلقين وحفظ";
}
/* يحفظ الحصص مع عناوينها؛ إن لم يوجد عمود title بعد في Supabase تُحفظ بدونه ويُنبَّه المدير */
async function insertSessionRows(rows, studentId) {
  const mk = withTitle => rows.map(r => ({ student_id: studentId, teacher_id: r.teacherId, session_date: r.date, start_time: r.time, duration: r.duration, done: false, ...(withTitle ? { title: r.title } : {}) }));
  let r = await supabase.from("sessions").insert(mk(true));
  if (r.error && /title|column|schema/i.test(r.error.message || "")) {
    r = await supabase.from("sessions").insert(mk(false));
    if (!r.error) r.noTitle = true;
  }
  return r;
}
const NO_TITLE_MSG = "أُنشئت الحصص لكن لم تُحفظ عناوينها لأن عمود title غير موجود في جدول sessions. شغّل هذا في Supabase (SQL Editor) مرة واحدة:\nalter table sessions add column if not exists title text;\nnotify pgrst, 'reload schema';\nثم أنشئ الباقات القادمة وستُحفظ عناوينها.";
const sbPlan = p => (p === "pk" ? PLAN_BY[val("pk-plan")] : planCtx?.plan);
const sbStudent = p => (p === "pk" ? pkgStudentId : planCtx?.req?.student_id);
/* يولّد مواعيد مقترحة (يتجاوز التعارض مع حصص أخرى) ويوزّع الحصص بالتساوي على الأيام المختارة */
function slotDates(slots, duration, from, count, studentId) {
  const out = [];
  if (!count || !slots.length || !from || slots.some(x => x.st == null)) return out;
  const per = Math.ceil(count / slots.length);
  for (const sl of slots) {
    const d = new Date(from + "T12:00:00"); let n = 0;
    for (let k = 0; k < 400 && n < per; k++, d.setDate(d.getDate() + 1)) {
      const ds = ymd(d);
      if (daysForDate(ds) !== sl.day) continue;
      const clash = S.sessions.some(x => x.session_date === ds && !x.done && overlaps(sl.st, duration, toMin(x.start_time), Number(x.duration || 45)) &&
        ((sl.teacherId && x.teacher_id == sl.teacherId) || (studentId && String(x.student_id) === String(studentId))));
      if (!clash) { out.push({ date: ds, slot: sl }); n++; }
    }
  }
  out.sort((a, b) => a.date.localeCompare(b.date) || a.slot.st - b.slot.st);
  return out.slice(0, count);
}
/* لوحة التوزيع التلقائي (اختيارية): أيام + وقت + معلم + مدة + تاريخ البدء، ثم زر يملأ صناديق الحصص ليعدّلها المدير */
function sbAutoPanel(p, o) {
  const teachers = S.teachers.filter(t => !t.status || t.status === "active");
  return `<div class="field full" style="border:1px dashed var(--line);border-radius:14px;padding:12px">
    <label>⚙️ توزيع تلقائي (اختياري — ثم عدّل كل حصة بنفسك)</label>
    <div class="form-grid">${PKG_DAYS.map(d => `<label class="field"><span><input type="checkbox" name="${p}d" value="${d}" ${o.days.includes(d) ? "checked" : ""}> ${d}</span></label>`).join("")}</div>
    <div class="form-grid" style="margin-top:8px">
      <div class="field"><label>المعلم</label><select id="${p}-th" class="select"><option value="">— اختر المعلم —</option>${teachers.map(t => `<option value="${esc(t.id)}" ${String(t.id) === String(o.teacher) ? "selected" : ""}>${esc(t.full_name)}</option>`).join("")}</select></div>
      <div class="field"><label>وقت البدء</label><input id="${p}-tm" class="input" type="time" dir="ltr" value="${esc(o.time)}"></div>
      <div class="field"><label>المدة (دقيقة)</label><input id="${p}-du" class="input" type="number" min="15" max="180" step="5" value="${esc(o.duration)}"></div>
      <div class="field"><label>تبدأ من تاريخ</label><input id="${p}-sd" class="input" type="date" dir="ltr" value="${shiftDay(todayStr(), 1)}"></div>
    </div>
    <button type="button" class="btn ghost sm" data-act="sbAuto" data-p="${p}" style="margin-top:8px">🔄 توزيع الحصص تلقائيًا</button>
  </div>`;
}
function sbAuto(p) {
  const plan = sbPlan(p), box = $(p + "-boxes"); if (!box) return;
  if (!plan) { box.innerHTML = `<small class="muted">اختر الباقة أولًا لتظهر صناديق الحصص.</small>`; $(p + "-pv").textContent = ""; return; }
  const days = checkedDays(p), time = val(p + "-tm"), duration = Number(val(p + "-du")) || 45, teacher = val(p + "-th");
  const slots = days.map(day => ({ day, teacherId: teacher, time, st: toMin(time) }));
  const dates = slotDates(slots, duration, val(p + "-sd"), plan.sessions, sbStudent(p));
  const teachers = S.teachers.filter(t => !t.status || t.status === "active");
  const titles = Array.from({ length: plan.sessions }, (_, i) => {
    const k = dates[i] ? slots.indexOf(dates[i].slot) : (i < plan.sessions / 2 ? 0 : 1);
    return defaultTitle(plan, k);
  });
  box.innerHTML = `<div style="display:grid;gap:12px">` + Array.from({ length: plan.sessions }, (_, i) => `
    <div style="border:1px solid var(--line);border-radius:14px;padding:12px;background:#fff">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><b>🗓️ الحصة ${i + 1} من ${plan.sessions} <span id="${p}-b-${i}" class="tag info"></span></b><span id="${p}-w-${i}" class="muted"></span></div>
      <div class="form-grid" style="margin-top:8px">
        <div class="field full"><label>عنوان الحصة</label>${kindPicker(`${p}-k-${i}`, titles[i])}</div>
        <div class="field"><label>التاريخ</label><input id="${p}-d-${i}" class="input" type="date" dir="ltr" value="${esc(dates[i]?.date || "")}"></div>
        <div class="field"><label>وقت البدء</label><input id="${p}-t-${i}" class="input" type="time" dir="ltr" value="${esc(time)}"></div>
        <div class="field"><label>المدة (دقيقة)</label><input id="${p}-u-${i}" class="input" type="number" min="15" max="180" step="5" value="${esc(duration)}"></div>
        <div class="field"><label>المعلم</label><select id="${p}-h-${i}" class="select"><option value="">— اختر المعلم —</option>${teachers.map(t => `<option value="${esc(t.id)}" ${String(t.id) === String(teacher) ? "selected" : ""}>${esc(t.full_name)}</option>`).join("")}</select></div>
      </div>
      <small id="${p}-m-${i}" style="display:block;margin-top:6px"></small>
    </div>`).join("") + `</div>`;
  sbCheck(p);
}
function sbRead(p) {
  const plan = sbPlan(p), n = plan ? plan.sessions : 0;
  return Array.from({ length: n }, (_, i) => { const time = val(`${p}-t-${i}`); return { title: val(`${p}-k-${i}`), date: val(`${p}-d-${i}`), time, st: toMin(time), duration: Number(val(`${p}-u-${i}`)) || 0, teacherId: val(`${p}-h-${i}`) }; });
}
function sbCheck(p) {
  const rows = sbRead(p), sid = sbStudent(p); let bad = 0, miss = 0, warn = 0;
  rows.forEach((r, i) => {
    const w = $(`${p}-w-${i}`), m = $(`${p}-m-${i}`); if (!w || !m) return;
    const bd = $(`${p}-b-${i}`); if (bd) bd.textContent = r.title || "بدون عنوان";
    w.textContent = r.date ? "يوم " + daysForDate(r.date) + " · " + fmtTime(r.time) : "";
    const msgs = [];
    if (!r.title || !r.date || r.st == null || !r.duration || !r.teacherId) { miss++; msgs.push("أكمل بيانات هذه الحصة (العنوان، التاريخ، الوقت، المدة، المعلم).") }
    else {
      const ext = S.sessions.find(x => x.session_date === r.date && !x.done && overlaps(r.st, r.duration, toMin(x.start_time), Number(x.duration || 45)) &&
        (x.teacher_id == r.teacherId || (sid && String(x.student_id) === String(sid))));
      if (ext) { bad++; msgs.push(`⛔ تعارض مع حصة ${esc(sName(ext.student_id))} (${esc(timeRange(ext))}) لنفس المعلم أو الطالب.`); }
      const inner = rows.findIndex((o, j) => j < i && o.date === r.date && o.st != null && o.duration && overlaps(r.st, r.duration, o.st, o.duration));
      if (inner >= 0) { bad++; msgs.push(`⛔ تتعارض مع الحصة ${inner + 1} من نفس الباقة.`); }
      const t = S.teachers.find(x => x.id == r.teacherId);
      if (t && !teacherFits(t, daysForDate(r.date), r.time, r.duration)) { warn++; msgs.push(`⚠️ خارج أيام أو ساعات عمل «${esc(t.full_name)}» المسجّلة.`); }
    }
    m.innerHTML = msgs.join("<br>");
    m.style.color = msgs.some(x => x.startsWith("⛔")) ? "#a52b20" : msgs.length ? "#9a6b00" : "";
  });
  const pv = $(p + "-pv");
  if (pv) pv.innerHTML = bad ? `⛔ ${bad} تعارض يجب حله قبل الإنشاء.` : miss ? `أكمل بيانات كل الحصص (${miss} ناقصة).` : `✔ ${rows.length} حصص جاهزة${warn ? ` (مع ${warn} تنبيه)` : ""}.`;
  return { bad, miss, rows };
}
/* يتحقق من الصناديق قبل الحفظ؛ يعيد الصفوف أو null مع رسالة */
function sbValidate(p) {
  const r = sbCheck(p);
  if (!r.rows.length) { alertBox("warning", "اختر الباقة أولًا."); return null; }
  if (r.miss) { alertBox("warning", "أكمل العنوان والتاريخ والوقت والمدة والمعلم لكل حصة."); return null; }
  if (r.bad) { alertBox("warning", "توجد حصص متعارضة (مع حصص أخرى أو داخل الباقة). عدّل مواعيدها أولًا."); return null; }
  return r.rows;
}

function createPlan(btn) {
  const orig = S.requests.find(x => x.id == btn.dataset.id); if (!orig) return;
  const plan = PLAN_BY[orig.plan_code] || PLAN_BY[$("reqplan-" + orig.id)?.value];
  if (!plan) return alertBox("warning", "اختر الباقة من القائمة داخل خانة الباقة أولًا.");
  if (!S.teachers.some(t => !t.status || t.status === "active")) return alertBox("warning", "أضف معلمًا أولًا من قسم المعلمين.");
  const req = { ...orig, plan_code: plan.code };
  const chosen = $("candidate-" + orig.id)?.value || matchingTeachers(req)[0]?.id || "";
  const days = reqDays(req).filter(d => PKG_DAYS.includes(d));
  planCtx = { orig, plan, req };
  openModal(`${mhead("🗓️ إنشاء باقة " + esc(req.full_name || ""))}
  <div class="form-grid">
    <div class="field full"><div class="rq-plan-title">${esc(planLabel(plan))}</div><small class="muted">${plan.sessions} حصص · ${money(plan.price)}</small></div>
    ${sbAutoPanel("pr", { days, teacher: chosen, time: String(req.preferred_time || "").slice(0, 5) || "17:00", duration: Number(req.duration_minutes || 45) })}
    <div class="field full"><div id="pr-boxes"></div></div>
    <div class="field full"><div id="pr-pv" class="muted"></div></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="planSave" data-id="${esc(orig.id)}">✔ إنشاء الحصص في الجدول</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
  sbAuto("pr");
}
async function planSave(btn) {
  if (!planCtx) return;
  const { orig, plan, req } = planCtx;
  const rows = sbValidate("pr"); if (!rows) return;
  let manual = null;
  if (needsCode(req)) { manual = await askStudentCode(req.full_name); if (!manual) return; }
  const done = busy(btn, "جاري الإنشاء...");
  const planOnReq = orig.plan_code ? {} : { plan_code: plan.code, plan_title: plan.title, age_group: plan.age, class_format: plan.fmt, sessions_per_month: plan.sessions, price_dzd: plan.price };
  const acc = await acceptCore(req, { assigned_teacher_id: rows[0].teacherId, ...planOnReq }, manual);
  if (acc.error) { done(); return alertBox("error", acc.error); }
  const ins = await insertSessionRows(rows, acc.id);
  if (ins.error) { done(); await load(); render(); return alertBox("error", "تعذّر إنشاء الحصص: " + ins.error.message); }
  const mark = await supabase.from("student_join_requests").update({ sessions_created: true }).eq("id", req.id);
  done(); closeModal(); await load(); render();
  if (mark.error) return alertBox("warning", "أُنشئت الحصص لكن تعذّر تعليم الطلب كـ«منشأ»؛ لا تضغط إنشاء مرة أخرى. " + mark.error.message);
  if (ins.noTitle) alertBox("warning", NO_TITLE_MSG);
  const names = [...new Set(rows.map(r => teacherName(r.teacherId)).filter(Boolean))].join(" و ");
  dialog({ type: "success", title: "تم إنشاء الباقة", message: `أُنشئت ${plan.sessions} حصص للطالب «${req.full_name}» مع «${names}». كود دخول الطالب:`, html: `<div class="code-reveal" dir="ltr">${esc(acc.code || "—")}</div>` });
}

/* ================= الطلاب ================= */
function studentCounts() {
  const c = { active: 0, expired: 0, none: 0 };
  S.students.forEach(s => { c[pkgInfo(s).state]++; });
  return c;
}
function students() {
  const c = studentCounts(), f = S.f.stf || "";
  const tab = (k, l, n) => `<button class="rq-tab ${f === k ? "on" : ""}" data-act="stFilter" data-v="${k}"><span>${l}</span><b>${n}</b></button>`;
  $("content").innerHTML = `<section class="panel stu-panel">
    <div class="rq-bar"><div class="rq-tabs">${tab("", "كل الطلاب", S.students.length)}${tab("active", "🟢 باقة نشطة", c.active)}${tab("expired", "🔴 باقة منتهية", c.expired)}${tab("none", "⚪ غير مفعّلة", c.none)}</div>
      <button class="btn primary sm" data-act="studentAdd">➕ إضافة طالب</button></div>
    <div class="toolbar"><input id="sq" class="input search" placeholder="🔎 ابحث بالاسم أو الواتساب أو الكود أو الباقة" value="${esc(S.f.sq || "")}"></div>
    <div id="slist"></div></section>`;
  drawStudents();
}
function stuCard(s) {
  const i = pkgInfo(s), n = S.notes.filter(x => x.student_id == s.id).length;
  const st = i.plan ? i.state : "none";
  const label = !i.plan ? "⚪ غير محددة" : i.state === "active" ? "🟢 نشطة" : i.state === "expired" ? "🔴 منتهية" : "⚪ لم تُنشأ";
  const cls = !i.plan ? "warn" : i.state === "active" ? "ok" : i.state === "expired" ? "bad" : "warn";
  const next = i.cur.find(x => !x.done), pct = i.total ? Math.round(i.done / i.total * 100) : 0;
  const cta = txt => `<button class="btn gold sm sc-cta" data-act="pkgForm" data-id="${esc(s.id)}">${txt}</button>`;
  const planBody = !i.plan
    ? `<div class="sc-empty">📦 لا توجد باقة محددة لهذا الطالب</div>${cta("🗓️ إنشاء الباقة")}`
    : `<div class="sc-plan-t">${esc(planLabel(i.plan))}</div>
       <div class="rq-chips"><span class="rq-chip">🗓️ ${i.plan.sessions} حصص شهريًا</span><span class="rq-chip gold">💰 ${money(planPrice(s))}</span></div>
       ${i.state === "none" ? `<div class="sc-empty">لم تُنشأ حصص هذه الباقة بعد</div>` : `<div class="sc-prog"><div class="bar"><i style="width:${pct}%"></i></div><small>${i.done} من ${i.total} حصص · ${pct}٪</small></div>`}
       ${next ? `<small class="muted">⏭️ الحصة القادمة: ${esc(arDay(next.session_date))} ${esc(String(next.session_date).slice(0, 10))} · ${esc(fmtTime(next.start_time))}</small>` : ""}
       ${i.state === "active" ? "" : cta(i.state === "expired" ? "🔄 تجديد الباقة" : "🗓️ إنشاء الباقة")}`;
  return `<article class="sc st-${st}">
    <header class="sc-head"><div class="avatar lg">${ini(s.full_name)}</div>
      <div class="sc-who"><h3 title="${esc(s.full_name)}">${esc(s.full_name)}</h3><small class="muted">انضم ${fmtDay(s.created_at)}</small>${s.gender ? `<div class="rq-g">${gTag(s.gender)}</div>` : ""}</div>
      ${s.code ? `<button class="code-chip" data-act="copy" data-v="${esc(s.code)}" title="كود الدخول — اضغط للنسخ">${esc(s.code)}</button>` : ""}</header>
    <section class="sc-plan"><div class="sc-plan-h"><span class="rq-lbl">📦 الباقة الشهرية</span>${tag(label, cls)}</div>${planBody}</section>
    <div class="sc-meta">
      <div>${s.whatsapp ? `<a class="wa" href="${waLink(s.whatsapp)}" target="_blank" rel="noopener" dir="ltr">📱 ${esc(s.whatsapp)}</a>` : `<span class="muted">📱 —</span>`}</div>
      <div>${tag("📚 " + n + " تسميع", n ? "info" : "")}</div>
    </div>
    <footer class="sc-actions"><button class="btn gold sm" data-act="note" data-id="${esc(s.id)}">📚 تسميع</button><button class="btn ghost sm" data-act="studentForm" data-id="${esc(s.id)}">✏️ تعديل</button><button class="btn danger sm" data-act="studentDel" data-id="${esc(s.id)}">🗑️ حذف</button></footer>
  </article>`;
}
function drawStudents() {
  const q = (S.f.sq || "").trim().toLowerCase(), f = S.f.stf || "";
  const rank = { expired: 0, none: 1, active: 2 };
  const a = S.students
    .filter(s => (!f || pkgInfo(s).state === f) && [s.full_name, s.whatsapp, s.code, s.plan_title, GENDER_AR[s.gender]].join(" ").toLowerCase().includes(q))
    .sort((x, y) => rank[pkgInfo(x).state] - rank[pkgInfo(y).state]);
  const shown = a.slice(0, S.lim.studA || PAGE);
  $("slist").innerHTML = shown.length
    ? `<div class="stu-grid">${shown.map(stuCard).join("")}</div>${pager("studA", a.length, shown.length)}`
    : empty("🌙", f === "expired" ? "لا توجد باقات منتهية 🎉" : "لا يوجد طلاب مطابقون.");
}

/* إضافة طالب يدويًا من صفحة الطلاب مع كود دخول يحدده المدير */
function studentAddForm() {
  openModal(`${mhead("➕ إضافة طالب جديد")}
  <div class="form-grid">
    <div class="field full"><label>الاسم الثلاثي</label><input id="an" class="input" placeholder="محمد أحمد علي"></div>
    <div class="field"><label>رقم الواتساب</label><input id="aw" class="input" dir="ltr" placeholder="+213 5XXXXXXXX"></div>
    <div class="field"><label>الجنس</label><select id="ag" class="select"><option value="">— غير محدد —</option><option value="male">ذكر</option><option value="female">أنثى</option></select></div>
    <div class="field full"><label>الباقة (اختياري)</label><select id="ap" class="select"><option value="">— بدون باقة الآن —</option>${["adult", "child"].map(a => `<optgroup label="${AGE_AR[a]}">${PLANS.filter(p => p.age === a).map(p => `<option value="${p.code}">${esc(FMT_AR[p.fmt] + " — " + p.title + " — " + p.sessions + " حصص — " + money(p.price))}</option>`).join("")}</optgroup>`).join("")}</select></div>
    <div class="field full"><label>كود دخول الطالب (٤ إلى ٨ أرقام)</label>
      <div class="code-row"><input id="ac" class="input code-in" dir="ltr" inputmode="numeric" maxlength="8" placeholder="اكتب الكود بنفسك"><button type="button" class="btn ghost sm" data-act="genCode" data-t="ac">🎲 اقتراح</button></div>
      <small class="muted">بهذا الكود يدخل الطالب إلى التطبيق. لا يمكن تغييره لاحقًا.</small></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="saveNewStudent">✔ إضافة الطالب</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
}
async function saveNewStudent(btn) {
  const req = { full_name: val("an"), whatsapp: val("aw"), gender: val("ag") || null, plan_code: val("ap") || null }, code = val("ac");
  if (req.full_name.length < 3) return alertBox("warning", "من فضلك اكتب اسم الطالب.");
  if (req.whatsapp && req.whatsapp.replace(/\D/g, "").length < 8) return alertBox("warning", "رقم الواتساب غير صحيح.");
  if (req.whatsapp && S.students.some(x => x.whatsapp === req.whatsapp)) return alertBox("warning", "يوجد طالب مسجل بنفس رقم الواتساب.");
  if (!codeOk(code)) return alertBox("warning", "اكتب كود دخول من ٤ إلى ٨ أرقام (أو اضغط «اقتراح»).");
  if (S.students.some(x => String(x.code) === code)) return alertBox("warning", "هذا الكود مستخدم مع طالب آخر، اختر غيره.");
  const done = busy(btn, "جاري الإضافة...");
  if (!configured) {
    const r = await dbSave("students", null, { ...req, code, ...planFields(PLAN_BY[req.plan_code]) });
    done(); if (r.error) return alertBox("error", r.error.message);
  } else {
    const r = await ensureStudent(req, code);
    if (r.error) { done(); return alertBox("error", r.error.message || "تعذّرت إضافة الطالب."); }
    await load();
    done();
  }
  closeModal(); render();
  dialog({ type: "success", title: "تمت إضافة الطالب", message: `كود دخول «${req.full_name}»:`, html: `<div class="code-reveal" dir="ltr">${esc(code)}</div>` });
}

/* ================= باقة الطالب: الحالة + الإنشاء/التجديد ================= */
const PKG_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
let pkgDayOrder = [];

/* حالة الباقة: آخر N حصة للطالب (N = عدد حصص باقته). نشطة = بقي منها حصة لم تُسجَّل «منتهية»؛ منتهية = اكتملت كلها */
function pkgInfo(s) {
  const plan = PLAN_BY[s.plan_code];
  const mine = S.sessions.filter(x => String(x.student_id) === String(s.id)).sort(bySlot);
  const total = plan ? plan.sessions : 0;
  const cur = plan ? mine.slice(-total) : [];
  const done = cur.filter(x => x.done).length;
  const state = !plan || !mine.length ? "none" : cur.some(x => !x.done) ? "active" : "expired";
  return { plan, state, done, total, cur };
}
function pkgForm(id) {
  const s = S.students.find(x => x.id == id); if (!s) return;
  pkgStudentId = s.id;
  const i = pkgInfo(s), last = i.cur[i.cur.length - 1];
  // بيانات الطالب في طلب الانضمام (الأيام والوقت المفضلان) هي الأساس، وإلا نأخذ من آخر باقة
  const rq = S.requests.filter(r => String(r.student_id) === String(s.id) || (s.whatsapp && r.whatsapp === s.whatsapp))
    .sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0];
  const plan0 = i.plan || PLAN_BY[rq?.plan_code];
  const need = plan0 ? plan0.sessions / 4 : 0;
  const prevDays = (rq && reqDays(rq).length ? reqDays(rq) : [...new Set(i.cur.map(x => daysForDate(x.session_date)))]).slice(0, need || 7);
  const time0 = rq?.preferred_time ? String(rq.preferred_time).slice(0, 5) : (last?.start_time ? String(last.start_time).slice(0, 5) : "17:00");
  const dur0 = Number(rq?.duration_minutes || last?.duration || 45);
  const teachers = S.teachers.filter(t => !t.status || t.status === "active");
  const cands = rq && plan0 ? matchingTeachers({ ...rq, student_id: s.id, plan_code: plan0.code }) : [];
  const pick = (cands.find(t => t.id == rq?.assigned_teacher_id) || cands[0] || teachers.find(t => last && t.id == last.teacher_id) || {}).id;
  openModal(`${mhead((i.state === "expired" ? "🔄 تجديد باقة " : "🗓️ إنشاء باقة ") + s.full_name)}
  <div class="form-grid">
    <div class="field full"><label>الباقة</label><select id="pk-plan" class="select"><option value="">— اختر الباقة —</option>${["adult", "child"].map(a => `<optgroup label="${AGE_AR[a]}">${PLANS.filter(p => p.age === a).map(p => `<option value="${p.code}" ${p.code === plan0?.code ? "selected" : ""}>${esc(FMT_AR[p.fmt] + " — " + p.title + " — " + p.sessions + " حصص — " + money(p.price))}</option>`).join("")}</optgroup>`).join("")}</select></div>
    ${sbAutoPanel("pk", { days: prevDays, teacher: pick || "", time: time0, duration: dur0 })}
    <div class="field full"><div id="pk-boxes"></div></div>
    <div class="field full"><div id="pk-pv" class="muted"></div></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="pkgSave" data-id="${esc(id)}">✔ إنشاء الحصص في الجدول</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
  sbAuto("pk");
}
async function pkgSave(btn) {
  const s = S.students.find(x => x.id == btn.dataset.id); if (!s) return;
  const plan = PLAN_BY[val("pk-plan")]; if (!plan) return alertBox("warning", "اختر الباقة.");
  const rows = sbValidate("pk"); if (!rows) return;
  const done = busy(btn, "جاري الإنشاء...");
  if (s.plan_code !== plan.code) {
    const u = await supabase.from("students").update(planFields(plan)).eq("id", s.id);
    if (u.error) { done(); return alertBox("error", u.error.message); }
  }
  const ins = await insertSessionRows(rows, s.id);
  if (ins.error) { done(); return alertBox("error", "تعذّر إنشاء الحصص: " + ins.error.message); }
  await load(); closeModal(); render();
  toast(`تم إنشاء ${plan.sessions} حصص للطالب ${s.full_name} في جدول الحصص`, "success", 5000);
  if (ins.noTitle) alertBox("warning", NO_TITLE_MSG);
}

function studentForm(id) {
  const s = S.students.find(x => x.id == id); if (!s) return alertBox("error", "الطالب غير موجود.");
  openModal(`${mhead("✏️ تعديل بيانات الطالب")}
  <div class="form-grid">
    <div class="field full"><label>الاسم الثلاثي</label><input id="sn" class="input" value="${esc(s.full_name)}" placeholder="محمد أحمد علي"></div>
    <div class="field"><label>رقم الواتساب</label><input id="sw" class="input" dir="ltr" value="${esc(s.whatsapp)}" placeholder="+20 1XXXXXXXXX"></div>
    <div class="field"><label>كود الطالب (للدخول)</label><input class="input" dir="ltr" value="${esc(s.code || "—")}" readonly disabled></div>
    <div class="field full"><label>الجنس</label><select id="sg" class="select"><option value="">— غير محدد —</option><option value="male" ${s.gender === "male" ? "selected" : ""}>ذكر</option><option value="female" ${s.gender === "female" ? "selected" : ""}>أنثى</option></select></div>
    <div class="field full"><label>الباقة المشترك بها</label><select id="spl" class="select"><option value="">— غير محددة —</option>${["adult", "child"].map(a => `<optgroup label="${AGE_AR[a]}">${PLANS.filter(p => p.age === a).map(p => `<option value="${p.code}" ${p.code === s.plan_code ? "selected" : ""}>${esc(FMT_AR[p.fmt] + " — " + p.title + " — " + p.sessions + " حصص — " + money(p.price))}</option>`).join("")}</optgroup>`).join("")}</select></div>
    <div class="field full"><p class="muted">لا يمكن تغيير كود الطالب لأنه مرتبط بحساب دخوله.</p></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="saveStudent" data-id="${esc(id)}">✔ حفظ التعديلات</button><button class="btn danger" data-act="studentDel" data-id="${esc(id)}">🗑️ حذف الطالب</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
}
async function saveStudent(btn) {
  const id = btn.dataset.id;
  const p = { full_name: val("sn"), whatsapp: val("sw"), gender: val("sg") || null, ...planFields(PLAN_BY[val("spl")]) };
  if (p.full_name.length < 3) return alertBox("warning", "من فضلك اكتب اسم الطالب.");
  if (p.whatsapp && p.whatsapp.replace(/\D/g, "").length < 8) return alertBox("warning", "رقم الواتساب غير صحيح، تأكد منه.");
  const done = busy(btn, "جاري الحفظ...");
  const r = await dbSave("students", id, p);
  if (r.error) { done(); return alertBox("error", r.error.message); }
  if (configured) await load();
  done(); closeModal(); render();
  dialog({ type: "success", title: "تم تحديث بيانات الطالب بنجاح", message: "تم حفظ التعديلات.", html: summary([["الطالب", p.full_name], ["الواتساب", p.whatsapp], ["الباقة", p.plan_title ? planLabel(PLAN_BY[p.plan_code]) : "غير محددة"]]) });
}
async function studentDel(id) {
  const s = S.students.find(x => x.id == id); if (!s) return;
  const nn = S.notes.filter(x => x.student_id == id).length, rr = S.results.filter(x => x.student_id == id).length;
  if (!await confirmBox(`سيتم حذف الطالب «${s.full_name}» نهائيًا مع ${nn} تسميع و${rr} نتيجة اختبار.\nسيُحذف أيضًا حساب الدخول وطلب الانضمام، ولن يستطيع الدخول بكوده بعد ذلك أبدًا.`,
    { title: "حذف الطالب", confirmText: "نعم، احذف", danger: true })) return;
  const r = await dbDelete("students", id);
  if (r.error) return alertBox("error", r.error.message);
  closeModal(); if (configured) await load(); render();
  if (r.partial) alertBox("warning", "حُذف الطالب وبياناته وطلبه ولن يستطيع الدخول، لكن حساب الدخول نفسه ما زال في Supabase. نفّذ ملف delete-student.sql مرة واحدة ليُحذف الحساب نهائيًا في كل مرة.");
  else toast("تم حذف الطالب نهائيًا من كل مكان", "success");
}

/* ================= التسميعات ================= */
function notes() {
  $("content").innerHTML = `<section class="panel">
    <div class="toolbar">
      <select id="nf" class="select"><option value="">كل الطلاب</option>${S.students.map(s => `<option value="${esc(s.id)}" ${s.id == S.f.nf ? "selected" : ""}>${esc(s.full_name)}</option>`).join("")}</select>
      <input id="nq" class="input search" placeholder="🔎 ابحث في المهمة أو الملاحظات" value="${esc(S.f.nq || "")}">
      <button class="btn primary" data-act="note">➕ تسميع جديد</button>
    </div><div id="nlist"></div></section>`;
  drawNotes();
}
function drawNotes() {
  const q = (S.f.nq || "").trim().toLowerCase();
  const a = S.notes.filter(n => (!S.f.nf || n.student_id == S.f.nf) && (!q || [n.task, n.notes, n.students?.full_name].join(" ").toLowerCase().includes(q)));
  const lim = S.lim.notes || PAGE;
  const rows = a.slice(0, lim).map(n => `<tr>
    ${td("الطالب", `<div class="who"><div class="avatar sm">${ini(n.students?.full_name)}</div><b>${esc(n.students?.full_name || "—")}</b></div>`)}
    ${td("اليوم والتاريخ", `<b>${esc(n.day || "—")}</b><br><small class="muted">${esc(n.date || "")}</small>`)}
    ${td("المهمة", `<div class="clamp">${esc(n.task || "—")}</div>`)}
    ${td("الملاحظات", `<div class="clamp">${esc(n.notes || "—")}</div>`)}
    ${td("المستوى", n.level ? tag(esc(n.level), lvlCls(n.level)) : "—")}
    ${td("الشيخ", esc(n.teachers?.full_name || "—"))}
    ${td("", `<div class="actions"><button class="btn danger sm" data-act="noteDel" data-id="${esc(n.id)}">🗑️ حذف</button></div>`, "acts")}</tr>`);
  $("nlist").innerHTML = dataTable(["الطالب", "اليوم والتاريخ", "المهمة", "الملاحظات", "المستوى", "الشيخ", ""], rows, empty("📚", "لا توجد تسميعات مطابقة.")) + pager("notes", a.length, rows.length);
}
function noteForm(id) {
  const today = new Date().toISOString().slice(0, 10);
  openModal(`${mhead("📚 إرسال تسميع للطالب")}
  <div class="form-grid">
    <div class="field full"><label>الطالب</label><select id="ns" class="select">${id ? "" : `<option value="">— اختر الطالب —</option>`}${S.students.map(s => `<option value="${esc(s.id)}" ${s.id == id ? "selected" : ""}>${esc(s.full_name)}${s.whatsapp ? " — " + esc(s.whatsapp) : ""}</option>`).join("")}</select></div>
    <div class="field"><label>التاريخ</label><input id="ndate" class="input" type="date" value="${today}"></div>
    <div class="field"><label>اليوم</label><input id="nd" class="input" value="${arDay(today)}" placeholder="الأحد"></div>
    <div class="field full"><label>المهمة</label><input id="nt" class="input" placeholder="حفظ سورة... / مراجعة..."></div>
    <div class="field full"><label>الملاحظات</label><textarea id="nn" class="input" rows="3" placeholder="ملاحظات المعلم (اختياري)"></textarea></div>
    <div class="field"><label>المستوى</label><select id="nl" class="select"><option>ممتاز</option><option>جيد جدًا</option><option>جيد</option><option>مقبول</option><option>يحتاج مراجعة</option></select></div>
    <div class="field"><label>الشيخ</label><select id="ntch" class="select"><option value="">— بدون —</option>${S.teachers.map(t => `<option value="${esc(t.id)}">${esc(t.full_name)}</option>`).join("")}</select></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="saveNote">✔ حفظ وإرسال التسميع</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
}
async function saveNote(btn) {
  const p = { student_id: val("ns"), day: val("nd"), task: val("nt"), notes: val("nn"), level: val("nl"), teacher_id: val("ntch") || null, date: val("ndate") };
  if (!p.student_id) return alertBox("warning", "من فضلك اختر الطالب أولًا.");
  if (!p.task) return alertBox("warning", "من فضلك اكتب المهمة (مثل: حفظ سورة النبأ).");
  const done = busy(btn, "جاري الإرسال...");
  const r = await dbSave("notes", null, p);
  if (r.error) { done(); return alertBox("error", r.error.message); }
  const st = S.students.find(s => s.id == p.student_id);
  if (!configured) { Object.assign(S.notes[0], { students: { full_name: st?.full_name }, teachers: { full_name: teacherName(p.teacher_id) } }); } else await load();
  done(); closeModal(); render();
  dialog({ type: "success", title: "تم إرسال التسميع بنجاح", message: "تم حفظ التسميع في كراسة الطالب وسيظهر له فورًا.",
    html: summary([["الطالب", st?.full_name], ["المهمة", p.task], ["المستوى", p.level], ["التاريخ", `${p.day} ${p.date}`]]) });
}

/* ================= الحصص (تقويم شهري) ================= */
const pad = n => String(n).padStart(2, "0");
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function todayStr() { return ymd(new Date()); }
function shiftDay(s, n) { const d = new Date(s + "T12:00:00"); d.setDate(d.getDate() + n); return ymd(d); }
function curMonth() { return todayStr().slice(0, 7); }
function shiftMonth(m, n) { const [y, mm] = m.split("-").map(Number); const d = new Date(y, mm - 1 + n, 1); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`; }
const WEEK = ["السبت", "الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة"];
const sName = id => S.students.find(x => x.id == id)?.full_name || "—";
const toMin = t => { if (!t) return null; const [h, m] = String(t).split(":").map(Number); return isNaN(h) ? null : h * 60 + (m || 0); };
const fmtMin = m => { m = ((m % 1440) + 1440) % 1440; const h = Math.floor(m / 60); return `${h % 12 || 12}:${pad(m % 60)} ${h < 12 ? "ص" : "م"}`.replace(/\d/g, d => "٠١٢٣٤٥٦٧٨٩"[d]); };
const fmtTime = t => (toMin(t) == null ? "—" : fmtMin(toMin(t)));
const timeRange = s => (toMin(s.start_time) == null ? "—" : `${fmtMin(toMin(s.start_time))} – ${fmtMin(toMin(s.start_time) + (+s.duration || 0))}`);
const bySlot = (a, b) => String(a.session_date).localeCompare(String(b.session_date)) || (toMin(a.start_time) ?? 0) - (toMin(b.start_time) ?? 0);

/* ---- تنسيق التقويم (يُحقن مرة واحدة) ---- */
(function injectCalCss() {
  if (document.getElementById("cal-css")) return;
  const st = document.createElement("style"); st.id = "cal-css";
  st.textContent = `
.cal-bar{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:14px}
.cal-nav{display:flex;align-items:center;gap:4px;background:var(--card,#fff);border:1px solid var(--border,#e5e7eb);border-radius:14px;padding:4px;box-shadow:0 1px 3px rgba(0,0,0,.05)}
.cal-nav button{border:0;background:transparent;width:40px;height:40px;border-radius:10px;font-size:26px;cursor:pointer;color:inherit;line-height:1;transition:background .15s}
.cal-nav button:hover{background:rgba(0,0,0,.07)}
.cal-title{position:relative;min-width:180px;text-align:center;font-weight:800;font-size:1.15rem;cursor:pointer;padding:0 10px;user-select:none}
.cal-title small{display:block;font-weight:500;font-size:.68rem;opacity:.6}
.cal-title input{position:absolute;inset:0;opacity:0;width:100%;height:100%;cursor:pointer}
.cal-filters{display:flex;gap:8px;flex-wrap:wrap;margin-inline-start:auto}
.cal{border:1px solid var(--border,#e5e7eb);border-radius:16px;overflow:hidden;background:var(--card,#fff);box-shadow:0 2px 8px rgba(0,0,0,.05)}
.cal-head,.cal-grid{display:grid;grid-template-columns:repeat(7,minmax(0,1fr))}
.cal-head div{padding:11px 2px;text-align:center;font-weight:700;font-size:clamp(10px,2.5vw,14px)!important;line-height:1.35;white-space:nowrap;word-break:keep-all;overflow-wrap:normal;background:var(--primary,#0b3b2e);color:#fff}
.cal-head div.wk{background:var(--primary,#0b3b2e)}
.cal-cell{min-height:112px;border:0;border-bottom:1px solid var(--border,#eceff1);border-inline-end:1px solid var(--border,#eceff1);background:transparent;text-align:start;padding:6px;display:flex;flex-direction:column;gap:4px;cursor:pointer;font:inherit;color:inherit;transition:background .15s;min-width:0}
.cal-cell:hover{background:rgba(201,162,75,.14)}
.cal-cell.out{background:rgba(0,0,0,.03);color:#9ca3af;cursor:default}
.cal-cell.out:hover{background:rgba(0,0,0,.03)}
.cal-cell.out.wk{background:rgba(0,0,0,.03)}
.cal-top{display:flex;justify-content:space-between;align-items:center}
.cal-n{display:inline-flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:50%;font-weight:700;font-size:.9rem}
.cal-cell.today .cal-n{background:var(--primary,#0b3b2e);color:#fff;box-shadow:0 0 0 3px rgba(11,59,46,.18)}
.cal-cnt{font-size:.68rem;background:var(--gold,#c9a24b);color:#fff;border-radius:999px;padding:1px 7px;font-weight:700}
.cal-ev{display:block;font-size:.72rem;line-height:1.35;padding:3px 6px;border-radius:6px;border-inline-start:3px solid #d97706;background:#fef3c7;color:#78350f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cal-ev.done{border-color:#16a34a;background:#dcfce7;color:#14532d}
.cal-ev.late{border-color:#dc2626;background:#fee2e2;color:#7f1d1d}
.cal-more{font-size:.7rem;color:#6b7280;font-weight:600;padding:0 4px}
.cal-dots{display:none;gap:3px;flex-wrap:wrap;justify-content:center}
.cal-dots i{width:7px;height:7px;border-radius:50%;background:#d97706}
.cal-dots i.done{background:#16a34a}.cal-dots i.late{background:#dc2626}
.cal-legend{display:flex;gap:16px;flex-wrap:wrap;font-size:.8rem;margin:12px 2px 0}
.cal-legend span::before{content:"";display:inline-block;width:10px;height:10px;border-radius:3px;margin-inline-end:6px;background:var(--c)}
.cal-legend span.muted::before{display:none}
.cal-sec{margin-top:28px}
.cal-sec-h{display:flex;align-items:center;gap:10px;margin:0 0 12px}
.cal-sec-h h2{margin:0;font-size:1.1rem}
@media(max-width:700px){
 .cal-head div{padding:9px 1px;font-size:clamp(9px,2.25vw,12px)!important;letter-spacing:0}
 .cal-cell{min-height:60px;padding:4px;align-items:center}
 .cal-ev,.cal-more,.cal-cnt{display:none}.cal-dots{display:flex}
 .cal-title{min-width:140px}.cal-filters{margin-inline-start:0;width:100%}.cal-filters .select{flex:1}
}`;
  document.head.appendChild(st);
})();

/* الحصص لا تُمسح تلقائيًا: يمكن التنقل بين كل الشهور (السابقة والقادمة) */
function monthSessions(filtered) {
  const m = S.month || curMonth();
  return S.sessions.filter(x => String(x.session_date).slice(0, 7) === m &&
    (!filtered || ((!S.f.sfs || x.student_id == S.f.sfs) && (!S.f.sft || x.teacher_id == S.f.sft))));
}
const setMonth = m => { S.month = m; S.lim.sessP = S.lim.sessD = PAGE; render(); };
function sessions() { return sessionsView("list"); }
function calendarView() { return sessionsView("cal"); }
function completedView() { return sessionsView("done"); }
function sessionsView(mode) {
  const cur = curMonth();
  if (!S.month) S.month = cur;
  const [y, m] = S.month.split("-").map(Number);
  const label = new Date(y, m - 1, 1).toLocaleDateString("ar-EG", { month: "long", year: "numeric" });
  const today = todayStr();
  const list = monthSessions(true).sort(bySlot);
  const pending = list.filter(s => !s.done), doneList = list.filter(s => s.done).reverse();
  const byDay = {}; list.forEach(s => (byDay[s.session_date] = byDay[s.session_date] || []).push(s));
  const offset = (new Date(y, m - 1, 1).getDay() + 1) % 7, days = new Date(y, m, 0).getDate(), prevDays = new Date(y, m - 1, 0).getDate();
  const total = Math.ceil((offset + days) / 7) * 7;
  const stCls = (s, ds) => (s.done ? "done" : ds < today ? "late" : "");
  let cells = "";
  for (let i = 0; i < total; i++) {
    const wk = i % 7 === 6 ? " wk" : "", d = i - offset + 1;
    if (d < 1 || d > days) { cells += `<div class="cal-cell out${wk}"><span class="cal-n">${d < 1 ? prevDays + d : d - days}</span></div>`; continue; }
    const ds = `${S.month}-${pad(d)}`, a = byDay[ds] || [];
    const chips = a.slice(0, 3).map(s => `<span class="cal-ev ${stCls(s, ds)}">${s.done ? "✔ " : ""}${s.start_time ? fmtTime(s.start_time) + " " : ""}${esc(sName(s.student_id))}</span>`).join("");
    const dots = a.slice(0, 6).map(s => `<i class="${stCls(s, ds)}"></i>`).join("");
    cells += `<button class="cal-cell${wk}${ds === today ? " today" : ""}" data-act="dayOpen" data-d="${ds}" title="${arDay(ds)}">
      <div class="cal-top"><span class="cal-n">${d}</span>${a.length ? `<b class="cal-cnt">${a.length}</b>` : ""}</div>
      ${chips}${a.length > 3 ? `<span class="cal-more">+${a.length - 3} أخرى</span>` : ""}<div class="cal-dots">${dots}</div></button>`;
  }
  const mins = list.reduce((t, s) => t + (+s.duration || 0), 0);
  const who = s => `<div class="who"><div class="avatar sm">${ini(sName(s.student_id))}</div><b>${esc(sName(s.student_id))}</b></div>`;
  /* بطاقة الحصة: في الأعلى العنوان واليوم والتاريخ (منفصلان)، ثم الطالب والمعلم والوقت والمدة والحالة */
  const sessRow = s => {
    const late = !s.done && s.session_date < today;
    const st = s.done ? tag("✔ تمت", "ok") : late ? tag("⚠ متأخرة", "bad") : s.session_date === today ? tag("اليوم", "info") : tag("قادمة", "warn");
    const id = esc(s.id);
    const acts = `${s.done ? `<button class="btn ghost sm" data-act="sessToggle" data-id="${id}">↩ إلغاء العلامة</button>` : `<button class="btn gold sm" data-act="sessToggle" data-id="${id}">✔ تمت</button>`}${late ? `<button class="btn primary sm" data-act="sessPostpone" data-id="${id}">⏭ تأجيل</button>` : ""}<button class="btn ghost sm" data-act="sessEdit" data-id="${id}">✏️ تعديل</button><button class="btn danger sm" data-act="sessDel" data-id="${id}">🗑️ حذف</button>`;
    return `<tr>
    ${td("نوع الحصة", s.title ? tag(esc(s.title), "info") : "—")}${td("اليوم", `<b>${arDay(s.session_date)}</b>`)}${td("التاريخ", fmtDay(s.session_date + "T12:00:00"))}
    ${td("الطالب", who(s))}${td("المعلم", esc(teacherName(s.teacher_id) || "—"))}
    ${td("الوقت", `<span dir="ltr">${timeRange(s)}</span>`)}${td("المدة", `${+s.duration || 0} دقيقة`)}${td("الحالة", st)}
    ${td("", `<div class="actions">${acts}</div>`, "acts")}</tr>`;
  };
  const sessAll = S.sessions.filter(x => (!S.f.sfs || x.student_id == S.f.sfs) && (!S.f.sft || x.teacher_id == S.f.sft));
  const lists = {
    late: sessAll.filter(x => !x.done && x.session_date < today).sort(bySlot),
    today: sessAll.filter(x => x.session_date === today).sort(bySlot),
    soon: sessAll.filter(x => !x.done && x.session_date > today).sort(bySlot)
  };
  const tabK = lists[S.f.sessTab] ? S.f.sessTab : "today";
  const tabRows = lists[tabK].slice(0, S.lim.sessP || PAGE).map(sessRow);
  const tabMsg = { late: ["🎉", "لا توجد حصص متأخرة."], today: ["📭", "لا توجد حصص اليوم."], soon: ["📭", "لا توجد حصص قادمة."] }[tabK];
  const sTab = (k, l) => `<button class="rq-tab ${tabK === k ? "on" : ""}" data-act="sessTab" data-v="${k}"><span>${l}</span><b>${lists[k].length}</b></button>`;
  const doneAll = sessAll.filter(x => x.done).sort(bySlot).reverse();
  const dRows = doneAll.slice(0, S.lim.sessD || PAGE).map(sessRow);
  const heads = ["نوع الحصة", "اليوم", "التاريخ", "الطالب", "المعلم", "الوقت", "المدة", "الحالة", ""];
  const stat = (ic, n, l) => `<div class="stat static"><div class="s-ic">${ic}</div><div class="num">${n}</div><small>${l}</small></div>`;
  const filters = `<div class="cal-filters">
        <select id="sfs" class="select"><option value="">كل الطلاب</option>${S.students.map(x => `<option value="${esc(x.id)}" ${x.id == S.f.sfs ? "selected" : ""}>${esc(x.full_name)}</option>`).join("")}</select>
        <select id="sft" class="select"><option value="">كل المعلمين</option>${S.teachers.map(t => `<option value="${esc(t.id)}" ${t.id == S.f.sft ? "selected" : ""}>${esc(t.full_name)}</option>`).join("")}</select>
        <button class="btn primary" data-act="dayOpen" data-d="${mode === "cal" && S.month !== cur ? S.month + "-01" : today}">➕ حصة جديدة</button>
      </div>`;
  if (mode === "list") {
    $("content").innerHTML = `<section class="panel">
    <div class="cal-sec" style="margin-top:0">
      <div class="rq-tabs" style="margin-bottom:12px">${sTab("late", "⚠ حصص متأخرة")}${sTab("today", "📅 حصص اليوم")}${sTab("soon", "⏭ حصص قادمة")}</div>
      <div class="cal-bar" style="margin:0 0 12px">${filters}</div>
      ${dataTable(heads, tabRows, empty(tabMsg[0], tabMsg[1]))}${pager("sessP", lists[tabK].length, tabRows.length)}
    </div>
  </section>`;
    return;
  }
  if (mode === "done") {
    const hrs = (doneAll.reduce((t, x) => t + (+x.duration || 0), 0) / 60).toFixed(1);
    $("content").innerHTML = `<section class="panel">
    <div class="stats tight">${stat("✅", doneAll.length, "حصة تامة")}${stat("⏱️", hrs, "ساعات الحصص التامة")}</div>
    <div class="cal-bar" style="margin:12px 0">${filters}</div>
    ${dataTable(heads, dRows, empty("📭", "لم تُسجَّل أي حصة تامة بعد."))}${pager("sessD", doneAll.length, dRows.length)}
  </section>`;
    return;
  }
  $("content").innerHTML = `<section class="panel">
    <div class="cal-bar">
      <div class="cal-nav">
        <button data-act="monthPrev" title="الشهر السابق" aria-label="الشهر السابق">›</button>
        <div class="cal-title" data-act="pickMonth">${label}<small>اضغط لاختيار شهر</small><input type="month" id="cal-mp" value="${S.month}"></div>
        <button data-act="monthNext" title="الشهر التالي" aria-label="الشهر التالي">‹</button>
      </div>
      <button class="btn ghost sm" data-act="monthToday" ${S.month === cur ? "disabled" : ""}>📍 اليوم</button>
      ${filters}
    </div>
    <div class="stats tight">
      ${stat("🗓️", list.length, "حصص الشهر")}${stat("⏳", pending.length, "غير تامة")}${stat("✅", doneList.length, "تمت")}${stat("⏱️", (mins / 60).toFixed(1), "ساعات الشهر")}
    </div>
    <div class="cal"><div class="cal-head">${WEEK.map((w, i) => `<div class="${i === 6 ? "wk" : ""}">${w}</div>`).join("")}</div><div class="cal-grid">${cells}</div></div>
    <div class="cal-legend"><span style="--c:#d97706">حصة قادمة</span><span style="--c:#16a34a">حصة تمت</span><span style="--c:#dc2626">حصة متأخرة</span><span class="muted">اضغط على أي يوم لعرض حصصه أو إضافة حصة جديدة · تنقّل بين الشهور بالأسهم ← →</span></div>
  </section>`;
}

document.addEventListener("keydown", e => {
  if (S.section !== "calendar" || modal().classList.contains("open") || document.querySelector(".dlg-overlay") || /INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) return;
  if (e.key === "ArrowRight") setMonth(shiftMonth(S.month || curMonth(), -1));
  if (e.key === "ArrowLeft") setMonth(shiftMonth(S.month || curMonth(), 1));
});
function dayModal(ds) {
  const a = S.sessions.filter(s => s.session_date === ds).sort(bySlot);
  const busyAt = h => a.filter(s => { const st = toMin(s.start_time); return st != null && st < (h + 1) * 60 && st + (+s.duration || 0) > h * 60; });
  const hours = Array.from({ length: 18 }, (_, i) => i + 6).map(h => { const b = busyAt(h);
    return `<button type="button" class="ss-hr ${b.length ? "busy" : ""}" data-act="pickHour" data-h="${h}" title="${esc(b.map(s => sName(s.student_id)).join("، "))}">${fmtMin(h * 60)}${b.length ? `<small>${b.length} حصة</small>` : ""}</button>`; }).join("");
  const item = s => `<div class="ss-item ${s.done ? "done" : ""}">
    <div class="li-body"><b>${s.done ? "✔" : "○"} ${esc(sName(s.student_id))}</b><small>${s.title ? esc(s.title) + " · " : ""}${esc(teacherName(s.teacher_id) || "بدون معلم")} · ${+s.duration || 0} دقيقة${s.start_time ? ` · <span dir="ltr">${timeRange(s)}</span>` : ""}</small></div>
    <div class="actions"><button class="btn ${s.done ? "ghost" : "gold"} sm" data-act="sessToggle" data-id="${esc(s.id)}" data-d="${ds}">${s.done ? "↩ إلغاء" : "✔ تمت"}</button><button class="btn ghost sm" data-act="sessEdit" data-id="${esc(s.id)}">✏️</button><button class="btn danger sm" data-act="sessDel" data-id="${esc(s.id)}" data-d="${ds}">🗑️</button></div></div>`;
  const pend = a.filter(s => !s.done), dn = a.filter(s => s.done);
  openModal(`${mhead("🗓️ " + arDay(ds) + " — " + fmtDay(ds + "T12:00:00"))}
  <h3 class="ss-h">⏳ حصص غير تامة (${pend.length})</h3>
  <div class="ss-list">${pend.map(item).join("") || `<p class="muted">لا توجد حصص غير تامة في هذا اليوم.</p>`}</div>
  <h3 class="ss-h">✅ حصص تمت (${dn.length})</h3>
  <div class="ss-list">${dn.map(item).join("") || `<p class="muted">لا توجد حصص تامة في هذا اليوم.</p>`}</div>
  <h3 class="ss-h">➕ إضافة حصة</h3>
  <div class="field"><label>اختر ساعة الحصة (الساعات المظلّلة بها حصص)</label><div class="ss-hours">${hours}</div></div>
  <div class="form-grid">
    <div class="field"><label>وقت البدء (يمكن تعديل الدقائق)</label><input id="ss-tm" class="input" type="time" dir="ltr"></div>
    <div class="field full"><label>الطالب</label><select id="ss-st" class="select"><option value="">— اختر الطالب —</option>${S.students.map(s => `<option value="${esc(s.id)}">${esc(s.full_name)}</option>`).join("")}</select></div>
    <div class="field"><label>المعلم</label><select id="ss-th" class="select"><option value="">— بدون —</option>${S.teachers.map(t => `<option value="${esc(t.id)}">${esc(t.full_name)}</option>`).join("")}</select></div>
    <div class="field"><label>المدة بالدقائق</label><input id="ss-du" class="input" type="number" min="5" step="5" value="45"></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="saveSession" data-d="${ds}">✔ حفظ الحصة</button><button class="btn ghost" data-act="closeModal">إغلاق</button></div>`);
}
async function saveSession(btn) {
  const ds = btn.dataset.d;
  const p = { student_id: val("ss-st"), teacher_id: val("ss-th") || null, session_date: ds, duration: +val("ss-du") || 0, start_time: val("ss-tm") || null, done: false };
  if (!p.student_id) return alertBox("warning", "من فضلك اختر الطالب.");
  if (!p.start_time) return alertBox("warning", "من فضلك اختر ساعة الحصة.");
  if (p.duration < 1) return alertBox("warning", "من فضلك اكتب مدة الحصة بالدقائق.");
  const st = toMin(p.start_time), en = st + p.duration;
  const clash = S.sessions.find(s => s.session_date === ds && toMin(s.start_time) != null && toMin(s.start_time) < en && toMin(s.start_time) + (+s.duration || 0) > st &&
    ((p.teacher_id && s.teacher_id == p.teacher_id) || s.student_id == p.student_id));
  if (clash) return alertBox("warning", `الوقت يتعارض مع حصة ${sName(clash.student_id)} (${timeRange(clash)}) لنفس المعلم أو الطالب.`);
  const done = busy(btn, "جاري الحفظ...");
  const r = await dbSave("sessions", null, p);
  if (r.error) { done(); return alertBox("error", r.error.message); }
  if (configured) await load();
  render(); dayModal(ds); toast("تمت إضافة الحصة", "success", 2000);
}
async function sessToggle(b) {
  const s = S.sessions.find(x => x.id == b.dataset.id); if (!s) return;
  const r = await dbSave("sessions", s.id, { done: !s.done });
  if (r.error) return alertBox("error", r.error.message);
  if (configured) await load();
  render(); if (b.dataset.d) dayModal(b.dataset.d);
}
async function sessDel(b) {
  if (!await confirmBox("هل تريد حذف هذه الحصة؟", { title: "حذف الحصة", confirmText: "نعم، احذف", danger: true })) return;
  const r = await dbDelete("sessions", b.dataset.id);
  if (r.error) return alertBox("error", r.error.message);
  if (configured) await load();
  render(); if (b.dataset.d) dayModal(b.dataset.d);
  toast("تم حذف الحصة", "success", 2000);
}

/* ===== تعديل الحصة وتأجيلها ===== */
function sessClash(s, date, time, duration, teacherId, studentId) {
  const st = toMin(time), en = st + duration;
  return S.sessions.find(x => x.id != s.id && !x.done && x.session_date === date && toMin(x.start_time) != null && toMin(x.start_time) < en && toMin(x.start_time) + (+x.duration || 0) > st &&
    ((teacherId && x.teacher_id == teacherId) || x.student_id == studentId));
}
/* يحفظ التعديل؛ إن لم يوجد عمود title يُحفظ الباقي ويُنبَّه المدير */
async function sessUpdate(id, p) {
  let r = await dbSave("sessions", id, p), noTitle = false;
  if (r.error && "title" in p && /title|column|schema/i.test(r.error.message || "")) {
    const { title, ...rest } = p; r = await dbSave("sessions", id, rest); noTitle = !r.error;
  }
  r.noTitle = noTitle; return r;
}
function sessEdit(b) {
  const s = S.sessions.find(x => x.id == b.dataset.id); if (!s) return;
  const opt = (arr, sel, name) => arr.map(x => `<option value="${esc(x.id)}" ${String(x.id) === String(sel) ? "selected" : ""}>${esc(x[name])}</option>`).join("");
  openModal(`${mhead("✏️ تعديل الحصة")}
  <div class="form-grid">
    <div class="field full"><label>عنوان الحصة (نوعها)</label>${kindPicker("ed-ti", s.title || "")}</div>
    <div class="field full"><label>الطالب</label><select id="ed-st" class="select">${opt(S.students, s.student_id, "full_name")}</select></div>
    <div class="field full"><label>المعلم</label><select id="ed-th" class="select"><option value="">— بدون —</option>${opt(S.teachers, s.teacher_id, "full_name")}</select></div>
    <div class="field"><label>التاريخ <em id="ed-dt-w">${s.session_date ? "يوم " + arDay(s.session_date) : ""}</em></label><input id="ed-dt" class="input" type="date" dir="ltr" value="${esc(String(s.session_date || "").slice(0, 10))}"></div>
    <div class="field"><label>وقت البدء</label><input id="ed-tm" class="input" type="time" dir="ltr" value="${esc(String(s.start_time || "").slice(0, 5))}"></div>
    <div class="field"><label>المدة (دقيقة)</label><input id="ed-du" class="input" type="number" min="5" step="5" value="${esc(+s.duration || 45)}"></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="sessEditSave" data-id="${esc(s.id)}">✔ حفظ التعديل</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
}
async function sessEditSave(btn) {
  const s = S.sessions.find(x => x.id == btn.dataset.id); if (!s) return;
  const p = { title: val("ed-ti").trim(), student_id: val("ed-st"), teacher_id: val("ed-th") || null, session_date: val("ed-dt"), start_time: val("ed-tm"), duration: +val("ed-du") || 0 };
  if (!p.title) return alertBox("warning", "اكتب عنوان الحصة (نوعها).");
  if (!p.student_id || !p.session_date || toMin(p.start_time) == null || p.duration < 1) return alertBox("warning", "أكمل الطالب والتاريخ والوقت والمدة.");
  const c = sessClash(s, p.session_date, p.start_time, p.duration, p.teacher_id, p.student_id);
  if (c) return alertBox("warning", `الوقت يتعارض مع حصة ${sName(c.student_id)} (${timeRange(c)}) لنفس المعلم أو الطالب.`);
  const done = busy(btn, "جاري الحفظ...");
  const r = await sessUpdate(s.id, p);
  done(); if (r.error) return alertBox("error", r.error.message);
  if (configured) await load();
  closeModal(); render(); toast("تم تعديل الحصة", "success", 2000);
  if (r.noTitle) alertBox("warning", NO_TITLE_MSG.replace("أُنشئت الحصص لكن لم تُحفظ عناوينها", "حُفظ التعديل لكن لم يُحفظ العنوان"));
}
function sessPostpone(b) {
  const s = S.sessions.find(x => x.id == b.dataset.id); if (!s) return;
  openModal(`${mhead("⏭ تأجيل الحصة")}
  <div class="rq-box" style="padding:12px;border-radius:14px;margin-bottom:12px"><b>${esc(sName(s.student_id))}</b>${s.title ? ` · ${esc(s.title)}` : ""}<br><small class="muted">الموعد الحالي: ${arDay(s.session_date)} — ${fmtDay(s.session_date + "T12:00:00")} — <span dir="ltr">${timeRange(s)}</span></small></div>
  <div class="form-grid">
    <div class="field"><label>التاريخ الجديد <em id="pp-dt-w"></em></label><input id="pp-dt" class="input" type="date" dir="ltr" min="${todayStr()}" value=""></div>
    <div class="field"><label>وقت البدء</label><input id="pp-tm" class="input" type="time" dir="ltr" value="${esc(String(s.start_time || "").slice(0, 5))}"></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="sessPostponeSave" data-id="${esc(s.id)}">⏭ تأجيل الحصة</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
}
async function sessPostponeSave(btn) {
  const s = S.sessions.find(x => x.id == btn.dataset.id); if (!s) return;
  const date = val("pp-dt"), time = val("pp-tm"), dur = +s.duration || 45;
  if (!date) return alertBox("warning", "اختر التاريخ الجديد.");
  if (date < todayStr()) return alertBox("warning", "اختر تاريخًا من اليوم فصاعدًا.");
  if (toMin(time) == null) return alertBox("warning", "اختر وقت الحصة.");
  const c = sessClash(s, date, time, dur, s.teacher_id, s.student_id);
  if (c) return alertBox("warning", `الوقت يتعارض مع حصة ${sName(c.student_id)} (${timeRange(c)}) لنفس المعلم أو الطالب.`);
  const done = busy(btn, "جاري التأجيل...");
  const r = await dbSave("sessions", s.id, { session_date: date, start_time: time });
  done(); if (r.error) return alertBox("error", r.error.message);
  if (configured) await load();
  closeModal(); render(); toast(`تم تأجيل الحصة إلى ${arDay(date)} ${date}`, "success", 3000);
}

/* ================= الاختبارات ================= */
function exams() {
  $("content").innerHTML = `<section class="panel">
    <div class="toolbar"><input id="eq" class="input search" placeholder="🔎 ابحث باسم الاختبار" value="${esc(S.f.eq || "")}">
    <button class="btn primary" data-act="examForm">➕ إضافة اختبار</button></div><div id="elist"></div></section>`;
  drawExams();
}
function drawExams() {
  const q = (S.f.eq || "").trim().toLowerCase();
  const a = S.exams.filter(e => !q || (e.title || "").toLowerCase().includes(q));
  const lim = S.lim.exams || PAGE;
  const rows = a.slice(0, lim).map(e => {
    const qc = S.questions.filter(x => x.exam_id == e.id).length, rc = S.results.filter(r => r.exam_id == e.id).length, on = e.status === "active";
    return `<tr>
      ${td("الاختبار", `<b>${esc(e.title)}</b>${e.description ? `<div class="clamp muted">${esc(e.description)}</div>` : ""}`)}
      ${td("المعلم", esc(teacherName(e.teacher_id) || "—"))}
      ${td("المدة", `${e.duration || 30} دقيقة`)}
      ${td("الأسئلة", tag(qc + " سؤال", qc ? "info" : "warn"))}
      ${td("المختبرون", tag(rc + " طالب"))}
      ${td("الرقم السري", e.password ? `<button class="code-chip" data-act="copy" data-v="${esc(e.password)}" title="اضغط للنسخ">${esc(e.password)}</button>` : "—")}
      ${td("الحالة", on ? tag("🟢 نشط", "ok") : tag("🔴 متوقف", "bad"))}
      ${td("", `<div class="actions">
        <button class="btn gold sm" data-act="qForm" data-id="${esc(e.id)}">📝 الأسئلة</button>
        <button class="btn primary sm" data-act="goResults" data-id="${esc(e.id)}">🥇 النتائج</button>
        <button class="btn ghost sm" data-act="examForm" data-id="${esc(e.id)}">✏️ تعديل</button>
        <button class="btn ghost sm" data-act="examToggle" data-id="${esc(e.id)}">${on ? "⏸ إيقاف" : "▶ تفعيل"}</button>
        <button class="btn danger sm" data-act="examDel" data-id="${esc(e.id)}">🗑️ حذف</button></div>`, "acts")}</tr>`;
  });
  $("elist").innerHTML = dataTable(["الاختبار", "المعلم", "المدة", "الأسئلة", "المختبرون", "الرقم السري", "الحالة", ""], rows, empty("🏆", "لا توجد اختبارات.")) + pager("exams", a.length, rows.length);
}
function examForm(id) {
  const e = S.exams.find(x => x.id == id) || {};
  openModal(`${mhead(id ? "✏️ تعديل الاختبار" : "🏆 إضافة اختبار")}
  <div class="field"><label>اسم الاختبار</label><input id="et" class="input" value="${esc(e.title)}" placeholder="مثال: اختبار جزء عم"></div>
  <div class="field"><label>الوصف</label><textarea id="ed" class="input" rows="3" placeholder="تفاصيل تظهر للطالب أسفل عنوان الاختبار">${esc(e.description)}</textarea></div>
  <div class="form-grid">
    <div class="field"><label>الرقم السري</label><input id="ep" class="input" value="${esc(e.password)}" placeholder="يعطيه المعلم للطلاب"></div>
    <div class="field"><label>المدة بالدقائق</label><input id="edu" class="input" type="number" min="1" value="${e.duration || 30}"></div>
    <div class="field"><label>المعلم المسؤول</label><select id="eth" class="select"><option value="">— بدون —</option>${S.teachers.map(t => `<option value="${esc(t.id)}" ${t.id == e.teacher_id ? "selected" : ""}>${esc(t.full_name)}</option>`).join("")}</select></div>
    <div class="field"><label>الحالة</label><select id="es" class="select"><option value="active" ${e.status !== "inactive" ? "selected" : ""}>نشط</option><option value="inactive" ${e.status === "inactive" ? "selected" : ""}>متوقف</option></select></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="saveExam" data-id="${id ? esc(id) : ""}">✔ حفظ الاختبار</button>
  ${id ? `<button class="btn gold" data-act="qForm" data-id="${esc(id)}">📝 الأسئلة</button>` : ""}<button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
}
async function saveExam(btn) {
  const id = btn.dataset.id || null;
  const p = { title: val("et"), description: val("ed"), password: val("ep"), teacher_id: val("eth") || null, duration: +val("edu") || 30, status: val("es") };
  if (!p.title) return alertBox("warning", "من فضلك اكتب اسم الاختبار.");
  if (!p.password) return alertBox("warning", "من فضلك حدّد الرقم السري للاختبار ليتمكن الطلاب من الدخول.");
  const done = busy(btn, "جاري الحفظ...");
  const r = await dbSave("exams", id, p);
  if (r.error) { done(); return alertBox("error", r.error.message); }
  const newId = r.data?.id;
  if (configured) await load();
  done(); closeModal(); render();
  const sum = summary([["الاختبار", p.title], ["المدة", p.duration + " دقيقة"], ["الرقم السري", p.password], ["الحالة", p.status === "active" ? "نشط" : "متوقف"]]);
  if (id) return dialog({ type: "success", title: "تم تحديث الاختبار بنجاح", message: "تم حفظ التعديلات.", html: sum });
  const next = await dialog({ type: "success", title: "تم إضافة الاختبار بنجاح", message: "الاختبار أصبح جاهزًا. هل تريد إضافة الأسئلة الآن؟", html: sum, confirmText: "إضافة الأسئلة الآن", cancelText: "لاحقًا" });
  if (next && newId) qForm(newId);
}
async function examToggle(id) {
  const e = S.exams.find(x => x.id == id); if (!e) return;
  const status = e.status === "active" ? "inactive" : "active";
  const r = await dbSave("exams", id, { status });
  if (r.error) return alertBox("error", r.error.message);
  if (configured) await load(); render();
  toast(status === "active" ? "تم تفعيل الاختبار، أصبح متاحًا للطلاب" : "تم إيقاف الاختبار", "success");
}
async function examDel(id) {
  const e = S.exams.find(x => x.id == id);
  if (!await confirmBox(`سيتم حذف الاختبار «${e?.title || ""}» وجميع أسئلته ونتائجه نهائيًا.`, { title: "حذف الاختبار", confirmText: "نعم، احذف", danger: true })) return;
  const r = await dbDelete("exams", id);
  if (r.error) return alertBox("error", r.error.message);
  if (configured) await load(); render(); toast("تم حذف الاختبار", "success");
}

/* ---- أسئلة الاختبار ---- */
function qBox(q = {}, i = 0) {
  const opt = (v, l) => `<option value="${v}" ${q.correct_answer === v ? "selected" : ""}>${l}</option>`;
  return `<div class="q-box">
    <div class="q-top"><span class="q-no">السؤال ${i + 1}</span><button type="button" class="btn danger sm" data-act="delQ">🗑️ حذف السؤال</button></div>
    <div class="field"><textarea class="input q-text" rows="2" placeholder="اكتب السؤال هنا...">${esc(q.question)}</textarea></div>
    <div class="form-grid">
      <div class="field"><label>أ — الاختيار الأول</label><input class="input q-a" value="${esc(q.option_a)}"></div>
      <div class="field"><label>ب — الاختيار الثاني</label><input class="input q-b" value="${esc(q.option_b)}"></div>
      <div class="field"><label>ج — الاختيار الثالث</label><input class="input q-c" value="${esc(q.option_c)}"></div>
      <div class="field"><label>د — الاختيار الرابع</label><input class="input q-d" value="${esc(q.option_d)}"></div>
      <div class="field"><label>الإجابة الصحيحة</label><select class="select q-correct">${opt("A", "أ")}${opt("B", "ب")}${opt("C", "ج")}${opt("D", "د")}</select></div>
      <div class="field"><label>الدرجة</label><input class="input q-points" type="number" min="1" value="${q.points || 1}"></div>
    </div></div>`;
}
function renumber() {
  const boxes = document.querySelectorAll("#qlist .q-box");
  boxes.forEach((b, i) => (b.querySelector(".q-no").textContent = `السؤال ${i + 1}`));
  const c = $("qcount"); if (c) c.textContent = boxes.length + " سؤال";
}
function qForm(id) {
  const e = S.exams.find(x => x.id == id); if (!e) return alertBox("error", "الاختبار غير موجود.");
  const qs = S.questions.filter(q => q.exam_id == id);
  openModal(`${mhead("📝 أسئلة: " + esc(e.title))}
  <div class="q-head"><p class="muted">أضف أسئلة اختيار من متعدد وحدّد الإجابة الصحيحة. تُحفظ التغييرات عند الضغط على «حفظ الأسئلة».</p><span class="tag info" id="qcount"></span></div>
  <div id="qlist">${(qs.length ? qs : [{}]).map((q, i) => qBox(q, i)).join("")}</div>
  <div class="form-actions sticky"><button class="btn ghost" data-act="addQ">➕ إضافة سؤال</button><button class="btn primary grow" data-act="saveQ" data-id="${esc(id)}">💾 حفظ الأسئلة</button></div>`);
  renumber();
}
async function saveQ(btn) {
  const examId = btn.dataset.id, e = S.exams.find(x => x.id == examId);
  const rows = [...document.querySelectorAll("#qlist .q-box")].map((b, i) => ({
    exam_id: examId, question: b.querySelector(".q-text").value.trim(),
    option_a: b.querySelector(".q-a").value.trim(), option_b: b.querySelector(".q-b").value.trim(),
    option_c: b.querySelector(".q-c").value.trim(), option_d: b.querySelector(".q-d").value.trim(),
    correct_answer: b.querySelector(".q-correct").value, points: +b.querySelector(".q-points").value || 1, order_no: i + 1
  }));
  const bad = rows.findIndex(q => !q.question || !q.option_a || !q.option_b || !q.option_c || !q.option_d);
  if (bad >= 0) return alertBox("warning", `أكمل نص السؤال وجميع الاختيارات في السؤال رقم ${bad + 1}.`);
  const old = S.questions.filter(q => q.exam_id == examId);
  if (!rows.length) {
    if (!old.length) return toast("لا توجد أسئلة لحفظها", "info");
    if (!await confirmBox("لن يتبقى أي سؤال في هذا الاختبار. هل تريد المتابعة؟", { danger: true, confirmText: "نعم، احذف الكل" })) return;
  }
  const done = busy(btn, "جاري الحفظ...");
  if (!configured) {
    S.questions = S.questions.filter(q => q.exam_id != examId);
    rows.forEach((q, i) => S.questions.push({ ...q, id: Date.now() + i }));
  } else {
    // نُضيف الجديد أولًا ثم نحذف القديم حتى لا تضيع الأسئلة عند حدوث خطأ
    if (rows.length) { const ins = await supabase.from("exam_questions").insert(rows); if (ins.error) { done(); return alertBox("error", ins.error.message); } }
    if (old.length) {
      const del = await supabase.from("exam_questions").delete().in("id", old.map(q => q.id));
      if (del.error) { done(); await load(); render(); return alertBox("error", "تم حفظ الأسئلة الجديدة لكن تعذّر حذف القديمة: " + del.error.message); }
    }
    await load();
  }
  done(); closeModal(); render();
  const total = rows.reduce((s, q) => s + q.points, 0);
  dialog({ type: "success", title: "تم حفظ الأسئلة بنجاح", message: "أصبحت أسئلة الاختبار جاهزة للطلاب.",
    html: summary([["الاختبار", e?.title], ["عدد الأسئلة", rows.length], ["مجموع الدرجات", total]]) });
}

/* ================= نتائج الاختبارات ================= */
function examTotal(r) {
  if (r.total_points) return +r.total_points;
  return S.questions.filter(q => q.exam_id == r.exam_id).reduce((s, q) => s + (+q.points || 1), 0);
}
function ranked() {
  const rows = S.results.filter(r => !S.f.rx || r.exam_id == S.f.rx).map(r => ({ ...r, total: examTotal(r) }));
  rows.sort((a, b) => (b.score - a.score) || (new Date(when(a) || 0) - new Date(when(b) || 0)));
  let prev = null, rank = 0;
  rows.forEach((r, i) => { if (r.score !== prev) { rank = i + 1; prev = r.score; } r.rank = rank; });
  return rows;
}
function results() {
  $("content").innerHTML = `<section class="panel">
    <div class="toolbar">
      <select id="rx" class="select"><option value="">كل الاختبارات</option>${S.exams.map(e => `<option value="${esc(e.id)}" ${e.id == S.f.rx ? "selected" : ""}>${esc(e.title)}</option>`).join("")}</select>
      <input id="rq" class="input search" placeholder="🔎 ابحث بالاسم أو الواتساب" value="${esc(S.f.rq || "")}">
      <button class="btn ghost" data-act="exportRes">⬇️ تصدير CSV</button>
    </div>
    <div id="rstats" class="stats tight"></div><div id="rpodium"></div><div id="rtable"></div></section>`;
  drawResults();
}
function drawResults() {
  const all = ranked(), q = (S.f.rq || "").trim().toLowerCase();
  const rows = q ? all.filter(r => ((r.students?.full_name || "") + " " + (r.students?.whatsapp || "")).toLowerCase().includes(q)) : all;
  const avg = all.length ? all.reduce((s, r) => s + r.score, 0) / all.length : 0, top = all.length ? all[0].score : 0;
  const pass = all.filter(r => r.total && r.score / r.total >= .5).length;
  const st = (ic, n, l) => `<div class="stat static"><div class="s-ic">${ic}</div><div class="num">${n}</div><small>${l}</small></div>`;
  $("rstats").innerHTML = st("👥", all.length, "عدد المختبرين") + st("🥇", top, "أعلى درجة") + st("📊", avg.toFixed(1), "متوسط الدرجات") + st("✅", pass, "الناجحون (٥٠٪ فأكثر)");
  const medals = ["🥇", "🥈", "🥉"];
  $("rpodium").innerHTML = all.length >= 3 && !q ? `<div class="podium">${all.slice(0, 3).map((r, i) => `<div class="pod p${i + 1}"><div class="medal">${medals[i]}</div><h3>${esc(r.students?.full_name || "—")}</h3><div class="sc">${r.score}<small class="muted"> / ${r.total}</small></div></div>`).join("")}</div>` : "";
  const lim = S.lim.results || PAGE;
  const trs = rows.slice(0, lim).map(r => {
    const pct = r.total ? Math.round(r.score / r.total * 100) : 0;
    return `<tr>
      ${td("الترتيب", `<span class="rank ${r.rank <= 3 ? "r" + r.rank : ""}">${r.rank}</span>`)}
      ${td("الطالب", `<div class="who"><div class="avatar sm">${ini(r.students?.full_name)}</div><b>${esc(r.students?.full_name || "—")}</b></div>`)}
      ${td("الواتساب", r.students?.whatsapp ? `<a class="wa" href="${waLink(r.students.whatsapp)}" target="_blank" rel="noopener" dir="ltr">${esc(r.students.whatsapp)}</a>` : "—")}
      ${td("الاختبار", esc(r.exams?.title || S.exams.find(e => e.id == r.exam_id)?.title || "—"))}
      ${td("الدرجة", `<b>${r.score}</b> / ${r.total}`)}
      ${td("النسبة", `<div class="pct"><div class="bar"><i style="width:${pct}%"></i></div>${tag(pct + "٪ " + (pct >= 50 ? "ناجح" : "راسب"), pct >= 50 ? "ok" : "bad")}</div>`)}
      ${td("تاريخ الدخول", `<small>${fmtDate(when(r))}</small>`)}
      ${td("", `<div class="actions"><button class="btn danger sm" data-act="resDel" data-id="${esc(r.id)}">🗑️ حذف</button></div>`, "acts")}</tr>`;
  });
  $("rtable").innerHTML = dataTable(["الترتيب", "الطالب", "الواتساب", "الاختبار", "الدرجة", "النسبة", "تاريخ الدخول", ""], trs, empty("🥇", "لم يدخل أي طالب الاختبار بعد.")) + pager("results", rows.length, trs.length);
}
function exportRes() {
  const rows = ranked();
  if (!rows.length) return toast("لا توجد نتائج للتصدير", "info");
  const csv = "﻿الترتيب,الطالب,الواتساب,الاختبار,الدرجة,الإجمالي,التاريخ\n" + rows.map(r => [r.rank, r.students?.full_name, r.students?.whatsapp, r.exams?.title || S.exams.find(e => e.id == r.exam_id)?.title, r.score, r.total, when(r) || ""].map(v => `"${String(v ?? "").replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" })); a.download = "exam-results.csv"; a.click();
  toast("تم تصدير النتائج بنجاح", "success");
}
async function resDel(id) {
  if (!await confirmBox("سيتم حذف هذه النتيجة، وسيتمكن الطالب من إعادة الاختبار.", { title: "حذف النتيجة", confirmText: "نعم، احذف", danger: true })) return;
  const r = await dbDelete("results", id);
  if (r.error) return alertBox("error", r.error.message);
  if (configured) await load(); render(); toast("تم حذف النتيجة", "success");
}

/* ================= المنشورات (مقالات · صور · فيديوهات · روابط) ================= */
const PTYPES = { article: ["📝", "مقال"], image: ["🖼️", "صورة"], video: ["🎥", "فيديو"], link: ["🔗", "رابط / ملف"] };
const BUCKET = "posts";
const IMG_MAX = 5 * 1024 * 1024, FILE_MAX = 10 * 1024 * 1024;
const ytId = (u = "") => (String(u).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})/) || [])[1] || null;
const safeHref = u => (/^(https?:|blob:)/i.test(u || "") ? u : "#");
const phImg = t => "data:image/svg+xml;charset=utf-8," + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"><rect width="640" height="360" fill="#0b3b2e"/><text x="320" y="218" font-size="120" text-anchor="middle">${(PTYPES[t] || ["📰"])[0]}</text></svg>`);
/* لو فشلت أي صورة نستبدلها بصورة بديلة مدمجة (بدون الحاجة لملفات assets) */
document.addEventListener("error", e => {
  const i = e.target;
  if (i && i.tagName === "IMG" && i.dataset.ph && !i.dataset.done) { i.dataset.done = "1"; i.src = phImg(i.dataset.ph); }
}, true);
const postThumb = p => {
  if (p.type === "image") return p.media_url || p.thumbnail_url || "";
  if (p.thumbnail_url) return p.thumbnail_url;
  const id = p.type === "video" ? ytId(p.media_url) : null;
  return id ? `https://img.youtube.com/vi/${id}/hqdefault.jpg` : "";
};

/* رفع الملفات إلى Supabase Storage (حاوية posts) */
async function uploadFile(file, folder) {
  if (!configured) return URL.createObjectURL(file); // وضع المعاينة فقط
  const ext = (file.name.split(".").pop() || "bin").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) || "bin";
  const path = `${folder}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, { cacheControl: "31536000", contentType: file.type || undefined });
  if (error) throw error;
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
}
const storagePath = u => { const m = String(u || "").match(/\/storage\/v1\/object\/public\/posts\/([^?#]+)/); return m ? decodeURIComponent(m[1]) : null; };
async function dropFiles(urls) {
  if (!configured) return;
  const paths = urls.map(storagePath).filter(Boolean);
  if (paths.length) { try { await supabase.storage.from(BUCKET).remove(paths); } catch (e) { /* تنظيف اختياري */ } }
}
function checkFile(f, kind) {
  if (!f) return "";
  const isImg = /^image\//.test(f.type), isPdf = f.type === "application/pdf";
  if (kind === "image" && !isImg) return "الملف المختار ليس صورة. اختر صورة بصيغة JPG أو PNG أو WEBP.";
  if (kind === "link" && !isImg && !isPdf) return "الملفات المسموحة: صورة أو PDF.";
  if (f.size > (isPdf ? FILE_MAX : IMG_MAX)) return `حجم الملف كبير. الحد الأقصى ${isPdf ? "10" : "5"} ميجا.`;
  return "";
}

function posts() {
  $("content").innerHTML = `<section class="panel"><div class="toolbar">
    <input id="pq" class="input search" placeholder="🔎 ابحث في المنشورات" value="${esc(S.f.pq || "")}">
    <select id="pflt" class="select"><option value="">كل الأنواع</option>${Object.entries(PTYPES).map(([k, [ic, l]]) => `<option value="${k}" ${S.f.pflt === k ? "selected" : ""}>${ic} ${l}</option>`).join("")}</select>
    <span class="tag">${S.posts.length} منشور</span>
    <button class="btn primary push" data-act="postForm">➕ إضافة منشور</button></div><div id="plist"></div></section>`;
  drawPosts();
}
function drawPosts() {
  const q = (S.f.pq || "").trim().toLowerCase(), t = S.f.pflt || "";
  const list = S.posts.filter(p => (!t || p.type === t) && (!q || `${p.title} ${p.description || ""} ${p.body || ""}`.toLowerCase().includes(q)));
  const lim = S.lim.posts || PAGE, shown = list.slice(0, lim);
  const card = p => {
    const [ic, lbl] = PTYPES[p.type] || PTYPES.article, vis = p.published !== false;
    const openBtn = p.type === "article" ? "" : `<a class="btn ghost sm" href="${esc(safeHref(p.media_url))}" target="_blank" rel="noopener">${p.type === "image" ? "🖼️ عرض" : "↗ فتح"}</a>`;
    return `<article class="video post ${vis ? "" : "is-hidden"}">
      <div class="thumb"><img src="${esc(postThumb(p) || phImg(p.type))}" data-ph="${esc(p.type)}" alt="" loading="lazy"><span class="ptype">${ic} ${lbl}</span>${p.type === "video" ? `<span class="play">▶</span>` : ""}</div>
      <div class="video-body"><h3>${esc(p.title)}</h3>
        <div class="pmeta">${vis ? tag("منشور", "ok") : tag("مخفي عن الطلاب", "bad")}${p.pinned ? tag("📌 مثبّت", "warn") : ""}<small class="muted">${fmtDay(p.created_at)}</small></div>
        <p class="muted clamp">${esc(p.description || (p.body || "").slice(0, 120))}</p>
        <div class="actions">${openBtn}<button class="btn ghost sm" data-act="postForm" data-id="${esc(p.id)}">✏️ تعديل</button>
          <button class="btn ghost sm" data-act="postToggle" data-id="${esc(p.id)}">${vis ? "🙈 إخفاء" : "👁️ نشر"}</button>
          <button class="btn ghost sm" data-act="postPin" data-id="${esc(p.id)}">${p.pinned ? "إلغاء التثبيت" : "📌 تثبيت"}</button>
          <button class="btn danger sm" data-act="postDel" data-id="${esc(p.id)}">🗑️ حذف</button></div></div></article>`;
  };
  $("plist").innerHTML = shown.length
    ? `<div class="video-grid">${shown.map(card).join("")}</div>${pager("posts", list.length, shown.length)}`
    : empty("📰", S.posts.length ? "لا توجد نتائج مطابقة." : "لا توجد منشورات بعد. اضغط «إضافة منشور» لنشر أول منشور.");
}

function postForm(id) {
  const p = S.posts.find(x => x.id == id) || { type: "article", published: true };
  openModal(`${mhead(id ? "✏️ تعديل المنشور" : "📰 إضافة منشور")}
  <div class="form-grid">
    <div class="field"><label>نوع المنشور</label><select id="pty" class="select">${Object.entries(PTYPES).map(([k, [ic, l]]) => `<option value="${k}" ${p.type === k ? "selected" : ""}>${ic} ${l}</option>`).join("")}</select></div>
    <div class="field"><label>العنوان</label><input id="pt" class="input" value="${esc(p.title)}"></div>
    <div class="field full"><label>وصف مختصر (يظهر أسفل العنوان)</label><textarea id="pd" class="input" rows="2">${esc(p.description)}</textarea></div>
    <div class="field full" data-for="article"><label>نص المقال</label><textarea id="pb" class="input" rows="9" placeholder="اكتب المقال هنا. اترك سطرًا فارغًا بين الفقرات.">${esc(p.body)}</textarea></div>
    <div class="field full" data-for="video link image"><label id="pul"></label><input id="pu" class="input" dir="ltr" value="${esc(p.media_url)}" placeholder="https://..."></div>
    <div class="field full" data-for="image link"><label>أو ارفع ملفًا من جهازك</label><input id="pfile" type="file" class="input"><small class="muted" id="pfh"></small>
      ${p.type === "image" && p.media_url ? `<img class="pprev" src="${esc(safeHref(p.media_url))}" alt="">` : ""}</div>
    <div class="field full" data-for="article video link"><label>صورة الغلاف (اختياري)</label><input id="ph" class="input" dir="ltr" value="${esc(p.thumbnail_url)}" placeholder="https://...">
      <input id="pth" type="file" accept="image/*" class="input" style="margin-top:8px"><small class="muted">JPG / PNG / WEBP حتى 5 ميجا. في الفيديو من يوتيوب تُؤخذ الصورة تلقائيًا إن تركتها فارغة.</small></div>
    <div class="field"><label class="chk"><input type="checkbox" id="pp" ${p.published !== false ? "checked" : ""}> نشر الآن (يظهر للطلاب)</label></div>
    <div class="field"><label class="chk"><input type="checkbox" id="pn" ${p.pinned ? "checked" : ""}> تثبيت في أعلى الصفحة</label></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="savePost" data-id="${id ? esc(id) : ""}">✔ حفظ المنشور</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
  syncPostForm();
}
function syncPostForm() {
  const t = $("pty")?.value; if (!t) return;
  document.querySelectorAll("#modalCard [data-for]").forEach(el => el.classList.toggle("hide", !el.dataset.for.split(" ").includes(t)));
  $("pul").textContent = t === "video" ? "رابط الفيديو" : t === "image" ? "رابط الصورة (أو ارفع ملفًا بالأسفل)" : "الرابط (أو ارفع ملفًا بالأسفل)";
  const f = $("pfile");
  f.accept = t === "image" ? "image/*" : "image/*,application/pdf";
  $("pfh").textContent = t === "image" ? "صورة JPG / PNG / WEBP حتى 5 ميجا." : "صورة أو ملف PDF (حتى 10 ميجا).";
}
async function savePost(btn) {
  const id = btn.dataset.id || null, old = S.posts.find(x => x.id == id) || {};
  const type = val("pty"), hasMedia = type !== "article";
  const f = ["image", "link"].includes(type) ? $("pfile").files[0] : null;
  const th = ["article", "video", "link"].includes(type) ? $("pth").files[0] : null;
  const p = {
    type, title: val("pt"), description: val("pd") || null,
    body: type === "article" ? ($("pb").value.trim() || null) : null,
    media_url: hasMedia ? (val("pu") || null) : null,
    thumbnail_url: ["article", "video", "link"].includes(type) ? (val("ph") || null) : null,
    published: $("pp").checked, pinned: $("pn").checked, updated_at: new Date().toISOString()
  };
  if (!p.title) return alertBox("warning", "من فضلك اكتب عنوان المنشور.");
  if (type === "article" && !p.body) return alertBox("warning", "اكتب نص المقال.");
  const bad = checkFile(f, type) || checkFile(th, "image");
  if (bad) return alertBox("warning", bad);
  if (hasMedia && !f && !/^https?:\/\//i.test(p.media_url || ""))
    return alertBox("warning", type === "video" ? "رابط الفيديو غير صحيح. يجب أن يبدأ بـ https://" : "أضف رابطًا يبدأ بـ https:// أو ارفع ملفًا.");
  if (p.thumbnail_url && !th && !/^https?:\/\//i.test(p.thumbnail_url)) return alertBox("warning", "رابط صورة الغلاف يجب أن يبدأ بـ https://");
  const done = busy(btn, f || th ? "جاري الرفع..." : "جاري الحفظ...");
  try {
    if (f) p.media_url = await uploadFile(f, type);
    if (th) p.thumbnail_url = await uploadFile(th, "covers");
  } catch (e) { done(); return alertBox("error", "تعذّر رفع الملف: " + (e.message || e) + "\nتأكد أنك شغّلت ملف posts.sql في Supabase."); }
  const r = await dbSave("posts", id, p);
  if (r.error) { done(); await dropFiles([f && p.media_url, th && p.thumbnail_url]); return alertBox("error", r.error.message); }
  if (id) await dropFiles([old.media_url, old.thumbnail_url].filter(u => u && u !== p.media_url && u !== p.thumbnail_url)); // حذف الملفات القديمة المستبدلة
  if (configured) await load();
  done(); closeModal(); render();
  dialog({ type: "success", title: id ? "تم تحديث المنشور بنجاح" : "تم حفظ المنشور بنجاح", message: p.published ? "المنشور ظاهر الآن للطلاب في صفحة المنشورات." : "المنشور محفوظ لكنه مخفي عن الطلاب حتى تنشره.", html: summary([["النوع", PTYPES[type][1]], ["العنوان", p.title]]) });
}
async function postToggle(id) {
  const p = S.posts.find(x => x.id == id); if (!p) return;
  const show = p.published === false;
  const r = await dbSave("posts", id, { published: show });
  if (r.error) return alertBox("error", r.error.message);
  if (configured) await load(); render(); toast(show ? "تم نشر المنشور للطلاب" : "تم إخفاء المنشور عن الطلاب", "success", 2500);
}
async function postPin(id) {
  const p = S.posts.find(x => x.id == id); if (!p) return;
  const r = await dbSave("posts", id, { pinned: !p.pinned });
  if (r.error) return alertBox("error", r.error.message);
  if (configured) await load(); render(); toast(p.pinned ? "تم إلغاء التثبيت" : "تم تثبيت المنشور في الأعلى", "success", 2500);
}
async function postDel(id) {
  const p = S.posts.find(x => x.id == id) || {};
  if (!await confirmBox("هل تريد حذف هذا المنشور نهائيًا؟ سيُحذف معه الملف المرفوع إن وُجد.", { title: "حذف المنشور", confirmText: "نعم، احذف", danger: true })) return;
  const r = await dbDelete("posts", id);
  if (r.error) return alertBox("error", r.error.message);
  await dropFiles([p.media_url, p.thumbnail_url]);
  if (configured) await load(); render(); toast("تم حذف المنشور", "success");
}

/* ================= المعلمون ================= */
function teachers() {
  const cards = S.teachers.map(t => `<article class="tcard"><div class="who"><div class="avatar lg">${ini(t.full_name)}</div><div><h3>${esc(t.full_name)}</h3><small class="muted" dir="ltr">${esc(t.whatsapp || "")}</small></div></div>
    <div class="t-code">🗓️ أيام العمل: ${esc((t.work_days || []).join("، ") || "لم تحدد")} · ${esc(t.work_start ? fmtTime(t.work_start) : "—")} – ${esc(t.work_end ? fmtTime(t.work_end) : "—")}</div><div class="t-code">🔑 رمز صفحة المعلم: ${t.access_code ? `<button class="code-chip" data-act="copy" data-v="${esc(t.access_code)}" title="اضغط للنسخ">${esc(t.access_code)}</button>` : tag("غير محدد", "warn")}</div>
    <div class="actions"><button class="btn ghost sm" data-act="teacherForm" data-id="${esc(t.id)}">✏️ تعديل</button><button class="btn danger sm" data-act="teacherDel" data-id="${esc(t.id)}">🗑️ حذف</button></div></article>`).join("");
  $("content").innerHTML = `<section class="panel"><div class="toolbar"><span class="tag">${S.teachers.length} معلم</span><button class="btn primary" data-act="teacherForm">➕ إضافة معلم</button></div>
    ${cards ? `<div class="grid">${cards}</div>` : empty("👨‍🏫", "لا يوجد معلمون.")}</section>`;
}
function teacherForm(id) {
  const t = S.teachers.find(x => x.id == id) || {};
  openModal(`${mhead(id ? "✏️ تعديل المعلم" : "👨‍🏫 إضافة معلم")}
  <div class="form-grid">
    <div class="field full"><label>اسم المعلم</label><input id="tn" class="input" value="${esc(t.full_name)}"></div>
    <div class="field"><label>واتساب</label><input id="tp" class="input" dir="ltr" value="${esc(t.whatsapp)}"></div>
    <div class="field"><label>البريد</label><input id="te" class="input" dir="ltr" value="${esc(t.email)}"></div>
    <div class="field full"><label>رمز دخول المعلم لصفحته الخاصة (٤ أرقام أو أكثر)</label><input id="tc" class="input" dir="ltr" inputmode="numeric" value="${esc(t.access_code)}" placeholder="مثال: 4821"></div>
    <div class="field full"><label>أيام العمل (يمكن اختيار أكثر من يوم)</label><div class="form-grid">${["الأحد","الاثنين","الثلاثاء","الأربعاء","الخميس","الجمعة","السبت"].map(d=>`<label class="field"><span><input type="checkbox" name="twd" value="${d}" ${(t.work_days||[]).includes(d)?"checked":""}> ${d}</span></label>`).join("")}</div></div>
    <div class="field"><label>بداية ساعات العمل</label><input id="tws" class="input" type="time" value="${esc(t.work_start || "09:00")}"></div>
    <div class="field"><label>نهاية ساعات العمل</label><input id="twe" class="input" type="time" value="${esc(t.work_end || "20:00")}"></div>
    <div class="field full"><label>نبذة</label><textarea id="tb" class="input" rows="3">${esc(t.bio)}</textarea></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="saveTeacher" data-id="${id ? esc(id) : ""}">✔ حفظ</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
}
async function saveTeacher(btn) {
  const id = btn.dataset.id || null;
  const p = { full_name: val("tn"), whatsapp: val("tp"), email: val("te"), bio: val("tb"), status: "active", work_days: [...document.querySelectorAll('input[name="twd"]:checked')].map(x=>x.value), work_start: val("tws"), work_end: val("twe") };
  if (!p.full_name) return alertBox("warning", "من فضلك اكتب اسم المعلم.");
  const code = val("tc");
  if (code && code.length < 4) return alertBox("warning", "رمز الدخول يجب أن يكون ٤ خانات على الأقل.");
  if (code && S.teachers.some(x => x.id != id && x.access_code === code)) return alertBox("warning", "هذا الرمز مستخدم مع معلم آخر، اختر رمزًا مختلفًا.");
  // لا نرسل access_code إلا عند الحاجة حتى لا يتعطل الحفظ لو لم يُنفَّذ ملف teacher.sql بعد
  if (code) p.access_code = code; else if (id && S.teachers.find(x => x.id == id)?.access_code) p.access_code = null;
  const done = busy(btn, "جاري الحفظ...");
  const r = await dbSave("teachers", id, p);
  if (r.error) { done(); return alertBox("error", r.error.message); }
  if (configured) await load();
  done(); closeModal(); render();
  dialog({ type: "success", title: id ? "تم تحديث بيانات المعلم" : "تم إضافة المعلم بنجاح", message: "تم حفظ البيانات.", html: summary([["المعلم", p.full_name]]) });
}
async function teacherDel(id) {
  const t = S.teachers.find(x => x.id == id);
  if (!await confirmBox(`هل تريد حذف المعلم «${t?.full_name || ""}»؟`, { title: "حذف المعلم", confirmText: "نعم، احذف", danger: true })) return;
  const r = await dbDelete("teachers", id);
  if (r.error) return alertBox("error", r.error.message);
  if (configured) await load(); render(); toast("تم حذف المعلم", "success");
}
async function noteDel(id) {
  if (!await confirmBox("هل تريد حذف هذا التسميع من كراسة الطالب؟", { title: "حذف التسميع", confirmText: "نعم، احذف", danger: true })) return;
  const r = await dbDelete("notes", id);
  if (r.error) return alertBox("error", r.error.message);
  if (configured) await load(); render(); toast("تم حذف التسميع", "success");
}


/* ================= مركز التنبيهات ================= */
const NOTIF_KEY = "admin-notif-read";
function buildNotifs() {
  const out = [], today = todayStr();
  S.requests.filter(r => (r.status || "pending") === "pending").forEach(r => out.push({
    id: "rq-" + r.id, lvl: 0, ic: "📨", tp: "request", title: "طلب انضمام جديد", go: "requests", goLabel: "مراجعة الطلب",
    text: `${r.full_name || "—"} · ${PLAN_BY[r.plan_code] ? planLabel(PLAN_BY[r.plan_code]) : "بدون باقة"}`, at: r.created_at }));
  S.students.forEach(s => {
    const i = pkgInfo(s);
    if (i.plan && i.state === "expired") { const last = i.cur[i.cur.length - 1];
      out.push({ id: "ex-" + s.id + "-" + String(last?.session_date || ""), lvl: 0, ic: "🔄", tp: "expired", title: "باقة منتهية تحتاج تجديد", go: "students", goLabel: "فتح الطلاب",
        text: `${s.full_name} — ${planLabel(i.plan)}`, at: last ? last.session_date + "T12:00:00" : s.created_at }); }
    else if (!s.plan_code) out.push({ id: "np-" + s.id, lvl: 1, ic: "📦", tp: "noplan", title: "طالب بلا باقة", go: "students", goLabel: "تحديد الباقة", text: s.full_name, at: s.created_at });
  });
  S.sessions.filter(x => !x.done).forEach(x => {
    const d = String(x.session_date).slice(0, 10);
    if (d < today) out.push({ id: "late-" + x.id, lvl: 0, ic: "⏰", tp: "late", title: "حصة متأخرة لم تُسجَّل", go: "sessions", goLabel: "جدول الحصص",
      text: `${sName(x.student_id)} · ${arDay(d)} ${d} · ${fmtTime(x.start_time)}`, at: d + "T12:00:00" });
    else if (d === today) out.push({ id: "td-" + x.id, lvl: 2, ic: "🗓️", tp: "today", title: "حصة اليوم", go: "sessions", goLabel: "جدول الحصص",
      text: `${sName(x.student_id)} · ${fmtTime(x.start_time)} · ${teacherName(x.teacher_id) || "بدون معلم"}`, at: d + "T" + (String(x.start_time || "00:00").slice(0, 5)) });
  });
  const wk = Date.now() - 7 * 864e5;
  S.results.filter(r => new Date(when(r) || 0).getTime() > wk).forEach(r => out.push({
    id: "res-" + r.id, lvl: 2, ic: "📝", tp: "exam", title: "نتيجة اختبار جديدة", go: "results", goLabel: "عرض النتائج",
    text: `${r.students?.full_name || "طالب"} · ${r.exams?.title || "اختبار"} · ${r.score}/${examTotal(r)}`, at: when(r) }));
  return out.sort((a, b) => a.lvl - b.lvl || new Date(b.at || 0) - new Date(a.at || 0));
}
const readSet = () => new Set(lsGet(NOTIF_KEY, []));
function unreadCount() { try { const r = readSet(); return buildNotifs().filter(n => !r.has(n.id)).length; } catch (e) { return 0; } }
function markRead(ids) {
  const r = readSet(); ids.forEach(i => r.add(i));
  const live = new Set(buildNotifs().map(n => n.id));
  lsSet(NOTIF_KEY, [...r].filter(i => live.has(i))); // نحتفظ فقط بما ما زال موجودًا
}
function updateBell() {
  const b = $("bell"), d = $("bellDot"); if (!b || !d) return;
  const n = unreadCount(), locked = S.subscriptionChecked && !isSubscriptionActive();
  b.hidden = locked; d.hidden = !n; d.textContent = n > 99 ? "99+" : n;
  b.classList.toggle("ring", n > 0); b.setAttribute("aria-label", n ? `التنبيهات (${n} غير مقروء)` : "التنبيهات");
}
function notifications() {
  const all = buildNotifs(), read = readSet(), f = S.f.nfl || "";
  const unread = all.filter(n => !read.has(n.id)), urgent = all.filter(n => n.lvl === 0);
  const list = f === "unread" ? unread : f === "urgent" ? urgent : all;
  const LV = ["عاجل", "مهم", "معلومة"], LC = ["bad", "warn", "info"];
  const tab = (k, l, n) => `<button class="rq-tab ${f === k ? "on" : ""}" data-act="notifFilter" data-v="${k}"><span>${l}</span><b>${n}</b></button>`;
  const card = n => { const isNew = !read.has(n.id);
    return `<article class="nt lv${n.lvl} ${isNew ? "is-new" : ""}">
      <div class="nt-ic">${n.ic}</div>
      <div class="nt-body"><div class="nt-top"><b>${esc(n.title)}</b>${tag(LV[n.lvl], LC[n.lvl])}${isNew ? `<span class="nt-new">جديد</span>` : ""}</div>
        <p>${esc(n.text)}</p><small class="muted">${n.at ? fmtDate(n.at) : ""}</small></div>
      <div class="nt-act"><button class="btn gold sm" data-act="notifGo" data-id="${esc(n.id)}" data-s="${n.go}">${esc(n.goLabel)}</button>
        ${isNew ? `<button class="btn ghost sm" data-act="notifRead" data-id="${esc(n.id)}">✓ مقروء</button>` : ""}</div></article>`; };
  $("content").innerHTML = `<section class="panel">
    <div class="rq-bar"><div class="rq-tabs">${tab("", "كل التنبيهات", all.length)}${tab("unread", "غير مقروءة", unread.length)}${tab("urgent", "عاجلة", urgent.length)}</div>
      <button class="btn ghost sm" data-act="notifReadAll" ${unread.length ? "" : "disabled"}>✓ تحديد الكل كمقروء</button></div>
    <p class="rq-note">تُولَّد التنبيهات تلقائيًا من بيانات الأكاديمية: الطلبات الجديدة، الباقات المنتهية، الحصص المتأخرة، وحصص اليوم ونتائج الاختبارات. تختفي المهام تلقائيًا عند إنجازها.</p>
    ${list.length ? `<div class="nt-list">${list.map(card).join("")}</div>` : empty("🔔", f === "unread" ? "لا توجد تنبيهات غير مقروءة. أنت على اطلاع بكل شيء ✨" : "لا توجد تنبيهات حاليًا.")}</section>`;
}

/* ================= الإنجازات والأهداف ================= */
const GOALS_KEY = "admin-goals";
const GMETRIC = {
  students: ["👨‍🎓", "طلاب جدد"], notes: ["📚", "تسميعات"], sessions: ["🗓️", "حصص تمت"], exams: ["🏆", "محاولات اختبار"],
  posts: ["📰", "منشورات"], revenue: ["💰", "إيراد متوقع (دج)"], active: ["🟢", "باقات نشطة الآن"], manual: ["⭐", "هدف يدوي (أحدده بنفسي)"]
};
const goals = () => lsGet(GOALS_KEY, []);
const inPeriod = (g, k) => !!k && (g.period === "year" ? k.slice(0, 4) === String(g.key) : k === g.key);
function goalValue(g) {
  switch (g.metric) {
    case "students": return S.students.filter(s => inPeriod(g, mk(s.created_at))).length;
    case "notes": return S.notes.filter(n => inPeriod(g, mk(n.date || n.created_at))).length;
    case "sessions": return S.sessions.filter(x => x.done && inPeriod(g, String(x.session_date).slice(0, 7))).length;
    case "exams": return S.results.filter(r => inPeriod(g, mk(when(r)))).length;
    case "posts": return S.posts.filter(p => p.published !== false && inPeriod(g, mk(p.created_at))).length;
    case "revenue": return allPackages().filter(p => inPeriod(g, p.m)).reduce((t, p) => t + p.price, 0);
    case "active": return S.students.filter(s => pkgInfo(s).state === "active").length;
    default: return g.done ? 1 : 0;
  }
}
const goalTarget = g => (g.metric === "manual" ? 1 : Math.max(1, +g.target || 1));
const periodLabel = g => g.metric === "active" ? "الوضع الحالي" : g.period === "year" ? "عام " + g.key : new Date(+g.key.slice(0, 4), +g.key.slice(5, 7) - 1, 1).toLocaleDateString("ar-EG", { month: "long", year: "numeric" });
const periodOver = g => g.metric !== "active" && (g.period === "year" ? +g.key < new Date().getFullYear() : g.key < curMonth());
function goalState(g) {
  const v = goalValue(g), t = goalTarget(g), done = !!g.doneAt || v >= t;
  return { v, t, done, over: !done && periodOver(g), pct: Math.min(100, Math.round(v / t * 100)) };
}
/* يثبّت الإنجاز عند أول تحقق ليبقى «مكتملًا» حتى لو تغيّرت الأرقام لاحقًا */
function syncGoals() {
  const list = goals(), fresh = [];
  list.forEach(g => { if (!g.doneAt && goalState(g).done) { g.doneAt = new Date().toISOString(); fresh.push(g); } });
  if (fresh.length) lsSet(GOALS_KEY, list);
  return fresh;
}
function celebrate(list) {
  playSound("achieve");
  dialog({ type: "success", title: "🎉 مبارك! تحقق إنجاز جديد", message: "ما شاء الله، تم تحقيق " + (list.length > 1 ? "أهداف جديدة:" : "هدف جديد:"), html: summary(list.map(g => ["🏅 إنجاز", g.title])) });
}

function achievements() {
  const all = goals().map(g => ({ g, s: goalState(g) }));
  const run = all.filter(x => !x.s.done && !x.s.over), fin = all.filter(x => x.s.done), miss = all.filter(x => x.s.over);
  const rate = all.length ? Math.round(fin.length / all.length * 100) : 0;
  const card = ({ g, s }) => {
    const [ic, lbl] = GMETRIC[g.metric] || GMETRIC.manual, fm = v => (g.metric === "revenue" ? money(v) : v);
    const badge = s.done ? tag("✔ مكتمل" + (g.doneAt ? " · " + fmtDay(g.doneAt) : ""), "ok")
      : s.over ? tag("لم يتحقق — انتهت الفترة", "bad")
      : g.metric === "manual" ? tag("قيد التنفيذ", "warn") : tag("متبقٍ " + fm(Math.max(0, s.t - s.v)), "warn");
    return `<article class="gl ${s.done ? "is-done" : s.over ? "is-miss" : ""}">
      <div class="gl-ic">${s.done ? "🏅" : ic}</div>
      <div class="gl-body"><h3>${esc(g.title)}</h3><small class="muted">${ic} ${esc(lbl)} · ${esc(periodLabel(g))}</small>
        ${g.metric === "manual" ? "" : `<div class="gl-prog"><div class="bar"><i style="width:${s.pct}%"></i></div><div class="gl-nums"><b>${fm(s.v)}</b><span>من ${fm(s.t)}</span><em>${s.pct}٪</em></div></div>`}
        <div>${badge}</div></div>
      <div class="actions">${g.metric === "manual" ? `<button class="btn ${g.done ? "ghost" : "gold"} sm" data-act="goalToggle" data-id="${esc(g.id)}">${g.done ? "↩ تراجع" : "✔ تم الإنجاز"}</button>` : ""}
        <button class="btn ghost sm" data-act="goalForm" data-id="${esc(g.id)}">✏️</button><button class="btn danger sm" data-act="goalDel" data-id="${esc(g.id)}">🗑️</button></div></article>`;
  };
  const sec = (ttl, n, list, emptyHtml, cls = "") => `<section class="panel"><h2>${ttl} <span class="tag ${cls}">${n}</span></h2>${list.length ? `<div class="gl-grid">${list.map(card).join("")}</div>` : emptyHtml}</section>`;
  const st = (ic, n, l) => `<div class="stat static"><div class="s-ic">${ic}</div><div class="num">${n}</div><small>${l}</small></div>`;
  $("content").innerHTML = `
  <section class="hero hero-ach"><div class="hd-art hd-l">${art.heart()}</div><div class="hd-art hd-r">${art.mushaf()}</div>
    <div class="hd-body"><h2>🎯 صفحة الإنجازات</h2><p>حدّد ما تريد تحقيقه — عدد الطلاب، التسميعات، الحصص وغيرها — وسيُعلَّم الهدف «مكتملًا» تلقائيًا عند بلوغه.</p>
    <div class="ach-btns"><button class="btn gold" data-act="goalForm">➕ هدف جديد</button><button class="btn ghost" data-act="goalPreset">✨ أهداف مقترحة</button></div></div>${art.sky()}</section>
  <div class="stats">${st("🎯", all.length, "إجمالي الأهداف")}${st("🏅", fin.length, "أهداف مكتملة")}${st("⏳", run.length, "قيد التنفيذ")}${st("📊", rate + "٪", "نسبة الإنجاز")}</div>
  ${all.length ? "" : `<section class="panel">${empty("🎯", "لم تضف أهدافًا بعد. اضغط «أهداف مقترحة» لتبدأ بسرعة، أو «هدف جديد» لتحدد هدفك بنفسك.")}</section>`}
  ${all.length ? sec("⏳ أهداف قيد التنفيذ", run.length, run, empty("🌿", "لا توجد أهداف جارية."), "warn") : ""}
  ${fin.length ? sec("🏅 أهداف مكتملة", fin.length, fin, "", "ok") : ""}
  ${miss.length ? sec("🗂️ أرشيف: فترات انتهت ولم تتحقق", miss.length, miss, "", "bad") : ""}`;
}
function goalForm(id) {
  const y = new Date().getFullYear();
  const g = goals().find(x => x.id == id) || { metric: "students", period: "year", key: String(y), target: 10 };
  openModal(`${mhead(id ? "✏️ تعديل الهدف" : "🎯 هدف جديد")}
  <div class="form-grid">
    <div class="field full"><label>عنوان الهدف</label><input id="gl-t" class="input" value="${esc(g.title)}" placeholder="مثال: استقبال 50 طالبًا هذا العام"></div>
    <div class="field full"><label>نوع الإنجاز</label><select id="gl-met" class="select">${Object.entries(GMETRIC).map(([k, [ic, l]]) => `<option value="${k}" ${g.metric === k ? "selected" : ""}>${ic} ${l}</option>`).join("")}</select></div>
    <div class="field" id="gl-tg-f"><label>العدد المستهدف</label><input id="gl-n" class="input" type="number" min="1" inputmode="numeric" value="${esc(g.target)}"></div>
    <div class="field" id="gl-per-f"><label>الفترة</label><select id="gl-per" class="select"><option value="year" ${g.period === "year" ? "selected" : ""}>سنة</option><option value="month" ${g.period === "month" ? "selected" : ""}>شهر</option></select></div>
    <div class="field full" id="gl-y-f"><label>السنة</label><input id="gl-y" class="input" type="number" min="2020" max="2100" dir="ltr" value="${g.period === "year" ? esc(g.key) : y}"></div>
    <div class="field full" id="gl-m-f"><label>الشهر</label><input id="gl-m" class="input" type="month" dir="ltr" value="${g.period === "month" ? esc(g.key) : curMonth()}"></div>
    <div class="field full"><p class="muted" id="gl-note"></p></div>
  </div>
  <div class="form-actions"><button class="btn primary grow" data-act="saveGoal" data-id="${id ? esc(id) : ""}">✔ حفظ الهدف</button><button class="btn ghost" data-act="closeModal">إلغاء</button></div>`);
  syncGoalForm();
}
function syncGoalForm() {
  const met = $("gl-met")?.value, per = $("gl-per")?.value; if (!met) return;
  const act = met === "active", man = met === "manual";
  $("gl-tg-f").classList.toggle("hide", man);
  $("gl-per-f").classList.toggle("hide", act);
  $("gl-y-f").classList.toggle("hide", act || per !== "year");
  $("gl-m-f").classList.toggle("hide", act || per !== "month");
  $("gl-note").textContent = man ? "هدف يدوي: تضغط «تم الإنجاز» بنفسك عند تحقيقه." : act ? "يُقاس بعدد الباقات النشطة في اللحظة الحالية." : "يُحسب تلقائيًا من بيانات اللوحة، ويصبح «مكتملًا» عند بلوغ العدد المستهدف.";
}
function saveGoal(btn) {
  const id = btn.dataset.id || null, list = goals();
  const metric = val("gl-met"), period = metric === "active" ? "month" : val("gl-per");
  const key = metric === "active" ? curMonth() : period === "year" ? String(+val("gl-y") || new Date().getFullYear()) : (val("gl-m") || curMonth());
  const target = metric === "manual" ? 1 : Math.floor(+val("gl-n"));
  const title = val("gl-t");
  if (!title) return alertBox("warning", "من فضلك اكتب عنوان الهدف.");
  if (metric !== "manual" && !(target >= 1)) return alertBox("warning", "اكتب عددًا مستهدفًا أكبر من صفر.");
  const old = list.find(x => x.id == id);
  const g = { ...(old || {}), id: old ? old.id : String(Date.now()), title, metric, target, period, key };
  if (old && (old.metric !== metric || old.target !== target || old.period !== period || old.key !== key)) { g.doneAt = null; if (metric !== "manual") g.done = false; }
  if (old) list[list.indexOf(old)] = g; else { g.created = new Date().toISOString(); list.push(g); }
  lsSet(GOALS_KEY, list);
  closeModal(); render(); toast("تم حفظ الهدف", "success", 2500);
}
function goalToggle(b) {
  const list = goals(), g = list.find(x => x.id == b.dataset.id); if (!g) return;
  g.done = !g.done; g.doneAt = g.done ? new Date().toISOString() : null;
  lsSet(GOALS_KEY, list); render();
  if (g.done) celebrate([g]);
}
async function goalDel(b) {
  if (!await confirmBox("هل تريد حذف هذا الهدف؟", { title: "حذف الهدف", confirmText: "نعم، احذف", danger: true })) return;
  lsSet(GOALS_KEY, goals().filter(x => x.id != b.dataset.id)); render(); toast("تم حذف الهدف", "success", 2000);
}
function goalPreset() {
  const y = String(new Date().getFullYear()), list = goals();
  const presets = [
    ["استقبال 50 طالبًا جديدًا هذا العام", "students", 50, "year", y], ["تسجيل 300 مجلس تسميع هذا العام", "notes", 300, "year", y],
    ["إتمام 40 حصة هذا الشهر", "sessions", 40, "month", curMonth()], ["الوصول إلى 30 باقة نشطة", "active", 30, "month", curMonth()]
  ];
  let n = 0;
  presets.forEach(([title, metric, target, period, key], i) => { if (!list.some(g => g.title === title)) { list.push({ id: String(Date.now() + i), title, metric, target, period, key, created: new Date().toISOString() }); n++; } });
  lsSet(GOALS_KEY, list); render();
  toast(n ? `أُضيفت ${n} أهداف مقترحة — يمكنك تعديل أرقامها` : "الأهداف المقترحة موجودة بالفعل", n ? "success" : "info", 3500);
}

/* ================= الأحداث (تفويض واحد لكل الأزرار) ================= */
const DRAW = { students: drawStudents, studA: drawStudents, studB: drawStudents, notes: drawNotes, exams: drawExams, results: drawResults, sessions, sessP: sessions, sessD: sessions, posts: drawPosts };
const ACT = {
  nav: b => go(b.dataset.s),
  themeOpen, setTheme: b => { applyTheme(b.dataset.t); themeOpen(); },
  rqFilter: b => { S.f.rqs = b.dataset.v; requests(); },
  stFilter: b => { S.f.stf = b.dataset.v; S.lim.studA = PAGE; students(); },
  studentAdd: () => studentAddForm(), saveNewStudent, genCode: b => { const i = $(b.dataset.t); if (i) i.value = freeCode(); },
  notifFilter: b => { S.f.nfl = b.dataset.v; notifications(); },
  notifRead: b => { markRead([b.dataset.id]); render(); },
  notifReadAll: () => { markRead(buildNotifs().map(n => n.id)); render(); toast("تم تحديد كل التنبيهات كمقروءة", "success", 2000); },
  notifGo: b => { markRead([b.dataset.id]); go(b.dataset.s); },
  homeTab: b => { S.homeTab = b.dataset.t; home(); },
  createPlan, planSave, sbAuto: b => sbAuto(b.dataset.p), requestDel, pkgForm: b => pkgForm(b.dataset.id), pkgSave,
  menu: () => document.body.classList.toggle("menu-open"),
  soundToggle: b => { setMuted(!isMuted()); b.textContent = isMuted() ? "🔇" : "🔊"; if (!isMuted()) playSound("confirm"); toast(isMuted() ? "تم كتم المؤثرات الصوتية" : "تم تشغيل المؤثرات الصوتية", "info", 1800); },
  chartYear: b => { S.chartYear = +b.dataset.y; home(); },
  budgetForm, saveBudget,
  goalForm: b => goalForm(b.dataset.id), saveGoal, goalDel, goalToggle, goalPreset,
  refresh: async b => { const d = busy(b, "..."); await loadSubscription(); if (isSubscriptionActive()) await refresh(); else render(); d(); toast("تم تحديث البيانات", "success", 2000); },
  payPlaceholder: b => payPlaceholder(b),
  closeModal,
  copy: async b => { try { await navigator.clipboard.writeText(b.dataset.v); toast("تم نسخ «" + b.dataset.v + "»", "success", 2000); } catch (e) { toast("تعذّر النسخ، انسخه يدويًا: " + b.dataset.v, "info"); } },
  more: b => { const k = b.dataset.k; S.lim[k] = (S.lim[k] || PAGE) + PAGE; DRAW[k](); },
  studentForm: b => studentForm(b.dataset.id), saveStudent, studentDel: b => studentDel(b.dataset.id),
  note: b => noteForm(b.dataset.id), saveNote,
  noteDel: b => noteDel(b.dataset.id),
  examForm: b => examForm(b.dataset.id), saveExam, examToggle: b => examToggle(b.dataset.id), examDel: b => examDel(b.dataset.id),
  qForm: b => qForm(b.dataset.id), saveQ,
  addQ: () => { const l = $("qlist"); l.insertAdjacentHTML("beforeend", qBox({}, l.children.length)); renumber(); l.lastElementChild.scrollIntoView({ behavior: "smooth", block: "center" }); },
  delQ: b => { b.closest(".q-box").remove(); renumber(); },
  goResults: b => { S.f.rx = b.dataset.id; closeModal(); go("results"); },
  exportRes, resDel: b => resDel(b.dataset.id),
  postForm: b => postForm(b.dataset.id), savePost, postToggle: b => postToggle(b.dataset.id), postPin: b => postPin(b.dataset.id), postDel: b => postDel(b.dataset.id),
  teacherForm: b => teacherForm(b.dataset.id), saveTeacher, teacherDel: b => teacherDel(b.dataset.id),
  dayOpen: b => dayModal(b.dataset.d), saveSession,
  pickHour: b => { $("ss-tm").value = `${pad(b.dataset.h)}:00`; document.querySelectorAll(".ss-hr").forEach(x => x.classList.toggle("sel", x === b)); }, sessToggle, sessDel, sessEdit, sessEditSave, sessPostpone, sessPostponeSave,
  pickKind: b => { const el = $(b.dataset.i); if (!el) return; el.value = b.dataset.v; el.dispatchEvent(new Event("input", { bubbles: true })); },
  sessTab: b => { S.f.sessTab = b.dataset.v; S.lim.sessP = PAGE; sessions(); },
  monthNext: () => setMonth(shiftMonth(S.month || curMonth(), 1)),
  monthPrev: () => setMonth(shiftMonth(S.month || curMonth(), -1)),
  monthToday: () => setMonth(curMonth()),
  pickMonth: b => { try { b.querySelector("input").showPicker(); } catch (e) { /* المتصفح يفتحه بالنقر مباشرة */ } }
};
document.addEventListener("click", e => {
  const b = e.target.closest("[data-act]");
  if (b && ACT[b.dataset.act]) { e.preventDefault(); ACT[b.dataset.act](b); }
});
document.addEventListener("input", e => {
  { const m = /^(pk|pr)-[dtuhk]-\d+$/.exec(e.target.id || ""); if (m) sbCheck(m[1]); }
  if (e.target.dataset?.kind) e.target.closest(".kind-pick")?.querySelectorAll(".kind-chip").forEach(c => c.classList.toggle("on", c.dataset.v === e.target.value.trim()));
  if (e.target.id === "pp-dt" || e.target.id === "ed-dt") { const w = $(e.target.id + "-w"); if (w) w.textContent = e.target.value ? "يوم " + arDay(e.target.value) : ""; }
  const m = { sq: ["sq", "students"], nq: ["nq", "notes"], eq: ["eq", "exams"], rq: ["rq", "results"], pq: ["pq", "posts"] }[e.target.id];
  if (m) { S.f[m[0]] = e.target.value; S.lim[m[1]] = PAGE; DRAW[m[1]](); }
});
document.addEventListener("change", e => {
  if (e.target.dataset?.rst) setRequestStatus(e.target);
  { const m = /^(pk|pr)-[dtuhk]-\d+$/.exec(e.target.id || ""); if (m) sbCheck(m[1]); }
  if (e.target.dataset?.kind) e.target.closest(".kind-pick")?.querySelectorAll(".kind-chip").forEach(c => c.classList.toggle("on", c.dataset.v === e.target.value.trim()));
  if (e.target.id === "pp-dt" || e.target.id === "ed-dt") { const w = $(e.target.id + "-w"); if (w) w.textContent = e.target.value ? "يوم " + arDay(e.target.value) : ""; }
  if (e.target.id === "pk-plan") sbAuto("pk");
  if (e.target.id === "rqf") { S.f.rqs = e.target.value; requests(); }
  if (e.target.id === "nf") { S.f.nf = e.target.value; S.lim.notes = PAGE; drawNotes(); }
  if (e.target.id === "sfs") { S.f.sfs = e.target.value; S.lim.sessP = S.lim.sessD = PAGE; VIEWS[S.section](); }
  if (e.target.id === "sft") { S.f.sft = e.target.value; S.lim.sessP = S.lim.sessD = PAGE; VIEWS[S.section](); }
  if (e.target.id === "cal-mp" && e.target.value) setMonth(e.target.value);
  if (e.target.id === "pflt") { S.f.pflt = e.target.value; S.lim.posts = PAGE; drawPosts(); }
  if (e.target.id === "pty") syncPostForm();
  if (e.target.id === "gl-met" || e.target.id === "gl-per") syncGoalForm();
  if (e.target.id === "rx") { S.f.rx = e.target.value; S.lim.results = PAGE; drawResults(); }
  if (e.target.id === "ndate" && $("nd")) $("nd").value = arDay(e.target.value);
});
document.addEventListener("keydown", e => { if (e.key === "Escape" && !document.querySelector(".dlg-overlay")) { closeModal(); document.body.classList.remove("menu-open"); } });

/* ================= تنبيهات فورية (تتطلب تفعيل Realtime للجداول) ================= */
function listen() {
  if (!configured || !supabase?.channel) return;
  const onNew = async (msg) => { await load(); if (!modal().classList.contains("open")) render(); else setNav(); toast(msg(), "success", 7000); };
  try {
    supabase.channel("admin-live")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "exam_results" }, p =>
        onNew(() => { const r = S.results.find(x => x.id == p.new.id) || p.new; return `📝 أنهى ${r.students?.full_name || "أحد الطلاب"} اختبار «${r.exams?.title || ""}» بدرجة ${r.score}`; }))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "student_join_requests" }, p =>
        onNew(() => `📨 طلب انضمام جديد: ${p.new.full_name || ""}`))
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "students" }, p =>
        onNew(() => `🆕 انضم طالب جديد: ${p.new.full_name || ""}`))
      .subscribe();
  } catch (e) { /* التنبيهات الفورية اختيارية */ }
}

/* ================= بوابة دخول الإدارة =================
   عمليات UPDATE/DELETE الإدارية تتطلب جلسة Supabase Auth (authenticated).
   أنشئ حساب المسؤول من Supabase Dashboard > Authentication > Users.
*/
function showAdminLogin(message = "") {
  app.innerHTML = `
    <main style="min-height:100vh;display:grid;place-items:center;padding:24px;background:linear-gradient(135deg,#f6f2e5,#e5eee8);font-family:Cairo,sans-serif" dir="rtl">
      <form id="admin-login-form" style="width:min(100%,420px);box-sizing:border-box;background:#fff;border:1px solid #e7e1cf;border-radius:24px;padding:28px;box-shadow:0 16px 45px #12352a18">
        <div style="text-align:center;font-size:42px">🔐</div>
        <h2 style="text-align:center;color:#0a3a2c;margin:8px 0">دخول إدارة السراج المنير</h2>
        <p style="text-align:center;color:#68766f;margin:0 0 22px">سجّل الدخول بحساب المسؤول لمتابعة الطلبات وتعديلها بأمان.</p>
        ${message ? `<p role="alert" style="background:#fff0ee;color:#a52b20;padding:12px;border-radius:10px">${esc(message)}</p>` : ""}
        <label for="admin-email" style="display:block;margin:12px 0 6px;font-weight:700">البريد الإلكتروني</label>
        <input id="admin-email" type="email" autocomplete="username" required style="width:100%;box-sizing:border-box;padding:13px;border:1px solid #d9dfd8;border-radius:10px;font:inherit">
        <label for="admin-password" style="display:block;margin:14px 0 6px;font-weight:700">كلمة المرور</label>
        <input id="admin-password" type="password" autocomplete="current-password" required style="width:100%;box-sizing:border-box;padding:13px;border:1px solid #d9dfd8;border-radius:10px;font:inherit">
        <button id="admin-login-submit" type="submit" style="width:100%;margin-top:20px;padding:14px;border:0;border-radius:12px;background:#0a3a2c;color:white;font:700 16px Cairo,sans-serif">تسجيل الدخول</button>
        <p style="font-size:12px;color:#7b847f;line-height:1.8;margin:16px 0 0">إذا لم يكن لديك حساب مسؤول، أنشئه من Supabase → Authentication → Users. لا تستخدم مفتاح service_role داخل الصفحة.</p>
      </form>
    </main>`;
  $("admin-login-form")?.addEventListener("submit", async e => {
    e.preventDefault();
    const btn = $("admin-login-submit");
    btn.disabled = true; btn.textContent = "جارٍ التحقق...";
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: $("admin-email").value.trim(),
        password: $("admin-password").value
      });
      if (error) throw error;
      if (!data?.session) throw new Error("لم يتم إنشاء جلسة دخول. تحقق من حساب المسؤول.");
      if (isStudentAccount(data.session)) { await supabase.auth.signOut(); throw new Error("هذا حساب طالب وليس حساب مسؤول."); }
      await startAdmin();
    } catch (err) {
      showAdminLogin(err?.message || "تعذّر تسجيل الدخول.");
    }
  });
}

/* حسابات الطلاب (student-XXXX@example.com) لا تدخل لوحة الإدارة */
const isStudentAccount = session => /^student-\d+@example\.com$/i.test(session?.user?.email || "");

let adminStarted = false;
async function startAdmin() {
  if (adminStarted) return;
  adminStarted = true;
  shell();
  try {
    const { data } = await supabase.auth.getSession();
    const tok = data?.session?.access_token || "";
    let role = "anon (بدون جلسة)";
    try { role = JSON.parse(atob(tok.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role || role; } catch (e) { /* فك الرمز اختياري */ }
    S.who = `${data?.session?.user?.email || "—"} · role: ${role}`;
  } catch (e) { S.who = "تعذّر قراءة الجلسة"; }
  await loadSubscription();
  if (isSubscriptionActive()) await load();
  else S.section = "subscription";
  render();
  listen();
}

async function bootAdmin() {
  if (!configured || !supabase?.auth) {
    showAdminLogin("إعداد Supabase غير مكتمل. تحقق من ملف supabase.js وإعدادات المشروع.");
    return;
  }
  try {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    if (data?.session && isStudentAccount(data.session)) { await supabase.auth.signOut(); showAdminLogin("هذا حساب طالب وليس حساب مسؤول."); }
    else if (data?.session) await startAdmin();
    else showAdminLogin();
    supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_OUT" || !session) {
        if (!adminStarted) return;
        adminStarted = false;
        showAdminLogin("انتهت جلسة الدخول. سجّل الدخول مرة أخرى.");
      }
    });
  } catch (err) {
    showAdminLogin("تعذّر التحقق من جلسة الدخول: " + (err?.message || "خطأ غير معروف"));
  }
}

await bootAdmin();
