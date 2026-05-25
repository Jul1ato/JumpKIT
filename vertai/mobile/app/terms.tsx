import { ScrollView, StyleSheet, Text, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radii } from '@/constants/theme';

const LAST_UPDATED = 'March 20, 2026';

export default function TermsOfServiceScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Ionicons name="chevron-back" size={24} color={colors.ink} />
        </Pressable>
        <Text style={styles.headerTitle}>Terms of Service</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView style={styles.scroll} showsVerticalScrollIndicator={false}>
        <Text style={styles.updated}>Last updated: {LAST_UPDATED}</Text>

        <Text style={styles.body}>
          Welcome to JumpKit. These Terms of Service ("Terms") govern your access to and use of the
          JumpKit mobile application ("App"). By downloading, installing, or using the App, you agree
          to be bound by these Terms.
        </Text>

        <Text style={styles.heading}>1. Acceptance of Terms</Text>
        <Text style={styles.body}>
          By creating an account or using the App, you confirm that you are at least 13 years of age
          and agree to comply with these Terms. If you do not agree to these Terms, you may not use
          the App.
        </Text>

        <Text style={styles.heading}>2. Service Description</Text>
        <Text style={styles.body}>
          JumpKit provides personalized vertical jump training programs, workout tracking, and
          AI-powered coaching feedback. The App uses artificial intelligence to analyze your
          athletic performance and generate customized training recommendations.
        </Text>

        <Text style={styles.heading}>3. Subscriptions and Payments</Text>
        <Text style={styles.body}>
          JumpKit offers subscription-based access to premium features ("Pro Plan"). Subscriptions
          are billed through Apple's App Store. By subscribing, you agree to the following:{'\n'}
          {'\n'}• Payment will be charged to your Apple ID account at confirmation of purchase{'\n'}
          • Subscriptions automatically renew unless canceled at least 24 hours before the end of
          the current period{'\n'}• Your account will be charged for renewal within 24 hours prior
          to the end of the current period{'\n'}• You can manage and cancel your subscriptions by
          going to your App Store account settings{'\n'}• No refunds will be provided for the
          unused portion of a subscription term{'\n'}
          {'\n'}For subscription terms, please also refer to Apple's Standard End User License
          Agreement (EULA) available at{' '}
          <Text style={styles.link}>https://www.apple.com/legal/internet-services/itunes/dev/stdeula/</Text>
        </Text>

        <Text style={styles.heading}>4. User Conduct</Text>
        <Text style={styles.body}>
          You agree to use the App only for lawful purposes and in accordance with these Terms. You
          agree not to:{'\n'}
          {'\n'}• Use the App in any way that violates applicable laws or regulations{'\n'}• Attempt
          to gain unauthorized access to the App or its systems{'\n'}• Interfere with or disrupt
          the App's functionality{'\n'}• Use the App to transmit harmful, offensive, or illegal
          content{'\n'}• Share your account credentials with others or create multiple accounts
        </Text>

        <Text style={styles.heading}>5. Health and Fitness Disclaimer</Text>
        <Text style={styles.body}>
          <Text style={styles.bold}>IMPORTANT:</Text> The training programs and coaching advice
          provided by JumpKit are for informational and educational purposes only. They are not
          intended to be a substitute for professional medical advice, diagnosis, or treatment.
          {'\n'}
          {'\n'}• Always consult with a qualified healthcare provider before beginning any exercise
          program{'\n'}• If you experience pain, dizziness, or discomfort during exercise, stop
          immediately and seek medical attention{'\n'}• The App's AI-generated recommendations may
          not be suitable for all individuals{'\n'}• You assume all risks associated with following
          the training programs{'\n'}
          {'\n'}By using the App, you acknowledge that physical exercise involves inherent risks and
          that you are voluntarily participating in these activities.
        </Text>

        <Text style={styles.heading}>6. Intellectual Property</Text>
        <Text style={styles.body}>
          The App and its content, including but not limited to text, graphics, logos, and software,
          are owned by JumpKit and protected by intellectual property laws. You may not copy, modify,
          distribute, or create derivative works based on the App without our express written
          permission.
        </Text>

        <Text style={styles.heading}>7. User Content</Text>
        <Text style={styles.body}>
          You retain ownership of any content you submit through the App, including videos and
          workout data. By submitting content, you grant JumpKit a non-exclusive, worldwide,
          royalty-free license to use, process, and analyze your content solely for the purpose of
          providing the App's services to you.
        </Text>

        <Text style={styles.heading}>8. Limitation of Liability</Text>
        <Text style={styles.body}>
          TO THE MAXIMUM EXTENT PERMITTED BY LAW, JUMPKIT SHALL NOT BE LIABLE FOR ANY INDIRECT,
          INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, INCLUDING BUT NOT LIMITED TO
          LOSS OF PROFITS, DATA, OR USE, ARISING OUT OF OR RELATED TO YOUR USE OF THE APP.{'\n'}
          {'\n'}IN NO EVENT SHALL JUMPKIT'S TOTAL LIABILITY EXCEED THE AMOUNT PAID BY YOU, IF ANY,
          FOR ACCESSING THE APP DURING THE TWELVE (12) MONTHS PRECEDING THE CLAIM.{'\n'}
          {'\n'}Some jurisdictions do not allow the exclusion or limitation of certain damages, so
          the above limitations may not apply to you.
        </Text>

        <Text style={styles.heading}>9. Disclaimer of Warranties</Text>
        <Text style={styles.body}>
          THE APP IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EITHER
          EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY,
          FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.{'\n'}
          {'\n'}We do not guarantee that the App will be uninterrupted, error-free, or completely
          secure.
        </Text>

        <Text style={styles.heading}>10. Account Termination</Text>
        <Text style={styles.body}>
          You may delete your account at any time through the App's settings. We reserve the right
          to suspend or terminate your account if you violate these Terms or engage in conduct that
          we determine to be harmful to other users or our business.
        </Text>

        <Text style={styles.heading}>11. Changes to Terms</Text>
        <Text style={styles.body}>
          We may update these Terms from time to time. We will notify you of material changes by
          updating the "Last updated" date above and, where appropriate, through in-app
          notifications. Your continued use of the App after changes become effective constitutes
          your acceptance of the updated Terms.
        </Text>

        <Text style={styles.heading}>12. Governing Law</Text>
        <Text style={styles.body}>
          These Terms shall be governed by and construed in accordance with the laws of the
          jurisdiction in which JumpKit operates, without regard to its conflict of law provisions.
        </Text>

        <Text style={styles.heading}>13. Contact Us</Text>
        <Text style={styles.body}>
          If you have questions about these Terms of Service, please contact us at support@jumpkitapp.com.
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
  link: {
    color: colors.apex,
    textDecorationLine: 'underline',
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink2,
    lineHeight: 22,
    marginBottom: 8,
  },
});
