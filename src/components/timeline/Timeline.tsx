/**
 * Timeline Component
 * Main timeline editor with video, overlay, and audio tracks
 */

'use client';

import React, { useRef, useEffect, useState } from 'react';
import { useTimeline } from '@/contexts/TimelineContext';
import TimelineRuler from './TimelineRuler';
import VideoTrack from './VideoTrack';
import OverlayTrack from './OverlayTrack';
import AudioTrack from './AudioTrack';
import TimelineControls from './TimelineControls';

export default function Timeline() {
  const { state, setPlayheadPosition } = useTimeline();
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(0);

  // Calculate pixel width from zoom level and duration
  // zoomLevel: 1 = 100px per second
  const pixelsPerSecond = 100 * state.zoomLevel;
  const timelineWidth = Math.max(state.totalDuration * pixelsPerSecond, containerWidth);

  // Update container width on resize
  useEffect(() => {
    if (!containerRef.current) return;

    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.offsetWidth);
      }
    };

    updateWidth();
    window.addEventListener('resize', updateWidth);
    return () => window.removeEventListener('resize', updateWidth);
  }, []);

  // Handle playhead drag
  const handleTimelineClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!containerRef.current) return;

    const rect = containerRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left + containerRef.current.scrollLeft;
    const time = x / pixelsPerSecond;

    setPlayheadPosition(Math.max(0, Math.min(time, state.totalDuration)));
  };

  return (
    <div className="flex flex-col h-full bg-gray-900 text-white">
      {/* Timeline Controls */}
      <TimelineControls />

      {/* Timeline Tracks Container */}
      <div
        ref={containerRef}
        className="flex-1 overflow-x-auto overflow-y-auto relative"
        onClick={handleTimelineClick}
      >
        <div
          className="relative"
          style={{
            width: `${timelineWidth}px`,
            minHeight: '100%',
          }}
        >
          {/* Time Ruler */}
          <TimelineRuler
            totalDuration={state.totalDuration}
            pixelsPerSecond={pixelsPerSecond}
            width={timelineWidth}
          />

          {/* Playhead */}
          <Playhead
            position={state.playheadPosition}
            pixelsPerSecond={pixelsPerSecond}
            totalDuration={state.totalDuration}
          />

          {/* Tracks */}
          <div className="space-y-2 pt-12">
            {/* Video Track */}
            <div className="bg-gray-800 rounded">
              <div className="px-4 py-2 bg-gray-750 border-b border-gray-700">
                <h3 className="text-sm font-semibold text-gray-300">Video</h3>
              </div>
              <VideoTrack pixelsPerSecond={pixelsPerSecond} />
            </div>

            {/* Overlay Track */}
            <div className="bg-gray-800 rounded">
              <div className="px-4 py-2 bg-gray-750 border-b border-gray-700">
                <h3 className="text-sm font-semibold text-gray-300">Overlays</h3>
              </div>
              <OverlayTrack pixelsPerSecond={pixelsPerSecond} />
            </div>

            {/* Audio Track */}
            <div className="bg-gray-800 rounded">
              <div className="px-4 py-2 bg-gray-750 border-b border-gray-700">
                <h3 className="text-sm font-semibold text-gray-300">Audio</h3>
              </div>
              <AudioTrack pixelsPerSecond={pixelsPerSecond} totalDuration={state.totalDuration} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Playhead Component
 */
interface PlayheadProps {
  position: number;
  pixelsPerSecond: number;
  totalDuration: number;
}

function Playhead({ position, pixelsPerSecond, totalDuration }: PlayheadProps) {
  const left = position * pixelsPerSecond;

  return (
    <div
      className="absolute top-0 bottom-0 w-0.5 bg-red-500 z-50 pointer-events-none"
      style={{ left: `${left}px` }}
    >
      {/* Playhead handle */}
      <div className="absolute -top-1 left-1/2 -translate-x-1/2 w-3 h-3 bg-red-500 rounded-full pointer-events-auto cursor-ew-resize" />

      {/* Time indicator */}
      <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-red-500 text-white text-xs px-2 py-1 rounded whitespace-nowrap">
        {formatTime(position)}
      </div>
    </div>
  );
}

/**
 * Format time in seconds to MM:SS.ms
 */
function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
}
