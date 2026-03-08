import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  SafeAreaView,
  Image,
} from "react-native";
import { useRouter } from "expo-router";
import { colors, fonts, spacing, radii } from "../../constants/theme";
import StepContainer from "../../components/onboarding/StepContainer";
import SelectionCard from "../../components/onboarding/SelectionCard";
import ChipSelect from "../../components/onboarding/ChipSelect";
import NumericInput from "../../components/onboarding/NumericInput";
import ScrollPicker from "../../components/onboarding/ScrollPicker";
import { onboardUser } from "../../services/api";
import {
  setOnboardingComplete,
  saveProfile,
  saveUserId,
} from "../../services/storage";
import { LinearGradient } from "expo-linear-gradient";
import type { AthleteProfile } from "../../services/types";

const TOTAL_STEPS = 7;

/* ─── Welcome slide data ─── */
const WELCOME_SLIDES = [
  {
    titleParts: ["Jump Smarter\n", "with AI."] as const,
    titleAccent: colors.apex,
    subtitle:
      "VertAI analyzes your jump mechanics, grades your form, and builds programs that adapt to you — all from a single video.",
    cta: "Get Started",
  },
  {
    titleParts: ["AI sees what\n", "you can't."] as const,
    titleAccent: colors.signal,
    subtitle:
      "One video. The AI measures every joint angle, tracks your force output, and grades your form — no expensive equipment needed.",
    cta: "Next",
  },
  {
    titleParts: ["AI that adapts\n", "to you."] as const,
    titleAccent: colors.apex,
    subtitle:
      "Every time you record a jump, the AI finds what's holding you back and rewrites your program to fix it.",
    cta: "Let's Build Your Program",
  },
];

const EQUIPMENT_OPTIONS = [
  { value: "full_gym", label: "Full Gym" },
  { value: "dumbbells_only", label: "Dumbbells Only" },
  { value: "bodyweight_only", label: "Bodyweight Only" },
  { value: "resistance_bands", label: "Resistance Bands" },
  { value: "pull_up_bar", label: "Pull-up Bar" },
  { value: "outdoor_field", label: "Outdoor / Field" },
];

const SPORT_OPTIONS = [
  "Basketball",
  "Volleyball",
  "Football",
  "Soccer",
  "Track & Field",
  "General Athletics",
];

const LOADING_MESSAGES = [
  "Analyzing your profile...",
  "Designing your periodization...",
  "Building week-by-week exercises...",
  "Optimizing for your goals...",
  "Finalizing your program...",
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
   Hero components for welcome screens
   ═══════════════════════════════════════════ */

/** Screen 1: Photo hero — athlete jumping
 *  CSS ::before  inset, z1 → linear-gradient(180deg, rgba(bg,0) 40%, rgba(bg,0.3) 80%, rgba(bg,1) 100%)
 *  CSS ::after   bottom 120px, z2 → linear-gradient(to top, bg 10%, transparent)
 */
function PhotoHero() {
  return (
    <View style={s.photoHero}>
      {/* Image offset to mimic object-position: center 30% */}
      <View style={s.heroImageWrap}>
        <Image
          source={require("../../assets/images/onboarding/hero_1.jpeg")}
          style={[s.heroImage, { top: "-20%" }]}
          resizeMode="cover"
        />
      </View>
      {/* ::before — full-height fade: transparent 0-40%, 0.3 wash at 80%, solid at 100% */}
      <LinearGradient
        colors={[
          "rgba(247,245,240,0)",
          "rgba(247,245,240,0)",
          "rgba(247,245,240,0.3)",
          "rgba(247,245,240,1)",
        ]}
        locations={[0, 0.4, 0.8, 1.0]}
        style={s.heroOverlayFull}
      />
      {/* ::after — bottom 120px: solid bg 10% → transparent */}
      <LinearGradient
        colors={[colors.bg, colors.bg, "transparent"]}
        locations={[0, 0.1, 1.0]}
        start={{ x: 0.5, y: 1 }}
        end={{ x: 0.5, y: 0 }}
        style={[s.heroGradientBottom, { height: 120 }]}
      />
    </View>
  );
}

/** Screen 2: Analysis hero — photo with floating angle labels + grade badge
 *  CSS ::before  inset, z1 → rgba(247,245,240,0.15) flat overlay
 *  CSS ::after   bottom 100px, z2 → linear-gradient(to top, bg 5%, transparent)
 */
function AnalysisHero() {
  return (
    <View style={s.analysisHero}>
      {/* Image offset to mimic object-position: center 20% */}
      <View style={s.heroImageWrap}>
        <Image
          source={require("../../assets/images/onboarding/hero_2.jpeg")}
          style={[s.heroImage, { top: "-30%" }]}
          resizeMode="cover"
        />
      </View>

      {/* ::before — flat 15% warm wash */}
      <View style={[s.heroOverlayFull, { backgroundColor: "rgba(247,245,240,0.15)" }]} />

      {/* ::after — bottom 100px: solid bg 5% → transparent */}
      <LinearGradient
        colors={[colors.bg, colors.bg, "transparent"]}
        locations={[0, 0.05, 1.0]}
        start={{ x: 0.5, y: 1 }}
        end={{ x: 0.5, y: 0 }}
        style={[s.heroGradientBottom, { height: 100 }]}
      />

      {/* Floating labels */}
      <View style={[s.aLabel, { top: "55%", left: "60%" }]}>
        <Text style={[s.aLabelVal, { color: colors.apex }]}>102°</Text>
        <Text style={s.aLabelName}>KNEE ANGLE</Text>
      </View>
      <View style={[s.aLabel, { top: "32%", left: "6%" }]}>
        <Text style={[s.aLabelVal, { color: colors.signal }]}>168°</Text>
        <Text style={s.aLabelName}>HIP EXTENSION</Text>
      </View>
      <View style={[s.aLabel, { top: "72%", left: "6%" }]}>
        <Text style={[s.aLabelVal, { color: colors.gain }]}>2.4x</Text>
        <Text style={s.aLabelName}>EST. FORCE</Text>
      </View>

      {/* Grade badge */}
      <View style={s.gradeBadge}>
        <Text style={s.gradeVal}>A-</Text>
        <Text style={s.gradeLbl}>FORM</Text>
      </View>
    </View>
  );
}

/** Screen 3: Program card stack + AI nudge
 *  CSS: radial-gradient orange glow center-bottom + green glow upper-right + surface2
 *  CSS ::after: 120px bottom gradient same as intro-hero
 */
function AdaptiveHero() {
  return (
    <View style={s.adaptiveHero}>
      {/* Radial glow approximations */}
      <View style={s.glowOrange} />
      <View style={s.glowGreen} />

      {/* Full-height fade matching PhotoHero ::before */}
      <LinearGradient
        colors={[
          "rgba(247,245,240,0)",
          "rgba(247,245,240,0)",
          "rgba(247,245,240,0.3)",
          "rgba(247,245,240,1)",
        ]}
        locations={[0, 0.4, 0.8, 1.0]}
        style={s.heroOverlayFull}
      />

      <View style={s.cardsStack}>
        {/* Program card */}
        <View style={s.miniCard}>
          <View style={s.miniCardHeader}>
            <View>
              <Text style={s.eyebrow}>WEEK 6 OF 8</Text>
              <Text style={s.miniCardTitle}>Plyometric Power</Text>
            </View>
            <View style={s.tagApex}>
              <Text style={s.tagApexText}>AI ADJUSTED</Text>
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

        {/* Nudge card */}
        <View style={[s.miniCard, s.nudgeCard]}>
          <View style={s.nudgeIcon}>
            <Text style={{ fontSize: 14 }}>🧠</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.nudgeText}>
              <Text style={{ fontFamily: fonts.bodySemiBold, color: colors.ink }}>
                Pause squats added
              </Text>{" "}
              to fix your knee angle. Program updated automatically.
            </Text>
          </View>
        </View>
      </View>

      {/* ::after — bottom 120px fade */}
      <LinearGradient
        colors={[colors.bg, colors.bg, "transparent"]}
        locations={[0, 0.1, 1.0]}
        start={{ x: 0.5, y: 1 }}
        end={{ x: 0.5, y: 0 }}
        style={[s.heroGradientBottom, { height: 120 }]}
      />
    </View>
  );
}

/* ═══════════════════════════════════════════
   Main screen
   ═══════════════════════════════════════════ */

export default function OnboardingScreen() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [welcomePage, setWelcomePage] = useState(0);

  // Birthday state
  const [birthMonth, setBirthMonth] = useState(0);
  const [birthDay, setBirthDay] = useState(14);
  const [birthYear, setBirthYear] = useState(6);

  // Form state
  const [useMetric, setUseMetric] = useState(false);
  const [heightFt, setHeightFt] = useState("");
  const [heightIn, setHeightIn] = useState("");
  const [heightCm, setHeightCm] = useState("");
  const [weight, setWeight] = useState("");
  const [currentVert, setCurrentVert] = useState("");
  const [vertUnknown, setVertUnknown] = useState(false);
  const [goalVert, setGoalVert] = useState("");
  const [experience, setExperience] = useState<
    "beginner" | "intermediate" | "advanced" | ""
  >("");
  const [trainingDays, setTrainingDays] = useState(3);
  const [equipment, setEquipment] = useState<string[]>([]);
  const [injuryNotes, setInjuryNotes] = useState("");
  const [noInjuries, setNoInjuries] = useState(true);
  const [sport, setSport] = useState("");

  // Loading state
  const [loading, setLoading] = useState(false);
  const [loadingMsgIdx, setLoadingMsgIdx] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!loading) return;
    const interval = setInterval(() => {
      setLoadingMsgIdx((i) => (i + 1) % LOADING_MESSAGES.length);
    }, 3000);
    return () => clearInterval(interval);
  }, [loading]);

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
      case 1: {
        const a = computeAge();
        return a >= 10 && a <= 80;
      }
      case 2: {
        const hv = useMetric
          ? heightCm.length > 0 && parseFloat(heightCm) > 0
          : heightFt.length > 0 && parseInt(heightFt) > 0;
        return hv && weight.length > 0 && parseFloat(weight) > 0;
      }
      case 3:
        return (
          (vertUnknown || (currentVert.length > 0 && parseFloat(currentVert) > 0)) &&
          goalVert.length > 0 &&
          parseFloat(goalVert) > 0
        );
      case 4:
        return experience !== "";
      case 5:
        return sport !== "";
      case 6:
        return equipment.length > 0;
      default:
        return false;
    }
  }

  function buildProfile(): AthleteProfile {
    const totalInches = useMetric
      ? parseFloat(heightCm || "0") / 2.54
      : parseInt(heightFt || "0") * 12 + parseInt(heightIn || "0");
    const weightLbs = useMetric
      ? parseFloat(weight || "0") * 2.20462
      : parseFloat(weight || "0");
    return {
      age: computeAge(),
      height_inches: Math.round(totalInches * 10) / 10,
      weight_lbs: Math.round(weightLbs * 10) / 10,
      current_vertical_inches: vertUnknown ? null : parseFloat(currentVert),
      vertical_goal_inches: parseFloat(goalVert),
      experience_level: experience as "beginner" | "intermediate" | "advanced",
      training_days_per_week: trainingDays,
      equipment,
      injury_notes: noInjuries ? "" : injuryNotes.trim(),
      sport,
    };
  }

  async function handleSubmit() {
    setLoading(true);
    setError(null);
    setLoadingMsgIdx(0);
    const profile = buildProfile();
    try {
      const { user_id } = await onboardUser(profile);
      await saveProfile(profile);
      await saveUserId(user_id);
      await setOnboardingComplete();
      router.replace("/(tabs)");
    } catch (err: any) {
      setError(err.message || "Something went wrong");
      setLoading(false);
    }
  }

  function handleNext() {
    if (step === TOTAL_STEPS - 1) {
      handleSubmit();
    } else {
      setStep((prev) => prev + 1);
    }
  }

  function handleBack() {
    if (step > 0) setStep((prev) => prev - 1);
  }

  function toggleEquipment(val: string) {
    setEquipment((prev) =>
      prev.includes(val) ? prev.filter((v) => v !== val) : [...prev, val]
    );
  }

  // ─── Loading screen ───
  if (loading) {
    return (
      <SafeAreaView style={s.loadingContainer}>
        <View style={s.loadingLogoWrap}>
          <View style={s.loadingTriangle} />
        </View>
        <ActivityIndicator size="large" color={colors.apex} style={{ marginTop: 24 }} />
        <Text style={s.loadingMsg}>{LOADING_MESSAGES[loadingMsgIdx]}</Text>
        {error && (
          <View style={s.errorWrap}>
            <Text style={s.errorText}>{error}</Text>
            <TouchableOpacity onPress={handleSubmit} style={s.retryBtn}>
              <Text style={s.retryText}>Retry</Text>
            </TouchableOpacity>
          </View>
        )}
      </SafeAreaView>
    );
  }

  // ─── Step 0: Welcome carousel ───
  if (step === 0) {
    const slide = WELCOME_SLIDES[welcomePage];
    const isLastSlide = welcomePage === WELCOME_SLIDES.length - 1;

    const heroes = [<PhotoHero key={0} />, <AnalysisHero key={1} />, <AdaptiveHero key={2} />];

    return (
      <View style={s.welcomeContainer}>
        {/* Hero area — 55% of screen */}
        {heroes[welcomePage]}

        {/* Lower text + CTA */}
        <View style={s.introLower}>
          <Text style={s.introTitle}>
            {slide.titleParts[0]}
            <Text style={{ color: slide.titleAccent }}>{slide.titleParts[1]}</Text>
          </Text>
          <Text style={s.introSubtitle}>{slide.subtitle}</Text>

          <View style={s.introBottom}>
            {/* Dots */}
            <View style={s.dotsRow}>
              {[0, 1, 2].map((i: number) => {
                const isActive = i === welcomePage;
                const isPast = i < welcomePage;
                return (
                  <View
                    key={i}
                    style={[
                      s.dot,
                      isActive && s.dotActive,
                      isPast && s.dotPast,
                    ]}
                  />
                );
              })}
            </View>

            {/* CTA button */}
            <TouchableOpacity
              onPress={() => {
                if (isLastSlide) handleNext();
                else setWelcomePage(welcomePage + 1);
              }}
              style={s.ctaBtn}
              activeOpacity={0.85}
            >
              <Text style={s.ctaText}>{slide.cta}</Text>
            </TouchableOpacity>

            {/* Sign in link */}
            <TouchableOpacity>
              <Text style={s.textLink}>
                Already have an account?{" "}
                <Text style={s.textLinkAccent}>Sign In</Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    );
  }

  // ─── Steps 1-6 ───
  const stepContent = () => {
    switch (step) {
      case 1:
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

      case 2:
        return (
          <>
            <View style={s.unitToggleRow}>
              <TouchableOpacity
                onPress={() => setUseMetric(false)}
                style={[s.unitBtn, !useMetric && s.unitBtnActive]}
              >
                <Text style={[s.unitBtnText, !useMetric && s.unitBtnTextActive]}>
                  ft / lbs
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setUseMetric(true)}
                style={[s.unitBtn, useMetric && s.unitBtnActive]}
              >
                <Text style={[s.unitBtnText, useMetric && s.unitBtnTextActive]}>
                  cm / kg
                </Text>
              </TouchableOpacity>
            </View>
            {useMetric ? (
              <NumericInput
                value={heightCm}
                onChangeText={setHeightCm}
                placeholder="178"
                unit="cm"
                label="Height"
              />
            ) : (
              <View style={s.heightRow}>
                <View style={{ flex: 1 }}>
                  <NumericInput
                    value={heightFt}
                    onChangeText={setHeightFt}
                    placeholder="5"
                    unit="ft"
                    label="Height"
                  />
                </View>
                <View style={{ flex: 1, marginLeft: spacing.sm }}>
                  <NumericInput
                    value={heightIn}
                    onChangeText={setHeightIn}
                    placeholder="10"
                    unit="in"
                    label=" "
                  />
                </View>
              </View>
            )}
            <NumericInput
              value={weight}
              onChangeText={setWeight}
              placeholder={useMetric ? "80" : "175"}
              unit={useMetric ? "kg" : "lbs"}
              label="Weight"
            />
          </>
        );

      case 3:
        return (
          <>
            <Text style={s.sectionLabel}>Current Vertical</Text>
            {!vertUnknown && (
              <NumericInput
                value={currentVert}
                onChangeText={setCurrentVert}
                placeholder="28"
                unit="inches"
              />
            )}
            <TouchableOpacity
              onPress={() => {
                setVertUnknown(!vertUnknown);
                if (!vertUnknown) setCurrentVert("");
              }}
              style={[s.toggleBtn, vertUnknown && s.toggleActive]}
            >
              <Text style={[s.toggleText, vertUnknown && s.toggleTextActive]}>
                I don't know my vertical
              </Text>
            </TouchableOpacity>
            <View style={s.divider} />
            <Text style={s.sectionLabel}>Goal Vertical</Text>
            <NumericInput
              value={goalVert}
              onChangeText={setGoalVert}
              placeholder="36"
              unit="inches"
            />
            <Text style={s.hint}>
              Average NBA vertical: 28-34" | Elite: 36-46"
            </Text>
          </>
        );

      case 4:
        return (
          <>
            <SelectionCard
              label="Beginner"
              description="New to jump training or less than 6 months of experience"
              selected={experience === "beginner"}
              onPress={() => setExperience("beginner")}
            />
            <SelectionCard
              label="Intermediate"
              description="6 months to 2 years of structured training"
              selected={experience === "intermediate"}
              onPress={() => setExperience("intermediate")}
            />
            <SelectionCard
              label="Advanced"
              description="2+ years of dedicated vertical jump training"
              selected={experience === "advanced"}
              onPress={() => setExperience("advanced")}
            />
          </>
        );

      case 5:
        return (
          <>
            <Text style={s.sectionLabel}>Training Days Per Week</Text>
            <View style={s.daysRow}>
              {[3, 4, 5, 6].map((d) => (
                <TouchableOpacity
                  key={d}
                  onPress={() => setTrainingDays(d)}
                  style={[s.dayBtn, trainingDays === d && s.dayBtnActive]}
                >
                  <Text style={[s.dayNum, trainingDays === d && s.dayNumActive]}>
                    {d}
                  </Text>
                  <Text style={[s.dayLabel, trainingDays === d && s.dayLabelActive]}>
                    days
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={s.divider} />
            <Text style={s.sectionLabel}>Sport</Text>
            <View style={s.sportGrid}>
              {SPORT_OPTIONS.map((sp) => (
                <TouchableOpacity
                  key={sp}
                  onPress={() => setSport(sp)}
                  style={[s.sportChip, sport === sp && s.sportChipActive]}
                >
                  <Text style={[s.sportChipText, sport === sp && s.sportChipTextActive]}>
                    {sp}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </>
        );

      case 6:
        return (
          <>
            <Text style={s.sectionLabel}>Equipment</Text>
            <ChipSelect
              options={EQUIPMENT_OPTIONS}
              selected={equipment}
              onToggle={toggleEquipment}
            />
            <View style={{ marginTop: spacing.lg }}>
              <Text style={s.sectionLabel}>Injuries / Limitations</Text>
              <TouchableOpacity
                onPress={() => {
                  setNoInjuries(!noInjuries);
                  if (!noInjuries) setInjuryNotes("");
                }}
                style={[s.toggleBtn, noInjuries && s.toggleActive]}
              >
                <Text style={[s.toggleText, noInjuries && s.toggleTextActive]}>
                  No injuries
                </Text>
              </TouchableOpacity>
              {!noInjuries && (
                <TextInput
                  style={[s.textInput, { marginTop: spacing.sm }]}
                  value={injuryNotes}
                  onChangeText={setInjuryNotes}
                  placeholder="Describe any injuries or limitations..."
                  placeholderTextColor={colors.ink3}
                  multiline
                />
              )}
            </View>
          </>
        );

      default:
        return null;
    }
  };

  const stepTitles: Record<number, { title: string; subtitle?: string }> = {
    1: { title: "When were you born?", subtitle: "Scroll to select your birthday." },
    2: { title: "Height & Weight" },
    3: {
      title: "Your vertical jump",
      subtitle: "Where you are now and where you want to be.",
    },
    4: {
      title: "Experience level",
      subtitle: "This helps us calibrate your program intensity.",
    },
    5: {
      title: "Schedule & Sport",
      subtitle: "We'll design your program around your life.",
    },
    6: {
      title: "Equipment & Injuries",
      subtitle: "We'll only prescribe exercises you can do safely.",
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
        nextLabel={step === TOTAL_STEPS - 1 ? "Generate My Program" : "Next"}
        nextDisabled={!canProceed()}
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
  // ─── Welcome layout ───
  welcomeContainer: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  introLower: {
    flex: 1,
    paddingHorizontal: 28,
    paddingTop: 28,
  },
  introTitle: {
    fontFamily: fonts.displayBold,
    fontSize: 28,
    fontWeight: "900",
    letterSpacing: -1,
    lineHeight: 32,
    color: colors.ink,
    marginBottom: 10,
  },
  introSubtitle: {
    fontFamily: fonts.body,
    fontSize: 14,
    color: colors.ink3,
    lineHeight: 24,
  },
  introBottom: {
    marginTop: "auto",
    paddingBottom: 36,
    alignItems: "center",
    gap: 14,
  },

  // ─── Dots ───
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
    borderRadius: 14,
    backgroundColor: colors.apex,
    alignItems: "center",
  },
  ctaText: {
    fontFamily: fonts.display,
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 0.5,
    color: colors.white,
    textTransform: "uppercase",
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

  // ─── Photo hero (screen 1) ───
  photoHero: {
    flex: 0,
    height: "55%",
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
    flex: 0,
    height: "55%",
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
  glowOrange: {
    position: "absolute",
    width: 280,
    height: 240,
    borderRadius: 140,
    backgroundColor: "rgba(255,75,0,0.07)",
    bottom: "10%",
    left: "20%",
    zIndex: 0,
  },
  glowGreen: {
    position: "absolute",
    width: 220,
    height: 180,
    borderRadius: 110,
    backgroundColor: "rgba(0,168,107,0.05)",
    top: "10%",
    right: "0%",
    zIndex: 0,
  },
  adaptiveHero: {
    flex: 0,
    height: "55%",
    backgroundColor: colors.surface2,
    justifyContent: "center",
    alignItems: "center",
    overflow: "hidden",
    position: "relative",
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

  // ─── Birthday picker ───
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
  unitToggleRow: {
    flexDirection: "row",
    marginBottom: spacing.lg,
    gap: spacing.sm,
  },
  unitBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignItems: "center",
  },
  unitBtnActive: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
  },
  unitBtnText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink3,
  },
  unitBtnTextActive: {
    color: colors.apex,
    fontFamily: fonts.bodySemiBold,
  },

  // ─── Inputs ───
  textInput: {
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.md,
    paddingVertical: 14,
    paddingHorizontal: spacing.md,
    fontFamily: fonts.bodyMedium,
    fontSize: 18,
    color: colors.ink,
  },
  heightRow: {
    flexDirection: "row",
  },
  hint: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    marginTop: spacing.sm,
  },
  sectionLabel: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 15,
    color: colors.ink2,
    marginBottom: spacing.sm,
  },
  divider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.lg,
  },

  // ─── Toggle ───
  toggleBtn: {
    marginTop: spacing.md,
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    alignSelf: "flex-start",
  },
  toggleActive: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
  },
  toggleText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 14,
    color: colors.ink2,
  },
  toggleTextActive: {
    color: colors.apex,
    fontFamily: fonts.bodySemiBold,
  },

  // ─── Training days ───
  daysRow: {
    flexDirection: "row",
    gap: spacing.sm,
  },
  dayBtn: {
    flex: 1,
    backgroundColor: colors.surface,
    borderWidth: 1.5,
    borderColor: colors.border,
    borderRadius: radii.lg,
    paddingVertical: 20,
    alignItems: "center",
  },
  dayBtnActive: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
  },
  dayNum: {
    fontFamily: fonts.data,
    fontSize: 32,
    color: colors.ink,
  },
  dayNumActive: {
    color: colors.apex,
  },
  dayLabel: {
    fontFamily: fonts.body,
    fontSize: 13,
    color: colors.ink3,
    marginTop: 2,
  },
  dayLabelActive: {
    color: colors.apex,
  },

  // ─── Sport grid ───
  sportGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: spacing.sm,
  },
  sportChip: {
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: radii.full,
    borderWidth: 1.5,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  sportChipActive: {
    borderColor: colors.apex,
    backgroundColor: colors.apexLight,
  },
  sportChipText: {
    fontFamily: fonts.bodyMedium,
    fontSize: 15,
    color: colors.ink2,
  },
  sportChipTextActive: {
    color: colors.apex,
    fontFamily: fonts.bodySemiBold,
  },

  // ─── Loading ───
  loadingContainer: {
    flex: 1,
    backgroundColor: colors.bg,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: spacing.lg,
  },
  loadingLogoWrap: {
    width: 60,
    height: 60,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingTriangle: {
    width: 0,
    height: 0,
    borderLeftWidth: 25,
    borderRightWidth: 25,
    borderBottomWidth: 44,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
    borderBottomColor: colors.apex,
  },
  loadingMsg: {
    fontFamily: fonts.bodyMedium,
    fontSize: 16,
    color: colors.ink2,
    marginTop: spacing.lg,
    textAlign: "center",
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
});
