/**
 * Video Track Component
 * Displays and manages scene clips on the video track
 */

'use client';

import React, { useState, useRef } from 'react';
import { useTimeline, TimelineScene } from '@/contexts/TimelineContext';

interface VideoTrackProps {
  pixelsPerSecond: number;
}

export default function VideoTrack({ pixelsPerSecond }: VideoTrackProps) {
  const { state, selectScene } = useTimeline();

  return (
    <div className="relative h-24 p-2">
      {state.scenes.map((scene) => (
        <SceneClip
          key={scene.id}
          scene={scene}
          pixelsPerSecond={pixelsPerSecond}
          isSelected={state.selectedSceneId === scene.id}
          onSelect={() => selectScene(scene.id)}
        />
      ))}
    </div>
  );
}

interface SceneClipProps {
  scene: TimelineScene;
  pixelsPerSecond: number;
  isSelected: boolean;
  onSelect: () => void;
}

function SceneClip({ scene, pixelsPerSecond, isSelected, onSelect }: SceneClipProps) {
  const { moveScene, trimScene, splitScene, state } = useTimeline();
  const [isDragging, setIsDragging] = useState(false);
  const [isResizingLeft, setIsResizingLeft] = useState(false);
  const [isResizingRight, setIsResizingRight] = useState(false);
  const dragStartRef = useRef({ x: 0, startTime: 0, trimStart: 0, trimEnd: 0 });

  const left = scene.startTime * pixelsPerSecond;
  const width = scene.effectiveDuration * pixelsPerSecond;

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect();
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      startTime: scene.startTime,
      trimStart: scene.trimStart,
      trimEnd: scene.trimEnd,
    };
  };

  const handleResizeLeftMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect();
    setIsResizingLeft(true);
    dragStartRef.current = {
      x: e.clientX,
      startTime: scene.startTime,
      trimStart: scene.trimStart,
      trimEnd: scene.trimEnd,
    };
  };

  const handleResizeRightMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect();
    setIsResizingRight(true);
    dragStartRef.current = {
      x: e.clientX,
      startTime: scene.startTime,
      trimStart: scene.trimStart,
      trimEnd: scene.trimEnd,
    };
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (isDragging) {
      const deltaX = e.clientX - dragStartRef.current.x;
      const deltaTime = deltaX / pixelsPerSecond;
      const newStartTime = dragStartRef.current.startTime + deltaTime;

      // Find new position in scenes array
      const sceneIndex = state.scenes.findIndex((s) => s.id === scene.id);
      let newPosition = sceneIndex;

      for (let i = 0; i < state.scenes.length; i++) {
        if (i === sceneIndex) continue;
        const otherScene = state.scenes[i];
        if (newStartTime < otherScene.startTime + otherScene.effectiveDuration / 2) {
          newPosition = i;
          break;
        }
      }

      if (newPosition !== sceneIndex) {
        moveScene(scene.id, newPosition);
      }
    } else if (isResizingLeft) {
      const deltaX = e.clientX - dragStartRef.current.x;
      const deltaTime = deltaX / pixelsPerSecond;
      const newTrimStart = Math.max(0, Math.min(dragStartRef.current.trimStart + deltaTime, scene.duration - 0.1));

      trimScene(scene.id, newTrimStart, scene.trimEnd);
    } else if (isResizingRight) {
      const deltaX = e.clientX - dragStartRef.current.x;
      const deltaTime = deltaX / pixelsPerSecond;
      const newTrimEnd = Math.max(0, Math.min(dragStartRef.current.trimEnd - deltaTime, scene.duration - 0.1));

      trimScene(scene.id, scene.trimStart, newTrimEnd);
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsResizingLeft(false);
    setIsResizingRight(false);
  };

  React.useEffect(() => {
    if (isDragging || isResizingLeft || isResizingRight) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
      };
    }
  }, [isDragging, isResizingLeft, isResizingRight]);

  // Split clip at playhead
  const handleSplit = () => {
    if (state.playheadPosition > scene.startTime && state.playheadPosition < scene.startTime + scene.effectiveDuration) {
      splitScene(scene.id, state.playheadPosition);
    }
  };

  return (
    <div
      className={`absolute top-2 h-20 rounded cursor-move ${
        isSelected
          ? 'bg-blue-600 ring-2 ring-blue-400'
          : scene.status === 'completed'
          ? 'bg-green-600 hover:bg-green-500'
          : scene.status === 'processing'
          ? 'bg-yellow-600 hover:bg-yellow-500'
          : 'bg-gray-600 hover:bg-gray-500'
      } transition-colors`}
      style={{
        left: `${left}px`,
        width: `${width}px`,
      }}
      onMouseDown={handleMouseDown}
    >
      {/* Left resize handle */}
      <div
        className="absolute left-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white hover:bg-opacity-30"
        onMouseDown={handleResizeLeftMouseDown}
      />

      {/* Content */}
      <div className="px-2 py-1 h-full flex flex-col justify-between pointer-events-none">
        <div className="text-xs font-semibold text-white truncate">
          {scene.templateName || 'Scene'}
        </div>
        <div className="text-xs text-white text-opacity-80">
          {scene.effectiveDuration.toFixed(1)}s
        </div>
      </div>

      {/* Right resize handle */}
      <div
        className="absolute right-0 top-0 bottom-0 w-2 cursor-ew-resize hover:bg-white hover:bg-opacity-30"
        onMouseDown={handleResizeRightMouseDown}
      />

      {/* Split button (when selected and playhead is over) */}
      {isSelected &&
        state.playheadPosition > scene.startTime &&
        state.playheadPosition < scene.startTime + scene.effectiveDuration && (
        <button
          onClick={handleSplit}
          className="absolute top-1 right-1 p-1 bg-white bg-opacity-20 rounded hover:bg-opacity-30 transition"
          title="Split at playhead"
        >
          <svg className="w-3 h-3 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
        </button>
      )}
    </div>
  );
}
