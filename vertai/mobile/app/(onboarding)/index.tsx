import React, { useState, useEffect, useRef, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Image,
  Alert,
  Animated,
  Easing,
  Linking,
  ActivityIndicator,
} from "react-native";
import { useRouter, useFocusEffect } from "expo-router";
import * as Haptics from "expo-haptics";
import * as Notifications from "expo-notifications";
import { colors, fonts, spacing, radii } from "../../constants/theme";
import StepContainer from "../../components/onboarding/StepContainer";
import SelectionCard from "../../components/onboarding/SelectionCard";
import ChipSelect from "../../components/onboarding/ChipSelect";
import RulerSlider from "../../components/onboarding/RulerSlider";
import TimelineSlider from "../../components/onboarding/TimelineSlider";
import ScrollPicker from "../../components/onboarding/ScrollPicker";
import {
  onboardUser,
  fetchProgram,
  startProgramGeneration,
  pollProgramJob,
  getProgramJobStatus,
  registerPushToken,
  type ProgramJob,
  type Program,
} from "../../services/api";
import {
  scheduleWorkoutReminders,
  scheduleInactivityReminder,
} from "../../services/notifications";
import {
  setOnboardingComplete,
  saveProfile,
  saveUserId,
  saveProgramId,
  saveProgramData,
  savePendingJobId,
  getPendingJobId,
  clearPendingJobId,
  saveOnboardingDraft,
  getOnboardingDraft,
  clearOnboardingDraft,
  savePushToken,
} from "../../services/storage";
import { useAuth } from "../../contexts/AuthContext";
import { useSubscription, PRO_ENTITLEMENT } from "../../contexts/SubscriptionContext";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Circle,
  Defs,
  Stop,
  LinearGradient as SvgLinearGradient,
  ClipPath,
  Line,
  Path,
  Polygon,
  Polyline,
  Rect,
  Ellipse,
} from "react-native-svg";
import RevenueCatUI from "react-native-purchases-ui";
import { Ionicons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import type { AthleteProfile } from "../../services/types";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const TOTAL_STEPS = 33;
const DAY_LABELS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const DAY_LABELS_FULL = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

/* ─── Welcome slide data ─── */
const WELCOME_SLIDES = [
  {
    titleParts: ["Train Smarter.\n", "Jump Higher."] as const,
    titleAccent: colors.apex,
    subtitle: "AI-powered vertical jump training.",
    cta: "Get Started",
  },
  {
    titleParts: ["One Video.\n", "Full Analysis."] as const,
    titleAccent: colors.signal,
    subtitle: "Record your jump and get instant biomechanical analysis.",
    cta: "See How It Works",
  },
  {
    titleParts: ["Your Program.\n", "Built by AI."] as const,
    titleAccent: colors.apex,
    subtitle: "Personalized to your body, sport, and goals.",
    cta: "Build My Program",
  },
];

const EQUIPMENT_OPTIONS = [
  { value: "barbell_rack", label: "Barbell & Rack" },
  { value: "dumbbells", label: "Dumbbells" },
  { value: "plyo_box", label: "Plyo Box" },
  { value: "bands", label: "Bands" },
  { value: "kettlebells", label: "Kettlebells" },
  { value: "open_space", label: "Open Space" },
];

const DURATION_OPTIONS = [
  { value: 30, label: "30 min", description: "Quick session" },
  { value: 45, label: "45 min", description: "Standard session", recommended: true },
  { value: 60, label: "60 min", description: "Full session" },
  { value: 90, label: "90 min", description: "Extended session" },
];

const SPORT_OPTIONS = [
  "Basketball",
  "Volleyball",
  "Track & Field",
  "Football",
  "Soccer",
  "General Fitness",
];


const MOTIVATION_OPTIONS = [
  { value: "dunk", label: "Dunk a basketball", description: "Program prioritizes max single-effort power." },
  { value: "game_performance", label: "Jump higher in games", description: "Sport-specific power with conditioning." },
  { value: "contest", label: "Win a vertical jump contest", description: "Peak performance for a target date." },
  { value: "athleticism", label: "General athleticism", description: "Balanced power, speed, and explosiveness." },
  { value: "comeback", label: "Come back from injury", description: "Progressive loading with safety guardrails." },
];

const TRAINING_DURATION_OPTIONS = [
  { value: "less_3mo", label: "Just getting started", description: "Less than 3 months of structured training." },
  { value: "3_6mo", label: "A few months", description: "3-6 months of consistent training." },
  { value: "1_2yr", label: "1-2 years", description: "Built a solid foundation." },
  { value: "3yr_plus", label: "3+ years", description: "Extensive training background." },
];

const POSITION_OPTIONS: Record<string, { value: string; label: string }[]> = {
  "Basketball": [
    { value: "guard", label: "Guard" },
    { value: "wing_forward", label: "Wing / Forward" },
    { value: "center", label: "Center" },
    { value: "multiple", label: "Multiple" },
  ],
  "Volleyball": [
    { value: "outside_hitter", label: "Outside Hitter" },
    { value: "middle_blocker", label: "Middle Blocker" },
    { value: "setter", label: "Setter" },
    { value: "libero", label: "Libero" },
    { value: "opposite", label: "Opposite" },
  ],
  "Football": [
    { value: "wide_receiver", label: "Wide Receiver" },
    { value: "db_safety", label: "DB / Safety" },
    { value: "linebacker", label: "Linebacker" },
    { value: "running_back", label: "Running Back" },
    { value: "other", label: "Other" },
  ],
  "Track & Field": [
    { value: "high_jump", label: "High Jump" },
    { value: "long_jump", label: "Long Jump" },
    { value: "triple_jump", label: "Triple Jump" },
    { value: "sprints", label: "Sprints" },
    { value: "other", label: "Other" },
  ],
  "Soccer": [
    { value: "goalkeeper", label: "Goalkeeper" },
    { value: "attacker", label: "Attacker" },
    { value: "midfielder", label: "Midfielder" },
    { value: "defender", label: "Defender" },
  ],
};

const COMPETITIVE_LEVEL_OPTIONS = [
  { value: "recreational", label: "Recreational / Pickup", description: "No formal season. Training year-round." },
  { value: "high_school", label: "High School", description: "Structured season with school team." },
  { value: "college", label: "College / University", description: "Competitive collegiate athletics." },
  { value: "pro", label: "Semi-Pro / Pro", description: "High-level competitive athlete." },
  { value: "none", label: "I don't compete", description: "Training purely for personal goals." },
];

const FITNESS_LEVEL_OPTIONS = [
  { value: "recreational", label: "Just starting out", description: "New to structured training. Building a foundation." },
  { value: "high_school", label: "Casually active", description: "Work out sometimes but no consistent routine." },
  { value: "college", label: "Consistently training", description: "Regular routine for 6+ months." },
  { value: "pro", label: "Advanced / Athlete", description: "Years of serious training under my belt." },
];

const GOAL_TIMELINE_OPTIONS = [
  { value: "0.2", verticalGain: "0.2", months: "48+", description: "Minimal load. Great for maintaining while focusing on other goals.", trainingDays: "1-2 days/week" },
  { value: "0.3", verticalGain: "0.3", months: "36", description: "Sustainable, steady progression. Ideal for long-term development.", trainingDays: "2-3 days/week" },
  { value: "0.4", verticalGain: "0.4", months: "24", description: "Easy pace with consistent, gradual improvement over time.", trainingDays: "2-3 days/week" },
  { value: "0.5", verticalGain: "0.5", months: "18", description: "Gradual progression with plenty of room for recovery.", trainingDays: "3 days/week" },
  { value: "0.6", verticalGain: "0.6", months: "15", description: "Moderate pace. Good balance of progress and sustainability.", trainingDays: "3-4 days/week" },
  { value: "0.8", verticalGain: "0.8", months: "12", description: "This is the most balanced pace, motivating and ideal for most cases.", trainingDays: "3-4 days/week" },
  { value: "1.0", verticalGain: "1.0", months: "9", description: "Ambitious but achievable. Requires solid consistency.", trainingDays: "4 days/week" },
  { value: "1.2", verticalGain: "1.2", months: "7", description: "Fast-tracked gains. Requires consistent effort and discipline.", trainingDays: "4-5 days/week" },
  { value: "1.5", verticalGain: "1.5", months: "5", description: "Aggressive progression. High training volume needed.", trainingDays: "5 days/week" },
  { value: "1.8", verticalGain: "1.8", months: "4", description: "Very aggressive pace. Demands peak discipline and recovery.", trainingDays: "5-6 days/week" },
  { value: "2.0", verticalGain: "2.0", months: "3", description: "Maximum intensity. Full commitment required.", trainingDays: "6 days/week" },
];

const BARRIER_OPTIONS = [
  { value: "no_plan", label: "No structured plan" },
  { value: "consistency", label: "Lack of consistency" },
  { value: "plateaued", label: "Plateaued / stuck" },
  { value: "injury_concerns", label: "Injury concerns" },
  { value: "no_time", label: "Not enough time" },
];

const ENVIRONMENT_OPTIONS = [
  { value: "full_gym", label: "Full gym" },
  { value: "home_gym", label: "Home gym" },
  { value: "court_field", label: "Court / Field" },
  { value: "varies", label: "Varies" },
];

const FOCUS_OPTIONS = [
  { value: "max_vertical", label: "Max vertical height", description: "Pure power and explosiveness above all." },
  { value: "explosiveness", label: "Overall explosiveness", description: "Speed, quickness, and reactive power." },
  { value: "strength", label: "Strength foundation", description: "Build raw strength to unlock future gains." },
  { value: "balanced", label: "Balanced program", description: "Equal focus on all athletic qualities." },
];

const COMMITMENT_OPTIONS = [
  { value: "all_in", label: "All in", description: "I'll follow the program exactly as prescribed." },
  { value: "serious", label: "Serious", description: "I'll train consistently but life happens." },
  { value: "exploring", label: "Exploring", description: "I want to see what's possible before going hard." },
];

const REFERRAL_OPTIONS = [
  { value: "instagram", label: "Instagram" },
  { value: "tiktok", label: "TikTok" },
  { value: "youtube", label: "YouTube" },
  { value: "friend", label: "Friend / Word of Mouth" },
  { value: "google", label: "Google Search" },
  { value: "other", label: "Other" },
];

const PLYO_EXPERIENCE_OPTIONS = [
  { value: "none", label: "None", description: "I haven't done jump-specific training." },
  { value: "beginner", label: "Beginner", description: "Some box jumps or basic plyos." },
  { value: "intermediate", label: "Intermediate", description: "Regular plyometric sessions for 3+ months." },
  { value: "advanced", label: "Advanced", description: "Shock-method / depth jumps experience." },
];

const PAST_PROGRAM_OPTIONS = [
  { value: "vert_shock", label: "Vert Shock" },
  { value: "air_alert", label: "Air Alert" },
  { value: "generic_strength", label: "Generic strength program" },
  { value: "personal_trainer", label: "Personal trainer" },
  { value: "free_youtube", label: "Free YouTube workouts" },
  { value: "nothing_yet", label: "Nothing yet" },
];

const SLEEP_QUALITY_OPTIONS = [
  { value: "poor", label: "Poor", description: "Restless, frequent waking, wake up tired." },
  { value: "ok", label: "OK", description: "Decent most nights, occasionally restless." },
  { value: "good", label: "Good", description: "Consistent and feel refreshed." },
  { value: "great", label: "Great", description: "Deep, restorative, rare disruption." },
];

const NUTRITION_OPTIONS = [
  { value: "no_attention", label: "Don't pay much attention", description: "Eat what's available." },
  { value: "whole_foods", label: "Mostly whole foods", description: "Eat clean but don't track." },
  { value: "track_protein", label: "Track protein intake", description: "Hit a protein target most days." },
  { value: "track_macros", label: "Track all macros", description: "Log calories and macros consistently." },
];

const COACHING_STYLE_OPTIONS = [
  { value: "drill_sergeant", label: "Drill sergeant", description: "Push me hard, direct commands." },
  { value: "mentor", label: "Mentor", description: "Encouraging, talk me through it." },
  { value: "scientist", label: "Scientist", description: "Explain the biomechanics behind each lift." },
  { value: "casual", label: "Casual", description: "Low-pressure, conversational." },
];

const TRAINING_TIME_OPTIONS = [
  { value: "early_morning", label: "Early morning" },
  { value: "midday", label: "Midday" },
  { value: "afternoon", label: "Afternoon" },
  { value: "evening", label: "Evening" },
];

const RECOVERY_HABIT_OPTIONS = [
  { value: "stretching", label: "Stretching" },
  { value: "foam_rolling", label: "Foam rolling" },
  { value: "ice_baths", label: "Ice baths" },
  { value: "sauna", label: "Sauna" },
  { value: "massage", label: "Massage" },
  { value: "none", label: "None of these" },
];

const GENERATING_STEPS = [
  "AI coach reviewing your profile",
  "Designing Accumulation Phase",
  "Designing Intensification Phase",
  "Designing Realization Phase",
  "Adding final coaching touches",
];

// Birthday picker data
const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];
const DAYS = Array.from({ length: 31 }, (_, i) => String(i + 1));
const currentYear = new Date().getFullYear();
const YEARS = Array.from({ length: 60 }, (_, i) => String(currentYear - 10 - i));

/* ═══════════════════════════════════════════
   SVG Icon Components
   ═══════════════════════════════════════════ */

function MaleIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={5} r={3} stroke={color} strokeWidth={2} />
      <Line x1={12} y1={8} x2={12} y2={20} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={12} y1={17} x2={8} y2={13} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={12} y1={17} x2={16} y2={13} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function FemaleIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={5} r={3} stroke={color} strokeWidth={2} />
      <Line x1={12} y1={8} x2={12} y2={20} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={9} y1={14} x2={15} y2={14} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function OtherIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={4} stroke={color} strokeWidth={2} />
      <Line x1={12} y1={2} x2={12} y2={8} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={12} y1={16} x2={12} y2={22} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={6} y1={6} x2={9} y2={9} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={15} y1={15} x2={18} y2={18} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function BeginnerIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M12 22c4-2 8-6 8-12a8 8 0 0 0-16 0c0 6 4 10 8 12z" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={12} cy={10} r={3} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

function IntermediateIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function AdvancedIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2L2 7l10 5 10-5-10-5z" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M2 17l10 5 10-5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M2 12l10 5 10-5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function BasketballIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={1.8} />
      <Path d="M2 12h20" stroke={color} strokeWidth={1.8} />
      <Path d="M12 2v20" stroke={color} strokeWidth={1.8} />
      <Path d="M5.6 5.6c3.6 1.4 5 5 5.4 6.4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M18.4 18.4c-3.6-1.4-5-5-5.4-6.4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M5.6 18.4c3.6-1.4 5-5 5.4-6.4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M18.4 5.6c-3.6 1.4-5 5-5.4 6.4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function VolleyballIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={1.8} />
      <Path d="M12 2c-1.5 4-1.5 8 0 10s1.5 6 0 10" stroke={color} strokeWidth={1.8} />
      <Path d="M2.5 8.5c4 1 8 .5 10-1s6-1 9.5 0" stroke={color} strokeWidth={1.8} />
      <Path d="M2.5 15.5c4-1 8-.5 10 1s6 1 9.5 0" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

function TrackIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Runner head */}
      <Circle cx={15} cy={4} r={2.5} stroke={color} strokeWidth={1.8} />
      {/* Torso */}
      <Path d="M14 7l-2 5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      {/* Front arm */}
      <Path d="M12 9l-4 1.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      {/* Back arm */}
      <Path d="M13 8.5l2.5 3" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      {/* Front leg - extended stride */}
      <Path d="M12 12l-4 5-2 3" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      {/* Back leg - push off */}
      <Path d="M12 12l3 4 3 2" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function FootballIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* American football shape */}
      <Ellipse cx={12} cy={12} rx={10} ry={6} stroke={color} strokeWidth={1.8} />
      {/* Laces */}
      <Path d="M10 12h4" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M11 9.5v1" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M13 9.5v1" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M11 13.5v1" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M13 13.5v1" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      {/* Seam line */}
      <Path d="M12 6v12" stroke={color} strokeWidth={1.2} strokeLinecap="round" strokeDasharray="2 2" />
    </Svg>
  );
}

function SoccerIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={1.8} />
      {/* Pentagon in center */}
      <Path d="M12 7l4.5 3.3-1.7 5.2h-5.6L7.5 10.3z" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      {/* Lines from pentagon to edge */}
      <Path d="M12 7V2.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M16.5 10.3l4-1" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M7.5 10.3l-4-1" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M14.8 15.5l2 3.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      <Path d="M9.2 15.5l-2 3.5" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

function FitnessIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Dumbbell / fitness icon */}
      <Path d="M6.5 6.5L17.5 17.5" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M3 10l3.5-3.5" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M14 21l3.5-3.5" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M1 12l2-2" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M12 23l2-2" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M21 14l-3.5 3.5" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M10 3L6.5 6.5" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M23 12l-2 2" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      <Path d="M12 1l-2 2" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
    </Svg>
  );
}

/* ─── New icons for expanded onboarding ─── */

function TrophyIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M8 21h8" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M12 17v4" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M6 3h12v5a6 6 0 0 1-12 0V3z" stroke={color} strokeWidth={2} />
      <Path d="M6 5H4a2 2 0 0 0-2 2v1a3 3 0 0 0 3 3h1" stroke={color} strokeWidth={2} />
      <Path d="M18 5h2a2 2 0 0 1 2 2v1a3 3 0 0 1-3 3h-1" stroke={color} strokeWidth={2} />
    </Svg>
  );
}

function TargetIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={2} />
      <Circle cx={12} cy={12} r={6} stroke={color} strokeWidth={2} />
      <Circle cx={12} cy={12} r={2} fill={color} />
    </Svg>
  );
}

function ComebackIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M9 14l-4 4 4 4" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M5 18h10a4 4 0 0 0 0-8h-1" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 2v4" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M15.5 3.5L14 5" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M8.5 3.5L10 5" stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function GameIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2L2 7l10 5 10-5-10-5z" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 22V12" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M8 16l4 4 4-4" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function HomeGymIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V9z" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M9 22V12h6v10" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function GymIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x={2} y={10} width={3} height={4} rx={1} stroke={color} strokeWidth={2} />
      <Rect x={19} y={10} width={3} height={4} rx={1} stroke={color} strokeWidth={2} />
      <Path d="M5 12h14" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Rect x={5} y={8} width={3} height={8} rx={1} stroke={color} strokeWidth={2} />
      <Rect x={16} y={8} width={3} height={8} rx={1} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

function FieldIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x={2} y={4} width={20} height={16} rx={2} stroke={color} strokeWidth={2} />
      <Line x1={12} y1={4} x2={12} y2={20} stroke={color} strokeWidth={2} />
      <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

function MapPinIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7z" stroke={color} strokeWidth={2} />
      <Circle cx={12} cy={9} r={2.5} stroke={color} strokeWidth={2} />
    </Svg>
  );
}

function BarbellIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Bar */}
      <Line x1={1} y1={12} x2={23} y2={12} stroke={color} strokeWidth={2} strokeLinecap="round" />
      {/* Left plates */}
      <Rect x={3} y={7} width={2.5} height={10} rx={1} stroke={color} strokeWidth={1.6} />
      <Rect x={6.5} y={8.5} width={2} height={7} rx={0.8} stroke={color} strokeWidth={1.6} />
      {/* Right plates */}
      <Rect x={18.5} y={7} width={2.5} height={10} rx={1} stroke={color} strokeWidth={1.6} />
      <Rect x={15.5} y={8.5} width={2} height={7} rx={0.8} stroke={color} strokeWidth={1.6} />
      {/* Collars */}
      <Line x1={9.5} y1={10} x2={9.5} y2={14} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Line x1={14.5} y1={10} x2={14.5} y2={14} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

function DumbbellIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Handle */}
      <Line x1={8} y1={12} x2={16} y2={12} stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      {/* Left weight */}
      <Rect x={2} y={7} width={4} height={10} rx={1.5} stroke={color} strokeWidth={1.8} />
      {/* Right weight */}
      <Rect x={18} y={7} width={4} height={10} rx={1.5} stroke={color} strokeWidth={1.8} />
      {/* Left inner */}
      <Rect x={6} y={9} width={2} height={6} rx={1} stroke={color} strokeWidth={1.6} />
      {/* Right inner */}
      <Rect x={16} y={9} width={2} height={6} rx={1} stroke={color} strokeWidth={1.6} />
    </Svg>
  );
}

function PlyoBoxIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* 3D box - front face */}
      <Path d="M3 10v10h14V10" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
      {/* Top face (3D perspective) */}
      <Path d="M3 10l4-4h14l-4 4" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
      {/* Right face */}
      <Path d="M17 10l4-4v10l-4 4" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
      {/* Arrow up on front */}
      <Path d="M10 18v-5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Path d="M7.5 15.5L10 13l2.5 2.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function BandsIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Band loop stretched */}
      <Path d="M6 4c-2 0-3 1-3 3v10c0 2 1 3 3 3" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      <Path d="M18 4c2 0 3 1 3 3v10c0 2-1 3-3 3" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      {/* Top stretched section */}
      <Path d="M6 4h12" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      {/* Bottom stretched section */}
      <Path d="M6 20h12" stroke={color} strokeWidth={2.5} strokeLinecap="round" />
      {/* Tension lines */}
      <Path d="M8 8h8" stroke={color} strokeWidth={1.2} strokeLinecap="round" strokeDasharray="2 3" />
      <Path d="M8 12h8" stroke={color} strokeWidth={1.2} strokeLinecap="round" strokeDasharray="2 3" />
      <Path d="M8 16h8" stroke={color} strokeWidth={1.2} strokeLinecap="round" strokeDasharray="2 3" />
    </Svg>
  );
}

function KettlebellIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Handle */}
      <Path d="M9 3c0-1 1-2 3-2s3 1 3 2v3h-6V3z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
      {/* Handle hole */}
      <Path d="M10 2.5c0 1 .8 2 2 2s2-1 2-2" stroke={color} strokeWidth={1.2} strokeLinecap="round" />
      {/* Body - bell shape */}
      <Path d="M7 6c-2 2-3 4.5-3 7.5C4 18 7.5 22 12 22s8-4 8-8.5c0-3-1-5.5-3-7.5H7z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
      {/* Base line */}
      <Path d="M8 19h8" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

function OpenSpaceIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Ground/horizon */}
      <Path d="M2 18h20" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
      {/* Perspective lines for open field */}
      <Path d="M2 18L10 8" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M22 18L14 8" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
      {/* Far edge */}
      <Path d="M10 8h4" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
      {/* Center mark */}
      <Circle cx={12} cy={14} r={2} stroke={color} strokeWidth={1.6} />
      {/* Sun/sky element */}
      <Circle cx={18} cy={5} r={2} stroke={color} strokeWidth={1.4} />
      <Path d="M18 2v-.5" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M20.5 5h.5" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
      <Path d="M15.5 5h-.5" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

function ShieldIcon({ color = colors.signal }: { color?: string }) {
  return (
    <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
      <Path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function BoltIcon({ color = colors.apex, size = 28 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function CheckIcon({ color = colors.gain, size = 24 }: { color?: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Polyline points="20 6 9 17 4 12" stroke={color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function NoPlanIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Rect x={4} y={3} width={16} height={18} rx={2} stroke={color} strokeWidth={2} />
      <Line x1={9} y1={8} x2={17} y2={8} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={9} y1={12} x2={15} y2={12} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={9} y1={16} x2={13} y2={16} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function ConsistencyIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={2} />
      <Path d="M12 6v6l4 2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Line x1={4} y1={4} x2={20} y2={20} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function PlateauIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Polyline points="3 17 8 12 12 12 21 12" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M17 8l4 4-4 4" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function InjuryIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M12 22c4-2 8-6 8-12a8 8 0 0 0-16 0c0 6 4 10 8 12z" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Line x1={12} y1={8} x2={12} y2={13} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={12} cy={16} r={0.5} fill={color} stroke={color} strokeWidth={1} />
    </Svg>
  );
}

// ─── Injury chip icons ───
function KneeIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Upper leg */}
      <Path d="M10 2c.5 3 1 5 2 7" stroke={color} strokeWidth={2} strokeLinecap="round" />
      {/* Kneecap */}
      <Path d="M9.5 9.5a3.5 3.5 0 0 0 5 0" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Circle cx={12} cy={11} r={2.5} stroke={color} strokeWidth={1.8} />
      {/* Lower leg */}
      <Path d="M12 13.5c-.5 2-1.5 5-2 8.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
      {/* Pain indicator */}
      <Path d="M17 9l1.5-1.5M18 12h2" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

function AnkleIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Lower leg/shin */}
      <Path d="M11 2c0 3-.5 6-1 9" stroke={color} strokeWidth={2} strokeLinecap="round" />
      {/* Ankle bone bump */}
      <Circle cx={10} cy={13} r={2} stroke={color} strokeWidth={1.8} />
      {/* Heel */}
      <Path d="M8 15c-1 1.5-1.5 3-1 4.5c.5 1.5 2 2.5 3.5 2.5" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {/* Foot */}
      <Path d="M10.5 22h7c1.5 0 2.5-1 2.5-2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      {/* Pain indicator */}
      <Path d="M5 11l-1.5-1M4 14h-2" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

function BackIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Spine curve */}
      <Path d="M12 2c-1 3-2 5-2 8s1 5 2 8c.3 1 .5 2.5 0 4" stroke={color} strokeWidth={2} strokeLinecap="round" />
      {/* Vertebrae markers */}
      <Line x1={10} y1={5} x2={14} y2={5} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Line x1={9.5} y1={8} x2={13.5} y2={8} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Line x1={10} y1={11} x2={14} y2={11} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Line x1={10.5} y1={14} x2={14.5} y2={14} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Line x1={11} y1={17} x2={15} y2={17} stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      {/* Pain zone (lower back) */}
      <Path d="M17 13l1.5-.5M17.5 16l1.5.5" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

function ShinIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Tibia bone (front of shin) */}
      <Path d="M10 3c-.3 3-.8 6-1 9c-.2 3 0 6 .5 9" stroke={color} strokeWidth={2} strokeLinecap="round" />
      {/* Fibula (back of shin) */}
      <Path d="M14 4c.2 2.5.3 5 .2 7.5c-.1 2.5-.5 5-1 7.5" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      {/* Pain zigzag on shin front */}
      <Path d="M5 8l2 1.5L5 11l2 1.5L5 14" stroke={color} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function AchillesIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Calf muscle */}
      <Path d="M8 2c-.5 2 0 4 1 6s1.5 4 1.5 6" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M16 2c.5 2 0 4-1 6s-1.5 4-1.5 6" stroke={color} strokeWidth={2} strokeLinecap="round" />
      {/* Achilles tendon */}
      <Path d="M10.5 14c.3 2 .8 4 1 6c.1 1 0 2-.5 2.5" stroke={color} strokeWidth={2.2} strokeLinecap="round" />
      <Path d="M13.5 14c-.3 2-.8 4-1 6" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      {/* Pain indicator at tendon */}
      <Path d="M17 16l2-.5M17 19l2 .5" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
    </Svg>
  );
}

function HipIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Pelvis outline */}
      <Path d="M4 6c1-2 4-3 8-3s7 1 8 3" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M4 6c-.5 3 0 5 1.5 7" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M20 6c.5 3 0 5-1.5 7" stroke={color} strokeWidth={2} strokeLinecap="round" />
      {/* Hip sockets */}
      <Circle cx={8} cy={13} r={2.5} stroke={color} strokeWidth={1.8} />
      <Circle cx={16} cy={13} r={2.5} stroke={color} strokeWidth={1.8} />
      {/* Sacrum center */}
      <Path d="M12 4v6" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      {/* Upper legs */}
      <Path d="M8 15.5l-1 6.5M16 15.5l1 6.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function ShoulderIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Neck */}
      <Path d="M11 3v3h2V3" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
      {/* Shoulder line / trapezius */}
      <Path d="M3 11c1-3 4-5 8-5s7 2 8 5" stroke={color} strokeWidth={2} strokeLinecap="round" />
      {/* Deltoid / shoulder cap */}
      <Path d="M3 11c0 2 .5 4 2 5.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M21 11c0 2-.5 4-2 5.5" stroke={color} strokeWidth={2} strokeLinecap="round" />
      {/* Shoulder joint */}
      <Circle cx={5.5} cy={12} r={1.8} stroke={color} strokeWidth={1.6} />
      <Circle cx={18.5} cy={12} r={1.8} stroke={color} strokeWidth={1.6} />
      {/* Upper arm lines */}
      <Path d="M5 16.5L4 22M19 16.5l1 5.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function NoneIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      {/* Circle */}
      <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={2} />
      {/* Checkmark */}
      <Polyline points="8 12 11 15 16 9" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}


function NoTimeIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Circle cx={12} cy={12} r={10} stroke={color} strokeWidth={2} />
      <Polyline points="12 6 12 12 16 14" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

const BARRIER_ICONS: Record<string, (props: { color?: string }) => React.ReactNode> = {
  no_plan: NoPlanIcon,
  consistency: ConsistencyIcon,
  plateaued: PlateauIcon,
  injury_concerns: InjuryIcon,
  no_time: NoTimeIcon,
};

function RocketIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 13l-2-2" stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M21 3s-4.78-.54-9.44 4.12L10 8.69a1 1 0 0 0-.11 1.28l4.14 4.14a1 1 0 0 0 1.28-.11l1.57-1.56C21.54 7.78 21 3 21 3z" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function LightningIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function StrengthIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Rect x={1} y={10} width={4} height={4} rx={1} stroke={color} strokeWidth={2} />
      <Rect x={19} y={10} width={4} height={4} rx={1} stroke={color} strokeWidth={2} />
      <Rect x={5} y={7} width={3} height={10} rx={1} stroke={color} strokeWidth={2} />
      <Rect x={16} y={7} width={3} height={10} rx={1} stroke={color} strokeWidth={2} />
      <Line x1={8} y1={12} x2={16} y2={12} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

function BalanceIcon({ color = colors.ink3 }: { color?: string }) {
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      <Line x1={12} y1={3} x2={12} y2={21} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Line x1={4} y1={7} x2={20} y2={7} stroke={color} strokeWidth={2} strokeLinecap="round" />
      <Path d="M4 7l2 8h0a3 3 0 0 0 4 0h0l2-8" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M12 7l2 8h0a3 3 0 0 0 4 0h0l2-8" stroke={color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
      <Line x1={8} y1={21} x2={16} y2={21} stroke={color} strokeWidth={2} strokeLinecap="round" />
    </Svg>
  );
}

const FOCUS_ICONS: Record<string, (props: { color?: string }) => React.ReactNode> = {
  max_vertical: RocketIcon,
  explosiveness: LightningIcon,
  strength: StrengthIcon,
  balanced: BalanceIcon,
};

const SPORT_ICONS: Record<string, (props: { color?: string }) => React.ReactNode> = {
  "Basketball": BasketballIcon,
  "Volleyball": VolleyballIcon,
  "Track & Field": TrackIcon,
  "Football": FootballIcon,
  "Soccer": SoccerIcon,
  "General Fitness": FitnessIcon,
};

const EQUIPMENT_ICONS: Record<string, (props: { color?: string }) => React.ReactNode> = {
  "barbell_rack": BarbellIcon,
  "dumbbells": DumbbellIcon,
  "plyo_box": PlyoBoxIcon,
  "bands": BandsIcon,
  "kettlebells": KettlebellIcon,
  "open_space": OpenSpaceIcon,
};

const EQUIPMENT_DESCS: Record<string, string> = {
  "barbell_rack": "Squat rack, plates",
  "dumbbells": "Adjustable or fixed",
  "plyo_box": "12\"–30\" box",
  "bands": "Resistance bands",
  "kettlebells": "Any weight",
  "open_space": "Court or field",
};

/* ═══════════════════════════════════════════
   Hero components for welcome screens
   ═══════════════════════════════════════════ */

function PhotoHero() {
  return (
    <View style={s.fullBleedHero}>
      <View style={s.heroImageWrap}>
        <Image
          source={require("../../assets/images/onboarding/hero_1.jpeg")}
          style={[s.heroImage, { top: "-10%" }]}
          resizeMode="cover"
        />
      </View>
      {/* Dark overlay for text legibility */}
      <LinearGradient
        colors={[
          "rgba(14,14,12,0.1)",
          "rgba(14,14,12,0.0)",
          "rgba(14,14,12,0.15)",
          "rgba(14,14,12,0.7)",
          "rgba(14,14,12,0.92)",
        ]}
        locations={[0, 0.25, 0.5, 0.75, 1.0]}
        style={s.heroOverlayFull}
      />
    </View>
  );
}

function AnalysisHero() {
  return (
    <View style={s.fullBleedHero}>
      <View style={s.heroImageWrap}>
        <Image
          source={require("../../assets/images/onboarding/hero_2.jpeg")}
          style={[s.heroImage, { top: "-20%" }]}
          resizeMode="cover"
        />
      </View>
      <LinearGradient
        colors={[
          "rgba(14,14,12,0.1)",
          "rgba(14,14,12,0.0)",
          "rgba(14,14,12,0.15)",
          "rgba(14,14,12,0.7)",
          "rgba(14,14,12,0.92)",
        ]}
        locations={[0, 0.25, 0.5, 0.75, 1.0]}
        style={s.heroOverlayFull}
      />
      {/* Floating metric badges */}
      <View style={[s.aLabel, { top: "38%", left: "8%" }]}>
        <Text style={[s.aLabelVal, { color: colors.signal }]}>168°</Text>
        <Text style={s.aLabelName}>HIP EXTENSION</Text>
      </View>
      <View style={[s.aLabel, { top: "30%", right: 16, left: undefined }]}>
        <Text style={[s.aLabelVal, { color: colors.apex }]}>102°</Text>
        <Text style={s.aLabelName}>KNEE ANGLE</Text>
      </View>
      <View style={s.gradeBadge}>
        <Text style={s.gradeVal}>A-</Text>
        <Text style={s.gradeLbl}>FORM</Text>
      </View>
    </View>
  );
}

function AdaptiveHero() {
  // ─── Animated values ───
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardScale = useRef(new Animated.Value(0.95)).current;
  const cardTranslateY = useRef(new Animated.Value(20)).current;

  const eyebrowOpacity = useRef(new Animated.Value(0)).current;
  const eyebrowTranslateY = useRef(new Animated.Value(10)).current;
  const titleOpacity = useRef(new Animated.Value(0)).current;
  const titleTranslateY = useRef(new Animated.Value(10)).current;
  const badgeOpacity = useRef(new Animated.Value(0)).current;
  const badgeScale = useRef(new Animated.Value(0.5)).current;

  const rowOpacity = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;
  const rowTranslateX = useRef([0, 1, 2, 3].map(() => new Animated.Value(-16))).current;

  const nudgeOpacity = useRef(new Animated.Value(0)).current;
  const nudgeTranslateY = useRef(new Animated.Value(16)).current;

  useEffect(() => {
    const fadeSlide = (
      opacity: Animated.Value,
      translate: Animated.Value,
      delay: number,
      duration = 350,
    ) =>
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1, duration, delay,
          easing: Easing.out(Easing.quad), useNativeDriver: true,
        }),
        Animated.timing(translate, {
          toValue: 0, duration, delay,
          easing: Easing.out(Easing.quad), useNativeDriver: true,
        }),
      ]);

    // Card shell
    Animated.parallel([
      Animated.timing(cardOpacity, {
        toValue: 1, duration: 400,
        easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }),
      Animated.timing(cardScale, {
        toValue: 1, duration: 400,
        easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }),
      Animated.timing(cardTranslateY, {
        toValue: 0, duration: 400,
        easing: Easing.out(Easing.cubic), useNativeDriver: true,
      }),
    ]).start();

    // Header elements
    Animated.parallel([
      fadeSlide(eyebrowOpacity, eyebrowTranslateY, 200),
      fadeSlide(titleOpacity, titleTranslateY, 350),
      Animated.parallel([
        Animated.timing(badgeOpacity, {
          toValue: 1, duration: 250, delay: 400, useNativeDriver: true,
        }),
        Animated.spring(badgeScale, {
          toValue: 1, tension: 100, friction: 7, delay: 400, useNativeDriver: true,
        }),
      ]),
    ]).start();

    // Exercise rows (150ms stagger)
    Animated.parallel(
      rowOpacity.map((opacity, i) =>
        fadeSlide(opacity, rowTranslateX[i], 550 + i * 150)
      )
    ).start();

    // Nudge card
    fadeSlide(nudgeOpacity, nudgeTranslateY, 1400, 450).start();
  }, []);

  return (
    <View style={s.fullBleedHero}>
      {/* Clean light background matching app palette */}
      <View style={[s.heroImageWrap, { backgroundColor: colors.bg }]} />
      {/* Bottom gradient for text legibility */}
      <LinearGradient
        colors={[
          "rgba(247,245,240,0)",
          "rgba(14,14,12,0.5)",
          "rgba(14,14,12,0.92)",
        ]}
        locations={[0.3, 0.7, 1.0]}
        style={s.heroOverlayFull}
      />

      {/* Cards centered in upper portion */}
      <View style={s.cardsStackOverlay}>
        <Animated.View style={[s.miniCard, {
          opacity: cardOpacity,
          transform: [{ scale: cardScale }, { translateY: cardTranslateY }],
        }]}>
          <View style={s.miniCardHeader}>
            <View>
              <Animated.Text style={[s.eyebrow, {
                opacity: eyebrowOpacity,
                transform: [{ translateY: eyebrowTranslateY }],
              }]}>WEEK 6 OF 8</Animated.Text>
              <Animated.Text style={[s.miniCardTitle, {
                opacity: titleOpacity,
                transform: [{ translateY: titleTranslateY }],
              }]}>Plyometric Power</Animated.Text>
            </View>
            <Animated.View style={[s.tagApex, {
              opacity: badgeOpacity,
              transform: [{ scale: badgeScale }],
            }]}>
              <Text style={s.tagApexText}>AI BUILT</Text>
            </Animated.View>
          </View>
          {[
            ["Depth Jumps", "4 x 5"],
            ["Single-Leg Bounds", "3 x 8"],
            ["Tuck Jumps", "4 x 6"],
            ["Approach Jumps", "5 x 3"],
          ].map(([name, sets], i) => (
            <Animated.View
              key={name}
              style={[s.exerciseRow, i > 0 && s.exerciseRowBorder, {
                opacity: rowOpacity[i],
                transform: [{ translateX: rowTranslateX[i] }],
              }]}
            >
              <Text style={s.exerciseName}>{name}</Text>
              <Text style={s.exerciseSets}>{sets}</Text>
            </Animated.View>
          ))}
        </Animated.View>
        <Animated.View style={[s.miniCard, s.nudgeCard, {
          opacity: nudgeOpacity,
          transform: [{ translateY: nudgeTranslateY }],
        }]}>
          <View style={s.nudgeIcon}>
            <BoltIcon color={colors.apex} size={14} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.nudgeText}>
              <Text style={{ fontFamily: fonts.bodySemiBold, color: colors.ink }}>
                Built for you
              </Text>{" "}
              based on your sport, experience, and equipment.
            </Text>
          </View>
        </Animated.View>
      </View>
    </View>
  );
}

/* ─── Animated bar graph for "athletes_like_you" interstitial ─── */
const BAR_MAX_H = 160;

function ProgressGraph({ leftValue, rightValue, leftLabel, rightLabel, unit }: {
  leftValue: number;
  rightValue: number;
  leftLabel: string;
  rightLabel: string;
  unit: string;
}) {
  const maxVal = Math.max(leftValue, rightValue, 1);
  const leftBarH = (leftValue / maxVal) * BAR_MAX_H;
  const rightBarH = (rightValue / maxVal) * BAR_MAX_H;

  const withHeight = useRef(new Animated.Value(0)).current;
  const withoutHeight = useRef(new Animated.Value(0)).current;
  const labelOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.sequence([
      Animated.delay(400),
      Animated.parallel([
        Animated.timing(withoutHeight, {
          toValue: leftBarH,
          duration: 600,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
        Animated.timing(withHeight, {
          toValue: rightBarH,
          duration: 1000,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: false,
        }),
      ]),
      Animated.timing(labelOpacity, {
        toValue: 1,
        duration: 350,
        useNativeDriver: false,
      }),
    ]).start();
  }, []);

  return (
    <View style={s.graphCard}>
      <View style={s.barContainer}>
        {/* Left bar */}
        <View style={s.barColumn}>
          <Animated.Text style={[s.barValue, s.barValueMuted, { opacity: labelOpacity }]}>
            {leftValue}{unit}
          </Animated.Text>
          <Animated.View style={[s.barWithout, { height: withoutHeight }]} />
          <Text style={s.barLabel}>{leftLabel}</Text>
        </View>

        {/* Right bar */}
        <View style={s.barColumn}>
          <Animated.Text style={[s.barValue, s.barValueGain, { opacity: labelOpacity }]}>
            {rightValue}{unit}
          </Animated.Text>
          <Animated.View style={[s.barWith, { height: withHeight }]} />
          <Text style={[s.barLabel, { color: colors.ink }]}>{rightLabel}</Text>
        </View>
      </View>
    </View>
  );
}

/* ─── Sport-personalized results data ─── */
const SPORT_RESULTS_DATA: Record<string, {
  metric: string;
  unit: string;
  statLine: string;
  weeks: string[];
  values: number[];
  headline: [string, string];
  subtitle: string;
  badge: string;
}> = {
  "Basketball": {
    metric: "Vertical Jump",
    unit: '"',
    statLine: "Built to help basketball athletes train for explosive vertical jump",
    weeks: ["Start", "Wk 3", "Wk 6", "Wk 8"],
    values: [0, 2, 4, 6],
    headline: ["Dunk season is\n", "closer than you think."],
    subtitle: "A personalized program that adapts as you get stronger. Built for basketball athletes chasing their first dunk.",
    badge: "Designed for athletes chasing dunk-level verticals",
  },
  "Volleyball": {
    metric: "Spike Height",
    unit: '"',
    statLine: "Built to help volleyball athletes train for higher spike reach",
    weeks: ["Start", "Wk 3", "Wk 6", "Wk 8"],
    values: [0, 1.5, 3.5, 5],
    headline: ["Dominate the\n", "net this season."],
    subtitle: "A personalized program that adapts as you get stronger. Built for volleyball athletes working on approach jump and spike reach.",
    badge: "Designed for attackers working on spike height",
  },
  "Track & Field": {
    metric: "Explosive Power",
    unit: "%",
    statLine: "Built to help track & field athletes train for explosive power",
    weeks: ["Start", "Wk 3", "Wk 6", "Wk 8"],
    values: [0, 5, 10, 15],
    headline: ["Your next PR\n", "starts here."],
    subtitle: "A personalized program that adapts as you get stronger. Built for track & field athletes building power output and jump performance.",
    badge: "Designed for jumpers working on vertical",
  },
  "Football": {
    metric: "Explosiveness",
    unit: "%",
    statLine: "Built to help football athletes train for first-step explosiveness",
    weeks: ["Start", "Wk 3", "Wk 6", "Wk 8"],
    values: [0, 4, 8, 13],
    headline: ["Faster. More\n", "explosive. Unstoppable."],
    subtitle: "A personalized program that adapts as you get stronger. Built for football athletes building explosive performance.",
    badge: "Designed for WRs and DBs working on vertical",
  },
  "Soccer": {
    metric: "Jump Height",
    unit: '"',
    statLine: "Built to help soccer athletes train for higher jump height",
    weeks: ["Start", "Wk 3", "Wk 6", "Wk 8"],
    values: [0, 1, 2.5, 4],
    headline: ["Win every\n", "aerial battle."],
    subtitle: "A personalized program that adapts as you get stronger. Built for soccer athletes working on jump height for headers and goalkeeping.",
    badge: "Designed for keepers working on jump height",
  },
  "General Fitness": {
    metric: "Athleticism Score",
    unit: "%",
    statLine: "Built to help athletes train for explosiveness, power, and athleticism",
    weeks: ["Start", "Wk 3", "Wk 6", "Wk 8"],
    values: [0, 5, 11, 16],
    headline: ["Unlock your\n", "athletic potential."],
    subtitle: "A personalized program that adapts as you get stronger. Built for athletes working on explosiveness, power, and overall athleticism.",
    badge: "Designed for athletes new to structured plyometric training",
  },
};

/* ─── Science methodology phases ─── */
const SCIENCE_PHASES = [
  {
    icon: "layers",
    label: "Accumulation",
    desc: "Build work capacity and movement quality",
    color: colors.apex,
  },
  {
    icon: "zap",
    label: "Intensification",
    desc: "Convert strength into explosive power",
    color: "#1A4FFF",
  },
  {
    icon: "trophy",
    label: "Realization",
    desc: "Peak performance when it matters most",
    color: colors.gain,
  },
];

/* ─── Animated upward-trending line chart for results preview ─── */
const CHART_W = 280;
const CHART_H = 160;
const CHART_PAD_L = 0;
const CHART_PAD_R = 0;
const CHART_PAD_T = 20;
const CHART_PAD_B = 0;

function ResultsPreviewGraph({ sport }: { sport: string }) {
  const data = SPORT_RESULTS_DATA[sport] || SPORT_RESULTS_DATA["General Fitness"];
  const { values, weeks, metric, unit, badge } = data;
  const maxVal = Math.max(...values, 1);

  const plotW = CHART_W - CHART_PAD_L - CHART_PAD_R;
  const plotH = CHART_H - CHART_PAD_T - CHART_PAD_B;
  const points = values.map((v, i) => {
    const x = CHART_PAD_L + (i / (values.length - 1)) * plotW;
    const y = CHART_PAD_T + plotH - (v / maxVal) * plotH;
    return { x, y };
  });

  const linePath = points
    .map((p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      const prev = points[i - 1];
      const cpx1 = prev.x + (p.x - prev.x) * 0.4;
      const cpy1 = prev.y;
      const cpx2 = p.x - (p.x - prev.x) * 0.4;
      const cpy2 = p.y;
      return `C ${cpx1} ${cpy1} ${cpx2} ${cpy2} ${p.x} ${p.y}`;
    })
    .join(" ");

  const areaPath = `${linePath} L ${points[points.length - 1].x} ${CHART_H} L ${points[0].x} ${CHART_H} Z`;

  // Clip rect animated value — reveals graph left-to-right like it's growing
  const clipX = useRef(new Animated.Value(0)).current;
  const badgeOpacity = useRef(new Animated.Value(0)).current;
  const finalValueScale = useRef(new Animated.Value(0)).current;

  // Interpolate clip width from 0 → CHART_W
  const clipWidth = clipX.interpolate({
    inputRange: [0, 1],
    outputRange: [0, CHART_W],
  });

  useEffect(() => {
    // Fast reveal: 150ms delay then 600ms grow, badge appears at 500ms
    Animated.parallel([
      Animated.timing(clipX, {
        toValue: 1,
        duration: 600,
        delay: 150,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: false,
      }),
      Animated.sequence([
        Animated.delay(550),
        Animated.parallel([
          Animated.spring(finalValueScale, {
            toValue: 1,
            friction: 6,
            tension: 120,
            useNativeDriver: false,
          }),
          Animated.timing(badgeOpacity, {
            toValue: 1,
            duration: 300,
            useNativeDriver: false,
          }),
        ]),
      ]),
    ]).start();
  }, []);

  const lastPoint = points[points.length - 1];
  const finalVal = values[values.length - 1];

  return (
    <View style={s.resultsGraphCard}>
      <Text style={s.resultsMetricLabel}>{metric}</Text>

      <View style={s.resultsChartWrap}>
        {/* Animated clip wrapper — grows from left to right */}
        <Animated.View style={{ width: clipWidth, overflow: "hidden" }}>
          <Svg width={CHART_W} height={CHART_H} viewBox={`0 0 ${CHART_W} ${CHART_H}`}>
            <Defs>
              <SvgLinearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={colors.gain} stopOpacity={0.25} />
                <Stop offset="1" stopColor={colors.gain} stopOpacity={0} />
              </SvgLinearGradient>
            </Defs>
            {/* Horizontal grid lines */}
            {[0.25, 0.5, 0.75].map((frac) => {
              const y = CHART_PAD_T + plotH - frac * plotH;
              return (
                <Line
                  key={frac}
                  x1={CHART_PAD_L}
                  y1={y}
                  x2={CHART_W - CHART_PAD_R}
                  y2={y}
                  stroke={colors.border}
                  strokeWidth={1}
                  strokeDasharray="4 4"
                />
              );
            })}
            {/* Gradient fill area */}
            <Path d={areaPath} fill="url(#areaGrad)" />
            {/* Line */}
            <Path
              d={linePath}
              fill="none"
              stroke={colors.gain}
              strokeWidth={3}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {/* Data points */}
            {points.map((p, i) => (
              <Circle
                key={i}
                cx={p.x}
                cy={p.y}
                r={i === points.length - 1 ? 6 : 4}
                fill={i === points.length - 1 ? colors.gain : colors.white}
                stroke={colors.gain}
                strokeWidth={2.5}
              />
            ))}
          </Svg>
        </Animated.View>

        {/* Final value callout */}
        <Animated.View
          style={[
            s.resultsFinalValue,
            {
              top: lastPoint.y - 36,
              left: lastPoint.x - 20,
              opacity: finalValueScale,
              transform: [{ scale: finalValueScale }],
            },
          ]}
        >
          <Text style={s.resultsFinalValueText}>
            +{finalVal}{unit}
          </Text>
        </Animated.View>
      </View>

      {/* Week labels */}
      <View style={s.resultsWeekRow}>
        {weeks.map((w, i) => (
          <Text key={i} style={[s.resultsWeekLabel, i === weeks.length - 1 && { color: colors.ink, fontFamily: fonts.bodySemiBold }]}>
            {w}
          </Text>
        ))}
      </View>

      {/* Badge / social proof line */}
      <Animated.View style={[s.resultsBadge, { opacity: badgeOpacity }]}>
        <View style={s.resultsBadgeDot} />
        <Text style={s.resultsBadgeText}>{badge}</Text>
      </Animated.View>
    </View>
  );
}

/* ─── Science methodology visual for interstitial ─── */
function ScienceMethodVisual() {
  const cardAnims = useRef(
    SCIENCE_PHASES.map(() => ({
      opacity: new Animated.Value(0),
      translateY: new Animated.Value(24),
    }))
  ).current;

  const lineAnims = useRef(
    [0, 1].map(() => new Animated.Value(0))
  ).current;

  const badgeOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // Staggered card entrance with connecting lines
    const cardSequence = cardAnims.map((anim, i) => {
      const animations = [
        Animated.parallel([
          Animated.spring(anim.translateY, {
            toValue: 0,
            friction: 8,
            tension: 120,
            useNativeDriver: true,
          }),
          Animated.timing(anim.opacity, {
            toValue: 1,
            duration: 350,
            useNativeDriver: true,
          }),
        ]),
      ];
      // Animate connecting line after each card (except last)
      if (i < lineAnims.length) {
        animations.push(
          Animated.timing(lineAnims[i], {
            toValue: 1,
            duration: 300,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: true,
          })
        );
      }
      return animations;
    }).flat();

    Animated.stagger(320, cardSequence).start(() => {
      // Badge fades in after all cards
      Animated.timing(badgeOpacity, {
        toValue: 1,
        duration: 400,
        useNativeDriver: true,
      }).start();
    });

    // Haptic on mount
    const timer = setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }, 200);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={{ width: "100%", paddingHorizontal: 4 }}>
      {/* Phase cards with connecting lines */}
      {SCIENCE_PHASES.map((phase, i) => (
        <React.Fragment key={phase.label}>
          <Animated.View
            style={[
              s.spCard,
              {
                opacity: cardAnims[i].opacity,
                transform: [{ translateY: cardAnims[i].translateY }],
              },
            ]}
          >
            <View style={s.spCardRow}>
              <View style={[s.spPhaseIcon, { backgroundColor: phase.color + "14" }]}>
                {phase.icon === "layers" && (
                  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                    <Path d="M12 2L2 7l10 5 10-5-10-5z" fill={phase.color} opacity={0.3} />
                    <Path d="M2 17l10 5 10-5" stroke={phase.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    <Path d="M2 12l10 5 10-5" stroke={phase.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </Svg>
                )}
                {phase.icon === "zap" && (
                  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                    <Path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill={phase.color} opacity={0.85} />
                  </Svg>
                )}
                {phase.icon === "trophy" && (
                  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
                    <Path d="M8 21h8m-4-4v4m-5-8a5 5 0 0 1-3-5V4h16v4a5 5 0 0 1-3 5" stroke={phase.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    <Path d="M5 4H3v2a3 3 0 0 0 3 3m8-5h2v2a3 3 0 0 1-3 3" stroke={phase.color} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" fill="none" />
                  </Svg>
                )}
              </View>
              <View style={{ flex: 1, marginLeft: 14 }}>
                <View style={s.spNameRow}>
                  <Text style={s.spPhaseName}>{phase.label}</Text>
                  <View style={[s.spPhasePill, { backgroundColor: phase.color + "14" }]}>
                    <Text style={[s.spPhaseNum, { color: phase.color }]}>
                      PHASE {i + 1}
                    </Text>
                  </View>
                </View>
                <Text style={s.spPhaseDesc}>{phase.desc}</Text>
              </View>
            </View>
          </Animated.View>

          {/* Connecting line between cards */}
          {i < SCIENCE_PHASES.length - 1 && (
            <Animated.View
              style={[
                s.spConnector,
                { opacity: lineAnims[i], transform: [{ scaleY: lineAnims[i] }] },
              ]}
            />
          )}
        </React.Fragment>
      ))}

      {/* Bottom badge */}
      <Animated.View style={[s.spBadge, { opacity: badgeOpacity }]}>
        <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
          <Circle cx={12} cy={12} r={10} stroke={colors.gain} strokeWidth={2} fill="none" />
          <Polyline
            points="8 12 11 15 16 9"
            stroke={colors.gain}
            strokeWidth={2.5}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </Svg>
        <Text style={s.spBadgeText}>Built on research-backed periodization</Text>
      </Animated.View>
    </View>
  );
}

function PlanPreviewVisual({
  sport,
  equipment,
  goalTimeline,
  trainingDaysCount,
}: {
  sport: string;
  equipment: string[];
  goalTimeline: string;
  trainingDaysCount: number;
}) {
  // Compute deterministic numbers from user inputs
  const timelineMonths = parseInt(
    GOAL_TIMELINE_OPTIONS.find((o) => o.value === goalTimeline)?.months || "12",
    10,
  );
  const trainingPhases = Math.max(3, Math.ceil(timelineMonths / 2));
  const weeks = timelineMonths * 4;
  const days = Math.max(1, trainingDaysCount || 4);
  const sessions = weeks * days;
  const drills = (equipment.length || 1) * 8 + 12;

  const sportLabel = sport && sport !== "General Fitness" ? sport.toLowerCase() : "your sport";

  const lines: { value: string; label: string }[] = [
    { value: `${trainingPhases}`, label: `training phases built for your ${timelineMonths}-month timeline` },
    { value: `${sessions}`, label: `sessions tailored to ${sportLabel} and your ${days}-day week` },
    { value: `${drills}`, label: `drills personalized to your equipment` },
  ];

  const anims = useRef(lines.map(() => ({
    opacity: new Animated.Value(0),
    translateY: new Animated.Value(16),
  }))).current;

  useEffect(() => {
    const seq = anims.map((a) => Animated.parallel([
      Animated.timing(a.opacity, { toValue: 1, duration: 350, useNativeDriver: true }),
      Animated.spring(a.translateY, { toValue: 0, friction: 8, tension: 120, useNativeDriver: true }),
    ]));
    Animated.stagger(200, seq).start();
    const timer = setTimeout(() => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }, 200);
    return () => clearTimeout(timer);
  }, []);

  return (
    <View style={{ width: "100%", paddingHorizontal: 4, gap: 14 }}>
      {lines.map((line, i) => (
        <Animated.View
          key={i}
          style={[
            s.spCard,
            {
              opacity: anims[i].opacity,
              transform: [{ translateY: anims[i].translateY }],
            },
          ]}
        >
          <View style={s.spCardRow}>
            <View style={[s.spPhaseIcon, { backgroundColor: colors.apex + "14" }]}>
              <Text style={{ fontFamily: fonts.displayBold, fontSize: 18, color: colors.apex }}>
                {line.value}
              </Text>
            </View>
            <View style={{ flex: 1, marginLeft: 14 }}>
              <Text style={s.spPhaseDesc}>{line.label}</Text>
            </View>
          </View>
        </Animated.View>
      ))}
    </View>
  );
}

interface InfoSlideProps {
  slideId: string;
  sport: string;
  motivation: string;
  currentVert: number;
  goalVert: number;
  vertUnknown: boolean;
  goalSkipped: boolean;
  competitiveLevel: string;
  goalTimeline: string;
  useMetric: boolean;
  age: number;
  heightValue: number;
  weightValue: number;
  experience: string;
  trainingDaysCount: number;
  workoutDuration: number;
  equipment: string[];
  trainingEnvironment: string;
  focusPriority: string;
  onContinue: () => void;
  onBack?: () => void;
}

function InfoSlide(props: InfoSlideProps) {
  const { slideId, onContinue, onBack } = props;

  // Build personalized title/subtitle based on slide
  let titleParts: [string, string];
  let subtitle: string = "";

  if (slideId === "results_preview") {
    const sportData = SPORT_RESULTS_DATA[props.sport] || SPORT_RESULTS_DATA["General Fitness"];
    titleParts = sportData.headline;
    subtitle = sportData.subtitle;
  } else if (slideId === "athletes_like_you") {
    // After goals: personalized vertical jump projection graph
    if (!props.vertUnknown && props.currentVert > 0 && !props.goalSkipped && props.goalVert > 0) {
      const diff = props.goalVert - props.currentVert;
      const unit = props.useMetric ? " cm" : '"';
      const maxRealisticGain = props.useMetric ? 30 : 12; // cm or inches
      if (diff > maxRealisticGain) {
        // Ambitious goal — honest, motivating messaging
        titleParts = ["Big goals require\n", "big commitment."];
        subtitle = "JumpKit will build you a personalized plan to maximize your potential.";
      } else {
        titleParts = [`+${diff}${unit} is\n`, "within reach."];
      }
    } else if (props.motivation === "dunk") {
      titleParts = ["You want to dunk.\n", "We'll get you there."];
    } else {
      const sportLabel = props.sport || "Athletes";
      titleParts = [`${sportLabel} athletes\n`, "see results in weeks."];
    }
    if (!subtitle) subtitle = "";
  } else if (slideId === "social_proof") {
    titleParts = ["Built on real\n", "sports science."];
    subtitle = "Your program follows the same periodization model used by elite strength coaches worldwide.";
  } else if (slideId === "goal_projection") {
    // Right after the user picks their goal — show their trajectory
    if (!props.vertUnknown && props.currentVert > 0 && !props.goalSkipped && props.goalVert > 0) {
      const diff = props.goalVert - props.currentVert;
      const unit = props.useMetric ? " cm" : '"';
      titleParts = ["Here's your\n", "trajectory."];
      subtitle = `Athletes at your level training ${props.trainingDaysCount || 4}× per week typically add ${diff}${unit} on this timeline.`;
    } else {
      titleParts = ["Here's your\n", "trajectory."];
      subtitle = "Once we lock your baseline, you'll see the projected curve.";
    }
  } else if (slideId === "plan_preview") {
    titleParts = ["Your blueprint\n", "is ready."];
    subtitle = "";
  } else {
    titleParts = ["", ""];
    subtitle = "";
  }

  return (
    <SafeAreaView style={s.infoContainer}>
      {onBack && (
        <View style={s.infoBackRow}>
          <TouchableOpacity onPress={onBack} style={s.infoBackCircle}>
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Polyline
                points="15 18 9 12 15 6"
                stroke={colors.ink2}
                strokeWidth={2.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </Svg>
          </TouchableOpacity>
        </View>
      )}
      <View style={s.infoContent}>
        {slideId === "results_preview" && (
          <View style={s.infoVisualArea}>
            <ResultsPreviewGraph sport={props.sport} />
          </View>
        )}

        {slideId === "athletes_like_you" && (
          <View style={s.infoVisualArea}>
            {!props.vertUnknown && props.currentVert > 0 && !props.goalSkipped && props.goalVert > 0 ? (
              <ProgressGraph
                leftValue={props.currentVert}
                rightValue={props.goalVert}
                leftLabel="You Now"
                rightLabel="You with JumpKit"
                unit={props.useMetric ? " cm" : '"'}
              />
            ) : (
              <ProgressGraph
                leftValue={0.5}
                rightValue={3.2}
                leftLabel="Without"
                rightLabel="With JumpKit"
                unit={'"'}
              />
            )}
          </View>
        )}

        {slideId === "social_proof" && (
          <View style={s.infoVisualArea}>
            <ScienceMethodVisual />
          </View>
        )}

        {slideId === "goal_projection" && (
          <View style={s.infoVisualArea}>
            {!props.vertUnknown && props.currentVert > 0 && !props.goalSkipped && props.goalVert > 0 ? (
              <ProgressGraph
                leftValue={props.currentVert}
                rightValue={props.goalVert}
                leftLabel="Today"
                rightLabel="Your goal"
                unit={props.useMetric ? " cm" : '"'}
              />
            ) : (
              <ProgressGraph
                leftValue={0}
                rightValue={1}
                leftLabel="Start"
                rightLabel="Target"
                unit=""
              />
            )}
          </View>
        )}

        {slideId === "plan_preview" && (
          <View style={s.infoVisualArea}>
            <PlanPreviewVisual
              sport={props.sport}
              equipment={props.equipment}
              goalTimeline={props.goalTimeline}
              trainingDaysCount={props.trainingDaysCount}
            />
          </View>
        )}

        {/* Text */}
        <View style={s.infoTextArea}>
          <Text style={s.infoHeadline}>
            {titleParts[0]}
            <Text style={{ color: colors.apex }}>{titleParts[1]}</Text>
          </Text>
          <Text style={s.infoSubtitle}>{subtitle}</Text>
        </View>
      </View>

      {/* CTA anchored to bottom */}
      <View style={s.infoBottomArea}>
        <TouchableOpacity
          onPress={onContinue}
          style={s.ctaBtn}
          activeOpacity={0.85}
        >
          <Text style={s.ctaBtnText}>Continue</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

/* ═══════════════════════════════════════════
   Generating Screen
   ═══════════════════════════════════════════ */

function GeneratingScreen({
  genStepIdx,
  error,
  onRetry,
}: {
  genStepIdx: number;
  error: string | null;
  onRetry: () => void;
}) {
  const ESTIMATED_SECONDS = 180;
  const [elapsed, setElapsed] = useState(0);
  const progressAnim = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const timer = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  // Haptic feedback when a generation step completes
  const prevStepRef = useRef(genStepIdx);
  useEffect(() => {
    if (genStepIdx > prevStepRef.current) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    }
    prevStepRef.current = genStepIdx;
  }, [genStepIdx]);

  // Smooth progress bar that fills based on step progress + time
  useEffect(() => {
    // Each step accounts for equal share; blend with time-based progress
    const stepProgress = genStepIdx / GENERATING_STEPS.length;
    const timeProgress = Math.min(elapsed / ESTIMATED_SECONDS, 0.95);
    const target = Math.max(stepProgress, timeProgress);
    Animated.timing(progressAnim, {
      toValue: target,
      duration: 600,
      easing: Easing.out(Easing.ease),
      useNativeDriver: false,
    }).start();
  }, [genStepIdx, elapsed]);

  // Pulse on the active step dot
  useEffect(() => {
    const anim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 0.4, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 1, duration: 800, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      ])
    );
    anim.start();
    return () => anim.stop();
  }, [pulseAnim]);

  const remaining = Math.max(0, ESTIMATED_SECONDS - elapsed);
  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "100%"],
  });

  return (
    <SafeAreaView style={s.genContainer}>
      <View style={s.genContent}>
        {/* Icon */}
        <View style={s.genIconWrap}>
          <BoltIcon color={colors.apex} size={32} />
        </View>

        <Text style={s.genTitle}>AI coach at work...</Text>
        <Text style={s.genSub}>
          Your coach is now crafting a fully personalized program tailored to you.
        </Text>

        {/* Progress bar */}
        <View style={s.genProgressWrap}>
          <View style={s.genProgressTrack}>
            <Animated.View style={[s.genProgressFill, { width: progressWidth }]} />
          </View>
          <Text style={s.genTimeHint}>
            {remaining > 0
              ? `~${remaining}s remaining`
              : "Finishing up..."}
          </Text>
        </View>

        {/* Step progress list */}
        <View style={s.genSteps}>
          {GENERATING_STEPS.map((label, i) => {
            const isDone = i < genStepIdx;
            const isActive = i === genStepIdx;
            return (
              <View key={label} style={s.genStep}>
                <View
                  style={[
                    s.genStepDot,
                    isDone && s.genStepDone,
                    isActive && s.genStepActive,
                    !isDone && !isActive && s.genStepPending,
                  ]}
                >
                  {isDone ? (
                    <CheckIcon color={colors.gain} size={14} />
                  ) : isActive ? (
                    <Animated.View style={{ opacity: pulseAnim }}>
                      <BoltIcon color={colors.apex} size={12} />
                    </Animated.View>
                  ) : (
                    <Text style={s.genStepPendingNum}>{i + 1}</Text>
                  )}
                </View>
                <Text
                  style={[
                    s.genStepText,
                    isDone && s.genStepTextDone,
                    !isDone && !isActive && s.genStepTextPending,
                  ]}
                >
                  {label}
                </Text>
              </View>
            );
          })}
        </View>

        {error && (
          <View style={s.errorWrap}>
            <Text style={s.errorText}>{error}</Text>
            <TouchableOpacity onPress={onRetry} style={s.retryBtn}>
              <Text style={s.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </SafeAreaView>
  );
}

/* ═══════════════════════════════════════════
   Program Ready Screen
   ═══════════════════════════════════════════ */

function ProgramReadyScreen({
  currentVert,
  goalVert,
  trainingDays,
  onStart,
}: {
  currentVert: number;
  goalVert: number;
  trainingDays: number;
  onStart: () => void;
}) {
  const checkScale = useRef(new Animated.Value(0)).current;
  const checkRotate = useRef(new Animated.Value(0)).current;
  const headerOpacity = useRef(new Animated.Value(0)).current;
  const headerTranslate = useRef(new Animated.Value(18)).current;
  const cardOpacity = useRef(new Animated.Value(0)).current;
  const cardTranslate = useRef(new Animated.Value(30)).current;
  const journeyOpacity = useRef(new Animated.Value(0)).current;
  const journeyTranslate = useRef(new Animated.Value(30)).current;
  const ctaOpacity = useRef(new Animated.Value(0)).current;
  const ctaTranslate = useRef(new Animated.Value(24)).current;
  const journeyProgress = useRef(new Animated.Value(0)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Success haptic when program is ready
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});

    // Check icon: spring scale + spin
    Animated.parallel([
      Animated.spring(checkScale, {
        toValue: 1,
        tension: 80,
        friction: 6,
        useNativeDriver: true,
      }),
      Animated.timing(checkRotate, {
        toValue: 1,
        duration: 600,
        easing: Easing.out(Easing.back(1.5)),
        useNativeDriver: true,
      }),
    ]).start();

    // Staggered fade-ins
    const stagger = (opacity: Animated.Value, translate: Animated.Value, delay: number) =>
      Animated.parallel([
        Animated.timing(opacity, {
          toValue: 1,
          duration: 450,
          delay,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(translate, {
          toValue: 0,
          duration: 450,
          delay,
          easing: Easing.out(Easing.quad),
          useNativeDriver: true,
        }),
      ]);

    Animated.parallel([
      stagger(headerOpacity, headerTranslate, 250),
      stagger(cardOpacity, cardTranslate, 450),
      stagger(journeyOpacity, journeyTranslate, 600),
      stagger(ctaOpacity, ctaTranslate, 750),
    ]).start();

    // Journey bar fill
    Animated.timing(journeyProgress, {
      toValue: 1,
      duration: 1200,
      delay: 900,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();

    // Gentle pulse on CTA
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.03,
          duration: 1800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1800,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    ).start();
  }, []);

  const spinInterpolate = checkRotate.interpolate({
    inputRange: [0, 1],
    outputRange: ["-90deg", "0deg"],
  });

  const progressWidth = journeyProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ["0%", "35%"],
  });

  return (
    <SafeAreaView style={s.readyContainer}>
      <View style={s.readyScrollContent}>
        {/* Header */}
        <View style={s.readyHeader}>
          <Animated.View
            style={[
              s.readyCheckCircle,
              {
                transform: [
                  { scale: checkScale },
                  { rotate: spinInterpolate },
                ],
              },
            ]}
          >
            <CheckIcon color={colors.gain} size={28} />
          </Animated.View>
          <Animated.View
            style={{
              alignItems: "center",
              opacity: headerOpacity,
              transform: [{ translateY: headerTranslate }],
            }}
          >
            <Text style={s.readyTitle}>Your program is ready</Text>
            <Text style={s.readySub}>Built by AI, personalized for you</Text>
          </Animated.View>
        </View>

        {/* Program card */}
        <Animated.View
          style={[
            s.readyCard,
            {
              opacity: cardOpacity,
              transform: [{ translateY: cardTranslate }],
            },
          ]}
        >
          <LinearGradient
            colors={["rgba(255,75,0,0.06)", "rgba(255,75,0,0)"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={s.readyCardGradient}
          />
          <View style={s.readyCardTop}>
            <View>
              <Text style={s.eyebrow}>Your Program</Text>
              <Text style={s.readyCardTitle}>Explosive Vertical</Text>
            </View>
            <View style={s.tagApex}>
              <Text style={s.tagApexText}>AI GENERATED</Text>
            </View>
          </View>

          <View style={s.readyDivider} />

          <View style={s.readyStatGrid}>
            <View style={s.readyStat}>
              <Text style={s.readyStatVal}>8</Text>
              <Text style={s.readyStatLabel}>WEEKS</Text>
            </View>
            <View style={s.readyStatDivider} />
            <View style={s.readyStat}>
              <Text style={s.readyStatVal}>{trainingDays}</Text>
              <Text style={s.readyStatLabel}>DAYS/WK</Text>
            </View>
            <View style={s.readyStatDivider} />
            <View style={s.readyStat}>
              <Text style={s.readyStatVal}>~35</Text>
              <Text style={s.readyStatLabel}>MIN/DAY</Text>
            </View>
          </View>
        </Animated.View>

        {/* Journey bar */}
        <Animated.View
          style={[
            s.journeyCard,
            {
              opacity: journeyOpacity,
              transform: [{ translateY: journeyTranslate }],
            },
          ]}
        >
          <View style={s.journeyVal}>
            <Text style={s.journeyLabel}>NOW</Text>
            <Text style={[s.journeyNum, { color: colors.ink3 }]}>
              {currentVert || "?"}"
            </Text>
          </View>
          <View style={s.journeyTrack}>
            <View style={s.journeyBar}>
              <Animated.View style={[s.journeyBarFillAnimated, { width: progressWidth }]}>
                <LinearGradient
                  colors={[colors.apex, colors.apexMid]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={{ flex: 1, borderRadius: 8 }}
                />
              </Animated.View>
            </View>
            <View style={s.journeyArrowRow}>
              <Svg width={16} height={10} viewBox="0 0 16 10" fill="none">
                <Path d="M1 5h12M10 1.5L13 5l-3 3.5" stroke={colors.apex} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
              </Svg>
            </View>
          </View>
          <View style={s.journeyVal}>
            <Text style={s.journeyLabel}>GOAL</Text>
            <Text style={[s.journeyNum, { color: colors.apex }]}>
              {goalVert}"
            </Text>
          </View>
        </Animated.View>

        <View style={{ flex: 1 }} />

        {/* CTAs */}
        <Animated.View
          style={[
            s.readyCtas,
            {
              opacity: ctaOpacity,
              transform: [{ translateY: ctaTranslate }],
            },
          ]}
        >
          <Animated.View style={{ transform: [{ scale: pulseAnim }] }}>
            <TouchableOpacity
              onPress={onStart}
              activeOpacity={0.85}
              style={{ borderRadius: 16, overflow: "hidden" }}
            >
              <LinearGradient
                colors={[colors.apex, "#E03D00"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={s.readyCtaGradient}
              >
                <BoltIcon color={colors.white} size={18} />
                <Text style={s.readyCtaBtnText}>Start Day 1</Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
          <TouchableOpacity style={s.ctaSecondary} activeOpacity={0.7}>
            <Text style={s.ctaSecondaryText}>View Full Program</Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

/* ═══════════════════════════════════════════
   Main screen
   ═══════════════════════════════════════════ */

export default function OnboardingScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const { isPro, setPaywallSeen, offerings, restorePurchases } = useSubscription();
  const [inlinePaywallStep, setInlinePaywallStep] = useState<null | 'intro' | 'rc'>(null);
  const [restoringIntro, setRestoringIntro] = useState(false);
  const [step, setStep] = useState(0);
  const prevStepRef = useRef(0);
  const [welcomePage, setWelcomePage] = useState(0);
  const pendingBuild = useRef(false);
  const authRetries = useRef(0);
  const paywallShown = useRef(false);
  const shouldBuildOnMount = useRef(false);

  // Gender state
  const [gender, setGender] = useState<"male" | "female" | "other" | "">("");

  // Birthday state — default to ~22 years old (sensible for athletic audience)
  const [birthMonth, setBirthMonth] = useState(0);
  const [birthDay, setBirthDay] = useState(14);
  const [birthYear, setBirthYear] = useState(YEARS.indexOf(String(currentYear - 22)));

  // Form state
  const [useMetric, setUseMetric] = useState(false);
  const [heightValue, setHeightValue] = useState(70); // inches (5'10")
  const [weightValue, setWeightValue] = useState(160); // lbs
  const [currentVert, setCurrentVert] = useState(24);
  const [vertUnknown, setVertUnknown] = useState(false);
  const [goalVert, setGoalVert] = useState(32);
  const [goalSkipped, setGoalSkipped] = useState(false);
  const [experience, setExperience] = useState<
    "beginner" | "intermediate" | "advanced" | ""
  >("");
  const [trainingDaysSelected, setTrainingDaysSelected] = useState<number[]>([1, 2, 3, 4, 5]);
  const trainingDays = trainingDaysSelected.length;
  const [equipment, setEquipment] = useState<string[]>([]);
  const [workoutDuration, setWorkoutDuration] = useState(0);
  const [sport, setSport] = useState("");

  // New onboarding fields
  const [motivation, setMotivation] = useState("");
  const [trainingDuration, setTrainingDuration] = useState("");
  const [position, setPosition] = useState("");
  const [competitiveLevel, setCompetitiveLevel] = useState("");
  const [goalTimeline, setGoalTimeline] = useState("");
  const [barriers, setBarriers] = useState<string[]>([]);
  const [trainingEnvironment, setTrainingEnvironment] = useState("");
  const [focusPriority, setFocusPriority] = useState("");
  const [commitmentLevel, setCommitmentLevel] = useState("");
  const [referralSource, setReferralSource] = useState("");
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [agreedPrivacy, setAgreedPrivacy] = useState(false);
  const [editingCard, setEditingCard] = useState<string | null>(null);

  // Onboarding v2 fields (added with the 10-screen expansion)
  const [plyoExperience, setPlyoExperience] = useState("");
  const [pastPrograms, setPastPrograms] = useState<string[]>([]);
  const [sleepHours, setSleepHours] = useState<number | null>(7.5);
  const [sleepQuality, setSleepQuality] = useState("");
  const [nutrition, setNutrition] = useState("");
  const [coachingStyle, setCoachingStyle] = useState("");
  const [preferredTime, setPreferredTime] = useState("");
  const [recoveryHabits, setRecoveryHabits] = useState<string[]>([]);

  // Unit conversion helpers
  function toggleToMetric() {
    setHeightValue(Math.round(heightValue * 2.54));
    setWeightValue(Math.round(weightValue / 2.20462));
    setCurrentVert(Math.round(currentVert * 2.54));
    setGoalVert(Math.round(goalVert * 2.54));
    setUseMetric(true);
  }

  function toggleToImperial() {
    setHeightValue(Math.round(heightValue / 2.54));
    setWeightValue(Math.round(weightValue * 2.20462));
    setCurrentVert(Math.round(currentVert / 2.54));
    setGoalVert(Math.round(goalVert / 2.54));
    setUseMetric(false);
  }

  // Loading & ready state
  const [loading, setLoading] = useState(false);
  const [programReady, setProgramReady] = useState(false);
  const [genStepIdx, setGenStepIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);
  // showAccountChoice removed — account choice is now step 32
  const [interstitialId, setInterstitialId] = useState<string | null>(null);
  const [blueprintReady, setBlueprintReady] = useState(false);

  // ─── Step 24 "Thank You" — Checkmark Seal animation ───
  const SEAL_CIRCUMFERENCE = 2 * Math.PI * 44; // circle radius = 44
  const ty_circleDraw = useRef(new Animated.Value(SEAL_CIRCUMFERENCE)).current;
  const ty_circleOpacity = useRef(new Animated.Value(0)).current;
  const ty_checkScale = useRef(new Animated.Value(0)).current;
  const ty_checkOpacity = useRef(new Animated.Value(0)).current;
  const ty_sealGlow = useRef(new Animated.Value(0)).current;
  const ty_titleOpacity = useRef(new Animated.Value(0)).current;
  const ty_titleY = useRef(new Animated.Value(16)).current;
  const ty_subtitleOpacity = useRef(new Animated.Value(0)).current;
  const ty_subtitleY = useRef(new Animated.Value(12)).current;
  const ty_bannerOpacity = useRef(new Animated.Value(0)).current;
  const ty_bannerY = useRef(new Animated.Value(20)).current;
  const ty_pulseScale = useRef(new Animated.Value(1)).current;
  const ty_pulseOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (step === 31) {
      // Reset all
      ty_circleDraw.setValue(SEAL_CIRCUMFERENCE);
      ty_circleOpacity.setValue(0);
      ty_checkScale.setValue(0);
      ty_checkOpacity.setValue(0);
      ty_sealGlow.setValue(0);
      // Text is visible immediately so users can read while seal animates
      ty_titleOpacity.setValue(1);
      ty_titleY.setValue(0);
      ty_subtitleOpacity.setValue(1);
      ty_subtitleY.setValue(0);
      ty_bannerOpacity.setValue(1);
      ty_bannerY.setValue(0);

      Animated.sequence([
        // Brief pause before starting
        Animated.delay(200),
        // 1. Circle draws itself clockwise
        Animated.parallel([
          Animated.timing(ty_circleOpacity, {
            toValue: 1,
            duration: 200,
            useNativeDriver: false,
          }),
          Animated.timing(ty_circleDraw, {
            toValue: 0,
            duration: 900,
            easing: Easing.out(Easing.cubic),
            useNativeDriver: false,
          }),
        ]),
        // 2. Checkmark springs in + glow flash
        Animated.parallel([
          Animated.timing(ty_checkOpacity, {
            toValue: 1,
            duration: 200,
            useNativeDriver: true,
          }),
          Animated.spring(ty_checkScale, {
            toValue: 1,
            friction: 5,
            tension: 100,
            useNativeDriver: true,
          }),
          Animated.sequence([
            Animated.timing(ty_sealGlow, {
              toValue: 1,
              duration: 300,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.timing(ty_sealGlow, {
              toValue: 0,
              duration: 600,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
          ]),
        ]),
      ]).start();

      // Gentle breathing pulse after seal completes
      let pulseAnim: Animated.CompositeAnimation | null = null;
      const pulseTimer = setTimeout(() => {
        pulseAnim = Animated.loop(
          Animated.sequence([
            Animated.parallel([
              Animated.timing(ty_pulseScale, {
                toValue: 1.12,
                duration: 2200,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
              }),
              Animated.timing(ty_pulseOpacity, {
                toValue: 0.2,
                duration: 2200,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
              }),
            ]),
            Animated.parallel([
              Animated.timing(ty_pulseScale, {
                toValue: 1,
                duration: 2200,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
              }),
              Animated.timing(ty_pulseOpacity, {
                toValue: 0,
                duration: 2200,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
              }),
            ]),
          ])
        );
        pulseAnim.start();
      }, 1600);

      return () => {
        clearTimeout(pulseTimer);
        if (pulseAnim) pulseAnim.stop();
      };
    }
  }, [step]);

  // ─── Step 25 "Setting up" processing screen ───
  const BP_STEPS = [
    { label: "Analyzing your profile...", checkItem: "Profile Analysis" },
    { label: "Calculating vertical potential...", checkItem: "Vertical Potential" },
    { label: "Assessing training readiness...", checkItem: "Training Readiness" },
    { label: "Projecting your timeline...", checkItem: "Projected Timeline" },
    { label: "Determining focus areas...", checkItem: "Focus Areas" },
  ];
  const [bpPercent, setBpPercent] = useState(0);
  const [bpStepIdx, setBpStepIdx] = useState(0);
  const [bpChecked, setBpChecked] = useState<number[]>([]);
  const bp_progress = useRef(new Animated.Value(0)).current;

  // Processing screen animations
  const bp_pulseOpacity = useRef(new Animated.Value(0.15)).current;
  const bp_statusOpacity = useRef(new Animated.Value(1)).current;
  const bp_checkRowOpacity = useRef(BP_STEPS.map(() => new Animated.Value(0))).current;
  const bp_checkRowTranslateY = useRef(BP_STEPS.map(() => new Animated.Value(12))).current;

  // Results screen entrance animations
  const bp_resultsOpacity = useRef(new Animated.Value(0)).current;
  const bp_resultsTranslateY = useRef(new Animated.Value(30)).current;
  const bp_heroScale = useRef(new Animated.Value(0.8)).current;
  const bp_cardOpacities = useRef([0, 1, 2, 3].map(() => new Animated.Value(0))).current;
  const bp_cardTranslateY = useRef([0, 1, 2, 3].map(() => new Animated.Value(20))).current;

  useEffect(() => {
    if (step === 32 && prevStepRef.current !== 33) {
      setBpPercent(0);
      setBpStepIdx(0);
      setBpChecked([]);
      bp_progress.setValue(0);
      bp_pulseOpacity.setValue(0.15);
      bp_statusOpacity.setValue(1);
      bp_checkRowOpacity.forEach(v => v.setValue(0));
      bp_checkRowTranslateY.forEach(v => v.setValue(12));
      // Reset results animations
      bp_resultsOpacity.setValue(0);
      bp_resultsTranslateY.setValue(30);
      bp_heroScale.setValue(0.8);
      bp_cardOpacities.forEach(v => v.setValue(0));
      bp_cardTranslateY.forEach(v => v.setValue(20));
      setBlueprintReady(false);

      const TOTAL_DURATION = 5000;
      const checkpoints = [0.20, 0.40, 0.60, 0.80, 1.0];

      // Smooth continuous progress ring 0→100%
      Animated.timing(bp_progress, {
        toValue: 1,
        duration: TOTAL_DURATION,
        easing: Easing.linear,
        useNativeDriver: false,
      }).start();

      // Pulsing glow behind progress ring
      const pulseLoop = Animated.loop(
        Animated.sequence([
          Animated.timing(bp_pulseOpacity, { toValue: 0.5, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
          Animated.timing(bp_pulseOpacity, { toValue: 0.15, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: false }),
        ])
      );
      pulseLoop.start();

      // Percentage counter via listener
      const listenerId = bp_progress.addListener(({ value }) => {
        setBpPercent(Math.round(value * 100));
      });

      // Staggered checklist + status text animations
      const timers: ReturnType<typeof setTimeout>[] = [];
      checkpoints.forEach((cp, i) => {
        // Fade status text transition
        timers.push(setTimeout(() => {
          Animated.timing(bp_statusOpacity, { toValue: 0, duration: 100, useNativeDriver: false }).start(() => {
            setBpStepIdx(i);
            Animated.timing(bp_statusOpacity, { toValue: 1, duration: 200, useNativeDriver: false }).start();
          });
        }, cp * TOTAL_DURATION - (TOTAL_DURATION * 0.18)));

        // Check off item + animate row entrance
        timers.push(setTimeout(() => {
          setBpChecked(prev => [...prev, i]);
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          Animated.parallel([
            Animated.timing(bp_checkRowOpacity[i], { toValue: 1, duration: 300, useNativeDriver: false }),
            Animated.spring(bp_checkRowTranslateY[i], { toValue: 0, friction: 8, tension: 100, useNativeDriver: false }),
          ]).start();
        }, cp * TOTAL_DURATION));
      });

      // Done — trigger results entrance
      timers.push(setTimeout(() => {
        setBlueprintReady(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

        // Results entrance animations
        Animated.parallel([
          Animated.timing(bp_resultsOpacity, { toValue: 1, duration: 400, useNativeDriver: false }),
          Animated.spring(bp_resultsTranslateY, { toValue: 0, friction: 8, tension: 80, useNativeDriver: false }),
          Animated.spring(bp_heroScale, { toValue: 1, friction: 6, tension: 80, useNativeDriver: false }),
        ]).start();

        // Staggered card entrance
        bp_cardOpacities.forEach((anim, idx) => {
          setTimeout(() => {
            Animated.parallel([
              Animated.timing(anim, { toValue: 1, duration: 300, useNativeDriver: false }),
              Animated.spring(bp_cardTranslateY[idx], { toValue: 0, friction: 8, tension: 100, useNativeDriver: false }),
            ]).start();
          }, idx * 150);
        });
      }, TOTAL_DURATION + 200));

      return () => {
        pulseLoop.stop();
        bp_progress.removeListener(listenerId);
        timers.forEach(t => clearTimeout(t));
      };
    } else if (step === 32 && prevStepRef.current === 33) {
      // Coming back from notifications — show results immediately
      setBlueprintReady(true);
      setBpPercent(100);
      bp_resultsOpacity.setValue(1);
      bp_resultsTranslateY.setValue(0);
      bp_heroScale.setValue(1);
      bp_cardOpacities.forEach(v => v.setValue(1));
      bp_cardTranslateY.forEach(v => v.setValue(0));
    }
    prevStepRef.current = step;
  }, [step]);


  // Persist draft to AsyncStorage whenever the step advances (step >= 1 only).
  // This lets the user resume from where they left off if they close the app.
  useEffect(() => {
    if (step < 1) return;
    saveOnboardingDraft({
      step,
      gender, birthMonth, birthDay, birthYear,
      useMetric, heightValue, weightValue,
      currentVert, vertUnknown, goalVert, goalSkipped,
      experience, trainingDaysSelected, equipment, workoutDuration,
      sport,
      motivation, trainingDuration, position, competitiveLevel,
      goalTimeline, barriers, trainingEnvironment, focusPriority,
      commitmentLevel, referralSource,
      agreedTerms, agreedPrivacy,
      plyoExperience, pastPrograms,
      sleepHours, sleepQuality, nutrition,
      coachingStyle, preferredTime, recoveryHabits,
    });
  }, [step]);

  // Restore draft on mount so the user resumes where they left off.
  useEffect(() => {
    (async () => {
      const draft = await getOnboardingDraft();
      if (!draft || !draft.step || (draft.step as number) < 1) return;
      if (draft.gender !== undefined) setGender(draft.gender as any);
      if (draft.birthMonth !== undefined) setBirthMonth(draft.birthMonth as number);
      if (draft.birthDay !== undefined) setBirthDay(draft.birthDay as number);
      if (draft.birthYear !== undefined) setBirthYear(draft.birthYear as number);
      if (draft.useMetric !== undefined) setUseMetric(draft.useMetric as boolean);
      if (draft.heightValue !== undefined) setHeightValue(draft.heightValue as number);
      if (draft.weightValue !== undefined) setWeightValue(draft.weightValue as number);
      if (draft.currentVert !== undefined) setCurrentVert(draft.currentVert as number);
      if (draft.vertUnknown !== undefined) setVertUnknown(draft.vertUnknown as boolean);
      if (draft.goalVert !== undefined) setGoalVert(draft.goalVert as number);
      if (draft.goalSkipped !== undefined) setGoalSkipped(draft.goalSkipped as boolean);
      if (draft.experience !== undefined) setExperience(draft.experience as any);
      if (draft.trainingDaysSelected !== undefined) setTrainingDaysSelected(draft.trainingDaysSelected as number[]);
      if (draft.equipment !== undefined) setEquipment(draft.equipment as string[]);
      if (draft.workoutDuration !== undefined) setWorkoutDuration(draft.workoutDuration as number);
      if (draft.sport !== undefined) setSport(draft.sport as string);
      if (draft.motivation !== undefined) setMotivation(draft.motivation as string);
      if (draft.trainingDuration !== undefined) setTrainingDuration(draft.trainingDuration as string);
      if (draft.position !== undefined) setPosition(draft.position as string);
      if (draft.competitiveLevel !== undefined) setCompetitiveLevel(draft.competitiveLevel as string);
      if (draft.goalTimeline !== undefined) setGoalTimeline(draft.goalTimeline as string);
      if (draft.barriers !== undefined) setBarriers(draft.barriers as string[]);
      if (draft.trainingEnvironment !== undefined) setTrainingEnvironment(draft.trainingEnvironment as string);
      if (draft.focusPriority !== undefined) setFocusPriority(draft.focusPriority as string);
      if (draft.commitmentLevel !== undefined) setCommitmentLevel(draft.commitmentLevel as string);
      if (draft.referralSource !== undefined) setReferralSource(draft.referralSource as string);
      if (draft.agreedTerms !== undefined) setAgreedTerms(draft.agreedTerms as boolean);
      if (draft.agreedPrivacy !== undefined) setAgreedPrivacy(draft.agreedPrivacy as boolean);
      if (draft.plyoExperience !== undefined) setPlyoExperience(draft.plyoExperience as string);
      if (draft.pastPrograms !== undefined) setPastPrograms(draft.pastPrograms as string[]);
      if (draft.sleepHours !== undefined) setSleepHours(draft.sleepHours as number | null);
      if (draft.sleepQuality !== undefined) setSleepQuality(draft.sleepQuality as string);
      if (draft.nutrition !== undefined) setNutrition(draft.nutrition as string);
      if (draft.coachingStyle !== undefined) setCoachingStyle(draft.coachingStyle as string);
      if (draft.preferredTime !== undefined) setPreferredTime(draft.preferredTime as string);
      if (draft.recoveryHabits !== undefined) setRecoveryHabits(draft.recoveryHabits as string[]);

      // If the user already completed the notification step and was redirected to
      // sign-up, the component may remount due to _layout re-routing on session
      // change. Resume the paywall/build flow instead of showing notifications again.
      if (draft.pendingBuild) {
        pendingBuild.current = true;
        if (session) {
          // Show loading immediately — either isPro is already true and we
          // build now, or the isPro useEffect below triggers the build when
          // RevenueCat finishes updating. Either way, don't flash step 33.
          setLoading(true);
          if (isPro) {
            shouldBuildOnMount.current = true;
          }
          return; // DON'T restore step — stay on loading/generating screen
        }
        // No session yet — fall through and show step 33 so user can sign up
      }

      // Restore step last so all values are in place before the step renders
      setStep(draft.step as number);
    })();
  }, []);

  // After draft restore sets shouldBuildOnMount, wait for state to commit then build.
  useEffect(() => {
    if (shouldBuildOnMount.current) {
      shouldBuildOnMount.current = false;
      handleAuthenticatedSubmit();
    }
  });

  // Resume build when the screen regains focus after returning from sign-up.
  useFocusEffect(
    useCallback(() => {
      if (!pendingBuild.current || !session) return;
      pendingBuild.current = false;
      handleAuthenticatedSubmit();
    }, [session])
  );

  // Recover pending job on mount (handles app crash / reopen).
  //
  // CRITICAL: only resume into the blocking generating screen if the saved job
  // is genuinely still in progress. A stale/failed/missing job must NOT hijack
  // launch — a resume only *polls* an existing job, it never starts a new one,
  // so trapping here means the AI is never called and the user is stuck on
  // "AI coach at work…" forever. So we check the status ONCE first, and the
  // backend now marks any >3-min-old job as "failed" on read, which makes a
  // stale job resolve to the failed/retry path automatically.
  useEffect(() => {
    (async () => {
      const pendingJobId = await getPendingJobId();
      if (!pendingJobId) return;

      // Strip the pendingBuild flag from the saved draft so the draft-restore
      // effect doesn't independently re-force the generating screen.
      const dropPendingBuildFlag = async () => {
        const draft = await getOnboardingDraft();
        if (draft && (draft as any).pendingBuild) {
          delete (draft as any).pendingBuild;
          await saveOnboardingDraft(draft);
        }
      };

      const loadCompletedProgram = async (job: ProgramJob) => {
        if (job.program_id) {
          await saveProgramId(job.program_id);
          try {
            const program = await fetchProgram();
            await saveProgramData(program);
          } catch {}
        } else if (job.program) {
          await saveProgramData(job.program as Program);
        }
        await clearPendingJobId();
        await clearOnboardingDraft();
        await setOnboardingComplete();
        await setPaywallSeen();
        setLoading(false);
        setProgramReady(true);
      };

      // Single status check — do NOT show the generating screen yet.
      let job: ProgramJob;
      try {
        job = await getProgramJobStatus(pendingJobId);
      } catch {
        // Missing / unreachable job — drop it and let the normal flow render.
        await clearPendingJobId();
        await dropPendingBuildFlag();
        return;
      }

      if (job.status === "failed") {
        // Dead job — clear it and surface a one-tap retry instead of trapping
        // the user on an endless poll-only screen.
        await clearPendingJobId();
        await dropPendingBuildFlag();
        setError("Your last program didn't finish. Tap retry to build it now.");
        return;
      }

      if (job.status === "complete") {
        await loadCompletedProgram(job);
        return;
      }

      // Genuinely still in progress — resume the blocking poll.
      setLoading(true);
      setGenStepIdx(job.current_phase > 0 ? job.current_phase : 0);
      try {
        const completedJob = await pollProgramJob(pendingJobId, (j) => {
          if (j.current_phase > 0) setGenStepIdx(j.current_phase);
        });

        if (completedJob.status === "failed") {
          await clearPendingJobId();
          await dropPendingBuildFlag();
          setError("Your program generation failed. Please tap retry.");
          setLoading(false);
          return;
        }

        await loadCompletedProgram(completedJob);
      } catch {
        await clearPendingJobId();
        await dropPendingBuildFlag();
        setLoading(false);
      }
    })();
  }, []);

  function computeAge(): number {
    const year = parseInt(YEARS[birthYear]);
    const month = birthMonth;
    const day = parseInt(DAYS[birthDay]);
    const now = new Date();
    let a = now.getFullYear() - year;
    const md = now.getMonth() - month;
    if (md < 0 || (md === 0 && now.getDate() < day)) a--;
    return a;
  }

  function canProceed(): boolean {
    switch (step) {
      case 0:
        return true;
      // Phase 1: Hook & Identity (1-6)
      case 1:
        return motivation !== "";
      case 2:
        return plyoExperience !== "";
      case 3:
        return sport !== "";
      case 4:
        return position !== "";
      case 5:
        return competitiveLevel !== "";
      case 6:
        return true; // past programs optional
      // Phase 2: Goal Setting (7-12)
      case 7:
        return vertUnknown || currentVert > 0;
      case 8:
        return goalSkipped || goalVert > 0;
      case 9:
        return goalTimeline !== "";
      case 10:
        return barriers.length > 0;
      case 11:
        return gender !== "";
      case 12: {
        const a = computeAge();
        return a >= 13 && a <= 80;
      }
      // Phase 3: Body + Lifestyle (13-18)
      case 13:
        return heightValue > 0;
      case 14:
        return weightValue > 0;
      case 15:
        return experience !== "";
      case 16:
        return true; // sleep duration optional (defaults applied)
      case 17:
        return sleepQuality !== "";
      case 18:
        return nutrition !== "";
      // Phase 4: Program Design (19-27)
      case 19:
        return trainingDuration !== "";
      case 20:
        return trainingDaysSelected.length >= 3 && trainingDaysSelected.length <= 6;
      case 21:
        return workoutDuration > 0;
      case 22:
        return equipment.length > 0;
      case 23:
        return trainingEnvironment !== "";
      case 24:
        return focusPriority !== "";
      case 25:
        return coachingStyle !== "";
      case 26:
        return preferredTime !== "";
      case 27:
        return true; // recovery habits optional
      // Phase 5: Final Stretch (28-33)
      case 28:
        return referralSource !== "";
      case 29:
        return commitmentLevel !== "";
      case 30:
        return agreedTerms && agreedPrivacy;
      case 31:
        return true; // thank you screen, always can proceed
      case 32:
        return blueprintReady; // blueprint, enabled after animations
      case 33:
        return false; // notification step uses its own CTAs (hideNext=true)
      default:
        return false;
    }
  }

  // ─── Blueprint calculation helpers (step 32) ───
  function calcVerticalPotential(): number {
    const age = computeAge();
    const heightIn = useMetric ? heightValue / 2.54 : heightValue;
    const weightLbs = useMetric ? weightValue * 2.20462 : weightValue;

    let base = experience === "beginner" ? 8 : experience === "intermediate" ? 5 : 3;

    let ageMod = age < 16 ? 0.85 : age <= 25 ? 1.1 : age <= 35 ? 1.0 : age <= 45 ? 0.8 : 0.6;

    const bmi = (weightLbs * 703) / (heightIn * heightIn);
    let bmiMod = bmi < 22 ? 1.15 : bmi < 25 ? 1.0 : bmi < 28 ? 0.9 : 0.75;

    let durationMod = 1.0;
    if (trainingDuration === "less_3mo") durationMod = 1.2;
    else if (trainingDuration === "3_6mo") durationMod = 1.1;
    else if (trainingDuration === "1_2yr") durationMod = 0.95;
    else if (trainingDuration === "3yr_plus") durationMod = 0.8;

    return Math.max(2, Math.min(12, Math.round(base * ageMod * bmiMod * durationMod)));
  }

  function calcReadinessScore(): { score: number; label: string } {
    let score = 0;
    const equipCount = equipment.length;
    score += Math.min(25, equipCount * 5 + (equipment.includes("barbell_rack") ? 5 : 0) + (equipment.includes("plyo_box") ? 3 : 0));
    score += Math.min(25, trainingDaysSelected.length * 5);
    if (commitmentLevel === "all_in") score += 25;
    else if (commitmentLevel === "serious") score += 18;
    else if (commitmentLevel === "exploring") score += 10;

    let envScore = trainingEnvironment === "full_gym" ? 15 : trainingEnvironment === "home_gym" ? 12 : trainingEnvironment === "varies" ? 10 : 8;
    const dur = workoutDuration || 45;
    envScore += dur >= 60 ? 10 : dur >= 45 ? 8 : 5;
    score += Math.min(25, envScore);

    score = Math.min(100, Math.max(20, score));
    const label = score >= 85 ? "Elite setup" : score >= 70 ? "Strong foundation" : score >= 50 ? "Good starting point" : "Room to optimize";
    return { score, label };
  }

  function calcTimeline(): string {
    const currentV = vertUnknown ? 20 : currentVert;
    const goalV = goalSkipped ? currentV + 6 : goalVert;
    const gapInches = Math.max(1, goalV - currentV);

    const ratePerWeek = experience === "beginner" ? 0.20 : experience === "intermediate" ? 0.12 : 0.07;
    const days = trainingDaysSelected.length;
    const freqMod = days >= 5 ? 1.2 : days >= 4 ? 1.1 : days >= 3 ? 1.0 : 0.8;
    const commitMod = commitmentLevel === "all_in" ? 1.15 : commitmentLevel === "serious" ? 1.0 : 0.8;

    const adjustedRate = ratePerWeek * freqMod * commitMod;
    const weeks = Math.max(4, Math.min(52, Math.round(gapInches / adjustedRate)));
    return weeks <= 8 ? `~${weeks} weeks` : `~${Math.round(weeks / 4)} months`;
  }

  function calcFocusArea(): { area: string; reason: string } {
    const signals: Record<string, number> = { power: 0, technique: 0, strength: 0, conditioning: 0 };

    if (experience === "beginner") { signals.technique += 3; signals.strength += 2; }
    else if (experience === "intermediate") { signals.power += 2; signals.strength += 2; }
    else { signals.power += 3; signals.technique += 1; }

    if (equipment.includes("barbell_rack")) signals.strength += 2;
    if (equipment.includes("plyo_box")) signals.power += 2;
    if (equipment.includes("bands")) signals.conditioning += 1;
    if (!equipment.includes("barbell_rack") && !equipment.includes("dumbbells")) signals.technique += 2;

    if (focusPriority === "max_vertical") signals.power += 3;
    else if (focusPriority === "explosiveness") { signals.power += 2; signals.conditioning += 1; }
    else if (focusPriority === "strength") signals.strength += 3;
    else { signals.power += 1; signals.strength += 1; signals.technique += 1; }

    if (barriers.includes("plateaued")) signals.power += 2;

    const sorted = Object.entries(signals).sort((a, b) => b[1] - a[1]);
    const top = sorted[0][0];

    const map: Record<string, { area: string; reason: string }> = {
      power: { area: "Power Development", reason: "Your profile suggests max force production is your biggest lever." },
      technique: { area: "Technique Refinement", reason: "Optimizing movement patterns will unlock your next level." },
      strength: { area: "Strength Foundation", reason: "Building raw strength will create a platform for explosive gains." },
      conditioning: { area: "Athletic Conditioning", reason: "Improving work capacity will let you sustain higher training loads." },
    };
    return map[top];
  }

  function buildProfile(): AthleteProfile {
    const totalInches = useMetric
      ? heightValue / 2.54
      : heightValue;
    const weightLbs = useMetric
      ? weightValue * 2.20462
      : weightValue;
    return {
      gender: gender as "male" | "female" | "other",
      age: computeAge(),
      height_inches: Math.round(totalInches * 10) / 10,
      weight_lbs: Math.round(weightLbs * 10) / 10,
      current_vertical_inches: vertUnknown ? null : currentVert,
      vertical_goal_inches: goalSkipped ? null : goalVert,
      experience_level: experience as "beginner" | "intermediate" | "advanced",
      training_days_per_week: trainingDays,
      training_days: trainingDaysSelected,
      equipment,
      workout_duration_minutes: workoutDuration || undefined,
      sport,
      name: "Athlete",
      motivation: motivation || undefined,
      training_duration: trainingDuration || undefined,
      position: position || undefined,
      competitive_level: competitiveLevel || undefined,
      goal_timeline: goalTimeline || undefined,
      barriers: barriers.length > 0 ? barriers : undefined,
      training_environment: trainingEnvironment || undefined,
      focus_priority: focusPriority || undefined,
      commitment_level: commitmentLevel || undefined,
      plyo_experience: plyoExperience || undefined,
      past_programs: pastPrograms.length > 0 ? pastPrograms : undefined,
      sleep_hours: sleepHours,
      sleep_quality: sleepQuality || undefined,
      nutrition: nutrition || undefined,
      coaching_style: coachingStyle || undefined,
      preferred_training_time: preferredTime || undefined,
      recovery_habits: recoveryHabits.length > 0 ? recoveryHabits : undefined,
    };
  }

  async function handleAuthenticatedSubmit({ skipPaywallGate = false }: { skipPaywallGate?: boolean } = {}) {
    if (!skipPaywallGate && !isPro) {
      setLoading(false); // clear any loading state set by draft-restore path
      setInlinePaywallStep('intro');
      return;
    }
    setLoading(true);
    setError(null);
    setGenStepIdx(0);

    const profile = buildProfile();
    try {
      // 1. Start the job (returns immediately)
      const { job_id } = await startProgramGeneration(profile);
      await savePendingJobId(job_id);

      // 2. Poll for completion with real progress updates
      const completedJob = await pollProgramJob(job_id, (job) => {
        if (job.current_phase > 0) {
          setGenStepIdx(job.current_phase);
        }
      });

      if (completedJob.status === "failed") {
        throw new Error(completedJob.error_message || "Program generation failed");
      }

      // 3. Save results
      const programId = completedJob.program_id!;
      await saveProfile(profile);
      await saveUserId(session!.user.id);
      await saveProgramId(programId);

      // Pre-cache the full program
      try {
        const program = await fetchProgram();
        await saveProgramData(program);
      } catch {
        // Non-critical — Train screen will fetch on mount as fallback
      }

      await clearPendingJobId();
      await clearOnboardingDraft();
      await setOnboardingComplete();
      await setPaywallSeen();
      // Schedule on-device workout reminders now that the profile is saved.
      // No-ops if notification permission hasn't been granted yet — the step
      // 33 opt-in re-runs scheduling once permission is granted.
      scheduleWorkoutReminders(profile).catch(() => {});
      scheduleInactivityReminder().catch(() => {});
      setLoading(false);
      setProgramReady(true);
    } catch (err: any) {
      const msg = err.message || "";

      // Expired/invalid session — clear it and redirect to sign-up
      if (msg.includes("(401)") || msg.includes("Not authenticated")) {
        if (authRetries.current < 1) {
          authRetries.current += 1;
          pendingBuild.current = true;
          setLoading(false);
          setError(null);
          router.push("/(auth)/sign-in");
          return;
        }
      }
      authRetries.current = 0;

      if (msg.includes("credit balance") || msg.includes("billing")) {
        setError("Our servers are temporarily unavailable. Please try again later.");
      } else if (msg.includes("Network request failed") || msg.includes("fetch")) {
        setError("No internet connection. Check your network and try again.");
      } else {
        console.error("Onboard error:", msg);
        const detail = msg.match(/\(\d+\):\s*(.*)/s)?.[1] || "";
        const shortDetail = detail.length > 120 ? detail.slice(0, 120) + "..." : detail;
        setError(`Something went wrong building your program.${shortDetail ? `\n${shortDetail}` : ""}\nTap retry to try again.`);
      }
      await clearPendingJobId();
      setLoading(false);
    }
  }


  function handleCreateAccount() {
    pendingBuild.current = true;
    // Persist pendingBuild so it survives component remount (caused by _layout
    // re-routing to /(onboarding) when session changes after sign-up).
    saveOnboardingDraft({
      step, gender, birthMonth, birthDay, birthYear,
      useMetric, heightValue, weightValue,
      currentVert, vertUnknown, goalVert, goalSkipped,
      experience, trainingDaysSelected, equipment, workoutDuration,
      sport,
      motivation, trainingDuration, position, competitiveLevel,
      goalTimeline, barriers, trainingEnvironment, focusPriority,
      commitmentLevel, referralSource,
      agreedTerms, agreedPrivacy,
      plyoExperience, pastPrograms,
      sleepHours, sleepQuality, nutrition,
      coachingStyle, preferredTime, recoveryHabits,
      pendingBuild: true,
    });
    if (session) {
      // Paywall is shown inline before generation if user is not yet Pro
      handleAuthenticatedSubmit();
    } else {
      // No session — navigate to sign-up. useFocusEffect picks up after return.
      router.push("/(auth)/sign-in");
    }
  }

  function handleNext() {
    if (step === TOTAL_STEPS) {
      handleCreateAccount();
    } else {
      // Block users under 13
      if (step === 12 && computeAge() < 13) {
        Alert.alert("Age Requirement", "JumpKit is not available for users under 13 years old.");
        return;
      }
      // Show info interstitials at phase transition points
      if (step === 6) {
        setInterstitialId("results_preview");
        return;
      }
      if (step === 8) {
        setInterstitialId("goal_projection");
        return;
      }
      if (step === 10) {
        setInterstitialId("athletes_like_you");
        return;
      }
      if (step === 18) {
        setInterstitialId("social_proof");
        return;
      }
      if (step === 30) {
        setInterstitialId("plan_preview");
        return;
      }
      // Auto-skip position step if sport has no positions
      if (step === 3 && !POSITION_OPTIONS[sport]) {
        setStep(5); // skip step 4 (position), go to step 5 (competitive level)
        return;
      }
      // When advancing to the goal step, ensure goalVert >= currentVert
      if (step === 7 && !vertUnknown && goalVert < currentVert) {
        setGoalVert(currentVert + 4);
      }
      setStep((prev) => prev + 1);
    }
  }

  function handleBack() {
    // Return to interstitial screens when going back. Reset skip flags inline so they
    // fire even when an interstitial gates the transition (goalSkipped, vertUnknown).
    if (step === 7) { setInterstitialId("results_preview"); return; }
    if (step === 9) { setGoalSkipped(false); setInterstitialId("goal_projection"); return; }
    if (step === 11) { setInterstitialId("athletes_like_you"); return; }
    if (step === 19) { setInterstitialId("social_proof"); return; }
    if (step === 31) { setInterstitialId("plan_preview"); return; }
    // Reset vertUnknown when returning from goal vert (step 8) to current vert (step 7)
    if (step === 8) setVertUnknown(false);
    // Skip back over position step if sport has no positions
    if (step === 5 && !POSITION_OPTIONS[sport]) {
      setStep(3);
      return;
    }
    if (step > 1) setStep((prev) => prev - 1);
  }

  function toggleEquipment(val: string) {
    setEquipment((prev) =>
      prev.includes(val) ? prev.filter((v) => v !== val) : [...prev, val]
    );
  }

  // Account choice is now step 32 in the onboarding flow

  // ─── Inline Paywall Step 1: Bell intro ───
  if (inlinePaywallStep === 'intro') {
    // Use RevenueCat's localized priceString so it matches the user's App Store
    // country/currency. No hardcoded fallback or derived per-month (that
    // hardcoded a "$" and broke in non-USD locales); hidden until it loads.
    const yearlyPrice =
      offerings?.current?.annual?.product?.priceString ?? null;

    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        {/* Top bar */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 12 }}>
          <TouchableOpacity onPress={() => setInlinePaywallStep(null)} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color={colors.ink} />
          </TouchableOpacity>
          <TouchableOpacity
            hitSlop={12}
            disabled={restoringIntro}
            onPress={async () => {
              if (restoringIntro) return;
              setRestoringIntro(true);
              try {
                const nowPro = await restorePurchases();
                if (nowPro) {
                  // Already subscribed — skip the paywall and build the program.
                  setInlinePaywallStep(null);
                  await setPaywallSeen();
                  handleAuthenticatedSubmit({ skipPaywallGate: true });
                } else {
                  Alert.alert(
                    "No purchases found",
                    "We couldn't find a previous subscription to restore on this Apple ID.",
                  );
                }
              } catch {
                Alert.alert(
                  "Restore failed",
                  "Something went wrong. Check your connection and try again.",
                );
              } finally {
                setRestoringIntro(false);
              }
            }}
          >
            {restoringIntro ? (
              <ActivityIndicator size="small" color={colors.ink3} />
            ) : (
              <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.ink3 }}>Restore</Text>
            )}
          </TouchableOpacity>
        </View>

        {/* Center */}
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32 }}>
          <Text style={{ fontFamily: fonts.display700, fontSize: 28, lineHeight: 36, color: colors.ink, textAlign: 'center', marginBottom: -20, zIndex: 1 }}>
            We'll send you{"\n"}a reminder before your{"\n"}free trial ends
          </Text>
          <ExpoImage
            source={require("../../assets/images/bell.gif")}
            style={{ width: 400, height: 400 }}
            contentFit="contain"
            autoplay
          />
        </View>

        {/* Bottom */}
        <View style={{ paddingHorizontal: 24, paddingBottom: 28 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginBottom: 14 }}>
            <Ionicons name="checkmark" size={20} color={colors.ink} />
            <Text style={{ fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.ink }}>No Payment Due Now</Text>
          </View>
          <TouchableOpacity
            style={{ backgroundColor: colors.apex, borderRadius: radii.md, paddingVertical: 16, alignItems: 'center', marginBottom: 12 }}
            onPress={async () => {
              try {
                const current = await Notifications.getPermissionsAsync();
                if (current.status === "undetermined") {
                  await Notifications.requestPermissionsAsync();
                }
              } catch (e) {
                if (__DEV__) console.warn("[trial-intro] permission request failed:", e);
              }
              setInlinePaywallStep('rc');
            }}
            activeOpacity={0.85}
          >
            <Text style={{ fontFamily: fonts.displaySemiBold, fontSize: 17, color: colors.white }}>Start Free Trial</Text>
          </TouchableOpacity>
          {yearlyPrice && (
            <Text style={{ fontFamily: fonts.body, fontSize: 13, color: colors.ink3, textAlign: 'center' }}>
              Just {yearlyPrice} per year
            </Text>
          )}
        </View>
      </SafeAreaView>
    );
  }

  // ─── Inline Paywall Step 2: RevenueCat paywall ───
  if (inlinePaywallStep === 'rc') {
    return (
      <View style={{ flex: 1, backgroundColor: colors.white }}>
        <RevenueCatUI.Paywall
          options={{ displayCloseButton: true }}
          onDismiss={() => setInlinePaywallStep('intro')}
          onPurchaseCompleted={async () => {
            setInlinePaywallStep(null);
            await setPaywallSeen();
            handleAuthenticatedSubmit({ skipPaywallGate: true });
          }}
          onRestoreCompleted={async ({ customerInfo }) => {
            const active =
              typeof customerInfo.entitlements.active[PRO_ENTITLEMENT] !== "undefined";
            if (active) {
              setInlinePaywallStep(null);
              await setPaywallSeen();
              handleAuthenticatedSubmit({ skipPaywallGate: true });
            } else {
              Alert.alert(
                "No purchases found",
                "We couldn't find a previous subscription to restore on this Apple ID.",
              );
            }
          }}
        />
      </View>
    );
  }

  // ─── Program Ready ───
  if (programReady) {
    return (
      <ProgramReadyScreen
        currentVert={vertUnknown ? 0 : currentVert}
        goalVert={goalSkipped ? 0 : goalVert}
        trainingDays={trainingDays}
        onStart={() => router.replace("/(tabs)")}
      />
    );
  }

  // ─── Loading/Generating screen ───
  if (loading || error) {
    return (
      <GeneratingScreen
        genStepIdx={genStepIdx}
        error={error}
        onRetry={handleAuthenticatedSubmit}
      />
    );
  }

  // ─── Info interstitials (sprinkled between form steps) ───
  if (interstitialId) {
    const nextStepMap: Record<string, number> = {
      results_preview: 7,
      goal_projection: 9,
      athletes_like_you: 11,
      social_proof: 19,
      plan_preview: 31,
    };
    return (
      <InfoSlide
        slideId={interstitialId}
        sport={sport}
        motivation={motivation}
        currentVert={currentVert}
        goalVert={goalVert}
        vertUnknown={vertUnknown}
        goalSkipped={goalSkipped}
        competitiveLevel={competitiveLevel}
        goalTimeline={goalTimeline}
        useMetric={useMetric}
        age={computeAge()}
        heightValue={heightValue}
        weightValue={weightValue}
        experience={experience}
        trainingDaysCount={trainingDaysSelected.length}
        workoutDuration={workoutDuration}
        equipment={equipment}
        trainingEnvironment={trainingEnvironment}
        focusPriority={focusPriority}
        onContinue={() => {
          const nextStep = nextStepMap[interstitialId];
          setInterstitialId(null);
          setStep(nextStep);
        }}
        onBack={() => {
          const prevStepMap: Record<string, number> = {
            results_preview: 6,
            goal_projection: 8,
            athletes_like_you: 10,
            social_proof: 18,
            plan_preview: 30,
          };
          setInterstitialId(null);
          setStep(prevStepMap[interstitialId] ?? step);
        }}
      />
    );
  }

  // ─── Step 0: Welcome carousel ───
  if (step === 0) {
    const slide = WELCOME_SLIDES[welcomePage];
    const isLastSlide = welcomePage === WELCOME_SLIDES.length - 1;
    const heroes = [
      <PhotoHero key={0} />,
      <AnalysisHero key={1} />,
      <AdaptiveHero key={2} />,
    ];

    return (
      <View style={s.welcomeContainer}>
        {/* Full-bleed hero fills entire screen */}
        {heroes[welcomePage]}

        {/* Text + CTA overlaid at bottom */}
        <View style={s.overlayContent} pointerEvents="box-none">
          <View style={s.overlayTextBlock}>
            <Text style={s.overlayTitle}>
              {slide.titleParts[0]}
              <Text style={{ color: slide.titleAccent }}>{slide.titleParts[1]}</Text>
            </Text>
            <Text style={s.overlaySubtitle}>{slide.subtitle}</Text>
          </View>

          <View style={s.overlayBottom}>
            <View style={s.dotsRow}>
              {[0, 1, 2].map((i: number) => {
                const isActive = i === welcomePage;
                const isPast = i < welcomePage;
                return (
                  <View
                    key={i}
                    style={[
                      s.dot,
                      isActive && s.dotActiveLight,
                      !isActive && !isPast && s.dotLight,
                      isPast && s.dotPastLight,
                    ]}
                  />
                );
              })}
            </View>
            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
                if (isLastSlide) handleNext();
                else setWelcomePage(welcomePage + 1);
              }}
              style={s.ctaBtn}
              activeOpacity={0.85}
            >
              <Text style={s.ctaBtnText}>{slide.cta}</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push("/(auth)/sign-in")} style={{ paddingVertical: 8 }}>
              <Text style={s.textLinkLight}>
                Already have an account?{" "}
                <Text style={s.textLinkLightAccent}>Sign In</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // ─── Steps 1-10 ───
  function toggleBarrier(val: string) {
    setBarriers((prev) =>
      prev.includes(val) ? prev.filter((v) => v !== val) : [...prev, val]
    );
  }

  function selectReferral(val: string) {
    setReferralSource(referralSource === val ? "" : val);
  }

  const stepContent = () => {
    switch (step) {
      // ─── Phase 1: Hook & Identity (1-6) ───
      case 1:
        return (
          <View style={s.selectGrid}>
            {MOTIVATION_OPTIONS.map((opt) => {
              const isSelected = motivation === opt.value;
              const icons: Record<string, React.ReactNode> = {
                dunk: <BasketballIcon color={isSelected ? colors.apex : colors.ink3} />,
                game_performance: <GameIcon color={isSelected ? colors.apex : colors.ink3} />,
                contest: <TrophyIcon color={isSelected ? colors.apex : colors.ink3} />,
                athleticism: <IntermediateIcon color={isSelected ? colors.apex : colors.ink3} />,
                comeback: <ComebackIcon color={isSelected ? colors.apex : colors.ink3} />,
              };
              return (
                <SelectionCard
                  key={opt.value}
                  label={opt.label}
                  description={opt.description}
                  selected={isSelected}
                  onPress={() => setMotivation(opt.value)}
                  icon={icons[opt.value]}
                  horizontal
                />
              );
            })}
          </View>
        );

      case 2:
        return (
          <View style={s.selectGrid}>
            {PLYO_EXPERIENCE_OPTIONS.map((opt) => {
              const isSelected = plyoExperience === opt.value;
              return (
                <SelectionCard
                  key={opt.value}
                  label={opt.label}
                  description={opt.description}
                  selected={isSelected}
                  onPress={() => setPlyoExperience(opt.value)}
                />
              );
            })}
          </View>
        );

      case 3:
        return (
          <View style={s.twoColGrid}>
            {SPORT_OPTIONS.map((sp) => {
              const IconComp = SPORT_ICONS[sp];
              const isSelected = sport === sp;
              return (
                <View key={sp} style={s.twoColItem}>
                  <SelectionCard
                    label={sp}
                    selected={isSelected}
                    onPress={() => { setSport(sp); setPosition(""); setCompetitiveLevel(""); }}
                    icon={IconComp ? <IconComp color={isSelected ? colors.apex : colors.ink3} /> : undefined}
                    iconSize="sm"
                    compact
                  />
                </View>
              );
            })}
          </View>
        );

      case 4: {
        const positions = POSITION_OPTIONS[sport] || [];
        return (
          <View style={s.twoColGrid}>
            {positions.map((pos) => {
              const isSelected = position === pos.value;
              return (
                <View key={pos.value} style={s.twoColItem}>
                  <SelectionCard
                    label={pos.label}
                    selected={isSelected}
                    onPress={() => setPosition(pos.value)}
                    compact
                  />
                </View>
              );
            })}
          </View>
        );
      }

      case 5: {
        const levelOptions = sport === "General Fitness"
          ? FITNESS_LEVEL_OPTIONS
          : COMPETITIVE_LEVEL_OPTIONS;
        return (
          <View style={s.selectGrid}>
            {levelOptions.map((opt) => {
              const isSelected = competitiveLevel === opt.value;
              return (
                <SelectionCard
                  key={opt.value}
                  label={opt.label}
                  description={opt.description}
                  selected={isSelected}
                  onPress={() => setCompetitiveLevel(opt.value)}
                />
              );
            })}
          </View>
        );
      }

      case 6:
        return (
          <View style={s.barrierColumn}>
            {PAST_PROGRAM_OPTIONS.map((opt) => {
              const selected = pastPrograms.includes(opt.value);
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setPastPrograms((prev) =>
                      prev.includes(opt.value)
                        ? prev.filter((v) => v !== opt.value)
                        : [...prev, opt.value]
                    );
                  }}
                  style={[s.barrierCard, selected && s.barrierCardActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[s.barrierLabel, selected && s.barrierLabelActive]}>
                    {opt.label}
                  </Text>
                  <View style={[s.barrierCheck, selected && s.barrierCheckActive]}>
                    {selected && (
                      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                        <Polyline
                          points="4 12 10 18 20 6"
                          stroke={colors.white}
                          strokeWidth={3}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        );

      // ─── Phase 2: Goal Setting + Body (7-12) ───
      case 7:
        return (
          <>
            <View style={s.unitToggle}>
              <TouchableOpacity
                onPress={toggleToMetric}
                style={[s.unitToggleBtn, useMetric && s.unitToggleBtnActive]}
              >
                <Text style={[s.unitToggleBtnText, useMetric && s.unitToggleBtnTextActive]}>
                  CM
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleToImperial}
                style={[s.unitToggleBtn, !useMetric && s.unitToggleBtnActive]}
              >
                <Text style={[s.unitToggleBtnText, !useMetric && s.unitToggleBtnTextActive]}>
                  IN
                </Text>
              </TouchableOpacity>
            </View>
            {!vertUnknown && (
              <RulerSlider
                min={useMetric ? 20 : 8}
                max={useMetric ? 120 : 48}
                step={1}
                value={currentVert}
                onChange={setCurrentVert}
                formatValue={(v) => String(v)}
                unit={useMetric ? "cm" : "Current Vertical"}
                unitLabel="Current Vertical"
              />
            )}
          </>
        );

      case 8:
        return (
          <>
            <View style={s.unitToggle}>
              <TouchableOpacity
                onPress={toggleToMetric}
                style={[s.unitToggleBtn, useMetric && s.unitToggleBtnActive]}
              >
                <Text style={[s.unitToggleBtnText, useMetric && s.unitToggleBtnTextActive]}>
                  CM
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleToImperial}
                style={[s.unitToggleBtn, !useMetric && s.unitToggleBtnActive]}
              >
                <Text style={[s.unitToggleBtnText, !useMetric && s.unitToggleBtnTextActive]}>
                  IN
                </Text>
              </TouchableOpacity>
            </View>
            {!goalSkipped && (
              <RulerSlider
                min={vertUnknown ? (useMetric ? 40 : 16) : currentVert}
                max={useMetric ? 150 : 60}
                step={1}
                value={goalVert}
                onChange={setGoalVert}
                formatValue={(v) => String(v)}
                unit={useMetric ? "cm" : "Target Vertical"}
                unitLabel="Target Vertical"
              />
            )}
          </>
        );

      case 9:
        return (
          <TimelineSlider
            options={GOAL_TIMELINE_OPTIONS}
            selectedValue={goalTimeline}
            onChange={setGoalTimeline}
            useMetric={useMetric}
          />
        );

      case 10:
        return (
          <View style={s.barrierColumn}>
            {BARRIER_OPTIONS.map((opt) => {
              const selected = barriers.includes(opt.value);
              const IconComponent = BARRIER_ICONS[opt.value];
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    toggleBarrier(opt.value);
                  }}
                  style={[s.barrierCard, selected && s.barrierCardActive]}
                  activeOpacity={0.8}
                >
                  <View style={[s.barrierIcon, selected && s.barrierIconActive]}>
                    {IconComponent && <IconComponent color={selected ? colors.apex : colors.ink3} />}
                  </View>
                  <Text style={[s.barrierLabel, selected && s.barrierLabelActive]}>
                    {opt.label}
                  </Text>
                  <View style={[s.barrierCheck, selected && s.barrierCheckActive]}>
                    {selected && (
                      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                        <Polyline
                          points="4 12 10 18 20 6"
                          stroke={colors.white}
                          strokeWidth={3}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        );

      // ─── Phase 2: Goal Setting → Demographics (gender at 11) ───
      case 11:
        return (
          <View style={s.selectGrid}>
            <SelectionCard
              label="Male"
              selected={gender === "male"}
              onPress={() => setGender("male")}
              icon={<MaleIcon color={gender === "male" ? colors.apex : colors.ink3} />}
              horizontal
            />
            <SelectionCard
              label="Female"
              selected={gender === "female"}
              onPress={() => setGender("female")}
              icon={<FemaleIcon color={gender === "female" ? colors.apex : colors.ink3} />}
              horizontal
            />
            <SelectionCard
              label="Skip"
              selected={gender === "other"}
              onPress={() => setGender("other")}
              icon={<OtherIcon color={gender === "other" ? colors.apex : colors.ink3} />}
              horizontal
            />
          </View>
        );

      case 12:
        return (
          <View style={s.pickerRow}>
            <View style={s.pickerColumn}>
              <Text style={s.pickerLabel}>MONTH</Text>
              <ScrollPicker
                items={MONTHS}
                selectedIndex={birthMonth}
                onSelect={setBirthMonth}
                width={85}
              />
            </View>
            <View style={s.pickerColumn}>
              <Text style={s.pickerLabel}>DAY</Text>
              <ScrollPicker
                items={DAYS}
                selectedIndex={birthDay}
                onSelect={setBirthDay}
                width={65}
              />
            </View>
            <View style={s.pickerColumn}>
              <Text style={s.pickerLabel}>YEAR</Text>
              <ScrollPicker
                items={YEARS}
                selectedIndex={birthYear}
                onSelect={setBirthYear}
                width={85}
              />
            </View>
          </View>
        );

      case 13:
        return (
          <>
            <View style={s.unitToggle}>
              <TouchableOpacity
                onPress={toggleToMetric}
                style={[s.unitToggleBtn, useMetric && s.unitToggleBtnActive]}
              >
                <Text style={[s.unitToggleBtnText, useMetric && s.unitToggleBtnTextActive]}>
                  CM
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleToImperial}
                style={[s.unitToggleBtn, !useMetric && s.unitToggleBtnActive]}
              >
                <Text style={[s.unitToggleBtnText, !useMetric && s.unitToggleBtnTextActive]}>
                  FT / IN
                </Text>
              </TouchableOpacity>
            </View>
            <RulerSlider
              min={useMetric ? 120 : 48}
              max={useMetric ? 220 : 84}
              step={1}
              value={heightValue}
              onChange={setHeightValue}
              formatValue={(v) => {
                if (useMetric) return String(v);
                const ft = Math.floor(v / 12);
                const inches = v % 12;
                return `${ft}'${inches}"`;
              }}
              unit={useMetric ? "cm" : "Feet & Inches"}
            />
          </>
        );

      case 14:
        return (
          <>
            <View style={s.unitToggle}>
              <TouchableOpacity
                onPress={toggleToMetric}
                style={[s.unitToggleBtn, useMetric && s.unitToggleBtnActive]}
              >
                <Text style={[s.unitToggleBtnText, useMetric && s.unitToggleBtnTextActive]}>
                  KG
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={toggleToImperial}
                style={[s.unitToggleBtn, !useMetric && s.unitToggleBtnActive]}
              >
                <Text style={[s.unitToggleBtnText, !useMetric && s.unitToggleBtnTextActive]}>
                  LBS
                </Text>
              </TouchableOpacity>
            </View>
            <RulerSlider
              min={useMetric ? 40 : 80}
              max={useMetric ? 150 : 330}
              step={1}
              value={weightValue}
              onChange={setWeightValue}
              formatValue={(v) => String(v)}
              unit={useMetric ? "Kilograms" : "Pounds"}
              orientation="horizontal"
            />
          </>
        );

      case 15:
        return (
          <View style={s.selectGrid}>
            <SelectionCard
              label="Beginner"
              selected={experience === "beginner"}
              onPress={() => setExperience("beginner")}
            />
            <SelectionCard
              label="Intermediate"
              selected={experience === "intermediate"}
              onPress={() => setExperience("intermediate")}
            />
            <SelectionCard
              label="Advanced"
              selected={experience === "advanced"}
              onPress={() => setExperience("advanced")}
            />
          </View>
        );

      // ─── Phase 3 cont.: Lifestyle (16-18) ───
      case 16:
        return (
          <RulerSlider
            min={4}
            max={10}
            step={0.5}
            value={sleepHours ?? 7.5}
            onChange={(v) => setSleepHours(v)}
            formatValue={(v) => v.toFixed(1)}
            unit="hrs / night"
            unitLabel="Sleep duration"
          />
        );

      case 17:
        return (
          <View style={s.selectGrid}>
            {SLEEP_QUALITY_OPTIONS.map((opt) => {
              const isSelected = sleepQuality === opt.value;
              return (
                <SelectionCard
                  key={opt.value}
                  label={opt.label}
                  description={opt.description}
                  selected={isSelected}
                  onPress={() => setSleepQuality(opt.value)}
                />
              );
            })}
          </View>
        );

      case 18:
        return (
          <View style={s.selectGrid}>
            {NUTRITION_OPTIONS.map((opt) => {
              const isSelected = nutrition === opt.value;
              return (
                <SelectionCard
                  key={opt.value}
                  label={opt.label}
                  description={opt.description}
                  selected={isSelected}
                  onPress={() => setNutrition(opt.value)}
                />
              );
            })}
          </View>
        );

      // ─── Phase 4: Program Design (19-27) ───
      case 19:
        return (
          <View style={s.selectGrid}>
            {TRAINING_DURATION_OPTIONS.map((opt) => {
              const isSelected = trainingDuration === opt.value;
              return (
                <SelectionCard
                  key={opt.value}
                  label={opt.label}
                  description={opt.description}
                  selected={isSelected}
                  onPress={() => setTrainingDuration(opt.value)}
                />
              );
            })}
          </View>
        );

      case 20:
        return (
          <View style={s.dayPickerColumn}>
            {DAY_LABELS_FULL.map((label, i) => {
              const dayNum = i + 1;
              const selected = trainingDaysSelected.includes(dayNum);
              return (
                <TouchableOpacity
                  key={dayNum}
                  onPress={() => {
                    setTrainingDaysSelected((prev) =>
                      selected
                        ? prev.filter((d) => d !== dayNum)
                        : [...prev, dayNum].sort()
                    );
                  }}
                  style={[s.dayCard, selected && s.dayCardActive]}
                  activeOpacity={0.8}
                >
                  <View style={[s.dayIndicator, selected && s.dayIndicatorActive]}>
                    <Text style={[s.dayAbbrev, selected && s.dayAbbrevActive]}>
                      {DAY_LABELS[i]}
                    </Text>
                  </View>
                  <Text style={[s.dayFullLabel, selected && s.dayFullLabelActive]}>
                    {label}
                  </Text>
                  <View style={[s.dayCheck, selected && s.dayCheckActive]}>
                    {selected && (
                      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                        <Polyline
                          points="4 12 10 18 20 6"
                          stroke={colors.white}
                          strokeWidth={3}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
            <Text style={s.dayHint}>
              {trainingDaysSelected.length < 3
                ? `Select at least ${3 - trainingDaysSelected.length} more`
                : trainingDaysSelected.length > 6
                ? "Rest is essential — select up to 6 days"
                : `${trainingDaysSelected.length} days selected`}
            </Text>
          </View>
        );

      case 21:
        return (
          <View style={s.durList}>
            {DURATION_OPTIONS.map((opt) => {
              const isSelected = workoutDuration === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  activeOpacity={0.7}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setWorkoutDuration(opt.value);
                  }}
                  style={[
                    s.durCard,
                    isSelected && s.durCardSelected,
                  ]}
                >
                  <View style={s.durLeft}>
                    <Text
                      style={[
                        s.durValue,
                        isSelected && s.durValueSelected,
                      ]}
                    >
                      {opt.value}
                    </Text>
                    <Text
                      style={[
                        s.durUnit,
                        isSelected && s.durUnitSelected,
                      ]}
                    >
                      min
                    </Text>
                  </View>
                  <View style={s.durRight}>
                    <Text
                      style={[
                        s.durLabel,
                        isSelected && s.durLabelSelected,
                      ]}
                    >
                      {opt.description}
                    </Text>
                    {opt.recommended && (
                      <View style={[s.durBadge, isSelected && s.durBadgeSelected]}>
                        <Text style={[s.durBadgeText, isSelected && s.durBadgeTextSelected]}>
                          RECOMMENDED
                        </Text>
                      </View>
                    )}
                  </View>
                  <View
                    style={[
                      s.durRadio,
                      isSelected && s.durRadioSelected,
                    ]}
                  >
                    {isSelected && <View style={s.durRadioDot} />}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        );

      case 22:
        return (
          <View style={s.twoColGrid}>
            {EQUIPMENT_OPTIONS.map((eq) => {
              const IconComp = EQUIPMENT_ICONS[eq.value];
              const isSelected = equipment.includes(eq.value);
              return (
                <View key={eq.value} style={s.twoColItem}>
                  <SelectionCard
                    label={eq.label}
                    description={EQUIPMENT_DESCS[eq.value]}
                    selected={isSelected}
                    onPress={() => toggleEquipment(eq.value)}
                    icon={IconComp ? <IconComp color={isSelected ? colors.apex : colors.ink3} /> : undefined}
                    compact
                  />
                </View>
              );
            })}
          </View>
        );

      case 23:
        return (
          <View style={s.twoColGrid}>
            {ENVIRONMENT_OPTIONS.map((opt) => {
              const isSelected = trainingEnvironment === opt.value;
              const icons: Record<string, React.ReactNode> = {
                full_gym: <GymIcon color={isSelected ? colors.apex : colors.ink3} />,
                home_gym: <HomeGymIcon color={isSelected ? colors.apex : colors.ink3} />,
                court_field: <FieldIcon color={isSelected ? colors.apex : colors.ink3} />,
                varies: <MapPinIcon color={isSelected ? colors.apex : colors.ink3} />,
              };
              return (
                <View key={opt.value} style={s.twoColItem}>
                  <SelectionCard
                    label={opt.label}
                    selected={isSelected}
                    onPress={() => setTrainingEnvironment(opt.value)}
                    icon={icons[opt.value]}
                    iconSize="sm"
                    compact
                  />
                </View>
              );
            })}
          </View>
        );

      case 24:
        return (
          <View style={s.selectGrid}>
            {FOCUS_OPTIONS.map((opt) => {
              const isSelected = focusPriority === opt.value;
              const IconComp = FOCUS_ICONS[opt.value] || TargetIcon;
              return (
                <SelectionCard
                  key={opt.value}
                  label={opt.label}
                  description={opt.description}
                  selected={isSelected}
                  onPress={() => setFocusPriority(opt.value)}
                  icon={<IconComp color={isSelected ? colors.apex : colors.ink3} />}
                  horizontal
                />
              );
            })}
          </View>
        );

      case 25:
        return (
          <View style={s.selectGrid}>
            {COACHING_STYLE_OPTIONS.map((opt) => {
              const isSelected = coachingStyle === opt.value;
              return (
                <SelectionCard
                  key={opt.value}
                  label={opt.label}
                  description={opt.description}
                  selected={isSelected}
                  onPress={() => setCoachingStyle(opt.value)}
                />
              );
            })}
          </View>
        );

      case 26:
        return (
          <View style={s.twoColGrid}>
            {TRAINING_TIME_OPTIONS.map((opt) => {
              const isSelected = preferredTime === opt.value;
              return (
                <View key={opt.value} style={s.twoColItem}>
                  <SelectionCard
                    label={opt.label}
                    selected={isSelected}
                    onPress={() => setPreferredTime(opt.value)}
                    compact
                  />
                </View>
              );
            })}
          </View>
        );

      case 27:
        return (
          <View style={s.barrierColumn}>
            {RECOVERY_HABIT_OPTIONS.map((opt) => {
              const selected = recoveryHabits.includes(opt.value);
              return (
                <TouchableOpacity
                  key={opt.value}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setRecoveryHabits((prev) => {
                      // "none" is mutually exclusive with the others
                      if (opt.value === "none") {
                        return prev.includes("none") ? [] : ["none"];
                      }
                      const without_none = prev.filter((v) => v !== "none");
                      return without_none.includes(opt.value)
                        ? without_none.filter((v) => v !== opt.value)
                        : [...without_none, opt.value];
                    });
                  }}
                  style={[s.barrierCard, selected && s.barrierCardActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[s.barrierLabel, selected && s.barrierLabelActive]}>
                    {opt.label}
                  </Text>
                  <View style={[s.barrierCheck, selected && s.barrierCheckActive]}>
                    {selected && (
                      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                        <Polyline
                          points="4 12 10 18 20 6"
                          stroke={colors.white}
                          strokeWidth={3}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    )}
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        );

      // ─── Phase 5: Final Stretch (28-33) ───
      case 28: {
        const referralIcons: Record<string, (color: string) => React.ReactNode> = {
          instagram: (c: string) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Rect x={2} y={2} width={20} height={20} rx={5} stroke={c} strokeWidth={1.8} />
              <Circle cx={12} cy={12} r={5} stroke={c} strokeWidth={1.8} />
              <Circle cx={17.5} cy={6.5} r={1.2} fill={c} />
            </Svg>
          ),
          tiktok: (c: string) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Path
                d="M16.6 5.82C15.9165 5.03962 15.5397 4.03743 15.54 3H12.45V15.4C12.4262 16.071 12.1429 16.7066 11.6598 17.1729C11.1767 17.6393 10.5315 17.8999 9.86 17.9C8.44 17.9 7.26 16.74 7.26 15.3C7.26 13.58 8.92 12.29 10.63 12.82V9.66C7.18 9.2 4.16 11.88 4.16 15.3C4.16 18.63 6.92 21 9.85 21C12.99 21 15.54 18.45 15.54 15.3V9.01C16.793 9.90985 18.2974 10.3926 19.84 10.39V7.3C19.84 7.3 17.96 7.39 16.6 5.82Z"
                fill={c}
              />
            </Svg>
          ),
          youtube: (c: string) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Rect x={2} y={4} width={20} height={16} rx={4} stroke={c} strokeWidth={1.8} />
              <Path d="M10 9L15 12L10 15V9Z" fill={c} />
            </Svg>
          ),
          friend: (c: string) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Circle cx={9} cy={7} r={3.5} stroke={c} strokeWidth={1.8} />
              <Path
                d="M2 20C2 16.6863 4.68629 14 8 14H10C13.3137 14 16 16.6863 16 20"
                stroke={c}
                strokeWidth={1.8}
                strokeLinecap="round"
              />
              <Circle cx={17} cy={8} r={2.5} stroke={c} strokeWidth={1.8} />
              <Path
                d="M18 14C20.2091 14 22 15.7909 22 18"
                stroke={c}
                strokeWidth={1.8}
                strokeLinecap="round"
              />
            </Svg>
          ),
          google: (c: string) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Circle cx={11} cy={11} r={7} stroke={c} strokeWidth={1.8} />
              <Line x1={16} y1={16} x2={21} y2={21} stroke={c} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          ),
          other: (c: string) => (
            <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
              <Circle cx={6} cy={12} r={1.5} fill={c} />
              <Circle cx={12} cy={12} r={1.5} fill={c} />
              <Circle cx={18} cy={12} r={1.5} fill={c} />
            </Svg>
          ),
        };
        return (
          <View style={s.selectGrid}>
            {REFERRAL_OPTIONS.map((opt) => {
              const isSelected = referralSource === opt.value;
              const iconColor = isSelected ? colors.apex : colors.ink3;
              return (
                <SelectionCard
                  key={opt.value}
                  label={opt.label}
                  selected={isSelected}
                  onPress={() => selectReferral(opt.value)}
                  icon={referralIcons[opt.value]?.(iconColor)}
                  iconSize="sm"
                  horizontal
                />
              );
            })}
          </View>
        );
      }

      case 29:
        return (
          <View style={s.selectGrid}>
            {COMMITMENT_OPTIONS.map((opt) => {
              const isSelected = commitmentLevel === opt.value;
              return (
                <SelectionCard
                  key={opt.value}
                  label={opt.label}
                  description={opt.description}
                  selected={isSelected}
                  onPress={() => setCommitmentLevel(opt.value)}
                />
              );
            })}
          </View>
        );

      case 30:
        return (
          <View style={{ gap: 20 }}>
            {/* Terms of Service */}
            <TouchableOpacity
              style={s.legalRow}
              onPress={() => setAgreedTerms(!agreedTerms)}
              activeOpacity={0.7}
            >
              <View style={[s.legalCheckbox, agreedTerms && s.legalCheckboxChecked]}>
                {agreedTerms && (
                  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                    <Path d="M5 13l4 4L19 7" stroke={colors.bg} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                  </Svg>
                )}
              </View>
              <Text style={s.legalText}>
                I agree to the{" "}
                <Text
                  style={s.legalLink}
                  onPress={() => Linking.openURL("https://www.vertaiapp.com/terms")}
                >
                  Terms of Service
                </Text>
              </Text>
            </TouchableOpacity>

            {/* Privacy Policy */}
            <TouchableOpacity
              style={s.legalRow}
              onPress={() => setAgreedPrivacy(!agreedPrivacy)}
              activeOpacity={0.7}
            >
              <View style={[s.legalCheckbox, agreedPrivacy && s.legalCheckboxChecked]}>
                {agreedPrivacy && (
                  <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                    <Path d="M5 13l4 4L19 7" stroke={colors.bg} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" />
                  </Svg>
                )}
              </View>
              <Text style={s.legalText}>
                I agree to the{" "}
                <Text
                  style={s.legalLink}
                  onPress={() => Linking.openURL("https://www.vertaiapp.com/privacy")}
                >
                  Privacy Policy
                </Text>
              </Text>
            </TouchableOpacity>

            {/* Disclaimer */}
            <View style={s.infoBanner}>
              <View style={s.infoBannerIcon}>
                <ShieldIcon color={colors.signal} />
              </View>
              <Text style={s.infoBannerText}>
                JumpKit generates AI-powered training programs. This is not medical advice — consult a healthcare professional before starting any exercise program.
              </Text>
            </View>
          </View>
        );

      case 31:
        return (
          <View style={s.thankYouContainer}>
            {/* Checkmark Seal */}
            <View style={s.thankYouIconArea}>
              {/* Breathing pulse ring (starts after seal completes) */}
              <Animated.View
                style={[
                  s.thankYouPulseRing,
                  {
                    transform: [{ scale: ty_pulseScale }],
                    opacity: ty_pulseOpacity,
                  },
                ]}
              />
              {/* Glow flash on checkmark land */}
              <Animated.View
                style={[
                  s.thankYouGlow,
                  { opacity: ty_sealGlow },
                ]}
              />
              {/* Circle that draws itself */}
              <Svg width={108} height={108} viewBox="0 0 108 108" style={s.thankYouSealSvg}>
                <AnimatedCircle
                  cx={54}
                  cy={54}
                  r={44}
                  stroke={colors.ink}
                  strokeWidth={2.5}
                  fill="none"
                  strokeLinecap="round"
                  strokeDasharray={`${SEAL_CIRCUMFERENCE}`}
                  strokeDashoffset={ty_circleDraw}
                  opacity={ty_circleOpacity}
                  // Start from top (rotate -90°)
                  transform="rotate(-90, 54, 54)"
                />
              </Svg>
              {/* Checkmark springs in on top */}
              <Animated.View
                style={[
                  s.thankYouCheckWrap,
                  {
                    transform: [{ scale: ty_checkScale }],
                    opacity: ty_checkOpacity,
                  },
                ]}
              >
                <Svg width={40} height={40} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M5 13l4 4L19 7"
                    stroke={colors.apex}
                    strokeWidth={2.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </Animated.View>
            </View>

            {/* Title */}
            <Animated.Text
              style={[
                s.thankYouTitle,
                {
                  opacity: ty_titleOpacity,
                  transform: [{ translateY: ty_titleY }],
                },
              ]}
            >
              Thank you for{"\n"}trusting us
            </Animated.Text>

            {/* Subtitle */}
            <Animated.Text
              style={[
                s.thankYouSubtitle,
                {
                  opacity: ty_subtitleOpacity,
                  transform: [{ translateY: ty_subtitleY }],
                },
              ]}
            >
              Now let's personalize your program...
            </Animated.Text>

            {/* Privacy banner */}
            <Animated.View
              style={[
                s.thankYouBanner,
                {
                  opacity: ty_bannerOpacity,
                  transform: [{ translateY: ty_bannerY }],
                },
              ]}
            >
              <View style={s.thankYouBannerIcon}>
                <ShieldIcon color={colors.signal} />
              </View>
              <View style={s.thankYouBannerTextWrap}>
                <Text style={s.thankYouBannerTitle}>Your privacy and security matter to us.</Text>
                <Text style={s.thankYouBannerBody}>
                  We promise to always keep your personal information private and secure.
                </Text>
              </View>
            </Animated.View>
          </View>
        );

      case 32: {
        if (blueprintReady) {
          // ── Results screen ──
          const vertGain = calcVerticalPotential();
          const timelineStr = calcTimeline();

          const weeksNum = (() => {
            const m = timelineStr.match(/~?(\d+)\s*(week|month)/i);
            if (!m) return 12;
            return m[2].toLowerCase().startsWith("month") ? parseInt(m[1]) * 4 : parseInt(m[1]);
          })();

          const targetDate = (() => {
            const d = new Date();
            d.setDate(d.getDate() + weeksNum * 7);
            return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
          })();

          const bpTips = [
            {
              iconBg: colors.apexLight,
              icon: (
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill={colors.apex} />
                </Svg>
              ),
              title: "Plyometrics build real power",
              body: "6–12 weeks of plyometric training significantly increases vertical jump height across all athlete levels.",
              sourceLabel: "Markovic, Br J Sports Med, 2007",
              sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/17238498/",
            },
            {
              iconBg: colors.signalLight,
              icon: (
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path d="M23 6l-9.5 9.5-5-5L1 18" stroke={colors.signal} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                  <Path d="M17 6h6v6" stroke={colors.signal} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              ),
              title: "Progressive overload is the key",
              body: "Systematically increasing resistance over time is the primary mechanism behind long-term strength and power gains.",
              sourceLabel: "Kraemer & Ratamess, Med Sci Sports Exerc, 2004",
              sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/15064596/",
            },
            {
              iconBg: colors.gainLight,
              icon: (
                <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                  <Path d="M17 1l4 4-4 4" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                  <Path d="M3 11V9a4 4 0 014-4h14" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                  <Path d="M7 23l-4-4 4-4" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                  <Path d="M21 13v2a4 4 0 01-4 4H3" stroke={colors.gain} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                </Svg>
              ),
              title: "Consistency beats intensity",
              body: "Higher training frequency produces greater hypertrophy and strength gains than equivalent volume done less often.",
              sourceLabel: "Schoenfeld et al., Sports Med, 2016",
              sourceUrl: "https://pubmed.ncbi.nlm.nih.gov/27102172/",
            },
          ];

          return (
            <Animated.View style={[s.bpContainer, { opacity: bp_resultsOpacity, transform: [{ translateY: bp_resultsTranslateY }] }]}>
              {/* Hero section — clean, flat */}
              <View style={s.bpHeroSection}>
                <Animated.View style={[s.bpCheckCircle, { transform: [{ scale: bp_heroScale }] }]}>
                  <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
                    <Path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" fill={colors.white} />
                  </Svg>
                </Animated.View>
                <Text style={s.bpCongratsText}>{"Congratulations\nyour custom plan is ready!"}</Text>
                <Text style={s.bpSummaryLine}>You should gain:</Text>
                <View style={s.bpSummaryBadge}>
                  <Text style={s.bpSummaryBadgeText}>
                    <Text style={s.bpSummaryBadgeGain}>+{vertGain} inches</Text>{" · "}by {targetDate}
                  </Text>
                </View>
              </View>

              {/* Section header */}
              <View style={s.bpRecHeader}>
                <Text style={s.bpRecTitle}>Why this works</Text>
                <Text style={s.bpRecSubtitle}>Science-backed training principles</Text>
              </View>

              {/* Tip cards */}
              {bpTips.map((tip, i) => (
                <Animated.View key={i} style={{ width: "100%", opacity: bp_cardOpacities[i], transform: [{ translateY: bp_cardTranslateY[i] }] }}>
                  <View style={s.bpTipCard}>
                    <View style={[s.bpTipIconWrap, { backgroundColor: tip.iconBg }]}>{tip.icon}</View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.bpTipTitle}>{tip.title}</Text>
                      <Text style={s.bpTipBody}>{tip.body}</Text>
                      <TouchableOpacity onPress={() => Linking.openURL(tip.sourceUrl)} activeOpacity={0.6} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
                        <Text style={s.bpTipSource}>{tip.sourceLabel}</Text>
                        <Svg width={10} height={10} viewBox="0 0 24 24" fill="none">
                          <Path d="M7 17L17 7" stroke={colors.signal} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                          <Path d="M7 7h10v10" stroke={colors.signal} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
                        </Svg>
                      </TouchableOpacity>
                    </View>
                  </View>
                </Animated.View>
              ))}

            </Animated.View>
          );
        }

        // ── Processing screen ──
        const RING_R = 72;
        const RING_CIRC = 2 * Math.PI * RING_R;
        return (
          <View style={s.bpContainer}>
            {/* Circular progress ring */}
            <View style={s.bpCircleWrap}>
              {/* Pulsing glow */}
              <Animated.View style={[s.bpPulseRing, { opacity: bp_pulseOpacity }]} />

              {/* SVG ring */}
              <Svg width={160} height={160} viewBox="0 0 160 160" style={{ position: "absolute" as const }}>
                <Circle cx={80} cy={80} r={RING_R} stroke={colors.surface2} strokeWidth={5} fill="none" />
                <AnimatedCircle
                  cx={80} cy={80} r={RING_R} fill="none"
                  stroke={colors.apex}
                  strokeWidth={5}
                  strokeLinecap="round"
                  strokeDasharray={`${RING_CIRC}`}
                  strokeDashoffset={bp_progress.interpolate({
                    inputRange: [0, 1],
                    outputRange: [RING_CIRC, 0],
                  })}
                  transform="rotate(-90 80 80)"
                />
              </Svg>

              {/* Percentage in center */}
              <Text style={s.bpPercentCenter}>{bpPercent}%</Text>
            </View>

            {/* Title */}
            <Text style={s.bpTitle}>We're setting everything{"\n"}up for you</Text>

            {/* Status text with fade */}
            <Animated.Text style={[s.bpStatusNew, { opacity: bp_statusOpacity }]}>
              {bpStepIdx < BP_STEPS.length ? BP_STEPS[bpStepIdx].label : "Done!"}
            </Animated.Text>

            {/* Animated checklist */}
            <View style={s.bpChecklist}>
              <Text style={s.bpChecklistTitle}>Personalized analysis for</Text>
              {BP_STEPS.map((item, i) => {
                const checked = bpChecked.includes(i);
                return (
                  <Animated.View
                    key={i}
                    style={[
                      s.bpCheckRow,
                      checked && s.bpCheckRowDone,
                      {
                        opacity: checked ? bp_checkRowOpacity[i] : 0.5,
                        transform: [{ translateY: checked ? bp_checkRowTranslateY[i] : 0 }],
                      },
                    ]}
                  >
                    <Svg width={10} height={10} viewBox="0 0 10 10">
                      <Circle cx={5} cy={5} r={4} fill={checked ? colors.gain : colors.border} />
                    </Svg>
                    <Text style={[s.bpCheckLabel, checked && s.bpCheckLabelDone]}>
                      {item.checkItem}
                    </Text>
                    {checked && (
                      <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" style={s.bpCheckIcon}>
                        <Circle cx={12} cy={12} r={11} fill={colors.gain} />
                        <Path d="M7 12.5l3 3 7-7" stroke={colors.white} strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
                      </Svg>
                    )}
                  </Animated.View>
                );
              })}
            </View>
          </View>
        );
      }

      case 33: {
        // ── Notification permission screen ──
        async function handleEnableNotifications() {
          try {
            const { status } = await Notifications.requestPermissionsAsync();
            if (status === "granted") {
              // Fire-and-forget: don't block navigation on token retrieval
              Notifications.getExpoPushTokenAsync()
                .then((tokenData) => {
                  const token = tokenData.data;
                  savePushToken(token);
                  registerPushToken(token).catch(() => {});
                })
                .catch(() => {});
              // Schedule on-device workout reminders + inactivity nudge now
              // that the user has granted permission.
              try {
                const profile = buildProfile();
                scheduleWorkoutReminders(profile).catch(() => {});
                scheduleInactivityReminder().catch(() => {});
              } catch {
                /* non-critical */
              }
            }
          } catch {
            // Non-critical — proceed regardless
          }
          handleCreateAccount();
        }

        return (
          <View style={s.notifContainer}>
            {/* Hero area — icon + text */}
            <View style={s.notifHero}>
              <View style={s.notifIconCircle}>
                <Svg width={36} height={36} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"
                    stroke={colors.apex}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <Path
                    d="M13.73 21a2 2 0 0 1-3.46 0"
                    stroke={colors.apex}
                    strokeWidth={2}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </Svg>
              </View>

              <Text style={s.notifTitle}>
                {"Stay on track\nwith reminders"}
              </Text>

              <Text style={s.notifBody}>
                {"Get a nudge on your training days so\nyou never miss a session."}
              </Text>
            </View>

            {/* CTAs pinned to bottom */}
            <View style={s.notifCTAs}>
              <TouchableOpacity
                style={s.notifEnableBtn}
                onPress={handleEnableNotifications}
                activeOpacity={0.85}
              >
                <Text style={s.notifEnableBtnText}>Enable Notifications</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={s.notifSkip}
                onPress={() => handleCreateAccount()}
                activeOpacity={0.7}
              >
                <Text style={s.notifSkipText}>Maybe later</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      }

      default:
        return null;
    }
  };

  const stepTitles: Record<number, { title: string; subtitle?: string }> = {
    // Phase 1: Hook & Identity
    1: {
      title: "What's driving you?",
      subtitle: "Used to shape your program's focus.",
    },
    2: {
      title: "How much plyometric work have you done?",
      subtitle: "Your jump-training history sets where to start you.",
    },
    3: {
      title: "What's your sport?",
    },
    4: {
      title: "What position do you play?",
    },
    5: sport === "General Fitness" ? {
      title: "What's your fitness level?",
      subtitle: "Used to set your starting point.",
    } : {
      title: "What level do you compete at?",
      subtitle: "Used to set intensity and periodization.",
    },
    6: {
      title: "What have you tried before?",
      subtitle: "We design around what hasn't worked.",
    },
    // Phase 2: Goal Setting + Body
    7: {
      title: "Current jump height?",
      subtitle: "Not sure? Skip — we'll measure from your first video.",
    },
    8: {
      title: "Set your goal",
      subtitle: "Your program is built to close this gap safely.",
    },
    9: {
      title: "When do you want to reach your goal?",
    },
    10: {
      title: "What's been stopping you?",
      subtitle: "Be honest — your program is built around these.",
    },
    11: {
      title: "What is your gender?",
      subtitle: "Used to calibrate strength benchmarks.",
    },
    12: {
      title: "Date of birth",
      subtitle: "Used to adjust intensity and recovery.",
    },
    // Phase 3: Body + Lifestyle
    13: {
      title: "How tall are you?",
      subtitle: "Used to calibrate jump measurement from video.",
    },
    14: {
      title: "What's your weight?",
      subtitle: "Used to scale loads and estimate force output.",
    },
    15: {
      title: "Training experience?",
      subtitle: "Used to set exercise complexity.",
    },
    16: {
      title: "How many hours do you sleep per night?",
      subtitle: "Recovery is where vertical gains actually happen.",
    },
    17: {
      title: "How is the quality of your sleep?",
      subtitle: "Paired with hours to tune recovery weighting.",
    },
    18: {
      title: "How do you currently approach nutrition?",
      subtitle: "Sets what we coach you on inside the program.",
    },
    // Phase 4: Program Design
    19: {
      title: "How long have you been training?",
      subtitle: "Helps set the right starting intensity.",
    },
    20: {
      title: "Which days do you train?",
    },
    21: {
      title: "How long can you train?",
      subtitle: "Workouts are built to fit your time.",
    },
    22: {
      title: "What do you have?",
    },
    23: {
      title: "Where do you train most?",
    },
    24: {
      title: "What should we prioritize?",
      subtitle: "Your program is weighted toward this.",
    },
    25: {
      title: "How should your coach talk to you?",
      subtitle: "We adapt cue language across every session.",
    },
    26: {
      title: "When do you usually train?",
      subtitle: "We'll schedule reminders and warm-ups around your window.",
    },
    27: {
      title: "What do you currently do for recovery?",
      subtitle: "We'll build on what you already do.",
    },
    // Phase 5: Final Stretch
    28: {
      title: "How did you hear about us?",
    },
    29: {
      title: "How committed are you?",
      subtitle: "No wrong answer — this sets your intensity.",
    },
    30: {
      title: "Almost there",
      subtitle: "Please review and accept to continue.",
    },
    31: {
      title: "",
    },
    32: {
      title: "",
    },
    33: {
      title: "",
    },
  };

  const { title, subtitle } = stepTitles[step] || { title: "", subtitle: undefined };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <StepContainer
        title={title}
        subtitle={subtitle}
        step={step}
        totalSteps={TOTAL_STEPS}
        onNext={handleNext}
        onBack={(step > 1 && step < 32) || step === 33 ? handleBack : undefined}
        nextLabel={step === 32 && blueprintReady ? "Continue" : "Continue"}
        nextDisabled={!canProceed()}
        hideNext={(step === 32 && !blueprintReady) || step === 33}
        fillContent={step === 7 || step === 8 || step === 13 || step === 14 || step === 16 || step === 33}
        secondaryAction={
          step === 7 ? (
            <TouchableOpacity
              onPress={() => { setVertUnknown(true); handleNext(); }}
              style={s.notSureLink}
            >
              <Text style={s.notSureLinkText}>I'm not sure</Text>
            </TouchableOpacity>
          ) : step === 8 ? (
            <TouchableOpacity
              onPress={() => { setGoalSkipped(true); handleNext(); }}
              style={s.notSureLink}
            >
              <Text style={s.notSureLinkText}>I'll decide later</Text>
            </TouchableOpacity>
          ) : step === 6 || step === 16 || step === 27 ? (
            <TouchableOpacity
              onPress={handleNext}
              style={s.notSureLink}
            >
              <Text style={s.notSureLinkText}>Skip</Text>
            </TouchableOpacity>
          ) : undefined
        }
      >
        {stepContent()}
      </StepContainer>
    </SafeAreaView>
  );
}

/* ═══════════════════════════════════════════
   Styles
   ═══════════════════════════════════════════ */
const s = StyleSheet.create({
  // ─── Welcome layout (full-bleed overlay) ───
  welcomeContainer: {
    flex: 1,
    backgroundColor: "#0E0E0C",
  },
  overlayContent: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 10,
    justifyContent: "flex-end",
    paddingHorizontal: 28,
  },
  overlayTextBlock: {
    marginBottom: 24,
  },
  overlayTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 36,
    fontWeight: "900",
    letterSpacing: -1.5,
    lineHeight: 40,
    color: "#FFFFFF",
    marginBottom: 8,
  },
  overlaySubtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: "rgba(255,255,255,0.6)",
    lineHeight: 22,
  },
  overlayBottom: {
    paddingBottom: 40,
    alignItems: "center",
    gap: 14,
  },

  // ─── Dots (light variant for dark bg) ───
  dotsRow: {
    flexDirection: "row",
    gap: 6,
    alignItems: "center",
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.borderDark,
  },
  dotLight: {
    backgroundColor: "rgba(255,255,255,0.25)",
  },
  dotActiveLight: {
    backgroundColor: colors.apex,
    width: 24,
    borderRadius: 4,
  },
  dotPastLight: {
    backgroundColor: colors.apexMid,
  },
  dotActive: {
    backgroundColor: colors.apex,
    width: 24,
    borderRadius: 4,
  },
  dotPast: {
    backgroundColor: colors.apexMid,
  },

  // ─── CTA ───
  ctaBtn: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: colors.apex,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "rgba(240,78,0,1)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  ctaBtnText: {
    fontFamily: fonts.display,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: colors.white,
    textTransform: "uppercase",
  },
  ctaSecondary: {
    width: "100%",
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center",
    justifyContent: "center",
  },
  ctaSecondaryText: {
    fontFamily: fonts.display700,
    fontSize: 15,
    color: colors.ink,
  },
  textLink: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
  },
  textLinkAccent: {
    color: colors.apex,
    fontFamily: fonts.bodySemiBold,
    textDecorationLine: "underline",
  },
  textLinkLight: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: "rgba(255,255,255,0.45)",
  },
  textLinkLightAccent: {
    color: colors.apex,
    fontFamily: fonts.bodySemiBold,
    textDecorationLine: "underline",
  },

  // ─── Full-bleed hero (all welcome screens) ───
  fullBleedHero: {
    flex: 1,
    overflow: "hidden",
    position: "relative",
  },
  heroImageWrap: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
  },
  heroImage: {
    width: "100%",
    height: "130%",
    position: "absolute",
    left: 0,
    right: 0,
  },
  heroOverlayFull: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 1,
  },
  heroGradientBottom: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    zIndex: 2,
  },

  // ─── Analysis hero (screen 2) ───
  analysisHero: {
    flex: 1,
    backgroundColor: colors.surface2,
    overflow: "hidden",
    position: "relative",
  },
  aLabel: {
    position: "absolute",
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 10,
    paddingVertical: 5,
    paddingHorizontal: 10,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 4,
    zIndex: 10,
  },
  aLabelVal: {
    fontFamily: fonts.display,
    fontSize: 17,
    fontWeight: "900",
    lineHeight: 20,
  },
  aLabelName: {
    fontFamily: fonts.data,
    fontSize: 7,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.ink3,
    marginTop: 1,
  },
  gradeBadge: {
    position: "absolute",
    top: "14%",
    right: 16,
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: colors.surface,
    borderWidth: 3,
    borderColor: colors.signal,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "rgba(26,79,255,0.3)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 1,
    shadowRadius: 20,
    elevation: 6,
    zIndex: 10,
  },
  gradeVal: {
    fontFamily: fonts.display,
    fontSize: 18,
    fontWeight: "900",
    color: colors.signal,
    lineHeight: 20,
  },
  gradeLbl: {
    fontFamily: fonts.data,
    fontSize: 7,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.ink3,
  },

  // ─── Adaptive hero (screen 3) ───
  cardsStackOverlay: {
    position: "absolute",
    top: "10%",
    bottom: "42%",
    left: 24,
    right: 24,
    zIndex: 5,
    justifyContent: "center",
  },
  cardsStack: {
    width: "100%",
    maxWidth: 320,
  },
  miniCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 20,
    elevation: 2,
  },
  miniCardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  miniCardTitle: {
    fontFamily: fonts.display,
    fontSize: 17,
    fontWeight: "800",
    color: colors.ink,
  },
  eyebrow: {
    fontFamily: fonts.data,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 4,
    color: colors.ink3,
    marginBottom: 2,
  },
  tagApex: {
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: 20,
    backgroundColor: colors.apexLight,
    borderWidth: 1,
    borderColor: "rgba(255,75,0,0.2)",
  },
  tagApexText: {
    fontFamily: fonts.data,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.apex,
  },
  exerciseRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 9,
  },
  exerciseRowBorder: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  exerciseName: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 13,
    color: colors.ink,
  },
  exerciseSets: {
    fontFamily: fonts.data,
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.ink3,
  },
  nudgeCard: {
    marginTop: 10,
    borderLeftWidth: 3,
    borderLeftColor: colors.signal,
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
  },
  nudgeIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.signalLight,
    justifyContent: "center",
    alignItems: "center",
  },
  nudgeText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.ink2,
    lineHeight: 19,
  },

  // ─── Barriers ───
  barrierColumn: {
    gap: 10,
    marginTop: 4,
  },
  barrierCard: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  barrierCardActive: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
  },
  barrierIcon: {
    width: 42,
    height: 42,
    borderRadius: radii.sm,
    backgroundColor: colors.surface2,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  barrierIconActive: {
    backgroundColor: colors.apex + "20",
  },
  barrierLabel: {
    flex: 1,
    marginLeft: 14,
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.ink,
  },
  barrierLabelActive: {
    color: colors.apex,
  },
  barrierCheck: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  barrierCheckActive: {
    borderColor: colors.apex,
    backgroundColor: colors.apex,
  },

  // ─── Form steps ───
  dayPickerColumn: {
    gap: 8,
    marginTop: 4,
  },
  dayCard: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: radii.lg,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  dayCardActive: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
  },
  dayIndicator: {
    width: 40,
    height: 40,
    borderRadius: radii.sm,
    backgroundColor: colors.surface2,
    alignItems: "center",
    justifyContent: "center",
  },
  dayIndicatorActive: {
    backgroundColor: colors.apex + "20",
  },
  dayAbbrev: {
    fontFamily: fonts.data,
    fontSize: 15,
    letterSpacing: 1,
    color: colors.ink3,
    textTransform: "uppercase",
  },
  dayAbbrevActive: {
    color: colors.apex,
  },
  dayFullLabel: {
    flex: 1,
    marginLeft: 14,
    fontFamily: fonts.displaySemiBold,
    fontSize: 16,
    color: colors.ink,
  },
  dayFullLabelActive: {
    color: colors.ink,
  },
  dayCheck: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 1.5,
    borderColor: colors.borderDark,
    backgroundColor: colors.surface,
    alignItems: "center",
    justifyContent: "center",
  },
  dayCheckActive: {
    borderColor: colors.apex,
    backgroundColor: colors.apex,
  },
  dayHint: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    textAlign: "center",
    marginTop: 6,
  },
  injuryCardStack: {
    gap: 10,
    marginBottom: 16,
  },
  selectGrid: {
    gap: 10,
    marginBottom: 12,
  },
  twoColGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  twoColItem: {
    width: "48%",
  },
  pickerRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: spacing.lg,
    marginTop: spacing.xl,
  },
  pickerColumn: {
    alignItems: "center",
  },
  pickerLabel: {
    fontFamily: fonts.data,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 4,
    color: colors.ink3,
    marginBottom: spacing.sm,
  },

  // ─── Unit toggle ───
  unitToggle: {
    flexDirection: "row",
    backgroundColor: colors.surface2,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 12,
    overflow: "hidden",
    alignSelf: "center",
    marginTop: 12,
    marginBottom: 20,
  },
  unitToggleBtn: {
    paddingVertical: 10,
    paddingHorizontal: 28,
  },
  unitToggleBtnActive: {
    backgroundColor: colors.surface,
    borderRadius: 10,
    margin: 2,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 3,
    elevation: 1,
  },
  unitToggleBtnText: {
    fontFamily: fonts.display700,
    fontSize: 13,
    color: colors.ink3,
  },
  unitToggleBtnTextActive: {
    color: colors.ink,
  },

  // ─── Not sure link ───
  notSureLink: {
    padding: 8,
    alignSelf: "center",
  },
  notSureLinkText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink3,
    textDecorationLine: "underline",
    textDecorationColor: colors.border,
  },

  // ─── Section label ───
  sectionLabel: {
    fontFamily: fonts.data,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 4,
    color: colors.ink3,
    marginBottom: 10,
  },

  // ─── Textarea ───
  textArea: {
    width: "100%",
    padding: 14,
    paddingHorizontal: 16,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 14,
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink,
    minHeight: 100,
    lineHeight: 22,
    textAlignVertical: "top",
  },

  // ─── Info banner ───
  infoBanner: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    backgroundColor: colors.signalLight,
    borderWidth: 1,
    borderColor: "rgba(45,91,255,0.1)",
    borderRadius: 14,
    padding: 14,
    paddingHorizontal: 16,
    marginTop: 16,
  },
  infoBannerIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: "rgba(45,91,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  infoBannerText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.ink2,
    lineHeight: 19,
    flex: 1,
  },

  // ─── Generating screen ───
  genContainer: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  genContent: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
  },
  genIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.apexLight,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 24,
  },
  genTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    fontWeight: "800",
    color: colors.ink,
    marginBottom: 8,
    textAlign: "center",
  },
  genSub: {
    fontFamily: fonts.body,
    fontSize: 13.5,
    color: colors.ink3,
    lineHeight: 21,
    textAlign: "center",
    maxWidth: 260,
  },
  genProgressWrap: {
    width: "100%",
    maxWidth: 260,
    marginTop: 24,
    alignItems: "center",
  },
  genProgressTrack: {
    width: "100%",
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.surface2,
    overflow: "hidden",
  },
  genProgressFill: {
    height: "100%",
    borderRadius: 3,
    backgroundColor: colors.apex,
  },
  genTimeHint: {
    fontFamily: fonts.data,
    fontSize: 12,
    color: colors.ink3,
    textAlign: "center",
    marginTop: 10,
    opacity: 0.7,
  },
  genSteps: {
    marginTop: 40,
    gap: 16,
    width: "100%",
    maxWidth: 260,
  },
  genStep: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  genStepDot: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  genStepDone: {
    backgroundColor: colors.gainLight,
  },
  genStepActive: {
    backgroundColor: colors.apexLight,
  },
  genStepPending: {
    backgroundColor: colors.surface2,
  },
  genStepPendingNum: {
    fontFamily: fonts.data,
    fontSize: 11,
    fontWeight: "700",
    color: colors.ink3,
  },
  genStepText: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  genStepTextDone: {
    color: colors.gain,
  },
  genStepTextPending: {
    color: colors.ink3,
  },
  errorWrap: {
    marginTop: spacing.xl,
    alignItems: "center",
  },
  errorText: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: "#D32F2F",
    textAlign: "center",
    marginBottom: spacing.md,
  },
  retryBtn: {
    backgroundColor: colors.apex,
    paddingVertical: 12,
    paddingHorizontal: 28,
    borderRadius: radii.full,
  },
  retryText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 16,
    color: colors.white,
  },

  // ─── Program Ready screen ───
  readyContainer: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  readyScrollContent: {
    flex: 1,
    padding: 20,
    paddingTop: 12,
  },
  readyHeader: {
    alignItems: "center",
    marginBottom: 24,
    marginTop: 12,
  },
  readyCheckCircle: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: colors.gainLight,
    borderWidth: 2.5,
    borderColor: colors.gain,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  readyTitle: {
    fontFamily: fonts.display,
    fontSize: 28,
    fontWeight: "800",
    color: colors.ink,
    marginBottom: 6,
  },
  readySub: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink3,
  },
  readyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 24,
    marginBottom: 14,
    overflow: "hidden",
  },
  readyCardGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },
  readyCardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 0,
  },
  readyCardTitle: {
    fontFamily: fonts.display,
    fontSize: 22,
    fontWeight: "800",
    color: colors.ink,
    marginTop: 4,
  },
  readyDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 18,
  },
  readyStatGrid: {
    flexDirection: "row",
    alignItems: "center",
  },
  readyStat: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 4,
  },
  readyStatDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
  },
  readyStatVal: {
    fontFamily: fonts.displayBold,
    fontSize: 26,
    color: colors.ink,
  },
  readyStatLabel: {
    fontFamily: fonts.data,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.ink3,
    marginTop: 2,
  },
  journeyCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 20,
    padding: 22,
    paddingHorizontal: 24,
    marginBottom: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
  },
  journeyVal: {
    alignItems: "center",
  },
  journeyNum: {
    fontFamily: fonts.displayBold,
    fontSize: 32,
    lineHeight: 34,
  },
  journeyLabel: {
    fontFamily: fonts.data,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.ink3,
    marginBottom: 2,
  },
  journeyTrack: {
    flex: 1,
    alignItems: "center",
    gap: 4,
  },
  journeyBar: {
    width: "100%",
    height: 7,
    backgroundColor: colors.surface2,
    borderRadius: 8,
    overflow: "hidden",
  },
  journeyBarFillAnimated: {
    height: "100%",
    borderRadius: 8,
    overflow: "hidden",
  },
  journeyArrowRow: {
    alignItems: "center",
    marginTop: 2,
  },
  readyNote: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    paddingHorizontal: 18,
    borderLeftWidth: 3,
    borderLeftColor: "rgba(45,91,255,0.35)",
    flexDirection: "row",
    gap: 14,
    alignItems: "flex-start",
    marginBottom: 14,
  },
  readyNoteIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    backgroundColor: colors.signalLight,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  readyNoteText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.ink2,
    lineHeight: 19,
    flex: 1,
  },
  readyCtaGradient: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    paddingVertical: 17,
    borderRadius: 16,
  },
  readyCtaBtnText: {
    fontFamily: fonts.display,
    fontSize: 17,
    fontWeight: "800",
    color: colors.white,
    letterSpacing: 0.3,
  },
  readyCtas: {
    paddingTop: 16,
    paddingBottom: 44,
    gap: 10,
  },

  // ─── Account Choice ───
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  accountStepContainer: {
    paddingTop: 24,
    gap: 12,
  },
  accountChoiceContainer: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 28,
  },
  accountChoiceContent: {
    alignItems: "center",
  },
  accountChoiceTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 26,
    fontWeight: "800",
    color: colors.ink,
    textAlign: "center",
    marginBottom: 12,
  },
  accountChoiceSubtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink3,
    lineHeight: 22,
    textAlign: "center",
    marginBottom: 36,
    paddingHorizontal: 8,
  },
  accountChoicePrimaryBtn: {
    backgroundColor: colors.apex,
    borderRadius: radii.lg,
    paddingVertical: 16,
    alignItems: "center" as const,
    width: "100%" as any,
    marginBottom: 12,
  },
  accountChoicePrimaryBtnText: {
    fontFamily: fonts.displayBold,
    fontSize: 16,
    fontWeight: "700" as const,
    color: "#fff",
  },
  accountChoiceSecondaryBtn: {
    borderRadius: radii.lg,
    paddingVertical: 16,
    alignItems: "center" as const,
    width: "100%" as any,
    borderWidth: 1,
    borderColor: colors.border,
  },
  accountChoiceSecondaryBtnText: {
    fontFamily: fonts.displayBold,
    fontSize: 16,
    fontWeight: "600" as const,
    color: colors.ink2,
  },

  // ─── Info interstitial slides ───
  infoContainer: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  infoBackRow: {
    paddingHorizontal: 24,
    paddingTop: 10,
  },
  infoBackCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  infoContent: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 24,
  },
  infoVisualArea: {
    width: "100%",
    alignItems: "center",
    marginBottom: 36,
  },
  infoTextArea: {
    alignItems: "center",
    maxWidth: 300,
  },
  infoHeadline: {
    fontFamily: fonts.displayBold,
    fontSize: 30,
    letterSpacing: -0.8,
    color: colors.ink,
    textAlign: "center",
    lineHeight: 36,
    marginBottom: 10,
  },
  infoSubtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink3,
    textAlign: "center",
    lineHeight: 22,
  },
  infoBottomArea: {
    paddingHorizontal: 24,
    paddingBottom: 44,
    paddingTop: 16,
  },

  // Science methodology interstitial
  spCard: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    marginBottom: 0,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  spCardRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
  },
  spPhaseIcon: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  spNameRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 8,
    marginBottom: 2,
  },
  spPhaseName: {
    fontFamily: fonts.display700,
    fontSize: 15,
    color: colors.ink,
  },
  spPhasePill: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  spPhaseNum: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 1.5,
  },
  spPhaseDesc: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink2,
    lineHeight: 18,
  },
  spConnector: {
    width: 2,
    height: 18,
    backgroundColor: colors.border,
    marginLeft: 37,
    alignSelf: "flex-start" as const,
  },
  spBadge: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    gap: 6,
    marginTop: 20,
  },
  spBadgeText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.gain,
  },

  // Screen 1: Profile card
  infoProfileCard: {
    width: "100%",
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  infoProfileHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  infoAvatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.apex,
    alignItems: "center",
    justifyContent: "center",
  },
  infoProfileName: {
    fontFamily: fonts.display700,
    fontSize: 17,
    color: colors.ink,
    marginBottom: 2,
  },
  infoProfileTag: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 2,
    color: colors.ink3,
  },
  infoStatGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  infoStatCell: {
    width: "50%",
    alignItems: "center",
    paddingVertical: 18,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  infoStatValue: {
    fontFamily: fonts.displayBold,
    fontSize: 28,
    color: colors.ink,
    marginBottom: 4,
  },
  infoStatLabel: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 2,
    color: colors.ink3,
  },
  infoInsightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  infoInsightText: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.ink2,
    lineHeight: 17,
    flex: 1,
  },

  // Screen 2: Program comparison
  infoProgramCompare: {
    width: "100%",
  },
  infoGenericProgram: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 18,
    opacity: 0.6,
    position: "relative",
  },
  infoGenericLabel: {
    fontFamily: fonts.data,
    fontSize: 10,
    letterSpacing: 2,
    color: colors.ink3,
    marginBottom: 14,
  },
  infoGenericRows: {
    gap: 10,
  },
  infoGenericRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  infoGenericBar: {
    height: 10,
    backgroundColor: colors.surface2,
    borderRadius: 5,
  },
  infoGenericX: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  infoVsDivider: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 14,
    alignSelf: "center",
  },
  infoVsLine: {
    width: 40,
    height: 1,
    backgroundColor: colors.border,
  },
  infoVsText: {
    fontFamily: fonts.data,
    fontSize: 12,
    letterSpacing: 2,
    color: colors.ink3,
  },
  infoYourProgram: {
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.apex,
    borderRadius: 20,
    overflow: "hidden",
    shadowColor: "rgba(255,75,0,0.3)",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 4,
  },
  infoYourProgramHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  infoYourProgramLabel: {
    fontFamily: fonts.data,
    fontSize: 11,
    letterSpacing: 2,
    color: colors.ink,
  },
  infoAiBadge: {
    backgroundColor: colors.apexLight,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  infoAiBadgeText: {
    fontFamily: fonts.data,
    fontSize: 9,
    letterSpacing: 1.5,
    color: colors.apex,
  },
  infoYourProgramRows: {
  },
  infoExerciseRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  infoExerciseName: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.ink,
  },
  infoExerciseSets: {
    fontFamily: fonts.data,
    fontSize: 14,
    letterSpacing: 1,
    color: colors.ink3,
  },

  // ─── Duration picker (step 11) ───
  durList: {
    gap: 12,
  },
  durCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingVertical: 18,
    paddingHorizontal: 20,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  durCardSelected: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
    shadowColor: "rgba(255,75,0,0.15)",
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 3,
  },
  durLeft: {
    flexDirection: "row",
    alignItems: "baseline",
    minWidth: 80,
  },
  durValue: {
    fontFamily: fonts.display,
    fontSize: 32,
    fontWeight: "800",
    color: colors.ink,
    lineHeight: 36,
  },
  durValueSelected: {
    color: colors.apex,
  },
  durUnit: {
    fontFamily: fonts.data,
    fontSize: 14,
    fontWeight: "700",
    letterSpacing: 1,
    color: colors.ink3,
    marginLeft: 3,
    marginBottom: 1,
  },
  durUnitSelected: {
    color: colors.apexMid,
  },
  durRight: {
    flex: 1,
    marginLeft: 16,
  },
  durLabel: {
    fontFamily: fonts.displaySemiBold,
    fontSize: 15,
    color: colors.ink,
  },
  durLabelSelected: {
    color: colors.ink,
  },
  durBadge: {
    alignSelf: "flex-start",
    marginTop: 6,
    paddingVertical: 3,
    paddingHorizontal: 10,
    borderRadius: radii.full,
    backgroundColor: colors.surface2,
    borderWidth: 1,
    borderColor: colors.border,
  },
  durBadgeSelected: {
    backgroundColor: "rgba(255,75,0,0.12)",
    borderColor: "rgba(255,75,0,0.25)",
  },
  durBadgeText: {
    fontFamily: fonts.data,
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.ink3,
  },
  durBadgeTextSelected: {
    color: colors.apex,
  },
  durRadio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: colors.borderDark,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 12,
  },
  durRadioSelected: {
    borderColor: colors.apex,
    borderWidth: 2,
  },
  durRadioDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.apex,
  },

  // ─── Bar graph (athletes_like_you interstitial) ───
  graphCard: {
    width: "100%",
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 20,
    paddingTop: 28,
    paddingBottom: 20,
    paddingHorizontal: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  barContainer: {
    flexDirection: "row" as const,
    justifyContent: "center" as const,
    alignItems: "flex-end" as const,
    gap: 40,
    height: 220,
  },
  barColumn: {
    alignItems: "center" as const,
    justifyContent: "flex-end" as const,
    width: 80,
  },
  barValue: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    marginBottom: 8,
  },
  barValueMuted: {
    color: colors.ink3,
  },
  barValueGain: {
    color: colors.gain,
  },
  barWithout: {
    width: 64,
    backgroundColor: colors.surface2,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  barWith: {
    width: 64,
    backgroundColor: colors.gain,
    borderRadius: 10,
  },
  barLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.ink3,
    marginTop: 10,
    height: 34,
    textAlign: "center" as const,
  },

  // ─── Results preview line chart ───
  resultsGraphCard: {
    width: "100%" as const,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: 20,
    paddingTop: 20,
    paddingBottom: 16,
    paddingHorizontal: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 16,
    elevation: 3,
  },
  resultsMetricLabel: {
    fontFamily: fonts.data,
    fontSize: 11,
    letterSpacing: 2.5,
    color: colors.ink3,
    textTransform: "uppercase" as const,
    marginBottom: 12,
  },
  resultsChartWrap: {
    position: "relative" as const,
    width: CHART_W,
    height: CHART_H,
    alignSelf: "center" as const,
  },
  resultsFinalValue: {
    position: "absolute" as const,
    backgroundColor: colors.gain,
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  resultsFinalValueText: {
    fontFamily: fonts.displayBold,
    fontSize: 14,
    color: colors.white,
    letterSpacing: -0.3,
  },
  resultsWeekRow: {
    flexDirection: "row" as const,
    justifyContent: "space-between" as const,
    marginTop: 8,
    paddingHorizontal: 0,
  },
  resultsWeekLabel: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.ink3,
  },
  resultsBadge: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  resultsBadgeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.gain,
    marginRight: 8,
  },
  resultsBadgeText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.ink2,
  },

  // ─── Thank You screen (step 24) ───
  thankYouContainer: {
    alignItems: "center" as const,
    paddingTop: 40,
  },
  thankYouTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 26,
    letterSpacing: -0.5,
    color: colors.ink,
    textAlign: "center" as const,
    lineHeight: 32,
    marginBottom: 6,
  },
  thankYouIconArea: {
    width: 140,
    height: 140,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginBottom: 28,
  },
  thankYouPulseRing: {
    position: "absolute" as const,
    width: 140,
    height: 140,
    borderRadius: 70,
    borderWidth: 1.5,
    borderColor: colors.border,
  },
  thankYouGlow: {
    position: "absolute" as const,
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: colors.apexLight,
  },
  thankYouSealSvg: {
    position: "absolute" as const,
  },
  thankYouCheckWrap: {
    position: "absolute" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  thankYouSubtitle: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink3,
    textAlign: "center" as const,
    marginBottom: 36,
    lineHeight: 22,
  },
  thankYouBanner: {
    flexDirection: "row" as const,
    alignItems: "flex-start" as const,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 16,
    padding: 16,
    gap: 14,
    width: "100%" as const,
  },
  thankYouBannerIcon: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: colors.signalLight,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    flexShrink: 0,
  },
  thankYouBannerTextWrap: {
    flex: 1,
    gap: 2,
  },
  thankYouBannerTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 13,
    color: colors.ink,
    lineHeight: 18,
  },
  thankYouBannerBody: {
    fontFamily: fonts.body,
    fontSize: 12,
    color: colors.ink3,
    lineHeight: 18,
  },

  // ─── Blueprint / processing screen (step 25) ───
  // ─── Blueprint processing screen ───
  bpContainer: {
    alignItems: "center" as const,
    paddingTop: 16,
  },
  bpCircleWrap: {
    width: 180,
    height: 180,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginBottom: 24,
  },
  bpPulseRing: {
    position: "absolute" as const,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: colors.apexLight,
  },
  bpPercentCenter: {
    fontFamily: fonts.displayBold,
    fontSize: 44,
    letterSpacing: -2,
    color: colors.ink,
  },
  bpTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 22,
    letterSpacing: -0.5,
    color: colors.ink,
    textAlign: "center" as const,
    lineHeight: 28,
    marginBottom: 16,
  },
  bpStatusNew: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.ink2,
    textAlign: "center" as const,
    marginBottom: 32,
  },
  bpChecklist: {
    width: "100%" as const,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 24,
  },
  bpChecklistTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.ink,
    marginBottom: 14,
  },
  bpCheckRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    marginBottom: 6,
    gap: 10,
  },
  bpCheckRowDone: {
    backgroundColor: colors.gainLight,
  },
  bpCheckLabel: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink3,
    flex: 1,
  },
  bpCheckLabelDone: {
    color: colors.ink,
  },
  bpCheckIcon: {
    marginLeft: 8,
  },

  // ─── Blueprint results (after 100%) ───
  bpHeroSection: {
    width: "100%" as const,
    alignItems: "center" as const,
    paddingTop: 8,
    paddingBottom: 24,
    paddingHorizontal: 24,
    marginBottom: 8,
  },
  bpCheckCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.apex,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginBottom: 20,
  },
  bpCongratsText: {
    fontFamily: fonts.display700,
    fontSize: 24,
    color: colors.ink,
    textAlign: "center" as const,
    lineHeight: 32,
    marginBottom: 16,
  },
  bpSummaryLine: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink3,
    textAlign: "center" as const,
    marginBottom: 8,
  },
  bpSummaryBadge: {
    backgroundColor: colors.gainLight,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginTop: 4,
  },
  bpSummaryBadgeText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink2,
    textAlign: "center" as const,
    lineHeight: 20,
  },
  bpSummaryBadgeGain: {
    fontFamily: fonts.bodySemiBold,
    color: colors.gain,
  },

  // ─── Premium results grid ───
  bpRecHeader: {
    width: "100%" as const,
    marginBottom: 16,
    marginTop: 8,
  },
  bpRecTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 17,
    color: colors.ink,
    marginBottom: 2,
  },
  bpRecSubtitle: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
  },
  bpTipCard: {
    width: "100%" as const,
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 18,
    marginBottom: 10,
    flexDirection: "row" as const,
    alignItems: "flex-start" as const,
    gap: 14,
    shadowColor: "#000" as const,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 2,
  },
  bpTipIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    flexShrink: 0,
  },
  bpTipTitle: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.ink,
    marginBottom: 4,
  },
  bpTipBody: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink2,
    lineHeight: 19,
    marginBottom: 6,
  },
  bpTipSource: {
    fontFamily: fonts.body,
    fontSize: 11,
    color: colors.signal,
    textDecorationLine: "underline" as const,
  },

  // ─── Notifications screen (step 26) ───
  notifContainer: {
    flex: 1,
    paddingHorizontal: 24,
  },
  notifHero: {
    flex: 1,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  notifIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(240,78,0,0.08)" as const,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginBottom: 24,
  },
  notifTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 26,
    color: colors.ink,
    textAlign: "center" as const,
    lineHeight: 32,
    letterSpacing: -0.5,
    marginBottom: 10,
  },
  notifBody: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink3,
    textAlign: "center" as const,
    lineHeight: 22,
  },
  notifCTAs: {
    paddingBottom: 44,
    paddingTop: 16,
  },
  notifEnableBtn: {
    width: "100%" as const,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: colors.apex,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    shadowColor: "rgba(240,78,0,1)" as const,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  notifEnableBtnText: {
    fontFamily: fonts.display,
    fontSize: 16,
    fontWeight: "800" as const,
    letterSpacing: 0.5,
    color: colors.white,
  },
  notifSkip: {
    paddingVertical: 14,
    alignItems: "center" as const,
  },
  notifSkipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.ink3,
  },

  // ─── Save / Sign-up screen (step 26) ───
  saveContainer: {
    alignItems: "center" as const,
    paddingTop: 40,
  },
  saveIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    marginBottom: 24,
  },
  saveTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 24,
    letterSpacing: -0.5,
    color: colors.ink,
    textAlign: "center" as const,
    marginBottom: 8,
  },
  saveSub: {
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink3,
    textAlign: "center" as const,
    lineHeight: 22,
    marginBottom: 28,
    paddingHorizontal: 8,
  },
  saveBenefits: {
    width: "100%" as const,
    marginBottom: 32,
  },
  saveBenefitRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    paddingVertical: 10,
    gap: 12,
  },
  saveBenefitText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.ink,
    flex: 1,
  },
  saveCta: {
    width: "100%" as const,
    paddingVertical: 16,
    borderRadius: 16,
    backgroundColor: colors.ink,
    alignItems: "center" as const,
    justifyContent: "center" as const,
  },
  saveCtaText: {
    fontFamily: fonts.display,
    fontSize: 16,
    fontWeight: "800" as const,
    letterSpacing: 0.5,
    color: colors.white,
  },
  saveSkip: {
    paddingVertical: 14,
    alignItems: "center" as const,
  },
  saveSkipText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 14,
    color: colors.ink3,
  },
  legalRow: {
    flexDirection: "row" as const,
    alignItems: "center" as const,
    gap: 14,
    paddingVertical: 6,
  },
  legalCheckbox: {
    width: 26,
    height: 26,
    borderRadius: 7,
    borderWidth: 2,
    borderColor: colors.border,
    alignItems: "center" as const,
    justifyContent: "center" as const,
    backgroundColor: colors.bg,
  },
  legalCheckboxChecked: {
    backgroundColor: colors.apex,
    borderColor: colors.apex,
  },
  legalText: {
    flex: 1,
    fontFamily: fonts.body,
    fontSize: 15,
    color: colors.ink,
    lineHeight: 22,
  },
  legalLink: {
    color: colors.apex,
    textDecorationLine: "underline" as const,
  },
});
