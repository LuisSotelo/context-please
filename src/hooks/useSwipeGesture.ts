
import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

import {
  Animated,
  PanResponder,
  useWindowDimensions,
} from 'react-native';

import {
  SWIPE_CONFIG,
} from '../constants/swipe.constants';

import type {
  SwipeDirection,
} from '../constants/swipe.constants';

type UseSwipeGestureOptions = {

  disabled: boolean;

  canSwipeRight: boolean;

  onSwipeLeft: () => Promise<void>;

  onSwipeRight: () => Promise<void>;
};

export function useSwipeGesture(
  options: UseSwipeGestureOptions
) {

  const { width } = useWindowDimensions();

  const [position] = useState(() =>
    new Animated.ValueXY({
      x: 0,
      y: 0,
    })
  );

  const [animating, setAnimating] =
    useState(false);

  const locked = useRef(false);
  const mounted = useRef(true);

  // Keep gesture callbacks up to date.
  const latest = useRef(options);
  const widthRef = useRef(width);

  useEffect(() => {

    latest.current = options;
    widthRef.current = width;

  }, [options, width]);

  // Stop animations when the card unmounts.
  useEffect(() => {

    mounted.current = true;

    return () => {

      mounted.current = false;
      position.stopAnimation();

    };

  }, [position]);

  const controls = useMemo(() => {

    function unlock() {

      locked.current = false;

      if (mounted.current) {
        setAnimating(false);
      }
    }

    // ========================================
    // Reset the card to its original position
    // ========================================

    function resetPosition() {

      if (!mounted.current) return;

      locked.current = true;
      setAnimating(true);

      Animated.spring(position, {

        toValue: {
          x: 0,
          y: 0,
        },

        tension:
          SWIPE_CONFIG.SPRING_TENSION,

        friction:
          SWIPE_CONFIG.SPRING_FRICTION,

        useNativeDriver: false,

      }).start(() => {

        unlock();

      });
    }

    // ========================================
    // Animate the card out of the screen
    // ========================================

    function swipe(
      direction: SwipeDirection
    ) {

      if (
        locked.current ||
        latest.current.disabled ||
        !mounted.current
      ) {
        return;
      }

      // Prevent accepting when the inbox is full.
      if (
        direction === 'right' &&
        !latest.current.canSwipeRight
      ) {

        resetPosition();

        return;
      }

      locked.current = true;
      setAnimating(true);

      const distance =
        widthRef.current *
        SWIPE_CONFIG.EXIT_DISTANCE_RATIO;

      const targetX =
        direction === 'right'
          ? distance
          : -distance;

      Animated.timing(position, {

        toValue: {
          x: targetX,
          y: 0,
        },

        duration:
          SWIPE_CONFIG.EXIT_DURATION,

        useNativeDriver: false,

      }).start(({ finished }) => {

        if (!mounted.current) return;

        if (!finished) {

          resetPosition();

          return;
        }

        // Persist the decision only after animation.
        async function completeSwipe() {

          try {

            const action =
              direction === 'right'
                ? latest.current.onSwipeRight
                : latest.current.onSwipeLeft;

            await action();

          } catch (error) {

            console.error(
              'Swipe decision failed:',
              error
            );

          } finally {

            // If the card remains mounted, the
            // decision may have failed or been rejected.
            if (mounted.current) {

              position.setValue({
                x: 0,
                y: 0,
              });

              unlock();
            }
          }
        }

        void completeSwipe();
      });
    }

    // ========================================
    // Configure touch gestures
    // ========================================

    // Gesture callbacks access refs only during touch events.
    // eslint-disable-next-line react-hooks/refs
    const responder = PanResponder.create({

      onStartShouldSetPanResponder:
        () => false,

      onMoveShouldSetPanResponder:
        (_, gesture) => {

          if (
            locked.current ||
            latest.current.disabled
          ) {
            return false;
          }

          const horizontal =
            Math.abs(gesture.dx);

          const vertical =
            Math.abs(gesture.dy);

          return (

            gesture.numberActiveTouches === 1 &&

            horizontal >
              SWIPE_CONFIG.ACTIVATION_DISTANCE &&

            horizontal >
              vertical *
              SWIPE_CONFIG.DIRECTION_RATIO

          );
        },

      onPanResponderMove:
        (_, gesture) => {

          if (locked.current) return;

          position.setValue({

            x: gesture.dx,

            y: gesture.dy * 0.15,

          });
        },

      onPanResponderRelease:
        (_, gesture) => {

          const threshold =
            widthRef.current *
            SWIPE_CONFIG.THRESHOLD_RATIO;

          if (latest.current.disabled) {

            resetPosition();

            return;
          }

          if (
            gesture.dx >= threshold &&
            latest.current.canSwipeRight
          ) {

            swipe('right');

          } else if (
            gesture.dx <= -threshold
          ) {

            swipe('left');

          } else {

            resetPosition();
          }
        },

      onPanResponderTerminationRequest:
        () => true,

      onPanResponderTerminate:
        () => {

          if (!locked.current) {
            resetPosition();
          }
        },

    });

    return {
      responder,
      swipe,
    };

  }, [position]);

  // ========================================
  // Animated styles
  // ========================================

  const rotation = position.x.interpolate({

    inputRange: [
      -width / 2,
      0,
      width / 2,
    ],

    outputRange: [
      `-${SWIPE_CONFIG.ROTATION}deg`,
      '0deg',
      `${SWIPE_CONFIG.ROTATION}deg`,
    ],

    extrapolate: 'clamp',
  });

  const acceptOpacity =
    position.x.interpolate({

      inputRange: [
        0,
        width * SWIPE_CONFIG.THRESHOLD_RATIO,
      ],

      outputRange: [0, 1],

      extrapolate: 'clamp',
    });

  const dismissOpacity =
    position.x.interpolate({

      inputRange: [
        -width * SWIPE_CONFIG.THRESHOLD_RATIO,
        0,
      ],

      outputRange: [1, 0],

      extrapolate: 'clamp',
    });

  const animatedStyle = {

    transform: [

      ...position.getTranslateTransform(),

      { rotate: rotation },

    ],
  };

  return {

    panHandlers:
      controls.responder.panHandlers,

    animatedStyle,

    acceptOpacity,

    dismissOpacity,

    animating,

    swipeLeft: () =>
      controls.swipe('left'),

    swipeRight: () =>
      controls.swipe('right'),

  };
}
