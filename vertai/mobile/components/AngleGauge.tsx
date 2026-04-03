import { useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import Animated, {
  useSharedValue,
  useAnimatedProps,
  withDelay,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { colors, fonts } from '@/constants/theme';

const AnimatedPath = Animated.createAnimatedComponent(Path);

interface AngleGaugeProps {
  /** Current measured value */
  current: number;
  /** Optimal range lower bound */
  optimalMin: number;
  /** Optimal range upper bound */
  optimalMax: number;
  /** Maximum value on the gauge scale */
  maxValue: number;
  /** Width/height of the gauge */
  size?: number;
  /** Animation delay (ms) */
  delay?: number;
  /** Whether the metric is in optimal range */
  isOptimal: boolean;
}

function describeArc(
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  endAngle: number,
): string {
  const start = polarToCartesian(cx, cy, radius, endAngle);
  const end = polarToCartesian(cx, cy, radius, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

function polarToCartesian(cx: number, cy: number, r: number, angle: number) {
  const rad = ((angle - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export default function AngleGauge({
  current,
  optimalMin,
  optimalMax,
  maxValue,
  size = 56,
  delay = 0,
  isOptimal,
}: AngleGaugeProps) {
  const progress = useSharedValue(0);
  const cx = size / 2;
  const cy = size / 2;
  const radius = size / 2 - 5;

  // Arc spans 180 degrees (semicircle from left to right)
  const arcStart = -180;
  const arcEnd = 0;
  const arcRange = arcEnd - arcStart; // 180

  useEffect(() => {
    progress.value = withDelay(
      delay,
      withTiming(Math.min(current / maxValue, 1), {
        duration: 800,
        easing: Easing.out(Easing.quad),
      })
    );
  }, [current, maxValue, delay]);

  // Optimal zone arc (static)
  const optMinAngle = arcStart + (optimalMin / maxValue) * arcRange;
  const optMaxAngle = arcStart + (Math.min(optimalMax, maxValue) / maxValue) * arcRange;
  const optimalArc = describeArc(cx, cy, radius, optMinAngle, optMaxAngle);

  // Background track
  const trackArc = describeArc(cx, cy, radius, arcStart, arcEnd);

  // Value arc (animated)
  const animatedProps = useAnimatedProps(() => {
    const endAngle = arcStart + progress.value * arcRange;
    // Clamp to avoid zero-length arc
    const clamped = Math.max(endAngle, arcStart + 1);
    const start = polarToCartesian(cx, cy, radius, clamped);
    const end = polarToCartesian(cx, cy, radius, arcStart);
    const largeArc = clamped - arcStart > 180 ? 1 : 0;
    return {
      d: `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 0 ${end.x} ${end.y}`,
    };
  });

  const valueColor = isOptimal ? colors.gain : colors.apex;

  return (
    <View style={[styles.container, { width: size, height: size / 2 + 18 }]}>
      <Svg width={size} height={size / 2 + 4} viewBox={`0 0 ${size} ${size / 2 + 4}`}>
        {/* Background track */}
        <Path d={trackArc} fill="none" stroke={colors.border} strokeWidth={4} strokeLinecap="round" />
        {/* Optimal zone */}
        <Path d={optimalArc} fill="none" stroke={colors.gainLight} strokeWidth={6} strokeLinecap="round" opacity={0.7} />
        {/* Current value */}
        <AnimatedPath
          animatedProps={animatedProps}
          fill="none"
          stroke={valueColor}
          strokeWidth={4}
          strokeLinecap="round"
        />
      </Svg>
      <Text style={[styles.value, { color: valueColor }]}>
        {Math.round(current)}°
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  value: {
    fontFamily: fonts.data,
    fontSize: 14,
    marginTop: -2,
  },
});
