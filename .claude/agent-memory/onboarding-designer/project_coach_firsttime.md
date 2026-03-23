---
name: Coach Screen First-Time Experience
description: Design decisions and patterns for the CoachFirstTimeHero component in coach.tsx — the first-time free-user view when no measurements exist
type: project
---

The free-user first-time experience (when `!hasMeasurements && !loading && !hasCoaching`) was redesigned from a plain empty card to a full `CoachFirstTimeHero` component in `vertai/mobile/app/(tabs)/coach.tsx`.

**Why:** The original empty state was a single `emptyCard` with a one-line text prompt — visually bare and converting poorly. The user described it as "cheap".

**What was built:**
- Staggered entrance animations: 4 layers fade+slide in at 0ms / 150ms / 300ms / 450ms using `Easing.out(Easing.cubic)`, all `useNativeDriver: true`
- Hero headline: 38px Exo2_900Black, letterSpacing -1.5, with apex-colored accent on the key phrase "what's holding"
- Sample analysis preview card: shows a realistic B+ form grade chip, 4-stat row (knee/trunk/force/vert) with color-coded values and contextual "shallow/good/strong" sub-notes, an insight row with a BoltIcon + specific gain claim, and a gradient lock overlay at the bottom
- Feature list card: 4 rows (Video analysis, AI form grade, Personalized corrections, AI coaching chat) each with a 40x40 icon badge, title, and desc — using the existing color system (apex/signal/gain/ink2)
- Social proof strip: reuses `socialProofCard` style, +3.2" / 94% / 12s stats
- Primary CTA: `heroCta` with apex→#E03D00 gradient fill, overflow hidden, `PlayIcon` + "Analyze My First Jump" text — has a 1.025x pulse loop and a spring-in entrance
- Secondary CTA: "View Pro Features" → `presentPaywall()` with `ChevronRightIcon`

**Routing logic added:**
```js
const isFirstTimeView = !hasMeasurements && !loading && !hasCoaching;
```
When true, scrollview renders `<CoachFirstTimeHero onAnalyze={startAnalysis} onUpgrade={presentPaywall} />` instead of the standard coach content.

**How to apply:** Any future changes to the Coach screen's empty/first-time state should edit `CoachFirstTimeHero`. When adding new Pro features, add a row to the feature list array inside that component.
