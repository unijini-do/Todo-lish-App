# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the App

No build step. Open `index.html` directly in a browser (double-click or `open index.html`). No server required.

To verify data layer behavior, open DevTools console after loading and use:

```js
__daylist.addTask('제목', 'work')   // 'work' | 'personal' | 'study'
__daylist.tasks                      // current in-memory array
__daylist.loadTasks()                // read from localStorage
```

## Architecture

Three files, no dependencies:

- **`app.js`** — data layer only; loaded last in HTML
- **`style.css`** — mobile-first styles, max-width 600px centered
- **`index.html`** — static shell with five empty containers; JS populates them at runtime

### Data Flow

`tasks` (module-level `let` array in `app.js`) is the single source of truth. Every mutation function (`addTask`, `updateTask`, `deleteTask`) modifies the array then immediately calls `saveTasks`. There is no explicit "sync" step — writes are always eager.

localStorage key: `"daylist:tasks"` → `JSON.stringify(Task[])`. Reads/writes are wrapped in `try-catch`; failures fall back to empty array or a console warning.

### Task Schema

```js
{
  id:        string,            // crypto.randomUUID() or Date.now()+rand fallback
  title:     string,
  category:  "work" | "personal" | "study",
  completed: boolean,
  createdAt: number,            // ms timestamp
  updatedAt: number
}
```

### HTML Containers (currently empty)

| Selector | Purpose |
|---|---|
| `.app-header` | Title, today's date, overall progress bar |
| `.input-area` | Text input + category select + add button |
| `.filter-area` | Category filter + status filter tabs |
| `.task-list` | Rendered task items |
| `.app-footer` | Summary counts (total / done / in-progress) |

## PRD Reference

`todo_app_PRD.md` contains the full product spec. Key constraints for MVP:

- CRUD + completion toggle + category badge + category/status filter + progress bar
- Deletion uses `window.confirm` (Undo toast is v2)
- Duplicate titles are allowed (items are identified by `id`)
- Empty-state message required when list is empty
- Progress bar must guard against division by zero

## Development Milestones (from PRD)

| Stage | Scope |
|---|---|
| M1 (done) | Data model + localStorage + add/render |
| M2 | Completion toggle + delete + edit |
| M3 | Category badge + category/status filter |
| M4 | Progress bars + UI polish + edge cases |
