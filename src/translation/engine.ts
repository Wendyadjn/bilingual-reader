import { requireOptionalNativeModule } from 'expo';
import { APPLE_TRANSLATION_ENGINE } from './text';

export type TranslationEngine = {
  id: string;
  isReady(): Promise<boolean>;
  translateText(text: string): Promise<string>;
};
export type AppleStatus = { supported: boolean; basicSupported: boolean; basicReady: boolean };
type NativeTranslation = {
  appleStatus(): Promise<AppleStatus>;
  prepareAppleModel(): Promise<void>;
  translateAppleText(text: string): Promise<string>;
};
const native = requireOptionalNativeModule<NativeTranslation>('OfflineTranslation');
function installed(): NativeTranslation {
  if (!native) throw new Error('请先安装阅读器开发版。');
  return native;
}
export const appleTranslation = {
  status: () => installed().appleStatus(),
  prepare: () => installed().prepareAppleModel(),
  translate: (text: string) => installed().translateAppleText(text),
};

export const appleEngine: TranslationEngine = {
  id: APPLE_TRANSLATION_ENGINE,
  isReady: async () => (await appleTranslation.status()).basicReady,
  translateText: text => appleTranslation.translate(text),
};
