import { Image } from 'react-native';

export function GoogleAttribution({ dark }: { dark: boolean }) {
  return <Image accessibilityLabel="Powered by Google Translate" accessible
    source={dark ? require('../../assets/google-translate-white.png') : require('../../assets/google-translate.png')}
    style={{ width: 176, height: 16, marginVertical: 7 }} resizeMode="contain" />;
}
