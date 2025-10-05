(function() {
  'use strict';

  /**
   * Application state and persistence
   */
  const STORAGE_KEY = 'todos:v1';
  /** @type {{ id: string, title: string, completed: boolean }[]} */
  let todos = [];
  /** @type {'all'|'active'|'completed'} */
  let currentFilter = 'all';

  /** DOM refs */
  const form = document.getElementById('new-todo-form');
  const input = document.getElementById('new-todo-input');
  const list = document.getElementById('todo-list');
  const itemsLeftEl = document.getElementById('items-left');
  const clearCompletedBtn = document.getElementById('clear-completed');
  const liveRegion = document.getElementById('live-region');

  const filterButtons = {
    all: document.getElementById('filter-all'),
    active: document.getElementById('filter-active'),
    completed: document.getElementById('filter-completed'),
  };

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed.map(it => ({
        id: String(it.id),
        title: String(it.title ?? ''),
        completed: Boolean(it.completed),
      }));
    } catch (_) {
      return [];
    }
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(todos));
  }

  function announce(message) {
    if (!message) return;
    liveRegion.textContent = '';
    // Force SR announcement
    window.requestAnimationFrame(() => {
      liveRegion.textContent = message;
    });
  }

  function generateId() {
    return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  }

  /**
   * State operations
   */
  function addTodo(title) {
    const clean = title.trim();
    if (!clean) return;
    const newTodo = { id: generateId(), title: clean, completed: false };
    todos.unshift(newTodo);
    save();
    render();
    announce('Todo added');
  }

  function toggleTodo(id) {
    const todo = todos.find(t => t.id === id);
    if (!todo) return;
    todo.completed = !todo.completed;
    save();
    render();
  }

  function editTodo(id, newTitle) {
    const todo = todos.find(t => t.id === id);
    if (!todo) return;
    const clean = newTitle.trim();
    if (!clean) {
      deleteTodo(id);
      return;
    }
    todo.title = clean;
    save();
    render();
    announce('Todo updated');
  }

  function deleteTodo(id) {
    const index = todos.findIndex(t => t.id === id);
    if (index === -1) return;
    todos.splice(index, 1);
    save();
    render();
    announce('Todo deleted');
  }

  function clearCompleted() {
    const hadCompleted = todos.some(t => t.completed);
    todos = todos.filter(t => !t.completed);
    save();
    render();
    if (hadCompleted) announce('Completed todos cleared');
  }

  function reorder(sourceId, targetIndex) {
    const fromIndex = todos.findIndex(t => t.id === sourceId);
    if (fromIndex === -1) return;
    const [moved] = todos.splice(fromIndex, 1);
    const boundedIndex = Math.max(0, Math.min(targetIndex, todos.length));
    todos.splice(boundedIndex, 0, moved);
    save();
    render();
  }

  function setFilter(filter) {
    currentFilter = filter;
    for (const [key, btn] of Object.entries(filterButtons)) {
      btn.setAttribute('aria-selected', key === filter ? 'true' : 'false');
    }
    render();
  }

  /**
   * Rendering
   */
  function render() {
    const filtered = todos.filter(t => {
      if (currentFilter === 'active') return !t.completed;
      if (currentFilter === 'completed') return t.completed;
      return true;
    });

    list.innerHTML = '';

    for (const todo of filtered) {
      const li = document.createElement('li');
      li.className = 'todo-item' + (todo.completed ? ' completed' : '');
      li.dataset.id = todo.id;
      li.setAttribute('role', 'listitem');

      // Drag handle
      const handle = document.createElement('button');
      handle.className = 'icon drag-handle';
      handle.type = 'button';
      handle.setAttribute('aria-label', 'Reorder');
      handle.setAttribute('title', 'Drag to reorder');
      handle.draggable = true;
      handle.innerHTML = '⠿';

      // Checkbox
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = todo.completed;
      checkbox.setAttribute('aria-label', 'Toggle complete');

      // Title (label)
      const title = document.createElement('div');
      title.className = 'title';
      title.textContent = todo.title;
      title.tabIndex = 0;

      // Edit input (hidden by default)
      const editInput = document.createElement('input');
      editInput.type = 'text';
      editInput.value = todo.title;
      editInput.className = 'edit-input';
      editInput.style.display = 'none';

      // Move controls (keyboard)
      const moveControls = document.createElement('div');
      moveControls.className = 'move-controls';
      const moveUp = document.createElement('button');
      moveUp.type = 'button';
      moveUp.textContent = 'Move ↑';
      moveUp.setAttribute('aria-label', 'Move up');
      const moveDown = document.createElement('button');
      moveDown.type = 'button';
      moveDown.textContent = 'Move ↓';
      moveDown.setAttribute('aria-label', 'Move down');
      moveControls.appendChild(moveUp);
      moveControls.appendChild(moveDown);

      // Edit button
      const editBtn = document.createElement('button');
      editBtn.className = 'icon';
      editBtn.type = 'button';
      editBtn.setAttribute('aria-label', 'Edit todo');
      editBtn.textContent = '✎';

      // Delete button
      const deleteBtn = document.createElement('button');
      deleteBtn.className = 'icon';
      deleteBtn.type = 'button';
      deleteBtn.setAttribute('aria-label', 'Delete todo');
      deleteBtn.textContent = '✕';

      li.appendChild(handle);
      li.appendChild(checkbox);
      li.appendChild(title);
      li.appendChild(editInput);
      li.appendChild(moveControls);
      li.appendChild(editBtn);
      li.appendChild(deleteBtn);

      // Event wiring
      checkbox.addEventListener('change', () => toggleTodo(todo.id));

      function startEditing() {
        title.style.display = 'none';
        editInput.style.display = '';
        editInput.value = todo.title;
        editInput.focus();
        editInput.selectionStart = editInput.selectionEnd = editInput.value.length;
      }
      function stopEditing(commit) {
        title.style.display = '';
        editInput.style.display = 'none';
        if (commit) editTodo(todo.id, editInput.value);
      }

      title.addEventListener('dblclick', startEditing);
      editBtn.addEventListener('click', startEditing);
      title.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') startEditing();
      });
      editInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') stopEditing(true);
        if (e.key === 'Escape') stopEditing(false);
      });
      editInput.addEventListener('blur', () => stopEditing(true));

      deleteBtn.addEventListener('click', () => deleteTodo(todo.id));

      moveUp.addEventListener('click', () => {
        const index = todos.findIndex(t => t.id === todo.id);
        reorder(todo.id, Math.max(0, index - 1));
        announce('Moved up');
      });
      moveDown.addEventListener('click', () => {
        const index = todos.findIndex(t => t.id === todo.id);
        reorder(todo.id, Math.min(todos.length - 1, index + 1));
        announce('Moved down');
      });

      // Keyboard reordering with arrow keys on handle
      handle.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const index = todos.findIndex(t => t.id === todo.id);
          const nextIndex = e.key === 'ArrowUp' ? index - 1 : index + 1;
          const clamped = Math.max(0, Math.min(todos.length - 1, nextIndex));
          reorder(todo.id, clamped);
          announce('Reordered');
        }
      });

      // Drag & drop
      handle.addEventListener('dragstart', (e) => {
        li.classList.add('dragging');
        e.dataTransfer.setData('text/plain', todo.id);
        e.dataTransfer.effectAllowed = 'move';
      });
      handle.addEventListener('dragend', () => {
        li.classList.remove('dragging');
      });

      li.addEventListener('dragover', (e) => {
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
      });
      li.addEventListener('drop', (e) => {
        e.preventDefault();
        const sourceId = e.dataTransfer.getData('text/plain');
        if (!sourceId) return;
        const targetId = li.dataset.id;
        if (sourceId === targetId) return;
        const targetIndex = todos.findIndex(t => t.id === targetId);
        reorder(sourceId, targetIndex);
        announce('Reordered');
      });

      list.appendChild(li);
    }

    // update counters
    const left = todos.filter(t => !t.completed).length;
    itemsLeftEl.textContent = String(left);
  }

  /**
   * Wire top-level UI
   */
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const value = input.value;
    if (!value.trim()) return;
    addTodo(value);
    input.value = '';
    input.focus();
  });

  for (const [filter, btn] of Object.entries(filterButtons)) {
    btn.addEventListener('click', () => setFilter(filter));
  }

  clearCompletedBtn.addEventListener('click', clearCompleted);

  // Initialize
  todos = load();
  render();
})();
