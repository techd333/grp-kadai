"use strict";

const STORAGE_KEY = "grp-kadai.todos";

const EMPTY_MESSAGES = {
  all: "タスクはありません。上の欄から追加してください。",
  active: "未完了のタスクはありません。",
  completed: "完了済みのタスクはありません。",
};

const form = document.getElementById("add-form");
const input = document.getElementById("new-todo");
const list = document.getElementById("todo-list");
const filters = document.getElementById("filters");
const empty = document.getElementById("empty");
const count = document.getElementById("count");
const clearButton = document.getElementById("clear-completed");

// todo: { id: string, text: string, completed: boolean }
let todos = load();
let filter = "all";
let editingId = null;

function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function save(nextTodos) {
  todos = nextTodos;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  } catch (error) {
    // 保存できない環境でも、画面上の操作は続けられるようにする
    console.error("タスクを保存できませんでした", error);
  }
}

function update(nextTodos) {
  save(nextTodos);
  render();
}

function createId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function createButton(label, className, todo, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.textContent = label;
  button.setAttribute("aria-label", `「${todo.text}」を${label}`);
  button.addEventListener("click", onClick);
  return button;
}

function createItem(todo) {
  const item = document.createElement("li");
  item.dataset.id = todo.id;
  item.classList.toggle("completed", todo.completed);

  if (todo.id === editingId) {
    item.append(createEditor(todo));
    return item;
  }

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.checked = todo.completed;
  checkbox.addEventListener("change", () => {
    update(todos.map((t) => (t.id === todo.id ? { ...t, completed: !t.completed } : t)));
    focusIn(todo.id, "input");
  });

  const text = document.createElement("span");
  text.textContent = todo.text;

  const label = document.createElement("label");
  label.append(checkbox, text);

  item.append(
    label,
    createButton("編集", "edit", todo, () => {
      editingId = todo.id;
      render();
      list.querySelector('input[type="text"]').select();
    }),
    createButton("削除", "delete", todo, () => {
      update(todos.filter((t) => t.id !== todo.id));
      input.focus();
    }),
  );
  return item;
}

function createEditor(todo) {
  const editor = document.createElement("input");
  editor.type = "text";
  editor.value = todo.text;
  editor.maxLength = 200;
  editor.setAttribute("aria-label", "タスクを編集");

  const finish = (shouldSave) => {
    // 入力欄が消えるときの blur による二重実行を防ぐ
    if (editingId !== todo.id) return;
    editingId = null;
    const text = editor.value.trim();
    const next = shouldSave && text ? { ...todo, text } : todo;
    save(todos.map((t) => (t.id === todo.id ? next : t)));
    // 全体を再描画すると、編集中に押した他のボタンのクリックが失われるため、この行だけ差し替える
    editor.closest("li")?.replaceWith(createItem(next));
  };

  editor.addEventListener("blur", () => finish(true));
  editor.addEventListener("keydown", (event) => {
    // 日本語入力の変換確定・取り消しは無視する
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === "Enter" || event.key === "Escape") {
      // フォーカス移動先の編集ボタンが、同じ Enter で押されるのを防ぐ
      event.preventDefault();
      finish(event.key === "Enter");
      focusIn(todo.id, ".edit");
    }
  });
  return editor;
}

// 再描画で失われたフォーカスを、対象タスク内の要素に戻す
function focusIn(id, selector) {
  const item = [...list.children].find((li) => li.dataset.id === id);
  (item?.querySelector(selector) ?? input).focus();
}

function render() {
  const visible = todos.filter(
    (todo) => filter === "all" || todo.completed === (filter === "completed"),
  );
  const remaining = todos.filter((todo) => !todo.completed).length;

  list.replaceChildren(...visible.map(createItem));
  empty.textContent = EMPTY_MESSAGES[filter];
  empty.hidden = visible.length > 0;
  count.textContent = `残り ${remaining} 件`;
  clearButton.hidden = remaining === todos.length;

  for (const button of filters.children) {
    button.setAttribute("aria-pressed", String(button.dataset.filter === filter));
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  input.value = "";
  // 完了済みだけを表示中だと追加したタスクが見えないため、表示を戻す
  if (filter === "completed") filter = "all";
  update([...todos, { id: createId(), text, completed: false }]);
  input.focus();
});

filters.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  filter = button.dataset.filter;
  render();
});

clearButton.addEventListener("click", () => {
  update(todos.filter((todo) => !todo.completed));
  input.focus();
});

// 別のタブでの変更を反映する
window.addEventListener("storage", (event) => {
  if (event.key !== STORAGE_KEY && event.key !== null) return;
  todos = load();
  editingId = null;
  render();
});

render();
