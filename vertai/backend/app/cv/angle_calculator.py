"""Joint angle computations from pose landmarks."""

from dataclasses import dataclass
import math
import numpy as np
from app.cv.pose_estimation import FrameLandmarks, Point


@dataclass
class LandingAngles:
    """Joint angles at the landing frame for injury risk assessment."""
    landing_knee_angle: float   # Optimal: 30-50° (soft landing)
    landing_hip_angle: float    # Optimal: 130-160° (shock absorption)
    landing_trunk_lean: float   # Optimal: 5-20° (balance)


@dataclass
class AngleResults:
    """All computed joint angles for a jump."""
    knee_angle: float       # At takeoff frame
    hip_angle: float        # At takeoff frame
    ankle_angle: float      # At max loading frame (pre-takeoff)
    trunk_lean: float       # At takeoff frame
    shoulder_angle: float   # At peak height frame


def compute_angles(
    landmarks: list[FrameLandmarks | None],
    takeoff_idx: int,
    peak_idx: int,
) -> AngleResults:
    """Compute all joint angles at the relevant key frames."""
    takeoff_lm = landmarks[takeoff_idx]
    peak_lm = landmarks[peak_idx]

    if takeoff_lm is None:
        raise ValueError(f"No pose detected at takeoff frame {takeoff_idx}")
    if peak_lm is None:
        raise ValueError(f"No pose detected at peak frame {peak_idx}")

    # Max loading frame: search 1-5 frames before takeoff for deepest knee bend
    loading_idx = _find_max_loading_frame(landmarks, takeoff_idx)
    loading_lm = landmarks[loading_idx] if landmarks[loading_idx] is not None else takeoff_lm

    return AngleResults(
        knee_angle=_knee_angle(takeoff_lm),
        hip_angle=_hip_angle(takeoff_lm),
        ankle_angle=_ankle_dorsiflexion(loading_lm),
        trunk_lean=_trunk_lean(takeoff_lm),
        shoulder_angle=_shoulder_angle(peak_lm),
    )


def angle_between_three_points(a: Point, b: Point, c: Point) -> float:
    """Compute the angle at point b formed by segments ba and bc, in degrees."""
    ba = np.array([a.x - b.x, a.y - b.y])
    bc = np.array([c.x - b.x, c.y - b.y])
    cosine = np.dot(ba, bc) / (np.linalg.norm(ba) * np.linalg.norm(bc) + 1e-8)
    return float(np.degrees(np.arccos(np.clip(cosine, -1.0, 1.0))))


def _knee_angle(lm: FrameLandmarks) -> float:
    """Angle at knee: HIP → KNEE → ANKLE. Optimal: 85-95°."""
    return angle_between_three_points(lm.hip, lm.knee, lm.ankle)


def _hip_angle(lm: FrameLandmarks) -> float:
    """Angle at hip: SHOULDER → HIP → KNEE. Optimal: 160-175°."""
    return angle_between_three_points(lm.shoulder, lm.hip, lm.knee)


def _ankle_dorsiflexion(lm: FrameLandmarks) -> float:
    """Ankle dorsiflexion angle: KNEE → ANKLE → FOOT. Optimal: 15-25°.

    The raw angle is the full joint angle. Dorsiflexion is derived as
    the complement relative to a neutral (straight) position.
    """
    raw = angle_between_three_points(lm.knee, lm.ankle, lm.foot)
    # When the shin is vertical and foot flat, the angle is ~90°.
    # Dorsiflexion = how far the shin tilts forward past vertical.
    dorsiflexion = abs(90.0 - raw)
    return dorsiflexion


def _trunk_lean(lm: FrameLandmarks) -> float:
    """Trunk lean: angle of shoulder-hip vector relative to vertical. Optimal: 5-15°."""
    # In image coordinates, Y increases downward.
    # Vertical (upward) vector is (0, -1).
    trunk_dx = lm.shoulder.x - lm.hip.x
    trunk_dy = lm.shoulder.y - lm.hip.y  # Negative means shoulder is above hip

    # Angle relative to straight up (0, -1)
    trunk_vec = np.array([trunk_dx, trunk_dy])
    vertical = np.array([0.0, -1.0])

    cosine = np.dot(trunk_vec, vertical) / (np.linalg.norm(trunk_vec) + 1e-8)
    angle = float(np.degrees(np.arccos(np.clip(cosine, -1.0, 1.0))))
    return angle


def _shoulder_angle(lm: FrameLandmarks) -> float:
    """Angle at shoulder: ELBOW → SHOULDER → HIP. Optimal: 170-180° (arms overhead)."""
    return angle_between_three_points(lm.elbow, lm.shoulder, lm.hip)


def compute_landing_angles(
    landmarks: list[FrameLandmarks | None],
    landing_idx: int,
) -> LandingAngles | None:
    """Compute joint angles at landing for injury risk assessment.

    Returns None if no pose is detected at the landing frame.
    """
    lm = landmarks[landing_idx]
    if lm is None:
        return None

    return LandingAngles(
        landing_knee_angle=_knee_angle(lm),
        landing_hip_angle=_hip_angle(lm),
        landing_trunk_lean=_trunk_lean(lm),
    )


def _find_max_loading_frame(
    landmarks: list[FrameLandmarks | None],
    takeoff_idx: int,
) -> int:
    """Find the frame with deepest knee bend before takeoff (max loading phase).

    Searches up to 5 frames before takeoff for the smallest knee angle.
    """
    search_start = max(0, takeoff_idx - 5)
    min_angle = float("inf")
    best_idx = takeoff_idx

    for i in range(search_start, takeoff_idx + 1):
        lm = landmarks[i]
        if lm is None:
            continue
        angle = angle_between_three_points(lm.hip, lm.knee, lm.ankle)
        if angle < min_angle:
            min_angle = angle
            best_idx = i

    return best_idx
