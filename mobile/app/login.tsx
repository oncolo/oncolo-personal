import React, { useState } from 'react';
import {
  Alert, KeyboardAvoidingView, Platform,
  Pressable, ScrollView, Text, TextInput, View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../src/auth';
import { useTheme } from '../src/theme';
import { getBase, setBase } from '../src/api';

type Step = 'welcome' | 'login' | 'register';

const FEATURES = [
  { icon: 'checkmark-circle-outline', label: 'Tasks', color: '#7C6DFA' },
  { icon: 'wallet-outline', label: 'Finance', color: '#22D3A0' },
  { icon: 'musical-notes-outline', label: 'Music', color: '#00D2B4' },
  { icon: 'sparkles-outline', label: 'AI Chat', color: '#F97066' },
  { icon: 'book-outline', label: 'Learning', color: '#F5B942' },
  { icon: 'folder-outline', label: 'Files', color: '#8A93A8' },
] as const;

export default function Login() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const auth = useAuth();
  const router = useRouter();
  const [step, setStep] = useState<Step>(auth.mode === 'offline' ? 'register' : 'welcome');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [server, setServer] = useState(getBase());
  const [busy, setBusy] = useState(false);
  const [showServer, setShowServer] = useState(false);

  const go = async () => {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      return Alert.alert('Invalid email', 'Please enter a valid email address.');
    }
    if (pw.length < 8) {
      return Alert.alert('Password too short', 'Password must be at least 8 characters.');
    }
    setBusy(true);
    try {
      await setBase(server);
      if (step === 'register') {
        await auth.register(name, email, pw);
      } else {
        await auth.login(email, pw);
      }
      router.replace('/');
    } catch (e: any) {
      Alert.alert(step === 'register' ? 'Registration failed' : 'Sign in failed', e.message);
    }
    setBusy(false);
  };

  if (step === 'welcome') {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20, paddingHorizontal: 28 }}>
        {/* Logo area */}
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <View style={{
            width: 96, height: 96, borderRadius: 30, marginBottom: 24,
            backgroundColor: c.primary + '1F', alignItems: 'center', justifyContent: 'center',
            borderWidth: 1.5, borderColor: c.primary + '40',
            shadowColor: c.primary, shadowOpacity: 0.3, shadowRadius: 16, shadowOffset: { width: 0, height: 6 },
            elevation: 8,
          }}>
            <Ionicons name="sparkles" size={44} color={c.primary} />
          </View>
          <Text style={{ fontSize: 36, fontWeight: '900', color: c.text, letterSpacing: -1.5, marginBottom: 8 }}>ONCO</Text>
          <Text style={{ fontSize: 15, color: c.muted, textAlign: 'center', lineHeight: 22, maxWidth: 260 }}>
            Your personal OS — tasks, money, music & AI assistant.
          </Text>

          {/* feature pills with real icons */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 28 }}>
            {FEATURES.map((f) => (
              <View key={f.label} style={{
                flexDirection: 'row', alignItems: 'center', gap: 6,
                paddingHorizontal: 13, paddingVertical: 7,
                backgroundColor: c.surface, borderRadius: 20,
                borderWidth: 1, borderColor: c.border,
              }}>
                <Ionicons name={f.icon as any} size={15} color={f.color} />
                <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>{f.label}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* CTA buttons */}
        <View style={{ gap: 12 }}>
          <Pressable
            onPress={() => setStep('register')}
            style={({ pressed }) => ({
              backgroundColor: c.primary, borderRadius: 16, paddingVertical: 15,
              alignItems: 'center', opacity: pressed ? 0.85 : 1,
              shadowColor: c.primary, shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 4 },
              elevation: 6,
            })}>
            <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>Get Started (Create Account)</Text>
          </Pressable>

          <Pressable
            onPress={() => setStep('login')}
            style={({ pressed }) => ({
              backgroundColor: c.surface, borderRadius: 16, paddingVertical: 15,
              alignItems: 'center', opacity: pressed ? 0.85 : 1,
              borderWidth: 1, borderColor: c.border,
            })}>
            <Text style={{ color: c.text, fontWeight: '600', fontSize: 15 }}>Sign In</Text>
          </Pressable>

          <Pressable
            onPress={async () => {
              await auth.continueOffline();
              router.replace('/');
            }}
            style={{ alignItems: 'center', paddingVertical: 12 }}>
            <Text style={{ color: c.muted, fontSize: 14 }}>
              {auth.mode === 'offline' ? 'Close & stay offline' : 'Continue offline'}
            </Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView
        contentContainerStyle={{ padding: 24, paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>

        {/* Header navigation */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 24 }}>
          <Pressable
            onPress={() => {
              if (auth.mode === 'offline') {
                router.replace('/');
              } else {
                setStep('welcome');
              }
            }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, paddingHorizontal: 10, borderRadius: 12, backgroundColor: c.surface, borderWidth: 1, borderColor: c.border }}>
            <Ionicons name="arrow-back" size={18} color={c.text} />
            <Text style={{ color: c.text, fontSize: 13, fontWeight: '600' }}>Back</Text>
          </Pressable>

          {/* Segment toggle between Sign In and Register */}
          <View style={{ flexDirection: 'row', backgroundColor: c.surface, borderRadius: 12, padding: 3, borderWidth: 1, borderColor: c.border }}>
            <Pressable
              onPress={() => setStep('login')}
              style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9, backgroundColor: step === 'login' ? c.primary : 'transparent' }}>
              <Text style={{ color: step === 'login' ? '#fff' : c.muted, fontSize: 12, fontWeight: '700' }}>Sign In</Text>
            </Pressable>
            <Pressable
              onPress={() => setStep('register')}
              style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 9, backgroundColor: step === 'register' ? c.primary : 'transparent' }}>
              <Text style={{ color: step === 'register' ? '#fff' : c.muted, fontSize: 12, fontWeight: '700' }}>Register</Text>
            </Pressable>
          </View>
        </View>

        {/* Title */}
        <Text style={{ fontSize: 28, fontWeight: '900', color: c.text, letterSpacing: -0.8, marginBottom: 4 }}>
          {step === 'register' ? 'Create your account' : 'Welcome back'}
        </Text>
        <Text style={{ color: c.muted, fontSize: 14, marginBottom: 28 }}>
          {step === 'register' ? 'Connect to the cloud to sync all your personal data' : 'Sign in to sync tasks, finance, and AI assistant'}
        </Text>

        {/* Fields */}
        {step === 'register' && (
          <Field label="Your name" value={name} onChange={setName} icon="person-outline" placeholder="Enter your full name" c={c} />
        )}
        <Field label="Email address" value={email} onChange={setEmail} icon="mail-outline" placeholder="you@example.com" keyboardType="email-address" c={c} />
        <PasswordField label="Password" value={pw} onChange={setPw} show={showPw} onToggle={() => setShowPw(!showPw)} c={c} />

        {/* Server URL (advanced, auto-configured) */}
        <Pressable onPress={() => setShowServer(!showServer)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginVertical: 14 }}>
          <Ionicons name={showServer ? 'chevron-down' : 'chevron-forward'} size={14} color={c.muted} />
          <Text style={{ color: c.muted, fontSize: 13 }}>Server settings ({server})</Text>
        </Pressable>
        {showServer && (
          <View style={{ marginBottom: 16 }}>
            <Field label="Backend URL" value={server} onChange={setServer} icon="server-outline" placeholder="http://192.168.1.16:4000" c={c} autoCapitalize="none" />
          </View>
        )}

        {/* Submit button */}
        <Pressable
          onPress={go}
          disabled={busy}
          style={({ pressed }) => ({
            backgroundColor: c.primary, borderRadius: 16, paddingVertical: 15,
            alignItems: 'center', opacity: busy ? 0.7 : pressed ? 0.85 : 1,
            shadowColor: c.primary, shadowOpacity: 0.35, shadowRadius: 10, shadowOffset: { width: 0, height: 4 },
            elevation: 5, marginTop: 8, marginBottom: 16,
          })}>
          <Text style={{ color: '#fff', fontWeight: '700', fontSize: 16 }}>
            {busy ? 'Connecting...' : step === 'register' ? 'Create Account' : 'Sign In'}
          </Text>
        </Pressable>

        {/* Switch mode */}
        <Pressable onPress={() => setStep(step === 'login' ? 'register' : 'login')} style={{ alignItems: 'center', paddingVertical: 8 }}>
          <Text style={{ color: c.muted, fontSize: 14 }}>
            {step === 'login' ? "Don't have an account? " : 'Already have an account? '}
            <Text style={{ color: c.primary, fontWeight: '700' }}>
              {step === 'login' ? 'Register now' : 'Sign in'}
            </Text>
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Field({ label, value, onChange, icon, c, ...rest }: {
  label: string; value: string; onChange: (v: string) => void;
  icon: any; c: any; [k: string]: any;
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700', marginBottom: 6, letterSpacing: 0.5, textTransform: 'uppercase' }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.border, paddingHorizontal: 12 }}>
        <Ionicons name={icon} size={18} color={c.muted} style={{ marginRight: 8 }} />
        <TextInput
          value={value} onChangeText={onChange}
          placeholderTextColor={c.muted}
          style={{ flex: 1, color: c.text, paddingVertical: 13, fontSize: 15 }}
          autoCorrect={false} {...rest}
        />
      </View>
    </View>
  );
}

function PasswordField({ label, value, onChange, show, onToggle, c }: {
  label: string; value: string; onChange: (v: string) => void;
  show: boolean; onToggle: () => void; c: any;
}) {
  return (
    <View style={{ marginBottom: 14 }}>
      <Text style={{ color: c.muted, fontSize: 12, fontWeight: '700', marginBottom: 6, letterSpacing: 0.5, textTransform: 'uppercase' }}>{label}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: c.surface, borderRadius: 14, borderWidth: 1, borderColor: c.border, paddingHorizontal: 12 }}>
        <Ionicons name="lock-closed-outline" size={18} color={c.muted} style={{ marginRight: 8 }} />
        <TextInput
          value={value} onChangeText={onChange}
          secureTextEntry={!show}
          placeholderTextColor={c.muted}
          placeholder="Min 8 characters"
          style={{ flex: 1, color: c.text, paddingVertical: 13, fontSize: 15 }}
        />
        <Pressable onPress={onToggle} hitSlop={12}>
          <Ionicons name={show ? 'eye-off-outline' : 'eye-outline'} size={20} color={c.muted} />
        </Pressable>
      </View>
    </View>
  );
}
