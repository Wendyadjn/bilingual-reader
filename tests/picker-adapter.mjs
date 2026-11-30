let selection = { canceled: true };
export function selectFile(asset) { selection = { canceled: false, assets: [asset] }; }
export async function getDocumentAsync() { return selection; }
