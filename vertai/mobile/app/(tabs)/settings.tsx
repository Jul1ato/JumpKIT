import { useEffect, useState } from 'react';
import {
  StyleSheet,
  View,
  Text,
  Pressable,
  Alert,
  ScrollView,
  Switch,
  Linking,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radii } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { useUnits } from '@/contexts/UnitsContext';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { isGuestMode, setGuestMode, getProfile, getProgramData, saveUserId, saveProgramId } from '@/services/storage';
import { syncGuestData } from '@/services/api';

const NOTIFICATIONS_KEY = '@vertai_notifications';

export default function SettingsScreen() {
  const router = useRouter();
  const { user, session, signOut } = useAuth();
  const { units, toggleUnits, weightUnits, toggleWeightUnits } = useUnits();
  const { isPro, presentPaywall, presentCustomerCenter } = useSubscription();
  const [notifications, setNotifications] = useState(true);
  const [guest, setGuest] = useState(false);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    const loadPreferences = async () => {
      const savedNotifications = await AsyncStorage.getItem(NOTIFICATIONS_KEY);
      if (savedNotifications !== null) setNotifications(savedNotifications === 'true');
      setGuest(await isGuestMode());
    };
    loadPreferences();
  }, []);

  // After guest signs up from settings, sync local data to backend
  useEffect(() => {
    if (!session || !guest || syncing) return;
    (async () => {
      setSyncing(true);
      try {
        const profile = await getProfile();
        const program = await getProgramData();
        if (profile && program) {
          const { user_id, program_id } = await syncGuestData(profile, program);
          await saveUserId(user_id);
          await saveProgramId(program_id);
        }
        await setGuestMode(false);
        setGuest(false);
      } catch (err) {
        console.error('Guest sync failed:', err);
        Alert.alert('Sync Error', 'Could not sync your data. Please try again later.');
      } finally {
        setSyncing(false);
      }
    })();
  }, [session, guest]);

  const toggleNotifications = async (value: boolean) => {
    setNotifications(value);
    await AsyncStorage.setItem(NOTIFICATIONS_KEY, String(value));
  };

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.clear();
          await signOut();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Settings</Text>

        {/* Account */}
        {user && !guest ? (
          <View style={styles.card}>
            <Text style={styles.cardLabel}>Signed in as</Text>
            <Text style={styles.cardValue}>{user.email || 'Apple ID'}</Text>
          </View>
        ) : guest ? (
          <>
            <Text style={styles.sectionHeader}>ACCOUNT</Text>
            <Pressable
              style={styles.card}
              onPress={() => router.push('/(auth)/sign-up')}
            >
              <View style={styles.row}>
                <View style={styles.rowLeft}>
                  <Ionicons name="person-add-outline" size={20} color={colors.apex} />
                  <View>
                    <Text style={[styles.rowLabel, { color: colors.apex }]}>
                      {syncing ? 'Syncing your data...' : 'Create Account / Sign In'}
                    </Text>
                    <Text style={styles.guestHint}>
                      Back up your program and access it on any device
                    </Text>
                  </View>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.apex} />
              </View>
            </Pressable>
          </>
        ) : null}

        {/* Subscription */}
        <Text style={styles.sectionHeader}>SUBSCRIPTION</Text>
        <View style={styles.card}>
          {isPro ? (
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
          ) : (
            <Pressable
              style={styles.row}
              onPress={() => presentPaywall()}
            >
              <View style={styles.rowLeft}>
                <Ionicons name="flash-outline" size={20} color={colors.apex} />
                <View>
                  <Text style={[styles.rowLabel, { color: colors.apex }]}>Upgrade to Pro</Text>
                  <Text style={styles.guestHint}>Unlock AI coaching, video analysis & more</Text>
                </View>
              </View>
              <Ionicons name="chevron-forward" size={18} color={colors.apex} />
            </Pressable>
          )}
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
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="notifications-outline" size={20} color={colors.ink2} />
              <Text style={styles.rowLabel}>Workout Reminders</Text>
            </View>
            <Switch
              value={notifications}
              onValueChange={toggleNotifications}
              trackColor={{ false: colors.border, true: colors.apex }}
              thumbColor={colors.white}
            />
          </View>
        </View>

        {/* Support */}
        <Text style={styles.sectionHeader}>SUPPORT</Text>
        <View style={styles.card}>
          <Pressable
            style={styles.row}
            onPress={() => Linking.openURL('https://apps.apple.com/app/id000000000')}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="star-outline" size={20} color={colors.ink2} />
              <Text style={styles.rowLabel}>Rate VertAI</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.ink3} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={styles.row}
            onPress={() => router.push('/support')}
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
            onPress={() => router.push('/privacy')}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="document-text-outline" size={20} color={colors.ink2} />
              <Text style={styles.rowLabel}>Privacy Policy</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.ink3} />
          </Pressable>
        </View>

        {/* Sign Out */}
        {!guest && (
          <Pressable style={styles.signOutButton} onPress={handleSignOut}>
            <Text style={styles.signOutText}>Sign Out</Text>
          </Pressable>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { flex: 1, padding: 20, paddingTop: 40 },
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
});
