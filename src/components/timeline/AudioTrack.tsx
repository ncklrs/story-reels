/**
 * Audio Track Component
 * Displays audio waveform visualization
 */

'use client';

import React from 'react';
import { useTimeline } from '@/contexts/TimelineContext';

interface AudioTrackProps {
  pixelsPerSecond: number;
  totalDuration: number;
}

export default function AudioTrack({ pixelsPerSecond, totalDuration }: AudioTrackProps) {
  const { state } = useTimeline();

  if (!state.audio?.url) {
    return (
      <div className="relative h-16 p-2 flex items-center justify-center">
        <div className="text-gray-500 text-sm">No audio track</div>
      </div>
    );
  }

  const width = totalDuration * pixelsPerSecond;

  return (
    <div className="relative h-16 p-2">
      <div
        className="h-full bg-gradient-to-r from-blue-900 to-blue-800 rounded flex items-center px-3"
        style={{ width: `${width}px` }}
      >
        {/* Audio waveform visualization (simplified) */}
        <div className="flex items-center gap-0.5 h-full w-full overflow-hidden">
          {Array.from({ length: Math.floor(totalDuration * 10) }).map((_, i) => {
            const height = 20 + Math.random() * 60;
            return (
              <div
                key={i}
                className="bg-blue-400 rounded-sm"
                style={{
                  width: '2px',
                  height: `${height}%`,
                  opacity: 0.6 + Math.random() * 0.4,
                }}
              />
            );
          })}
        </div>

        {/* Audio info */}
        <div className="absolute left-3 top-2 text-xs text-blue-200 bg-blue-900 bg-opacity-75 px-2 py-1 rounded">
          Audio Track ({state.audio.volume}% volume)
        </div>
      </div>
    </div>
  );
}
