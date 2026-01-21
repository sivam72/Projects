// script.js
const KEY = "medicines_v2";
const HISTORY_KEY = "medicine_history_v2";

const $ = (id) => document.getElementById(id);

const formatDate = (d) => {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
};

const formatPrettyDate = (d) => {
  return d.toLocaleDateString(undefined, {
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric"
  });
};

const loadMeds = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) || []; }
  catch { return []; }
};

const saveMeds = (arr) => localStorage.setItem(KEY, JSON.stringify(arr));

const loadHistory = () => {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY)) || []; }
  catch { return []; }
};

const saveHistory = (arr) => localStorage.setItem(HISTORY_KEY, JSON.stringify(arr));

const toast = (title, msg) => {
  $("toastTitle").textContent = title;
  $("toastMsg").textContent = msg;
  const t = $("toast");
  t.classList.add("show");
  t.setAttribute('aria-hidden','false');
  // move focus to toast briefly so screen readers announce it
  t.focus();
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => { t.classList.remove("show"); t.setAttribute('aria-hidden','true'); }, 4200);
};

$("toastClose").addEventListener("click", () => { const t = $("toast"); t.classList.remove("show"); t.setAttribute('aria-hidden','true'); t.blur(); });

// Tabs / Pages
document.querySelectorAll("[data-page]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const pageId = btn.getAttribute("data-page");
    // update tab selection for assistive tech
    document.querySelectorAll("[data-page]").forEach(b => b.setAttribute("aria-selected", "false"));
    btn.setAttribute("aria-selected", "true");
    document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
    const page = $(pageId);
    page.classList.add("active");
    // focus the page for keyboard users
    page.setAttribute("tabindex", "-1");
    page.focus();
    renderAll();
  });
});

// Notifications
function updateNotifyStatus() {
  let text = "Notifications not supported";
  let dotColor = "var(--bad)";

  if ("Notification" in window) {
    if (Notification.permission === "granted") {
      text = "Notifications enabled";
      dotColor = "var(--ok)";
    } else if (Notification.permission === "denied") {
      text = "Notifications blocked";
      dotColor = "var(--bad)";
    } else {
      text = "Notifications pending";
      dotColor = "var(--warn)";
    }
  }

  $("statusText").textContent = text;
  document.querySelector(".dot").style.background = dotColor;
}

async function enableNotifications() {
  if (!("Notification" in window)) {
    toast("Not Supported", "Your browser does not support notifications.");
    return;
  }
  const p = await Notification.requestPermission();
  updateNotifyStatus();
  if (p === "granted") toast("Enabled ✅", "Notifications are enabled now.");
  if (p === "denied") toast("Blocked ❌", "Enable from browser settings.");
}

function showNotification(title, body) {
  toast(title, body);
  if ("Notification" in window && Notification.permission === "granted") {
    try { new Notification(title, { body }); } catch (e) {}
  }
}

$("btnNotify").addEventListener("click", enableNotifications);
$("btnTest").addEventListener("click", () => {
  showNotification("Test Reminder ⏰", "This is how your reminder will appear.");
});

// Form (Add + Edit)
function setTodayDefaults() {
  const now = new Date();
  $("startDate").value = formatDate(now);
  $("endDate").value = formatDate(now);

  if (!$("medTime").value) {
    const hh = String(now.getHours()).padStart(2, "0");
    const mm = String(now.getMinutes()).padStart(2, "0");
    $("medTime").value = `${hh}:${mm}`;
  }
}
$("btnToday").addEventListener("click", setTodayDefaults);

function resetForm() {
  $("editId").value = "";
  $("medForm").reset();
  setTodayDefaults();
  $("formTitle").textContent = "➕ Add Medicine";
  $("formSub").textContent = "Set medicine + time + tablets count";
  $("saveBtn").textContent = "Save Medicine";
  $("btnCancelEdit").style.display = "none";
}
$("btnCancelEdit").addEventListener("click", resetForm);

$("medForm").addEventListener("submit", (e) => {
  e.preventDefault();

  const id = $("editId").value;
  const name = $("medName").value.trim();
  const dose = $("medDose").value.trim();
  const time = $("medTime").value;
  const start = $("startDate").value;
  const end = $("endDate").value;
  const type = $("medType").value;

  const stock = Number($("medStock").value);
  const lowStock = Number($("medLowStock").value);

  if (!name || !dose || !time || !start || !end) {
    toast("Missing Fields", "Please fill all inputs.");
    return;
  }
  if (end < start) {
    toast("Invalid Date", "End date must be after start date.");
    return;
  }
  if (isNaN(stock) || stock < 0 || isNaN(lowStock) || lowStock < 0) {
    toast("Invalid Stock", "Stock values must be 0 or more.");
    return;
  }

  const meds = loadMeds();

  if (id) {
    const idx = meds.findIndex((m) => m.id === id);
    if (idx !== -1) {
      meds[idx] = { ...meds[idx], name, dose, time, start, end, type, stock, lowStock };
      saveMeds(meds);
      toast("Updated ✅", `${name} updated`);
    }
  } else {
    meds.push({
      id: crypto.randomUUID(),
      name, dose, time, start, end, type,
      stock, lowStock,
      createdAt: Date.now()
    });
    saveMeds(meds);
    toast("Saved ✅", `${name} added for ${time}`);
  }

  resetForm();
  renderAll();
});

// CRUD
function deleteMed(id) {
  const meds = loadMeds().filter((m) => m.id !== id);
  saveMeds(meds);
  toast("Deleted", "Medicine removed.");
  renderAll();
}

function editMed(id) {
  const meds = loadMeds();
  const med = meds.find((m) => m.id === id);
  if (!med) return;

  $("editId").value = med.id;
  $("medName").value = med.name;
  $("medDose").value = med.dose;
  $("medTime").value = med.time;
  $("startDate").value = med.start;
  $("endDate").value = med.end;
  $("medType").value = med.type;
  $("medStock").value = med.stock ?? 0;
  $("medLowStock").value = med.lowStock ?? 0;

  $("formTitle").textContent = "✏ Edit Medicine";
  $("formSub").textContent = "Update details and save changes";
  $("saveBtn").textContent = "Update Medicine";
  $("btnCancelEdit").style.display = "inline-block";

  document.querySelectorAll(".page").forEach((p) => p.classList.remove("active"));
  $("todayPage").classList.add("active");

  toast("Edit Mode", "Now edit and update the medicine.");
}

$("btnClearAll").addEventListener("click", () => {
  const meds = loadMeds();
  if (meds.length === 0) {
    toast("No Data", "Nothing to clear.");
    return;
  }
  if (confirm("Delete all medicines + history?")) {
    localStorage.removeItem(KEY);
    localStorage.removeItem(HISTORY_KEY);
    toast("Cleared", "All medicines removed.");
    resetForm();
    renderAll();
  }
});

$("btnRefresh").addEventListener("click", renderAll);

// History + Stock Reduce
function markHistory(med, status) {
  const history = loadHistory();
  history.unshift({
    id: crypto.randomUUID(),
    medId: med.id,
    name: med.name,
    time: med.time,
    dose: med.dose,
    type: med.type,
    status,
    date: formatDate(new Date()),
    at: Date.now()
  });
  saveHistory(history);

  if (status === "TAKEN") {
    const meds = loadMeds();
    const idx = meds.findIndex((m) => m.id === med.id);
    if (idx !== -1) {
      meds[idx].stock = Math.max(0, Number(meds[idx].stock || 0) - 1);
      saveMeds(meds);

      const current = meds[idx].stock;
      const low = Number(meds[idx].lowStock || 0);

      if (current <= low) {
        showNotification("Refill Alert ⚠", `${med.name} stock is low (${current}). Please refill!`);
      }
    }
  }

  toast("Saved", `${med.name} marked as ${status}`);
  renderAll();
}

$("btnClearHistory").addEventListener("click", () => {
  const h = loadHistory();
  if (h.length === 0) {
    toast("No History", "Nothing to clear.");
    return;
  }
  if (confirm("Clear all history?")) {
    localStorage.removeItem(HISTORY_KEY);
    toast("Cleared", "History removed.");
    renderAll();
  }
});

// Rendering
function inDateRange(today, startStr, endStr) {
  const t = formatDate(today);
  return (t >= startStr && t <= endStr);
}

function toDateTimeForToday(timeStr) {
  const [h, m] = timeStr.split(":").map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return d;
}

function minutesDiff(a, b) {
  return Math.round((a.getTime() - b.getTime()) / 60000);
}

function iconForType(type) {
  const map = { Tablet:"💊", Syrup:"🥤", Capsule:"🧴", Injection:"💉", Drops:"💧" };
  return map[type] || "💊";
}

function buildItem(med, mode = "today") {
  const item = document.createElement("div");
  item.className = "item";

  const left = document.createElement("div");
  left.className = "left";

  const badge = document.createElement("div");
  badge.className = "badge";
  badge.textContent = iconForType(med.type);

  const meta = document.createElement("div");
  meta.className = "meta";

  const title = document.createElement("h3");
  title.textContent = med.name;

  const stock = Number(med.stock ?? 0);
  const low = Number(med.lowStock ?? 0);

  const desc = document.createElement("p");
  desc.textContent = `${med.type} • Dose: ${med.dose} • Stock: ${stock} • Active: ${med.start} → ${med.end}`;

  meta.appendChild(title);
  meta.appendChild(desc);

  left.appendChild(badge);
  left.appendChild(meta);

  const right = document.createElement("div");
  right.className = "right";

  const chip = document.createElement("span");
  chip.className = "chip";
  chip.textContent = `⏰ ${med.time}`;
  right.appendChild(chip);

  const stockChip = document.createElement("span");
  stockChip.className = "chip";
  stockChip.textContent = `📦 ${stock}`;
  right.appendChild(stockChip);

  if (mode === "today") {
    const ok = document.createElement("button");
    ok.type = 'button'; ok.className = "act ok";
    ok.textContent = "Taken ✅";
    ok.setAttribute('aria-label', `Mark ${med.name} as taken`);
    ok.onclick = () => markHistory(med, "TAKEN");

    const bad = document.createElement("button");
    bad.type = 'button'; bad.className = "act bad";
    bad.textContent = "Missed ❌";
    bad.setAttribute('aria-label', `Mark ${med.name} as missed`);
    bad.onclick = () => markHistory(med, "MISSED");

    const edit = document.createElement("button");
    edit.type = 'button'; edit.className = "act warn";
    edit.textContent = "Edit ✏";
    edit.setAttribute('aria-label', `Edit ${med.name}`);
    edit.onclick = () => editMed(med.id);

    const del = document.createElement("button");
    del.type = 'button'; del.className = "act";
    del.textContent = "Delete";
    del.setAttribute('aria-label', `Delete ${med.name}`);
    del.onclick = () => deleteMed(med.id);

    right.appendChild(ok);
    right.appendChild(bad);
    right.appendChild(edit);
    right.appendChild(del);
  }

  item.appendChild(left);
  item.appendChild(right);

  if (stock <= low) {
    item.style.borderColor = "rgba(255,204,102,.35)";
  }

  return item;
}

function renderToday() {
  const list = $("todayList");
  list.innerHTML = "";

  const meds = loadMeds();
  const today = new Date();

  const activeToday = meds
    .filter((m) => inDateRange(today, m.start, m.end))
    .sort((a, b) => a.time.localeCompare(b.time));

  if (activeToday.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.innerHTML = `No medicines scheduled for today.<br/>Add a medicine ✅`;
    list.appendChild(empty);
    return;
  }

  activeToday.forEach((m) => list.appendChild(buildItem(m, "today")));
}

function renderUpcoming() {
  const list = $("upcomingList");
  list.innerHTML = "";

  const meds = loadMeds();
  const now = new Date();
  const today = new Date();

  const active = meds
    .filter((m) => inDateRange(today, m.start, m.end))
    .map((m) => {
      const dt = toDateTimeForToday(m.time);
      let diff = minutesDiff(dt, now);
      if (diff < 0) diff += 1440;
      return { ...m, diff };
    })
    .sort((a, b) => a.diff - b.diff)
    .filter((m) => m.diff <= 1440);

  if (active.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No upcoming reminders in the next 24 hours.";
    list.appendChild(empty);
    return;
  }

  active.slice(0, 6).forEach((m) => {
    const item = buildItem(m, "upcoming");

    const extra = document.createElement("span");
    extra.className = "chip";
    const hr = Math.floor(m.diff / 60);
    const min = m.diff % 60;
    extra.textContent = hr > 0 ? `in ${hr}h ${min}m` : `in ${min}m`;

    item.querySelector(".right").appendChild(extra);
    list.appendChild(item);
  });
}

function renderHistory() {
  const list = $("historyList");
  list.innerHTML = "";

  const history = loadHistory();

  if (history.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No history yet. Mark Taken/Missed to see logs.";
    list.appendChild(empty);
    return;
  }

  history.slice(0, 50).forEach((h) => {
    const item = document.createElement("div");
    item.className = "item";

    const left = document.createElement("div");
    left.className = "left";

    const badge = document.createElement("div");
    badge.className = "badge";
    badge.textContent = h.status === "TAKEN" ? "✅" : "❌";

    const meta = document.createElement("div");
    meta.className = "meta";

    const title = document.createElement("h3");
    title.textContent = `${h.name} (${h.type})`;

    const desc = document.createElement("p");
    desc.textContent = `${h.status} • Dose: ${h.dose} • Time: ${h.time} • ${new Date(h.at).toLocaleString()}`;

    meta.appendChild(title);
    meta.appendChild(desc);

    left.appendChild(badge);
    left.appendChild(meta);

    const right = document.createElement("div");
    right.className = "right";

    const chip = document.createElement("span");
    chip.className = "chip";
    chip.textContent = `📅 ${h.date}`;

    right.appendChild(chip);

    item.appendChild(left);
    item.appendChild(right);

    list.appendChild(item);
  });
}

function renderHeaderDate() {
  $("todayLabel").textContent = formatPrettyDate(new Date());
}

function renderAll() {
  updateNotifyStatus();
  renderHeaderDate();

  if ($("todayPage").classList.contains("active")) {
    renderToday();
    renderUpcoming();
  }
  if ($("historyPage").classList.contains("active")) {
    renderHistory();
  }
}

// Reminder Engine
const firedToday = new Set();

function reminderKey(med) {
  return `${formatDate(new Date())}__${med.id}__${med.time}`;
}

function checkReminders() {
  const meds = loadMeds();
  const now = new Date();
  const today = new Date();

  meds.forEach((m) => {
    if (!inDateRange(today, m.start, m.end)) return;

    const dt = toDateTimeForToday(m.time);
    const diff = minutesDiff(dt, now);

    if (diff === 0 || diff === 1) {
      const key = reminderKey(m);
      if (firedToday.has(key)) return;

      firedToday.add(key);
      showNotification("Medicine Time 💊", `${m.name} • Dose: ${m.dose} • Time: ${m.time}`);
    }
  });

  if (now.getHours() === 0 && now.getMinutes() === 0) firedToday.clear();
}

// Init
function init() {
  setTodayDefaults();
  updateNotifyStatus();
  renderAll();
  checkReminders();
  setInterval(checkReminders, 20000);
}
init();


// ✅ Register Service Worker (PWA)
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js")
      .then(() => console.log("Service Worker Registered ✅"))
      .catch((err) => console.log("Service Worker Failed ❌", err));
  });
}
