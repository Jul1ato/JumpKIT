"""RTMPose COCO landmark indices, optimal ranges, and physics constants."""

# --- COCO 17-Keypoint Indices (used by RTMPose) ---
# See: https://github.com/open-mmlab/mmpose/tree/main/projects/rtmpose

# Head
NOSE = 0

# Torso
LEFT_SHOULDER = 5
RIGHT_SHOULDER = 6
LEFT_HIP = 11
RIGHT_HIP = 12

# Arms
LEFT_ELBOW = 7
RIGHT_ELBOW = 8
LEFT_WRIST = 9
RIGHT_WRIST = 10

# Legs
LEFT_KNEE = 13
RIGHT_KNEE = 14
LEFT_ANKLE = 15
RIGHT_ANKLE = 16

# Feet — COCO 17 does not include foot keypoints.
# Foot points are synthesized in pose_estimation.py by projecting below the ankle.

# --- Optimal Ranges (from PRD Section 5.2) ---
OPTIMAL_RANGES = {
    "knee_angle": (85.0, 95.0),
    "hip_angle": (160.0, 175.0),
    "ankle_angle": (15.0, 25.0),
    "trunk_lean": (5.0, 15.0),
    "shoulder_angle": (170.0, 180.0),
    "arm_swing_delta_ms": (30.0, 50.0),
}

# Landing optimal ranges (injury prevention)
LANDING_OPTIMAL_RANGES = {
    "landing_knee_angle": (30.0, 50.0),     # Soft landing knee flexion
    "landing_hip_angle": (130.0, 160.0),     # Shock absorption
    "landing_trunk_lean": (5.0, 20.0),       # Balance and spine protection
}

# Anthropometric constant for shoulder-to-ankle calibration
SHOULDER_TO_HEIGHT_RATIO = 0.82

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
