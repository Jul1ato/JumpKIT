import { useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  Pressable,
  Alert,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radii } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { submitSupportRequest } from '@/services/api';

const SUBJECTS = [
  'Bug Report',
  'Feature Request',
  'Account Issue',
  'Training Question',
  'Other',
];

export default function SupportScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);

  const canSend = subject.length > 0 && message.trim().length > 0 && !sending;

  const handleSend = async () => {
    if (!canSend) return;
    setSending(true);
    try {
      await submitSupportRequest(subject, message.trim());
      Alert.alert(
        'Thank you!',
        "We've received your message and will get back to you soon.",
        [{ text: 'OK', onPress: () => router.back() }],
      );
    } catch (err: any) {
      console.error('Support request error:', err);
      Alert.alert('Error', err.message || 'Could not send your message. Please try again later.');
    } finally {
      setSending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>Contact Support</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {user?.email ? (
          <Text style={styles.emailNote}>
            We'll reply to <Text style={styles.emailBold}>{user.email}</Text>
          </Text>
        ) : null}

        <Text style={styles.label}>Topic</Text>
        <View style={styles.subjectList}>
          {SUBJECTS.map((s) => (
            <Pressable
              key={s}
              style={[styles.subjectChip, subject === s && styles.subjectChipActive]}
              onPress={() => setSubject(s)}
            >
              <Text style={[styles.subjectText, subject === s && styles.subjectTextActive]}>
                {s}
              </Text>
            </Pressable>
          ))}
        </View>

        <Text style={styles.label}>Message</Text>
        <TextInput
          style={styles.textArea}
          placeholder="Describe your issue or question..."
          placeholderTextColor={colors.ink3}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
          value={message}
          onChangeText={setMessage}
        />

        <Pressable
          style={[styles.sendButton, !canSend && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={!canSend}
        >
          {sending ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.sendButtonText}>Send Message</Text>
          )}
        </Pressable>

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  headerTitle: {
    fontFamily: fonts.display,
    fontSize: 18,
    color: colors.ink,
    letterSpacing: -0.5,
  },
  scroll: { flex: 1, paddingHorizontal: 20 },
  emailNote: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    marginBottom: 20,
  },
  emailBold: {
    fontFamily: fonts.bodySemiBold,
    color: colors.ink2,
  },
  label: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.ink2,
    letterSpacing: 0.5,
    marginBottom: 8,
    marginTop: 4,
  },
  subjectList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 20,
  },
  subjectChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  subjectChipActive: {
    backgroundColor: colors.apex,
    borderColor: colors.apex,
  },
  subjectText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink2,
  },
  subjectTextActive: {
    color: colors.white,
  },
  textArea: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 14,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink,
    minHeight: 140,
    marginBottom: 24,
  },
  sendButton: {
    backgroundColor: colors.apex,
    borderRadius: radii.md,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },
  sendButtonText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.white,
  },
});
