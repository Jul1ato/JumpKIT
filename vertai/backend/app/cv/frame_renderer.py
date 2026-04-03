"""Render annotated key frames with skeleton overlay and angle arcs."""

import base64
import math
import cv2
import numpy as np
from app.cv.pose_estimation import FrameLandmarks, Point

# Colors (BGR)
CYAN = (255, 255, 0)
WHITE = (255, 255, 255)
BLACK = (0, 0, 0)
ORANGE = (0, 140, 255)

# Skeleton connections: pairs of FrameLandmarks attribute names
SKELETON_CONNECTIONS = [
    ("nose", "shoulder"),
    ("shoulder", "elbow"),
    ("elbow", "wrist"),
    ("shoulder", "hip"),
    ("hip", "knee"),
    ("knee", "ankle"),
    ("ankle", "foot"),
]

# Which angles to draw per phase
PHASE_ANGLES = {
    "takeoff": [
        ("knee_angle", "hip", "knee", "ankle"),
        ("hip_angle", "shoulder", "hip", "knee"),
    ],
    "peak": [
        ("shoulder_angle", "elbow", "shoulder", "hip"),
    ],
    "landing": [
        ("knee_angle", "hip", "knee", "ankle"),
        ("hip_angle", "shoulder", "hip", "knee"),
    ],
}


def render_annotated_frame(
    frame: np.ndarray,
    landmarks: FrameLandmarks,
    phase: str,
    angles: dict[str, float] | None = None,
    max_width: int = 480,
) -> str:
    """Render skeleton + angle arcs on a frame, return base64 JPEG data URI."""
    img = frame.copy()
    h, w = img.shape[:2]

    # Draw skeleton
    _draw_skeleton(img, landmarks, h, w)

    # Draw angle arcs for this phase
    if angles:
        for angle_cfg in PHASE_ANGLES.get(phase, []):
            angle_key, pt_a_name, pt_b_name, pt_c_name = angle_cfg
            if angle_key in angles:
                pt_a = _to_pixel(getattr(landmarks, pt_a_name), h, w)
                pt_b = _to_pixel(getattr(landmarks, pt_b_name), h, w)
                pt_c = _to_pixel(getattr(landmarks, pt_c_name), h, w)
                _draw_angle_arc(img, pt_b, pt_a, pt_c, angles[angle_key], ORANGE)

    # Phase label
    _draw_text_with_shadow(img, phase.upper(), (15, 35),
                           scale=0.9, thickness=2, color=WHITE)

    # Resize
    if w > max_width:
        scale = max_width / w
        img = cv2.resize(img, (max_width, int(h * scale)),
                         interpolation=cv2.INTER_AREA)

    # Encode to base64 JPEG
    _, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 75])
    b64 = base64.b64encode(buf).decode("ascii")
    return f"data:image/jpeg;base64,{b64}"


def _to_pixel(point: Point, h: int, w: int) -> tuple[int, int]:
    """Convert normalized 0-1 coordinates to pixel coordinates."""
    return (int(point.x * w), int(point.y * h))


def _draw_skeleton(
    img: np.ndarray, landmarks: FrameLandmarks, h: int, w: int
) -> None:
    """Draw skeleton lines and keypoint circles on the image."""
    points: dict[str, tuple[int, int]] = {}
    for name in ("nose", "shoulder", "elbow", "wrist", "hip", "knee", "ankle", "foot"):
        pt = getattr(landmarks, name)
        points[name] = _to_pixel(pt, h, w)

    # Draw lines
    for start_name, end_name in SKELETON_CONNECTIONS:
        cv2.line(img, points[start_name], points[end_name], CYAN, 3, cv2.LINE_AA)

    # Draw keypoint circles
    for name, px in points.items():
        cv2.circle(img, px, 6, WHITE, -1, cv2.LINE_AA)
        cv2.circle(img, px, 6, CYAN, 2, cv2.LINE_AA)


def _draw_angle_arc(
    img: np.ndarray,
    center: tuple[int, int],
    point_a: tuple[int, int],
    point_c: tuple[int, int],
    angle_value: float,
    color: tuple[int, int, int],
) -> None:
    """Draw an angle arc and label at a joint."""
    # Compute angles of each segment relative to positive X-axis
    angle_a = math.degrees(math.atan2(point_a[1] - center[1], point_a[0] - center[0]))
    angle_c = math.degrees(math.atan2(point_c[1] - center[1], point_c[0] - center[0]))

    # Ensure we draw the smaller arc
    start = min(angle_a, angle_c)
    end = max(angle_a, angle_c)
    if end - start > 180:
        start, end = end, start + 360

    arc_radius = 30
    cv2.ellipse(img, center, (arc_radius, arc_radius),
                0, start, end, color, 2, cv2.LINE_AA)

    # Place label along angle bisector
    bisector = math.radians((start + end) / 2)
    label_x = int(center[0] + (arc_radius + 15) * math.cos(bisector))
    label_y = int(center[1] + (arc_radius + 15) * math.sin(bisector))

    label = f"{angle_value:.0f}\xb0"
    _draw_text_with_shadow(img, label, (label_x, label_y),
                           scale=0.5, thickness=1, color=WHITE)


def _draw_text_with_shadow(
    img: np.ndarray,
    text: str,
    pos: tuple[int, int],
    scale: float = 0.6,
    thickness: int = 1,
    color: tuple[int, int, int] = WHITE,
) -> None:
    """Draw text with a black shadow for readability on any background."""
    font = cv2.FONT_HERSHEY_SIMPLEX
    cv2.putText(img, text, (pos[0] + 1, pos[1] + 1), font,
                scale, BLACK, thickness + 1, cv2.LINE_AA)
    cv2.putText(img, text, pos, font, scale, color, thickness, cv2.LINE_AA)
