import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame } from 'remotion';

export type TextPosition = 'top' | 'center' | 'bottom' | 'custom';
export type TextAnimation = 'none' | 'fade' | 'slide' | 'typewriter';

export interface TextStyle {
  fontFamily: string;
  fontSize: number;
  fontWeight: 'normal' | 'bold' | '100' | '200' | '300' | '400' | '500' | '600' | '700' | '800' | '900';
  color: string;
  textAlign: 'left' | 'center' | 'right';
  letterSpacing?: number;
  lineHeight?: number;
}

export interface BackgroundBox {
  enabled: boolean;
  color: string;
  opacity: number; // 0-1
  padding: number; // pixels
  borderRadius?: number; // pixels
}

export interface CustomPosition {
  x: number; // percentage 0-100
  y: number; // percentage 0-100
}

export interface TextOverlayProps {
  text: string;
  position: TextPosition;
  customPosition?: CustomPosition;
  style: TextStyle;
  animation: TextAnimation;
  animationDuration?: number; // frames
  background?: BackgroundBox;
  startFrame?: number; // when overlay appears
  durationInFrames?: number; // how long it stays
}

// Web-safe fonts
export const WEB_SAFE_FONTS = [
  'Arial',
  'Arial Black',
  'Courier New',
  'Georgia',
  'Impact',
  'Times New Roman',
  'Trebuchet MS',
  'Verdana',
  'Comic Sans MS',
  'Palatino',
  'Garamond',
  'Bookman',
  'Helvetica',
] as const;

export const TextOverlay: React.FC<TextOverlayProps> = ({
  text,
  position,
  customPosition,
  style,
  animation,
  animationDuration = 30, // Default 1 second at 30fps
  background,
  startFrame = 0,
  durationInFrames,
}) => {
  const frame = useCurrentFrame();
  const relativeFrame = frame - startFrame;

  // Don't render if before start or after duration
  if (relativeFrame < 0 || (durationInFrames && relativeFrame >= durationInFrames)) {
    return null;
  }

  // Calculate animation values
  let opacity = 1;
  let translateY = 0;
  let displayText = text;

  switch (animation) {
    case 'fade':
      // Fade in
      if (relativeFrame < animationDuration) {
        opacity = interpolate(relativeFrame, [0, animationDuration], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
      }
      // Fade out
      if (durationInFrames && relativeFrame > durationInFrames - animationDuration) {
        opacity = interpolate(
          relativeFrame,
          [durationInFrames - animationDuration, durationInFrames],
          [1, 0],
          {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          }
        );
      }
      break;

    case 'slide':
      // Slide in from bottom
      if (relativeFrame < animationDuration) {
        translateY = interpolate(relativeFrame, [0, animationDuration], [50, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        opacity = interpolate(relativeFrame, [0, animationDuration], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
      }
      break;

    case 'typewriter':
      // Reveal characters one by one
      if (relativeFrame < animationDuration) {
        const progress = interpolate(relativeFrame, [0, animationDuration], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const charCount = Math.floor(progress * text.length);
        displayText = text.substring(0, charCount);
      }
      break;

    case 'none':
    default:
      // No animation
      break;
  }

  // Calculate position
  let containerStyle: React.CSSProperties = {
    position: 'absolute',
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: style.textAlign,
    padding: '0 5%',
  };

  if (position === 'custom' && customPosition) {
    containerStyle = {
      position: 'absolute',
      left: `${customPosition.x}%`,
      top: `${customPosition.y}%`,
      transform: 'translate(-50%, -50%)',
    };
  } else {
    switch (position) {
      case 'top':
        containerStyle.top = '10%';
        break;
      case 'center':
        containerStyle.top = '50%';
        containerStyle.transform = 'translateY(-50%)';
        break;
      case 'bottom':
        containerStyle.bottom = '10%';
        break;
    }
  }

  // Text style
  const textStyle: React.CSSProperties = {
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    fontWeight: style.fontWeight,
    color: style.color,
    textAlign: style.textAlign,
    letterSpacing: style.letterSpacing,
    lineHeight: style.lineHeight,
    margin: 0,
    opacity,
    transform: `translateY(${translateY}px)`,
    transition: 'none',
  };

  // Background box style
  const boxStyle: React.CSSProperties = background?.enabled
    ? {
        backgroundColor: background.color,
        opacity: background.opacity,
        padding: background.padding,
        borderRadius: background.borderRadius || 0,
        display: 'inline-block',
      }
    : {};

  return (
    <AbsoluteFill style={{ pointerEvents: 'none' }}>
      <div style={containerStyle}>
        {background?.enabled ? (
          <div style={boxStyle}>
            <p style={textStyle}>{displayText}</p>
          </div>
        ) : (
          <p style={textStyle}>{displayText}</p>
        )}
      </div>
    </AbsoluteFill>
  );
};
