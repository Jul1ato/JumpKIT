"""Mock data for VertAI API — mirrors seed.sql for development without Supabase."""

from datetime import datetime, date, timedelta

DEMO_USER_ID = "11111111-1111-1111-1111-111111111111"

USER = {
    "id": DEMO_USER_ID,
    "email": "marcus@example.com",
    "name": "Marcus Chen",
    "height_inches": 73,
    "weight_lbs": 185,
    "age": 20,
    "experience_level": "intermediate",
    "injury_notes": None,
    "vertical_goal_inches": 38,
    "created_at": "2026-01-15T00:00:00Z",
}

SESSIONS = [
    {
        "id": "aaaa1111-0000-0000-0000-000000000001",
        "user_id": DEMO_USER_ID,
        "recorded_at": (datetime.now() - timedelta(days=14)).isoformat(),
        "video_url": "https://storage.example.com/videos/session1.mp4",
        "status": "complete",
    },
    {
        "id": "aaaa1111-0000-0000-0000-000000000002",
        "user_id": DEMO_USER_ID,
        "recorded_at": (datetime.now() - timedelta(days=7)).isoformat(),
        "video_url": "https://storage.example.com/videos/session2.mp4",
        "status": "complete",
    },
    {
        "id": "aaaa1111-0000-0000-0000-000000000003",
        "user_id": DEMO_USER_ID,
        "recorded_at": (datetime.now() - timedelta(days=1)).isoformat(),
        "video_url": "https://storage.example.com/videos/session3.mp4",
        "status": "complete",
    },
]

MEASUREMENTS = {
    "aaaa1111-0000-0000-0000-000000000001": {
        "id": "bbbb1111-0000-0000-0000-000000000001",
        "session_id": "aaaa1111-0000-0000-0000-000000000001",
        "knee_angle": 82.3,
        "hip_angle": 158.1,
        "ankle_angle": 18.5,
        "trunk_lean": 12.4,
        "shoulder_angle": 165.2,
        "arm_swing_delta_ms": 55,
        "ground_contact_ms": 210,
        "force_multiplier": 2.1,
        "vertical_inches": 32.0,
        "confidence_scores": {"knee": 0.92, "hip": 0.88, "ankle": 0.85},
    },
    "aaaa1111-0000-0000-0000-000000000002": {
        "id": "bbbb1111-0000-0000-0000-000000000002",
        "session_id": "aaaa1111-0000-0000-0000-000000000002",
        "knee_angle": 87.1,
        "hip_angle": 163.4,
        "ankle_angle": 20.1,
        "trunk_lean": 10.2,
        "shoulder_angle": 172.8,
        "arm_swing_delta_ms": 42,
        "ground_contact_ms": 195,
        "force_multiplier": 2.3,
        "vertical_inches": 33.0,
        "confidence_scores": {"knee": 0.94, "hip": 0.91, "ankle": 0.89},
    },
    "aaaa1111-0000-0000-0000-000000000003": {
        "id": "bbbb1111-0000-0000-0000-000000000003",
        "session_id": "aaaa1111-0000-0000-0000-000000000003",
        "knee_angle": 89.5,
        "hip_angle": 167.2,
        "ankle_angle": 21.3,
        "trunk_lean": 8.7,
        "shoulder_angle": 175.1,
        "arm_swing_delta_ms": 38,
        "ground_contact_ms": 185,
        "force_multiplier": 2.4,
        "vertical_inches": 34.0,
        "confidence_scores": {"knee": 0.95, "hip": 0.93, "ankle": 0.90},
    },
}

COACHING = {
    "aaaa1111-0000-0000-0000-000000000001": {
        "id": "cccc1111-0000-0000-0000-000000000001",
        "session_id": "aaaa1111-0000-0000-0000-000000000001",
        "form_grade": "B-",
        "form_score": 72.0,
        "analysis": [
            {
                "category": "Knee Drive",
                "status": "needs_work",
                "narrative": "Knee angle at takeoff is 82.3°, below the optimal 85-95° range. You're collapsing slightly at the knee, leaking force.",
                "current_value": 82.3,
                "optimal_range": "85-95°",
                "estimated_gain_inches": 1.2,
            },
            {
                "category": "Arm Swing",
                "status": "needs_work",
                "narrative": "Arm swing timing is 55ms before takeoff — slightly early. Tightening this to 30-50ms will improve force transfer.",
                "current_value": 55,
                "optimal_range": "30-50ms",
                "estimated_gain_inches": 0.5,
            },
        ],
        "recommendations": [
            {"priority": 1, "title": "Fix Knee Collapse", "description": "Focus on maintaining 85-90° knee angle at takeoff. Add pause squats to reinforce bottom position."},
            {"priority": 2, "title": "Sync Arm Swing", "description": "Practice arm swing timing drills. Aim for arms reaching peak velocity 35-45ms before ground departure."},
        ],
        "nudge_text": "Your knee angle at takeoff (82°) is costing you ~1.2 inches. Focus on depth control this week.",
        "model_used": "claude-sonnet-4-5-20250514",
        "prompt_version": "v1.0",
        "created_at": (datetime.now() - timedelta(days=14)).isoformat(),
    },
    "aaaa1111-0000-0000-0000-000000000002": {
        "id": "cccc1111-0000-0000-0000-000000000002",
        "session_id": "aaaa1111-0000-0000-0000-000000000002",
        "form_grade": "B",
        "form_score": 78.0,
        "analysis": [
            {
                "category": "Knee Drive",
                "status": "optimal",
                "narrative": "Knee angle improved to 87.1° — now within optimal range. Great correction from last session.",
                "current_value": 87.1,
                "optimal_range": "85-95°",
                "estimated_gain_inches": 0,
            },
            {
                "category": "Hip Extension",
                "status": "needs_work",
                "narrative": "Hip angle at 163.4° is improving but still below the 165-175° optimal range.",
                "current_value": 163.4,
                "optimal_range": "165-175°",
                "estimated_gain_inches": 0.8,
            },
        ],
        "recommendations": [
            {"priority": 1, "title": "Drive Hips Through", "description": "Focus on full hip extension at takeoff. Add hip thrust progressions to your strength work."},
            {"priority": 2, "title": "Maintain Knee Position", "description": "Your knee correction is holding — keep reinforcing with pause squats."},
        ],
        "nudge_text": "Hip extension improved 5° but you're leaving ~0.8 inches on the table. Drive those hips through!",
        "model_used": "claude-sonnet-4-5-20250514",
        "prompt_version": "v1.0",
        "created_at": (datetime.now() - timedelta(days=7)).isoformat(),
    },
    "aaaa1111-0000-0000-0000-000000000003": {
        "id": "cccc1111-0000-0000-0000-000000000003",
        "session_id": "aaaa1111-0000-0000-0000-000000000003",
        "form_grade": "A-",
        "form_score": 85.0,
        "analysis": [
            {
                "category": "Knee Drive",
                "status": "optimal",
                "narrative": "Knee angle at 89.5° — textbook. Consistent improvement across all three sessions.",
                "current_value": 89.5,
                "optimal_range": "85-95°",
                "estimated_gain_inches": 0,
            },
            {
                "category": "Hip Extension",
                "status": "optimal",
                "narrative": "Hip angle reached 167.2° — now in optimal range. This is directly contributing to your 2-inch gain.",
                "current_value": 167.2,
                "optimal_range": "165-175°",
                "estimated_gain_inches": 0,
            },
            {
                "category": "Arm Swing",
                "status": "optimal",
                "narrative": "Arm swing delta at 38ms — excellent timing. Your upper and lower body are well synchronized.",
                "current_value": 38,
                "optimal_range": "30-50ms",
                "estimated_gain_inches": 0,
            },
        ],
        "recommendations": [
            {"priority": 1, "title": "Push Ankle Mobility", "description": "Your ankle dorsiflexion at 21.3° is good but there's room to reach 25°. Add banded ankle mobilizations."},
            {"priority": 2, "title": "Increase Plyometric Volume", "description": "Your mechanics are solid. Time to add volume — increase depth jump sets from 3 to 4 this week."},
        ],
        "program_deltas": [
            {"action": "modify", "exercise_id": "depth-jumps", "new_sets": 4, "new_reps": 5, "rationale": "Mechanics are solid, athlete can handle increased plyometric volume"},
        ],
        "nudge_text": "Your form scored A- today — up from B- two weeks ago. Ankle mobility is your next unlock.",
        "model_used": "claude-sonnet-4-5-20250514",
        "prompt_version": "v1.0",
        "created_at": (datetime.now() - timedelta(days=1)).isoformat(),
    },
}

PROGRAM = {
    "id": "dddd1111-0000-0000-0000-000000000001",
    "user_id": DEMO_USER_ID,
    "name": "Explosive Vertical Program",
    "total_weeks": 8,
    "current_week": 3,
    "created_by": "ai",
    "active": True,
    "exercises_json": {
        "weeks": {
            "3": {
                "days": {
                    "1": {
                        "name": "Power Day",
                        "warmup": [
                            {"name": "Jump Rope", "duration": "3 min"},
                            {"name": "Leg Swings", "sets": 2, "reps": 10},
                            {"name": "Ankle Mobilizations", "sets": 2, "reps": 15},
                        ],
                        "blocks": [
                            {
                                "name": "Plyometric Power",
                                "ai_adjusted": True,
                                "exercises": [
                                    {"id": "depth-jumps", "name": "Depth Jumps", "sets": 4, "reps": 5, "notes": "Step off 18\" box, immediately jump max height", "ai_adjusted": True},
                                    {"id": "broad-jumps", "name": "Broad Jumps", "sets": 3, "reps": 5, "notes": "Full arm swing, stick the landing"},
                                ],
                            },
                            {
                                "name": "Strength Foundation",
                                "exercises": [
                                    {"id": "pause-squats", "name": "Pause Back Squats", "sets": 4, "reps": 5, "load_pct": 75, "notes": "3-sec pause at bottom"},
                                    {"id": "hip-thrusts", "name": "Barbell Hip Thrusts", "sets": 3, "reps": 8, "load_pct": 70},
                                ],
                            },
                        ],
                    },
                    "2": {
                        "name": "Speed Day",
                        "warmup": [
                            {"name": "Light Jog", "duration": "3 min"},
                            {"name": "A-Skips", "sets": 2, "reps": 20},
                            {"name": "Banded Walks", "sets": 2, "reps": 12},
                        ],
                        "blocks": [
                            {
                                "name": "Reactive Plyos",
                                "exercises": [
                                    {"id": "pogo-jumps", "name": "Pogo Jumps", "sets": 3, "reps": 10, "notes": "Minimal ground contact time"},
                                    {"id": "single-leg-hops", "name": "Single-Leg Hops", "sets": 3, "reps": 6, "notes": "Each leg, focus on height"},
                                ],
                            },
                            {
                                "name": "Posterior Chain",
                                "exercises": [
                                    {"id": "rdl", "name": "Romanian Deadlifts", "sets": 3, "reps": 8, "load_pct": 65},
                                    {"id": "nordic-curls", "name": "Nordic Hamstring Curls", "sets": 3, "reps": 5, "notes": "Slow eccentric, 3 seconds down"},
                                ],
                            },
                        ],
                    },
                    "3": {
                        "name": "Recovery / Mobility",
                        "warmup": [{"name": "Foam Roll", "duration": "5 min"}],
                        "blocks": [
                            {
                                "name": "Mobility Circuit",
                                "exercises": [
                                    {"id": "hip-90-90", "name": "90/90 Hip Switches", "sets": 3, "reps": 8},
                                    {"id": "ankle-mob", "name": "Banded Ankle Dorsiflexion", "sets": 3, "reps": 15},
                                    {"id": "thoracic-ext", "name": "Thoracic Extensions", "sets": 2, "reps": 10},
                                ],
                            },
                        ],
                    },
                },
            },
        },
    },
}

WORKOUT_LOGS = [
    {"id": "eeee1111-0000-0000-0000-000000000001", "user_id": DEMO_USER_ID, "program_id": PROGRAM["id"], "date": str(date.today() - timedelta(days=12)), "exercises_completed": [{"id": "depth-jumps", "completed": True}, {"id": "broad-jumps", "completed": True}, {"id": "pause-squats", "completed": True}], "duration_min": 55, "intensity_tag": "high"},
    {"id": "eeee1111-0000-0000-0000-000000000002", "user_id": DEMO_USER_ID, "program_id": PROGRAM["id"], "date": str(date.today() - timedelta(days=10)), "exercises_completed": [{"id": "pogo-jumps", "completed": True}, {"id": "single-leg-hops", "completed": True}, {"id": "rdl", "completed": True}], "duration_min": 45, "intensity_tag": "moderate"},
    {"id": "eeee1111-0000-0000-0000-000000000003", "user_id": DEMO_USER_ID, "program_id": PROGRAM["id"], "date": str(date.today() - timedelta(days=7)), "exercises_completed": [{"id": "depth-jumps", "completed": True}, {"id": "pause-squats", "completed": True}, {"id": "hip-thrusts", "completed": True}], "duration_min": 60, "intensity_tag": "high"},
    {"id": "eeee1111-0000-0000-0000-000000000004", "user_id": DEMO_USER_ID, "program_id": PROGRAM["id"], "date": str(date.today() - timedelta(days=5)), "exercises_completed": [{"id": "pogo-jumps", "completed": True}, {"id": "rdl", "completed": True}, {"id": "nordic-curls", "completed": True}], "duration_min": 40, "intensity_tag": "moderate"},
    {"id": "eeee1111-0000-0000-0000-000000000005", "user_id": DEMO_USER_ID, "program_id": PROGRAM["id"], "date": str(date.today() - timedelta(days=2)), "exercises_completed": [{"id": "depth-jumps", "completed": True}, {"id": "broad-jumps", "completed": True}, {"id": "pause-squats", "completed": True}, {"id": "hip-thrusts", "completed": True}], "duration_min": 65, "intensity_tag": "high"},
]

MILESTONES = [
    {"id": "ffff1111-0000-0000-0000-000000000001", "user_id": DEMO_USER_ID, "type": "pr", "value": "34", "description": "New personal record: 34 inches — up 2\" from your starting measurement!", "achieved_at": (datetime.now() - timedelta(days=1)).isoformat()},
    {"id": "ffff1111-0000-0000-0000-000000000002", "user_id": DEMO_USER_ID, "type": "streak", "value": "12", "description": "12-day training streak! Consistency is building.", "achieved_at": (datetime.now() - timedelta(days=2)).isoformat()},
    {"id": "ffff1111-0000-0000-0000-000000000003", "user_id": DEMO_USER_ID, "type": "form_grade", "value": "A-", "description": "First A-grade form score! Your mechanics are dialing in.", "achieved_at": (datetime.now() - timedelta(days=1)).isoformat()},
]
