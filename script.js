/* ==================================================
   CONFIGURATION
================================================== */

const STORAGE_KEY = "fullmoon.pocketplanner.tasklog";

const MAX_CHARS = 65;

const DEFAULT_HABITS = ["Cooking", "Reading", "Gym"];

const HABIT_COLORS = [
  "#F5C0CE", // Pink
  "#E5CFF2", // Lavender
  "#BCD7E3", // Powder blue
];

/* ==================================================
   ELEMENTS
================================================== */

const logGrid = document.getElementById("logGrid");

const monthName = document.getElementById("monthName");
const yearName = document.getElementById("yearName");

const prevBtn = document.getElementById("prevMonth");
const nextBtn = document.getElementById("nextMonth");
const todayBtn = document.getElementById("todayBtn");

const habitSettingsBtn = document.getElementById("habitSettingsBtn");

const habitDialog = document.getElementById("habitDialog");

const currentDate = new Date();

let saveTimer;

/* ==================================================
   DASHBOARD SYNC
================================================== */

function notifyDashboardSync() {
  if (window.parent !== window) {
    window.parent.postMessage(
      {
        type: "plannerChanged",
        planner: STORAGE_KEY,
      },
      "*",
    );
  }
}

/* ==================================================
   SAFE STORAGE
================================================== */

/* ==================================================
   TASK LOG STORAGE
================================================== */

function loadTaskLogState() {
  const saved = (() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY)) || {};
    } catch {
      return {};
    }
  })();

  // Read legacy keys for migration
  const oldHabits = (() => {
    try {
      return JSON.parse(
        localStorage.getItem("fullmoon.pocketplanner.tasklog.habits"),
      );
    } catch {
      return null;
    }
  })();

  const oldHabitData = (() => {
    try {
      return JSON.parse(
        localStorage.getItem("fullmoon.pocketplanner.tasklog.habitdata"),
      );
    } catch {
      return null;
    }
  })();

  const state = {
    data:
      saved.data && typeof saved.data === "object" && !Array.isArray(saved.data)
        ? saved.data
        : {},

    habits: Array.isArray(saved.habits)
      ? saved.habits
      : Array.isArray(oldHabits)
        ? oldHabits
        : Array.isArray(oldHabits?.data)
          ? oldHabits.data
          : [...DEFAULT_HABITS],

    habitdata:
      saved.habitdata &&
      typeof saved.habitdata === "object" &&
      !Array.isArray(saved.habitdata)
        ? saved.habitdata
        : oldHabitData?.data || oldHabitData || {},

    updatedAt: saved.updatedAt || 0,
  };

  // Automatically migrate old storage format
  if (oldHabits !== null || oldHabitData !== null) {
    saveTaskLogState(state);

    localStorage.removeItem("fullmoon.pocketplanner.tasklog.habits");

    localStorage.removeItem("fullmoon.pocketplanner.tasklog.habitdata");
  }

  return state;
}

function saveTaskLogState(state) {
  const updatedState = {
    ...state,
    updatedAt: Date.now(),
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedState));

  notifyDashboardSync();

  return updatedState;
}

/* ==================================================
   DAILY NOTES
================================================== */

function loadData() {
  return loadTaskLogState().data;
}

function saveData(data) {
  const state = loadTaskLogState();

  state.data = data;

  saveTaskLogState(state);
}

function queueSave(data) {
  clearTimeout(saveTimer);

  saveTimer = setTimeout(() => {
    saveData(data);
  }, 1000);
}

/* ==================================================
   HABIT NAMES
================================================== */

function loadHabitNames() {
  return loadTaskLogState().habits;
}

function saveHabitNames(names) {
  const state = loadTaskLogState();

  state.habits = names;

  saveTaskLogState(state);
}

/* ==================================================
   HABIT COMPLETION
================================================== */

function loadHabitCompletion() {
  return loadTaskLogState().habitdata;
}

function saveHabitCompletion(data) {
  const state = loadTaskLogState();

  state.habitdata = data;

  saveTaskLogState(state);
}

/* ==================================================
   HABIT HEADER
================================================== */

function createHabitHeading(names) {
  const heading = document.createElement("div");

  heading.className = "habit-heading";

  const labels = document.createElement("div");

  labels.className = "habit-labels";

  names.forEach((name, index) => {
    const label = document.createElement("span");

    // First letter of habit name
    label.textContent = name.charAt(0).toUpperCase();

    // Full name on hover
    label.title = name;

    labels.appendChild(label);
  });

  heading.appendChild(document.createElement("span"));
  heading.appendChild(document.createElement("span"));
  heading.appendChild(document.createElement("span"));

  heading.appendChild(labels);

  return heading;
}

/* ==================================================
   HABIT DOT
================================================== */

function createHabitDot(index, name, completed, dateKey, habitData) {
  const dot = document.createElement("button");

  dot.type = "button";

  dot.className = "habit-dot";

  dot.style.backgroundColor = completed ? HABIT_COLORS[index] : "#fafafa";

  dot.setAttribute(
    "aria-label",
    `${name}: ${completed ? "completed" : "not completed"}`,
  );

  dot.title = name;

  dot.addEventListener("click", () => {
    const current = habitData[dateKey] || [];

    const updated = current.includes(index)
      ? current.filter((id) => id !== index)
      : [...current, index];

    habitData[dateKey] = updated;

    saveHabitCompletion(habitData);

    const isCompleted = updated.includes(index);

    dot.style.backgroundColor = isCompleted ? HABIT_COLORS[index] : "#fafafa";

    dot.setAttribute(
      "aria-label",
      `${name}: ${isCompleted ? "completed" : "not completed"}`,
    );
  });

  return dot;
}

/* ==================================================
   CARET HELPER
================================================== */

function placeCaretAtEnd(el) {
  const range = document.createRange();

  const selection = window.getSelection();

  range.selectNodeContents(el);
  range.collapse(false);

  selection.removeAllRanges();
  selection.addRange(range);
}

/* ==================================================
   CREATE DAILY ROW
================================================== */

function createDayRow(
  year,
  month,
  day,
  plannerData,
  habitData,
  habitNames,
  today,
) {
  const rowDate = new Date(year, month, day);

  const row = document.createElement("div");

  row.className = "log-row";

  const isToday =
    day === today.getDate() &&
    month === today.getMonth() &&
    year === today.getFullYear();

  if (isToday) {
    row.classList.add("today");
  }

  if ([0, 6].includes(rowDate.getDay())) {
    row.classList.add("weekend");
  }

  const dateKey = `${year}-${month + 1}-${day}`;

  row.innerHTML = `
    <div class="log-week">
      ${rowDate
        .toLocaleDateString("en-US", {
          weekday: "short",
        })
        .charAt(0)
        .toUpperCase()}
    </div>

    <div class="log-date">${day}</div>

    <div
      class="log-input"
      contenteditable="true"
      spellcheck="false"
      role="textbox"
      aria-label="Notes for ${dateKey}"
    ></div>
  `;

  /* DAILY NOTE */

  const input = row.querySelector(".log-input");

  input.textContent = plannerData[dateKey] || "";

  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
    }
  });

  input.addEventListener("input", () => {
    let text = input.textContent;

    if (text.includes("\n")) {
      text = text.replace(/\n/g, " ");

      input.textContent = text;

      placeCaretAtEnd(input);
    }

    if (text.length > MAX_CHARS) {
      input.textContent = text.slice(0, MAX_CHARS);

      placeCaretAtEnd(input);
    }

    plannerData[dateKey] = input.textContent;

    queueSave(plannerData);
  });

  /* HABIT DOTS */

  const completedHabits = habitData[dateKey] || [];

  habitNames.forEach((name, index) => {
    const dot = createHabitDot(
      index,
      name,
      completedHabits.includes(index),
      dateKey,
      habitData,
    );

    row.appendChild(dot);
  });

  return row;
}

/* ==================================================
   RENDER MONTH
================================================== */

function renderMonth(date) {
  logGrid.innerHTML = "";

  const year = date.getFullYear();
  const month = date.getMonth();

  const today = new Date();

  monthName.textContent = date.toLocaleString("default", { month: "long" });

  yearName.textContent = year;

  const daysInMonth = new Date(year, month + 1, 0).getDate();

  // Load data once per render

  const plannerData = loadData();

  const habitData = loadHabitCompletion();

  const habitNames = loadHabitNames();

  // Create desktop columns

  const leftColumn = document.createElement("div");

  leftColumn.className = "month-column first-column";

  const rightColumn = document.createElement("div");

  rightColumn.className = "month-column second-column";

  // Habit headings

  leftColumn.appendChild(createHabitHeading(habitNames));

  rightColumn.appendChild(createHabitHeading(habitNames));

  // Dynamically split the month into two columns

  const midpoint = Math.ceil(daysInMonth / 2);

  // Tell CSS how many date rows to display
  logGrid.style.setProperty("--day-rows", midpoint);

  for (let day = 1; day <= daysInMonth; day++) {
    const row = createDayRow(
      year,
      month,
      day,
      plannerData,
      habitData,
      habitNames,
      today,
    );

    if (day <= midpoint) {
      leftColumn.appendChild(row);
    } else {
      rightColumn.appendChild(row);
    }
  }

  logGrid.appendChild(leftColumn);
  logGrid.appendChild(rightColumn);
}

/* ==================================================
   MONTH NAVIGATION
================================================== */

function changeMonth(offset) {
  // Prevent date overflow on months ending on 29-31

  currentDate.setDate(1);

  currentDate.setMonth(currentDate.getMonth() + offset);

  renderMonth(currentDate);
}

prevBtn.onclick = () => changeMonth(-1);

nextBtn.onclick = () => changeMonth(1);

todayBtn.onclick = () => {
  currentDate.setTime(Date.now());

  renderMonth(currentDate);
};

/* ==================================================
   HABIT SETTINGS POPUP
================================================== */

function openHabitDialog() {
  const names = loadHabitNames();

  names.forEach((name, index) => {
    document.getElementById(`habitName${index + 1}`).value = name;
  });

  habitDialog.showModal();
}

habitSettingsBtn.addEventListener("click", openHabitDialog);

document.getElementById("closeHabitDialog").onclick = () => habitDialog.close();

document.getElementById("cancelHabitChanges").onclick = () =>
  habitDialog.close();

document.getElementById("saveHabitChanges").onclick = () => {
  const names = [1, 2, 3].map((index) => {
    const input = document.getElementById(`habitName${index}`);

    const value = input.value.trim();

    return value || DEFAULT_HABITS[index - 1];
  });

  saveHabitNames(names);

  habitDialog.close();

  // Update initials in the calendar
  renderMonth(currentDate);
};

/* ==================================================
   SWIPE SUPPORT
================================================== */

let touchStartX = 0;
let touchStartY = 0;

document.addEventListener(
  "touchstart",
  (e) => {
    touchStartX = e.changedTouches[0].screenX;
    touchStartY = e.changedTouches[0].screenY;
  },
  { passive: true },
);

document.addEventListener(
  "touchend",
  (e) => {
    if (window.innerWidth > 768) return;

    const diffX = e.changedTouches[0].screenX - touchStartX;

    const diffY = e.changedTouches[0].screenY - touchStartY;

    // Only horizontal swipes change months
    if (Math.abs(diffX) > 60 && Math.abs(diffX) > Math.abs(diffY)) {
      changeMonth(diffX < 0 ? 1 : -1);
    }
  },
  { passive: true },
);

/* ==================================================
   INITIALIZE
================================================== */

renderMonth(currentDate);
