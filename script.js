
const STORAGE_KEY = "littleDaysPlanner";
const DB_NAME = "LittleDaysStickerDB";
const STORE_NAME = "stickers";

const THEMES = [
  "minimal", "cottage", "coquette", "dark-academia",
  "blue-beige", "pochacco", "ocean", "chiikawa",
  "sanrio", "celestial", "matcha", "vintage",
  "strawberry", "lavender", "library", "retro"
];

const $ = (selector, parent = document) =>
  parent.querySelector(selector);

const $$ = (selector, parent = document) =>
  [...parent.querySelectorAll(selector)];

const page = $("#page");
const stickerLayer = $("#stickerLayer");

let database;
let highestZ = 10;
let saveTimeout;

// -------------------------------------
// LOCAL STORAGE
// -------------------------------------

function getPlannerData() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
  } catch {
    return {};
  }
}

function savePlanner() {
  const data = {
    theme: document.body.className,
    heading: $("#mainHeading").textContent,
    subtitle: $("#subtitle").textContent,
    footer: $("#footerText").textContent,
    notes: $("#notes").value,

    schedule: $$(".schedule-row").map(row => ({
      time: $(".time-input", row).value,
      activity: $(".activity-input", row).value
    })),

    tasks: $$(".task-row").map(row => ({
      text: $(".task-text", row).value,
      checked: $(".task-checkbox", row).checked
    })),

    priorities: $$(".priority-item input").map(input => input.value)
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function saveSoon() {
  clearTimeout(saveTimeout);
  saveTimeout = setTimeout(savePlanner, 200);
}

// -------------------------------------
// RESTORE SAVED PLANNER
// -------------------------------------

function loadPlanner() {
  const data = getPlannerData();

  if (THEMES.includes(data.theme)) {
    document.body.className = data.theme;
    $("#themeSelect").value = data.theme;
  }

  if (data.heading !== undefined) {
    $("#mainHeading").textContent = data.heading;
  }

  if (data.subtitle !== undefined) {
    $("#subtitle").textContent = data.subtitle;
  }

  if (data.footer !== undefined) {
    $("#footerText").textContent = data.footer;
  }

  if (data.notes !== undefined) {
    $("#notes").value = data.notes;
  }

  if (Array.isArray(data.schedule)) {
    $("#scheduleList").innerHTML = "";

    data.schedule.forEach(item => {
      addScheduleRow(item.time, item.activity);
    });
  }

  if (Array.isArray(data.tasks)) {
    $("#taskList").innerHTML = "";

    data.tasks.forEach(item => {
      addTaskRow(item.text, item.checked);
    });
  }

  if (Array.isArray(data.priorities)) {
    const inputs = $$(".priority-item input");

    data.priorities.forEach((value, index) => {
      if (inputs[index]) {
        inputs[index].value = value;
      }
    });
  }

  updateProgress();
}

// -------------------------------------
// THEMES
// -------------------------------------

$("#themeSelect").addEventListener("change", event => {
  const theme = event.target.value;

  if (!THEMES.includes(theme)) return;

  document.body.className = theme;
  savePlanner();
});

// -------------------------------------
// SCHEDULE
// -------------------------------------

function addScheduleRow(time = "", activity = "") {
  const row = document.createElement("div");
  row.className = "schedule-row";

  const timeInput = document.createElement("input");
  timeInput.className = "time-input";
  timeInput.placeholder = "Time";
  timeInput.value = time;
  timeInput.setAttribute("aria-label", "Schedule time");

  const activityInput = document.createElement("input");
  activityInput.className = "activity-input";
  activityInput.placeholder = "What's happening?";
  activityInput.value = activity;
  activityInput.setAttribute("aria-label", "Schedule activity");

  row.append(timeInput, activityInput);
  $("#scheduleList").appendChild(row);
}

$("#addSchedule").addEventListener("click", () => {
  addScheduleRow();
  savePlanner();

  const rows = $$(".schedule-row");
  $(".time-input", rows[rows.length - 1]).focus();
});

// -------------------------------------
// TO-DO LIST
// -------------------------------------

function addTaskRow(text = "", checked = false) {
  const row = document.createElement("div");
  row.className = "task-row";

  const checkbox = document.createElement("input");
  checkbox.type = "checkbox";
  checkbox.className = "task-checkbox";
  checkbox.checked = checked;
  checkbox.setAttribute("aria-label", "Mark task complete");

  const input = document.createElement("input");
  input.className = "task-text";
  input.placeholder = "Add a task...";
  input.value = text;
  input.setAttribute("aria-label", "Task description");

  const deleteButton = document.createElement("button");
  deleteButton.className = "delete-button";
  deleteButton.type = "button";
  deleteButton.textContent = "×";
  deleteButton.setAttribute("aria-label", "Delete task");

  row.append(checkbox, input, deleteButton);
  $("#taskList").appendChild(row);
}

$("#addTask").addEventListener("click", () => {
  addTaskRow();
  savePlanner();

  const rows = $$(".task-row");
  $(".task-text", rows[rows.length - 1]).focus();
});

$("#taskList").addEventListener("change", event => {
  if (event.target.classList.contains("task-checkbox")) {
    updateProgress();
    savePlanner();
  }
});

$("#taskList").addEventListener("click", event => {
  if (event.target.classList.contains("delete-button")) {
    event.target.closest(".task-row").remove();
    updateProgress();
    savePlanner();
  }
});

function updateProgress() {
  const tasks = $$(".task-checkbox");
  const completed = tasks.filter(task => task.checked).length;
  const total = tasks.length;

  const percentage = total
    ? (completed / total) * 100
    : 0;

  $("#progressText").textContent =
    `${completed} / ${total} completed`;

  $("#progressFill").style.width = `${percentage}%`;
}

// -------------------------------------
// AUTO-SAVE TEXT AND INPUTS
// -------------------------------------

document.addEventListener("input", event => {
  if (
    event.target.matches(
      ".time-input, .activity-input, .task-text, " +
      ".priority-item input, #notes, [contenteditable='true']"
    )
  ) {
    saveSoon();
  }
});

document.addEventListener("change", event => {
  if (
    event.target.matches(
      ".time-input, .activity-input, .task-text, .priority-item input"
    )
  ) {
    savePlanner();
  }
});

// -------------------------------------
// PRINT
// -------------------------------------

$("#printButton").addEventListener("click", () => {
  window.print();
});

// -------------------------------------
// IMAGE DATABASE
// -------------------------------------

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);

    request.onupgradeneeded = event => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, {
          keyPath: "id"
        });
      }
    };

    request.onsuccess = event => {
      database = event.target.result;
      resolve(database);
    };

    request.onerror = () => reject(request.error);
  });
}

function stickerTransaction(mode = "readwrite") {
  return database
    .transaction(STORE_NAME, mode)
    .objectStore(STORE_NAME);
}

function saveSticker(sticker) {
  return new Promise((resolve, reject) => {
    const request = stickerTransaction().put(sticker);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function deleteSticker(id) {
  return new Promise((resolve, reject) => {
    const request = stickerTransaction().delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

function getAllStickers() {
  return new Promise((resolve, reject) => {
    const request = stickerTransaction("readonly").getAll();

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

// -------------------------------------
// IMAGE UPLOAD
// -------------------------------------

$("#imageUpload").addEventListener("change", async event => {
  const files = [...event.target.files];

  for (const file of files) {
    if (!["image/png", "image/jpeg"].includes(file.type)) {
      alert("Please upload PNG or JPG images.");
      continue;
    }

    if (file.size > 5 * 1024 * 1024) {
      alert(`${file.name} is larger than 5 MB.`);
      continue;
    }

    const sticker = {
      id: crypto.randomUUID(),
      blob: file,
      x: 30 + Math.random() * 100,
      y: 100 + Math.random() * 100,
      width: 150,
      z: ++highestZ
    };

    await saveSticker(sticker);
    renderSticker(sticker);
  }

  event.target.value = "";
});

// -------------------------------------
// RENDER IMAGE STICKERS
// -------------------------------------

function renderSticker(data) {
  const wrapper = document.createElement("div");
  wrapper.className = "user-sticker";
  wrapper.dataset.id = data.id;

  wrapper.style.left = `${data.x}px`;
  wrapper.style.top = `${data.y}px`;
  wrapper.style.width = `${data.width}px`;
  wrapper.style.zIndex = data.z || ++highestZ;

  highestZ = Math.max(highestZ, data.z || 0);

  const image = document.createElement("img");
  const imageURL = URL.createObjectURL(data.blob);

  image.src = imageURL;
  image.alt = "Uploaded decoration";
  image.draggable = false;

  const remove = document.createElement("button");
  remove.className = "sticker-remove";
  remove.type = "button";
  remove.textContent = "×";
  remove.setAttribute("aria-label", "Remove image");

  const resize = document.createElement("div");
  resize.className = "sticker-resize";
  resize.setAttribute("aria-label", "Resize image");

  wrapper.append(image, remove, resize);
  stickerLayer.appendChild(wrapper);

  // Remove image
  remove.addEventListener("click", async event => {
    event.stopPropagation();

    await deleteSticker(data.id);
    URL.revokeObjectURL(imageURL);
    wrapper.remove();
  });

  // Drag and resize
  let action = null;
  let startX = 0;
  let startY = 0;
  let originalX = 0;
  let originalY = 0;
  let originalWidth = 0;

  wrapper.addEventListener("pointerdown", event => {
    if (event.target === remove) return;

    action = event.target === resize ? "resize" : "drag";

    startX = event.clientX;
    startY = event.clientY;

    originalX = parseFloat(wrapper.style.left) || 0;
    originalY = parseFloat(wrapper.style.top) || 0;
    originalWidth = wrapper.offsetWidth;

    wrapper.style.zIndex = ++highestZ;

    wrapper.setPointerCapture(event.pointerId);
    event.preventDefault();
  });

  wrapper.addEventListener("pointermove", event => {
    if (!action) return;

    const dx = event.clientX - startX;
    const dy = event.clientY - startY;

    if (action === "drag") {
      const maxX = Math.max(
        0,
        stickerLayer.clientWidth - wrapper.offsetWidth
      );

      const maxY = Math.max(
        0,
        stickerLayer.clientHeight - wrapper.offsetHeight
      );

      wrapper.style.left =
        `${Math.max(0, Math.min(maxX, originalX + dx))}px`;

      wrapper.style.top =
        `${Math.max(0, Math.min(maxY, originalY + dy))}px`;
    }

    if (action === "resize") {
      const newWidth = Math.max(
        55,
        Math.min(450, originalWidth + dx)
      );

      wrapper.style.width = `${newWidth}px`;
    }
  });

  async function finishAction() {
    if (!action) return;

    action = null;

    const updated = {
      ...data,
      x: parseFloat(wrapper.style.left) || 0,
      y: parseFloat(wrapper.style.top) || 0,
      width: wrapper.offsetWidth,
      z: Number(wrapper.style.zIndex)
    };

    await saveSticker(updated);
  }

  wrapper.addEventListener("pointerup", finishAction);
  wrapper.addEventListener("pointercancel", finishAction);
}

// -------------------------------------
// RESTORE UPLOADED IMAGES
// -------------------------------------

async function loadStickers() {
  const stickers = await getAllStickers();

  stickers.forEach(renderSticker);
}

// -------------------------------------
// INITIALIZE
// -------------------------------------

async function initialize() {
  loadPlanner();

  try {
    await openDatabase();
    await loadStickers();
  } catch (error) {
    console.error("Could not load image decorations:", error);
    alert("Image storage could not be opened in this browser.");
  }
}

initialize();
