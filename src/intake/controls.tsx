import type { ReactNode } from 'react';
import { Alert, Pressable, ScrollView, View, Text, TextInput } from 'react-native';
import * as Documents from 'expo-document-picker';
import * as Images from 'expo-image-picker';
import type { Asset } from './model';
type Kids = { children: ReactNode };
export function Page({ children }: Kids) {
  return (
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, gap: 12 }}>
      {children}
    </ScrollView>
  );
}
export function Panel({ children }: Kids) {
  return (
    <View
      style={{
        padding: 12,
        gap: 8,
        backgroundColor: '#fff',
        borderWidth: 1,
        borderColor: '#ced8e0',
        borderRadius: 8,
      }}
    >
      {children}
    </View>
  );
}
export function Row({ children }: Kids) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>{children}</View>
  );
}
export function Title({ children }: Kids) {
  return <Text style={{ fontSize: 19, fontWeight: '700', color: '#19334a' }}>{children}</Text>;
}
export function Note({ children }: Kids) {
  return <Text style={{ fontSize: 15, color: '#314658' }}>{children}</Text>;
}
export function Btn({ children, click, disabled = false }: Kids & { click: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={click}
      style={{ padding: 10, backgroundColor: disabled ? '#e6e9ed' : '#d5eafa', borderRadius: 7 }}
    >
      <Text>{children}</Text>
    </Pressable>
  );
}
export function Input({
  label,
  value,
  change,
  multi = false,
}: {
  label: string;
  value: string;
  change: (s: string) => void;
  multi?: boolean;
}) {
  return (
    <View>
      <Note>{label}</Note>
      <TextInput
        accessibilityLabel={label}
        multiline={multi}
        value={value}
        onChangeText={change}
        style={{
          minWidth: 95,
          minHeight: 40,
          padding: 8,
          borderWidth: 1,
          borderColor: '#a6b3bb',
          borderRadius: 5,
        }}
      />
    </View>
  );
}
export function Picker({ kind, pick }: { kind: 'B' | 'C'; pick: (a: Asset) => void }) {
  async function select(camera: boolean) {
    try {
      if (kind === 'B') {
        const res = await Documents.getDocumentAsync({
          type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          copyToCacheDirectory: true,
        });
        if (!res.canceled) {
          const f = res.assets[0];
          pick({
            name: f.name,
            file: {
              uri: f.uri,
              name: f.name,
              type: f.mimeType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            } as unknown as Blob,
          });
        }
      } else {
        if (camera && !(await Images.requestCameraPermissionsAsync()).granted) {
          Alert.alert('Cần quyền camera');
          return;
        }
        const res = await (camera ? Images.launchCameraAsync : Images.launchImageLibraryAsync)({
          mediaTypes: ['images'],
          quality: 0.9,
        });
        if (!res.canceled) {
          const f = res.assets[0];
          const name = f.fileName || f.uri.split('/').pop() || 'anh.jpg';
          pick({ name, file: { uri: f.uri, name, type: f.mimeType || 'image/jpeg' } as unknown as Blob });
        }
      }
    } catch (e) {
      Alert.alert('Không thể chọn tệp', e instanceof Error ? e.message : 'Vui lòng thử lại.');
    }
  }
  return (
    <Row>
      <Btn click={() => void select(false)}>{kind === 'B' ? 'Chọn Excel (.xlsx)' : 'Chọn ảnh'}</Btn>
      {kind === 'C' && <Btn click={() => void select(true)}>Chụp ảnh</Btn>}
    </Row>
  );
}
