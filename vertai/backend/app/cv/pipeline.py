"""CV pipeline orchestrator: video → structured measurements.

Uses RTMPose (via rtmlib) for pose estimation — more accurate and faster
than MediaPipe for athletic movement analysis.
"""

import logging
import uuid
from app.cv.frame_extraction import extract_key_frames, refine_peak_with_landmarks
from app.cv.pose_estimation import estimate_poses
from app.cv.angle_calculator import compute_angles, compute_landing_angles, _find_max_loading_frame
from app.cv.timing_metrics import compute_timing
from app.cv.height_estimator import estimate_vertical, compute_force_multiplier
from app.cv.confidence import compute_scores
from app.cv.frame_renderer import render_annotated_frame

logger = logging.getLogger(__name__)


def run_pipeline(
    video_path: str,
    user_height_inches: float,
    user_weight_lbs: float,
) -> dict:
    """Run the full CV pipeline on a jump video.

    Returns a dict matching the MeasurementSet schema with all fields populated.

    Pipeline stages:
    1. Frame extraction — decode video, identify key frames via motion delta
    2. Pose estimation — RTMPose on all frames
    3. Refine peak frame — use hip Y-coordinate minimum
    4. Angle calculations — joint angles at key frames
    5. Timing metrics — arm swing delta, ground contact
    6. Height estimation — landmark + flight-time methods
    7. Force multiplier — impulse-momentum estimate
    8. Confidence scores — per-measurement reliability
    """
    logger.info("Starting CV pipeline for %s", video_path)

    # Stage 1: Frame extraction
    logger.info("Stage 1: Extracting frames...")
    key_frames = extract_key_frames(video_path)
    logger.info(
        "Extracted %d frames at %.1f fps. Key frames: approach=%d, takeoff=%d, peak=%d, landing=%d",
        len(key_frames.frames), key_frames.fps,
        key_frames.approach_idx, key_frames.takeoff_idx,
        key_frames.peak_idx, key_frames.landing_idx,
    )

    # Stage 2: Pose estimation on all frames
    logger.info("Stage 2: Running pose estimation on %d frames...", len(key_frames.frames))
    landmarks = estimate_poses(key_frames.frames)

    detected_count = sum(1 for lm in landmarks if lm is not None)
    logger.info("Pose detected in %d/%d frames", detected_count, len(landmarks))

    if detected_count == 0:
        raise ValueError("No pose detected in any frame. Check video quality and framing.")

    # Stage 3: Refine peak using hip Y-coordinate
    hip_y_map = {}
    for i, lm in enumerate(landmarks):
        if lm is not None:
            hip_y_map[i] = lm.hip.y

    key_frames = refine_peak_with_landmarks(key_frames, hip_y_map)
    logger.info("Refined peak frame: %d", key_frames.peak_idx)

    # Ensure key frames have detected poses (find nearest if not)
    takeoff_idx = _nearest_valid_frame(landmarks, key_frames.takeoff_idx)
    peak_idx = _nearest_valid_frame(landmarks, key_frames.peak_idx)
    approach_idx = _nearest_valid_frame(landmarks, key_frames.approach_idx)
    landing_idx = _nearest_valid_frame(landmarks, key_frames.landing_idx)

    # Stage 4: Angle calculations
    logger.info("Stage 4: Computing joint angles...")
    angles = compute_angles(landmarks, takeoff_idx, peak_idx)
    landing_angles = compute_landing_angles(landmarks, landing_idx)

    # Stage 5: Timing metrics
    logger.info("Stage 5: Computing timing metrics...")
    timing = compute_timing(
        landmarks, key_frames.timestamps_ms, approach_idx, takeoff_idx,
        user_height_inches=user_height_inches,
    )

    # Stage 6: Height estimation
    logger.info("Stage 6: Estimating vertical height...")
    vertical_inches = estimate_vertical(
        landmarks, key_frames.timestamps_ms,
        takeoff_idx, peak_idx, landing_idx,
        user_height_inches,
    )

    # Stage 7: Force multiplier
    logger.info("Stage 7: Computing force multiplier...")
    force_multiplier = compute_force_multiplier(
        vertical_inches, timing.ground_contact_ms, user_weight_lbs
    )

    # Stage 8: Confidence scores
    logger.info("Stage 8: Computing confidence scores...")
    loading_idx = _find_max_loading_frame(landmarks, takeoff_idx)
    confidence_scores = compute_scores(
        landmarks, takeoff_idx, peak_idx, loading_idx
    )

    # Stage 9: Render annotated key frames
    logger.info("Stage 9: Rendering annotated key frames...")
    annotated_frames = {}
    frame_configs = [
        ("takeoff", takeoff_idx, {
            "knee_angle": angles.knee_angle,
            "hip_angle": angles.hip_angle,
            "trunk_lean": angles.trunk_lean,
        }),
        ("peak", peak_idx, {
            "shoulder_angle": angles.shoulder_angle,
        }),
        ("landing", landing_idx, {
            k: v for k, v in {
                "knee_angle": landing_angles.landing_knee_angle if landing_angles else None,
                "hip_angle": landing_angles.landing_hip_angle if landing_angles else None,
            }.items() if v is not None
        }),
    ]
    for phase, idx, phase_angles in frame_configs:
        if landmarks[idx] is not None:
            annotated_frames[phase] = render_annotated_frame(
                key_frames.frames[idx], landmarks[idx], phase, phase_angles
            )

    # Package results matching MeasurementSet schema
    result = {
        "id": str(uuid.uuid4()),
        "session_id": "",  # Filled in by caller
        "knee_angle": round(angles.knee_angle, 1),
        "hip_angle": round(angles.hip_angle, 1),
        "ankle_angle": round(angles.ankle_angle, 1),
        "trunk_lean": round(angles.trunk_lean, 1),
        "shoulder_angle": round(angles.shoulder_angle, 1),
        "arm_swing_delta_ms": timing.arm_swing_delta_ms,
        "ground_contact_ms": timing.ground_contact_ms,
        "force_multiplier": force_multiplier,
        "vertical_inches": round(vertical_inches, 1),
        "confidence_scores": confidence_scores,
        "annotated_frames": annotated_frames,
    }

    # Takeoff velocity
    if timing.takeoff_velocity_mps is not None:
        result["takeoff_velocity_mps"] = timing.takeoff_velocity_mps

    # Landing mechanics (injury prevention)
    if landing_angles:
        result["landing_knee_angle"] = round(landing_angles.landing_knee_angle, 1)
        result["landing_hip_angle"] = round(landing_angles.landing_hip_angle, 1)
        result["landing_trunk_lean"] = round(landing_angles.landing_trunk_lean, 1)

    logger.info("Pipeline complete: %s", result)
    return result


def _nearest_valid_frame(
    landmarks: list,
    target_idx: int,
    max_search: int = 10,
) -> int:
    """Find the nearest frame index with a detected pose."""
    if 0 <= target_idx < len(landmarks) and landmarks[target_idx] is not None:
        return target_idx

    # Search outward from target
    for offset in range(1, max_search + 1):
        for candidate in [target_idx + offset, target_idx - offset]:
            if 0 <= candidate < len(landmarks) and landmarks[candidate] is not None:
                return candidate

    # Fallback: first frame with a pose
    for i, lm in enumerate(landmarks):
        if lm is not None:
            return i

    raise ValueError("No pose detected in any frame")
