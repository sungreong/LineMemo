export function webLink(value) {
  const text = String(value ?? "").trim();
  if (!/^https?:\/\//i.test(text) || /[\s\\]/.test(text)) return "";
  try {
    const url = new URL(text);
    return url.hostname && !url.username && !url.password ? url.href : "";
  } catch {
    return "";
  }
}
