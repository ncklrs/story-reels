/**
 * Timeline Controls Component
 * Zoom, snap-to-grid, undo/redo controls
 */

'use client';

import React from 'react';
import { useTimeline } from '@/contexts/TimelineContext';

export default function TimelineControls() {
  const {
    state,
    zoomIn,
    zoomOut,
    toggleSnapToGrid,
    undo,
    redo,
    canUndo,
    canRedo,
    hasUnsavedChanges,
    lastSavedAt,
  } = useTimeline();

  return (
    <div className="flex items-center justify-between px-4 py-2 bg-gray-800 border-b border-gray-700">
      {/* Left: Undo/Redo */}
      <div className="flex items-center gap-2">
        <button
          onClick={undo}
          disabled={!canUndo}
          className="p-2 rounded hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
          title="Undo (Ctrl+Z)"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
          </svg>
        </button>

        <button
          onClick={redo}
          disabled={!canRedo}
          className="p-2 rounded hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
          title="Redo (Ctrl+Shift+Z)"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 10H11a8 8 0 00-8 8v2m18-10l-6 6m6-6l-6-6" />
          </svg>
        </button>

        <div className="h-6 w-px bg-gray-700 mx-2" />

        {/* Save status */}
        <div className="text-xs text-gray-400">
          {hasUnsavedChanges ? (
            <span className="text-yellow-400">Unsaved changes...</span>
          ) : lastSavedAt ? (
            <span>Saved {formatRelativeTime(lastSavedAt)}</span>
          ) : (
            <span>No changes</span>
          )}
        </div>
      </div>

      {/* Center: Zoom Controls */}
      <div className="flex items-center gap-3">
        <button
          onClick={zoomOut}
          className="p-2 rounded hover:bg-gray-700 transition"
          title="Zoom Out"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM13 10H7" />
          </svg>
        </button>

        <div className="text-sm text-gray-300 min-w-[60px] text-center">
          {Math.round(state.zoomLevel * 100)}%
        </div>

        <button
          onClick={zoomIn}
          className="p-2 rounded hover:bg-gray-700 transition"
          title="Zoom In"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0zM10 7v3m0 0v3m0-3h3m-3 0H7" />
          </svg>
        </button>

        <div className="h-6 w-px bg-gray-700 mx-2" />

        {/* Snap to Grid */}
        <button
          onClick={toggleSnapToGrid}
          className={`px-3 py-1.5 rounded text-sm transition ${
            state.snapToGrid
              ? 'bg-blue-600 text-white'
              : 'bg-gray-700 text-gray-300 hover:bg-gray-600'
          }`}
          title="Snap to Grid"
        >
          <div className="flex items-center gap-2">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1V5zM14 5a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1V5zM4 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1H5a1 1 0 01-1-1v-4zM14 15a1 1 0 011-1h4a1 1 0 011 1v4a1 1 0 01-1 1h-4a1 1 0 01-1-1v-4z" />
            </svg>
            <span>Snap</span>
          </div>
        </button>
      </div>

      {/* Right: Timeline Info */}
      <div className="flex items-center gap-4 text-sm text-gray-400">
        <div>
          Duration: <span className="text-gray-200">{formatDuration(state.totalDuration)}</span>
        </div>
        <div>
          Scenes: <span className="text-gray-200">{state.scenes.length}</span>
        </div>
        <div>
          Overlays: <span className="text-gray-200">{state.overlays.length}</span>
        </div>
      </div>
    </div>
  );
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatRelativeTime(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 5) return 'just now';
  if (seconds < 60) return `${seconds}s ago`;

  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;

  const hours = Math.floor(minutes / 60);
  return `${hours}h ago`;
}
