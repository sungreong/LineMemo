import {
  clearPasswordRecord,
  createPasswordRecord,
  isLockConfigured,
  lockTimeoutMs,
  verifyPassword
} from "../security/appLock.js";

export function createLockActions({ state, scheduleSave, notify, render, clearSecrets, openSettings }) {
  let inactivityTimer = null;

  function configured() {
    return isLockConfigured(state.data.settings);
  }

  function armInactivityTimer() {
    clearTimeout(inactivityTimer);
    if (!configured() || state.lock.locked) return;
    const remaining = lockTimeoutMs(state.data.settings) - (Date.now() - state.lock.lastActivityAt);
    if (remaining <= 0) lockApp("timeout");
    else inactivityTimer = setTimeout(() => lockApp("timeout"), remaining);
  }

  function touchActivity() {
    if (!configured() || state.lock.locked) return;
    if (Date.now() - state.lock.lastActivityAt >= lockTimeoutMs(state.data.settings)) {
      lockApp("timeout");
      return;
    }
    state.lock.lastActivityAt = Date.now();
    armInactivityTimer();
  }

  function lockOnBoot() {
    state.lock.locked = configured();
    state.lock.unlockError = "";
    state.lock.lastActivityAt = Date.now();
    if (!state.lock.locked) armInactivityTimer();
  }

  function lockApp(reason = "manual") {
    if (!configured()) {
      clearSecrets();
      notify("보안 탭에서 잠금 비밀번호를 설정하세요");
      openSettings?.();
      return false;
    }
    clearTimeout(inactivityTimer);
    clearSecrets();
    state.toast = "";
    state.backupImportDraft = null;
    state.backupExportDraft = null;
    if (["backup-import", "backup-export"].includes(state.activePanel)) state.activePanel = "settings";
    state.lock.locked = true;
    state.lock.reason = reason;
    state.lock.unlockError = "";
    render();
    return true;
  }

  async function unlockApp(password) {
    if (!state.lock.locked || state.lock.verifying) return false;
    state.lock.verifying = true;
    let valid;
    try {
      valid = await verifyPassword(password, state.data.settings);
    } catch {
      state.lock.unlockError = "잠금 정보를 확인할 수 없습니다. 저장 파일을 확인하세요.";
      render();
      return false;
    } finally {
      state.lock.verifying = false;
    }
    if (valid) {
      state.lock.locked = false;
      state.lock.unlockError = "";
      state.lock.reason = "";
      state.lock.lastActivityAt = Date.now();
      armInactivityTimer();
      render();
      return true;
    }
    state.lock.unlockError = "비밀번호가 맞지 않습니다.";
    render();
    return false;
  }

  async function setPassword(password, confirm) {
    if (configured() || state.lock.locked) return false;
    return replacePassword(password, confirm);
  }

  async function replacePassword(password, confirm) {
    if (password !== confirm) {
      notify("새 비밀번호가 서로 다릅니다");
      return false;
    }
    const record = await createPasswordRecord(password);
    if (state.lock.locked) return false;
    Object.assign(state.data.settings, record);
    state.lock.lastActivityAt = Date.now();
    state.data.settings.lockTimeoutMinutes = Number(state.data.settings.lockTimeoutMinutes || 60);
    armInactivityTimer();
    if (await scheduleSave({ immediate: true }) === false) return false;
    notify("앱 잠금이 켜졌습니다");
    return true;
  }

  async function changePassword(currentPassword, nextPassword, confirm) {
    if (!(await verifyPassword(currentPassword, state.data.settings))) {
      notify("현재 비밀번호가 맞지 않습니다");
      return false;
    }
    return replacePassword(nextPassword, confirm);
  }

  async function removePassword(currentPassword) {
    if (!(await verifyPassword(currentPassword, state.data.settings))) {
      notify("현재 비밀번호가 맞지 않습니다");
      return false;
    }
    if (state.lock.locked) return false;
    const previous = state.data.settings;
    state.data.settings = clearPasswordRecord(previous);
    clearTimeout(inactivityTimer);
    if (await scheduleSave({ immediate: true }) === false) {
      state.data.settings = previous;
      armInactivityTimer();
      render();
      return false;
    }
    notify("앱 잠금이 꺼졌습니다");
    return true;
  }

  function bindActivityTracking() {
    ["pointerdown", "keydown", "input"].forEach((eventName) => {
      window.addEventListener(eventName, touchActivity, { passive: true });
    });
    window.addEventListener("focus", () => {
      if (!configured() || state.lock.locked) return;
      const elapsed = Date.now() - Number(state.lock.lastActivityAt || 0);
      if (elapsed >= lockTimeoutMs(state.data.settings)) lockApp("timeout");
      else armInactivityTimer();
    });
  }

  return {
    bindActivityTracking,
    changePassword,
    lockApp,
    lockOnBoot,
    removePassword,
    setPassword,
    touchActivity,
    unlockApp
  };
}

export function bindLockForms({ unlockApp, setPassword, changePassword, removePassword }) {
  function bind(selector, submit) {
    const form = document.querySelector(selector);
    form?.addEventListener("submit", async (event) => {
      event.preventDefault();
      if (form.getAttribute("aria-busy") === "true") return;
      const button = form.querySelector('button[type="submit"]');
      form.setAttribute("aria-busy", "true");
      if (button) button.disabled = true;
      try {
        if (await submit(new FormData(form))) form.reset();
      } catch {
        const message = document.createElement("p");
        message.className = "form-error";
        message.setAttribute("role", "alert");
        message.textContent = "비밀번호를 처리하지 못했습니다. 잠금 설정을 확인하세요.";
        form.querySelector(".form-error")?.remove();
        form.append(message);
      } finally {
        form.removeAttribute("aria-busy");
        if (button) button.disabled = false;
      }
    });
  }
  bind("#unlock-form", (data) => unlockApp(data.get("password")));
  bind("#lock-password-form", (data) => data.has("currentPassword")
    ? changePassword(data.get("currentPassword"), data.get("newPassword"), data.get("confirmPassword"))
    : setPassword(data.get("newPassword"), data.get("confirmPassword")));
  bind("#lock-remove-form", (data) => removePassword(data.get("currentPassword")));
}
