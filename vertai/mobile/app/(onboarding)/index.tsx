import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Image,
  Animated,
  Easing,
} from "react-native";
import { useRouter } from "expo-router";
import * as Haptics from "expo-haptics";
import { colors, fonts, spacing, radii } from "../../constants/theme";
import StepContainer from "../../components/onboarding/StepContainer";
import SelectionCard from "../../components/onboarding/SelectionCard";
import ChipSelect from "../../components/onboarding/ChipSelect";
import RulerSlider from "../../components/onboarding/RulerSlider";
import ScrollPicker from "../../components/onboarding/ScrollPicker";
import {
  onboardUser,
  fetchProgram,
  generateGuestProgram,
  startProgramGeneration,
  startGuestProgramGeneration,
  pollProgramJob,
  type ProgramJob,
  type Program,
} from "../../services/api";
import {
  setOnboardingComplete,
  saveProfile,
  saveUserId,
  saveProgramId,
  saveProgramData,
  setGuestMode,
  savePendingJobId,
  getPendingJobId,
  clearPendingJobId,
} from "../../services/storage";
import { useAuth } from "../../contexts/AuthContext";
import { useSubscription } from "../../contexts/SubscriptionContext";
import { LinearGradient } from "expo-linear-gradient";
import Svg, {
  Circle,
  Line,
  Path,
  Polygon,
  Polyline,
  Rect,
  Ellipse,
} from "react-native-svg";
import type { AthleteProfile } from "../../services/types";

const TOTAL_STEPS = 12;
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

const INJURY_CHIPS = [
  { value: "knee_pain", label: "Knee pain" },
  { value: "ankle_sprains", label: "Ankle sprains" },
  { value: "lower_back", label: "Lower back" },
  { value: "shin_splints", label: "Shin splints" },
  { value: "achilles", label: "Achilles" },
  { value: "hip_tightness", label: "Hip tightness" },
  { value: "shoulder", label: "Shoulder" },
  { value: "none", label: "None" },
];

const GENERATING_STEPS = [
  "Analyzing your profile",
  "Building Accumulation Phase",
  "Building Intensification Phase",
  "Building Realization Phase",
  "Finalizing your program",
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
        <View style={s.miniCard}>
          <View style={s.miniCardHeader}>
            <View>
              <Text style={s.eyebrow}>WEEK 6 OF 8</Text>
              <Text style={s.miniCardTitle}>Plyometric Power</Text>
            </View>
            <View style={s.tagApex}>
              <Text style={s.tagApexText}>AI BUILT</Text>
            </View>
          </View>
          {[
            ["Depth Jumps", "4 x 5"],
            ["Single-Leg Bounds", "3 x 8"],
            ["Tuck Jumps", "4 x 6"],
            ["Approach Jumps", "5 x 3"],
          ].map(([name, sets], i) => (
            <View
              key={name}
              style={[s.exerciseRow, i > 0 && s.exerciseRowBorder]}
            >
              <Text style={s.exerciseName}>{name}</Text>
              <Text style={s.exerciseSets}>{sets}</Text>
            </View>
          ))}
        </View>
        <View style={[s.miniCard, s.nudgeCard]}>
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
        </View>
      </View>
    </View>
  );
}

/* ─── Info interstitial slides ─── */
const INFO_SLIDES: Record<string, {
  titleParts: [string, string];
  subtitle: string;
}> = {
  every_detail: {
    titleParts: ["Every detail\n", "shapes your plan."],
    subtitle: "What you enter next directly builds your unique program — no templates, no guesswork.",
  },
  no_two_programs: {
    titleParts: ["No two programs\n", "are the same."],
    subtitle: "Your sport, experience, and schedule just shaped a program only you will ever see.",
  },
};

function InfoSlide({ slideId, onContinue }: { slideId: string; onContinue: () => void }) {
  const slide = INFO_SLIDES[slideId];

  return (
    <SafeAreaView style={s.infoContainer}>
      <View style={s.infoContent}>
        {slideId === "every_detail" && (
          <View style={s.infoVisualArea}>
            {/* Large profile card that looks like real app UI */}
            <View style={s.infoProfileCard}>
              {/* Header with avatar circle */}
              <View style={s.infoProfileHeader}>
                <View style={s.infoAvatarCircle}>
                  <Svg width={32} height={32} viewBox="0 0 24 24" fill="none">
                    <Circle cx={12} cy={7} r={3.5} stroke={colors.white} strokeWidth={2} />
                    <Path d="M5.5 20c0-3.6 2.9-6.5 6.5-6.5s6.5 2.9 6.5 6.5" stroke={colors.white} strokeWidth={2} strokeLinecap="round" />
                  </Svg>
                </View>
                <View>
                  <Text style={s.infoProfileName}>Your Profile</Text>
                  <Text style={s.infoProfileTag}>PERSONALIZED TRAINING</Text>
                </View>
              </View>

              {/* Stat grid — 2x2 */}
              <View style={s.infoStatGrid}>
                <View style={s.infoStatCell}>
                  <Text style={s.infoStatValue}>24</Text>
                  <Text style={s.infoStatLabel}>AGE</Text>
                </View>
                <View style={s.infoStatCell}>
                  <Text style={s.infoStatValue}>6'1"</Text>
                  <Text style={s.infoStatLabel}>HEIGHT</Text>
                </View>
                <View style={s.infoStatCell}>
                  <Text style={s.infoStatValue}>175</Text>
                  <Text style={s.infoStatLabel}>WEIGHT</Text>
                </View>
                <View style={s.infoStatCell}>
                  <Text style={[s.infoStatValue, { color: colors.apex }]}>3 yr</Text>
                  <Text style={s.infoStatLabel}>EXPERIENCE</Text>
                </View>
              </View>

              {/* Bottom insight row */}
              <View style={s.infoInsightRow}>
                <BoltIcon color={colors.apex} size={14} />
                <Text style={s.infoInsightText}>
                  These inputs shape every exercise, set, and rep in your program.
                </Text>
              </View>
            </View>
          </View>
        )}

        {slideId === "no_two_programs" && (
          <View style={s.infoVisualArea}>
            {/* Full-width program comparison */}
            <View style={s.infoProgramCompare}>
              {/* Generic program — faded */}
              <View style={s.infoGenericProgram}>
                <Text style={s.infoGenericLabel}>GENERIC TEMPLATE</Text>
                <View style={s.infoGenericRows}>
                  <View style={s.infoGenericRow}>
                    <View style={[s.infoGenericBar, { width: "70%" }]} />
                    <View style={[s.infoGenericBar, { width: 36 }]} />
                  </View>
                  <View style={s.infoGenericRow}>
                    <View style={[s.infoGenericBar, { width: "55%" }]} />
                    <View style={[s.infoGenericBar, { width: 36 }]} />
                  </View>
                  <View style={s.infoGenericRow}>
                    <View style={[s.infoGenericBar, { width: "65%" }]} />
                    <View style={[s.infoGenericBar, { width: 36 }]} />
                  </View>
                </View>
                {/* X overlay */}
                <View style={s.infoGenericX}>
                  <Svg width={28} height={28} viewBox="0 0 24 24" fill="none">
                    <Line x1={6} y1={6} x2={18} y2={18} stroke="#D44" strokeWidth={3} strokeLinecap="round" />
                    <Line x1={18} y1={6} x2={6} y2={18} stroke="#D44" strokeWidth={3} strokeLinecap="round" />
                  </Svg>
                </View>
              </View>

              {/* Divider with "vs" */}
              <View style={s.infoVsDivider}>
                <View style={s.infoVsLine} />
                <Text style={s.infoVsText}>VS</Text>
                <View style={s.infoVsLine} />
              </View>

              {/* Your program — highlighted */}
              <View style={s.infoYourProgram}>
                <View style={s.infoYourProgramHeader}>
                  <Text style={s.infoYourProgramLabel}>YOUR PROGRAM</Text>
                  <View style={s.infoAiBadge}>
                    <Text style={s.infoAiBadgeText}>AI BUILT</Text>
                  </View>
                </View>
                <View style={s.infoYourProgramRows}>
                  {[
                    ["Depth Jumps", "4 x 5"],
                    ["Bulgarian Split Squats", "3 x 8"],
                    ["Approach Jumps", "5 x 3"],
                  ].map(([name, sets], i) => (
                    <View key={i} style={[s.infoExerciseRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border }]}>
                      <Text style={s.infoExerciseName}>{name}</Text>
                      <Text style={s.infoExerciseSets}>{sets}</Text>
                    </View>
                  ))}
                </View>
              </View>
            </View>
          </View>
        )}

        {/* Text */}
        <View style={s.infoTextArea}>
          <Text style={s.infoHeadline}>
            {slide.titleParts[0]}
            <Text style={{ color: colors.apex }}>{slide.titleParts[1]}</Text>
          </Text>
          <Text style={s.infoSubtitle}>{slide.subtitle}</Text>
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
  const spinAnim = useRef(new Animated.Value(0)).current;
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const anim = Animated.loop(
      Animated.timing(spinAnim, {
        toValue: 1,
        duration: 2500,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    anim.start();
    return () => anim.stop();
  }, [spinAnim]);

  const spin = spinAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ["0deg", "360deg"],
  });

  return (
    <SafeAreaView style={s.genContainer}>
      <View style={s.genContent}>
        {/* Ring spinner */}
        <View style={s.genRing}>
          <Animated.View style={{ transform: [{ rotate: spin }] }}>
            <Svg width={128} height={128} viewBox="0 0 128 128">
              <Circle
                cx={64}
                cy={64}
                r={56}
                fill="none"
                stroke={colors.surface2}
                strokeWidth={5}
              />
              <Circle
                cx={64}
                cy={64}
                r={56}
                fill="none"
                stroke={colors.apex}
                strokeWidth={5}
                strokeLinecap="round"
                strokeDasharray="88 264"
              />
            </Svg>
          </Animated.View>
          <View style={s.genRingCenter}>
            <BoltIcon color={colors.apex} size={28} />
          </View>
        </View>

        <Text style={s.genTitle}>Building your program...</Text>
        <Text style={s.genSub}>
          Designing a plan personalized to your goals and abilities.
        </Text>
        <Text style={s.genTimeHint}>
          {elapsed < 15
            ? "Analyzing your profile..."
            : elapsed < 40
            ? "This takes about 30 seconds"
            : "Just a moment longer..."}
        </Text>

        {/* Step progress list */}
        <View style={s.genSteps}>
          {GENERATING_STEPS.map((label, i) => {
            const isActive = i === genStepIdx;
            return (
              <View key={label} style={s.genStep}>
                <View
                  style={[
                    s.genStepDot,
                    isActive && s.genStepActive,
                    !isActive && s.genStepPending,
                  ]}
                >
                  {isActive ? (
                    <BoltIcon color={colors.apex} size={12} />
                  ) : (
                    <Text style={s.genStepPendingNum}>{i + 1}</Text>
                  )}
                </View>
                <Text
                  style={[
                    s.genStepText,
                    !isActive && s.genStepTextPending,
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
  injuryNotes,
  onStart,
}: {
  currentVert: number;
  goalVert: number;
  trainingDays: number;
  injuryNotes: string;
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

        {/* Info note */}
        {injuryNotes.length > 0 && (
          <Animated.View
            style={[
              s.readyNote,
              {
                opacity: journeyOpacity,
                transform: [{ translateY: journeyTranslate }],
              },
            ]}
          >
            <View style={s.readyNoteIcon}>
              <ShieldIcon color={colors.signal} />
            </View>
            <Text style={s.readyNoteText}>
              <Text style={{ color: colors.ink, fontFamily: fonts.bodySemiBold }}>
                Injury caution noted.
              </Text>{" "}
              The AI avoided risky exercises. Your program is built around your abilities.
            </Text>
          </Animated.View>
        )}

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
  const { presentPaywall, setPaywallSeen } = useSubscription();
  const [step, setStep] = useState(0);
  const [welcomePage, setWelcomePage] = useState(0);
  const pendingBuild = useRef(false);
  const authRetries = useRef(0);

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
  const [injuries, setInjuries] = useState<string[]>([]);
  const [injuryNotes, setInjuryNotes] = useState("");
  const [sport, setSport] = useState("");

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
  const [showAccountChoice, setShowAccountChoice] = useState(false);
  const [interstitialId, setInterstitialId] = useState<string | null>(null);

  // Auto-resume build after sign-up provides a session
  useEffect(() => {
    if (session && pendingBuild.current) {
      pendingBuild.current = false;
      handleAuthenticatedSubmit();
    }
  }, [session]);

  // Recover pending job on mount (handles app crash / reopen)
  useEffect(() => {
    (async () => {
      const pendingJobId = await getPendingJobId();
      if (!pendingJobId) return;

      setLoading(true);
      setGenStepIdx(0);
      try {
        const completedJob = await pollProgramJob(pendingJobId, (job) => {
          if (job.current_phase > 0) setGenStepIdx(job.current_phase);
        });

        if (completedJob.status === "failed") {
          setError("Your program generation failed. Please tap retry.");
          await clearPendingJobId();
          setLoading(false);
          return;
        }

        if (completedJob.program_id) {
          await saveProgramId(completedJob.program_id);
          try {
            const program = await fetchProgram();
            await saveProgramData(program);
          } catch {}
        } else if (completedJob.program) {
          await saveProgramData(completedJob.program as Program);
          await setGuestMode(true);
        }

        await clearPendingJobId();
        await setOnboardingComplete();
        setLoading(false);
        setProgramReady(true);
      } catch {
        await clearPendingJobId();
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
      case 1:
        return gender !== "";
      case 2: {
        const a = computeAge();
        return a >= 10 && a <= 80;
      }
      case 3:
        return heightValue > 0;
      case 4:
        return weightValue > 0;
      case 5:
        return experience !== "";
      case 6:
        return trainingDaysSelected.length >= 3 && trainingDaysSelected.length <= 6;
      case 7:
        return sport !== "";
      case 8:
        return vertUnknown || currentVert > 0;
      case 9:
        return goalSkipped || goalVert > 0;
      case 10:
        return equipment.length > 0;
      case 11:
        return workoutDuration > 0;
      case 12:
        return true; // injuries are optional
      default:
        return false;
    }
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
      injury_notes: injuries.filter(i => i !== "none").join(", ") + (injuryNotes ? ". " + injuryNotes.trim() : ""),
      sport,
    };
  }

  async function handleSubmit() {
    // Show paywall first (free, monthly, yearly)
    await presentPaywall();
    await setPaywallSeen();

    // Then handle account creation
    if (!session) {
      setShowAccountChoice(true);
      return;
    }

    await handleAuthenticatedSubmit();
  }

  async function handleAuthenticatedSubmit() {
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
      await setOnboardingComplete();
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
          router.push("/(auth)/sign-up");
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

  async function handleGuestSubmit() {
    setShowAccountChoice(false);
    setLoading(true);
    setError(null);
    setGenStepIdx(0);

    const profile = buildProfile();
    try {
      const { job_id } = await startGuestProgramGeneration(profile);
      await savePendingJobId(job_id);

      const completedJob = await pollProgramJob(job_id, (job) => {
        if (job.current_phase > 0) {
          setGenStepIdx(job.current_phase);
        }
      });

      if (completedJob.status === "failed") {
        throw new Error(completedJob.error_message || "Program generation failed");
      }

      const program = completedJob.program as Program;
      await saveProfile(profile);
      await saveProgramData(program);
      await setGuestMode(true);
      await clearPendingJobId();
      await setOnboardingComplete();
      setLoading(false);
      setProgramReady(true);
    } catch (err: any) {
      const msg = err.message || "";
      if (msg.includes("credit balance") || msg.includes("billing")) {
        setError("Our servers are temporarily unavailable. Please try again later.");
      } else if (msg.includes("Network request failed") || msg.includes("fetch")) {
        setError("No internet connection. Check your network and try again.");
      } else {
        console.error("Guest onboard error:", msg);
        const detail = msg.match(/\(\d+\):\s*(.*)/s)?.[1] || "";
        const shortDetail = detail.length > 120 ? detail.slice(0, 120) + "..." : detail;
        setError(`Something went wrong building your program.${shortDetail ? `\n${shortDetail}` : ""}\nTap retry to try again.`);
      }
      await clearPendingJobId();
      setLoading(false);
    }
  }

  function handleCreateAccount() {
    setShowAccountChoice(false);
    pendingBuild.current = true;
    router.push("/(auth)/sign-up");
  }

  function handleNext() {
    if (step === TOTAL_STEPS) {
      handleSubmit();
    } else {
      // Show info interstitials at key transition points
      if (step === 2) {
        setInterstitialId("every_detail");
        return;
      }
      if (step === 7) {
        setInterstitialId("no_two_programs");
        return;
      }
      // When advancing to the goal step, ensure goalVert >= currentVert
      if (step === 8 && !vertUnknown && goalVert < currentVert) {
        setGoalVert(currentVert + 4);
      }
      setStep((prev) => prev + 1);
    }
  }

  function handleBack() {
    // Reset skip flags when returning to vertical height steps
    if (step === 9) setVertUnknown(false);
    if (step === 10) setGoalSkipped(false);
    if (step > 1) setStep((prev) => prev - 1);
  }

  function handleSkip() {
    handleNext();
  }

  function toggleEquipment(val: string) {
    setEquipment((prev) =>
      prev.includes(val) ? prev.filter((v) => v !== val) : [...prev, val]
    );
  }

  function toggleInjury(val: string) {
    if (val === "none") {
      setInjuries(["none"]);
      return;
    }
    setInjuries((prev) => {
      const filtered = prev.filter((v) => v !== "none");
      return filtered.includes(val)
        ? filtered.filter((v) => v !== val)
        : [...filtered, val];
    });
  }

  // ─── Account Choice (create account or skip) ───
  if (showAccountChoice) {
    return (
      <SafeAreaView style={s.safeArea}>
        <View style={s.accountChoiceContainer}>
          <View style={s.accountChoiceContent}>
            <Text style={s.accountChoiceTitle}>Save Your Program</Text>
            <Text style={s.accountChoiceSubtitle}>
              Create a free account so you never lose your program.
            </Text>

            <TouchableOpacity
              onPress={handleCreateAccount}
              style={s.accountChoicePrimaryBtn}
              activeOpacity={0.85}
            >
              <Text style={s.accountChoicePrimaryBtnText}>Save It Free</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleGuestSubmit}
              style={s.accountChoiceSecondaryBtn}
              activeOpacity={0.85}
            >
              <Text style={s.accountChoiceSecondaryBtnText}>Continue Without Saving</Text>
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ─── Program Ready ───
  if (programReady) {
    return (
      <ProgramReadyScreen
        currentVert={vertUnknown ? 0 : currentVert}
        goalVert={goalSkipped ? 0 : goalVert}
        trainingDays={trainingDays}
        injuryNotes={injuries.filter(i => i !== "none").join(", ") + (injuryNotes ? ". " + injuryNotes : "")}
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
        onRetry={session ? handleAuthenticatedSubmit : handleGuestSubmit}
      />
    );
  }

  // ─── Info interstitials (sprinkled between form steps) ───
  if (interstitialId) {
    const nextStepMap: Record<string, number> = {
      every_detail: 3,
      no_two_programs: 8,
    };
    return (
      <InfoSlide
        slideId={interstitialId}
        onContinue={() => {
          const nextStep = nextStepMap[interstitialId];
          setInterstitialId(null);
          setStep(nextStep);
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
  const stepContent = () => {
    switch (step) {
      case 1:
        return (
          <View style={s.selectGrid}>
            <SelectionCard
              label="Male"
              description="Baseline metrics calibrated for male physiology."
              selected={gender === "male"}
              onPress={() => setGender("male")}
              icon={<MaleIcon color={gender === "male" ? colors.apex : colors.ink3} />}
              iconSize="lg"
            />
            <SelectionCard
              label="Female"
              description="Baseline metrics calibrated for female physiology."
              selected={gender === "female"}
              onPress={() => setGender("female")}
              icon={<FemaleIcon color={gender === "female" ? colors.apex : colors.ink3} />}
              iconSize="lg"
            />
            <SelectionCard
              label="Skip"
              description="Metrics will be determined from your performance data."
              selected={gender === "other"}
              onPress={() => setGender("other")}
              icon={<OtherIcon color={gender === "other" ? colors.apex : colors.ink3} />}
              iconSize="lg"
            />
          </View>
        );

      case 2:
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

      case 3:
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

      case 4:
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
            />
          </>
        );

      case 5:
        return (
          <View style={s.selectGrid}>
            <SelectionCard
              label="Beginner"
              description="New to jump training or structured workouts. Less than 6 months of experience."
              selected={experience === "beginner"}
              onPress={() => setExperience("beginner")}
              icon={<BeginnerIcon color={experience === "beginner" ? colors.apex : colors.ink3} />}
            />
            <SelectionCard
              label="Intermediate"
              description="Consistent training for 6+ months. Familiar with plyometrics and lifting."
              selected={experience === "intermediate"}
              onPress={() => setExperience("intermediate")}
              icon={<IntermediateIcon color={experience === "intermediate" ? colors.apex : colors.ink3} />}
            />
            <SelectionCard
              label="Advanced"
              description="2+ years of structured jump and strength training. Competitive athlete."
              selected={experience === "advanced"}
              onPress={() => setExperience("advanced")}
              icon={<AdvancedIcon color={experience === "advanced" ? colors.apex : colors.ink3} />}
            />
          </View>
        );

      case 6:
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

      case 7:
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
                    onPress={() => setSport(sp)}
                    icon={IconComp ? <IconComp color={isSelected ? colors.apex : colors.ink3} /> : undefined}
                    iconSize="sm"
                    compact
                  />
                </View>
              );
            })}
          </View>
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

      case 9:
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

      case 10:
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

      case 11:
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

      case 12:
        return (
          <>
            <Text style={s.sectionLabel}>COMMON ISSUES</Text>
            <ChipSelect
              options={INJURY_CHIPS}
              selected={injuries}
              onToggle={toggleInjury}
            />
            <Text style={[s.sectionLabel, { marginTop: 22 }]}>NOTES (OPTIONAL)</Text>
            <TextInput
              style={s.textArea}
              value={injuryNotes}
              onChangeText={setInjuryNotes}
              placeholder="e.g. Had ACL surgery in 2024..."
              placeholderTextColor={colors.borderDark}
              multiline
            />
            <View style={s.infoBanner}>
              <View style={s.infoBannerIcon}>
                <ShieldIcon color={colors.signal} />
              </View>
              <Text style={s.infoBannerText}>
                The AI will never program exercises that conflict with your injuries. It's not a doctor — consult one for active issues.
              </Text>
            </View>
          </>
        );

      default:
        return null;
    }
  };

  const stepTitles: Record<number, { title: string; subtitle?: string }> = {
    1: {
      title: "What is your gender?",
      subtitle: "The AI adjusts baseline strength metrics and training benchmarks accordingly.",
    },
    2: {
      title: "Date of birth",
      subtitle: "The AI adjusts exercise selection, intensity, and recovery based on your age.",
    },
    3: {
      title: "How tall are you?",
      subtitle: "The AI uses your height to calibrate jump measurement from video.",
    },
    4: {
      title: "What's your weight?",
      subtitle: "The AI uses this to scale training loads and estimate force output.",
    },
    5: {
      title: "Training experience?",
      subtitle: "The AI sets intensity and exercise complexity based on where you are.",
    },
    6: {
      title: "Which days do you train?",
      subtitle: "Tap the days you're available. The AI builds rest days around your schedule.",
    },
    7: {
      title: "What's your sport?",
      subtitle: "Your jump training program is built to complement your sport's demands.",
    },
    8: {
      title: "Current jump height?",
      subtitle: "Not sure? Skip for now — the AI will measure it from your first recording.",
    },
    9: {
      title: "Set your goal",
      subtitle: "The AI designs your program to close this gap as fast as safely possible.",
    },
    10: {
      title: "What do you have?",
      subtitle: "The AI only programs exercises your equipment supports.",
    },
    11: {
      title: "How long can you train?",
      subtitle: "The AI will build workouts that fit within your available time.",
    },
    12: {
      title: "Anything the AI should know?",
      subtitle: "The AI will avoid risky exercises and progress you safely.",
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
        onBack={step > 1 ? handleBack : undefined}
        onSkip={step === 8 ? handleSkip : undefined}
        nextLabel={step === TOTAL_STEPS ? "Build My Program" : "Continue"}
        nextDisabled={!canProceed()}
        fillContent={step === 3 || step === 4 || step === 8 || step === 9}
        secondaryAction={
          step === 8 ? (
            <TouchableOpacity
              onPress={() => { setVertUnknown(true); handleNext(); }}
              style={s.notSureLink}
            >
              <Text style={s.notSureLinkText}>I'm not sure</Text>
            </TouchableOpacity>
          ) : step === 9 ? (
            <TouchableOpacity
              onPress={() => { setGoalSkipped(true); handleNext(); }}
              style={s.notSureLink}
            >
              <Text style={s.notSureLinkText}>I'll decide later</Text>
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
  genRing: {
    width: 128,
    height: 128,
    position: "relative",
    marginBottom: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  genRingCenter: {
    position: "absolute",
    top: "50%",
    left: "50%",
    marginTop: -14,
    marginLeft: -14,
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
});
