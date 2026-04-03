import { useState, useRef, useCallback } from 'react';
import { StyleSheet, View, Text, Pressable, Modal, Dimensions, FlatList, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path, Rect, Line, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors, fonts, radii } from '@/constants/theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ---------- Illustration Icons ----------

function IconSideAngle() {
  return (
    <Svg width={120} height={120} viewBox="0 0 140 140" fill="none">
      <Defs>
        <LinearGradient id="bgGrad" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.signal} stopOpacity="0.12" />
          <Stop offset="1" stopColor={colors.signal} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Circle cx={70} cy={70} r={60} fill="url(#bgGrad)" />
      <Circle cx={70} cy={70} r={60} stroke={colors.signal} strokeWidth={1.5} strokeOpacity={0.15} />
      <Circle cx={70} cy={34} r={9} fill={colors.signal} opacity={0.9} />
      <Path d="M70 43 L70 75" stroke={colors.signal} strokeWidth={5} strokeLinecap="round" opacity={0.9} />
      <Path d="M70 53 L58 62 M70 53 L82 62" stroke={colors.signal} strokeWidth={3.5} strokeLinecap="round" opacity={0.9} />
      <Path d="M70 75 L60 100 M70 75 L80 100" stroke={colors.signal} strokeWidth={4} strokeLinecap="round" opacity={0.9} />
      <Line x1="112" y1="74" x2="104" y2="100" stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" />
      <Line x1="112" y1="74" x2="120" y2="100" stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" />
      <Line x1="112" y1="74" x2="112" y2="100" stroke={colors.ink3} strokeWidth={2} strokeLinecap="round" />
      <Rect x="105" y="54" width="14" height="22" rx="3" fill={colors.ink} />
      <Rect x="107" y="56" width="10" height="16" rx="1.5" fill={colors.signal} opacity={0.5} />
      <Circle cx={112} cy={59} r={1.5} fill="#fff" opacity={0.8} />
      <Path d="M105 65 Q88 55 82 60" stroke={colors.apex} strokeWidth={1.5} strokeDasharray="3 3" strokeLinecap="round" />
      <Circle cx={88} cy={50} r={10} fill={colors.apex} opacity={0.1} />
      <Path d="M83 50 Q88 44 93 50" stroke={colors.apex} strokeWidth={1.5} fill="none" strokeLinecap="round" />
    </Svg>
  );
}

function IconFullBody() {
  return (
    <Svg width={120} height={120} viewBox="0 0 140 140" fill="none">
      <Defs>
        <LinearGradient id="bgGrad2" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.gain} stopOpacity="0.12" />
          <Stop offset="1" stopColor={colors.gain} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Circle cx={70} cy={70} r={60} fill="url(#bgGrad2)" />
      <Circle cx={70} cy={70} r={60} stroke={colors.gain} strokeWidth={1.5} strokeOpacity={0.15} />
      <Rect x="38" y="18" width="64" height="108" rx={4} stroke={colors.gain} strokeWidth={2} strokeDasharray="5 4" fill="none" opacity={0.6} />
      <Path d="M38 30 L38 18 L50 18" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Path d="M90 18 L102 18 L102 30" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Path d="M38 112 L38 126 L50 126" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Path d="M90 126 L102 126 L102 112" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" fill="none" />
      <Circle cx={70} cy={38} r={9} fill={colors.gain} opacity={0.85} />
      <Path d="M70 47 L70 80" stroke={colors.gain} strokeWidth={5} strokeLinecap="round" opacity={0.85} />
      <Path d="M70 55 L55 68 M70 55 L85 68" stroke={colors.gain} strokeWidth={3.5} strokeLinecap="round" opacity={0.85} />
      <Path d="M70 80 L60 108 M70 80 L80 108" stroke={colors.gain} strokeWidth={4} strokeLinecap="round" opacity={0.85} />
    </Svg>
  );
}

function IconSteadyCam() {
  return (
    <Svg width={120} height={120} viewBox="0 0 140 140" fill="none">
      <Defs>
        <LinearGradient id="bgGrad3" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={colors.apex} stopOpacity="0.12" />
          <Stop offset="1" stopColor={colors.apex} stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Circle cx={70} cy={70} r={60} fill="url(#bgGrad3)" />
      <Circle cx={70} cy={70} r={60} stroke={colors.apex} strokeWidth={1.5} strokeOpacity={0.15} />
      <Rect x="30" y="52" width="64" height="42" rx="8" fill={colors.ink} />
      <Circle cx={62} cy={73} r={14} fill="#1a1a1a" />
      <Circle cx={62} cy={73} r={10} fill="#2a2a2a" />
      <Circle cx={62} cy={73} r={6} fill={colors.apex} opacity={0.8} />
      <Circle cx={59} cy={70} r={2} fill="#fff" opacity={0.5} />
      <Circle cx={84} cy={63} r={5} fill={colors.apex} opacity={0.9} />
      <Rect x="44" y="44" width="20" height="10" rx={3} fill={colors.ink} />
      <Path d="M95 60 L110 70 L95 80 Z" fill={colors.apex} opacity={0.9} />
      <Line x1="20" y1="62" x2="28" y2="62" stroke={colors.apex} strokeWidth={2} strokeLinecap="round" opacity={0.5} />
      <Line x1="20" y1="70" x2="28" y2="70" stroke={colors.apex} strokeWidth={2} strokeLinecap="round" opacity={0.8} />
      <Line x1="20" y1="78" x2="28" y2="78" stroke={colors.apex} strokeWidth={2} strokeLinecap="round" opacity={0.5} />
      <Rect x="40" y="88" width="44" height="18" rx={9} fill={colors.apex} opacity={0.1} />
      <Path d="M57 95 L57 99 L61 97 Z" fill={colors.apex} opacity={0.7} />
      <Line x1="63" y1="97" x2="76" y2="97" stroke={colors.apex} strokeWidth={1.5} strokeLinecap="round" opacity={0.6} />
      <Line x1="63" y1="93.5" x2="70" y2="93.5" stroke={colors.apex} strokeWidth={1.5} strokeLinecap="round" opacity={0.35} />
    </Svg>
  );
}

// ---------- Data ----------

type InstructionSlide = {
  IllustrationComponent: React.FC;
  accentColor: string;
  accentBg: string;
  step: string;
  title: string;
  desc: string;
};

const RECORD_INSTRUCTIONS: InstructionSlide[] = [
  {
    IllustrationComponent: IconSideAngle,
    accentColor: colors.signal,
    accentBg: colors.signalLight,
    step: '01',
    title: 'Film from the Side',
    desc: 'Place your phone at waist height, about 3 meters away. The side angle lets the AI accurately measure your joint angles.',
  },
  {
    IllustrationComponent: IconFullBody,
    accentColor: colors.gain,
    accentBg: colors.gainLight,
    step: '02',
    title: 'Full Body in Frame',
    desc: 'Keep your entire body visible from head to toe, with space above for the jump. A clear background improves accuracy.',
  },
  {
    IllustrationComponent: IconSteadyCam,
    accentColor: colors.apex,
    accentBg: colors.apexLight,
    step: '03',
    title: 'One Jump, Steady Camera',
    desc: 'Prop your phone or have someone hold it still. Stand, jump, land — the AI handles the rest. Keep it under 15 seconds.',
  },
];

// ---------- Modal Component ----------

export default function RecordInstructionsModal({ visible, onDone, onUpload }: { visible: boolean; onDone: () => void; onUpload?: () => void }) {
  const [currentSlide, setCurrentSlide] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const insets = useSafeAreaInsets();

  const onViewableItemsChanged = useCallback(({ viewableItems }: any) => {
    if (viewableItems.length > 0) {
      setCurrentSlide(viewableItems[0].index ?? 0);
    }
  }, []);

  const viewabilityConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;

  const isLast = currentSlide === RECORD_INSTRUCTIONS.length - 1;
  const currentAccent = RECORD_INSTRUCTIONS[currentSlide].accentColor;

  const handleNext = () => {
    if (isLast) {
      onDone();
    } else {
      flatListRef.current?.scrollToIndex({ index: currentSlide + 1, animated: true });
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent={false} statusBarTranslucent>
      <StatusBar barStyle="dark-content" backgroundColor={colors.bg} />
      <View style={[styles.screen, { paddingTop: insets.top }]}>

        {/* Top bar */}
        <View style={styles.topBar}>
          <View style={styles.stepBadge}>
            <Text style={styles.stepBadgeText}>HOW TO RECORD</Text>
          </View>
          <Pressable onPress={onDone} hitSlop={16} style={styles.skipBtn}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>

        {/* Slides */}
        <FlatList
          ref={flatListRef}
          data={RECORD_INSTRUCTIONS}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewabilityConfig}
          keyExtractor={(_, i) => String(i)}
          renderItem={({ item }) => {
            const Illustration = item.IllustrationComponent;
            return (
              <View style={styles.slide}>
                {/* Illustration container */}
                <View style={[styles.illustrationCard, { borderColor: item.accentColor + '25' }]}>
                  <View style={[styles.illustrationInner, { backgroundColor: item.accentBg }]}>
                    <Illustration />
                  </View>
                </View>

                {/* Step badge */}
                <View style={[styles.stepNumBadge, { backgroundColor: item.accentBg }]}>
                  <Text style={[styles.stepNum, { color: item.accentColor }]}>STEP {item.step}</Text>
                </View>

                {/* Title and description */}
                <Text style={styles.slideTitle}>{item.title}</Text>
                <Text style={styles.slideDesc}>{item.desc}</Text>
              </View>
            );
          }}
        />

        {/* Bottom panel */}
        <View style={[styles.bottomPanel, { paddingBottom: Math.max(insets.bottom, 20) }]}>
          {/* Dots */}
          <View style={styles.dots}>
            {RECORD_INSTRUCTIONS.map((slide, i) => (
              <Pressable
                key={i}
                onPress={() => flatListRef.current?.scrollToIndex({ index: i, animated: true })}
                hitSlop={8}
              >
                <View
                  style={[
                    styles.dot,
                    i === currentSlide && { backgroundColor: currentAccent, width: 24 },
                  ]}
                />
              </Pressable>
            ))}
          </View>

          {/* CTA button */}
          <Pressable
            style={({ pressed }) => [
              styles.ctaBtn,
              { backgroundColor: currentAccent },
              pressed && { opacity: 0.88 },
            ]}
            onPress={handleNext}
          >
            <Text style={styles.ctaBtnText}>{isLast ? 'Open Camera' : 'Next'}</Text>
            {!isLast && (
              <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" style={{ marginLeft: 6 }}>
                <Path d="M5 12h14M12 5l7 7-7 7" />
              </Svg>
            )}
          </Pressable>

          {/* Upload from library option */}
          {isLast && onUpload && (
            <Pressable onPress={onUpload} hitSlop={8}>
              <Text style={styles.uploadLink}>or upload from library</Text>
            </Pressable>
          )}

          {/* Progress text */}
          <Text style={styles.progressText}>{currentSlide + 1} of {RECORD_INSTRUCTIONS.length}</Text>
        </View>
      </View>
    </Modal>
  );
}

// ---------- Styles ----------

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  stepBadge: {
    backgroundColor: colors.surface2,
    borderRadius: radii.full,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepBadgeText: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 3,
    color: colors.ink3,
  },
  skipBtn: {
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  skipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.ink3,
  },
  slide: {
    width: SCREEN_WIDTH,
    alignItems: 'center',
    paddingHorizontal: 28,
    paddingTop: 12,
  },
  illustrationCard: {
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
    borderWidth: 1.5,
    // Shadow for subtle depth
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  illustrationInner: {
    width: 168,
    height: 168,
    borderRadius: 84,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumBadge: {
    borderRadius: radii.full,
    paddingHorizontal: 14,
    paddingVertical: 5,
    marginBottom: 14,
  },
  stepNum: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 4,
  },
  slideTitle: {
    fontFamily: fonts.display700,
    fontSize: 26,
    color: colors.ink,
    textAlign: 'center',
    letterSpacing: -0.5,
    marginBottom: 14,
    lineHeight: 32,
  },
  slideDesc: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink2,
    textAlign: 'center',
    lineHeight: 24,
    maxWidth: 300,
  },
  bottomPanel: {
    paddingHorizontal: 20,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: 'center',
    gap: 14,
  },
  dots: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.borderDark,
  },
  ctaBtn: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radii.lg,
    paddingVertical: 16,
  },
  ctaBtnText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 16,
    color: '#fff',
    letterSpacing: 0.2,
  },
  progressText: {
    fontFamily: fonts.data,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.ink3,
    textTransform: 'uppercase',
  },
  uploadLink: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink3,
    textDecorationLine: 'underline',
  },
});
