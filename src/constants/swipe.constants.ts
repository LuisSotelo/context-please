
export const SWIPE_CONFIG = {

  // Minimum horizontal movement to capture a gesture.
  ACTIVATION_DISTANCE: 12,

  // Horizontal movement relative to screen width.
  THRESHOLD_RATIO: 0.25,

  // Horizontal movement must dominate vertical movement.
  DIRECTION_RATIO: 1.4,

  // Maximum card rotation in degrees.
  ROTATION: 15,

  // Exit animation duration in milliseconds.
  EXIT_DURATION: 220,

  // Distance required to move the card off-screen.
  EXIT_DISTANCE_RATIO: 1.5,

  // Spring configuration.
  SPRING_TENSION: 55,
  SPRING_FRICTION: 8,

} as const;

export type SwipeDirection =
  | 'left'
  | 'right';
