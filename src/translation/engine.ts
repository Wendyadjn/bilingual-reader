import { requireOptionalNativeModule } from 'expo';
import { APPLE_TRANSLATION_ENGINE, TRANSLATION_ENGINE } from './text';

export type TranslationEngine = {
  id: string;
  isReady(): Promise<boolean>;
  translateText(text: string): Promise<string>;
};
export type AppleStatus = { supported: boolean; basicSupported: boolean; basicReady: boolean; smartAvailable: boolean; smartReady: boolean; smartStatus: string };
type NativeTranslation = Omit<TranslationEngine, 'id'> & {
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
  id: TRANSLATION_ENGINE,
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

export const appleEngine: TranslationEngine = {
  id: APPLE_TRANSLATION_ENGINE,
  isReady: async () => (await appleTranslation.status()).basicReady,
  translateText: text => appleTranslation.translate(text, false),
};
