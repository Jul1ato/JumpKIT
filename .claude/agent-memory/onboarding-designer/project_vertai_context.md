---
name: VertAI App Context
description: Core product, brand, and platform details for the VertAI mobile app
type: project
---

VertAI is an AI-powered vertical jump training app. The AI analyzes jump video, measures joint angles and force output, grades form, and generates personalized 8-week training programs.

**Platform:** React Native / Expo (cross-platform iOS + Android)
**Router:** Expo Router (file-based)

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
