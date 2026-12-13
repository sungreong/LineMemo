import { portableSettings } from "./portableSettings.js";
import { normalizeData } from "../domain.js";

export const PORTABLE_BACKUP_FORMAT = "linememo-portable-backup";
export const PORTABLE_BACKUP_VERSION = 1;

const PAYLOAD_FORMAT = "linememo-portable-payload";
const PBKDF2_ITERATIONS = 600000;
const encoder = new TextEncoder();
const decoder = new TextDecoder();

function requirePassword(password) {
  const value = String(password || "");
  if (value.length < 4) throw new Error("백업 비밀번호는 4자 이상이어야 합니다.");
  return value;
}

function bytesToBase64(bytes) {
  let binary = "";
  const chunkSize = 0x8000;
  for (let index = 0; index < bytes.length; index += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(value) {
  try {
    const binary = atob(String(value || ""));
    return Uint8Array.from(binary, (char) => char.charCodeAt(0));
  } catch {
    throw new Error("백업 파일의 암호화 정보가 손상되었습니다.");
  }
}

async function deriveKey(password, salt, iterations, usage) {
  const material = await crypto.subtle.importKey(
    "raw",
    encoder.encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    [usage]
  );
}

function selectedBackupData(data, cardIds) {
  const normalized = normalizeData(data);
  const selectedIds = Array.isArray(cardIds) ? new Set(cardIds.map(String)) : null;
  const cards = normalized.cards.filter((card) => !selectedIds || selectedIds.has(card.id));
  const referencedTabs = new Set(cards.map((card) => card.tabId));
  const tabs = selectedIds
    ? normalized.tabs.filter((tab) => tab.id === "all" || referencedTabs.has(tab.id))
    : normalized.tabs;
  const backupData = {
    version: normalized.version,
    tabs: structuredClone(tabs),
    cards: structuredClone(cards)
  };
  if (!selectedIds) backupData.settings = portableSettings(normalized.settings);
  return backupData;
}

export function isPortableBackup(value) {
  return value?.format === PORTABLE_BACKUP_FORMAT;
}

export async function createPortableBackup(data, password, options = {}) {
  const secret = requirePassword(password);
  if (secret.length < 8) throw new Error("새 백업 비밀번호는 8자 이상이어야 합니다.");
  if (!globalThis.crypto?.subtle) throw new Error("이 환경에서는 암호화 백업을 만들 수 없습니다.");

  const backupData = selectedBackupData(data, options.cardIds);
  const createdAt = new Date().toISOString();
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await deriveKey(secret, salt, PBKDF2_ITERATIONS, "encrypt");
  const additionalData = encoder.encode(`${PORTABLE_BACKUP_FORMAT}:${PORTABLE_BACKUP_VERSION}`);
  const payload = {
    format: PAYLOAD_FORMAT,
    version: PORTABLE_BACKUP_VERSION,
    createdAt,
    data: backupData
  };
  const ciphertext = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData },
    key,
    encoder.encode(JSON.stringify(payload))
  );

  return {
    format: PORTABLE_BACKUP_FORMAT,
    version: PORTABLE_BACKUP_VERSION,
    createdAt,
    scope: {
      type: Array.isArray(options.cardIds) ? "selected" : "all",
      cardCount: backupData.cards.length
    },
    crypto: {
      algorithm: "AES-256-GCM",
      kdf: "PBKDF2-SHA256",
      iterations: PBKDF2_ITERATIONS,
      salt: bytesToBase64(salt),
      iv: bytesToBase64(iv)
    },
    ciphertext: bytesToBase64(new Uint8Array(ciphertext))
  };
}

export async function decryptPortableBackup(envelope, password) {
  const secret = requirePassword(password);
  if (!isPortableBackup(envelope)) throw new Error("LineMemo 암호화 백업 파일이 아닙니다.");
  if (Number(envelope.version) !== PORTABLE_BACKUP_VERSION) {
    throw new Error(`지원하지 않는 백업 버전입니다: ${envelope.version}`);
  }
  if (envelope.crypto?.algorithm !== "AES-256-GCM" || envelope.crypto?.kdf !== "PBKDF2-SHA256") {
    throw new Error("지원하지 않는 백업 암호화 방식입니다.");
  }

  const iterations = Number(envelope.crypto.iterations);
  if (!Number.isInteger(iterations) || iterations < 100000 || iterations > 2000000) {
    throw new Error("백업 파일의 키 생성 설정이 올바르지 않습니다.");
  }

  try {
    const salt = base64ToBytes(envelope.crypto.salt);
    const iv = base64ToBytes(envelope.crypto.iv);
    if (salt.length !== 16 || iv.length !== 12) throw new Error("invalid crypto metadata");
    const key = await deriveKey(secret, salt, iterations, "decrypt");
    const additionalData = encoder.encode(`${PORTABLE_BACKUP_FORMAT}:${PORTABLE_BACKUP_VERSION}`);
    const plaintext = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData },
      key,
      base64ToBytes(envelope.ciphertext)
    );
    const payload = JSON.parse(decoder.decode(plaintext));
    if (payload?.format !== PAYLOAD_FORMAT || payload.version !== PORTABLE_BACKUP_VERSION || !Array.isArray(payload.data?.tabs) || !Array.isArray(payload.data?.cards)) {
      throw new Error("invalid payload");
    }
    return {
      data: normalizeData(payload.data),
      meta: {
        createdAt: payload.createdAt || "",
        scope: { type: payload.data.settings ? "all" : "selected", cardCount: payload.data.cards.length },
        hasSettings: Boolean(payload.data.settings && typeof payload.data.settings === "object")
      }
    };
  } catch (error) {
    if (error?.message?.startsWith("지원하지")) throw error;
    throw new Error("비밀번호가 다르거나 백업 파일이 손상되었습니다.");
  }
}

export function parseBackupJson(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("올바른 JSON 백업 파일이 아닙니다.");
  }
  if (!parsed || typeof parsed !== "object") throw new Error("백업 파일 형식이 올바르지 않습니다.");
  if (isPortableBackup(parsed)) return { encrypted: true, envelope: parsed };
  if (!Array.isArray(parsed.tabs) || !Array.isArray(parsed.cards)) {
    throw new Error("LineMemo 데이터가 들어 있는 백업 파일이 아닙니다.");
  }
  return { encrypted: false, data: parsed };
}
