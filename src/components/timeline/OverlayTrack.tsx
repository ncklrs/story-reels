/**
 * Overlay Track Component
 * Displays and manages text overlay clips
 */

'use client';

import React, { useState, useRef } from 'react';
import { useTimeline } from '@/contexts/TimelineContext';
import { CampaignOverlay } from '@/lib/types';

interface OverlayTrackProps {
  pixelsPerSecond: number;
}

export default function OverlayTrack({ pixelsPerSecond }: OverlayTrackProps) {
  const { state, selectOverlay } = useTimeline();

  return (
    <div className="relative h-20 p-2 min-h-[5rem]">
      {state.overlays.length === 0 ? (
        <div className="flex items-center justify-center h-full text-gray-500 text-sm">
          No overlays yet
        </div>
      ) : (
        state.overlays.map((overlay, index) => (
          <OverlayClip
            key={overlay.id}
            overlay={overlay}
            pixelsPerSecond={pixelsPerSecond}
            isSelected={state.selectedOverlayId === overlay.id}
            onSelect={() => selectOverlay(overlay.id)}
            layer={index}
          />
        ))
      )}
    </div>
  );
}

interface OverlayClipProps {
  overlay: CampaignOverlay;
  pixelsPerSecond: number;
  isSelected: boolean;
  onSelect: () => void;
  layer: number;
}

function OverlayClip({ overlay, pixelsPerSecond, isSelected, onSelect, layer }: OverlayClipProps) {
  const { moveOverlay, resizeOverlay, updateOverlay } = useTimeline();
  const [isDragging, setIsDragging] = useState(false);
  const [isResizingLeft, setIsResizingLeft] = useState(false);
  const [isResizingRight, setIsResizingRight] = useState(false);
  const [showEditor, setShowEditor] = useState(false);
  const dragStartRef = useRef({ x: 0, startTime: 0, endTime: 0 });

  const left = overlay.startTime * pixelsPerSecond;
  const width = (overlay.endTime - overlay.startTime) * pixelsPerSecond;
  const top = 8 + (layer % 3) * 24; // Stack overlays with slight offset

  const handleMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect();
    setIsDragging(true);
    dragStartRef.current = {
      x: e.clientX,
      startTime: overlay.startTime,
      endTime: overlay.endTime,
    };
  };

  const handleResizeLeftMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect();
    setIsResizingLeft(true);
    dragStartRef.current = {
      x: e.clientX,
      startTime: overlay.startTime,
      endTime: overlay.endTime,
    };
  };

  const handleResizeRightMouseDown = (e: React.MouseEvent) => {
    e.stopPropagation();
    onSelect();
    setIsResizingRight(true);
    dragStartRef.current = {
      x: e.clientX,
      startTime: overlay.startTime,
      endTime: overlay.endTime,
    };
  };

  const handleMouseMove = (e: MouseEvent) => {
    if (isDragging) {
      const deltaX = e.clientX - dragStartRef.current.x;
      const deltaTime = deltaX / pixelsPerSecond;
      const newStartTime = Math.max(0, dragStartRef.current.startTime + deltaTime);

      moveOverlay(overlay.id, newStartTime);
    } else if (isResizingLeft) {
      const deltaX = e.clientX - dragStartRef.current.x;
      const deltaTime = deltaX / pixelsPerSecond;
      const newStartTime = Math.max(0, Math.min(dragStartRef.current.startTime + deltaTime, overlay.endTime - 0.1));

      resizeOverlay(overlay.id, newStartTime, overlay.endTime);
    } else if (isResizingRight) {
      const deltaX = e.clientX - dragStartRef.current.x;
      const deltaTime = deltaX / pixelsPerSecond;
      const newEndTime = Math.max(overlay.startTime + 0.1, dragStartRef.current.endTime + deltaTime);

      resizeOverlay(overlay.id, overlay.startTime, newEndTime);
    }
  };

  const handleMouseUp = () => {
    setIsDragging(false);
    setIsResizingLeft(false);
    setIsResizingRight(false);
  };

  const handleDoubleClick = () => {
    setShowEditor(true);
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

  return (
    <>
      <div
        className={`absolute h-6 rounded cursor-move ${
          isSelected
            ? 'bg-purple-600 ring-2 ring-purple-400'
            : 'bg-purple-700 hover:bg-purple-600'
        } transition-colors`}
        style={{
          left: `${left}px`,
          width: `${Math.max(width, 40)}px`,
          top: `${top}px`,
        }}
        onMouseDown={handleMouseDown}
        onDoubleClick={handleDoubleClick}
      >
        {/* Left resize handle */}
        <div
          className="absolute left-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-white hover:bg-opacity-30"
          onMouseDown={handleResizeLeftMouseDown}
        />

        {/* Content */}
        <div className="px-2 h-full flex items-center pointer-events-none">
          <div className="text-xs text-white truncate">
            {overlay.type === 'custom' ? overlay.text : overlay.type}
          </div>
        </div>

        {/* Right resize handle */}
        <div
          className="absolute right-0 top-0 bottom-0 w-1.5 cursor-ew-resize hover:bg-white hover:bg-opacity-30"
          onMouseDown={handleResizeRightMouseDown}
        />
      </div>

      {/* Overlay Editor Modal */}
      {showEditor && (
        <OverlayEditorModal
          overlay={overlay}
          onClose={() => setShowEditor(false)}
          onUpdate={(updates) => {
            updateOverlay(overlay.id, updates);
            setShowEditor(false);
          }}
        />
      )}
    </>
  );
}

interface OverlayEditorModalProps {
  overlay: CampaignOverlay;
  onClose: () => void;
  onUpdate: (updates: Partial<CampaignOverlay>) => void;
}

function OverlayEditorModal({ overlay, onClose, onUpdate }: OverlayEditorModalProps) {
  const [text, setText] = useState(overlay.text);
  const [fontSize, setFontSize] = useState(overlay.style.fontSize);
  const [color, setColor] = useState(overlay.style.color);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdate({
      text,
      style: {
        ...overlay.style,
        fontSize,
        color,
      },
    });
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[100]">
      <div className="bg-gray-800 rounded-lg p-6 max-w-md w-full">
        <h3 className="text-lg font-semibold text-white mb-4">Edit Overlay</h3>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm text-gray-300 mb-1">Text</label>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full px-3 py-2 bg-gray-700 text-white rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Font Size</label>
            <input
              type="number"
              value={fontSize}
              onChange={(e) => setFontSize(parseInt(e.target.value))}
              min="12"
              max="120"
              className="w-full px-3 py-2 bg-gray-700 text-white rounded border border-gray-600 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-sm text-gray-300 mb-1">Color</label>
            <input
              type="color"
              value={color}
              onChange={(e) => setColor(e.target.value)}
              className="w-full h-10 bg-gray-700 rounded border border-gray-600"
            />
          </div>

          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              className="flex-1 px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
            >
              Save
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 bg-gray-700 text-white rounded hover:bg-gray-600 transition"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
