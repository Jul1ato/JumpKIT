import { useEffect, useRef, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Alert,
  ScrollView,
  Linking,
  ActivityIndicator,
  Modal,
  TextInput,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radii } from '@/constants/theme';
import * as Notifications from 'expo-notifications';
import { useAuth } from '@/contexts/AuthContext';
import { useUnits } from '@/contexts/UnitsContext';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { registerPushToken, exportUserData } from '@/services/api';
import { savePushToken, clearPushToken, getPushToken, clearAllLocalData, getProfile } from '@/services/storage';
import {
  scheduleWorkoutReminders,
  scheduleInactivityReminder,
  cancelAllJumpKitNotifications,
} from '@/services/notifications';

// Apple App Store ID — set after App Store Connect creates the app record.
// While empty, the "Rate JumpKit" row is hidden so the link is never broken.
const APP_STORE_ID: string | null = null;

export default function SettingsScreen() {
  const router = useRouter();
  const { user, session, signOut, requestDeletionCode, deleteAccount } = useAuth();
  const { units, toggleUnits, weightUnits, toggleWeightUnits } = useUnits();
  const { presentCustomerCenter } = useSubscription();
  const [deleting, setDeleting] = useState(false);
  const [showCodeModal, setShowCodeModal] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [sendingCode, setSendingCode] = useState(false);
  const [codeError, setCodeError] = useState('');
  const [resendTimer, setResendTimer] = useState(0);
  const [canResend, setCanResend] = useState(false);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const [notificationsEnabled, setNotificationsEnabled] = useState(false);

  useEffect(() => {
    getPushToken().then((token) => {
      setNotificationsEnabled(!!token);
    });
  }, []);

  const toggleNotifications = async () => {
    if (notificationsEnabled) {
      await registerPushToken(null);
      await clearPushToken();
      await cancelAllJumpKitNotifications();
      setNotificationsEnabled(false);
    } else {
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Notifications Disabled', 'Please enable notifications in your device Settings to receive workout reminders.');
        return;
      }
      const tokenData = await Notifications.getExpoPushTokenAsync();
      await registerPushToken(tokenData.data);
      await savePushToken(tokenData.data);
      const profile = await getProfile();
      await scheduleWorkoutReminders(profile);
      await scheduleInactivityReminder();
      setNotificationsEnabled(true);
    }
  };

  const [exporting, setExporting] = useState(false);

  const handleExportData = async () => {
    setExporting(true);
    try {
      const data = await exportUserData();
      const json = JSON.stringify(data, null, 2);
      await Share.share({ message: json, title: 'JumpKit Data Export' });
    } catch {
      Alert.alert('Export Failed', 'Could not export your data. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          // Never let a sign-out hiccup block logout: clear local data and let
          // the session-cleared redirect (in _layout) take the user out.
          try {
            await signOut();
          } catch (e) {
            console.warn("signOut failed, clearing locally anyway", e);
          }
          await clearAllLocalData();
        },
      },
    ]);
  };

  const startResendTimer = () => {
    setResendTimer(60);
    setCanResend(false);
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setResendTimer((prev) => {
        if (prev <= 1) {
          setCanResend(true);
          if (timerRef.current) clearInterval(timerRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const sendCode = async () => {
    setSendingCode(true);
    setCodeError('');
    try {
      await requestDeletionCode();
      startResendTimer();
      setShowCodeModal(true);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to send verification code');
    } finally {
      setSendingCode(false);
    }
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to permanently delete your account? This will delete all your data including your training program, workout history, and progress. This action cannot be undone.\n\nIf you have an active subscription, please cancel it in the App Store first. Deleting your account does not automatically cancel Apple billing.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: sendCode,
        },
      ],
    );
  };

  const handleConfirmDeletion = async () => {
    setDeleting(true);
    setCodeError('');
    try {
      await deleteAccount(verificationCode);
      await clearAllLocalData();
    } catch (err: any) {
      const msg = err.message || 'Failed to delete account';
      if (msg.toLowerCase().includes('expired')) {
        setCodeError('Code expired. Please request a new one.');
      } else if (msg.toLowerCase().includes('invalid')) {
        setCodeError('Invalid code. Please try again.');
      } else {
        setCodeError(msg);
      }
      setDeleting(false);
    }
  };

  const handleResendCode = async () => {
    setCodeError('');
    try {
      await requestDeletionCode();
      startResendTimer();
    } catch (err: any) {
      setCodeError(err.message || 'Failed to resend code');
    }
  };

  const closeModal = () => {
    setShowCodeModal(false);
    setVerificationCode('');
    setCodeError('');
    setDeleting(false);
    if (timerRef.current) clearInterval(timerRef.current);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Settings</Text>

        {/* Account */}
        {user && (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Signed in as</Text>
            <Text style={styles.cardValue}>{user.email || 'Apple ID'}</Text>
          </View>
        )}

        {/* Subscription */}
        <Text style={styles.sectionHeader}>SUBSCRIPTION</Text>
        <View style={styles.card}>
          <Pressable
            style={styles.row}
            onPress={() => presentCustomerCenter()}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="diamond-outline" size={20} color={colors.signal} />
              <View>
                <Text style={[styles.rowLabel, { color: colors.signal }]}>Pro Plan</Text>
                <Text style={styles.guestHint}>Manage your subscription</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.ink3} />
          </Pressable>
        </View>

        {/* Preferences */}
        <Text style={styles.sectionHeader}>PREFERENCES</Text>
        <View style={styles.card}>
          <Pressable style={styles.row} onPress={toggleUnits}>
            <View style={styles.rowLeft}>
              <Ionicons name="resize-outline" size={20} color={colors.ink2} />
              <Text style={styles.rowLabel}>Units</Text>
            </View>
            <View style={styles.unitsPill}>
              <Text style={styles.unitsText}>{units === 'in' ? 'Inches' : 'Centimeters'}</Text>
            </View>
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.row} onPress={toggleWeightUnits}>
            <View style={styles.rowLeft}>
              <Ionicons name="barbell-outline" size={20} color={colors.ink2} />
              <Text style={styles.rowLabel}>Weight</Text>
            </View>
            <View style={styles.unitsPill}>
              <Text style={styles.unitsText}>{weightUnits === 'lbs' ? 'Pounds' : 'Kilograms'}</Text>
            </View>
          </Pressable>
          <View style={styles.divider} />
          <Pressable style={styles.row} onPress={toggleNotifications}>
            <View style={styles.rowLeft}>
              <Ionicons name="notifications-outline" size={20} color={colors.ink2} />
              <Text style={styles.rowLabel}>Push Notifications</Text>
            </View>
            <View style={[styles.unitsPill, notificationsEnabled && { backgroundColor: colors.apex + '18' }]}>
              <Text style={[styles.unitsText, notificationsEnabled && { color: colors.apex }]}>
                {notificationsEnabled ? 'On' : 'Off'}
              </Text>
            </View>
          </Pressable>
        </View>

        {/* Support */}
        <Text style={styles.sectionHeader}>SUPPORT</Text>
        <View style={styles.card}>
          {APP_STORE_ID && (
            <>
              <Pressable
                style={styles.row}
                onPress={() => Linking.openURL(`https://apps.apple.com/app/id${APP_STORE_ID}`)}
              >
                <View style={styles.rowLeft}>
                  <Ionicons name="star-outline" size={20} color={colors.ink2} />
                  <Text style={styles.rowLabel}>Rate JumpKit</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.ink3} />
              </Pressable>
              <View style={styles.divider} />
            </>
          )}
          <Pressable
            style={styles.row}
            onPress={() => Linking.openURL('https://www.vertaiapp.com/contact')}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="mail-outline" size={20} color={colors.ink2} />
              <Text style={styles.rowLabel}>Contact Support</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.ink3} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={styles.row}
            onPress={handleExportData}
            disabled={exporting}
          >
            <View style={styles.rowLeft}>
              {exporting ? (
                <ActivityIndicator size={20} color={colors.ink2} />
              ) : (
                <Ionicons name="download-outline" size={20} color={colors.ink2} />
              )}
              <Text style={styles.rowLabel}>Download My Data</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.ink3} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={styles.row}
            onPress={() => Linking.openURL('https://www.vertaiapp.com/privacy')}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="document-text-outline" size={20} color={colors.ink2} />
              <Text style={styles.rowLabel}>Privacy Policy</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.ink3} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={styles.row}
            onPress={() => Linking.openURL('https://www.vertaiapp.com/terms')}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="reader-outline" size={20} color={colors.ink2} />
              <Text style={styles.rowLabel}>Terms of Service</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.ink3} />
          </Pressable>
        </View>

        {/* Sign Out */}
        <Pressable style={styles.signOutButton} onPress={handleSignOut}>
          <Text style={styles.signOutText}>Sign Out</Text>
        </Pressable>

        {/* Delete Account */}
        <Pressable
          style={styles.deleteAccountButton}
          onPress={handleDeleteAccount}
          disabled={deleting}
        >
          {deleting ? (
            <ActivityIndicator color="#D32F2F" />
          ) : (
            <Text style={styles.deleteAccountText}>Delete Account</Text>
          )}
        </Pressable>

        {/* Dev: Reset Onboarding */}
        {__DEV__ && (
          <>
            <Text style={styles.sectionHeader}>DEVELOPER</Text>
            <View style={styles.card}>
              <Pressable
                style={styles.row}
                onPress={() =>
                  Alert.alert(
                    'Reset Onboarding',
                    'This will clear all local data and take you back to the onboarding flow.',
                    [
                      { text: 'Cancel', style: 'cancel' },
                      {
                        text: 'Reset',
                        style: 'destructive',
                        onPress: async () => {
                          await clearAllLocalData();
                          router.replace('/(onboarding)');
                        },
                      },
                    ],
                  )
                }
              >
                <View style={styles.rowLeft}>
                  <Ionicons name="refresh-outline" size={20} color={colors.apex} />
                  <Text style={[styles.rowLabel, { color: colors.apex }]}>Reset Onboarding</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.apex} />
              </Pressable>
            </View>
          </>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>

      {/* Deletion Verification Modal */}
      <Modal visible={showCodeModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Verify Deletion</Text>
            <Text style={styles.modalSubtitle}>
              Enter the 6-digit code sent to{'\n'}
              {user?.email || 'your email'}
            </Text>

            <TextInput
              style={styles.codeInput}
              value={verificationCode}
              onChangeText={(t) => {
                setVerificationCode(t.replace(/[^0-9]/g, ''));
                setCodeError('');
              }}
              keyboardType="number-pad"
              maxLength={6}
              placeholder="000000"
              placeholderTextColor={colors.ink3}
              autoFocus
            />

            {codeError ? <Text style={styles.errorText}>{codeError}</Text> : null}

            <Pressable
              style={[
                styles.confirmDeleteButton,
                (verificationCode.length !== 6 || deleting) && styles.disabledButton,
              ]}
              onPress={handleConfirmDeletion}
              disabled={verificationCode.length !== 6 || deleting}
            >
              {deleting ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.confirmDeleteText}>Delete My Account</Text>
              )}
            </Pressable>

            <Pressable onPress={handleResendCode} disabled={!canResend}>
              <Text style={[styles.resendText, !canResend && { color: colors.ink3 }]}>
                {canResend ? 'Resend Code' : `Resend in ${resendTimer}s`}
              </Text>
            </Pressable>

            <Pressable onPress={closeModal}>
              <Text style={styles.cancelText}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1, padding: 20 },
  title: {
    fontFamily: fonts.display,
    fontSize: 28,
    color: colors.ink,
    letterSpacing: -1,
    marginBottom: 24,
  },
  sectionHeader: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.ink3,
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 24,
    overflow: 'hidden',
  },
  cardLabel: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    marginBottom: 4,
    padding: 16,
    paddingBottom: 0,
  },
  cardValue: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.ink,
    padding: 16,
    paddingTop: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowLabel: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.ink,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginLeft: 48,
  },
  unitsPill: {
    backgroundColor: colors.apexLight,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radii.full,
  },
  unitsText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.apex,
  },
  guestHint: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.ink3,
    marginTop: 2,
  },
  signOutButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    marginTop: 8,
  },
  signOutText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: '#D32F2F',
  },
  deleteAccountButton: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    marginTop: 12,
  },
  deleteAccountText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: '#D32F2F',
    textDecorationLine: 'underline',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: 24,
    alignItems: 'center',
  },
  modalTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    color: colors.ink,
    marginBottom: 8,
  },
  modalSubtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink3,
    textAlign: 'center',
    marginBottom: 24,
  },
  codeInput: {
    fontFamily: fonts.data,
    fontSize: 32,
    color: colors.ink,
    textAlign: 'center',
    letterSpacing: 8,
    width: '100%',
    height: 56,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    marginBottom: 16,
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: '#D32F2F',
    marginBottom: 12,
    textAlign: 'center',
  },
  confirmDeleteButton: {
    width: '100%',
    height: 48,
    backgroundColor: '#D32F2F',
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  disabledButton: {
    opacity: 0.4,
  },
  confirmDeleteText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: '#fff',
  },
  resendText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.apex,
    marginBottom: 12,
  },
  cancelText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink3,
  },
});
