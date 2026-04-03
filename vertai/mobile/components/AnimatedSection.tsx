import { useEffect } from 'react';
import { ViewProps } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withDelay,
  withTiming,
  Easing,
} from 'react-native-reanimated';

interface AnimatedSectionProps extends ViewProps {
  /** Delay before animation starts (ms) */
  delay?: number;
  /** Set to true to trigger the entrance animation */
  animate: boolean;
  children: React.ReactNode;
}

export default function AnimatedSection({
  delay = 0,
  animate,
  children,
  style,
  ...rest
}: AnimatedSectionProps) {
  const opacity = useSharedValue(0);
  const translateY = useSharedValue(24);

  useEffect(() => {
    if (animate) {
      opacity.value = withDelay(
        delay,
        withTiming(1, { duration: 500, easing: Easing.out(Easing.quad) })
      );
      translateY.value = withDelay(
        delay,
        withTiming(0, { duration: 500, easing: Easing.out(Easing.quad) })
      );
    } else {
      opacity.value = 0;
      translateY.value = 24;
    }
  }, [animate, delay]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateY: translateY.value }],
  }));

  return (
    <Animated.View style={[animatedStyle, style]} {...rest}>
      {children}
    </Animated.View>
  );
}
