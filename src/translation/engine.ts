import { requireOptionalNativeModule } from 'expo';

export type TranslationEngine = {
  isReady(): Promise<boolean>;
  translateText(text: string): Promise<string>;
};
type NativeTranslation = TranslationEngine & { prepareModel(): Promise<void> };
const native = requireOptionalNativeModule<NativeTranslation>('OfflineTranslation');
export const translationAvailable = native !== null;
function installed(): NativeTranslation {
  if (!native) throw new Error('请先安装阅读器开发版。');
  return native;
}
export const offlineEngine: TranslationEngine = {
  isReady: () => installed().isReady(),
  translateText: text => installed().translateText(text),
};
export async function prepareTranslationModel() {
  await installed().prepareModel();
  if (!await installed().isReady()) throw new Error('语言包尚未就绪。');
}
