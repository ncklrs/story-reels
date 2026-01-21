/**
 * Timeline Context
 * Central state management for timeline editor
 * Handles clips, overlays, audio, playhead, zoom, and undo/redo
 */

'use client';

import React, { createContext, useContext, useState, useCallback, useRef, useEffect } from 'react';
import { CampaignScene, CampaignOverlay, AudioConfiguration } from '@/lib/types';

// Timeline-specific types
export interface TimelineScene extends CampaignScene {
  startTime: number; // calculated position in seconds
  trimStart: number; // trim from start in seconds
  trimEnd: number; // trim from end in seconds
  effectiveDuration: number; // duration - trimStart - trimEnd
}

export interface TimelineState {
  campaignId: string;
  scenes: TimelineScene[];
  overlays: CampaignOverlay[];
  audio?: AudioConfiguration;
  playheadPosition: number; // in seconds
  zoomLevel: number; // 1 = 1 second per 100px
  snapToGrid: boolean;
  totalDuration: number; // in seconds
  selectedSceneId: string | null;
  selectedOverlayId: string | null;
}

export interface TimelineHistory {
  past: TimelineState[];
  present: TimelineState;
  future: TimelineState[];
}

interface TimelineContextValue {
  state: TimelineState;
  history: TimelineHistory;

  // Playhead
  setPlayheadPosition: (position: number) => void;

  // Zoom
  setZoomLevel: (level: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;

  // Grid
  toggleSnapToGrid: () => void;

  // Scene operations
  selectScene: (sceneId: string | null) => void;
  moveScene: (sceneId: string, newPosition: number) => void;
  trimScene: (sceneId: string, trimStart: number, trimEnd: number) => void;
  splitScene: (sceneId: string, splitTime: number) => void;
  deleteScene: (sceneId: string) => void;

  // Overlay operations
  selectOverlay: (overlayId: string | null) => void;
  moveOverlay: (overlayId: string, startTime: number) => void;
  resizeOverlay: (overlayId: string, startTime: number, endTime: number) => void;
  updateOverlay: (overlayId: string, updates: Partial<CampaignOverlay>) => void;
  deleteOverlay: (overlayId: string) => void;

  // Audio
  updateAudio: (audio: AudioConfiguration) => void;

  // Undo/Redo
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;

  // Save
  save: () => Promise<void>;
  hasUnsavedChanges: boolean;
  lastSavedAt: Date | null;
}

const TimelineContext = createContext<TimelineContextValue | null>(null);

export function useTimeline() {
  const context = useContext(TimelineContext);
  if (!context) {
    throw new Error('useTimeline must be used within TimelineProvider');
  }
  return context;
}

interface TimelineProviderProps {
  children: React.ReactNode;
  campaignId: string;
  initialScenes: CampaignScene[];
  initialOverlays?: CampaignOverlay[];
  initialAudio?: AudioConfiguration;
}

export function TimelineProvider({
  children,
  campaignId,
  initialScenes,
  initialOverlays = [],
  initialAudio,
}: TimelineProviderProps) {
  // Convert campaign scenes to timeline scenes
  const convertToTimelineScenes = useCallback((scenes: CampaignScene[]): TimelineScene[] => {
    let currentTime = 0;
    return scenes.map((scene) => {
      const timelineScene: TimelineScene = {
        ...scene,
        startTime: currentTime,
        trimStart: 0,
        trimEnd: 0,
        effectiveDuration: scene.duration,
      };
      currentTime += scene.duration;
      return timelineScene;
    });
  }, []);

  const calculateTotalDuration = useCallback((scenes: TimelineScene[]): number => {
    if (scenes.length === 0) return 0;
    const lastScene = scenes[scenes.length - 1];
    return lastScene.startTime + lastScene.effectiveDuration;
  }, []);

  const createInitialState = useCallback((): TimelineState => {
    const timelineScenes = convertToTimelineScenes(initialScenes);
    return {
      campaignId,
      scenes: timelineScenes,
      overlays: initialOverlays,
      audio: initialAudio,
      playheadPosition: 0,
      zoomLevel: 1,
      snapToGrid: true,
      totalDuration: calculateTotalDuration(timelineScenes),
      selectedSceneId: null,
      selectedOverlayId: null,
    };
  }, [campaignId, initialScenes, initialOverlays, initialAudio, convertToTimelineScenes, calculateTotalDuration]);

  const [history, setHistory] = useState<TimelineHistory>(() => {
    const initial = createInitialState();
    return {
      past: [],
      present: initial,
      future: [],
    };
  });

  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Update state with history tracking
  const updateState = useCallback((updater: (state: TimelineState) => TimelineState) => {
    setHistory((h) => {
      const newState = updater(h.present);
      return {
        past: [...h.past, h.present],
        present: newState,
        future: [], // Clear future on new action
      };
    });
    setHasUnsavedChanges(true);
  }, []);

  // Recalculate scene positions after changes
  const recalculateScenePositions = useCallback((scenes: TimelineScene[]): TimelineScene[] => {
    let currentTime = 0;
    return scenes.map((scene) => {
      const updated = { ...scene, startTime: currentTime };
      currentTime += scene.effectiveDuration;
      return updated;
    });
  }, []);

  // Playhead
  const setPlayheadPosition = useCallback((position: number) => {
    setHistory((h) => ({
      ...h,
      present: { ...h.present, playheadPosition: Math.max(0, Math.min(position, h.present.totalDuration)) },
    }));
  }, []);

  // Zoom
  const setZoomLevel = useCallback((level: number) => {
    setHistory((h) => ({
      ...h,
      present: { ...h.present, zoomLevel: Math.max(0.1, Math.min(5, level)) },
    }));
  }, []);

  const zoomIn = useCallback(() => {
    setZoomLevel(history.present.zoomLevel * 1.5);
  }, [history.present.zoomLevel, setZoomLevel]);

  const zoomOut = useCallback(() => {
    setZoomLevel(history.present.zoomLevel / 1.5);
  }, [history.present.zoomLevel, setZoomLevel]);

  // Grid
  const toggleSnapToGrid = useCallback(() => {
    setHistory((h) => ({
      ...h,
      present: { ...h.present, snapToGrid: !h.present.snapToGrid },
    }));
  }, []);

  // Scene operations
  const selectScene = useCallback((sceneId: string | null) => {
    setHistory((h) => ({
      ...h,
      present: { ...h.present, selectedSceneId: sceneId, selectedOverlayId: null },
    }));
  }, []);

  const moveScene = useCallback((sceneId: string, newPosition: number) => {
    updateState((state) => {
      const sceneIndex = state.scenes.findIndex((s) => s.id === sceneId);
      if (sceneIndex === -1) return state;

      const newScenes = [...state.scenes];
      const [movedScene] = newScenes.splice(sceneIndex, 1);
      newScenes.splice(newPosition, 0, movedScene);

      const updatedScenes = recalculateScenePositions(newScenes);
      return {
        ...state,
        scenes: updatedScenes,
        totalDuration: calculateTotalDuration(updatedScenes),
      };
    });
  }, [updateState, recalculateScenePositions, calculateTotalDuration]);

  const trimScene = useCallback((sceneId: string, trimStart: number, trimEnd: number) => {
    updateState((state) => {
      const updatedScenes = state.scenes.map((scene) => {
        if (scene.id === sceneId) {
          const effectiveDuration = Math.max(0.1, scene.duration - trimStart - trimEnd);
          return {
            ...scene,
            trimStart,
            trimEnd,
            effectiveDuration,
          };
        }
        return scene;
      });

      const recalculated = recalculateScenePositions(updatedScenes);
      return {
        ...state,
        scenes: recalculated,
        totalDuration: calculateTotalDuration(recalculated),
      };
    });
  }, [updateState, recalculateScenePositions, calculateTotalDuration]);

  const splitScene = useCallback((sceneId: string, splitTime: number) => {
    updateState((state) => {
      const sceneIndex = state.scenes.findIndex((s) => s.id === sceneId);
      if (sceneIndex === -1) return state;

      const scene = state.scenes[sceneIndex];
      const relativeTime = splitTime - scene.startTime;

      if (relativeTime <= 0 || relativeTime >= scene.effectiveDuration) return state;

      // Create two new scenes from the split
      const firstScene: TimelineScene = {
        ...scene,
        id: `${scene.id}-part1`,
        effectiveDuration: relativeTime,
        trimEnd: scene.duration - (scene.trimStart + relativeTime),
      };

      const secondScene: TimelineScene = {
        ...scene,
        id: `${scene.id}-part2`,
        trimStart: scene.trimStart + relativeTime,
        effectiveDuration: scene.effectiveDuration - relativeTime,
      };

      const newScenes = [
        ...state.scenes.slice(0, sceneIndex),
        firstScene,
        secondScene,
        ...state.scenes.slice(sceneIndex + 1),
      ];

      const recalculated = recalculateScenePositions(newScenes);
      return {
        ...state,
        scenes: recalculated,
        totalDuration: calculateTotalDuration(recalculated),
      };
    });
  }, [updateState, recalculateScenePositions, calculateTotalDuration]);

  const deleteScene = useCallback((sceneId: string) => {
    updateState((state) => {
      const newScenes = state.scenes.filter((s) => s.id !== sceneId);
      const recalculated = recalculateScenePositions(newScenes);
      return {
        ...state,
        scenes: recalculated,
        totalDuration: calculateTotalDuration(recalculated),
        selectedSceneId: state.selectedSceneId === sceneId ? null : state.selectedSceneId,
      };
    });
  }, [updateState, recalculateScenePositions, calculateTotalDuration]);

  // Overlay operations
  const selectOverlay = useCallback((overlayId: string | null) => {
    setHistory((h) => ({
      ...h,
      present: { ...h.present, selectedOverlayId: overlayId, selectedSceneId: null },
    }));
  }, []);

  const moveOverlay = useCallback((overlayId: string, startTime: number) => {
    updateState((state) => {
      const overlay = state.overlays.find((o) => o.id === overlayId);
      if (!overlay) return state;

      const duration = overlay.endTime - overlay.startTime;
      const newEndTime = startTime + duration;

      return {
        ...state,
        overlays: state.overlays.map((o) =>
          o.id === overlayId ? { ...o, startTime, endTime: newEndTime } : o
        ),
      };
    });
  }, [updateState]);

  const resizeOverlay = useCallback((overlayId: string, startTime: number, endTime: number) => {
    updateState((state) => ({
      ...state,
      overlays: state.overlays.map((o) =>
        o.id === overlayId ? { ...o, startTime, endTime } : o
      ),
    }));
  }, [updateState]);

  const updateOverlay = useCallback((overlayId: string, updates: Partial<CampaignOverlay>) => {
    updateState((state) => ({
      ...state,
      overlays: state.overlays.map((o) => (o.id === overlayId ? { ...o, ...updates } : o)),
    }));
  }, [updateState]);

  const deleteOverlay = useCallback((overlayId: string) => {
    updateState((state) => ({
      ...state,
      overlays: state.overlays.filter((o) => o.id !== overlayId),
      selectedOverlayId: state.selectedOverlayId === overlayId ? null : state.selectedOverlayId,
    }));
  }, [updateState]);

  // Audio
  const updateAudio = useCallback((audio: AudioConfiguration) => {
    updateState((state) => ({ ...state, audio }));
  }, [updateState]);

  // Undo/Redo
  const undo = useCallback(() => {
    setHistory((h) => {
      if (h.past.length === 0) return h;
      const previous = h.past[h.past.length - 1];
      const newPast = h.past.slice(0, h.past.length - 1);
      return {
        past: newPast,
        present: previous,
        future: [h.present, ...h.future],
      };
    });
    setHasUnsavedChanges(true);
  }, []);

  const redo = useCallback(() => {
    setHistory((h) => {
      if (h.future.length === 0) return h;
      const next = h.future[0];
      const newFuture = h.future.slice(1);
      return {
        past: [...h.past, h.present],
        present: next,
        future: newFuture,
      };
    });
    setHasUnsavedChanges(true);
  }, []);

  // Save with debouncing
  const save = useCallback(async () => {
    try {
      const state = history.present;

      // Prepare composition data for API
      const compositionData = {
        scenes: state.scenes.map((scene) => ({
          id: scene.id,
          templateId: scene.templateId,
          templateName: scene.templateName,
          action: scene.action,
          duration: scene.duration,
          cameraHint: scene.cameraHint,
          videoJobId: scene.videoJobId,
          videoUrl: scene.videoUrl,
          thumbnailUrl: scene.thumbnailUrl,
          status: scene.status,
          transition: scene.transition,
          trimStart: scene.trimStart,
          trimEnd: scene.trimEnd,
        })),
        overlays: state.overlays,
        audio: state.audio,
      };

      const response = await fetch(`/api/campaigns/${campaignId}/composition`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(compositionData),
      });

      if (!response.ok) {
        throw new Error('Failed to save composition');
      }

      setLastSavedAt(new Date());
      setHasUnsavedChanges(false);
    } catch (error) {
      console.error('Failed to save timeline:', error);
      throw error;
    }
  }, [history.present, campaignId]);

  // Auto-save with debouncing (500ms)
  useEffect(() => {
    if (!hasUnsavedChanges) return;

    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(() => {
      save().catch((err) => console.error('Auto-save failed:', err));
    }, 500);

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, [hasUnsavedChanges, save]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Undo: Ctrl+Z (Windows) or Cmd+Z (Mac)
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      }

      // Redo: Ctrl+Shift+Z or Ctrl+Y
      if (((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z') || (e.ctrlKey && e.key === 'y')) {
        e.preventDefault();
        redo();
      }

      // Delete selected clip
      if ((e.key === 'Delete' || e.key === 'Backspace') && !e.target) {
        if (history.present.selectedSceneId) {
          e.preventDefault();
          deleteScene(history.present.selectedSceneId);
        } else if (history.present.selectedOverlayId) {
          e.preventDefault();
          deleteOverlay(history.present.selectedOverlayId);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, deleteScene, deleteOverlay, history.present.selectedSceneId, history.present.selectedOverlayId]);

  const value: TimelineContextValue = {
    state: history.present,
    history,
    setPlayheadPosition,
    setZoomLevel,
    zoomIn,
    zoomOut,
    toggleSnapToGrid,
    selectScene,
    moveScene,
    trimScene,
    splitScene,
    deleteScene,
    selectOverlay,
    moveOverlay,
    resizeOverlay,
    updateOverlay,
    deleteOverlay,
    updateAudio,
    undo,
    redo,
    canUndo: history.past.length > 0,
    canRedo: history.future.length > 0,
    save,
    hasUnsavedChanges,
    lastSavedAt,
  };

  return <TimelineContext.Provider value={value}>{children}</TimelineContext.Provider>;
}
