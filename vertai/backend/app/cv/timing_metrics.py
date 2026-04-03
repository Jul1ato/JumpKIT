"""Timing-based metrics: arm swing delta and ground contact time."""

from dataclasses import dataclass
import math
from app.cv.pose_estimation import FrameLandmarks


@dataclass
class TimingResults:
    """Timing metrics extracted from the jump."""
    arm_swing_delta_ms: float   # Time between peak arm velocity and takeoff
    ground_contact_ms: float    # Duration from approach start to takeoff
    takeoff_velocity_mps: float | None  # Vertical velocity at takeoff (m/s)


def compute_timing(
    landmarks: list[FrameLandmarks | None],
    timestamps_ms: list[float],
    approach_idx: int,
    takeoff_idx: int,
    user_height_inches: float = 0.0,
) -> TimingResults:
    """Compute timing metrics from landmark trajectories and timestamps."""
    ground_contact_ms = timestamps_ms[takeoff_idx] - timestamps_ms[approach_idx]
    arm_swing_delta_ms = _compute_arm_swing_delta(
        landmarks, timestamps_ms, approach_idx, takeoff_idx
    )
    takeoff_velocity = _compute_takeoff_velocity(
        landmarks, timestamps_ms, takeoff_idx, user_height_inches
    )

    return TimingResults(
        arm_swing_delta_ms=round(arm_swing_delta_ms, 1),
        ground_contact_ms=round(ground_contact_ms, 1),
        takeoff_velocity_mps=round(takeoff_velocity, 2) if takeoff_velocity is not None else None,
    )


def _compute_takeoff_velocity(
    landmarks: list[FrameLandmarks | None],
    timestamps_ms: list[float],
    takeoff_idx: int,
    user_height_inches: float,
) -> float | None:
    """Compute vertical hip velocity at takeoff (m/s) using a 3-frame window.

    Uses hip Y displacement across adjacent frames, calibrated against user height.
    Returns None if insufficient data for reliable computation.
    """
    if user_height_inches <= 0:
        return None

    # Need at least 1 frame before and after takeoff
    prev_idx = takeoff_idx - 1
    next_idx = takeoff_idx + 1

    if prev_idx < 0 or next_idx >= len(landmarks):
        return None
    if landmarks[prev_idx] is None or landmarks[next_idx] is None:
        return None

    # Find a standing frame for calibration
    standing_lm = None
    for i in range(max(0, takeoff_idx - 20), takeoff_idx):
        if landmarks[i] is not None:
            standing_lm = landmarks[i]
            break
    if standing_lm is None:
        return None

    # Calibrate: shoulder-to-ankle in normalized coords → real height
    standing_height_norm = abs(standing_lm.shoulder.y - standing_lm.ankle.y)
    if standing_height_norm < 0.05:
        return None

    # Convert to meters (0.82 = shoulder-to-height ratio)
    scale_m = (user_height_inches * 0.82 * 0.0254) / standing_height_norm

    # Hip Y displacement over 2-frame window (Y decreases = going up)
    dy_norm = landmarks[prev_idx].hip.y - landmarks[next_idx].hip.y
    dt_s = (timestamps_ms[next_idx] - timestamps_ms[prev_idx]) / 1000.0

    if dt_s <= 0:
        return None

    velocity_mps = (dy_norm * scale_m) / dt_s
    return velocity_mps if velocity_mps > 0 else None


def _compute_arm_swing_delta(
    landmarks: list[FrameLandmarks | None],
    timestamps_ms: list[float],
    approach_idx: int,
    takeoff_idx: int,
) -> float:
    """Find the time between peak wrist velocity and takeoff.

    Computes wrist velocity across frames leading up to and slightly past
    takeoff, finds the frame with maximum velocity, and returns the
    time delta to takeoff in milliseconds.
    """
    # Search from approach through a few frames past takeoff
    search_end = min(takeoff_idx + 3, len(landmarks))
    search_start = max(approach_idx, 1)

    velocities: list[tuple[int, float]] = []

    for i in range(search_start, search_end):
        curr = landmarks[i]
        prev = landmarks[i - 1]
        if curr is None or prev is None:
            continue

        dx = curr.wrist.x - prev.wrist.x
        dy = curr.wrist.y - prev.wrist.y
        speed = math.sqrt(dx * dx + dy * dy)
        velocities.append((i, speed))

    if not velocities:
        return 0.0

    # Frame with peak arm velocity
    peak_frame_idx = max(velocities, key=lambda v: v[1])[0]

    # Delta: positive means arm swing peaked before takeoff (expected)
    delta_ms = timestamps_ms[takeoff_idx] - timestamps_ms[peak_frame_idx]
    return delta_ms
