import { ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radii } from '@/constants/theme';

const LAST_UPDATED = 'March 16, 2026';

export default function PrivacyPolicyScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>Privacy Policy</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.updated}>Last updated: {LAST_UPDATED}</Text>

        <Text style={styles.body}>
          JumpKit ("we", "our", or "us") is committed to protecting your privacy. This Privacy Policy
          explains how we collect, use, and safeguard your information when you use our mobile
          application.
        </Text>

        <Text style={styles.heading}>1. Information We Collect</Text>
        <Text style={styles.body}>
          <Text style={styles.bold}>Account Information:</Text> When you create an account, we
          collect your name, email address, and authentication credentials (via email/password, Apple
          Sign-In, or Google Sign-In).
        </Text>
        <Text style={styles.body}>
          <Text style={styles.bold}>Profile Data:</Text> We collect information you provide during
          onboarding, including your vertical jump goal, experience level, sport, and available
          equipment. This data is used to generate your personalized training program.
        </Text>
        <Text style={styles.body}>
          <Text style={styles.bold}>Workout Data:</Text> We collect your workout logs, jump
          measurements, and progress data to track your performance over time.
        </Text>
        <Text style={styles.body}>
          <Text style={styles.bold}>Video Data:</Text> When you use the AI Coach feature, video
          recordings are processed to analyze your jump form. Videos are used solely for generating
          biomechanics feedback and are not stored permanently on our servers.
        </Text>

        <Text style={styles.heading}>2. How We Use Your Information</Text>
        <Text style={styles.body}>
          We use your information to:{'\n'}
          {'\n'}• Provide and personalize your training programs{'\n'}• Analyze your jump form and
          provide AI-powered coaching feedback{'\n'}• Track your progress and display performance
          statistics{'\n'}• Authenticate your account and maintain your session{'\n'}• Improve our
          app and develop new features
        </Text>

        <Text style={styles.heading}>3. Data Storage &amp; Security</Text>
        <Text style={styles.body}>
          Your data is stored securely using Supabase, which provides industry-standard encryption at
          rest and in transit. We also store certain preferences locally on your device using secure
          storage. We implement appropriate technical and organizational measures to protect your
          personal data.
        </Text>

        <Text style={styles.heading}>4. Third-Party Services</Text>
        <Text style={styles.body}>
          We use the following third-party services:{'\n'}
          {'\n'}• <Text style={styles.bold}>Supabase</Text> — authentication and data storage{'\n'}•{' '}
          <Text style={styles.bold}>Apple Sign-In / Google Sign-In</Text> — account authentication
          {'\n'}• <Text style={styles.bold}>Anthropic (Claude AI)</Text> — your athletic profile, workout measurements, and coaching data are processed by Anthropic's Claude AI to generate training programs, analyze jump form, and provide coaching feedback. Video recordings are NOT sent to Anthropic — only the extracted measurements.{'\n'}
          {'\n'}• <Text style={styles.bold}>RevenueCat</Text> — subscription and payment management{'\n'}
          {'\n'}These services have their own privacy policies governing how they handle your data.
        </Text>

        <Text style={styles.heading}>5. Data Retention</Text>
        <Text style={styles.body}>
          We retain your account and workout data for as long as your account is active. If you
          delete your account, we will delete your personal data within 30 days, except where we are
          required to retain it by law.
        </Text>

        <Text style={styles.heading}>6. Your Rights</Text>
        <Text style={styles.body}>
          You have the right to:{'\n'}
          {'\n'}• Access the personal data we hold about you{'\n'}• Request correction of inaccurate
          data{'\n'}• Request deletion of your data{'\n'}• Withdraw consent at any time{'\n'}
          {'\n'}To exercise any of these rights, contact us at support@jumpkitapp.com.
        </Text>

        <Text style={styles.heading}>7. Children's Privacy</Text>
        <Text style={styles.body}>
          Our app is not intended for children under 13. We do not knowingly collect personal
          information from children under 13. If you believe we have collected such information,
          please contact us immediately.
        </Text>

        <Text style={styles.heading}>8. Changes to This Policy</Text>
        <Text style={styles.body}>
          We may update this Privacy Policy from time to time. We will notify you of any changes by
          updating the "Last updated" date above. Continued use of the app after changes constitutes
          acceptance of the updated policy.
        </Text>

        <Text style={styles.heading}>9. Contact Us</Text>
        <Text style={styles.body}>
          If you have questions about this Privacy Policy, please contact us at support@jumpkitapp.com.
        </Text>

        <View style={{ height: 60 }} />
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
  updated: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    marginBottom: 16,
  },
  heading: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.ink,
    marginTop: 20,
    marginBottom: 8,
  },
  bold: {
    fontFamily: fonts.bodySemiBold,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink2,
    lineHeight: 22,
    marginBottom: 8,
  },
});
