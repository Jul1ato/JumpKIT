"""Premade workout program templates for free-tier users.

Each template follows the same JSON structure as AI-generated programs
(exercises_json with weeks containing days containing TrainingDay objects).
Templates are selected based on the user's experience level.
"""

import uuid


def _ex(name: str, sets: int, reps, rest_s: int = 60, notes: str = "", instructions: str = "", muscle_groups: list[str] | None = None):
    """Helper to build an exercise dict."""
    return {
        "id": name.lower().replace(" ", "-").replace("(", "").replace(")", ""),
        "name": name,
        "sets": sets,
        "reps": reps,
        "rest_s": rest_s,
        "notes": notes,
        "instructions": instructions,
        "muscle_groups": muscle_groups or [],
    }


def _warmup():
    return [
        {"name": "Jump Rope", "duration": "2 min", "sets": 1, "reps": "2 min", "instructions": "Light bouncing, stay on balls of feet.", "muscle_groups": ["calves", "cardio"]},
        {"name": "Leg Swings", "sets": 2, "reps": 10, "instructions": "Forward and lateral swings, 10 each direction per leg.", "muscle_groups": ["hip flexors", "glutes"]},
        {"name": "Bodyweight Squats", "sets": 2, "reps": 10, "instructions": "Full depth, controlled tempo. Focus on keeping chest up.", "muscle_groups": ["quads", "glutes"]},
        {"name": "Ankle Circles", "sets": 1, "reps": "10 each", "instructions": "Slow circles in both directions for each ankle.", "muscle_groups": ["ankles"]},
    ]


# ── Beginner Template (3 days/week, 8 weeks) ─────────────────────────

BEGINNER_TEMPLATE = {
    "program_name": "Beginner Vertical Jump Program",
    "weeks": {}
}

for week in range(1, 9):
    # Progressive overload: increase sets/intensity across weeks
    phase = "accumulation" if week <= 3 else ("intensification" if week <= 6 else "realization")
    base_sets = 3 if week <= 3 else (4 if week <= 6 else 3)
    plyo_sets = 2 if week <= 3 else (3 if week <= 6 else 3)

    days = {
        "day_1": {
            "name": "Lower Body Strength",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Strength",
                    "exercises": [
                        _ex("Goblet Squat", base_sets, 10 if week <= 3 else 8, 90, "Keep elbows inside knees, chest up.", "Hold weight at chest. Squat to parallel or below. Drive through heels.", ["quads", "glutes"]),
                        _ex("Romanian Deadlift", base_sets, 10 if week <= 3 else 8, 90, "Feel stretch in hamstrings.", "Hinge at hips, keep slight knee bend. Lower weight along legs until stretch in hamstrings.", ["hamstrings", "glutes"]),
                        _ex("Walking Lunges", base_sets, 8, 60, "Step far enough to keep knee behind toes.", "Take a large step forward. Lower back knee toward ground. Push off front foot to next step.", ["quads", "glutes"]),
                        _ex("Calf Raises", base_sets, 15, 45, "Full range of motion.", "Rise onto toes, pause at top for 1 second, lower slowly.", ["calves"]),
                    ],
                },
            ],
        },
        "day_2": {
            "name": "Plyometrics & Power",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Plyometrics",
                    "exercises": [
                        _ex("Box Jumps", plyo_sets, 5, 120, "Focus on soft landing.", "Stand in front of box. Jump explosively, land softly with knees bent. Step down.", ["quads", "glutes", "calves"]),
                        _ex("Squat Jumps", plyo_sets, 6, 90, "Full extension at top.", "Squat down, then explode upward. Land softly and reset.", ["quads", "glutes"]),
                        _ex("Broad Jumps", plyo_sets, 5, 120, "Swing arms for momentum.", "Jump forward as far as possible. Stick the landing.", ["glutes", "quads"]),
                        _ex("Pogo Jumps", plyo_sets, 10, 60, "Minimize ground contact time.", "Small, quick bounces staying on balls of feet. Keep legs stiff.", ["calves", "ankles"]),
                    ],
                },
            ],
        },
        "day_3": {
            "name": "Full Body & Core",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Strength & Core",
                    "exercises": [
                        _ex("Bulgarian Split Squat", base_sets, 8, 90, "Back foot elevated on bench.", "Place rear foot on bench. Lower until front thigh is parallel. Push back up.", ["quads", "glutes"]),
                        _ex("Glute Bridge", base_sets, 12, 60, "Squeeze glutes at top.", "Lie on back, feet flat. Drive hips up until body forms straight line.", ["glutes", "hamstrings"]),
                        _ex("Plank", 3, "30 sec" if week <= 4 else "45 sec", 45, "Keep body in straight line.", "Forearms on ground. Engage core. Don't let hips sag or pike up.", ["core"]),
                        _ex("Single Leg Calf Raise", base_sets, 12, 45, "Hold wall for balance.", "Rise onto toes of one foot. Lower slowly. Complete all reps before switching.", ["calves"]),
                    ],
                },
            ],
        },
    }

    BEGINNER_TEMPLATE["weeks"][f"week_{week}"] = {"days": days}


# ── Intermediate Template (4 days/week, 8 weeks) ─────────────────────

INTERMEDIATE_TEMPLATE = {
    "program_name": "Intermediate Vertical Jump Program",
    "weeks": {}
}

for week in range(1, 9):
    phase = "accumulation" if week <= 3 else ("intensification" if week <= 6 else "realization")
    base_sets = 4 if week <= 3 else (4 if week <= 6 else 3)
    plyo_sets = 3 if week <= 3 else (4 if week <= 6 else 3)
    strength_reps = 8 if week <= 3 else (6 if week <= 6 else 5)

    days = {
        "day_1": {
            "name": "Max Strength",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Strength",
                    "exercises": [
                        _ex("Barbell Back Squat", base_sets, strength_reps, 120, "Go to parallel or below.", "Bar on upper back. Brace core. Squat to depth. Drive up through heels.", ["quads", "glutes"]),
                        _ex("Trap Bar Deadlift", base_sets, strength_reps, 120, "Hips and shoulders rise together.", "Stand inside trap bar. Grip handles. Drive through floor. Lock out at top.", ["hamstrings", "glutes", "quads"]),
                        _ex("Barbell Hip Thrust", base_sets, 10, 90, "Full hip extension at top.", "Back against bench. Bar across hips. Drive hips to full extension. Squeeze glutes.", ["glutes", "hamstrings"]),
                        _ex("Single Leg Calf Raise", 3, 15, 45, "Slow eccentric.", "Rise onto toes of one foot on edge of step. Lower below step level. Pause. Rise.", ["calves"]),
                    ],
                },
            ],
        },
        "day_2": {
            "name": "Plyometrics",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Reactive Power",
                    "exercises": [
                        _ex("Depth Jumps", plyo_sets, 4, 150, "Step off box, don't jump off.", "Step off 18-24 inch box. Upon landing, immediately jump as high as possible.", ["quads", "glutes", "calves"]),
                        _ex("Single Leg Bounds", plyo_sets, 5, 120, "Drive knee high.", "Bound forward off one leg. Drive opposite knee up. Cover maximum distance.", ["glutes", "quads"]),
                        _ex("Tuck Jumps", plyo_sets, 6, 90, "Pull knees to chest.", "Jump straight up. Pull knees toward chest at peak. Land softly.", ["quads", "hip flexors"]),
                        _ex("Lateral Bounds", plyo_sets, 5, 90, "Stick each landing.", "Jump laterally as far as possible. Land on outside foot. Stick landing before jumping back.", ["glutes", "adductors"]),
                    ],
                },
            ],
        },
        "day_3": {
            "name": "Power & Speed",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Power",
                    "exercises": [
                        _ex("Jump Squat", base_sets, 5, 120, "Use 20-30% bodyweight.", "Hold dumbbells. Squat to parallel. Explode up. Land softly.", ["quads", "glutes"]),
                        _ex("Kettlebell Swing", base_sets, 10, 90, "Hip hinge, not squat.", "Hinge at hips. Swing kettlebell to shoulder height using hip drive.", ["glutes", "hamstrings"]),
                        _ex("Box Jumps", plyo_sets, 5, 120, "Increase box height across weeks.", "Jump onto box. Fully extend at top. Step down.", ["quads", "glutes", "calves"]),
                        _ex("Ankle Bounces", 3, 15, 60, "Stiff ankles, quick contact.", "Short, rapid bounces using only ankle plantarflexion. Minimize ground contact.", ["calves"]),
                    ],
                },
            ],
        },
        "day_4": {
            "name": "Strength Endurance & Core",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Accessory & Core",
                    "exercises": [
                        _ex("Front Squat", 3, 8, 90, "Elbows high, core braced.", "Bar in front rack position. Squat to depth with upright torso.", ["quads", "core"]),
                        _ex("Nordic Hamstring Curl", 3, 5, 90, "Control the eccentric.", "Kneel on pad. Slowly lower body forward using hamstrings to resist. Push back up.", ["hamstrings"]),
                        _ex("Hanging Leg Raise", 3, 10, 60, "No swinging.", "Hang from bar. Raise legs to parallel. Lower with control.", ["core", "hip flexors"]),
                        _ex("Single Leg Glute Bridge", 3, 10, 60, "Keep hips level.", "One foot on ground, other leg extended. Drive hips up. Squeeze glute at top.", ["glutes"]),
                    ],
                },
            ],
        },
    }

    INTERMEDIATE_TEMPLATE["weeks"][f"week_{week}"] = {"days": days}


# ── Advanced Template (5 days/week, 8 weeks) ─────────────────────────

ADVANCED_TEMPLATE = {
    "program_name": "Advanced Vertical Jump Program",
    "weeks": {}
}

for week in range(1, 9):
    phase = "accumulation" if week <= 3 else ("intensification" if week <= 6 else "realization")
    base_sets = 4 if week <= 6 else 3
    plyo_sets = 3 if week <= 3 else (4 if week <= 6 else 3)
    strength_reps = 6 if week <= 3 else (5 if week <= 6 else 3)

    days = {
        "day_1": {
            "name": "Max Strength - Lower",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Heavy Strength",
                    "exercises": [
                        _ex("Barbell Back Squat", base_sets, strength_reps, 150, "85-95% 1RM range.", "Bar on upper back. Brace hard. Squat to depth. Grind through sticking point.", ["quads", "glutes"]),
                        _ex("Trap Bar Deadlift", base_sets, strength_reps, 150, "Explosive concentric.", "Grip handles. Drive through floor explosively. Control the eccentric.", ["hamstrings", "glutes", "quads"]),
                        _ex("Barbell Hip Thrust", base_sets, 8, 90, "Pause at top.", "Heavy load. Full hip extension. 1-second pause at top.", ["glutes", "hamstrings"]),
                        _ex("Weighted Calf Raise", base_sets, 12, 60, "Full ROM.", "Smith machine or seated. Full stretch at bottom, full contraction at top.", ["calves"]),
                    ],
                },
            ],
        },
        "day_2": {
            "name": "Reactive Plyometrics",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Reactive Power",
                    "exercises": [
                        _ex("Depth Jump to Max Vert", plyo_sets, 4, 180, "Step off, don't jump off box.", "Step off 24-30 inch box. Minimize ground contact. Jump for maximum height.", ["quads", "glutes", "calves"]),
                        _ex("Altitude Landings", plyo_sets, 3, 120, "Absorb force, don't bounce.", "Step off high box. Land and absorb. Train eccentric strength.", ["quads", "hamstrings"]),
                        _ex("Single Leg Depth Jump", plyo_sets, 3, 150, "Lower box height.", "Step off low box on one leg. Land and immediately jump on same leg.", ["quads", "glutes", "calves"]),
                        _ex("Hurdle Hops", plyo_sets, 5, 120, "Minimal ground contact.", "Consecutive jumps over hurdles. Spend as little time on ground as possible.", ["quads", "calves"]),
                    ],
                },
            ],
        },
        "day_3": {
            "name": "Power & Velocity",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Explosive Power",
                    "exercises": [
                        _ex("Power Clean", base_sets, 3, 150, "Triple extension.", "Pull from floor. Explode through hips, knees, ankles. Catch in front squat.", ["full body"]),
                        _ex("Weighted Jump Squat", base_sets, 5, 120, "30% 1RM squat.", "Hold dumbbells. Quarter squat. Explode up maximally. Land softly.", ["quads", "glutes"]),
                        _ex("Medicine Ball Slam", 3, 8, 60, "Full body extension.", "Reach overhead. Slam ball with full body. Pick up and repeat.", ["core", "lats"]),
                        _ex("Broad Jump to Vertical", plyo_sets, 4, 120, "Convert horizontal to vertical.", "Broad jump forward. Upon landing, immediately jump vertically.", ["quads", "glutes"]),
                    ],
                },
            ],
        },
        "day_4": {
            "name": "Unilateral Strength",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Single Leg Strength",
                    "exercises": [
                        _ex("Bulgarian Split Squat", base_sets, 6, 90, "Add load progressively.", "Rear foot on bench. Dumbbell in each hand. Lower until front thigh parallel.", ["quads", "glutes"]),
                        _ex("Single Leg RDL", base_sets, 8, 90, "Control balance.", "Hinge on one leg. Keep back flat. Lower weight toward floor.", ["hamstrings", "glutes"]),
                        _ex("Step Up to Knee Drive", base_sets, 6, 90, "Drive up explosively.", "Step onto high box. Drive opposite knee up explosively at top.", ["quads", "glutes", "hip flexors"]),
                        _ex("Nordic Hamstring Curl", 3, 5, 90, "Slow eccentric 3-4 sec.", "Kneel. Lower body forward as slowly as possible using hamstring control.", ["hamstrings"]),
                    ],
                },
            ],
        },
        "day_5": {
            "name": "Speed & Agility",
            "warmup": _warmup(),
            "blocks": [
                {
                    "name": "Speed Work",
                    "exercises": [
                        _ex("Approach Jump Practice", 4, 5, 120, "Sport-specific approach.", "Practice your sport-specific jump approach. Focus on penultimate step.", ["full body"]),
                        _ex("Sprint Starts", 4, 3, 120, "10-20 meter sprints.", "Explosive start from athletic stance. Maximum acceleration.", ["quads", "glutes", "calves"]),
                        _ex("Pogo Jumps", 3, 15, 60, "Quick contacts.", "Rapid bouncing on balls of feet. Stiff ankles. Minimal ground time.", ["calves"]),
                        _ex("Hanging Leg Raise", 3, 10, 60, "Controlled movement.", "Hang from bar. Raise legs to parallel. Lower with control. No swinging.", ["core"]),
                    ],
                },
            ],
        },
    }

    ADVANCED_TEMPLATE["weeks"][f"week_{week}"] = {"days": days}


# ── Public API ────────────────────────────────────────────────────────

TEMPLATES = {
    "beginner": BEGINNER_TEMPLATE,
    "intermediate": INTERMEDIATE_TEMPLATE,
    "advanced": ADVANCED_TEMPLATE,
}


def get_premade_template(experience_level: str) -> dict:
    """Return a premade program template based on experience level.

    Returns the template dict with keys: program_name, weeks.
    """
    level = experience_level.lower() if experience_level else "beginner"
    if level not in TEMPLATES:
        level = "beginner"

    template = TEMPLATES[level]
    return {
        "program_name": template["program_name"],
        "exercises_json": {"weeks": template["weeks"]},
    }
