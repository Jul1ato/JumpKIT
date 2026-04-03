"""Per-measurement confidence scoring."""

from app.cv.pose_estimation import FrameLandmarks, Point
from app.cv.angle_calculator import angle_between_three_points
from app.cv.constants import CONFIDENCE_VISIBILITY_WEIGHT, CONFIDENCE_STABILITY_WEIGHT, STABILITY_THRESHOLD_PCT


def compute_scores(
    landmarks: list[FrameLandmarks | None],
    takeoff_idx: int,
    peak_idx: int,
    loading_idx: int,
) -> dict[str, float]:
    """Compute confidence scores (0-1) for each measurement.

    Combines landmark visibility (0.7 weight) with temporal stability
    across adjacent frames (0.3 weight).
    """
    scores = {}

    # Knee angle: uses hip, knee, ankle at takeoff
    scores["knee"] = _score_angle(
        landmarks, takeoff_idx,
        lambda lm: (lm.hip, lm.knee, lm.ankle),
        lambda lm: angle_between_three_points(lm.hip, lm.knee, lm.ankle),
    )

    # Hip angle: uses shoulder, hip, knee at takeoff
    scores["hip"] = _score_angle(
        landmarks, takeoff_idx,
        lambda lm: (lm.shoulder, lm.hip, lm.knee),
        lambda lm: angle_between_three_points(lm.shoulder, lm.hip, lm.knee),
    )

    # Ankle: uses knee, ankle, foot at loading frame
    scores["ankle"] = _score_angle(
        landmarks, loading_idx,
        lambda lm: (lm.knee, lm.ankle, lm.foot),
        lambda lm: angle_between_three_points(lm.knee, lm.ankle, lm.foot),
    )

    # Trunk lean: uses shoulder, hip at takeoff
    scores["trunk"] = _score_angle(
        landmarks, takeoff_idx,
        lambda lm: (lm.shoulder, lm.hip),
        lambda lm: _simple_trunk_lean(lm),
    )

    # Shoulder angle: uses elbow, shoulder, hip at peak
    scores["shoulder"] = _score_angle(
        landmarks, peak_idx,
        lambda lm: (lm.elbow, lm.shoulder, lm.hip),
        lambda lm: angle_between_three_points(lm.elbow, lm.shoulder, lm.hip),
    )

    return scores


def _score_angle(
    landmarks: list[FrameLandmarks | None],
    frame_idx: int,
    get_points,
    compute_value,
) -> float:
    """Compute confidence for a single angle measurement."""
    lm = landmarks[frame_idx]
    if lm is None:
        return 0.0

    # Visibility: average of the landmarks used
    points = get_points(lm)
    if isinstance(points, tuple):
        avg_vis = sum(p.visibility for p in points) / len(points)
    else:
        avg_vis = points.visibility

    # Temporal stability: check adjacent frames
    stability = _temporal_stability(landmarks, frame_idx, compute_value)

    score = CONFIDENCE_VISIBILITY_WEIGHT * avg_vis + CONFIDENCE_STABILITY_WEIGHT * stability
    return round(min(max(score, 0.0), 1.0), 2)


def _temporal_stability(
    landmarks: list[FrameLandmarks | None],
    frame_idx: int,
    compute_value,
) -> float:
    """Check if the measurement is stable across ±3 adjacent frames.

    Uses distance-weighted swing: closer frames contribute more.
    Returns 1.0 if stable, reduced score if values swing >10%.
    """
    center_lm = landmarks[frame_idx]
    if center_lm is None:
        return 0.0

    center_val = compute_value(center_lm)
    if center_val == 0:
        return 0.5

    weighted_swings = []
    total_weight = 0.0
    for offset in [-3, -2, -1, 1, 2, 3]:
        idx = frame_idx + offset
        if 0 <= idx < len(landmarks) and landmarks[idx] is not None:
            val = compute_value(landmarks[idx])
            swing = abs(val - center_val) / (abs(center_val) + 1e-8)
            weight = 1.0 / abs(offset)  # Closer frames weighted higher
            weighted_swings.append(swing * weight)
            total_weight += weight

    if not weighted_swings or total_weight == 0:
        return 0.5  # No adjacent frames available

    avg_swing = sum(weighted_swings) / total_weight

    if avg_swing <= STABILITY_THRESHOLD_PCT:
        return 1.0
    elif avg_swing <= 2 * STABILITY_THRESHOLD_PCT:
        return 0.7
    else:
        return 0.4


def _simple_trunk_lean(lm: FrameLandmarks) -> float:
    """Compute trunk lean for stability checking (avoids numpy import)."""
    import numpy as np
    trunk_dx = lm.shoulder.x - lm.hip.x
    trunk_dy = lm.shoulder.y - lm.hip.y
    trunk_vec = np.array([trunk_dx, trunk_dy])
    vertical = np.array([0.0, -1.0])
    cosine = np.dot(trunk_vec, vertical) / (np.linalg.norm(trunk_vec) + 1e-8)
    return float(np.degrees(np.arccos(np.clip(cosine, -1.0, 1.0))))
