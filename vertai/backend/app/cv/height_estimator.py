"""Vertical jump height estimation from 2D pose landmarks."""

import math
from app.cv.pose_estimation import FrameLandmarks
from app.cv.constants import GRAVITY_MPS2, INCHES_PER_METER, SHOULDER_TO_HEIGHT_RATIO


def estimate_vertical(
    landmarks: list[FrameLandmarks | None],
    timestamps_ms: list[float],
    takeoff_idx: int,
    peak_idx: int,
    landing_idx: int,
    user_height_inches: float,
) -> float:
    """Estimate vertical jump height in inches using two methods.

    Method A: Landmark displacement (hip Y movement calibrated against user height).
    Method B: Flight time physics (h = g * t^2 / 8).

    If both methods agree within 15%, returns their average.
    Otherwise, returns the flight-time estimate (more robust to camera distance).
    """
    height_landmark = _landmark_method(
        landmarks, takeoff_idx, peak_idx, user_height_inches
    )
    height_flight = _flight_time_method(
        timestamps_ms, takeoff_idx, landing_idx
    )

    # If one method failed, use the other
    if height_landmark is None and height_flight is None:
        return 0.0
    if height_landmark is None:
        return round(height_flight, 1)
    if height_flight is None:
        return round(height_landmark, 1)

    # Compare methods — if within 15%, average; otherwise trust flight time
    avg = (height_landmark + height_flight) / 2
    if avg > 0:
        disagreement = abs(height_landmark - height_flight) / avg
        if disagreement <= 0.15:
            return round(avg, 1)

    return round(height_flight, 1)


def _landmark_method(
    landmarks: list[FrameLandmarks | None],
    takeoff_idx: int,
    peak_idx: int,
    user_height_inches: float,
) -> float | None:
    """Estimate height from hip landmark displacement.

    Calibrates pixels-per-inch using the user's standing height
    (head to ankle distance in the pre-takeoff frame), then measures
    hip displacement from takeoff to peak.
    """
    takeoff_lm = landmarks[takeoff_idx]
    peak_lm = landmarks[peak_idx]

    if takeoff_lm is None or peak_lm is None:
        return None

    # Find a standing frame for calibration (use approach or pre-approach)
    standing_lm = _find_standing_frame(landmarks, takeoff_idx)
    if standing_lm is None:
        return None

    # Calibrate: shoulder-to-ankle distance in normalized coordinates
    # Using shoulder instead of nose — more stable (nose shifts with head tilt)
    standing_height_norm = abs(standing_lm.shoulder.y - standing_lm.ankle.y)
    if standing_height_norm < 0.05:
        return None  # Landmarks too close together, unreliable

    # Shoulder-to-ankle is ~82% of total height (standard anthropometric ratio)
    scale = (user_height_inches * SHOULDER_TO_HEIGHT_RATIO) / standing_height_norm

    # Hip displacement from takeoff to peak (Y decreases = going up)
    hip_displacement_norm = takeoff_lm.hip.y - peak_lm.hip.y
    if hip_displacement_norm <= 0:
        return None  # Hip didn't go up — invalid

    return hip_displacement_norm * scale


def _flight_time_method(
    timestamps_ms: list[float],
    takeoff_idx: int,
    landing_idx: int,
) -> float | None:
    """Estimate height from flight time using h = g * t^2 / 8.

    This formula derives from projectile motion where total flight time
    t = 2 * sqrt(2h/g), rearranged to h = g * t^2 / 8.
    """
    flight_time_s = (timestamps_ms[landing_idx] - timestamps_ms[takeoff_idx]) / 1000.0

    if flight_time_s <= 0:
        return None

    height_m = GRAVITY_MPS2 * flight_time_s ** 2 / 8.0
    height_inches = height_m * INCHES_PER_METER
    return height_inches


def _find_standing_frame(
    landmarks: list[FrameLandmarks | None],
    takeoff_idx: int,
) -> FrameLandmarks | None:
    """Find a frame where the athlete is standing upright for calibration.

    Searches backwards from takeoff to find a frame with detected landmarks.
    Prefers frames early in the clip (before the jump motion).
    """
    search_start = max(0, takeoff_idx - 20)
    for i in range(search_start, takeoff_idx):
        if landmarks[i] is not None:
            return landmarks[i]
    return None


def compute_force_multiplier(
    vertical_inches: float,
    ground_contact_ms: float,
    user_weight_lbs: float,
) -> float:
    """Estimate peak force as a multiplier of body weight.

    Uses impulse-momentum theorem: average force during ground contact
    must produce the takeoff velocity needed for the measured jump height.
    """
    if vertical_inches <= 0 or ground_contact_ms <= 0 or user_weight_lbs <= 0:
        return 0.0

    mass_kg = user_weight_lbs * 0.453592
    jump_height_m = vertical_inches / INCHES_PER_METER
    takeoff_velocity = math.sqrt(2 * GRAVITY_MPS2 * jump_height_m)
    ground_contact_s = ground_contact_ms / 1000.0

    # Average force = mass * (delta_v / delta_t + g)
    # The +g accounts for supporting body weight during ground contact
    avg_force = mass_kg * (takeoff_velocity / ground_contact_s + GRAVITY_MPS2)
    body_weight_n = mass_kg * GRAVITY_MPS2

    return round(avg_force / body_weight_n, 2)
