// ── Supabase 설정 ─────────────────────────────────────────────
const SUPABASE_URL = "https://pxoiwuhzgzielkhhbjig.supabase.co";
const SUPABASE_KEY = "sb_publishable_jk_JOotQKas2gNHaGP7YNw_gPcvm0mQ";
const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

// ── 데이터 레이어 ─────────────────────────────────────────────

const LEGACY_STORAGE_KEY = "daylist:tasks";

function generateId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

function rowToTask(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    completed: row.completed,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

async function loadTasks() {
  const { data, error } = await db
    .from("todos")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    console.warn("loadTasks 실패:", error);
    return [];
  }
  return data.map(rowToTask);
}

async function migrateLegacyData() {
  const raw = localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) return;
  try {
    const legacy = JSON.parse(raw);
    if (!Array.isArray(legacy) || legacy.length === 0) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      return;
    }
    const rows = legacy.map((t) => ({
      id: t.id,
      title: t.title,
      category: t.category,
      completed: t.completed,
      created_at: t.createdAt,
      updated_at: t.updatedAt,
    }));
    const { error } = await db.from("todos").upsert(rows, { onConflict: "id" });
    if (!error) {
      localStorage.removeItem(LEGACY_STORAGE_KEY);
      showToast(`로컬 데이터 ${legacy.length}개를 Supabase로 마이그레이션했습니다`);
    }
  } catch (e) {
    console.warn("마이그레이션 실패:", e);
  }
}

async function addTask(title, category = "personal") {
  const now = Date.now();
  const task = {
    id: generateId(),
    title,
    category,
    completed: false,
    createdAt: now,
    updatedAt: now,
  };
  const { error } = await db.from("todos").insert({
    id: task.id,
    title: task.title,
    category: task.category,
    completed: task.completed,
    created_at: task.createdAt,
    updated_at: task.updatedAt,
  });
  if (error) {
    showToast("추가에 실패했습니다: " + error.message, "error");
    return null;
  }
  tasks.push(task);
  return task;
}

async function updateTask(id, changes) {
  const idx = tasks.findIndex((t) => t.id === id);
  if (idx === -1) return null;
  const updated = { ...tasks[idx], ...changes, updatedAt: Date.now() };
  const { error } = await db
    .from("todos")
    .update({
      title: updated.title,
      category: updated.category,
      completed: updated.completed,
      updated_at: updated.updatedAt,
    })
    .eq("id", id);
  if (error) {
    showToast("수정에 실패했습니다: " + error.message, "error");
    return null;
  }
  tasks[idx] = updated;
  return updated;
}

async function deleteTask(id) {
  const { error } = await db.from("todos").delete().eq("id", id);
  if (error) {
    showToast("삭제에 실패했습니다: " + error.message, "error");
    return false;
  }
  tasks = tasks.filter((t) => t.id !== id);
  return true;
}

let tasks = [];

// ── UI 상수 & 상태 ─────────────────────────────────────────────

const CATEGORY_LABELS = { work: "업무", personal: "개인", study: "공부" };

const CATEGORY_FILTERS = [
  { value: "all",      label: "전체" },
  { value: "work",     label: "업무" },
  { value: "personal", label: "개인" },
  { value: "study",    label: "공부" },
];
const STATUS_FILTERS = [
  { value: "all",       label: "전체" },
  { value: "active",    label: "진행중" },
  { value: "completed", label: "완료" },
];
const SORT_OPTIONS = [
  { value: "newest",     label: "최신순" },
  { value: "oldest",     label: "오래된순" },
  { value: "name",       label: "이름순" },
  { value: "incomplete", label: "미완료 먼저" },
];

let filterCategory = "all";
let filterStatus   = "all";
let sortOrder      = "newest";

// ── 렌더: 헤더 ────────────────────────────────────────────────

function renderHeader() {
  const container = document.querySelector(".app-header");
  container.innerHTML = "";

  const titleRow = document.createElement("div");
  titleRow.className = "header-title-row";

  const h1 = document.createElement("h1");
  h1.className = "app-title";
  h1.textContent = "DayList";

  const d = new Date();
  const dateEl = document.createElement("span");
  dateEl.className = "header-date";
  dateEl.textContent = `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, "0")}.${String(d.getDate()).padStart(2, "0")}`;

  titleRow.append(h1, dateEl);

  const total = tasks.length;
  const done  = tasks.filter((t) => t.completed).length;
  const pct   = total === 0 ? 0 : Math.round((done / total) * 100);

  const progressWrap = document.createElement("div");
  progressWrap.className = "progress-wrap";

  const barBg = document.createElement("div");
  barBg.className = "progress-bar-bg";
  const barFill = document.createElement("div");
  barFill.className = "progress-bar-fill";
  barFill.style.width = `${pct}%`;
  barBg.appendChild(barFill);

  const pctText = document.createElement("span");
  pctText.className = "progress-text";
  pctText.textContent = `${pct}% (${done}/${total})`;

  progressWrap.append(barBg, pctText);

  const catRow = document.createElement("div");
  catRow.className = "cat-progress-row";

  Object.entries(CATEGORY_LABELS).forEach(([cat, label]) => {
    const catTasks = tasks.filter((t) => t.category === cat);
    const catDone  = catTasks.filter((t) => t.completed).length;
    const item = document.createElement("span");
    item.className = "cat-stat";
    item.textContent = `${label} ${catDone}/${catTasks.length}`;
    catRow.appendChild(item);
  });

  container.append(titleRow, progressWrap, catRow);
}

// ── 렌더: 필터 & 정렬 ──────────────────────────────────────────

function renderFilters() {
  const container = document.querySelector(".filter-area");
  container.innerHTML = "";

  function makeRow(options, current, onSelect, extraClass = "") {
    const row = document.createElement("div");
    row.className = "filter-row" + (extraClass ? " " + extraClass : "");
    options.forEach(({ value, label }) => {
      const btn = document.createElement("button");
      btn.className = "filter-btn" + (current === value ? " active" : "");
      btn.textContent = label;
      btn.addEventListener("click", () => { onSelect(value); renderAll(); });
      row.appendChild(btn);
    });
    return row;
  }

  container.append(
    makeRow(CATEGORY_FILTERS, filterCategory, (v) => { filterCategory = v; }),
    makeRow(STATUS_FILTERS,   filterStatus,   (v) => { filterStatus   = v; }),
    makeRow(SORT_OPTIONS,     sortOrder,      (v) => { sortOrder      = v; }, "filter-row--sort"),
  );
}

// ── 렌더: 목록 ────────────────────────────────────────────────

function renderTasks() {
  const container = document.querySelector(".task-list");
  container.innerHTML = "";

  const sorted = [...tasks].sort((a, b) => {
    switch (sortOrder) {
      case "oldest":     return a.createdAt - b.createdAt;
      case "name":       return a.title.localeCompare(b.title, "ko");
      case "incomplete": return Number(a.completed) - Number(b.completed);
      default:           return b.createdAt - a.createdAt;
    }
  });

  const filtered = sorted.filter((task) => {
    const catOk =
      filterCategory === "all" || task.category === filterCategory;
    const statusOk =
      filterStatus === "all" ||
      (filterStatus === "active"    && !task.completed) ||
      (filterStatus === "completed" &&  task.completed);
    return catOk && statusOk;
  });

  if (filtered.length === 0) {
    const empty = document.createElement("p");
    empty.className = "task-empty";
    empty.textContent =
      tasks.length === 0 ? "할 일이 없습니다" : "조건에 맞는 할 일이 없습니다";
    container.appendChild(empty);
    return;
  }

  filtered.forEach((task) => {
    const item = document.createElement("div");
    item.className = "task-item" + (task.completed ? " completed" : "");
    item.dataset.id = task.id;

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-checkbox";
    checkbox.checked = task.completed;
    checkbox.addEventListener("change", async () => {
      await updateTask(task.id, { completed: checkbox.checked });
      renderAll();
    });

    const badge = document.createElement("span");
    badge.className = `task-category category--${task.category}`;
    badge.textContent = CATEGORY_LABELS[task.category];

    const titleEl = document.createElement("span");
    titleEl.className = "task-title";
    titleEl.textContent = task.title;
    titleEl.title = task.title;
    titleEl.addEventListener("dblclick", () => enterEditMode(item, task));

    const editBtn = document.createElement("button");
    editBtn.className = "task-edit";
    editBtn.textContent = "✏";
    editBtn.setAttribute("aria-label", "수정");
    editBtn.addEventListener("click", () => enterEditMode(item, task));

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "task-delete";
    deleteBtn.textContent = "×";
    deleteBtn.setAttribute("aria-label", "삭제");
    deleteBtn.addEventListener("click", async () => {
      if (window.confirm(`"${task.title}"을(를) 삭제할까요?`)) {
        const ok = await deleteTask(task.id);
        if (ok) renderAll();
      }
    });

    item.append(checkbox, badge, titleEl, editBtn, deleteBtn);
    container.appendChild(item);
  });
}

// ── 인라인 편집 모드 ───────────────────────────────────────────

function enterEditMode(item, task) {
  item.innerHTML = "";
  item.classList.add("editing");
  item.classList.remove("completed");

  const input = document.createElement("input");
  input.type = "text";
  input.className = "edit-input";
  input.value = task.title;

  const select = document.createElement("select");
  select.className = "edit-select";
  Object.entries(CATEGORY_LABELS).forEach(([value, label]) => {
    const opt = document.createElement("option");
    opt.value = value;
    opt.textContent = label;
    if (value === task.category) opt.selected = true;
    select.appendChild(opt);
  });

  const saveBtn = document.createElement("button");
  saveBtn.className = "edit-save";
  saveBtn.textContent = "저장";

  const cancelBtn = document.createElement("button");
  cancelBtn.className = "edit-cancel";
  cancelBtn.textContent = "취소";

  async function save() {
    const newTitle = input.value.trim();
    if (!newTitle) {
      input.classList.remove("shake");
      void input.offsetWidth;
      input.classList.add("shake");
      input.focus();
      return;
    }
    const result = await updateTask(task.id, { title: newTitle, category: select.value });
    if (result) renderAll();
  }

  saveBtn.addEventListener("click", save);
  cancelBtn.addEventListener("click", () => renderAll());
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter")  save();
    if (e.key === "Escape") renderAll();
  });
  input.addEventListener("animationend", () => input.classList.remove("shake"));

  item.append(input, select, saveBtn, cancelBtn);
  input.focus();
  input.select();
}

// ── 렌더: 푸터 ────────────────────────────────────────────────

function renderFooter() {
  const container = document.querySelector(".app-footer");
  container.innerHTML = "";

  const total  = tasks.length;
  const done   = tasks.filter((t) => t.completed).length;
  const active = total - done;

  const summary = document.createElement("p");
  summary.className = "footer-summary";
  summary.textContent = `총 ${total}개 · 완료 ${done} · 진행중 ${active}`;

  const actions = document.createElement("div");
  actions.className = "footer-actions";

  const exportBtn = document.createElement("button");
  exportBtn.className = "footer-btn";
  exportBtn.textContent = "내보내기";
  exportBtn.addEventListener("click", exportData);

  const importBtn = document.createElement("button");
  importBtn.className = "footer-btn";
  importBtn.textContent = "가져오기";
  importBtn.addEventListener("click", () =>
    document.getElementById("import-file-input").click()
  );

  actions.append(exportBtn, importBtn);
  container.append(summary, actions);
}

// ── 통합 렌더 ─────────────────────────────────────────────────

function renderAll() {
  renderHeader();
  renderFilters();
  renderTasks();
  renderFooter();
}

// ── 입력 처리 ─────────────────────────────────────────────────

async function handleAddTask() {
  const input  = document.getElementById("task-input");
  const select = document.getElementById("category-select");
  const title  = input.value.trim();

  if (!title) {
    input.classList.remove("shake");
    void input.offsetWidth;
    input.classList.add("shake");
    input.focus();
    return;
  }

  const result = await addTask(title, select.value);
  if (result) {
    input.value = "";
    select.value = "personal";
    renderAll();
    input.focus();
  }
}

// ── 내보내기 / 가져오기 ────────────────────────────────────────

function exportData() {
  const json = JSON.stringify(tasks, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href     = url;
  a.download = `daylist-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

function importData(e) {
  const file = e.target.files[0];
  e.target.value = "";
  if (!file) return;

  const reader = new FileReader();
  reader.onload = async (ev) => {
    try {
      const imported = JSON.parse(ev.target.result);
      if (!Array.isArray(imported)) throw new Error("배열 형식이 아닙니다");
      const valid = imported.every(
        (t) =>
          t.id &&
          typeof t.title === "string" &&
          t.category &&
          typeof t.completed === "boolean"
      );
      if (!valid) throw new Error("유효하지 않은 항목이 포함되어 있습니다");
      if (
        !window.confirm(
          `${imported.length}개의 할 일을 가져옵니다.\n기존 데이터를 모두 덮어씁니다. 계속할까요?`
        )
      )
        return;

      const { error: delError } = await db.from("todos").delete().neq("id", "__none__");
      if (delError) throw delError;

      const rows = imported.map((t) => ({
        id: t.id,
        title: t.title,
        category: t.category,
        completed: t.completed,
        created_at: t.createdAt ?? Date.now(),
        updated_at: t.updatedAt ?? Date.now(),
      }));
      const { error: insError } = await db.from("todos").insert(rows);
      if (insError) throw insError;

      tasks = imported;
      renderAll();
      showToast(`${imported.length}개의 할 일을 가져왔습니다`);
    } catch (err) {
      showToast(`가져오기 실패: ${err.message}`, "error");
    }
  };
  reader.readAsText(file);
}

// ── 토스트 알림 ───────────────────────────────────────────────

function showToast(message, type = "info") {
  const existing = document.querySelector(".toast");
  if (existing) existing.remove();

  const toast = document.createElement("div");
  toast.className = `toast toast--${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);

  requestAnimationFrame(() =>
    requestAnimationFrame(() => toast.classList.add("toast--show"))
  );

  setTimeout(() => {
    toast.classList.remove("toast--show");
    toast.addEventListener("transitionend", () => toast.remove(), { once: true });
  }, 3000);
}

// ── 초기화 ────────────────────────────────────────────────────

document.addEventListener("DOMContentLoaded", async () => {
  const input = document.getElementById("task-input");

  document.getElementById("add-btn").addEventListener("click", handleAddTask);
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") handleAddTask();
  });
  input.addEventListener("animationend", () => input.classList.remove("shake"));

  const importFileInput = document.createElement("input");
  importFileInput.type = "file";
  importFileInput.id = "import-file-input";
  importFileInput.accept = ".json";
  importFileInput.style.cssText =
    "position:fixed;top:-100px;left:-100px;opacity:0;pointer-events:none;";
  importFileInput.addEventListener("change", importData);
  document.body.appendChild(importFileInput);

  await migrateLegacyData();
  tasks = await loadTasks();
  renderAll();
});

// ── 콘솔 확인용 헬퍼 ──────────────────────────────────────────
window.__daylist = {
  loadTasks, addTask, updateTask, deleteTask,
  exportData, renderAll,
  get tasks() { return tasks; },
};
