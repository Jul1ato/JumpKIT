"""Video decode and key frame identification for jump analysis."""

from dataclasses import dataclass, field
import cv2
import numpy as np
from app.cv.constants import MOTION_BASELINE_MULTIPLIER, MIN_VIDEO_FRAMES, MIN_AIRBORNE_FRAMES


@dataclass
class KeyFrames:
    """Container for extracted key frames and their metadata."""
    frames: list[np.ndarray] = field(repr=False)
    timestamps_ms: list[float] = field(repr=False)
    fps: float = 30.0
    approach_idx: int = 0
    takeoff_idx: int = 0
    peak_idx: int = 0
    landing_idx: int = 0


def extract_key_frames(video_path: str) -> KeyFrames:
    """Decode video and identify approach, takeoff, peak, and landing frames.

    Uses frame-to-frame motion delta analysis to find the characteristic
    motion pattern of a vertical jump.
    """
    cap = cv2.VideoCapture(video_path)
    if not cap.isOpened():
        raise ValueError(f"Cannot open video: {video_path}")

    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    frames: list[np.ndarray] = []
    timestamps_ms: list[float] = []
    grays: list[np.ndarray] = []

    while True:
        ret, frame = cap.read()
        if not ret:
            break
        frames.append(frame)
        timestamps_ms.append(cap.get(cv2.CAP_PROP_POS_MSEC))
        grays.append(cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY))

    cap.release()

    if len(frames) < MIN_VIDEO_FRAMES:
        raise ValueError(
            f"Video too short: {len(frames)} frames (minimum {MIN_VIDEO_FRAMES})"
        )

    # Compute motion deltas between consecutive frames
    motion_deltas = _compute_motion_deltas(grays)

    # Identify key frame indices from the motion curve
    approach_idx, takeoff_idx, peak_idx, landing_idx = _find_jump_phases(
        motion_deltas, timestamps_ms
    )

    return KeyFrames(
        frames=frames,
        timestamps_ms=timestamps_ms,
        fps=fps,
        approach_idx=approach_idx,
        takeoff_idx=takeoff_idx,
        peak_idx=peak_idx,
        landing_idx=landing_idx,
    )


def _compute_motion_deltas(grays: list[np.ndarray]) -> list[float]:
    """Compute mean absolute pixel difference between consecutive frames."""
    deltas = [0.0]  # First frame has no predecessor
    for i in range(1, len(grays)):
        diff = cv2.absdiff(grays[i], grays[i - 1])
        deltas.append(float(np.mean(diff)))
    return deltas


def _find_jump_phases(
    motion_deltas: list[float],
    timestamps_ms: list[float],
) -> tuple[int, int, int, int]:
    """Identify approach, takeoff, peak, and landing indices from motion curve.

    The motion curve for a vertical jump has a characteristic shape:
    - Low motion (standing still)
    - Rising motion (approach / countermovement)
    - Spike (takeoff — maximum acceleration)
    - Low motion (airborne)
    - Spike (landing)
    """
    deltas = np.array(motion_deltas)
    n = len(deltas)

    # Baseline: median of first 10 frames (assumed standing still)
    baseline_window = min(10, n // 4)
    baseline = float(np.median(deltas[:baseline_window])) if baseline_window > 0 else 0.0
    threshold = max(baseline * MOTION_BASELINE_MULTIPLIER, 1.0)

    # Find approach start: first frame exceeding threshold
    approach_idx = 0
    for i in range(baseline_window, n):
        if deltas[i] > threshold:
            approach_idx = i
            break

    # Find the highest motion peak after approach — this is takeoff
    search_start = approach_idx
    search_end = min(search_start + n // 2, n)
    takeoff_idx = search_start + int(np.argmax(deltas[search_start:search_end]))

    # After takeoff, find the airborne phase (low motion dip)
    # Then find the next peak (landing)
    post_takeoff = takeoff_idx + 1
    if post_takeoff >= n:
        # Very short clip — use last few frames as estimates
        return approach_idx, takeoff_idx, min(takeoff_idx + 2, n - 1), n - 1

    # Find the low-motion valley after takeoff (airborne phase)
    airborne_start = post_takeoff
    for i in range(post_takeoff, n):
        if deltas[i] < threshold:
            airborne_start = i
            break

    # Find where motion rises again (landing)
    airborne_end = airborne_start
    for i in range(airborne_start, n):
        if deltas[i] > threshold:
            airborne_end = i
            break
    else:
        # Motion never rises again — athlete stayed in frame after peak
        airborne_end = n - 1

    # Peak height is the midpoint of the airborne phase
    if airborne_end - airborne_start >= MIN_AIRBORNE_FRAMES:
        peak_idx = (airborne_start + airborne_end) // 2
    else:
        # Short airborne phase — estimate peak as a few frames after takeoff
        peak_idx = min(takeoff_idx + max(3, int(0.1 * (n - takeoff_idx))), n - 1)

    # Landing is the highest motion delta after the airborne phase
    landing_search_start = airborne_end
    landing_search_end = min(landing_search_start + n // 4, n)
    if landing_search_start < landing_search_end:
        landing_idx = landing_search_start + int(
            np.argmax(deltas[landing_search_start:landing_search_end])
        )
    else:
        landing_idx = n - 1

    # Sanity: ensure ordering
    takeoff_idx = max(takeoff_idx, approach_idx + 1)
    peak_idx = max(peak_idx, takeoff_idx + 1)
    landing_idx = max(landing_idx, peak_idx + 1)

    # Clamp to valid range
    landing_idx = min(landing_idx, n - 1)
    peak_idx = min(peak_idx, landing_idx - 1) if landing_idx > 0 else 0
    takeoff_idx = min(takeoff_idx, peak_idx - 1) if peak_idx > 0 else 0
    approach_idx = min(approach_idx, takeoff_idx - 1) if takeoff_idx > 0 else 0

    return approach_idx, takeoff_idx, peak_idx, landing_idx


def refine_peak_with_landmarks(
    key_frames: KeyFrames,
    hip_y_per_frame: dict[int, float],
) -> KeyFrames:
    """Refine the peak frame index using pose landmark data.

    The hip Y-coordinate at its minimum (highest point on screen, since
    Y increases downward) gives a more accurate peak than motion deltas.
    """
    if not hip_y_per_frame:
        return key_frames

    search_start = key_frames.takeoff_idx
    search_end = min(key_frames.landing_idx + 1, len(key_frames.frames))

    min_y = float("inf")
    best_idx = key_frames.peak_idx

    for i in range(search_start, search_end):
        if i in hip_y_per_frame and hip_y_per_frame[i] < min_y:
            min_y = hip_y_per_frame[i]
            best_idx = i

    key_frames.peak_idx = best_idx
    return key_frames
