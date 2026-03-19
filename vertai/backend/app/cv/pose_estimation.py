"""RTMPose wrapper for skeletal landmark extraction.

Uses rtmlib (lightweight RTMPose inference) with ONNX Runtime backend.
More accurate and faster than MediaPipe for athletic movement analysis.
"""

from dataclasses import dataclass
import numpy as np
from rtmlib import Body, PoseTracker
from app.cv.constants import (
    LEFT_HIP, RIGHT_HIP, LEFT_KNEE, RIGHT_KNEE,
    LEFT_ANKLE, RIGHT_ANKLE, LEFT_SHOULDER, RIGHT_SHOULDER,
    LEFT_ELBOW, RIGHT_ELBOW, LEFT_WRIST, RIGHT_WRIST, NOSE,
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
    foot: Point      # averaged L/R (synthesized from ankle + shin direction)


def estimate_poses(frames: list[np.ndarray]) -> list[FrameLandmarks | None]:
    """Run RTMPose on a list of frames.

    Returns one FrameLandmarks per frame (or None if no pose detected).
    Uses RTMDet for person detection and RTMPose-m for pose estimation.
    """
    pose_tracker = PoseTracker(
        Body,
        mode='performance',
        det_frequency=7,
        backend='onnxruntime',
        device='cpu',
    )

    results: list[FrameLandmarks | None] = []

    for frame in frames:
        keypoints, scores = pose_tracker(frame)

        if len(keypoints) == 0:
            results.append(None)
            continue

        # Select the primary person (highest average confidence)
        person_idx = _select_primary_person(scores)
        kps = keypoints[person_idx]   # shape: (17, 2)
        scr = scores[person_idx]      # shape: (17,)

        # Reject low-confidence detections (e.g. blank/noisy frames)
        if scr.mean() < 0.3:
            results.append(None)
            continue

        # Normalize pixel coordinates to 0-1 range
        h, w = frame.shape[:2]
        kps_norm = kps.copy().astype(float)
        kps_norm[:, 0] /= w
        kps_norm[:, 1] /= h

        results.append(_extract_averaged_landmarks(kps_norm, scr))

    return results


def _select_primary_person(scores: np.ndarray) -> int:
    """Select the person with the highest average keypoint confidence."""
    if len(scores) == 1:
        return 0
    avg_scores = scores.mean(axis=1)
    return int(np.argmax(avg_scores))


def _extract_averaged_landmarks(
    kps: np.ndarray, scores: np.ndarray
) -> FrameLandmarks:
    """Average left and right side landmarks into bilateral midpoints."""
    ankle = _avg(kps, scores, LEFT_ANKLE, RIGHT_ANKLE)
    knee = _avg(kps, scores, LEFT_KNEE, RIGHT_KNEE)

    # Synthesize foot point (COCO 17 has no foot keypoints)
    foot_left = _synthesize_foot(kps[LEFT_ANKLE], kps[LEFT_KNEE])
    foot_right = _synthesize_foot(kps[RIGHT_ANKLE], kps[RIGHT_KNEE])
    foot = Point(
        x=float((foot_left[0] + foot_right[0]) / 2),
        y=float((foot_left[1] + foot_right[1]) / 2),
        visibility=float(min(scores[LEFT_ANKLE], scores[RIGHT_ANKLE])),
    )

    return FrameLandmarks(
        nose=_point(kps, scores, NOSE),
        shoulder=_avg(kps, scores, LEFT_SHOULDER, RIGHT_SHOULDER),
        elbow=_avg(kps, scores, LEFT_ELBOW, RIGHT_ELBOW),
        wrist=_avg(kps, scores, LEFT_WRIST, RIGHT_WRIST),
        hip=_avg(kps, scores, LEFT_HIP, RIGHT_HIP),
        knee=knee,
        ankle=ankle,
        foot=foot,
    )


def _synthesize_foot(ankle: np.ndarray, knee: np.ndarray) -> np.ndarray:
    """Create a synthetic foot point below the ankle.

    Places the foot point at the ankle's X coordinate, offset downward
    by 15% of the knee-to-ankle distance (approximating toe position).
    """
    shin_length = abs(ankle[1] - knee[1])
    foot_offset = shin_length * 0.15
    return np.array([ankle[0], ankle[1] + foot_offset])


def _point(kps: np.ndarray, scores: np.ndarray, idx: int) -> Point:
    """Extract a single landmark as a Point."""
    return Point(
        x=float(kps[idx, 0]),
        y=float(kps[idx, 1]),
        visibility=float(scores[idx]),
    )


def _avg(
    kps: np.ndarray, scores: np.ndarray, left_idx: int, right_idx: int
) -> Point:
    """Average two bilateral landmarks."""
    return Point(
        x=float((kps[left_idx, 0] + kps[right_idx, 0]) / 2),
        y=float((kps[left_idx, 1] + kps[right_idx, 1]) / 2),
        visibility=float(min(scores[left_idx], scores[right_idx])),
    )
