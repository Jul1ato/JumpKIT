-- VertAI Seed Data
-- Demo user + realistic mock data

-- Demo User
INSERT INTO users (id, email, name, height_inches, weight_lbs, age, experience_level, injury_notes, vertical_goal_inches)
VALUES (
    '11111111-1111-1111-1111-111111111111',
    'marcus@example.com',
    'Marcus Chen',
    73, -- 6'1"
    185,
    20,
    'intermediate',
    NULL,
    38
);

-- Jump Sessions (3 sessions over past 2 weeks)
INSERT INTO jump_sessions (id, user_id, recorded_at, video_url, status) VALUES
('aaaa1111-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', now() - interval '14 days', 'https://storage.example.com/videos/session1.mp4', 'complete'),
('aaaa1111-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', now() - interval '7 days',  'https://storage.example.com/videos/session2.mp4', 'complete'),
('aaaa1111-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', now() - interval '1 day',   'https://storage.example.com/videos/session3.mp4', 'complete');

-- Measurement Sets
INSERT INTO measurement_sets (id, session_id, knee_angle, hip_angle, ankle_angle, trunk_lean, shoulder_angle, arm_swing_delta_ms, ground_contact_ms, force_multiplier, vertical_inches, confidence_scores) VALUES
('bbbb1111-0000-0000-0000-000000000001', 'aaaa1111-0000-0000-0000-000000000001', 82.3, 158.1, 18.5, 12.4, 165.2, 55, 210, 2.1, 32.0, '{"knee": 0.92, "hip": 0.88, "ankle": 0.85}'),
('bbbb1111-0000-0000-0000-000000000002', 'aaaa1111-0000-0000-0000-000000000002', 87.1, 163.4, 20.1, 10.2, 172.8, 42, 195, 2.3, 33.0, '{"knee": 0.94, "hip": 0.91, "ankle": 0.89}'),
('bbbb1111-0000-0000-0000-000000000003', 'aaaa1111-0000-0000-0000-000000000003', 89.5, 167.2, 21.3, 8.7,  175.1, 38, 185, 2.4, 34.0, '{"knee": 0.95, "hip": 0.93, "ankle": 0.90}');

-- Coaching Outputs
INSERT INTO coaching_outputs (id, session_id, form_grade, form_score, analysis_json, recommendations_json, program_deltas_json, nudge_text, model_used, prompt_version) VALUES
('cccc1111-0000-0000-0000-000000000001', 'aaaa1111-0000-0000-0000-000000000001', 'B-', 72.0,
 '[{"category": "Knee Drive", "status": "needs_work", "narrative": "Knee angle at takeoff is 82.3°, below the optimal 85-95° range. You''re collapsing slightly at the knee, leaking force.", "current_value": 82.3, "optimal_range": "85-95°", "estimated_gain_inches": 1.2}, {"category": "Arm Swing", "status": "needs_work", "narrative": "Arm swing timing is 55ms before takeoff — slightly early. Tightening this to 30-50ms will improve force transfer.", "current_value": 55, "optimal_range": "30-50ms", "estimated_gain_inches": 0.5}]',
 '[{"priority": 1, "title": "Fix Knee Collapse", "description": "Focus on maintaining 85-90° knee angle at takeoff. Add pause squats to reinforce bottom position."}, {"priority": 2, "title": "Sync Arm Swing", "description": "Practice arm swing timing drills. Aim for arms reaching peak velocity 35-45ms before ground departure."}]',
 NULL, 'Your knee angle at takeoff (82°) is costing you ~1.2 inches. Focus on depth control this week.', 'claude-sonnet-4-5-20250514', 'v1.0'),

('cccc1111-0000-0000-0000-000000000002', 'aaaa1111-0000-0000-0000-000000000002', 'B', 78.0,
 '[{"category": "Knee Drive", "status": "optimal", "narrative": "Knee angle improved to 87.1° — now within optimal range. Great correction from last session.", "current_value": 87.1, "optimal_range": "85-95°", "estimated_gain_inches": 0}, {"category": "Hip Extension", "status": "needs_work", "narrative": "Hip angle at 163.4° is improving but still below the 165-175° optimal range. More hip extension at takeoff will add height.", "current_value": 163.4, "optimal_range": "165-175°", "estimated_gain_inches": 0.8}]',
 '[{"priority": 1, "title": "Drive Hips Through", "description": "Focus on full hip extension at takeoff. Add hip thrust progressions to your strength work."}, {"priority": 2, "title": "Maintain Knee Position", "description": "Your knee correction is holding — keep reinforcing with pause squats."}]',
 NULL, 'Hip extension improved 5° but you''re leaving ~0.8 inches on the table. Drive those hips through!', 'claude-sonnet-4-5-20250514', 'v1.0'),

('cccc1111-0000-0000-0000-000000000003', 'aaaa1111-0000-0000-0000-000000000003', 'A-', 85.0,
 '[{"category": "Knee Drive", "status": "optimal", "narrative": "Knee angle at 89.5° — textbook. Consistent improvement across all three sessions.", "current_value": 89.5, "optimal_range": "85-95°", "estimated_gain_inches": 0}, {"category": "Hip Extension", "status": "optimal", "narrative": "Hip angle reached 167.2° — now in optimal range. This is directly contributing to your 2-inch gain.", "current_value": 167.2, "optimal_range": "165-175°", "estimated_gain_inches": 0}, {"category": "Arm Swing", "status": "optimal", "narrative": "Arm swing delta at 38ms — excellent timing. Your upper and lower body are well synchronized.", "current_value": 38, "optimal_range": "30-50ms", "estimated_gain_inches": 0}]',
 '[{"priority": 1, "title": "Push Ankle Mobility", "description": "Your ankle dorsiflexion at 21.3° is good but there''s room to reach 25°. Add banded ankle mobilizations."}, {"priority": 2, "title": "Increase Plyometric Volume", "description": "Your mechanics are solid. Time to add volume — increase depth jump sets from 3 to 4 this week."}]',
 '[{"action": "modify", "exercise_id": "depth-jumps", "new_sets": 4, "new_reps": 5, "rationale": "Mechanics are solid, athlete can handle increased plyometric volume"}]',
 'Your form scored A- today — up from B- two weeks ago. Ankle mobility is your next unlock.', 'claude-sonnet-4-5-20250514', 'v1.0');

-- Active Program
INSERT INTO programs (id, user_id, name, total_weeks, current_week, exercises_json, created_by, active) VALUES
('dddd1111-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'Explosive Vertical Program', 8, 3,
 '{
   "weeks": {
     "3": {
       "days": {
         "1": {
           "name": "Power Day",
           "warmup": [
             {"name": "Jump Rope", "duration": "3 min"},
             {"name": "Leg Swings", "sets": 2, "reps": 10},
             {"name": "Ankle Mobilizations", "sets": 2, "reps": 15}
           ],
           "blocks": [
             {
               "name": "Plyometric Power",
               "ai_adjusted": true,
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
         "3": {
           "name": "Recovery / Mobility",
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
 'ai', true);

-- Workout Logs
INSERT INTO workout_logs (id, user_id, program_id, date, exercises_completed, duration_min, intensity_tag) VALUES
('eeee1111-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'dddd1111-0000-0000-0000-000000000001', CURRENT_DATE - 12, '[{"id": "depth-jumps", "completed": true}, {"id": "broad-jumps", "completed": true}, {"id": "pause-squats", "completed": true}]', 55, 'high'),
('eeee1111-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'dddd1111-0000-0000-0000-000000000001', CURRENT_DATE - 10, '[{"id": "pogo-jumps", "completed": true}, {"id": "single-leg-hops", "completed": true}, {"id": "rdl", "completed": true}]', 45, 'moderate'),
('eeee1111-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'dddd1111-0000-0000-0000-000000000001', CURRENT_DATE - 7, '[{"id": "depth-jumps", "completed": true}, {"id": "pause-squats", "completed": true}, {"id": "hip-thrusts", "completed": true}]', 60, 'high'),
('eeee1111-0000-0000-0000-000000000004', '11111111-1111-1111-1111-111111111111', 'dddd1111-0000-0000-0000-000000000001', CURRENT_DATE - 5, '[{"id": "pogo-jumps", "completed": true}, {"id": "rdl", "completed": true}, {"id": "nordic-curls", "completed": true}]', 40, 'moderate'),
('eeee1111-0000-0000-0000-000000000005', '11111111-1111-1111-1111-111111111111', 'dddd1111-0000-0000-0000-000000000001', CURRENT_DATE - 2, '[{"id": "depth-jumps", "completed": true}, {"id": "broad-jumps", "completed": true}, {"id": "pause-squats", "completed": true}, {"id": "hip-thrusts", "completed": true}]', 65, 'high');

-- Milestones
INSERT INTO milestones (id, user_id, type, value, description, achieved_at) VALUES
('ffff1111-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'pr', '34', 'New personal record: 34 inches — up 2" from your starting measurement!', now() - interval '1 day'),
('ffff1111-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'streak', '12', '12-day training streak! Consistency is building.', now() - interval '2 days'),
('ffff1111-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'form_grade', 'A-', 'First A-grade form score! Your mechanics are dialing in.', now() - interval '1 day');
