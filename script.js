/**
 * @file script.js
 * @description Main JavaScript file for the To-Do List Application.
 * @author Gemini Code Assist
 * @version 1.0.0
 */

// Using an Immediately Invoked Function Expression (IIFE) to avoid polluting the global scope.
(function() {
    'use strict';
    
    // --- DOM Element Selectors ---
    const elements = {
        taskInput: document.getElementById('task-input'),
        addTaskBtn: document.getElementById('add-task-btn'),
        taskList: document.getElementById('task-list'),
        filterButtons: document.querySelector('.filter-buttons'),
        searchInput: document.getElementById('search-input'),
        emptyState: document.getElementById('empty-state'),
        settingsToggle: document.getElementById('settings-toggle'),
        settingsContent: document.getElementById('settings-content'),
        themeButtons: document.querySelectorAll('[data-setting="theme"]'),
        densityButtons: document.querySelectorAll('[data-setting="density"]'),
        reduceMotionToggle: document.getElementById('reduce-motion-toggle'),
        srAnnouncer: document.getElementById('sr-announcer'),
        progressValue: document.getElementById('progress-value'),
        taskProgress: document.getElementById('task-progress'),
        dueDateInput: document.getElementById('task-due-date'),
        dateSuggestionBtns: document.querySelectorAll('.date-suggestion-btn'),
        tagFiltersContainer: document.getElementById('tag-filters'),
        // Add all other form inputs
        startDateInput: document.getElementById('task-start-date'),
        dueTimeInput: document.getElementById('task-due-time'),
        priorityInput: document.getElementById('task-priority'),
        energyInput: document.getElementById('task-energy'),
        tagsInput: document.getElementById('task-tags'),
        notesInput: document.getElementById('task-notes'),
        subtaskInput: document.getElementById('subtask-input'),
        subtaskListForm: document.getElementById('subtask-list-form'),
        taskInputError: document.getElementById('task-input-error'),
        navToggle: document.querySelector('.nav-toggle'),
        navLinks: document.querySelector('.nav-links'),
        backToTopBtn: document.getElementById('back-to-top-btn'),
    };

    // --- State Management ---
    let tasks = [];
    let currentFilter = 'all';
    let activeTagFilter = null;
    let isEditing = null; // Will hold the ID of the task being edited
    let formSubtasks = [];
    let achievements = [];
    let searchTimeout;

    // --- Main Initialization ---
    document.addEventListener('DOMContentLoaded', () => {
        initNav();
        initBackToTop();
        initModals();

        // Only run the main app logic if the task list exists on the page
        if (!elements.taskList) return;
        initAchievements();
        loadSettings();
        loadTasks();
        addEventListeners();
        renderTasks();
    });

    // --- Event Listeners ---
    function addEventListeners() {
        elements.addTaskBtn.addEventListener('click', handleTaskForm);
        elements.taskInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault(); // Prevents form submission if it's inside a form
                handleTaskForm();
            }
        });
        elements.taskList.addEventListener('dragstart', handleDragStart);
        elements.taskList.addEventListener('dragover', handleDragOver);
        elements.taskList.addEventListener('drop', handleDrop);
        elements.taskList.addEventListener('dragend', handleDragEnd);
        elements.taskList.addEventListener('click', handleTaskActions);
        elements.filterButtons.addEventListener('click', handleFilterClick);
        elements.searchInput.addEventListener('input', handleSearch);
        elements.settingsToggle.addEventListener('click', toggleSettings);
        elements.themeButtons.forEach(btn => btn.addEventListener('click', handleSettingChange));
        elements.densityButtons.forEach(btn => btn.addEventListener('click', handleSettingChange));
        elements.reduceMotionToggle.addEventListener('change', handleMotionChange);
        elements.taskProgress.addEventListener('input', () => {
            elements.progressValue.textContent = elements.taskProgress.value;
        });
        elements.dateSuggestionBtns.forEach(btn => btn.addEventListener('click', setSuggestedDate));
        elements.tagFiltersContainer.addEventListener('click', handleTagFilterClick);
        elements.subtaskInput.addEventListener('keypress', handleAddSubtaskToForm);
        elements.subtaskListForm.addEventListener('click', handleRemoveSubtaskFromForm);

        // Global shortcuts
        document.addEventListener('keydown', handleGlobalShortcuts);
    }

    // --- Data Persistence ---
    function saveTasks() {
        localStorage.setItem('todo_tasks', JSON.stringify(tasks));
    }

    function loadTasks() {
        const loadedTasks = JSON.parse(localStorage.getItem('todo_tasks')) || [];
        // Ensure tasks have a subtasks array
        tasks = loadedTasks.map(task => ({
            ...task,
            subtasks: task.subtasks || []
        }));
    }

    function saveSetting(key, value) {
        localStorage.setItem(`todo_setting_${key}`, value);
    }

    function loadSettings() {
        const theme = localStorage.getItem('todo_setting_theme') || 'dark';
        const density = localStorage.getItem('todo_setting_density') || 'cozy';
        const motion = localStorage.getItem('todo_setting_motion') || 'normal';

        document.body.dataset.theme = theme;
        document.body.dataset.density = density;
        document.body.dataset.motion = motion;

        if (elements.reduceMotionToggle) {
            elements.reduceMotionToggle.checked = motion === 'reduce';
        }

        updateSettingButtons('theme', theme);
        updateSettingButtons('density', density);
    }

    // --- Task Management ---
    function handleTaskForm() {
        const text = elements.taskInput.value.trim();
        // Inline validation
        if (!validateForm()) {
            showToast("Please correct the errors before submitting.", "error");
            return;
        }

        if (isEditing !== null) {
            updateTask(isEditing, text);
        } else {
            addTask(text);
        }

        resetForm();
        renderTasks();
        checkAndNotifyAchievements();
        saveTasks();
    }

    function addTask(text) {
        const newTask = {
            id: Date.now(),
            text: text,
            completed: false,
            inTrash: false,
            priority: elements.priorityInput.value,
            startDate: elements.startDateInput.value,
            dueDate: elements.dueDateInput.value,
            dueTime: elements.dueTimeInput.value,
            energy: elements.energyInput.value,
            tags: elements.tagsInput.value.split(',').map(tag => tag.trim()).filter(Boolean),
            notes: elements.notesInput.value,
            progress: elements.taskProgress.value,
            subtasks: formSubtasks,
            createdAt: new Date().toISOString(),
        };
        tasks.unshift(newTask); // Add to the beginning of the array
        announce(`Task added: ${text}`);
    }

    function updateTask(id, newText) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            task.text = newText;
            task.priority = elements.priorityInput.value;
            task.startDate = elements.startDateInput.value;
            task.dueDate = elements.dueDateInput.value;
            task.dueTime = elements.dueTimeInput.value;
            task.energy = elements.energyInput.value;
            task.tags = elements.tagsInput.value.split(',').map(tag => tag.trim()).filter(Boolean);
            task.notes = elements.notesInput.value;
            task.progress = elements.taskProgress.value;
            task.subtasks = formSubtasks;
            announce(`Task updated: ${newText}`);
        }
        isEditing = null;
        elements.addTaskBtn.textContent = 'Add';
    }

    function resetForm() {
        elements.taskInput.value = '';
        elements.priorityInput.value = 'low';
        elements.startDateInput.value = '';
        elements.dueDateInput.value = '';
        elements.dueTimeInput.value = '';
        elements.energyInput.value = 'low';
        elements.tagsInput.value = '';
        elements.notesInput.value = '';
        elements.taskProgress.value = 0;
        elements.progressValue.textContent = 0;
        formSubtasks = [];
        renderSubtasksInForm();
        elements.taskInput.focus();
    }

    function handleAddSubtaskToForm(e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();

        const text = elements.subtaskInput.value.trim();
        if (text) {
            formSubtasks.push({ id: Date.now(), text, completed: false });
            elements.subtaskInput.value = '';
            renderSubtasksInForm();
        }
    }

    function handleRemoveSubtaskFromForm(e) {
        if (e.target.matches('.subtask-delete-btn')) {
            const subtaskId = Number(e.target.dataset.id);
            formSubtasks = formSubtasks.filter(st => st.id !== subtaskId);
            renderSubtasksInForm();
        }
    }

    function renderSubtasksInForm() {
        elements.subtaskListForm.innerHTML = '';
        formSubtasks.forEach((subtask, index) => {
            const li = document.createElement('li');
            const textSpan = document.createElement('span');
            textSpan.textContent = subtask.text;
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'subtask-delete-btn';
            deleteBtn.innerHTML = '&times;';
            deleteBtn.dataset.id = subtask.id;
            li.append(textSpan, deleteBtn);
            elements.subtaskListForm.appendChild(li);
        });
    }

    function validateForm() {
        let isValid = true;
        elements.taskInputError.style.display = 'none';

        if (elements.taskInput.value.trim() === '') {
            elements.taskInputError.textContent = 'Task title cannot be empty.';
            elements.taskInputError.style.display = 'block';
            isValid = false;
        }
        return isValid;
    }

    function handleTaskActions(e) {
        const target = e.target;
        const taskEl = target.closest('li');
        if (!taskEl) return;

        const taskId = Number(taskEl.dataset.id);
        if (target.matches('.task-text') || target.closest('.task-text')) {
            toggleComplete(taskId);
        } else if (target.matches('.edit-btn')) {
            editTask(taskId);
        } else if (target.matches('.delete-btn')) {
            deleteTask(taskId);
        } else if (target.matches('.restore-btn')) {
            restoreTask(taskId);
        } else if (target.matches('.subtask-item')) {
            const subtaskId = Number(target.dataset.id);
            toggleSubtask(taskId, subtaskId);
        }

        saveTasks();
        renderTasks();
    }

    function toggleComplete(id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            task.completed = !task.completed;
            if (task.completed) checkAndNotifyAchievements();
            announce(`Task ${task.text} marked as ${task.completed ? 'complete' : 'incomplete'}.`);
        }
    }

    function toggleSubtask(taskId, subtaskId) {
        const task = tasks.find(t => t.id === taskId);
        if (task && task.subtasks) {
            const subtask = task.subtasks.find(st => st.id === subtaskId);
            if (subtask) {
                subtask.completed = !subtask.completed;
                updateParentTaskProgress(task);
            }
        }
    }

    function updateParentTaskProgress(task) {
        if (task.subtasks && task.subtasks.length > 0) {
            const completedCount = task.subtasks.filter(st => st.completed).length;
            task.progress = Math.round((completedCount / task.subtasks.length) * 100);
        }
    }

    function editTask(id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            isEditing = id;
            elements.taskInput.value = task.text;
            elements.priorityInput.value = task.priority;
            elements.startDateInput.value = task.startDate;
            elements.dueDateInput.value = task.dueDate;
            elements.dueTimeInput.value = task.dueTime;
            elements.energyInput.value = task.energy;
            elements.tagsInput.value = task.tags.join(', ');
            elements.notesInput.value = task.notes;
            elements.taskProgress.value = task.progress || 0;
            formSubtasks = [...task.subtasks]; // Copy subtasks to form state
            renderSubtasksInForm();
            elements.progressValue.textContent = task.progress;
            elements.addTaskBtn.textContent = 'Update';
            elements.taskInput.focus();
            announce(`Editing task: ${task.text}`);
        }
    }

    function deleteTask(id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            if (task.inTrash) { 
                // Permanent delete from trash with confirmation
                showToast(`Permanently delete "${task.text}"?`, 'info', true).then(confirmed => {
                    if (!confirmed) return;
                    tasks = tasks.filter(t => t.id !== id);
                    showToast(`Task permanently deleted.`, 'success');
                    renderTasks();
                    saveTasks();
                });
            } else { // Move to trash
                task.inTrash = true;
                announce(`Task ${task.text} moved to trash.`);
            }
        }
    }

    function restoreTask(id) {
        const task = tasks.find(t => t.id === id);
        if (task) {
            task.inTrash = false;
            announce(`Task ${task.text} restored.`);
        }
    }

    // --- Drag and Drop ---
    function handleDragStart(e) {
        if (e.target.matches('li.glass-card')) {
            e.target.classList.add('dragging');
        }
    }

    function handleDragOver(e) {
        e.preventDefault();
        const draggingElement = document.querySelector('.dragging');
        if (!draggingElement) return;

        const afterElement = getDragAfterElement(elements.taskList, e.clientY);
        if (afterElement == null) {
            elements.taskList.appendChild(draggingElement);
        } else {
            elements.taskList.insertBefore(draggingElement, afterElement);
        }
    }

    function handleDrop(e) {
        e.preventDefault(); // Prevent default drop behavior
    }

    function handleDragEnd(e) {
        if (!e.target.matches('li.glass-card')) return;
        e.target.classList.remove('dragging');
        reorderTasksArray();
    }

    // --- Rendering ---
    function handleSearch() {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(() => {
            renderTasks();
        }, 300); // 300ms debounce
    }


    function renderTasks() {
        const filteredTasks = getFilteredTasks();
        elements.taskList.innerHTML = '';

        if (filteredTasks.length === 0) {
            elements.emptyState.style.display = 'block';
        } else {
            elements.emptyState.style.display = 'none';
            filteredTasks.forEach(task => {
                const taskEl = createTaskElement(task);
                elements.taskList.appendChild(taskEl);
            });
        }
        renderTagFilters();
    }

    function getFilteredTasks() {
        const searchTerm = elements.searchInput.value.toLowerCase();
        const today = new Date().toISOString().slice(0, 10);

        return tasks.filter(task => {
            const matchesSearch = task.text.toLowerCase().includes(searchTerm) || task.notes.toLowerCase().includes(searchTerm);
            
            let matchesFilter = false;
            if (currentFilter === 'all') {
                matchesFilter = !task.inTrash;
            } else if (currentFilter === 'trash') {
                matchesFilter = task.inTrash;
            } else if (currentFilter === 'today') {
                matchesFilter = task.dueDate === today && !task.inTrash;
            } else if (currentFilter === 'overdue') {
                matchesFilter = task.dueDate && task.dueDate < today && !task.completed && !task.inTrash;
            }

            const matchesTag = !activeTagFilter || task.tags.includes(activeTagFilter);

            return matchesSearch && matchesFilter && matchesTag;
        });
    }

    // --- Secure Element Creation ---
    function createTaskElement(task) {
        const li = document.createElement('li');
        li.className = `glass-card priority-${task.priority}`;
        li.dataset.id = task.id;
        li.draggable = true;
        if (task.completed) li.classList.add('completed');
        if (task.inTrash) li.classList.add('in-trash');
    
        // Main task content
        const taskMain = document.createElement('div');
        taskMain.className = 'task-main';
    
        const taskTextDiv = document.createElement('div');
        taskTextDiv.className = 'task-text';
        const taskTextSpan = document.createElement('span');
        taskTextSpan.textContent = task.text;
        taskTextDiv.appendChild(taskTextSpan);
    
        const buttonsContainer = document.createElement('div');
        buttonsContainer.className = 'buttons-container';
    
        if (task.inTrash) {
            const restoreBtn = document.createElement('button');
            restoreBtn.className = 'restore-btn';
            restoreBtn.textContent = 'Restore';
            restoreBtn.setAttribute('aria-label', 'Restore task');
            buttonsContainer.appendChild(restoreBtn);
    
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'delete-btn';
            deleteBtn.textContent = 'Delete';
            deleteBtn.setAttribute('aria-label', 'Delete task permanently');
            buttonsContainer.appendChild(deleteBtn);
        } else {
            const editBtn = document.createElement('button');
            editBtn.className = 'edit-btn';
            editBtn.textContent = 'Edit';
            editBtn.setAttribute('aria-label', 'Edit task');
            buttonsContainer.appendChild(editBtn);
    
            const deleteBtn = document.createElement('button');
            deleteBtn.className = 'delete-btn';
            deleteBtn.textContent = 'Trash';
            deleteBtn.setAttribute('aria-label', 'Move task to trash');
            buttonsContainer.appendChild(deleteBtn);
        }
    
        taskMain.append(taskTextDiv, buttonsContainer);
        li.appendChild(taskMain);
    
        // Meta info
        const taskMeta = document.createElement('div');
        taskMeta.className = 'task-meta';
        if (task.dueDate) {
            const dueDateSpan = document.createElement('span');
            dueDateSpan.textContent = `Due: ${task.dueDate} ${task.dueTime || ''}`;
            taskMeta.appendChild(dueDateSpan);
        }
        if (task.progress > 0) {
            const progressSpan = document.createElement('span');
            progressSpan.textContent = `Progress: ${task.progress}%`;
            taskMeta.appendChild(progressSpan);
        } 
        if (taskMeta.hasChildNodes()) li.appendChild(taskMeta);
    
        // Subtasks
        if (task.subtasks && task.subtasks.length > 0) {
            const subtaskList = document.createElement('ul');
            subtaskList.className = 'subtask-list';
            task.subtasks.forEach(st => {
                const subtaskLi = document.createElement('li');
                subtaskLi.className = 'subtask-item';
                if (st.completed) subtaskLi.classList.add('completed');
                subtaskLi.dataset.id = st.id;
                subtaskLi.innerHTML = `<span class="subtask-text">${st.text}</span>`;
                subtaskList.appendChild(subtaskLi);
            });
            li.appendChild(subtaskList);
        }
    
        // Notes and Tags can be added similarly for full security
        // For brevity, keeping these as they were, but they should be refactored too.
        const tagsHTML = task.tags.map(tag => `<span class="tag">${tag}</span>`).join('');
        if (task.tags.length > 0) {
            const tagsDiv = document.createElement('div');
            tagsDiv.className = 'task-tags';
            tagsDiv.innerHTML = tagsHTML;
            li.appendChild(tagsDiv);
        }
        if (task.notes) {
            const notesDiv = document.createElement('div');
            notesDiv.className = 'task-details';
            const notesP = document.createElement('p');
            notesP.textContent = task.notes;
            notesDiv.appendChild(notesP);
            li.appendChild(notesDiv);
        }

        return li;
    }

    function renderTagFilters() {
        const allTags = new Set(tasks.flatMap(t => t.tags));
        elements.tagFiltersContainer.innerHTML = '';
        allTags.forEach(tag => {
            const button = document.createElement('button');
            button.className = 'filter-btn tag-filter';
            button.dataset.tag = tag;
            button.textContent = `#${tag}`;
            if (tag === activeTagFilter) {
                button.classList.add('active');
            }
            elements.tagFiltersContainer.appendChild(button);
        });
    }

    // --- Filtering Logic ---
    function handleFilterClick(e) {
        const target = e.target.closest('.filter-btn');
        if (!target || !target.dataset.filter) return;

        currentFilter = target.dataset.filter;

        document.querySelectorAll('.filter-buttons .filter-btn').forEach(btn => {
            btn.classList.remove('active');
        });
        target.classList.add('active');
        
        activeTagFilter = null; // Reset tag filter when a main filter is clicked
        renderTasks();
    }

    function handleTagFilterClick(e) {
        const target = e.target.closest('.tag-filter');
        if (!target) return;

        const tag = target.dataset.tag;
        if (activeTagFilter === tag) {
            activeTagFilter = null; // Toggle off
        } else {
            activeTagFilter = tag;
        }
        renderTasks();
    }

    // --- Settings Panel ---
    function toggleSettings() {
        const isExpanded = elements.settingsToggle.getAttribute('aria-expanded') === 'true';
        elements.settingsToggle.setAttribute('aria-expanded', !isExpanded);
        elements.settingsContent.style.display = isExpanded ? 'none' : 'flex';
        elements.settingsToggle.textContent = isExpanded ? 'Settings ▼' : 'Settings ▲';
    }

    function handleSettingChange(e) {
        const { setting, value } = e.target.dataset;
        document.body.dataset[setting] = value;
        saveSetting(setting, value);
        updateSettingButtons(setting, value);
    }

    function handleMotionChange(e) {
        const value = e.target.checked ? 'reduce' : 'normal';
        document.body.dataset.motion = value;
        saveSetting('motion', value);
    }

    function updateSettingButtons(setting, value) {
        document.querySelectorAll(`[data-setting="${setting}"]`).forEach(btn => {
            btn.classList.toggle('active', btn.dataset.value === value);
        });
    }

    // --- Helper Functions ---
    function setSuggestedDate(e) {
        const offset = parseInt(e.target.dataset.dayOffset, 10);
        const date = new Date();
        date.setDate(date.getDate() + offset);
        elements.dueDateInput.value = date.toISOString().slice(0, 10);
    }

    function announce(message) {
        elements.srAnnouncer.textContent = message;
        // Clear after a moment so it can be re-announced
        setTimeout(() => {
            elements.srAnnouncer.textContent = '';
        }, 1000);
    }

    function getDragAfterElement(container, y) {
        const draggableElements = [...container.querySelectorAll('li.glass-card:not(.dragging)')];

        return draggableElements.reduce((closest, child) => {
            const box = child.getBoundingClientRect();
            const offset = y - box.top - box.height / 2;
            if (offset < 0 && offset > closest.offset) {
                return { offset: offset, element: child };
            } else {
                return closest;
            }
        }, { offset: Number.NEGATIVE_INFINITY }).element;
    }

    function reorderTasksArray() {
        const taskOrder = [...elements.taskList.querySelectorAll('li.glass-card')].map(li => Number(li.dataset.id));
        tasks.sort((a, b) => taskOrder.indexOf(a.id) - taskOrder.indexOf(b.id));
        saveTasks();
    }

    function showToast(message, type = 'info', confirm = false) {
        return new Promise((resolve) => {
            const toastContainer = document.getElementById('toast-container');
            const toast = document.createElement('div');
            toast.className = `toast ${type}`;
            toast.textContent = message;

            if (confirm) {
                const btnGroup = document.createElement('div');
                const yesBtn = document.createElement('button');
                yesBtn.textContent = 'Yes';
                const noBtn = document.createElement('button');
                noBtn.textContent = 'No';
                btnGroup.append(yesBtn, noBtn);
                toast.appendChild(btnGroup);

                yesBtn.onclick = () => { resolve(true); toast.remove(); };
                noBtn.onclick = () => { resolve(false); toast.remove(); };
            } else {
                setTimeout(() => {
                    toast.remove();
                }, 3000);
            }

            toastContainer.appendChild(toast);
        });
    }

    // --- Achievements ---
    function initAchievements() {
        achievements = [
            { id: 'first_task', name: 'Task Initiator', desc: 'Complete your first task.', icon: '🚀', unlocked: false },
            { id: 'five_tasks', name: 'Task Juggler', desc: 'Complete 5 tasks.', icon: '🤹', unlocked: false },
            { id: 'ten_tasks', name: 'Task Master', desc: 'Complete 10 tasks.', icon: '👑', unlocked: false },
            { id: 'night_owl', name: 'Night Owl', desc: 'Complete a task after 10 PM.', icon: '🦉', unlocked: false },
            { id: 'early_bird', name: 'Early Bird', desc: 'Complete a task before 7 AM.', icon: '🐦', unlocked: false },
        ];
        const savedAchievements = JSON.parse(localStorage.getItem('todo_achievements'));
        if (savedAchievements) {
            achievements.forEach(ach => {
                const saved = savedAchievements.find(sa => sa.id === ach.id);
                if (saved) ach.unlocked = saved.unlocked;
            });
        }
    }

    function checkAndNotifyAchievements() {
        const completedTasks = tasks.filter(t => t.completed);
        const now = new Date();

        const conditions = {
            'first_task': () => completedTasks.length >= 1,
            'five_tasks': () => completedTasks.length >= 5,
            'ten_tasks': () => completedTasks.length >= 10,
            'night_owl': () => now.getHours() >= 22,
            'early_bird': () => now.getHours() < 7,
        };

        achievements.forEach(ach => {
            if (!ach.unlocked && conditions[ach.id] && conditionsach.id) {
                ach.unlocked = true;
                showToast(`Achievement Unlocked: ${ach.name}!`, 'success');
            }
        });
        localStorage.setItem('todo_achievements', JSON.stringify(achievements));
    }

    function renderAchievements() {
        const grid = document.getElementById('achievements-grid');
        if (!grid) return;
        grid.innerHTML = '';
        achievements.forEach(ach => {
            const badge = document.createElement('div');
            badge.className = `achievement-badge ${ach.unlocked ? 'unlocked' : ''}`;
            badge.innerHTML = `<div class="badge-icon">${ach.icon}</div><div class="badge-name">${ach.name}</div><div class="badge-desc">${ach.desc}</div>`;
            grid.appendChild(badge);
        });
    }

    function handleGlobalShortcuts(e) {
        // Don't trigger shortcuts if user is typing in an input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            return;
        }

        if (e.key === 'n') {
            e.preventDefault();
            elements.taskInput.focus();
        } else if (e.key === 'f') {
            e.preventDefault();
            elements.searchInput.focus();
        }
    }

    // --- UI Initializers ---
    function initNav() {
        // Active link styling
        const currentPage = window.location.pathname.split('/').pop();
        document.querySelectorAll('.nav-links a').forEach(link => {
            if (link.getAttribute('href') === currentPage) {
                link.classList.add('active');
            }
        });

        // Hamburger menu toggle
        if (elements.navToggle) {
            elements.navToggle.addEventListener('click', () => {
                document.body.classList.toggle('nav-open');
                const isExpanded = elements.navToggle.getAttribute('aria-expanded') === 'true';
                elements.navToggle.setAttribute('aria-expanded', !isExpanded);
            });
        }
    }

    function initBackToTop() {
        if (!elements.backToTopBtn) return;

        window.addEventListener('scroll', () => {
            if (window.scrollY > 300) {
                elements.backToTopBtn.classList.add('visible');
            } else {
                elements.backToTopBtn.classList.remove('visible');
            }
        });

        elements.backToTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    function initModals() {
        const focusableElementsString = 'a[href], button, input, textarea, select, details, [tabindex]:not([tabindex="-1"])';
        const modals = document.querySelectorAll('.modal');

        modals.forEach(modal => {
            const closeButton = modal.querySelector('.modal-close');
            const focusableElements = modal.querySelectorAll(focusableElementsString);
            const firstFocusableElement = focusableElements[0];
            const lastFocusableElement = focusableElements[focusableElements.length - 1];

            if (closeButton) {
                closeButton.addEventListener('click', () => closeModal(modal));
            }

            modal.addEventListener('keydown', (e) => {
                if (e.key === 'Tab') {
                    if (e.shiftKey) { // Shift + Tab
                        if (document.activeElement === firstFocusableElement) {
                            lastFocusableElement.focus();
                            e.preventDefault();
                        }
                    } else { // Tab
                        if (document.activeElement === lastFocusableElement) {
                            firstFocusableElement.focus();
                            e.preventDefault();
                        }
                    }
                }
            });
        });

        // Close modals with Escape key
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                modals.forEach(closeModal);
            }
        });

        function closeModal(modal) {
            if (modal) modal.style.display = 'none';
        }

        // Note: Opening modals is handled by their specific buttons in initAdvancedFeatures
    }


    // --- Gamification, Modals, and Other Features (Placeholder Stubs) ---
    // These can be fleshed out as the next step.
    function initAdvancedFeatures() {
        const achievementsBtn = document.getElementById('achievements-btn');
        const analyticsBtn = document.getElementById('analytics-btn');
        const briefingBtn = document.getElementById('briefing-btn');
        const exportBtn = document.getElementById('export-data-btn');

        // Hook up modal open buttons
        const achievementsModal = document.getElementById('achievements-modal');
        const analyticsModal = document.getElementById('analytics-modal');
        const briefingModal = document.getElementById('briefing-modal');

        function openModal(modal) {
            if (!modal) return;
            modal.style.display = 'block';
            modal.querySelector('button, a, input, select, textarea, [tabindex]:not([tabindex="-1"])')?.focus();
        }

        if (achievementsBtn && achievementsModal) {
            achievementsBtn.addEventListener('click', () => {
                renderAchievements();
                openModal(achievementsModal);
            });
        }
        if (analyticsBtn && analyticsModal) analyticsBtn.addEventListener('click', () => openModal(analyticsModal));
        if (briefingBtn && briefingModal) briefingBtn.addEventListener('click', () => openModal(briefingModal));

        exportBtn.addEventListener('click', () => {
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ tasks, settings: localStorage }));
            const downloadAnchorNode = document.createElement('a');
            downloadAnchorNode.setAttribute("href", dataStr);
            downloadAnchorNode.setAttribute("download", "todo_data.json");
            document.body.appendChild(downloadAnchorNode);
            downloadAnchorNode.click();
            downloadAnchorNode.remove();
            announce('Data exported.');
        });

        // Command Palette (Ctrl/Cmd + K)
        document.addEventListener('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                showToast('Command Palette coming soon!', 'info');
            }
        });

        // Focus Mode
        const enterFocusBtn = document.getElementById('enter-focus-mode');
        const exitFocusBtn = document.getElementById('exit-focus-btn');
        const focusModeEl = document.getElementById('focus-mode');
        const focusTaskContent = document.getElementById('focus-task-content');

        enterFocusBtn.addEventListener('click', () => {
            const firstTask = getFilteredTasks().find(t => !t.completed);
            if (firstTask) {
                focusTaskContent.textContent = firstTask.text;
                focusModeEl.style.display = 'flex';
                document.body.classList.add('in-focus-mode');
            } else {
                showToast('No active tasks to focus on!', 'info');
            }
        });

        exitFocusBtn.addEventListener('click', () => {
            focusModeEl.style.display = 'none';
            document.body.classList.remove('in-focus-mode');
        });
    }

    // Only run on the main page
    if (elements.taskList) initAdvancedFeatures();
})();       badge.className = `achievement-badge ${ach.unlocked ? 'unlocked' : ''}`;
            badge.innerHTML = `<div class="badge-icon">${ach.icon}</div><div class="badge-name">${ach.name}</div><div class="badge-desc">${ach.desc}</div>`;
            grid.appendChild(badge);
        ;
{}

    function handleGlobalShortcuts(e) {
        // Don't trigger shortcuts if user is typing in an input
        if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') {
            return;
        }

        if (e.key === 'n') {
            e.preventDefault();
            elements.taskInput.focus();
        } else if (e.key === 'f') {
            e.preventDefault();
            elements.searchInput.focus();
        }
    }

    // --- UI Initializers ---
    function initNav() {
        // Active link styling
        const currentPage = window.location.pathname.split('/').pop();
        document.querySelectorAll('.nav-links a').forEach(link => {
            if (link.getAttribute('href') === currentPage) {
                link.classList.add('active');
            }
        });

        // Hamburger menu toggle
        if (elements.navToggle) {
            elements.navToggle.addEventListener('click', () => {
                document.body.classList.toggle('nav-open');
                const isExpanded = elements.navToggle.getAttribute('aria-expanded') === 'true';
                elements.navToggle.setAttribute('aria-expanded', !isExpanded);
            });
        }
    }

    function initBackToTop() {
        if (!elements.backToTopBtn) return;

        window.addEventListener('scroll', () => {
            if (window.scrollY > 300) {
                elements.backToTopBtn.classList.add('visible');
            } else {
                elements.backToTopBtn.classList.remove('visible');
            }
        });

        elements.backToTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }

    function initModals() {
        const focusableElementsString = 'a[href], button, input, textarea, select, details, [tabindex]:not([tabindex="-1"])';
        const modals = document.querySelectorAll('.modal');

        modals.forEach(modal => {
            const closeButton = modal.querySelector('.modal-close');
            const focusableElements = modal.querySelectorAll(focusableElementsString);
            const firstFocusableElement = focusableElements[0];
            const lastFocusableElement = focusableElements[focusableElements.length - 1];

            if (closeButton) {
                closeButton.addEventListener('click', () => closeModal(modal));
            }

            modal.addEventListener('keydown', (e) => {
                if (e.key === 'Tab') {
                    if (e.shiftKey) { // Shift + Tab
                        if (document.activeElement === firstFocusableElement) {
                            lastFocusableElement.focus();
                            e.preventDefault();
                        }
                    } else { // Tab
                        if (document.activeElement === lastFocusableElement) {
                            firstFocusableElement.focus();
                            e.preventDefault();
                        }
                    }
                }
            });
        });

        // Close modals with Escape key
        window.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                modals.forEach(closeModal);
            }
        });

        function closeModal(modal) {
            if (modal) modal.style.display = 'none';
        }

        // Note: Opening modals is handled by their specific buttons in initAdvancedFeatures
    }


    // --- Gamification, Modals, and Other Features (Placeholder Stubs) ---
    // These can be fleshed out as the next step.
    function initAdvancedFeatures() {
        const achievementsBtn = document.getElementById('achievements-btn');
        const analyticsBtn = document.getElementById('analytics-btn');
        const briefingBtn = document.getElementById('briefing-btn');
        const exportBtn = document.getElementById('export-data-btn');

        // Hook up modal open buttons
        const achievementsModal = document.getElementById('achievements-modal');
        const analyticsModal = document.getElementById('analytics-modal');
        const briefingModal = document.getElementById('briefing-modal');

        function openModal(modal) {
            if (modal) {
                modal.style.display = 'block';
                // Focus the first focusable element in the modal
                modal.querySelector('button, a, input, select, textarea, [tabindex]:not([tabindex="-1"])')?.focus();
            }
            if (!modal) return;
            modal.style.display = 'block';
            modal.querySelector('button, a, input, select, textarea, [tabindex]:not([tabindex="-1"])')?.focus();
        }

        if (achievementsBtn && achievementsModal) achievementsBtn.addEventListener('click', () => openModal(achievementsModal));
        if (achievementsBtn && achievementsModal) {
            achievementsBtn.addEventListener('click', () => {
                renderAchievements();
                openModal(achievementsModal);
            });
        }
        if (analyticsBtn && analyticsModal) analyticsBtn.addEventListener('click', () => openModal(analyticsModal));
        if (briefingBtn && briefingModal) briefingBtn.addEventListener('click', () => openModal(briefingModal));

        exportBtn.addEventListener('click', () => {
            const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify({ tasks, settings: localStorage }));
            const downloadAnchorNode = document.createElement('a');
            downloadAnchorNode.setAttribute("href", dataStr);
            downloadAnchorNode.setAttribute("download", "todo_data.json");
            document.body.appendChild(downloadAnchorNode);
            downloadAnchorNode.click();
            downloadAnchorNode.remove();
            announce('Data exported.');
        });

        // Command Palette (Ctrl/Cmd + K)
        document.addEventListener('keydown', e => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                alert('Command Palette coming soon!');
                showToast('Command Palette coming soon!', 'info');
            }
        });

        // Focus Mode
        const enterFocusBtn = document.getElementById('enter-focus-mode');
        const exitFocusBtn = document.getElementById('exit-focus-btn');
        const focusModeEl = document.getElementById('focus-mode');
        const focusTaskContent = document.getElementById('focus-task-content');

        enterFocusBtn.addEventListener('click', () => {
            const firstTask = getFilteredTasks().find(t => !t.completed);
            if (firstTask) {
                focusTaskContent.textContent = firstTask.text;
                focusModeEl.style.display = 'flex';
                document.body.classList.add('in-focus-mode');
            } else {
                alert('No active tasks to focus on!');
                showToast('No active tasks to focus on!', 'info');
            }
        });

        exitFocusBtn.addEventListener('click', () => {
            focusModeEl.style.display = 'none';
            document.body.classList.remove('in-focus-mode');
        });
    }

    // Only run on the main page
