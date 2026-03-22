---
name: VertAI App Context
description: Core product, brand palette, typography, spacing tokens, card design language, tab screen patterns, and subscription model for the VertAI mobile app
type: project
---

VertAI is an AI-powered vertical jump training app. The AI analyzes jump video, measures joint angles and force output, grades form, and generates personalized 8-week training programs.

**Platform:** React Native / Expo (cross-platform iOS + Android)
**Router:** Expo Router (file-based)
**Path:** `/Users/juliandegroot/HOME_ALL/Business_Home/VertAI/vertai/mobile/`

## Card Design Language (critical for consistency)
All cards across all screens use:
- `backgroundColor: colors.surface`
- `borderWidth: 1.5` (NOT 1 — this is the standard across all screens)
- `borderColor: colors.border`
- `borderRadius: 16` (radii.lg) for standard cards; radii.md (12) for smaller elements
- **No box shadows / elevation** — the app avoids shadow/elevation entirely

## Section Labels
All section headers across all screens use exactly:
```js
fontFamily: fonts.data, fontSize: 10, letterSpacing: 4, textTransform: 'uppercase', color: colors.ink3, marginBottom: 12, marginTop: 6
```

## Screen Title Pattern (progress.tsx / train.tsx)
Non-home tabs use clean title row — NO logo:
```js
screenTitle: { fontFamily: fonts.display, fontSize: 28, color: colors.ink, letterSpacing: -1 }
titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }
```
Header pad: `{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 }`

## Logo Header Pattern (index.tsx ONLY)
Home screen uses the shared VertLogo + logoPad approach:
- logoPad: `{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 14 }`
- logo image: 40x40, tintColor '#0d0d0b'
- logoText: Exo2_800ExtraBold 24px, letterSpacing -0.5, ink color
- "AI" accent in logoAccent: colors.apex
- **Coach screen must NOT use the logo** — user confirmed

## AI Nudge / Tip Card Pattern (from index.tsx aiNudge)
Used for AI-generated content panels:
- Standard card border PLUS `borderLeftWidth: 3, borderLeftColor: 'rgba(26,79,255,0.45)'`
- Icon badge: 32x32, borderRadius 10, backgroundColor colors.signalLight
- Label eyebrow: fonts.data 9px letterSpacing 3 color 'rgba(26,79,255,0.7)'

## Empty States
```jsx
<View style={{ backgroundColor: colors.surface, borderWidth: 1.5, borderColor: colors.border, borderRadius: 16, padding: 16 }}>
  <Text style={{ fontFamily: fonts.body, fontSize: 14, color: colors.ink3, textAlign: 'center', paddingVertical: 12 }}>message</Text>
</View>
```

## Tab Architecture
- Coach is a **center FAB tab** (not a regular tab)
- FAB is colors.ink (inactive) → colors.apex (active)
- Tabs: Home (index), Train, Coach (FAB), Progress, Settings

## Subscription Model
- File: `contexts/SubscriptionContext.tsx`
- Provider: RevenueCat (`react-native-purchases`)
- Entitlement: `"VertAI Pro"`
- Hook: `useSubscription()` → `{ isPro, presentPaywall, ... }`
- `presentPaywall()` opens RevenueCat's built-in paywall UI
- Free users see blurred/locked content; paid users see full experience
- `ProTeaser` component in `components/ProTeaser.tsx` — wraps content with gradient overlay + lock CTA

## Coach Screen Layout (coach.tsx)
**Free users:** Hero paywall card (blurred stat strip + gradient overlay + "Start Free Trial" CTA), feature list card with 4 rows (Video Analysis, Form Grade, Personalized Coaching, AI Chat), blurred mock analysis preview with "Upgrade to Pro" CTA, social proof strip (avg gain / form rate / analysis time)

**Pro users:** Stat strip chips (Knee/Trunk/Force/Vert), "Analyze New Jump" blue button, "Ask Coach | History" secondary row, coaching tip card, analysis insight cards (left-border colored), recommendation feedback items, nudge card

**Header (both states):** Clean `screenTitle` "AI Coach" on left. GradeRing on right for Pro (when session exists). PRO badge (gradient) on right for free users. NO logo.

**Brand colors (theme.ts):**
- bg: #F7F5F0 (warm off-white)
- surface: #FFFFFF
- surface2: #F0EDE7
- border: #E2DDD6
- borderDark: #C8C2B8
- ink: #0E0E0C (near-black)
- ink2: #4A4844
- ink3: #9A9690 (muted grey)
- apex: #FF4B00 (primary orange/red — main CTA color)
- apexLight: #FFF0EB
- apexMid: #FF7340
- signal: #1A4FFF (blue accent)
- gain: #00A86B (green accent)

**Typography:**
- display/displayBold/display700/displaySemiBold/displayMedium: Exo2 family (headings, CTAs)
- data/dataSemiBold/dataMedium: BarlowCondensed (metrics, labels)
- body/bodyMedium/bodySemiBold: Manrope (body copy, subtitles)

**Onboarding flow structure:**
- Step 0: Welcome carousel (3 slides) — no progress bar, hero image + copy + CTA
- Steps 1–10 inside StepContainer (progress bar, back/skip/next)
  - Step 1: Gender
  - Step 2: Date of birth (ScrollPicker)
  - Step 3: Height (RulerSlider)
  - Step 4: Weight (RulerSlider)
  - Step 5: Training experience (beginner/intermediate/advanced)
  - Step 6: Sport (2-col grid)
  - Step 7: Current vertical (RulerSlider, "I'm not sure" escape)
  - Step 8: Goal vertical (RulerSlider, "I'll decide later" escape)
  - Step 9: Equipment (multi-select 2-col grid)
  - Step 10: Injuries (ChipSelect + free text)
- Account choice gate: shown after step 10 before program generation (Create Account or Skip for Now)
- Generating screen: animated spinner + step-by-step progress list
- Program Ready screen: celebration screen with stats, journey bar, Start Day 1 CTA
- Paywall: RevenueCat native paywall (black-box)

**Auth:** Supabase session, Google SSO, Apple SSO. Guest mode supported.

**Why:** Total steps = 10 data-collection steps + welcome carousel. Account creation is intentionally delayed until after profiling is complete (value-first).
