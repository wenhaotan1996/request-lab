/** What a `storage` event from another tab means for this tab's state: a new value, the default if the key was removed, or null to ignore corrupt data. */
export function parseRemote<T>(newValue: string | null, initial: T): { value: T } | null {
  if (newValue === null) return { value: initial };
  try { return { value: JSON.parse(newValue) as T }; } catch { return null; }
}

/** Writing a value that is already stored would only fire a pointless event in the other tabs. */
export const needsWrite = (stored: string | null, next: string) => stored !== next;
