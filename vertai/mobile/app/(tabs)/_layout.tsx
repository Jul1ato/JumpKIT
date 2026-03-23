import React, { useState, createContext, useContext } from 'react';
import { Tabs, useRouter } from 'expo-router';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import Svg, { Path, Polyline, Line, Circle, Rect } from 'react-native-svg';
import { colors, fonts } from '@/constants/theme';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import ChatModal from '@/components/ChatModal';
import RecordInstructionsModal from '@/components/RecordInstructionsModal';
import { useSubscription } from '@/contexts/SubscriptionContext';
import { CoachAnalysisProvider, useCoachAnalysis } from '@/contexts/CoachAnalysisContext';

// Context so child screens can open the chat modal
export const ChatContext = createContext<{ openChat: () => void }>({ openChat: () => {} });

// ---------- Icons ----------

function HomeIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <Polyline points="9 22 9 12 15 12 15 22" />
    </Svg>
  );
}

function TrainIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" fill="none" />
    </Svg>
  );
}

function ProgressIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Polyline points="23 6 13.5 15.5 8.5 10.5 1 18" />
      <Polyline points="17 6 23 6 23 12" />
    </Svg>
  );
}

function SettingsIcon({ color }: { color: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <Circle cx={12} cy={12} r={3} />
      <Path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </Svg>
  );
}

export function CoachIcon({ color, size = 24 }: { color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      {/* Speech bubble */}
      <Path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      {/* Bolt / spark inside — represents AI */}
      <Path d="M13 6l-3 5h4l-3 5" stroke={color} strokeWidth={2} fill="none" />
    </Svg>
  );
}

// ---------- Custom Tab Bar ----------

const TAB_ICONS: Record<string, React.FC<{ color: string }>> = {
  index: HomeIcon,
  train: TrainIcon,
  progress: ProgressIcon,
  settings: SettingsIcon,
};

function CustomTabBar({ state, descriptors, navigation }: BottomTabBarProps & { isPro?: boolean }) {
  const router = useRouter();
  const { isPro, presentPaywall } = useSubscription();
  const { startAnalysis } = useCoachAnalysis();
  // Split tabs: left pair, center FAB, right pair
  const leftTabs = state.routes.filter((r) => r.name === 'index' || r.name === 'train');
  const rightTabs = state.routes.filter((r) => r.name === 'progress' || r.name === 'settings');
  const coachRoute = state.routes.find((r) => r.name === 'coach');
  const coachIndex = state.routes.findIndex((r) => r.name === 'coach');
  const isCoachFocused = state.index === coachIndex;

  const renderTab = (route: typeof state.routes[0]) => {
    const globalIndex = state.routes.indexOf(route);
    const { options } = descriptors[route.key];
    const isFocused = state.index === globalIndex;
    const color = isFocused ? colors.apex : colors.ink3;
    const IconComponent = TAB_ICONS[route.name];

    return (
      <Pressable
        key={route.key}
        style={styles.tabItem}
        onPress={() => {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        }}
      >
        <View style={styles.tabIconWrap}>
          {IconComponent && <IconComponent color={color} />}
          {isFocused && <View style={styles.activeDot} />}
        </View>
        <Text style={[styles.tabLabel, { color }]}>
          {options.title ?? route.name}
        </Text>
      </Pressable>
    );
  };

  return (
    <View style={styles.tabBarContainer}>
      {/* Center FAB — AI Coach */}
      {coachRoute && (
        <View style={styles.fabWrapper}>
          <View style={styles.fabRing}>
            <Pressable
              style={[styles.fab, isCoachFocused && styles.fabActive]}
              onPress={() => {
                startAnalysis();
              }}
            >
              <CoachIcon color="#FFFFFF" size={22} />
            </Pressable>
          </View>
          <Text style={[styles.fabLabel, isCoachFocused && styles.fabLabelActive]}>Coach</Text>
        </View>
      )}

      {/* Tab bar */}
      <View style={styles.tabBar}>
        <View style={styles.tabGroup}>
          {leftTabs.map(renderTab)}
        </View>
        {/* Spacer for center FAB */}
        <View style={styles.fabSpacer} />
        <View style={styles.tabGroup}>
          {rightTabs.map(renderTab)}
        </View>
      </View>
    </View>
  );
}

// ---------- Tab Layout ----------

function TabLayoutInner() {
  const { showInstructions, handleInstructionsDone } = useCoachAnalysis();

  return (
    <>
      <Tabs
        tabBar={(props) => <CustomTabBar {...props} />}
        screenOptions={{ headerShown: false }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="train" options={{ title: 'Train' }} />
        <Tabs.Screen name="progress" options={{ title: 'Progress' }} />
        <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
        <Tabs.Screen name="coach" options={{ title: 'AI Coach' }} />
      </Tabs>
      <RecordInstructionsModal visible={showInstructions} onDone={handleInstructionsDone} />
    </>
  );
}

export default function TabLayout() {
  const [chatVisible, setChatVisible] = useState(false);

  return (
    <ChatContext.Provider value={{ openChat: () => setChatVisible(true) }}>
      <CoachAnalysisProvider>
        <TabLayoutInner />
      </CoachAnalysisProvider>
      <ChatModal visible={chatVisible} onClose={() => setChatVisible(false)} />
    </ChatContext.Provider>
  );
}

// ---------- Styles ----------

const FAB_SIZE = 52;

const styles = StyleSheet.create({
  tabBarContainer: {
    position: 'relative',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    paddingBottom: 28,
    height: 78,
  },
  tabGroup: {
    flex: 1,
    flexDirection: 'row',
  },
  fabSpacer: {
    width: 72,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabIconWrap: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 30,
  },
  activeDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.apex,
  },
  tabLabel: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginTop: 2,
  },
  fabWrapper: {
    position: 'absolute',
    alignSelf: 'center',
    left: '50%',
    marginLeft: -36,
    top: -22,
    zIndex: 10,
    alignItems: 'center',
    width: 72,
  },
  fabRing: {
    width: FAB_SIZE + 8,
    height: FAB_SIZE + 8,
    borderRadius: (FAB_SIZE + 8) / 2,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fab: {
    width: FAB_SIZE,
    height: FAB_SIZE,
    borderRadius: FAB_SIZE / 2,
    backgroundColor: colors.ink,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 8,
    elevation: 8,
  },
  fabActive: {
    backgroundColor: colors.apex,
  },
  fabLabel: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 2,
    textTransform: 'uppercase',
    color: colors.ink3,
    marginTop: 2,
  },
  fabLabelActive: {
    color: colors.apex,
  },
});
