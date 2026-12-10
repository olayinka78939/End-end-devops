const API = "/api/deployments";
const STATUSES = ["pending", "in_progress", "succeeded", "failed", "rolled_back"];
const listEl = document.getElementById("list");
const statsEl = document.getElementById("stats");
const form = document.getElementById("create-form");
const formError = document.getElementById("form-error");
let currentEnv = "";

const label = (s) => s.replace("_", " ");

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") node.className = v;
    else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
    else node.setAttribute(k, v);
  }
  for (const c of children) node.append(c);
  return node;
}

async function request(url, options = {}) {
  const res = await fetch(url, { headers: { "Content-Type": "application/json" }, ...options });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function renderStats(rows) {
  const count = (s) => rows.filter((r) => r.status === s).length;
  statsEl.replaceChildren(
    el("span", {}, el("b", {}, String(rows.length)), "total"),
    el("span", {}, el("b", {}, String(count("succeeded"))), "succeeded"),
    el("span", {}, el("b", {}, String(count("failed"))), "failed"),
    el("span", {}, el("b", {}, String(count("in_progress") + count("pending"))), "open"),
  );
}

function renderItem(d) {
  const statusSelect = el("select", { "aria-label": `Status of ${d.service} ${d.version}`, onchange: (e) => updateStatus(d.id, e.target.value) },
    ...STATUSES.map((s) => { const o = el("option", { value: s }, label(s)); if (s === d.status) o.selected = true; return o; }));
  return el("article", { class: "item" },
    el("div", { class: "title" }, d.service, el("code", {}, d.version)),
    el("div", { class: "actions" }, statusSelect, el("button", { onclick: () => remove(d.id), "aria-label": "Delete deployment" }, "Delete")),
    el("div", { class: "meta" },
      el("span", { class: `badge env-${d.environment}` }, d.environment),
      el("span", { class: `badge st-${d.status}` }, label(d.status)),
      d.deployedBy ? el("span", {}, `by ${d.deployedBy}`) : "",
      el("time", { datetime: d.createdAt }, new Date(d.createdAt).toLocaleString()),
    ),
    d.notes ? el("p", { class: "notes" }, d.notes) : "",
  );
}

async function load() {
  try {
    const rows = await request(currentEnv ? `${API}?environment=${currentEnv}` : API);
    renderStats(rows);
    listEl.replaceChildren(...(rows.length ? rows.map(renderItem) : [el("p", { class: "empty" }, "No deployments yet. Log your first one.")]));
  } catch (err) {
    listEl.replaceChildren(el("p", { class: "empty" }, `Could not load deployments: ${err.message}`));
  }
}

async function updateStatus(id, status) {
  try { await request(`${API}/${id}`, { method: "PATCH", body: JSON.stringify({ status }) }); }
  catch (err) { alert(err.message); }
  load();
}

async function remove(id) {
  if (!confirm("Delete this deployment record?")) return;
  try { await request(`${API}/${id}`, { method: "DELETE" }); }
  catch (err) { alert(err.message); }
  load();
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  formError.textContent = "";
  const button = form.querySelector("button");
  button.disabled = true;
  try {
    await request(API, { method: "POST", body: JSON.stringify(Object.fromEntries(new FormData(form))) });
    form.reset();
    load();
  } catch (err) {
    formError.textContent = err.message;
  } finally {
    button.disabled = false;
  }
});

document.querySelectorAll(".filters button").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filters button").forEach((b) => b.classList.toggle("active", b === btn));
    currentEnv = btn.dataset.env;
    load();
  }),
);

async function health() {
  const set = (id, up) => document.getElementById(id).classList.add(up ? "up" : "down");
  set("tier-web", true);
  try {
    const res = await fetch("/api/health");
    const data = await res.json().catch(() => ({}));
    set("tier-api", true);
    set("tier-db", data.database === "up");
  } catch {
    set("tier-api", false);
    set("tier-db", false);
  }
}

health();
load();
