import React from 'react';
import { AbsoluteFill, Sequence, Audio, interpolate, useCurrentFrame } from 'remotion';
import { SceneLayer } from '../components/SceneLayer';
import { TextOverlay } from '../components/TextOverlay';
import type { ProductVideoProps, SceneConfig } from '../types';

export const ProductVideoComposition: React.FC<ProductVideoProps> = ({
  scenes = [],
  overlays = [],
  audio,
}) => {
  const frame = useCurrentFrame();
  // Calculate start frame for each scene
  let currentFrame = 0;
  const sceneSequences = scenes.map((scene: SceneConfig, index: number) => {
    const startFrame = currentFrame;
    currentFrame += scene.durationInFrames;

    return {
      scene,
      startFrame,
      index,
    };
  });

  // Calculate audio volume with fade in/out
  const totalDuration = currentFrame;
  let audioVolume = audio?.volume || 1;

  if (audio) {
    const fadeInFrames = audio.fadeIn || 0;
    const fadeOutFrames = audio.fadeOut || 0;

    // Fade in
    if (frame < fadeInFrames) {
      audioVolume *= interpolate(frame, [0, fadeInFrames], [0, 1], {
        extrapolateLeft: 'clamp',
        extrapolateRight: 'clamp',
      });
    }

    // Fade out
    if (fadeOutFrames > 0) {
      const totalFrames = scenes.reduce((sum, s) => sum + s.durationInFrames, 0);
      if (frame > totalFrames - fadeOutFrames) {
        audioVolume *= interpolate(frame, [totalFrames - fadeOutFrames, totalFrames], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
      }
    }
  }

  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      {/* Scene layers */}
      {sceneSequences.map(({ scene, startFrame, index }) => (
        <Sequence
          key={index}
          from={startFrame}
          durationInFrames={scene.durationInFrames}
        >
          <SceneLayer
            videoUrl={scene.videoUrl}
            durationInFrames={scene.durationInFrames}
            transition={scene.transition}
          />
        </Sequence>
      ))}

      {/* Text overlays */}
      {overlays.map((overlay) => (
        <TextOverlay
          key={overlay.id}
          text={overlay.text}
          position={overlay.position}
          customPosition={overlay.customPosition}
          style={overlay.style}
          animation={overlay.animation}
          animationDuration={overlay.animationDuration}
          background={overlay.background}
          startFrame={overlay.startFrame}
          durationInFrames={overlay.durationInFrames}
        />
      ))}

      {/* Background audio */}
      {audio?.url && <Audio src={audio.url} volume={audioVolume} />}
    </AbsoluteFill>
  );
};

// Helper function to calculate total duration
export const calculateTotalDuration = (scenes: SceneConfig[]): number => {
  return scenes.reduce((total, scene) => total + scene.durationInFrames, 0);
};
