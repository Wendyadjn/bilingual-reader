export const shared = [];
export let available = true;
export function setAvailable(value) { available = value; }
export async function isAvailableAsync() { return available; }
let onShare;
export function setOnShare(callback) { onShare = callback; }
export async function shareAsync(uri, options) { shared.push({ uri, options }); if (onShare) await onShare(uri, options); }
