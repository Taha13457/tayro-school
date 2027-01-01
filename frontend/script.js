
const API = "http://localhost:3000/api";

let token = window.localStorage.getItem("tayro_token");
let currentUser = null;
let subjects = [];
let currentSubject = null;
let isRegisterMode = false;
let isAiSending = false;

// برنامه‌ریز
let dailyTasks = [];
let selectedStudyDate = getLocalDate();
let editingTaskId = null;
let smartTaskCounter = 0;

// تقویم شمسی
let calendarYear = 0;
let calendarMonth = 0;

// ==============================
// DOM ELEMENTS
// ==============================

const authScreen = document.getElementById("authScreen");
const app = document.getElementById("app");

const authForm = document.getElementById("authForm");
const authTitle = document.getElementById("authTitle");
const authSubtitle = document.getElementById("authSubtitle");
const authName = document.getElementById("authName");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const nameGroup = document.getElementById("nameGroup");
const authMessage = document.getElementById("authMessage");
const authSubmit = document.getElementById("authSubmit");
const switchAuth = document.getElementById("switchAuth");
const switchText = document.getElementById("switchText");

const logoutBtn = document.getElementById("logoutBtn");
const userWelcome = document.getElementById("userWelcome");
const welcomeName = document.getElementById("welcomeName");

const addSubjectBtn = document.getElementById("addSubjectBtn");
const subjectModal = document.getElementById("subjectModal");
const closeModal = document.getElementById("closeModal");
const subjectForm = document.getElementById("subjectForm");
const subjectName = document.getElementById("subjectName");
const subjectDescription = document.getElementById("subjectDescription");
const subjectMessage = document.getElementById("subjectMessage");
const subjectsContainer = document.getElementById("subjectsContainer");
const subjectCount = document.getElementById("subjectCount");

const subjectDetailSection = document.getElementById("subjectDetailSection");
const detailSubjectName = document.getElementById("detailSubjectName");
const detailSubjectDescription = document.getElementById("detailSubjectDescription");
const backToSubjectsBtn = document.getElementById("backToSubjectsBtn");

const subjectFileForm = document.getElementById("subjectFileForm");
const subjectPdfInput = document.getElementById("subjectPdfInput");
const subjectFileMessage = document.getElementById("subjectFileMessage");
const subjectFilesContainer = document.getElementById("subjectFilesContainer");
const uploadSubjectFileBtn = document.getElementById("uploadSubjectFileBtn");

const subjectPdfDropzone = document.getElementById("subjectPdfDropzone");
const selectedPdfInfo = document.getElementById("selectedPdfInfo");
const selectedPdfName = document.getElementById("selectedPdfName");
const selectedPdfMeta = document.getElementById("selectedPdfMeta");

const aiChatForm = document.getElementById("aiChatForm");
const aiMessage = document.getElementById("aiMessage");
const aiChatBox = document.getElementById("aiChatBox");
const aiSendBtn = document.getElementById("aiSendBtn");

// ==============================
// UTILITIES
// ==============================

function toPersianNumber(number) {
  return String(number).replace(/\d/g, digit => "۰۱۲۳۴۵۶۷۸۹"[Number(digit)]);
}

function showMessage(element, message, success = false) {
  if (!element) return;

  element.textContent = message;
  element.classList.toggle("success", success);
}

function formatFileSize(bytes) {
  if (!bytes) return "نامشخص";

  if (bytes < 1024) return `${bytes} بایت`;

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} کیلوبایت`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} مگابایت`;
}

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, character => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    };

    return entities[character];
  });
}

// ==============================
// DATE SYSTEM
// ==============================

function getLocalDate() {
  const now = new Date();

  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function parseISODate(dateString) {
  if (!dateString) return null;

  const match = String(dateString).match(/^(\d{4})-(\d{2})-(\d{2})/);

  if (!match) return null;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);

  const date = new Date(year, month - 1, day, 12, 0, 0);

  if (Number.isNaN(date.getTime())) return null;

  if (
      date.getFullYear() !== year ||
      date.getMonth() !== month - 1 ||
      date.getDate() !== day
  ) {
    return null;
  }

  return date;
}

function getJalaliParts(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) {
    return null;
  }

  const formatter = new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
    year: "numeric",
    month: "numeric",
    day: "numeric"
  });

  const parts = formatter.formatToParts(date);
  const result = {};

  parts.forEach(part => {
    if (part.type === "year") result.year = Number(part.value);
    if (part.type === "month") result.month = Number(part.value);
    if (part.type === "day") result.day = Number(part.value);
  });

  if (
      !Number.isInteger(result.year) ||
      !Number.isInteger(result.month) ||
      !Number.isInteger(result.day)
  ) {
    return null;
  }

  return result;
}

function getPersianDate(dateString) {
  const date = parseISODate(dateString);

  if (!date) return "";

  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(date);
}

function formatDate(dateString) {
  if (!dateString) return "";

  let date;

  if (/^\d{4}-\d{2}-\d{2}/.test(String(dateString))) {
    date = parseISODate(dateString);
  } else {
    date = new Date(dateString);
  }

  if (!date || Number.isNaN(date.getTime())) return "";

  return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
    year: "numeric",
    month: "long",
    day: "numeric"
  }).format(date);
}

function getJalaliMonthStart(year, month) {
  if (!Number.isInteger(year) || month < 1 || month > 12) {
    return null;
  }

  const start = new Date(year + 621, 0, 1, 12);
  const end = new Date(year + 622, 3, 1, 12);

  for (
      let date = new Date(start);
      date < end;
      date.setDate(date.getDate() + 1)
  ) {
    const parts = getJalaliParts(date);

    if (
        parts &&
        parts.year === year &&
        parts.month === month &&
        parts.day === 1
    ) {
      return new Date(date);
    }
  }

  console.error("Jalali month not found:", year, month);
  return null;
}

function getJalaliMonthLength(year, month) {
  const start = getJalaliMonthStart(year, month);

  if (!start) return 0;

  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;

  const nextStart = getJalaliMonthStart(nextYear, nextMonth);

  if (!nextStart) return 0;

  return Math.round(
      (nextStart.getTime() - start.getTime()) / 86400000
  );
}

function jalaliToISO(year, month, day) {
  const monthLength = getJalaliMonthLength(year, month);

  if (!monthLength || day < 1 || day > monthLength) {
    return "";
  }

  const start = getJalaliMonthStart(year, month);

  if (!start) return "";

  const date = new Date(start);
  date.setDate(date.getDate() + day - 1);

  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");

  return `${y}-${m}-${d}`;
}

function addMinutesToTime(time, duration) {
  const [hours, minutes] = time.split(":").map(Number);
  const total = hours * 60 + minutes + Number(duration);

  if (total >= 1440) return null;

  const newHours = Math.floor(total / 60);
  const newMinutes = total % 60;

  return `${String(newHours).padStart(2, "0")}:${String(newMinutes).padStart(2, "0")}`;
}

function formatDuration(minutes) {
  const value = Number(minutes) || 0;

  const hours = Math.floor(value / 60);
  const remainingMinutes = value % 60;

  if (hours && remainingMinutes) {
    return `${toPersianNumber(hours)} ساعت و ${toPersianNumber(remainingMinutes)} دقیقه`;
  }

  if (hours) return `${toPersianNumber(hours)} ساعت`;

  return `${toPersianNumber(remainingMinutes)} دقیقه`;
}

// ==============================
// API REQUEST
// ==============================

async function apiRequest(endpoint, options = {}) {
  const isFormData = options.body instanceof FormData;

  const headers = {
    ...(!isFormData ? { "Content-Type": "application/json" } : {}),
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(API + endpoint, {
    ...options,
    headers
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(data.message || "خطایی در ارتباط با سرور رخ داده است.");
  }

  return data;
}

// ==============================
// PDF UPLOAD
// ==============================

function updateSelectedPdf() {
  if (!subjectPdfInput || !selectedPdfInfo) return;

  const file = subjectPdfInput.files[0];

  if (!file) {
    selectedPdfInfo.classList.remove("visible");
    return;
  }

  if (selectedPdfName) selectedPdfName.textContent = file.name;

  if (selectedPdfMeta) {
    selectedPdfMeta.textContent = formatFileSize(file.size);
  }

  selectedPdfInfo.classList.add("visible");
}

if (subjectPdfInput) {
  subjectPdfInput.addEventListener("change", updateSelectedPdf);
}

if (subjectPdfDropzone) {
  ["dragenter", "dragover"].forEach(eventName => {
    subjectPdfDropzone.addEventListener(eventName, event => {
      event.preventDefault();
      subjectPdfDropzone.classList.add("drag-over");
    });
  });

  ["dragleave", "drop"].forEach(eventName => {
    subjectPdfDropzone.addEventListener(eventName, event => {
      event.preventDefault();
      subjectPdfDropzone.classList.remove("drag-over");
    });
  });

  subjectPdfDropzone.addEventListener("drop", event => {
    const files = event.dataTransfer.files;

    if (!files.length || !subjectPdfInput) return;

    const transfer = new DataTransfer();
    transfer.items.add(files[0]);

    subjectPdfInput.files = transfer.files;

    updateSelectedPdf();
  });
}

// ==============================
// AUTHENTICATION
// ==============================

function showAuth() {
  if (authScreen) authScreen.classList.remove("hidden");
  if (app) app.classList.add("hidden");
}

function showDashboard() {
  if (authScreen) authScreen.classList.add("hidden");
  if (app) app.classList.remove("hidden");
}

function setAuthMode(register) {
  isRegisterMode = register;

  authTitle.textContent = register ? "ساخت حساب جدید" : "خوش برگشتی!";

  authSubtitle.textContent = register
      ? "برای شروع، اطلاعاتت رو وارد کن."
      : "برای ادامه وارد حساب خودت شو.";

  nameGroup.classList.toggle("hidden", !register);
  authName.required = register;

  authSubmit.textContent = register ? "ساخت حساب کاربری" : "ورود به حساب";

  switchText.textContent = register
      ? "قبلاً حساب ساختی؟"
      : "حساب کاربری نداری؟";

  switchAuth.textContent = register ? "وارد شو" : "ثبت‌نام کن";

  authForm.reset();
  showMessage(authMessage, "");
}

switchAuth.addEventListener("click", () => {
  setAuthMode(!isRegisterMode);
});

// ==============================
// LOGIN / REGISTER
// ==============================

authForm.addEventListener("submit", async event => {
  event.preventDefault();

  const name = authName.value.trim();
  const email = authEmail.value.trim().toLowerCase();
  const password = authPassword.value;

  if (isRegisterMode && !name) {
    showMessage(authMessage, "نام خودت رو وارد کن.");
    return;
  }

  authSubmit.disabled = true;
  authSubmit.textContent = "لطفاً صبر کن...";

  showMessage(authMessage, "");

  try {
    const endpoint = isRegisterMode ? "/auth/register" : "/auth/login";

    const body = isRegisterMode
        ? { name, email, password }
        : { email, password };

    const data = await apiRequest(endpoint, {
      method: "POST",
      body: JSON.stringify(body)
    });

    if (!data.token || !data.user) {
      throw new Error("اطلاعات ورود از سرور کامل دریافت نشد.");
    }

    token = data.token;
    currentUser = data.user;

    window.localStorage.setItem("tayro_token", token);

    await openDashboard();

  } catch (error) {
    showMessage(authMessage, error.message);

  } finally {
    authSubmit.disabled = false;
    authSubmit.textContent = isRegisterMode
        ? "ساخت حساب کاربری"
        : "ورود به حساب";
  }
});

// ==============================
// DASHBOARD
// ==============================

async function openDashboard() {
  showDashboard();

  const name = currentUser?.name || "دوست من";

  userWelcome.textContent = name;
  welcomeName.textContent = `سلام ${name}!`;

  showSubjectsList();

  await loadSubjects();

  setupDailyPlanner();
  await loadDailyTasks();
}

// ==============================
// SUBJECTS
// ==============================

async function loadSubjects() {
  try {
    const data = await apiRequest("/subjects");

    subjects = data.subjects || [];

    renderSubjects();

    if (currentSubject) {
      const updatedSubject = subjects.find(
          subject => String(subject.id) === String(currentSubject.id)
      );

      if (updatedSubject) {
        currentSubject = updatedSubject;
      } else {
        showSubjectsList();
      }
    }

    if (document.getElementById("dailySubject")) {
      updatePlannerSubjectOptions();
    }

  } catch (error) {
    if (
        error.message.includes("نشست") ||
        error.message.includes("وارد حساب")
    ) {
      logout();
      return;
    }

    alert(error.message);
  }
}

function renderSubjects() {
  subjectsContainer.replaceChildren();

  if (subjects.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-state";

    const heading = document.createElement("h3");
    heading.textContent = "هنوز درسی اضافه نکردی!";

    const paragraph = document.createElement("p");
    paragraph.textContent = "اولین درس خودت را به برنامه اضافه کن.";

    empty.append(heading, paragraph);
    subjectsContainer.append(empty);
  }

  subjects.forEach(subject => {
    const card = document.createElement("article");
    card.className = "subject-card";

    const title = document.createElement("h3");
    title.textContent = subject.name;

    const description = document.createElement("p");
    description.textContent = subject.description || "توضیحی ثبت نشده است.";

    const openButton = document.createElement("button");
    openButton.type = "button";
    openButton.className = "subject-open";
    openButton.textContent = "مشاهده کتاب‌ها و جزوه‌ها";

    openButton.addEventListener("click", () => openSubject(subject));

    const deleteButton = document.createElement("button");
    deleteButton.className = "subject-delete";
    deleteButton.type = "button";
    deleteButton.textContent = "حذف درس";

    deleteButton.addEventListener("click", async event => {
      event.stopPropagation();

      if (!confirm("آیا از حذف این درس مطمئنی؟")) return;

      try {
        await apiRequest(`/subjects/${subject.id}`, {
          method: "DELETE"
        });

        if (
            currentSubject &&
            String(currentSubject.id) === String(subject.id)
        ) {
          showSubjectsList();
        }

        await loadSubjects();

      } catch (error) {
        alert(error.message);
      }
    });

    card.append(title, description, openButton, deleteButton);

    card.addEventListener("click", () => openSubject(subject));

    subjectsContainer.append(card);
  });

  subjectCount.textContent = `${toPersianNumber(subjects.length)} درس ثبت شده`;
}

// ==============================
// SUBJECT DETAIL PAGE
// ==============================

function showSubjectsList() {
  currentSubject = null;

  subjectDetailSection.classList.add("hidden");
  document.getElementById("subjects").classList.remove("hidden");

  subjectFileForm.reset();
  updateSelectedPdf();

  showMessage(subjectFileMessage, "");
}

async function openSubject(subject) {
  currentSubject = subject;

  document.getElementById("subjects").classList.add("hidden");
  subjectDetailSection.classList.remove("hidden");

  detailSubjectName.textContent = subject.name;

  detailSubjectDescription.textContent =
      subject.description || "کتاب‌ها و جزوه‌های مربوط به این درس";

  subjectFileForm.reset();
  updateSelectedPdf();

  showMessage(subjectFileMessage, "");

  await loadSubjectFiles();
}

backToSubjectsBtn.addEventListener("click", showSubjectsList);

// ==============================
// SUBJECT FILES
// ==============================

async function loadSubjectFiles() {
  if (!currentSubject) return;

  subjectFilesContainer.replaceChildren();

  const loading = document.createElement("p");
  loading.textContent = "در حال دریافت فایل‌ها...";
  subjectFilesContainer.append(loading);

  try {
    const data = await apiRequest(`/subject-files/${currentSubject.id}`);
    renderSubjectFiles(data.files || []);

  } catch (error) {
    subjectFilesContainer.replaceChildren();

    const message = document.createElement("p");
    message.textContent = error.message;

    subjectFilesContainer.append(message);
  }
}

function renderSubjectFiles(files) {
  subjectFilesContainer.replaceChildren();

  if (files.length === 0) {
    const empty = document.createElement("div");
    empty.className = "empty-files";
    empty.textContent = "هنوز کتاب یا جزوه‌ای برای این درس آپلود نکردی.";

    subjectFilesContainer.append(empty);
    return;
  }

  files.forEach(file => {
    const item = document.createElement("article");
    item.className = "subject-file-card";

    const icon = document.createElement("div");
    icon.className = "file-icon";
    icon.textContent = "PDF";

    const info = document.createElement("div");
    info.className = "file-info";

    const name = document.createElement("h4");
    name.textContent = file.original_name;

    const details = document.createElement("p");

    details.textContent =
        formatFileSize(file.file_size) +
        (file.created_at ? ` • ${formatDate(file.created_at)}` : "");

    info.append(name, details);

    const actions = document.createElement("div");
    actions.className = "file-actions";

    const viewButton = document.createElement("button");
    viewButton.type = "button";
    viewButton.textContent = "مشاهده";
    viewButton.addEventListener("click", () => openPdfFile(file));

    const downloadButton = document.createElement("button");
    downloadButton.type = "button";
    downloadButton.textContent = "دانلود";
    downloadButton.addEventListener("click", () => downloadPdfFile(file));

    const deleteButton = document.createElement("button");
    deleteButton.type = "button";
    deleteButton.textContent = "حذف";
    deleteButton.className = "file-delete-btn";

    deleteButton.addEventListener("click", async () => {
      if (!confirm("از حذف این فایل مطمئنی؟")) return;

      try {
        await apiRequest(`/subject-files/file/${file.id}`, {
          method: "DELETE"
        });

        await loadSubjectFiles();

      } catch (error) {
        alert(error.message);
      }
    });

    actions.append(viewButton, downloadButton, deleteButton);
    item.append(icon, info, actions);
    subjectFilesContainer.append(item);
  });
}

async function getPdfBlob(file, action) {
  const response = await fetch(
      `${API}/subject-files/file/${file.id}/${action}`,
      {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`
        }
      }
  );

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.message || "دریافت فایل ناموفق بود.");
  }

  return await response.blob();
}

async function openPdfFile(file) {
  const previewWindow = window.open("about:blank", "_blank");

  if (!previewWindow) {
    alert("لطفاً اجازه باز شدن پنجره جدید را در مرورگر فعال کن.");
    return;
  }

  try {
    const blob = await getPdfBlob(file, "view");
    const pdfUrl = URL.createObjectURL(blob);

    previewWindow.location.href = pdfUrl;

  } catch (error) {
    previewWindow.close();
    alert(error.message);
  }
}

async function downloadPdfFile(file) {
  try {
    const blob = await getPdfBlob(file, "download");

    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = file.original_name || "document.pdf";

    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 60000);

  } catch (error) {
    alert(error.message);
  }
}

// ==============================
// UPLOAD PDF
// ==============================

subjectFileForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (!currentSubject) {
    showMessage(subjectFileMessage, "ابتدا یک درس انتخاب کن.");
    return;
  }

  const file = subjectPdfInput.files[0];

  if (!file) {
    showMessage(subjectFileMessage, "یک فایل PDF انتخاب کن.");
    return;
  }

  if (
      !file.name.toLowerCase().endsWith(".pdf") ||
      file.type !== "application/pdf"
  ) {
    showMessage(subjectFileMessage, "فقط فایل PDF قابل قبول است.");
    return;
  }

  const maxSize = 20 * 1024 * 1024;

  if (file.size > maxSize) {
    showMessage(subjectFileMessage, "حجم فایل نباید بیشتر از ۲۰ مگابایت باشد.");
    return;
  }

  const formData = new FormData();
  formData.append("file", file);

  uploadSubjectFileBtn.disabled = true;
  uploadSubjectFileBtn.textContent = "در حال آپلود...";

  showMessage(subjectFileMessage, "");

  try {
    await apiRequest(`/subject-files/${currentSubject.id}`, {
      method: "POST",
      body: formData
    });

    subjectFileForm.reset();
    updateSelectedPdf();

    showMessage(subjectFileMessage, "فایل با موفقیت آپلود شد.", true);

    await loadSubjectFiles();

  } catch (error) {
    showMessage(subjectFileMessage, error.message);

  } finally {
    uploadSubjectFileBtn.disabled = false;
    uploadSubjectFileBtn.innerHTML = 'آپلود فایل <span>↑</span>';
  }
});

// ==============================
// SUBJECT MODAL
// ==============================

function openModal() {
  subjectModal.classList.add("show");
  subjectModal.setAttribute("aria-hidden", "false");
  subjectName.focus();
}

function hideModal() {
  subjectModal.classList.remove("show");
  subjectModal.setAttribute("aria-hidden", "true");
  showMessage(subjectMessage, "");
}

addSubjectBtn.addEventListener("click", openModal);
closeModal.addEventListener("click", hideModal);

subjectModal.addEventListener("click", event => {
  if (event.target === subjectModal) hideModal();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    hideModal();
    closeJalaliCalendar();
  }
});

subjectForm.addEventListener("submit", async event => {
  event.preventDefault();

  const name = subjectName.value.trim();
  const description = subjectDescription.value.trim();

  if (!name) return;

  const submitButton = subjectForm.querySelector('button[type="submit"]');
  submitButton.disabled = true;

  showMessage(subjectMessage, "");

  try {
    await apiRequest("/subjects", {
      method: "POST",
      body: JSON.stringify({ name, description })
    });

    subjectForm.reset();
    hideModal();

    await loadSubjects();

  } catch (error) {
    showMessage(subjectMessage, error.message);

  } finally {
    submitButton.disabled = false;
  }
});

// ==================================================
// TAYRO JALALI CALENDAR
// ==================================================

function addCalendarStyles() {
  if (document.getElementById("tayroCalendarStyles")) return;

  const style = document.createElement("style");
  style.id = "tayroCalendarStyles";

  style.textContent = `
    .planner-date-box {
      position: relative;
      z-index: 20;
    }

    .planner-date-trigger {
      width: 100%;
      min-height: 44px;
      margin-top: 10px;
      padding: 10px 14px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      direction: rtl;
      color: var(--text, #edf5ef);
      background: var(--panel-light, #0e1711);
      border: 1px solid var(--border, #19271e);
      border-radius: 12px;
      cursor: pointer;
      font: inherit;
      transition: .2s ease;
    }

    .planner-date-trigger:hover {
      border-color: var(--green, #00e89a);
      background: var(--panel-hover, #111e15);
    }

    .planner-date-trigger span:last-child {
      color: var(--green, #00e89a);
      font-size: 18px;
    }

    .jalali-calendar {
      position: absolute;
      top: calc(100% + 10px);
      left: 0;
      z-index: 9999;
      width: min(320px, calc(100vw - 36px));
      padding: 16px;
      color: var(--text, #edf5ef);
      background: #0a100c;
      border: 1px solid #20382a;
      border-radius: 18px;
      box-shadow: 0 20px 60px rgba(0,0,0,.55);
      direction: rtl;
      display: none;
      animation: jalaliCalendarIn .18s ease;
    }

    .jalali-calendar.show {
      display: block;
    }

    @keyframes jalaliCalendarIn {
      from {
        opacity: 0;
        transform: translateY(-7px);
      }

      to {
        opacity: 1;
        transform: translateY(0);
      }
    }

    .jalali-calendar-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
      margin-bottom: 16px;
    }

    .jalali-calendar-title {
      font-size: 15px;
      font-weight: 800;
      color: #edf5ef;
    }

    .jalali-calendar-nav {
      width: 34px;
      height: 34px;
      border: 1px solid #20382a;
      border-radius: 10px;
      color: #00e89a;
      background: #101b13;
      cursor: pointer;
      font-size: 18px;
    }

    .jalali-calendar-nav:hover {
      background: #173323;
    }

    .jalali-calendar-weekdays,
    .jalali-calendar-days {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 5px;
      text-align: center;
    }

    .jalali-calendar-weekdays {
      margin-bottom: 8px;
    }

    .jalali-calendar-weekdays span {
      color: #84938a;
      font-size: 11px;
      padding: 5px 0;
    }

    .jalali-calendar-day {
      min-width: 0;
      height: 36px;
      border: 1px solid transparent;
      border-radius: 9px;
      color: #dce9df;
      background: transparent;
      cursor: pointer;
      font: inherit;
      font-size: 13px;
      transition: .15s ease;
    }

    .jalali-calendar-day:hover {
      color: #00e89a;
      background: #14251a;
      border-color: #245438;
    }

    .jalali-calendar-day.today {
      border-color: #00a96f;
      color: #00e89a;
    }

    .jalali-calendar-day.selected {
      color: #04110a;
      background: #00e89a;
      font-weight: 900;
    }

    .jalali-calendar-day.empty {
      pointer-events: none;
    }

    .jalali-calendar-footer {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
      margin-top: 14px;
      padding-top: 12px;
      border-top: 1px solid #19271e;
    }

    .jalali-calendar-footer button {
      padding: 7px 12px;
      border: 1px solid #20382a;
      border-radius: 9px;
      color: #dce9df;
      background: #101b13;
      cursor: pointer;
      font: inherit;
      font-size: 12px;
    }

    .jalali-calendar-footer button:hover {
      border-color: #00e89a;
      color: #00e89a;
    }

    @media(max-width: 480px) {
      .jalali-calendar {
        left: auto;
        right: 0;
      }
    }
  `;

  document.head.appendChild(style);
}

function openJalaliCalendar() {
  const calendar = document.getElementById("jalaliCalendar");

  if (!calendar) return;

  const selectedDate = parseISODate(selectedStudyDate);

  if (!selectedDate) {
    console.error("Selected study date is invalid:", selectedStudyDate);
    return;
  }

  const parts = getJalaliParts(selectedDate);

  if (!parts) return;

  calendarYear = parts.year;
  calendarMonth = parts.month;

  renderJalaliCalendar();

  calendar.classList.add("show");
}

function closeJalaliCalendar() {
  const calendar = document.getElementById("jalaliCalendar");

  if (calendar) {
    calendar.classList.remove("show");
  }
}

function changeJalaliMonth(amount) {
  calendarMonth += amount;

  if (calendarMonth > 12) {
    calendarMonth = 1;
    calendarYear++;
  }

  if (calendarMonth < 1) {
    calendarMonth = 12;
    calendarYear--;
  }

  renderJalaliCalendar();
}

function renderJalaliCalendar() {
  const calendar = document.getElementById("jalaliCalendar");

  if (!calendar) return;

  const monthNames = [
    "فروردین",
    "اردیبهشت",
    "خرداد",
    "تیر",
    "مرداد",
    "شهریور",
    "مهر",
    "آبان",
    "آذر",
    "دی",
    "بهمن",
    "اسفند"
  ];

  const weekDays = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

  const monthStart = getJalaliMonthStart(calendarYear, calendarMonth);

  if (!monthStart) return;

  const firstDay = (monthStart.getDay() + 1) % 7;
  const monthLength = getJalaliMonthLength(calendarYear, calendarMonth);

  if (!monthLength) return;

  const selectedDate = parseISODate(selectedStudyDate);
  const selectedParts = selectedDate ? getJalaliParts(selectedDate) : null;
  const todayParts = getJalaliParts(new Date());

  let daysHTML = "";

  for (let i = 0; i < firstDay; i++) {
    daysHTML += `<span class="jalali-calendar-day empty"></span>`;
  }

  for (let day = 1; day <= monthLength; day++) {
    const isSelected =
        selectedParts &&
        selectedParts.year === calendarYear &&
        selectedParts.month === calendarMonth &&
        selectedParts.day === day;

    const isToday =
        todayParts &&
        todayParts.year === calendarYear &&
        todayParts.month === calendarMonth &&
        todayParts.day === day;

    const classes = [
      "jalali-calendar-day",
      isSelected ? "selected" : "",
      isToday ? "today" : ""
    ].filter(Boolean).join(" ");

    daysHTML += `
      <button
        type="button"
        class="${classes}"
        data-jalali-day="${day}"
      >
        ${toPersianNumber(day)}
      </button>
    `;
  }

  calendar.innerHTML = `
    <div class="jalali-calendar-header">

      <button
        type="button"
        class="jalali-calendar-nav"
        data-calendar-prev
        aria-label="ماه قبل"
      >
        ‹
      </button>

      <strong class="jalali-calendar-title">
        ${monthNames[calendarMonth - 1]} ${toPersianNumber(calendarYear)}
      </strong>

      <button
        type="button"
        class="jalali-calendar-nav"
        data-calendar-next
        aria-label="ماه بعد"
      >
        ›
      </button>

    </div>

    <div class="jalali-calendar-weekdays">
      ${weekDays.map(day => `<span>${day}</span>`).join("")}
    </div>

    <div class="jalali-calendar-days">
      ${daysHTML}
    </div>

    <div class="jalali-calendar-footer">
      <button type="button" data-calendar-today>
        رفتن به امروز
      </button>

      <button type="button" data-calendar-close>
        بستن
      </button>
    </div>
  `;
}

async function selectJalaliDay(day) {
  const monthLength = getJalaliMonthLength(calendarYear, calendarMonth);

  if (!Number.isInteger(day) || day < 1 || day > monthLength) {
    return;
  }

  const isoDate = jalaliToISO(calendarYear, calendarMonth, day);

  if (!isoDate) return;

  selectedStudyDate = isoDate;

  updatePlannerDate();
  closeJalaliCalendar();

  await loadDailyTasks();
}

function setupCalendarEvents() {
  const trigger = document.getElementById("plannerDateTrigger");
  const calendar = document.getElementById("jalaliCalendar");

  if (!trigger || !calendar) return;

  if (calendar.dataset.eventsReady === "true") return;

  calendar.dataset.eventsReady = "true";

  trigger.addEventListener("click", event => {
    event.stopPropagation();

    if (calendar.classList.contains("show")) {
      closeJalaliCalendar();
    } else {
      openJalaliCalendar();
    }
  });

  calendar.addEventListener("click", async event => {
    event.stopPropagation();

    if (!(event.target instanceof Element)) return;

    const previous = event.target.closest("[data-calendar-prev]");
    const next = event.target.closest("[data-calendar-next]");
    const today = event.target.closest("[data-calendar-today]");
    const close = event.target.closest("[data-calendar-close]");
    const dayButton = event.target.closest("[data-jalali-day]");

    if (previous) {
      changeJalaliMonth(-1);
      return;
    }

    if (next) {
      changeJalaliMonth(1);
      return;
    }

    if (today) {
      const parts = getJalaliParts(new Date());

      if (!parts) return;

      calendarYear = parts.year;
      calendarMonth = parts.month;

      renderJalaliCalendar();
      return;
    }

    if (close) {
      closeJalaliCalendar();
      return;
    }

    if (dayButton) {
      await selectJalaliDay(Number(dayButton.dataset.jalaliDay));
    }
  });

  document.addEventListener("click", event => {
    if (!(event.target instanceof Node)) return;

    const clickedInsideCalendar = calendar.contains(event.target);
    const clickedOnTrigger = trigger.contains(event.target);

    if (!clickedInsideCalendar && !clickedOnTrigger) {
      closeJalaliCalendar();
    }
  });
}

// ==================================================
// TAYRO DAILY PLANNER
// ==================================================

function setupDailyPlanner() {
  const dailySection = document.getElementById("daily");

  if (!dailySection) {
    console.error("Daily section not found.");
    return;
  }

  if (document.getElementById("plannerRoot")) return;

  addCalendarStyles();

  dailySection.innerHTML = `
    <div class="planner-root" id="plannerRoot">

      <div class="planner-header">
        <div>
          <span class="planner-eyebrow">TAYRO STUDY SYSTEM</span>
          <h2>برنامه‌ریز روزانه</h2>
          <p>برنامه امروزت رو بساز، مدیریت کن و پیشرفتت رو ببین.</p>
        </div>

        <div class="planner-date-box">
          <span>تاریخ انتخاب‌شده</span>
          <strong id="plannerPersianDate">---</strong>

          <button
            type="button"
            id="plannerDateTrigger"
            class="planner-date-trigger"
          >
            <span>انتخاب تاریخ شمسی</span>
            <span>▦</span>
          </button>

          <div
            class="jalali-calendar"
            id="jalaliCalendar"
          ></div>
        </div>
      </div>

      <div class="planner-stats">

        <div class="planner-stat">
          <span>کل برنامه‌ها</span>
          <strong id="plannerTotal">۰</strong>
          <small>برنامه ثبت‌شده</small>
        </div>

        <div class="planner-stat">
          <span>انجام‌شده</span>
          <strong id="plannerCompleted">۰</strong>
          <small>برنامه تکمیل‌شده</small>
        </div>

        <div class="planner-stat">
          <span>زمان مطالعه</span>
          <strong id="plannerDuration">۰</strong>
          <small>دقیقه برنامه‌ریزی‌شده</small>
        </div>

        <div class="planner-stat">
          <span>درصد پیشرفت</span>
          <strong id="plannerPercentage">۰٪</strong>
          <small>عملکرد امروز</small>
        </div>

      </div>

      <div class="planner-progress">
        <div class="planner-progress-top">
          <span>پیشرفت روزانه</span>
          <strong id="plannerProgressText">۰٪</strong>
        </div>

        <div class="planner-progress-track">
          <div id="plannerProgressBar"></div>
        </div>
      </div>

      <div class="planner-columns">

        <div class="planner-main-column">

          <div class="planner-panel">

            <div class="planner-panel-heading">
              <div>
                <span class="planner-eyebrow">YOUR SCHEDULE</span>
                <h3>برنامه‌های این روز</h3>
              </div>

              <button
                type="button"
                class="planner-refresh"
                id="plannerRefresh"
              >
                ↻ بروزرسانی
              </button>
            </div>

            <div id="plannerTaskList" class="planner-task-list">
              <div class="planner-loading">
                در حال دریافت برنامه‌ها...
              </div>
            </div>

          </div>

        </div>

        <div class="planner-side-column">

          <div class="planner-panel">

            <span class="planner-eyebrow">MANUAL MODE</span>
            <h3 id="manualFormTitle">ثبت برنامه جدید</h3>

            <form id="manualTaskForm" class="planner-form">

              <label>
                عنوان برنامه
                <input
                  type="text"
                  id="dailyTitle"
                  placeholder="مثلاً مطالعه فصل اول"
                  required
                >
              </label>

              <label>
                درس
                <select id="dailySubject">
                  <option value="">بدون درس مشخص</option>
                </select>
              </label>

              <div class="planner-form-row">
                <label>
                  ساعت شروع
                  <input type="time" id="dailyStart" value="16:00" required>
                </label>

                <label>
                  مدت مطالعه
                  <input
                    type="number"
                    id="dailyDurationInput"
                    min="1"
                    max="1440"
                    value="60"
                    required
                  >
                </label>
              </div>

              <label>
                فصل
                <input type="text" id="dailyChapter" placeholder="مثلاً فصل دوم">
              </label>

              <label>
                مبحث
                <input type="text" id="dailyTopic" placeholder="مثلاً مشتق">
              </label>

              <div class="planner-form-row">
                <label>
                  صفحه شروع
                  <input type="number" id="dailyPageStart" min="1" placeholder="اختیاری">
                </label>

                <label>
                  صفحه پایان
                  <input type="number" id="dailyPageEnd" min="1" placeholder="اختیاری">
                </label>
              </div>

              <label>
                اولویت
                <select id="dailyPriority">
                  <option value="normal">معمولی</option>
                  <option value="high">زیاد</option>
                  <option value="low">کم</option>
                </select>
              </label>

              <label>
                توضیحات
                <textarea id="dailyNotes" rows="2" placeholder="یادداشت یا توضیح برنامه..."></textarea>
              </label>

              <div id="manualTaskMessage" class="planner-message"></div>

              <button type="submit" id="manualTaskSubmit" class="planner-primary-btn">
                ثبت برنامه
              </button>

              <button
                type="button"
                id="cancelTaskEdit"
                class="planner-secondary-btn hidden"
              >
                لغو ویرایش
              </button>

            </form>

          </div>

          <div class="planner-panel smart-panel">

            <span class="planner-eyebrow">SMART SCHEDULER</span>
            <h3>برنامه‌ریزی هوشمند</h3>

            <p class="planner-description">
              برنامه‌ها و مدت مطالعه رو وارد کن تا سیستم
              بر اساس اولویت و زمان آزاد، ساعت‌بندی‌شون کنه.
            </p>

            <div class="planner-form">

              <div class="planner-form-row">
                <label>
                  شروع بازه
                  <input type="time" id="smartStart" value="15:00">
                </label>

                <label>
                  پایان بازه
                  <input type="time" id="smartEnd" value="21:00">
                </label>
              </div>

              <label>
                مدت استراحت بین برنامه‌ها
                <input type="number" id="smartBreak" min="0" max="120" value="10">
              </label>

            </div>

            <div class="smart-task-heading">
              <strong>برنامه‌های موردنظر</strong>

              <button type="button" id="addSmartTask" class="planner-add-btn">
                + افزودن
              </button>
            </div>

            <div id="smartTaskList"></div>

            <div id="smartTaskMessage" class="planner-message"></div>

            <button type="button" id="generateSmartSchedule" class="planner-primary-btn">
              ساخت برنامه هوشمند
            </button>

          </div>

        </div>

      </div>

    </div>
  `;

  setupCalendarEvents();

  document.getElementById("plannerRefresh").addEventListener(
      "click",
      loadDailyTasks
  );

  document.getElementById("manualTaskForm").addEventListener(
      "submit",
      saveManualTask
  );

  document.getElementById("cancelTaskEdit").addEventListener(
      "click",
      resetManualTaskForm
  );

  document.getElementById("plannerTaskList").addEventListener(
      "click",
      handlePlannerTaskAction
  );

  document.getElementById("addSmartTask").addEventListener(
      "click",
      addSmartTaskRow
  );

  document.getElementById("generateSmartSchedule").addEventListener(
      "click",
      generateSmartSchedule
  );

  updatePlannerDate();
  updatePlannerSubjectOptions();

  addSmartTaskRow();
}

function updatePlannerDate() {
  const dateLabel = document.getElementById("plannerPersianDate");
  const trigger = document.getElementById("plannerDateTrigger");

  if (!dateLabel) return;

  dateLabel.textContent = getPersianDate(selectedStudyDate);

  if (trigger) {
    trigger.innerHTML = `
      <span>${escapeHTML(getPersianDate(selectedStudyDate))}</span>
      <span>▦</span>
    `;
  }
}

function updatePlannerSubjectOptions() {
  const selects = [
    document.getElementById("dailySubject"),
    ...document.querySelectorAll(".smart-subject")
  ];

  selects.forEach(select => {
    if (!select) return;

    const currentValue = select.value;

    select.innerHTML = `
      <option value="">بدون درس مشخص</option>
      ${subjects.map(subject => `
        <option value="${subject.id}">
          ${escapeHTML(subject.name)}
        </option>
      `).join("")}
    `;

    if (
        currentValue &&
        [...select.options].some(option => option.value === currentValue)
    ) {
      select.value = currentValue;
    }
  });
}

// ==============================
// LOAD DAILY TASKS
// ==============================

async function loadDailyTasks() {
  const list = document.getElementById("plannerTaskList");

  if (!list || !token) return;

  list.innerHTML = `
    <div class="planner-loading">
      در حال دریافت برنامه‌ها...
    </div>
  `;

  try {
    const data = await apiRequest(
        `/study-tasks?date=${encodeURIComponent(selectedStudyDate)}`
    );

    dailyTasks = data.tasks || [];

    renderDailyTasks();

  } catch (error) {
    list.innerHTML = `
      <div class="planner-empty">
        ${escapeHTML(error.message)}
      </div>
    `;
  }
}

// ==============================
// RENDER DAILY TASKS
// ==============================

function renderDailyTasks() {
  const list = document.getElementById("plannerTaskList");

  if (!list) return;

  const total = dailyTasks.length;

  const completed = dailyTasks.filter(
      task => Number(task.completed) === 1
  ).length;

  const duration = dailyTasks.reduce(
      (sum, task) => sum + Number(task.duration || 0),
      0
  );

  const percentage = total
      ? Math.round((completed / total) * 100)
      : 0;

  document.getElementById("plannerTotal").textContent = toPersianNumber(total);
  document.getElementById("plannerCompleted").textContent = toPersianNumber(completed);
  document.getElementById("plannerDuration").textContent = toPersianNumber(duration);
  document.getElementById("plannerPercentage").textContent = `${toPersianNumber(percentage)}٪`;
  document.getElementById("plannerProgressText").textContent = `${toPersianNumber(percentage)}٪`;

  document.getElementById("plannerProgressBar").style.width = `${percentage}%`;

  if (total === 0) {
    list.innerHTML = `
      <div class="planner-empty">
        <div class="planner-empty-icon">✦</div>
        <h3>هنوز برنامه‌ای برای این روز نداری.</h3>
        <p>از فرم ثبت برنامه یا برنامه‌ریزی هوشمند استفاده کن.</p>
      </div>
    `;

    return;
  }

  const sortedTasks = [...dailyTasks].sort((a, b) => {
    if (!a.start_time) return 1;
    if (!b.start_time) return -1;

    return a.start_time.localeCompare(b.start_time);
  });

  list.innerHTML = sortedTasks.map(task => {
    const completedTask = Number(task.completed) === 1;

    const subject = subjects.find(
        item => String(item.id) === String(task.subject_id)
    );

    const subjectName = subject ? subject.name : "بدون درس مشخص";

    const timeLabel = task.start_time && task.end_time
        ? `${task.start_time} تا ${task.end_time}`
        : "بدون ساعت مشخص";

    const priorityLabel = {
      high: "اولویت زیاد",
      normal: "اولویت معمولی",
      low: "اولویت کم"
    }[task.priority] || "اولویت معمولی";

    return `
      <article
        class="planner-task-card ${completedTask ? "is-completed" : ""}"
        data-task-id="${task.id}"
      >

        <div class="planner-task-time">
          <strong>${escapeHTML(timeLabel)}</strong>
          <span>${escapeHTML(formatDuration(task.duration))}</span>
        </div>

        <div class="planner-task-content">

          <div class="planner-task-title-row">
            <h4>${escapeHTML(task.title)}</h4>

            <span class="planner-priority priority-${escapeHTML(task.priority || "normal")}">
              ${priorityLabel}
            </span>
          </div>

          <p class="planner-task-subject">
            ${escapeHTML(subjectName)}
          </p>

          ${task.chapter ? `
            <p class="planner-task-detail">
              فصل: ${escapeHTML(task.chapter)}
            </p>
          ` : ""}

          ${task.topic ? `
            <p class="planner-task-detail">
              مبحث: ${escapeHTML(task.topic)}
            </p>
          ` : ""}

          ${(task.page_start || task.page_end) ? `
            <p class="planner-task-detail">
              صفحات:
              ${toPersianNumber(task.page_start || "?")}
              تا
              ${toPersianNumber(task.page_end || "?")}
            </p>
          ` : ""}

          ${task.notes ? `
            <p class="planner-task-notes">
              ${escapeHTML(task.notes)}
            </p>
          ` : ""}

          <div class="planner-task-actions">

            <button
              type="button"
              data-action="complete"
              data-id="${task.id}"
            >
              ${completedTask ? "برگرداندن به حالت انجام‌نشده" : "✓ انجام شد"}
            </button>

            <button
              type="button"
              data-action="edit"
              data-id="${task.id}"
            >
              ویرایش
            </button>

            <button
              type="button"
              data-action="delete"
              data-id="${task.id}"
            >
              حذف
            </button>

          </div>

        </div>

      </article>
    `;
  }).join("");
}

// ==============================
// SAVE MANUAL TASK
// ==============================

async function saveManualTask(event) {
  event.preventDefault();

  const title = document.getElementById("dailyTitle").value.trim();
  const subjectId = document.getElementById("dailySubject").value;
  const startTime = document.getElementById("dailyStart").value;

  const duration = Number(
      document.getElementById("dailyDurationInput").value
  );

  const chapter = document.getElementById("dailyChapter").value.trim();
  const topic = document.getElementById("dailyTopic").value.trim();

  const pageStartValue = document.getElementById("dailyPageStart").value;
  const pageEndValue = document.getElementById("dailyPageEnd").value;

  const priority = document.getElementById("dailyPriority").value;
  const notes = document.getElementById("dailyNotes").value.trim();

  const message = document.getElementById("manualTaskMessage");
  const submitButton = document.getElementById("manualTaskSubmit");

  if (!title || !startTime) {
    showMessage(message, "عنوان و ساعت شروع رو وارد کن.");
    return;
  }

  if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
    showMessage(message, "مدت مطالعه باید بین ۱ تا ۱۴۴۰ دقیقه باشه.");
    return;
  }

  const endTime = addMinutesToTime(startTime, duration);

  if (!endTime) {
    showMessage(message, "برنامه نباید از ساعت ۲۴ عبور کنه.");
    return;
  }

  if (pageStartValue && pageEndValue) {
    if (Number(pageEndValue) < Number(pageStartValue)) {
      showMessage(message, "صفحه پایان نمی‌تونه از صفحه شروع کمتر باشه.");
      return;
    }
  }

  const payload = {
    subject_id: subjectId || null,
    title,
    description: "",
    study_date: selectedStudyDate,
    duration,
    start_time: startTime,
    end_time: endTime,
    chapter,
    topic,
    page_start: pageStartValue ? Number(pageStartValue) : null,
    page_end: pageEndValue ? Number(pageEndValue) : null,
    priority,
    scheduling_mode: "manual",
    notes
  };

  const wasEditing = Boolean(editingTaskId);

  submitButton.disabled = true;
  submitButton.textContent = "در حال ثبت...";

  showMessage(message, "");

  try {
    if (wasEditing) {
      await apiRequest(`/study-tasks/${editingTaskId}`, {
        method: "PUT",
        body: JSON.stringify(payload)
      });

      showMessage(message, "برنامه با موفقیت ویرایش شد.", true);

    } else {
      await apiRequest("/study-tasks", {
        method: "POST",
        body: JSON.stringify(payload)
      });

      showMessage(message, "برنامه با موفقیت ثبت شد.", true);
    }

    resetManualTaskForm();

    await loadDailyTasks();

  } catch (error) {
    showMessage(message, error.message);

  } finally {
    submitButton.disabled = false;
    submitButton.textContent = editingTaskId
        ? "ذخیره تغییرات"
        : "ثبت برنامه";
  }
}

// ==============================
// EDIT TASK
// ==============================

function editDailyTask(taskId) {
  const task = dailyTasks.find(
      item => String(item.id) === String(taskId)
  );

  if (!task) return;

  editingTaskId = task.id;

  document.getElementById("dailyTitle").value = task.title || "";
  document.getElementById("dailySubject").value = task.subject_id || "";
  document.getElementById("dailyStart").value = task.start_time || "16:00";
  document.getElementById("dailyDurationInput").value = task.duration || 60;
  document.getElementById("dailyChapter").value = task.chapter || "";
  document.getElementById("dailyTopic").value = task.topic || "";
  document.getElementById("dailyPageStart").value = task.page_start || "";
  document.getElementById("dailyPageEnd").value = task.page_end || "";
  document.getElementById("dailyPriority").value = task.priority || "normal";
  document.getElementById("dailyNotes").value = task.notes || "";

  document.getElementById("manualFormTitle").textContent = "ویرایش برنامه";
  document.getElementById("manualTaskSubmit").textContent = "ذخیره تغییرات";

  document.getElementById("cancelTaskEdit").classList.remove("hidden");

  showMessage(
      document.getElementById("manualTaskMessage"),
      "اطلاعات برنامه رو تغییر بده و ذخیره کن."
  );

  document.getElementById("dailyTitle").focus();
}

function resetManualTaskForm() {
  editingTaskId = null;

  const form = document.getElementById("manualTaskForm");
  if (!form) return;

  form.reset();

  document.getElementById("dailyStart").value = "16:00";
  document.getElementById("dailyDurationInput").value = 60;
  document.getElementById("dailyPriority").value = "normal";

  document.getElementById("manualFormTitle").textContent = "ثبت برنامه جدید";
  document.getElementById("manualTaskSubmit").textContent = "ثبت برنامه";

  document.getElementById("cancelTaskEdit").classList.add("hidden");

  showMessage(document.getElementById("manualTaskMessage"), "");
}

// ==============================
// TASK ACTIONS
// ==============================

async function handlePlannerTaskAction(event) {
  if (!(event.target instanceof Element)) return;

  const button = event.target.closest("button[data-action]");

  if (!button) return;

  const taskId = button.dataset.id;
  const action = button.dataset.action;

  if (action === "complete") await toggleTaskComplete(taskId);
  if (action === "edit") editDailyTask(taskId);
  if (action === "delete") await deleteDailyTask(taskId);
}

async function toggleTaskComplete(taskId) {
  const task = dailyTasks.find(
      item => String(item.id) === String(taskId)
  );

  if (!task) return;

  try {
    await apiRequest(`/study-tasks/${taskId}/complete`, {
      method: "PATCH",
      body: JSON.stringify({
        completed: Number(task.completed) !== 1
      })
    });

    await loadDailyTasks();

  } catch (error) {
    alert(error.message);
  }
}

async function deleteDailyTask(taskId) {
  if (!confirm("از حذف این برنامه مطمئنی؟")) return;

  try {
    await apiRequest(`/study-tasks/${taskId}`, {
      method: "DELETE"
    });

    if (String(editingTaskId) === String(taskId)) {
      resetManualTaskForm();
    }

    await loadDailyTasks();

  } catch (error) {
    alert(error.message);
  }
}

// ==============================
// SMART TASK BUILDER
// ==============================

function addSmartTaskRow() {
  const container = document.getElementById("smartTaskList");

  if (!container) return;

  smartTaskCounter++;

  const row = document.createElement("div");

  row.className = "smart-task-row";
  row.dataset.smartTaskId = smartTaskCounter;

  row.innerHTML = `
    <div class="smart-task-row-top">
      <strong>برنامه ${toPersianNumber(smartTaskCounter)}</strong>

      <button
        type="button"
        class="smart-remove-btn"
        data-remove-smart="${smartTaskCounter}"
      >
        ×
      </button>
    </div>

    <label>
      عنوان
      <input
        type="text"
        class="smart-title"
        placeholder="مثلاً حل تمرین ریاضی"
        required
      >
    </label>

    <label>
      درس
      <select class="smart-subject">
        <option value="">بدون درس مشخص</option>
      </select>
    </label>

    <div class="planner-form-row">
      <label>
        مدت (دقیقه)
        <input
          type="number"
          class="smart-duration"
          min="1"
          max="1440"
          value="60"
          required
        >
      </label>

      <label>
        اولویت
        <select class="smart-priority">
          <option value="normal">معمولی</option>
          <option value="high">زیاد</option>
          <option value="low">کم</option>
        </select>
      </label>
    </div>

    <label>
      فصل یا مبحث
      <input
        type="text"
        class="smart-topic"
        placeholder="اختیاری"
      >
    </label>
  `;

  container.append(row);

  const removeButton = row.querySelector("[data-remove-smart]");

  removeButton.addEventListener("click", () => {
    row.remove();
  });

  updatePlannerSubjectOptions();
}

// ==============================
// GENERATE SMART SCHEDULE
// ==============================

async function generateSmartSchedule() {
  const message = document.getElementById("smartTaskMessage");
  const button = document.getElementById("generateSmartSchedule");

  const startTime = document.getElementById("smartStart").value;
  const endTime = document.getElementById("smartEnd").value;

  const breakMinutes = Number(
      document.getElementById("smartBreak").value
  );

  const rows = [...document.querySelectorAll(".smart-task-row")];

  if (!startTime || !endTime) {
    showMessage(message, "ساعت شروع و پایان رو وارد کن.");
    return;
  }

  if (endTime <= startTime) {
    showMessage(message, "ساعت پایان باید بعد از ساعت شروع باشه.");
    return;
  }

  if (
      !Number.isInteger(breakMinutes) ||
      breakMinutes < 0 ||
      breakMinutes > 120
  ) {
    showMessage(message, "زمان استراحت باید بین صفر تا ۱۲۰ دقیقه باشه.");
    return;
  }

  if (rows.length === 0) {
    showMessage(message, "حداقل یک برنامه اضافه کن.");
    return;
  }

  if (rows.length > 30) {
    showMessage(message, "حداکثر ۳۰ برنامه می‌تونی اضافه کنی.");
    return;
  }

  const tasks = [];

  for (const row of rows) {
    const title = row.querySelector(".smart-title").value.trim();
    const subjectId = row.querySelector(".smart-subject").value;

    const duration = Number(
        row.querySelector(".smart-duration").value
    );

    const priority = row.querySelector(".smart-priority").value;
    const topic = row.querySelector(".smart-topic").value.trim();

    if (!title) {
      showMessage(message, "عنوان همه برنامه‌ها رو وارد کن.");
      return;
    }

    if (
        !Number.isInteger(duration) ||
        duration < 1 ||
        duration > 1440
    ) {
      showMessage(message, "مدت مطالعه یکی از برنامه‌ها معتبر نیست.");
      return;
    }

    tasks.push({
      subject_id: subjectId || null,
      title,
      duration,
      priority,
      topic
    });
  }

  button.disabled = true;
  button.textContent = "در حال ساخت برنامه...";

  showMessage(message, "");

  try {
    const data = await apiRequest("/study-tasks/smart-schedule", {
      method: "POST",
      body: JSON.stringify({
        study_date: selectedStudyDate,
        start_time: startTime,
        end_time: endTime,
        break_minutes: breakMinutes,
        tasks
      })
    });

    showMessage(
        message,
        data.message || "برنامه هوشمند ساخته شد.",
        true
    );

    await loadDailyTasks();

  } catch (error) {
    showMessage(message, error.message);

  } finally {
    button.disabled = false;
    button.textContent = "ساخت برنامه هوشمند";
  }
}

// ==================================================
// TAYRO AI CHAT
// ==================================================

function addAiMessage(message, sender) {
  const bubble = document.createElement("div");

  bubble.className = `ai-message ${sender}`;
  bubble.textContent = message;

  aiChatBox.appendChild(bubble);
  aiChatBox.scrollTop = aiChatBox.scrollHeight;

  return bubble;
}

aiChatForm.addEventListener("submit", async event => {
  event.preventDefault();

  if (isAiSending) return;

  const message = aiMessage.value.trim();

  if (!message) return;

  isAiSending = true;

  aiSendBtn.disabled = true;
  aiSendBtn.textContent = "در حال ارسال...";

  addAiMessage(message, "user");

  aiMessage.value = "";

  const loadingMessage = addAiMessage(
      "TAYRO AI داره جواب رو آماده می‌کنه...",
      "assistant"
  );

  try {
    const data = await apiRequest("/ai/chat", {
      method: "POST",
      body: JSON.stringify({ message })
    });

    loadingMessage.remove();

    if (!data.reply) {
      throw new Error("پاسخی از هوش مصنوعی دریافت نشد.");
    }

    addAiMessage(data.reply, "assistant");

  } catch (error) {
    loadingMessage.textContent = `خطا: ${error.message}`;
    loadingMessage.classList.add("error");

  } finally {
    isAiSending = false;

    aiSendBtn.disabled = false;
    aiSendBtn.textContent = "ارسال";

    aiMessage.focus();
  }
});

// ==============================
// NAVIGATION
// ==============================

function setupNavigation() {
  // پشتیبانی از لینک‌های معمولی و دکمه‌های ناوبری
  document.addEventListener("click", event => {
    if (!(event.target instanceof Element)) return;

    const navItem = event.target.closest(
        'a[href^="#"], [data-section], [data-target]'
    );

    if (!navItem) return;

    const target =
        navItem.dataset.section ||
        navItem.dataset.target ||
        navItem.getAttribute("href");

    if (!target) return;

    const sectionId = target.replace(/^#/, "");
    const section = document.getElementById(sectionId);

    if (!section) return;

    event.preventDefault();

    // بخش‌های اصلی سایت
    // calendar و progress مستقل از ناوبری حذف شده‌اند.
    // تقویم و آمار داخل daily همچنان فعال هستند.
    // settings در نوار بالایی باقی می‌ماند.
    const sections = [
      "dashboard",
      "daily",
      "subjects",
      "aiChat",
      "settings"
    ];

    sections.forEach(id => {
      const element = document.getElementById(id);

      if (element) {
        element.classList.toggle("hidden", id !== sectionId);
      }
    });

    // بستن صفحه جزئیات درس هنگام تغییر بخش
    if (subjectDetailSection) {
      subjectDetailSection.classList.add("hidden");
    }

    // تنظیم وضعیت فعال آیتم منو
    document.querySelectorAll(
        'a[href^="#"], [data-section], [data-target]'
    ).forEach(item => {
      const itemTarget =
          item.dataset.section ||
          item.dataset.target ||
          item.getAttribute("href");

      const itemSectionId = itemTarget
          ? itemTarget.replace(/^#/, "")
          : "";

      item.classList.toggle("active", itemSectionId === sectionId);
    });

    // به‌روزرسانی برنامه‌ریز روزانه
    if (sectionId === "daily") {
      updatePlannerDate();
      loadDailyTasks();
    }

    // نمایش فهرست درس‌ها
    if (sectionId === "subjects") {
      showSubjectsList();
    }

    // بستن تقویم هنگام خروج از برنامه روزانه
    if (sectionId !== "daily") {
      closeJalaliCalendar();
    }
  });
}

// ==============================
// LOGOUT
// ==============================

function logout() {
  token = null;
  currentUser = null;
  subjects = [];
  currentSubject = null;

  dailyTasks = [];
  editingTaskId = null;

  window.localStorage.removeItem("tayro_token");

  setAuthMode(false);
  showAuth();
}

// ==============================
// INITIALIZE
// ==============================

if (logoutBtn) {
  logoutBtn.addEventListener("click", logout);
}

async function initializeApp() {
  setupNavigation();

  if (!token) {
    showAuth();
    return;
  }

  try {
    const data = await apiRequest("/auth/me");

    currentUser = data.user;

    await openDashboard();

  } catch (error) {
    logout();
  }
}

initializeApp();

// ==================================================
// TAYRO SCHOOL SETTINGS SYSTEM
// ==================================================

const TAYRO_SETTINGS_KEYS = {
  theme: "tayro_settings_theme",
  accent: "tayro_settings_accent",
  study: "tayro_settings_study_duration",
  break: "tayro_settings_break_duration",
  reminder: "tayro_settings_task_reminder",
  completion: "tayro_settings_completion_notice"
};

const TAYRO_DEFAULT_SETTINGS = {
  theme: "dark",
  accent: "green",
  study: 60,
  break: 10,
  reminder: true,
  completion: true
};

let tayroSettings = loadTayroSettings();

function loadTayroSettings() {
  const read = (key, fallback) => {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  };

  const study = Number(read(TAYRO_SETTINGS_KEYS.study, 60));
  const breakDuration = Number(read(TAYRO_SETTINGS_KEYS.break, 10));

  return {
    theme: read(TAYRO_SETTINGS_KEYS.theme, "dark"),
    accent: read(TAYRO_SETTINGS_KEYS.accent, "green"),
    study: Number.isInteger(study) && study >= 5 && study <= 1440
        ? study
        : 60,
    break: Number.isInteger(breakDuration) &&
    breakDuration >= 0 && breakDuration <= 120
        ? breakDuration
        : 10,
    reminder: read(TAYRO_SETTINGS_KEYS.reminder, "true") === "true",
    completion: read(TAYRO_SETTINGS_KEYS.completion, "true") === "true"
  };
}

function saveTayroSetting(key, value) {
  localStorage.setItem(key, String(value));
}

function getTayroProfileKey() {
  const email = currentUser?.email?.toLowerCase();

  return email
      ? `tayro_profile_name_${email}`
      : "tayro_profile_name";
}

function getTayroDisplayName() {
  const savedName = localStorage.getItem(getTayroProfileKey());

  return savedName || currentUser?.name || "دوست من";
}

// ==============================
// THEME AND ACCENT
// ==============================

function applyTayroAppearance() {
  const root = document.documentElement;

  const accents = {
    green: {
      main: "#00e89a",
      light: "#19ffad",
      dark: "#075c3d"
    },
    blue: {
      main: "#3b82f6",
      light: "#60a5fa",
      dark: "#1d4ed8"
    },
    purple: {
      main: "#a855f7",
      light: "#c084fc",
      dark: "#7e22ce"
    },
    red: {
      main: "#ef4444",
      light: "#f87171",
      dark: "#b91c1c"
    }
  };

  const accent = accents[tayroSettings.accent] || accents.green;

  root.dataset.theme = tayroSettings.theme;
  root.dataset.accent = tayroSettings.accent;

  root.style.setProperty("--green", accent.main);
  root.style.setProperty("--green-light", accent.light);
  root.style.setProperty("--green-dark", accent.dark);

  root.style.setProperty("--accent", accent.main);
  root.style.setProperty("--accent-light", accent.light);
  root.style.setProperty("--accent-dark", accent.dark);

  document.body.classList.toggle(
      "light-theme",
      tayroSettings.theme === "light"
  );

  applyTayroThemeStyles();
}

function applyTayroThemeStyles() {
  let style = document.getElementById("tayroSettingsThemeStyles");

  if (!style) {
    style = document.createElement("style");
    style.id = "tayroSettingsThemeStyles";
    document.head.appendChild(style);
  }

  style.textContent = `
    :root[data-theme="light"] {
      --background: #f3f6f4;
      --background-soft: #edf2ef;
      --panel: #ffffff;
      --panel-light: #f6f9f7;
      --panel-hover: #eaf1ed;
      --text: #17231b;
      --text-muted: #64736a;
      --border: #dce6df;
    }

    :root[data-theme="light"] body {
      background: var(--background);
      color: var(--text);
    }

    :root[data-theme="light"] .planner-root,
    :root[data-theme="light"] .planner-panel,
    :root[data-theme="light"] .planner-stat,
    :root[data-theme="light"] .planner-progress {
      color: var(--text);
    }

    :root[data-theme="light"] .planner-panel,
    :root[data-theme="light"] .planner-stat,
    :root[data-theme="light"] .planner-progress,
    :root[data-theme="light"] .planner-task-card {
      background: #ffffff;
      border-color: #dce6df;
    }

    :root[data-theme="light"] .planner-date-trigger {
      background: #f6f9f7;
      color: #17231b;
      border-color: #dce6df;
    }

    :root[data-theme="light"] .jalali-calendar {
      background: #ffffff;
      color: #17231b;
      border-color: #dce6df;
      box-shadow: 0 20px 60px rgba(0,0,0,.15);
    }

    :root[data-theme="light"] .jalali-calendar-title {
      color: #17231b;
    }

    :root[data-theme="light"] .jalali-calendar-day {
      color: #26382c;
    }

    :root[data-theme="light"] .jalali-calendar-nav,
    :root[data-theme="light"] .jalali-calendar-footer button {
      background: #f3f6f4;
      color: #26382c;
      border-color: #dce6df;
    }

    :root[data-theme="light"] input,
    :root[data-theme="light"] textarea,
    :root[data-theme="light"] select {
      color: #17231b;
      background: #ffffff;
      border-color: #dce6df;
    }

    :root[data-theme="light"] .planner-task-detail,
    :root[data-theme="light"] .planner-task-subject,
    :root[data-theme="light"] .planner-description {
      color: #64736a;
    }

    :root[data-theme="light"] .planner-task-card.is-completed {
      background: #eef8f1;
    }
  `;
}

// ==============================
// PROFILE SETTINGS
// ==============================

function setupProfileSettings() {
  const nameInput = document.getElementById("settingsName");
  const emailInput = document.getElementById("settingsEmail");
  const saveButton = document.getElementById("saveProfileSettingsBtn");
  const message = document.getElementById("settingsProfileMessage");

  if (!nameInput || !saveButton) return;

  if (saveButton.dataset.ready === "true") return;
  saveButton.dataset.ready = "true";

  nameInput.value = getTayroDisplayName();

  if (emailInput) {
    emailInput.value = currentUser?.email || "";
  }

  saveButton.addEventListener("click", () => {
    const name = nameInput.value.trim();

    if (!name) {
      showMessage(message, "نام نمی‌تونه خالی باشه.");
      return;
    }

    if (name.length > 50) {
      showMessage(message, "نام نباید بیشتر از ۵۰ کاراکتر باشه.");
      return;
    }

    localStorage.setItem(getTayroProfileKey(), name);

    updateTayroUserName();

    showMessage(message, "نام با موفقیت ذخیره شد.", true);
  });
}

function updateTayroUserName() {
  const name = getTayroDisplayName();

  if (userWelcome) {
    userWelcome.textContent = name;
  }

  if (welcomeName) {
    welcomeName.textContent = `سلام ${name}!`;
  }
}

// ==============================
// APPEARANCE SETTINGS
// ==============================

function setupAppearanceSettings() {
  const themeSelect = document.getElementById("settingsTheme");
  const accentSelect = document.getElementById("settingsAccent");
  const saveButton = document.getElementById("saveAppearanceSettingsBtn");

  if (!themeSelect || !accentSelect || !saveButton) return;

  if (saveButton.dataset.ready === "true") return;
  saveButton.dataset.ready = "true";

  themeSelect.value = tayroSettings.theme;
  accentSelect.value = tayroSettings.accent;

  saveButton.addEventListener("click", () => {
    const theme = themeSelect.value;
    const accent = accentSelect.value;

    if (!["dark", "light"].includes(theme)) {
      alert("تم انتخاب‌شده معتبر نیست.");
      return;
    }

    if (!["green", "blue", "purple", "red"].includes(accent)) {
      alert("رنگ انتخاب‌شده معتبر نیست.");
      return;
    }

    tayroSettings.theme = theme;
    tayroSettings.accent = accent;

    saveTayroSetting(TAYRO_SETTINGS_KEYS.theme, theme);
    saveTayroSetting(TAYRO_SETTINGS_KEYS.accent, accent);

    applyTayroAppearance();

    alert("تنظیمات ظاهری با موفقیت ذخیره شد.");
  });
}

// ==============================
// STUDY SETTINGS
// ==============================

function setupStudySettings() {
  const studyInput = document.getElementById("settingsStudyDuration");
  const breakInput = document.getElementById("settingsBreakDuration");
  const saveButton = document.getElementById("saveStudySettingsBtn");

  if (!studyInput || !breakInput || !saveButton) return;

  if (saveButton.dataset.ready === "true") return;
  saveButton.dataset.ready = "true";

  studyInput.value = tayroSettings.study;
  breakInput.value = tayroSettings.break;

  saveButton.addEventListener("click", () => {
    const study = Number(studyInput.value);
    const breakDuration = Number(breakInput.value);

    if (!Number.isInteger(study) || study < 5 || study > 1440) {
      alert("مدت مطالعه باید بین ۵ تا ۱۴۴۰ دقیقه باشه.");
      return;
    }

    if (
        !Number.isInteger(breakDuration) ||
        breakDuration < 0 ||
        breakDuration > 120
    ) {
      alert("مدت استراحت باید بین صفر تا ۱۲۰ دقیقه باشه.");
      return;
    }

    tayroSettings.study = study;
    tayroSettings.break = breakDuration;

    saveTayroSetting(TAYRO_SETTINGS_KEYS.study, study);
    saveTayroSetting(TAYRO_SETTINGS_KEYS.break, breakDuration);

    applyStudyDefaults();

    alert("تنظیمات مطالعه ذخیره شد.");
  });
}

function applyStudyDefaults() {
  const durationInput = document.getElementById("dailyDurationInput");
  const breakInput = document.getElementById("smartBreak");

  if (durationInput && !editingTaskId) {
    durationInput.value = tayroSettings.study;
  }

  if (breakInput) {
    breakInput.value = tayroSettings.break;
  }

  document.querySelectorAll(".smart-duration").forEach(input => {
    if (!input.dataset.userChanged) {
      input.value = tayroSettings.study;
    }
  });
}

// ==============================
// NOTIFICATION SETTINGS
// ==============================

function setupNotificationSettings() {
  const reminderInput = document.getElementById("settingsTaskReminder");
  const completionInput = document.getElementById("settingsCompletionNotice");
  const saveButton = document.getElementById("saveNotificationSettingsBtn");

  if (!reminderInput || !completionInput || !saveButton) return;

  if (saveButton.dataset.ready === "true") return;
  saveButton.dataset.ready = "true";

  reminderInput.checked = tayroSettings.reminder;
  completionInput.checked = tayroSettings.completion;

  saveButton.addEventListener("click", () => {
    tayroSettings.reminder = reminderInput.checked;
    tayroSettings.completion = completionInput.checked;

    saveTayroSetting(
        TAYRO_SETTINGS_KEYS.reminder,
        tayroSettings.reminder
    );

    saveTayroSetting(
        TAYRO_SETTINGS_KEYS.completion,
        tayroSettings.completion
    );

    alert("تنظیمات اعلان‌ها ذخیره شد.");
  });
}

// ==============================
// SETTINGS LOGOUT
// ==============================

function setupSettingsLogout() {
  const button = document.getElementById("settingsLogoutBtn");

  if (!button || button.dataset.ready === "true") return;

  button.dataset.ready = "true";
  button.addEventListener("click", logout);
}

// ==============================
// SETTINGS INITIALIZATION
// ==============================

function initializeTayroSettings() {
  applyTayroAppearance();

  setupProfileSettings();
  setupAppearanceSettings();
  setupStudySettings();
  setupNotificationSettings();
  setupSettingsLogout();

  updateTayroUserName();
  applyStudyDefaults();
}

// ==============================
// CONNECT SETTINGS TO DASHBOARD
// ==============================

const originalOpenDashboard = openDashboard;

openDashboard = async function () {
  await originalOpenDashboard();

  initializeTayroSettings();
};

const originalResetManualTaskForm = resetManualTaskForm;

resetManualTaskForm = function () {
  originalResetManualTaskForm();

  applyStudyDefaults();
};

const originalAddSmartTaskRow = addSmartTaskRow;

addSmartTaskRow = function () {
  originalAddSmartTaskRow();

  const inputs = document.querySelectorAll(".smart-duration");

  inputs.forEach(input => {
    if (!input.dataset.settingsApplied) {
      input.value = tayroSettings.study;
      input.dataset.settingsApplied = "true";

      input.addEventListener("input", () => {
        input.dataset.userChanged = "true";
      });
    }
  });
};

// ==============================
// COMPLETION NOTICE
// ==============================

const originalToggleTaskComplete = toggleTaskComplete;

toggleTaskComplete = async function (taskId) {
  const task = dailyTasks.find(
      item => String(item.id) === String(taskId)
  );

  if (!task) return;

  const wasCompleted = Number(task.completed) === 1;

  await originalToggleTaskComplete(taskId);

  if (!wasCompleted && tayroSettings.completion) {
    showTayroToast("آفرین! برنامه با موفقیت انجام شد.");
  }
};

function showTayroToast(message) {
  let toast = document.getElementById("tayroSettingsToast");

  if (!toast) {
    toast = document.createElement("div");
    toast.id = "tayroSettingsToast";

    toast.style.cssText = `
      position: fixed;
      bottom: 25px;
      right: 25px;
      z-index: 999999;
      padding: 14px 20px;
      background: #0e1711;
      color: #19ffad;
      border: 1px solid var(--green, #00e89a);
      border-radius: 12px;
      box-shadow: 0 10px 35px rgba(0,0,0,.3);
      font-size: 14px;
      direction: rtl;
      opacity: 0;
      transform: translateY(10px);
      transition: .25s ease;
    `;

    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.style.opacity = "1";
  toast.style.transform = "translateY(0)";

  clearTimeout(toast.hideTimer);

  toast.hideTimer = setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(10px)";
  }, 3000);
}

// ==============================
// APPLY SETTINGS ON STARTUP
// ==============================

applyTayroAppearance();
