// Device preferences, confirmation rules, passwords and drafts stay on this PC.
const portableKeys = [
  "fontSize", "colorTheme", "darkMode", "previewLineLimit",
  "compactLineText", "compactManager", "rememberLastTab", "lastTabId"
];

export function portableSettings(settings) {
  return Object.fromEntries(portableKeys.filter((key) => Object.hasOwn(settings, key))
    .map((key) => [key, settings[key]]));
}
