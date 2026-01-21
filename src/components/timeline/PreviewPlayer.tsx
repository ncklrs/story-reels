/**
 * Preview Player Component
 * Frame-accurate preview using Remotion Player
 */

'use client';

import React, { useCallback, useState } from 'react';
import { Player, PlayerRef } from '@remotion/player';
import { useTimeline } from '@/contexts/TimelineContext';
import { ProductVideoComposition } from '@/remotion/compositions/ProductVideo';
import { SceneConfig, TextOverlayConfig, AudioConfig } from '@/remotion/types';

const FPS = 30;

export default function PreviewPlayer() {
  const { state, setPlayheadPosition } = useTimeline();
  const [playerRef, setPlayerRef] = useState<PlayerRef | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const containerRef = React.useRef<HTMLDivElement>(null);

  // Convert timeline state to Remotion composition props
  const compositionProps = React.useMemo(() => {
    const scenes: SceneConfig[] = state.scenes
      .filter((scene) => scene.videoUrl) // Only include scenes with videos
      .map((scene) => ({
        videoUrl: scene.videoUrl!,
        durationInFrames: Math.floor(scene.effectiveDuration * FPS),
        transition: scene.transition
          ? {
              type: scene.transition.type,
              durationInFrames: Math.floor(scene.transition.durationSeconds * FPS),
            }
          : undefined,
      }));

    const overlays: TextOverlayConfig[] = state.overlays.map((overlay) => ({
      id: overlay.id,
      text: overlay.text,
      position: overlay.position,
      customPosition: overlay.customPosition,
      style: overlay.style,
      animation: overlay.animation,
      animationDuration: overlay.animationDuration ? Math.floor(overlay.animationDuration * FPS) : undefined,
      background: overlay.background,
      startFrame: Math.floor(overlay.startTime * FPS),
      durationInFrames: Math.floor((overlay.endTime - overlay.startTime) * FPS),
    }));

    const audio: AudioConfig | undefined = state.audio?.url
      ? {
          url: state.audio.url,
          volume: state.audio.volume / 100, // Convert 0-100 to 0-1
          fadeIn: state.audio.fadeIn ? Math.floor(state.audio.fadeIn * FPS) : undefined,
          fadeOut: state.audio.fadeOut ? Math.floor(state.audio.fadeOut * FPS) : undefined,
        }
      : undefined;

    return {
      scenes,
      overlays,
      audio,
    };
  }, [state.scenes, state.overlays, state.audio]);

  const durationInFrames = React.useMemo(() => {
    return Math.floor(state.totalDuration * FPS);
  }, [state.totalDuration]);

  // Update playhead position based on player frame
  React.useEffect(() => {
    if (!playerRef) return;

    const interval = setInterval(() => {
      const frame = playerRef.getCurrentFrame();
      const time = frame / FPS;
      setPlayheadPosition(time);
    }, 100); // Update 10 times per second

    return () => clearInterval(interval);
  }, [playerRef, setPlayheadPosition]);

  const handlePlayPause = () => {
    if (playerRef) {
      if (isPlaying) {
        playerRef.pause();
      } else {
        playerRef.play();
      }
      setIsPlaying(!isPlaying);
    }
  };

  const handleSeek = (frame: number) => {
    if (playerRef) {
      playerRef.seekTo(frame);
      setPlayheadPosition(frame / FPS);
    }
  };

  const toggleMute = () => {
    setIsMuted(!isMuted);
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;

    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  // Handle scrubbing
  const handleScrub = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = x / rect.width;
    const frame = Math.floor(percentage * durationInFrames);
    handleSeek(Math.max(0, Math.min(frame, durationInFrames)));
  };

  const currentFrame = Math.floor(state.playheadPosition * FPS);

  return (
    <div ref={containerRef} className="flex flex-col h-full bg-gray-950">
      {/* Player Container */}
      <div className="flex-1 flex items-center justify-center p-4">
        {state.scenes.filter((s) => s.videoUrl).length === 0 ? (
          <div className="text-center text-gray-400">
            <svg className="w-24 h-24 mx-auto mb-4 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <p className="text-lg">No video scenes available</p>
            <p className="text-sm text-gray-500 mt-2">Generate scenes to preview the composition</p>
          </div>
        ) : (
          <div className="w-full max-w-4xl">
            <Player
              ref={setPlayerRef}
              component={ProductVideoComposition}
              inputProps={compositionProps}
              durationInFrames={durationInFrames}
              fps={FPS}
              compositionWidth={1920}
              compositionHeight={1080}
              style={{
                width: '100%',
                aspectRatio: '16/9',
              }}
              controls={false}
              loop={false}
              autoPlay={false}
              spaceKeyToPlayOrPause={false}
              clickToPlay={false}
              doubleClickToFullscreen={false}
              showVolumeControls={false}
            />
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="bg-gray-900 border-t border-gray-800 p-4">
        <div className="max-w-4xl mx-auto space-y-3">
          {/* Scrub bar */}
          <div className="relative h-2 bg-gray-700 rounded-full cursor-pointer" onClick={handleScrub}>
            <div
              className="absolute top-0 left-0 h-full bg-blue-600 rounded-full"
              style={{ width: `${(currentFrame / durationInFrames) * 100}%` }}
            />
            <div
              className="absolute top-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-lg"
              style={{ left: `${(currentFrame / durationInFrames) * 100}%` }}
            />
          </div>

          {/* Control buttons */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              {/* Play/Pause */}
              <button
                onClick={handlePlayPause}
                className="p-2 bg-blue-600 rounded-full hover:bg-blue-700 transition"
                disabled={state.scenes.filter((s) => s.videoUrl).length === 0}
              >
                {isPlaying ? (
                  <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M6 4h4v16H6V4zm8 0h4v16h-4V4z" />
                  </svg>
                ) : (
                  <svg className="w-6 h-6 text-white" fill="currentColor" viewBox="0 0 24 24">
                    <path d="M8 5v14l11-7z" />
                  </svg>
                )}
              </button>

              {/* Time display */}
              <div className="text-sm text-gray-300">
                {formatTime(state.playheadPosition)} / {formatTime(state.totalDuration)}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Mute */}
              <button
                onClick={toggleMute}
                className="p-2 rounded hover:bg-gray-800 transition"
                title={isMuted ? 'Unmute' : 'Mute'}
              >
                {isMuted ? (
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" clipRule="evenodd" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2" />
                  </svg>
                ) : (
                  <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
                  </svg>
                )}
              </button>

              {/* Fullscreen */}
              <button
                onClick={toggleFullscreen}
                className="p-2 rounded hover:bg-gray-800 transition"
                title={isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              >
                <svg className="w-5 h-5 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  {isFullscreen ? (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  ) : (
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
                  )}
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${mins}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
}
