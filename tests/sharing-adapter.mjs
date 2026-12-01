export const shared = [];
export let available = true;
export function setAvailable(value) { available = value; }
export async function isAvailableAsync() { return available; }
export async function shareAsync(uri, options) { shared.push({ uri, options }); }
