import React from 'react';
import { ActivityIndicator, Pressable, StyleProp, Text, TextInput, TextInputProps, View, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../theme';

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const { c } = useTheme();
  return (
    <View style={[{
      backgroundColor: c.card, borderRadius: 20, padding: 16,
      borderWidth: 1, borderColor: c.border,
      shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
      elevation: 3,
    }, style]}>
      {children}
    </View>
  );
}

export function H({ children, size = 17 }: { children: React.ReactNode; size?: number }) {
  const { c } = useTheme();
  return <Text style={{ color: c.text, fontSize: size, fontWeight: '700', marginBottom: 10, letterSpacing: -0.3 }}>{children}</Text>;
}

export function T({ children, muted, sub, style }: { children: React.ReactNode; muted?: boolean; sub?: boolean; style?: any }) {
  const { c } = useTheme();
  const color = muted ? c.muted : sub ? c.subtext : c.text;
  return <Text style={[{ color, fontSize: 14, lineHeight: 20 }, style]}>{children}</Text>;
}

export function Btn({ title, onPress, kind = 'primary', icon, disabled, loading, fullWidth = true }:
  { title: string; onPress: () => void; kind?: 'primary' | 'ghost' | 'danger' | 'secondary'; icon?: any; disabled?: boolean; loading?: boolean; fullWidth?: boolean }) {
  const { c } = useTheme();
  const bg = kind === 'primary' ? c.primary : kind === 'danger' ? c.danger : kind === 'secondary' ? c.secondary : 'transparent';
  const textColor = kind === 'ghost' ? c.text : '#fff';
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => ({
        backgroundColor: bg,
        opacity: disabled ? 0.4 : pressed ? 0.82 : 1,
        borderRadius: 14, paddingVertical: 13, paddingHorizontal: 18,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
        borderWidth: kind === 'ghost' ? 1 : 0, borderColor: c.border,
        alignSelf: fullWidth ? 'stretch' : 'auto',
        shadowColor: kind === 'primary' ? c.primary : 'transparent',
        shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 3 },
        elevation: kind === 'primary' ? 4 : 0,
      })}>
      {loading
        ? <ActivityIndicator color={textColor} size="small" />
        : icon ? <Ionicons name={icon} size={18} color={textColor} /> : null}
      <Text style={{ color: textColor, fontWeight: '600', fontSize: 15 }}>{title}</Text>
    </Pressable>
  );
}

export function Input({ label, style, ...p }: TextInputProps & { label?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ marginBottom: 14 }}>
      {label ? <Text style={{ color: c.muted, fontSize: 12, fontWeight: '600', marginBottom: 6, letterSpacing: 0.5, textTransform: 'uppercase' }}>{label}</Text> : null}
      <TextInput
        placeholderTextColor={c.muted}
        {...p}
        style={[{
          backgroundColor: c.surface, color: c.text,
          borderRadius: 14, borderWidth: 1, borderColor: c.border,
          paddingHorizontal: 14, paddingVertical: 12, fontSize: 15,
        }, style]}
      />
    </View>
  );
}

export function Chip({ label, active, onPress }: { label: string; active?: boolean; onPress: () => void }) {
  const { c } = useTheme();
  return (
    <Pressable onPress={onPress} style={({ pressed }) => ({
      paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, marginRight: 8, marginBottom: 6,
      backgroundColor: active ? c.primary : c.surface,
      borderWidth: 1, borderColor: active ? c.primary : c.border,
      opacity: pressed ? 0.8 : 1,
    })}>
      <Text style={{ color: active ? '#fff' : c.subtext, fontSize: 13, fontWeight: active ? '600' : '400' }}>{label}</Text>
    </Pressable>
  );
}

export function Empty({ icon = 'albums-outline', text }: { icon?: any; text: string }) {
  const { c } = useTheme();
  return (
    <View style={{ alignItems: 'center', padding: 48 }}>
      <View style={{ width: 80, height: 80, borderRadius: 40, backgroundColor: c.border, alignItems: 'center', justifyContent: 'center', marginBottom: 14 }}>
        <Ionicons name={icon} size={36} color={c.muted} />
      </View>
      <Text style={{ color: c.muted, textAlign: 'center', fontSize: 14, lineHeight: 20 }}>{text}</Text>
    </View>
  );
}

export function Badge({ label, color }: { label: string; color?: string }) {
  const { c } = useTheme();
  return (
    <View style={{ backgroundColor: (color ?? c.primary) + '22', borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 }}>
      <Text style={{ color: color ?? c.primary, fontSize: 11, fontWeight: '700' }}>{label}</Text>
    </View>
  );
}
