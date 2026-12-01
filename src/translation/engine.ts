import { requireOptionalNativeModule } from 'expo';

export type TranslationEngine = {
  isReady(): Promise<boolean>;
  translateText(text: string): Promise<string>;
};
export type AppleStatus = { supported: boolean; basicSupported: boolean; basicReady: boolean; smartAvailable: boolean; smartReady: boolean; smartStatus: string };
type NativeTranslation = TranslationEngine & {
  prepareModel(): Promise<void>;
  appleStatus(): Promise<AppleStatus>;
  prepareAppleModel(): Promise<void>;
  translateAppleText(text: string, smart: boolean): Promise<string>;
};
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

export const appleTranslation = {
  status: () => installed().appleStatus(),
  prepare: () => installed().prepareAppleModel(),
  translate: (text: string, smart: boolean) => installed().translateAppleText(text, smart),
};
