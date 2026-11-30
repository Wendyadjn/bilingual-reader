import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';

export default function App() {
  return (
    <View style={styles.container}>
      <Text accessibilityRole="header" style={styles.title}>离线双语阅读器</Text>
      <Text style={styles.description}>项目已就绪，下一步接入 EPUB 导入。</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  title: { fontSize: 26, fontWeight: '600', marginBottom: 16 },
  description: { fontSize: 16, lineHeight: 24, textAlign: 'center' },
});
