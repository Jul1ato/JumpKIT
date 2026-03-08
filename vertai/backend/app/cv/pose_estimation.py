"""MediaPipe Pose wrapper for skeletal landmark extraction."""

from dataclasses import dataclass
import cv2
import numpy as np
import mediapipe as mp
from app.cv.constants import (
    LEFT_HIP, RIGHT_HIP, LEFT_KNEE, RIGHT_KNEE,
    LEFT_ANKLE, RIGHT_ANKLE, LEFT_SHOULDER, RIGHT_SHOULDER,
    LEFT_ELBOW, RIGHT_ELBOW, LEFT_WRIST, RIGHT_WRIST,
    LEFT_FOOT_INDEX, RIGHT_FOOT_INDEX, NOSE,
)


@dataclass
class Point:
    """A 2D landmark point with visibility score."""
    x: float
    y: float
    visibility: float


@dataclass
class FrameLandmarks:
    """Averaged bilateral landmarks for a single frame."""
    nose: Point
    shoulder: Point  # averaged L/R
    elbow: Point     # averaged L/R
    wrist: Point     # averaged L/R
    hip: Point       # averaged L/R
    knee: Point      # averaged L/R
    ankle: Point     # averaged L/R
    foot: Point      # averaged L/R


def estimate_poses(frames: list[np.ndarray]) -> list[FrameLandmarks | None]:
    """Run MediaPipe Pose on a list of frames.

    Returns one FrameLandmarks per frame (or None if no pose detected).
    Uses video mode for temporal smoothing across frames.
    """
    results: list[FrameLandmarks | None] = []

    with mp.solutions.pose.Pose(
        static_image_mode=False,
        model_complexity=2,
        min_detection_confidence=0.5,
        min_tracking_confidence=0.5,
    ) as pose:
        for frame in frames:
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            result = pose.process(rgb)

            if result.pose_landmarks is None:
                results.append(None)
                continue

            lm = result.pose_landmarks.landmark
            results.append(_extract_averaged_landmarks(lm))

    return results


def _extract_averaged_landmarks(lm) -> FrameLandmarks:
    """Average left and right side landmarks into bilateral midpoints."""
    return FrameLandmarks(
        nose=_point(lm, NOSE),
        shoulder=_avg(lm, LEFT_SHOULDER, RIGHT_SHOULDER),
        elbow=_avg(lm, LEFT_ELBOW, RIGHT_ELBOW),
        wrist=_avg(lm, LEFT_WRIST, RIGHT_WRIST),
        hip=_avg(lm, LEFT_HIP, RIGHT_HIP),
        knee=_avg(lm, LEFT_KNEE, RIGHT_KNEE),
        ankle=_avg(lm, LEFT_ANKLE, RIGHT_ANKLE),
        foot=_avg(lm, LEFT_FOOT_INDEX, RIGHT_FOOT_INDEX),
    )


def _point(lm, idx: int) -> Point:
    """Extract a single landmark as a Point."""
    return Point(x=lm[idx].x, y=lm[idx].y, visibility=lm[idx].visibility)


def _avg(lm, left_idx: int, right_idx: int) -> Point:
    """Average two bilateral landmarks."""
    l, r = lm[left_idx], lm[right_idx]
    return Point(
        x=(l.x + r.x) / 2,
        y=(l.y + r.y) / 2,
        visibility=min(l.visibility, r.visibility),
    )
