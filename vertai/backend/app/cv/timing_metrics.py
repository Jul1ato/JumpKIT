"""Timing-based metrics: arm swing delta and ground contact time."""

from dataclasses import dataclass
import math
from app.cv.pose_estimation import FrameLandmarks


@dataclass
class TimingResults:
    """Timing metrics extracted from the jump."""
    arm_swing_delta_ms: float   # Time between peak arm velocity and takeoff
    ground_contact_ms: float    # Duration from approach start to takeoff


def compute_timing(
    landmarks: list[FrameLandmarks | None],
    timestamps_ms: list[float],
    approach_idx: int,
    takeoff_idx: int,
) -> TimingResults:
    """Compute timing metrics from landmark trajectories and timestamps."""
    ground_contact_ms = timestamps_ms[takeoff_idx] - timestamps_ms[approach_idx]
    arm_swing_delta_ms = _compute_arm_swing_delta(
        landmarks, timestamps_ms, approach_idx, takeoff_idx
    )

    return TimingResults(
        arm_swing_delta_ms=round(arm_swing_delta_ms, 1),
        ground_contact_ms=round(ground_contact_ms, 1),
    )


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
