export type TransitionType = 'none' | 'crossfade' | 'wipe-left' | 'wipe-right' | 'slide-up' | 'slide-down' | 'zoom';

export interface SceneConfig {
  videoUrl: string;
  durationInFrames: number;
  transition?: {
    type: TransitionType;
    durationInFrames?: number; // default 15 frames (0.5s at 30fps)
  };
}

export interface AudioConfig {
  url?: string;
  volume?: number; // 0-1
  fadeIn?: number; // frames
  fadeOut?: number; // frames
}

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

export interface TextOverlayConfig {
  id: string;
  text: string;
  position: TextPosition;
  customPosition?: CustomPosition;
  style: TextStyle;
  animation: TextAnimation;
  animationDuration?: number; // frames
  background?: BackgroundBox;
  startFrame: number; // when overlay appears
  durationInFrames: number; // how long it stays
}

export interface ProductVideoProps {
  scenes?: SceneConfig[];
  transitions?: {
    type: TransitionType;
    durationInFrames?: number;
  };
  audio?: AudioConfig;
  overlays?: TextOverlayConfig[];
}
