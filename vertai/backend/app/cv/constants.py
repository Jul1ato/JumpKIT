"""MediaPipe landmark indices, optimal ranges, and physics constants."""

# --- MediaPipe Pose Landmark Indices (33 total) ---
# See: https://ai.google.dev/edge/mediapipe/solutions/vision/pose_landmarker

# Head
NOSE = 0

# Torso
LEFT_SHOULDER = 11
RIGHT_SHOULDER = 12
LEFT_HIP = 23
RIGHT_HIP = 24

# Arms
LEFT_ELBOW = 13
RIGHT_ELBOW = 14
LEFT_WRIST = 15
RIGHT_WRIST = 16

# Legs
LEFT_KNEE = 25
RIGHT_KNEE = 26
LEFT_ANKLE = 27
RIGHT_ANKLE = 28

# Feet
LEFT_HEEL = 29
RIGHT_HEEL = 30
LEFT_FOOT_INDEX = 31
RIGHT_FOOT_INDEX = 32

# --- Optimal Ranges (from PRD Section 5.2) ---
OPTIMAL_RANGES = {
    "knee_angle": (85.0, 95.0),
    "hip_angle": (160.0, 175.0),
    "ankle_angle": (15.0, 25.0),
    "trunk_lean": (5.0, 15.0),
    "shoulder_angle": (170.0, 180.0),
    "arm_swing_delta_ms": (30.0, 50.0),
}

# --- Physics Constants ---
GRAVITY_MPS2 = 9.81
INCHES_PER_METER = 39.3701
LBS_TO_KG = 0.453592

# --- Pipeline Thresholds ---
MOTION_BASELINE_MULTIPLIER = 1.5  # Approach starts when motion > baseline * this
MIN_AIRBORNE_FRAMES = 3           # Minimum frames in air to be a valid jump
MIN_VIDEO_FRAMES = 30             # Reject videos shorter than this
CONFIDENCE_VISIBILITY_WEIGHT = 0.7
CONFIDENCE_STABILITY_WEIGHT = 0.3
STABILITY_THRESHOLD_PCT = 0.10    # 10% swing = reduced temporal stability
