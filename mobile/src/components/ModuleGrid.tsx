import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { MODULE_LINKS } from '../modules';
import { useTheme } from '../theme';

export default function ModuleGrid() {
  const { c } = useTheme();
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
      {MODULE_LINKS.map((m) => (
        <Pressable key={m.route} onPress={() => router.push(m.route)} style={{ width: '31%', backgroundColor: c.surface, borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: c.border }}>
          <Ionicons name={m.icon as any} size={26} color={c.primary} />
          <Text style={{ color: c.text, fontSize: 12, marginTop: 6 }}>{m.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}
