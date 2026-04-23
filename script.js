const STORAGE_KEY = "modern_todo_list_items_v1";
const THEME_KEY = "modern_todo_theme_v1";
const STATUS = {
  TODO: "todo",
  IN_PROGRESS: "in-progress",
  COMPLETED: "completed",
};

const form = document.getElementById("todo-form");
const input = document.getElementById("todo-input");
const dateInput = document.getElementById("todo-date");
const colorInput = document.getElementById("todo-color");
const todoList = document.getElementById("todo-list");
const counter = document.getElementById("task-counter");
const clearCompletedBtn = document.getElementById("clear-completed");
const clearAllBtn = document.getElementById("clear-all");
const themeToggleBtn = document.getElementById("theme-toggle");
const filterBar = document.getElementById("filter-bar");
const filterButtons = Array.from(document.querySelectorAll(".filter-btn"));
const progressText = document.getElementById("progress-text");
const progressFill = document.getElementById("progress-fill");
const celebrateToast = document.getElementById("celebrate-toast");
const template = document.getElementById("todo-item-template");

let todos = loadTodos();
let currentTheme = loadTheme();
let currentFilter = "all";
let hasShownCompleteToast = false;
let toastTimerId = null;

applyTheme(currentTheme);
renderTodos();

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = input.value.trim();

  if (!text) {
    return;
  }

  todos.unshift({
    id: crypto.randomUUID(),
    text,
    status: STATUS.TODO,
    dueDate: dateInput.value || "",
    color: colorInput.value || "blue",
    createdAt: Date.now(),
  });

  input.value = "";
  dateInput.value = "";
  colorInput.value = "blue";
  persistTodos();
  renderTodos();
});

clearCompletedBtn.addEventListener("click", () => {
  todos = todos.filter((todo) => todo.status !== STATUS.COMPLETED);
  persistTodos();
  renderTodos();
});

clearAllBtn.addEventListener("click", () => {
  if (todos.length === 0) {
    return;
  }

  const ok = window.confirm("确定要清空所有待办吗？");
  if (!ok) {
    return;
  }

  todos = [];
  persistTodos();
  renderTodos();
});

themeToggleBtn.addEventListener("click", () => {
  currentTheme = currentTheme === "dark" ? "light" : "dark";
  applyTheme(currentTheme);
  persistTheme();
});

filterBar.addEventListener("click", (event) => {
  const target = event.target.closest(".filter-btn");
  if (!target) {
    return;
  }

  const filter = target.dataset.filter;
  if (!isValidFilter(filter)) {
    return;
  }

  currentFilter = filter;
  updateFilterButtons();
  renderTodos();
});

function renderTodos() {
  todoList.innerHTML = "";
  const visibleTodos = getVisibleTodos();

  if (visibleTodos.length === 0) {
    const emptyItem = document.createElement("li");
    emptyItem.className = "empty-tip";
    emptyItem.textContent = getEmptyMessage();
    todoList.appendChild(emptyItem);
  } else {
    const fragment = document.createDocumentFragment();

    visibleTodos.forEach((todo) => {
      const item = template.content.firstElementChild.cloneNode(true);
      const checkbox = item.querySelector('input[type="checkbox"]');
      const statusDot = item.querySelector(".status-dot");
      const text = item.querySelector(".todo-text");
      const statusBadge = item.querySelector(".status-badge");
      const dateText = item.querySelector(".todo-date");
      const statusBtn = item.querySelector(".status-btn");
      const deleteBtn = item.querySelector(".delete-btn");

      checkbox.checked = todo.status === STATUS.COMPLETED;
      text.textContent = todo.text;
      applyStatusClasses(item, statusDot, todo.status);
      statusBadge.textContent = getStatusLabel(todo.status);
      item.title =
        todo.status === STATUS.IN_PROGRESS
          ? "点击切换为未开始，右键切换为已完成"
          : "";
      renderDate(dateText, todo);

      checkbox.addEventListener("change", () => {
        toggleTodoByCheckbox(todo.id, checkbox.checked);
      });

      statusBtn.addEventListener("click", () => {
        cycleInProgress(todo.id);
      });

      item.addEventListener("contextmenu", (event) => {
        event.preventDefault();
        cycleByRightClick(todo.id);
      });

      deleteBtn.addEventListener("click", () => {
        removeTodo(todo.id);
      });

      fragment.appendChild(item);
    });

    todoList.appendChild(fragment);
  }

  updateCounter();
  updateProgress();
}

function updateCounter() {
  const total = todos.length;
  const todoCount = todos.filter((todo) => todo.status === STATUS.TODO).length;
  const inProgressCount = todos.filter((todo) => todo.status === STATUS.IN_PROGRESS).length;
  const completedCount = todos.filter((todo) => todo.status === STATUS.COMPLETED).length;

  counter.textContent = `总任务：${total} | 未开始：${todoCount} | 进行中：${inProgressCount} | 已完成：${completedCount}`;
}

function updateProgress() {
  const total = todos.length;
  const completed = todos.filter((todo) => todo.status === STATUS.COMPLETED).length;
  const ratio = total === 0 ? 0 : completed / total;
  const percent = Math.round(ratio * 100);

  if (total === 0) {
    progressText.textContent = "还没有待办，添加一个开始吧";
  } else {
    progressText.textContent = `已完成 ${completed}/${total} (${percent}%)`;
  }

  progressFill.style.width = `${percent}%`;
  progressFill.setAttribute("aria-valuenow", String(percent));
  progressFill.classList.toggle("is-complete", percent === 100 && total > 0);

  if (percent === 100 && total > 0) {
    if (!hasShownCompleteToast) {
      showCelebrateToast("太棒了！全部完成啦 🎉");
      hasShownCompleteToast = true;
    }
  } else {
    hasShownCompleteToast = false;
  }
}

function toggleTodoByCheckbox(id, checked) {
  todos = todos.map((todo) => {
    if (todo.id !== id) {
      return todo;
    }
    return { ...todo, status: checked ? STATUS.COMPLETED : STATUS.TODO };
  });
  persistTodos();
  renderTodos();
}

function cycleInProgress(id) {
  todos = todos.map((todo) => {
    if (todo.id !== id) {
      return todo;
    }
    return {
      ...todo,
      status: todo.status === STATUS.IN_PROGRESS ? STATUS.TODO : STATUS.IN_PROGRESS,
    };
  });
  persistTodos();
  renderTodos();
}

function cycleByRightClick(id) {
  todos = todos.map((todo) => {
    if (todo.id !== id) {
      return todo;
    }

    if (todo.status === STATUS.TODO) {
      return { ...todo, status: STATUS.IN_PROGRESS };
    }
    if (todo.status === STATUS.IN_PROGRESS) {
      return { ...todo, status: STATUS.COMPLETED };
    }
    return { ...todo, status: STATUS.TODO };
  });
  persistTodos();
  renderTodos();
}

function removeTodo(id) {
  todos = todos.filter((todo) => todo.id !== id);
  persistTodos();
  renderTodos();
}

function loadTodos() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [];
    }

    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed
      .filter(
        (todo) =>
          todo &&
          typeof todo.id === "string" &&
          typeof todo.text === "string" &&
          (typeof todo.completed === "boolean" || isValidStatus(todo.status))
      )
      .map((todo) => ({
        ...todo,
        status: normalizeStatus(todo),
        dueDate: typeof todo.dueDate === "string" ? todo.dueDate : "",
        color: isValidColor(todo.color) ? todo.color : "blue",
      }));
  } catch (error) {
    console.error("读取本地存储失败：", error);
    return [];
  }
}

function persistTodos() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
}

function renderDate(node, todo) {
  if (!todo.dueDate) {
    node.textContent = "无截止日期";
    node.classList.remove("is-overdue");
    return;
  }

  const dueDate = new Date(todo.dueDate);
  if (Number.isNaN(dueDate.getTime())) {
    node.textContent = "无效日期";
    node.classList.remove("is-overdue");
    return;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  dueDate.setHours(0, 0, 0, 0);

  const isDone = todo.status === STATUS.COMPLETED;
  const overdue = !isDone && dueDate < today;
  node.classList.toggle("is-overdue", overdue);
  node.textContent = `截止: ${formatDate(dueDate)}${overdue ? "（已过期）" : ""}`;
}

function formatDate(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(
    date.getDate()
  ).padStart(2, "0")}`;
}

function isValidColor(color) {
  return ["blue", "green", "orange", "purple", "pink"].includes(color);
}

function loadTheme() {
  const stored = localStorage.getItem(THEME_KEY);
  if (stored === "light" || stored === "dark") {
    return stored;
  }
  return window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark";
}

function applyTheme(theme) {
  document.body.dataset.theme = theme;
  themeToggleBtn.textContent = theme === "dark" ? "☀️ 浅色" : "🌙 深色";
}

function persistTheme() {
  localStorage.setItem(THEME_KEY, currentTheme);
}

function getVisibleTodos() {
  if (currentFilter === STATUS.TODO) {
    return todos.filter((todo) => todo.status === STATUS.TODO);
  }
  if (currentFilter === STATUS.IN_PROGRESS) {
    return todos.filter((todo) => todo.status === STATUS.IN_PROGRESS);
  }
  if (currentFilter === STATUS.COMPLETED) {
    return todos.filter((todo) => todo.status === STATUS.COMPLETED);
  }
  return todos;
}

function updateFilterButtons() {
  filterButtons.forEach((button) => {
    const isActive = button.dataset.filter === currentFilter;
    button.classList.toggle("is-active", isActive);
  });
}

function getEmptyMessage() {
  if (todos.length === 0) {
    return "还没有待办，添加一个开始吧。";
  }
  if (currentFilter === STATUS.TODO) {
    return "当前没有未开始的待办。";
  }
  if (currentFilter === STATUS.IN_PROGRESS) {
    return "当前没有进行中的待办。";
  }
  if (currentFilter === STATUS.COMPLETED) {
    return "当前没有已完成的待办。";
  }
  return "暂无待办。";
}

function isValidFilter(filter) {
  return ["all", STATUS.TODO, STATUS.IN_PROGRESS, STATUS.COMPLETED].includes(filter);
}

function showCelebrateToast(message) {
  celebrateToast.textContent = message;
  celebrateToast.classList.add("show");

  if (toastTimerId) {
    window.clearTimeout(toastTimerId);
  }

  toastTimerId = window.setTimeout(() => {
    celebrateToast.classList.remove("show");
    toastTimerId = null;
  }, 2200);
}

function isValidStatus(status) {
  return [STATUS.TODO, STATUS.IN_PROGRESS, STATUS.COMPLETED].includes(status);
}

function normalizeStatus(todo) {
  if (isValidStatus(todo.status)) {
    return todo.status;
  }
  if (todo.completed === true) {
    return STATUS.COMPLETED;
  }
  return STATUS.TODO;
}

function getStatusLabel(status) {
  if (status === STATUS.IN_PROGRESS) {
    return "进行中";
  }
  if (status === STATUS.COMPLETED) {
    return "已完成";
  }
  return "未开始";
}

function applyStatusClasses(item, dot, status) {
  item.classList.remove(STATUS.TODO, STATUS.IN_PROGRESS, STATUS.COMPLETED);
  dot.classList.remove(STATUS.TODO, STATUS.IN_PROGRESS, STATUS.COMPLETED);
  item.classList.add(status);
  dot.classList.add(status);
}
