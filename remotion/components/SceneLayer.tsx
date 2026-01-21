import React from 'react';
import { AbsoluteFill, Video, interpolate, useCurrentFrame } from 'remotion';
import type { TransitionType } from '../types';

export interface SceneLayerProps {
  videoUrl: string;
  durationInFrames: number;
  transition?: {
    type: TransitionType;
    durationInFrames?: number;
  };
}

const DEFAULT_TRANSITION_FRAMES = 15; // 0.5s at 30fps

export const SceneLayer: React.FC<SceneLayerProps> = ({
  videoUrl,
  durationInFrames,
  transition = { type: 'none' },
}) => {
  const frame = useCurrentFrame();
  const transitionDuration = transition.durationInFrames || DEFAULT_TRANSITION_FRAMES;

  // Calculate opacity based on transition type
  let opacity = 1;
  let transform = 'none';

  switch (transition.type) {
    case 'crossfade':
      // Fade in at start
      if (frame < transitionDuration) {
        opacity = interpolate(frame, [0, transitionDuration], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
      }
      // Fade out at end
      else if (frame > durationInFrames - transitionDuration) {
        opacity = interpolate(
          frame,
          [durationInFrames - transitionDuration, durationInFrames],
          [1, 0],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }
        );
      }
      break;

    case 'slide-up':
      // Slide in from bottom at start
      if (frame < transitionDuration) {
        const slideProgress = interpolate(frame, [0, transitionDuration], [100, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        transform = `translateY(${slideProgress}%)`;
      }
      // Slide out to top at end
      else if (frame > durationInFrames - transitionDuration) {
        const slideProgress = interpolate(
          frame,
          [durationInFrames - transitionDuration, durationInFrames],
          [0, -100],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }
        );
        transform = `translateY(${slideProgress}%)`;
      }
      break;

    case 'slide-down':
      // Slide in from top at start
      if (frame < transitionDuration) {
        const slideProgress = interpolate(frame, [0, transitionDuration], [-100, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        transform = `translateY(${slideProgress}%)`;
      }
      // Slide out to bottom at end
      else if (frame > durationInFrames - transitionDuration) {
        const slideProgress = interpolate(
          frame,
          [durationInFrames - transitionDuration, durationInFrames],
          [0, 100],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }
        );
        transform = `translateY(${slideProgress}%)`;
      }
      break;

    case 'zoom':
      // Zoom in at start
      if (frame < transitionDuration) {
        const zoomProgress = interpolate(frame, [0, transitionDuration], [0.5, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        transform = `scale(${zoomProgress})`;
        opacity = interpolate(frame, [0, transitionDuration], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
      }
      // Zoom out at end
      else if (frame > durationInFrames - transitionDuration) {
        const zoomProgress = interpolate(
          frame,
          [durationInFrames - transitionDuration, durationInFrames],
          [1, 1.5],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }
        );
        transform = `scale(${zoomProgress})`;
        opacity = interpolate(
          frame,
          [durationInFrames - transitionDuration, durationInFrames],
          [1, 0],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }
        );
      }
      break;

    case 'wipe-left':
      // Wipe in from right at start
      if (frame < transitionDuration) {
        const wipeProgress = interpolate(frame, [0, transitionDuration], [0, 100], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        return (
          <AbsoluteFill style={{ overflow: 'hidden' }}>
            <div
              style={{
                width: `${wipeProgress}%`,
                height: '100%',
                overflow: 'hidden',
                marginLeft: `${100 - wipeProgress}%`,
              }}
            >
              <Video
                src={videoUrl}
                style={{
                  width: '100vw',
                  height: '100%',
                  objectFit: 'cover',
                  marginLeft: `-${100 - wipeProgress}%`,
                }}
              />
            </div>
          </AbsoluteFill>
        );
      }
      // Wipe out to left at end
      else if (frame > durationInFrames - transitionDuration) {
        const wipeProgress = interpolate(
          frame,
          [durationInFrames - transitionDuration, durationInFrames],
          [100, 0],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }
        );
        return (
          <AbsoluteFill style={{ overflow: 'hidden' }}>
            <div
              style={{
                width: `${wipeProgress}%`,
                height: '100%',
                overflow: 'hidden',
              }}
            >
              <Video
                src={videoUrl}
                style={{
                  width: '100vw',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            </div>
          </AbsoluteFill>
        );
      }
      break;

    case 'wipe-right':
      // Wipe in from left at start
      if (frame < transitionDuration) {
        const wipeProgress = interpolate(frame, [0, transitionDuration], [0, 100], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        return (
          <AbsoluteFill style={{ overflow: 'hidden' }}>
            <div
              style={{
                width: `${wipeProgress}%`,
                height: '100%',
                overflow: 'hidden',
              }}
            >
              <Video
                src={videoUrl}
                style={{
                  width: '100vw',
                  height: '100%',
                  objectFit: 'cover',
                }}
              />
            </div>
          </AbsoluteFill>
        );
      }
      // Wipe out to right at end
      else if (frame > durationInFrames - transitionDuration) {
        const wipeProgress = interpolate(
          frame,
          [durationInFrames - transitionDuration, durationInFrames],
          [100, 0],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }
        );
        return (
          <AbsoluteFill style={{ overflow: 'hidden' }}>
            <div
              style={{
                width: `${wipeProgress}%`,
                height: '100%',
                overflow: 'hidden',
                marginLeft: `${100 - wipeProgress}%`,
              }}
            >
              <Video
                src={videoUrl}
                style={{
                  width: '100vw',
                  height: '100%',
                  objectFit: 'cover',
                  marginLeft: `-${100 - wipeProgress}%`,
                }}
              />
            </div>
          </AbsoluteFill>
        );
      }
      break;

    case 'none':
    default:
      // No transition
      break;
  }

  return (
    <AbsoluteFill style={{ opacity, transform }}>
      <Video
        src={videoUrl}
        style={{
          width: '100%',
          height: '100%',
          objectFit: 'cover',
        }}
      />
    </AbsoluteFill>
  );
};
