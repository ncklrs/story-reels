/**
 * Timeline Ruler Component
 * Displays time markers and grid lines
 */

'use client';

import React from 'react';

interface TimelineRulerProps {
  totalDuration: number;
  pixelsPerSecond: number;
  width: number;
}

export default function TimelineRuler({ totalDuration, pixelsPerSecond, width }: TimelineRulerProps) {
  // Calculate appropriate interval based on zoom level
  const getInterval = (): number => {
    const pixelsPer10Seconds = pixelsPerSecond * 10;

    if (pixelsPer10Seconds < 50) return 60; // 1 minute
    if (pixelsPer10Seconds < 100) return 30; // 30 seconds
    if (pixelsPer10Seconds < 200) return 10; // 10 seconds
    if (pixelsPer10Seconds < 500) return 5; // 5 seconds
    return 1; // 1 second
  };

  const interval = getInterval();
  const markers: number[] = [];

  for (let time = 0; time <= totalDuration; time += interval) {
    markers.push(time);
  }

  // Add frame markers (30fps)
  const frameInterval = 1 / 30;
  const showFrames = pixelsPerSecond > 300; // Only show frame markers when zoomed in

  return (
    <div className="absolute top-0 left-0 right-0 h-12 bg-gray-800 border-b border-gray-700 z-40">
      {/* Second markers */}
      {markers.map((time) => {
        const left = time * pixelsPerSecond;
        const isMainMarker = time % (interval * 5) === 0;

        return (
          <div
            key={`marker-${time}`}
            className="absolute top-0 bottom-0"
            style={{ left: `${left}px` }}
          >
            {/* Marker line */}
            <div
              className={`w-px ${isMainMarker ? 'h-full bg-gray-500' : 'h-1/2 bg-gray-600'}`}
            />

            {/* Time label */}
            {isMainMarker && (
              <div className="absolute top-1 left-1 text-xs text-gray-400 whitespace-nowrap">
                {formatTime(time)}
              </div>
            )}
          </div>
        );
      })}

      {/* Frame markers (when zoomed in) */}
      {showFrames && Array.from({ length: Math.ceil(totalDuration / frameInterval) }).map((_, i) => {
        const time = i * frameInterval;
        const left = time * pixelsPerSecond;

        // Skip if it overlaps with second markers
        if (time % 1 === 0) return null;

        return (
          <div
            key={`frame-${i}`}
            className="absolute top-0 h-1/4 w-px bg-gray-700"
            style={{ left: `${left}px` }}
          />
        );
      })}
    </div>
  );
}

function formatTime(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);

  if (mins === 0) {
    return `${secs}s`;
  }

  return `${mins}:${secs.toString().padStart(2, '0')}`;
}
