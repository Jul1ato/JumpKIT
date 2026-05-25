-- ============================================================
-- Apple App Review — Demo Account Seed Data
-- ============================================================
-- Run this against the production Supabase DB AFTER creating the
-- auth user for appreview@vertai.app in the Supabase Dashboard.
--
-- Replace the UUID below with the actual auth.users.id assigned
-- by Supabase when you create the reviewer account.
-- ============================================================

-- ⚠️  Set this to the Supabase auth.users.id for appreview@vertai.app
\set reviewer_id '\'22222222-2222-2222-2222-222222222222\''

-- ---------- User Profile ----------
INSERT INTO users (
    id, email, name, gender, height_inches, weight_lbs, age,
    experience_level, injury_notes, vertical_goal_inches,
    current_vertical_inches, training_days_per_week, training_days,
    sport, equipment, workout_duration_minutes, motivation,
    training_duration, position
) VALUES (
    :reviewer_id,
    'appreview@vertai.app',
    'Alex Review',
    'male',
    72,        -- 6'0"
    180,
    22,
    'intermediate',
    NULL,
    36,        -- goal: 36 inches
    32,        -- current: 32 inches
    4,
    '{1,2,4,5}',
    'Basketball',
    '["barbell","dumbbells","plyo_box","bands"]',
    60,
    'dunk',
    '1-2 years',
    'Guard'
);

-- ---------- Jump Sessions (3 sessions over 2 weeks) ----------
INSERT INTO jump_sessions (id, user_id, recorded_at, video_url, status) VALUES
    ('aa220001-0000-0000-0000-000000000001', :reviewer_id, now() - interval '14 days', 'https://storage.vertai.app/review/session1.mp4', 'complete'),
    ('aa220001-0000-0000-0000-000000000002', :reviewer_id, now() - interval '7 days',  'https://storage.vertai.app/review/session2.mp4', 'complete'),
    ('aa220001-0000-0000-0000-000000000003', :reviewer_id, now() - interval '1 day',   'https://storage.vertai.app/review/session3.mp4', 'complete');

-- ---------- Measurement Sets ----------
INSERT INTO measurement_sets (id, session_id, knee_angle, hip_angle, ankle_angle, trunk_lean, shoulder_angle, arm_swing_delta_ms, ground_contact_ms, force_multiplier, vertical_inches, confidence_scores) VALUES
    ('bb220001-0000-0000-0000-000000000001', 'aa220001-0000-0000-0000-000000000001', 83.1, 159.0, 19.2, 11.8, 166.0, 52, 205, 2.1, 30.0, '{"knee": 0.91, "hip": 0.87, "ankle": 0.84}'),
    ('bb220001-0000-0000-0000-000000000002', 'aa220001-0000-0000-0000-000000000002', 86.5, 164.1, 20.8, 9.6,  171.3, 44, 198, 2.3, 31.5, '{"knee": 0.93, "hip": 0.90, "ankle": 0.88}'),
    ('bb220001-0000-0000-0000-000000000003', 'aa220001-0000-0000-0000-000000000003', 88.9, 166.8, 21.5, 8.4,  174.5, 39, 188, 2.4, 32.0, '{"knee": 0.95, "hip": 0.92, "ankle": 0.90}');

-- ---------- Coaching Outputs ----------
INSERT INTO coaching_outputs (id, session_id, form_grade, form_score, analysis_json, recommendations_json, program_deltas_json, nudge_text, model_used, prompt_version) VALUES
(
    'cc220001-0000-0000-0000-000000000001',
    'aa220001-0000-0000-0000-000000000001',
    'B-', 71.0,
    '[{"category": "Knee Drive", "status": "needs_work", "narrative": "Knee angle at takeoff is 83.1°, slightly below the optimal 85-95° range. A bit of knee collapse is costing you force.", "current_value": 83.1, "optimal_range": "85-95°", "estimated_gain_inches": 1.0},
      {"category": "Arm Swing", "status": "needs_work", "narrative": "Arm swing timing at 52ms is slightly early. Tightening to 30-50ms will improve force transfer.", "current_value": 52, "optimal_range": "30-50ms", "estimated_gain_inches": 0.5}]',
    '[{"priority": 1, "title": "Strengthen Knee Drive", "description": "Focus on 85-90° knee angle at takeoff. Add pause squats to build bottom-position strength."},
      {"priority": 2, "title": "Tighten Arm Swing Timing", "description": "Practice arm coordination drills. Target arms reaching peak 35-45ms before ground departure."}]',
    NULL,
    'Knee angle at 83° is costing you about an inch. Focus on depth control this week.',
    'claude-haiku-4-5-20251001', 'v1.0'
),
(
    'cc220001-0000-0000-0000-000000000002',
    'aa220001-0000-0000-0000-000000000002',
    'B+', 79.0,
    '[{"category": "Knee Drive", "status": "optimal", "narrative": "Knee angle improved to 86.5° — now within optimal range. Nice correction.", "current_value": 86.5, "optimal_range": "85-95°", "estimated_gain_inches": 0},
      {"category": "Hip Extension", "status": "needs_work", "narrative": "Hip angle at 164.1° is close but still below the 165-175° optimal. More hip drive at takeoff will add height.", "current_value": 164.1, "optimal_range": "165-175°", "estimated_gain_inches": 0.7}]',
    '[{"priority": 1, "title": "Drive Hips Through", "description": "Focus on full hip extension at takeoff. Add hip thrust progressions."},
      {"priority": 2, "title": "Maintain Knee Position", "description": "Your knee correction is solid — keep reinforcing with pause squats."}]',
    NULL,
    'Great knee correction! Hip extension is your next target — 0.7 inches left on the table.',
    'claude-haiku-4-5-20251001', 'v1.0'
),
(
    'cc220001-0000-0000-0000-000000000003',
    'aa220001-0000-0000-0000-000000000003',
    'A-', 84.0,
    '[{"category": "Knee Drive", "status": "optimal", "narrative": "Knee angle at 88.9° — textbook. Three sessions of consistent improvement.", "current_value": 88.9, "optimal_range": "85-95°", "estimated_gain_inches": 0},
      {"category": "Hip Extension", "status": "optimal", "narrative": "Hip angle at 166.8° — now in optimal range. Directly contributing to your 2-inch gain.", "current_value": 166.8, "optimal_range": "165-175°", "estimated_gain_inches": 0},
      {"category": "Arm Swing", "status": "optimal", "narrative": "Arm swing at 39ms — excellent timing. Upper and lower body are well synchronized.", "current_value": 39, "optimal_range": "30-50ms", "estimated_gain_inches": 0}]',
    '[{"priority": 1, "title": "Push Ankle Mobility", "description": "Ankle dorsiflexion at 21.5° is good but 25° is the target. Add banded ankle mobilizations."},
      {"priority": 2, "title": "Add Plyometric Volume", "description": "Mechanics are solid — increase depth jump sets from 3 to 4."}]',
    '[{"action": "modify", "exercise_id": "depth-jumps", "new_sets": 4, "new_reps": 5, "rationale": "Solid mechanics support increased plyometric volume"}]',
    'A- form today! Up from B- two weeks ago. Ankle mobility is your next unlock.',
    'claude-haiku-4-5-20251001', 'v1.0'
);

-- ---------- Active Training Program (Week 3 of 8) ----------
INSERT INTO programs (id, user_id, name, total_weeks, current_week, exercises_json, reasoning, created_by, active) VALUES (
    'dd220001-0000-0000-0000-000000000001',
    :reviewer_id,
    'Vertical Explosion Program',
    8, 3,
    '{
      "weeks": {
        "3": {
          "days": {
            "1": {
              "name": "Power Day",
              "day_type": "training",
              "warmup": [
                {"name": "Jump Rope", "duration": "3 min"},
                {"name": "Leg Swings", "sets": 2, "reps": 10},
                {"name": "Ankle Mobilizations", "sets": 2, "reps": 15}
              ],
              "blocks": [
                {
                  "name": "Plyometric Power",
                  "exercises": [
                    {"id": "depth-jumps", "name": "Depth Jumps", "sets": 4, "reps": 5, "notes": "Step off 18\" box, immediately jump max height", "ai_adjusted": true},
                    {"id": "broad-jumps", "name": "Broad Jumps", "sets": 3, "reps": 5, "notes": "Full arm swing, stick the landing"}
                  ]
                },
                {
                  "name": "Strength Foundation",
                  "exercises": [
                    {"id": "pause-squats", "name": "Pause Back Squats", "sets": 4, "reps": 5, "load_pct": 75, "notes": "3-sec pause at bottom"},
                    {"id": "hip-thrusts", "name": "Barbell Hip Thrusts", "sets": 3, "reps": 8, "load_pct": 70}
                  ]
                }
              ]
            },
            "2": {
              "name": "Speed Day",
              "day_type": "training",
              "warmup": [
                {"name": "Light Jog", "duration": "3 min"},
                {"name": "A-Skips", "sets": 2, "reps": 20},
                {"name": "Banded Walks", "sets": 2, "reps": 12}
              ],
              "blocks": [
                {
                  "name": "Reactive Plyos",
                  "exercises": [
                    {"id": "pogo-jumps", "name": "Pogo Jumps", "sets": 3, "reps": 10, "notes": "Minimal ground contact time"},
                    {"id": "single-leg-hops", "name": "Single-Leg Hops", "sets": 3, "reps": 6, "notes": "Each leg, focus on height"}
                  ]
                },
                {
                  "name": "Posterior Chain",
                  "exercises": [
                    {"id": "rdl", "name": "Romanian Deadlifts", "sets": 3, "reps": 8, "load_pct": 65},
                    {"id": "nordic-curls", "name": "Nordic Hamstring Curls", "sets": 3, "reps": 5, "notes": "Slow eccentric, 3 seconds down"}
                  ]
                }
              ]
            },
            "4": {
              "name": "Power Day",
              "day_type": "training",
              "warmup": [
                {"name": "Jump Rope", "duration": "3 min"},
                {"name": "Hip Circles", "sets": 2, "reps": 10}
              ],
              "blocks": [
                {
                  "name": "Explosive Strength",
                  "exercises": [
                    {"id": "box-jumps", "name": "Box Jumps", "sets": 4, "reps": 5, "notes": "Step down between reps"},
                    {"id": "trap-bar-dl", "name": "Trap Bar Deadlifts", "sets": 4, "reps": 4, "load_pct": 80}
                  ]
                }
              ]
            },
            "5": {
              "name": "Recovery / Mobility",
              "day_type": "training",
              "warmup": [
                {"name": "Foam Roll", "duration": "5 min"}
              ],
              "blocks": [
                {
                  "name": "Mobility Circuit",
                  "exercises": [
                    {"id": "hip-90-90", "name": "90/90 Hip Switches", "sets": 3, "reps": 8},
                    {"id": "ankle-mob", "name": "Banded Ankle Dorsiflexion", "sets": 3, "reps": 15},
                    {"id": "thoracic-ext", "name": "Thoracic Extensions", "sets": 2, "reps": 10}
                  ]
                }
              ]
            }
          }
        }
      }
    }',
    '{"overview": "8-week periodized program targeting vertical jump for basketball. Phases: Accumulation (weeks 1-3), Intensification (weeks 4-6), Realization (weeks 7-8).", "periodization": "Block periodization with progressive overload. Volume decreases and intensity increases across phases.", "exercise_selection": "Compound movements for strength base, plyometrics for explosive power, mobility work for injury prevention.", "progression": "Load increases 2-5% weekly. Plyometric volume peaks mid-program then tapers for test day."}',
    'ai', true
);

-- ---------- Workout Logs (5 completed sessions) ----------
INSERT INTO workout_logs (id, user_id, program_id, date, exercises_completed, duration_min, intensity_tag) VALUES
    ('ee220001-0000-0000-0000-000000000001', :reviewer_id, 'dd220001-0000-0000-0000-000000000001', CURRENT_DATE - 12, '[{"id": "depth-jumps", "completed": true}, {"id": "broad-jumps", "completed": true}, {"id": "pause-squats", "completed": true}]', 55, 'high'),
    ('ee220001-0000-0000-0000-000000000002', :reviewer_id, 'dd220001-0000-0000-0000-000000000001', CURRENT_DATE - 10, '[{"id": "pogo-jumps", "completed": true}, {"id": "single-leg-hops", "completed": true}, {"id": "rdl", "completed": true}]', 45, 'moderate'),
    ('ee220001-0000-0000-0000-000000000003', :reviewer_id, 'dd220001-0000-0000-0000-000000000001', CURRENT_DATE - 7,  '[{"id": "depth-jumps", "completed": true}, {"id": "pause-squats", "completed": true}, {"id": "hip-thrusts", "completed": true}]', 60, 'high'),
    ('ee220001-0000-0000-0000-000000000004', :reviewer_id, 'dd220001-0000-0000-0000-000000000001', CURRENT_DATE - 5,  '[{"id": "pogo-jumps", "completed": true}, {"id": "rdl", "completed": true}, {"id": "nordic-curls", "completed": true}]', 40, 'moderate'),
    ('ee220001-0000-0000-0000-000000000005', :reviewer_id, 'dd220001-0000-0000-0000-000000000001', CURRENT_DATE - 2,  '[{"id": "depth-jumps", "completed": true}, {"id": "broad-jumps", "completed": true}, {"id": "pause-squats", "completed": true}, {"id": "hip-thrusts", "completed": true}]', 65, 'high');

-- ---------- Milestones ----------
INSERT INTO milestones (id, user_id, type, value, description, achieved_at) VALUES
    ('ff220001-0000-0000-0000-000000000001', :reviewer_id, 'pr',         '32',  'New personal record: 32 inches — up 2" from starting!', now() - interval '1 day'),
    ('ff220001-0000-0000-0000-000000000002', :reviewer_id, 'streak',     '10',  '10-day training streak! Consistency is building.',       now() - interval '2 days'),
    ('ff220001-0000-0000-0000-000000000003', :reviewer_id, 'form_grade', 'A-',  'First A-grade form score! Mechanics are dialing in.',    now() - interval '1 day');

-- ---------- Active Pro Subscription (so reviewer bypasses paywall) ----------
INSERT INTO subscriptions (id, user_id, platform, product_id, status, expires_at) VALUES (
    'ss220001-0000-0000-0000-000000000001',
    :reviewer_id,
    'ios',
    'vertai_pro_annual',
    'active',
    now() + interval '1 year'
);

-- ---------- A coaching tip (so Coach tab has content) ----------
INSERT INTO coaching_tips (user_id, text, updated_at) VALUES (
    :reviewer_id,
    'Your arm swing timing improved 13ms over the last two sessions. Keep drilling it — syncing upper and lower body is one of the fastest ways to add inches.',
    now()
);

-- ---------- A nudge (for dashboard) ----------
INSERT INTO nudges (user_id, text, updated_at) VALUES (
    :reviewer_id,
    'Your form hit A- last session. Ankle mobility is your next unlock — try adding banded dorsiflexion before your next power day.',
    now()
);
