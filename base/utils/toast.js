const TOAST_DURATION_MS = 5000;
const TOAST_STORAGE_KEY = "pendingToasts";

function getToastContainer() {
  let container = document.getElementById("toast-container");
  if (!container) {
    container = document.createElement("div");
    container.id = "toast-container";
    container.className = "toast-container";
    document.body.appendChild(container);
  }
  return container;
}

function showToastElement(message, type) {
  const container = getToastContainer();
  const toast = document.createElement("div");
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  window.setTimeout(() => toast.remove(), TOAST_DURATION_MS + 400);
}

function persistToast(message, type) {
  const pending = JSON.parse(sessionStorage.getItem(TOAST_STORAGE_KEY) || "[]");
  pending.push({ message, type, createdAt: Date.now() });
  sessionStorage.setItem(TOAST_STORAGE_KEY, JSON.stringify(pending));
}

function restoreToasts() {
  const raw = sessionStorage.getItem(TOAST_STORAGE_KEY);
  if (!raw) {
    return;
  }
  sessionStorage.removeItem(TOAST_STORAGE_KEY);

  let pending;
  try {
    pending = JSON.parse(raw);
  } catch (error) {
    return;
  }

  const now = Date.now();
  for (const item of pending) {
    const isFresh = now - item.createdAt < TOAST_DURATION_MS;
    if (isFresh) {
      showToastElement(item.message, item.type);
    }
  }
}

export function showToast(message, type = "success", persist = false) {
  showToastElement(message, type);
  if (persist) {
    persistToast(message, type);
  }
}

restoreToasts();
