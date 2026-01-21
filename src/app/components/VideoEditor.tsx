/**
 * VideoEditor Component
 * Main orchestrator for the video editor interface
 * Manages timeline state, clip selection, and video playback
 */

'use client';

import { useState, useEffect } from 'react';
import VideoPlayer from './VideoPlayer';
import { Timeline, TimelineClip } from '@/lib/types';
import { getSignedR2Url } from '@/lib/integrations/r2';

interface VideoEditorProps {
  storyboardId: string;
  userId: string;
}

export default function VideoEditor({ storyboardId, userId }: VideoEditorProps) {
  const [timeline, setTimeline] = useState<Timeline | null>(null);
  const [clips, setClips] = useState<TimelineClip[]>([]);
  const [clipStatuses, setClipStatuses] = useState<Record<string, 'completed' | 'processing' | 'pending' | 'failed'>>({});
  const [selectedClipId, setSelectedClipId] = useState<string | null>(null);
  const [selectedClipUrl, setSelectedClipUrl] = useState<string | undefined>(undefined);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load or create timeline on mount
  useEffect(() => {
    loadTimeline();
  }, [storyboardId]);

  const loadTimeline = async () => {
    try {
      setLoading(true);
      setError(null);

      // Try to get existing timeline
      let response = await fetch(`/api/editor/timeline?storyboardId=${storyboardId}`);

      if (response.status === 404 || !response.ok) {
        // Timeline doesn't exist, create it
        response = await fetch('/api/editor/timeline', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ storyboardId }),
        });
      }

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to load timeline');
      }

      const data = await response.json();
      setTimeline(data.timeline);

      // Set job statuses
      if (data.jobStatuses) {
        setClipStatuses(data.jobStatuses);
      }

      // Generate signed URLs for completed clips
      if (data.timeline.clips && data.timeline.clips.length > 0) {
        await loadClipsWithSignedUrls(data.timeline.clips, data.jobStatuses);
      }
    } catch (err: any) {
      console.error('Error loading timeline:', err);
      setError(err.message || 'Failed to load timeline');
    } finally {
      setLoading(false);
    }
  };

  const loadClipsWithSignedUrls = async (
    timelineClips: TimelineClip[],
    statuses: Record<string, string>
  ) => {
    try {
      // For each clip, generate signed R2 URL from the stored videoUrl (only for completed clips)
      const clipsWithUrls = await Promise.all(
        timelineClips.map(async (clip) => {
          try {
            // Only generate signed URLs for completed clips
            const clipStatus = statuses[clip.id];
            if (clipStatus !== 'completed') {
              return clip; // Keep original for non-completed clips
            }

            // The clip.videoUrl contains the R2 key or full URL from VideoJob
            // We need to extract just the key part
            const r2Key = extractR2KeyFromUrl(clip.videoUrl);

            if (!r2Key) {
              console.warn(`No R2 key found for clip ${clip.id}, keeping original URL`);
              return clip;
            }

            const response = await fetch(`/api/r2/signed-url?key=${encodeURIComponent(r2Key)}`);
            if (!response.ok) {
              throw new Error('Failed to generate signed URL');
            }

            const signedUrlData = await response.json();

            return {
              ...clip,
              videoUrl: signedUrlData.url,
            };
          } catch (error) {
            console.error(`Error generating signed URL for clip ${clip.id}:`, error);
            return clip; // Keep original URL if signing fails
          }
        })
      );

      setClips(clipsWithUrls);
    } catch (error) {
      console.error('Error loading clips with signed URLs:', error);
      setClips(timelineClips); // Fallback to original clips
    }
  };

  const extractR2KeyFromUrl = (url: string): string | null => {
    // If URL already contains the R2 key pattern (videos/...)
    const match = url.match(/videos\/[^?]+/);
    if (match) {
      return match[0];
    }

    // If it's a full R2 URL, extract the path after bucket name
    const bucketMatch = url.match(/\.r2\.cloudflarestorage\.com\/(.+?)(\?|$)/);
    if (bucketMatch) {
      return bucketMatch[1];
    }

    // Otherwise, assume it's already just the key
    return url.startsWith('videos/') ? url : null;
  };

  const handleClipSelect = (clipId: string) => {
    setSelectedClipId(clipId);
    const clip = clips.find((c) => c.id === clipId);
    if (clip) {
      setSelectedClipUrl(clip.videoUrl);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
          <p className="text-gray-600">Loading timeline...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center max-w-md">
          <h2 className="text-2xl font-bold text-red-600 mb-4">Error</h2>
          <p className="text-gray-600 mb-6">{error}</p>
          <button
            onClick={loadTimeline}
            className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!timeline) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <p className="text-gray-600">No timeline found</p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold text-gray-800">Video Editor</h1>
          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">
              {clips.length} {clips.length === 1 ? 'clip' : 'clips'}
            </span>
            <a
              href="/"
              className="px-4 py-2 text-gray-600 hover:text-gray-800 transition"
            >
              Back to Storyboard
            </a>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Video Player Area */}
        <div className="flex-1 p-6 bg-gray-100">
          <VideoPlayer
            videoUrl={selectedClipUrl}
            className="max-w-4xl mx-auto h-full"
          />
        </div>

        {/* Timeline Area */}
        <div className="h-64 bg-gray-900 border-t border-gray-700 p-4 overflow-x-auto">
          <div className="flex gap-2 h-full">
            {clips.length === 0 ? (
              <div className="flex items-center justify-center w-full text-gray-400">
                <p>No clips available</p>
              </div>
            ) : (
              clips.map((clip, index) => (
                <ClipThumbnail
                  key={clip.id}
                  clip={clip}
                  index={index}
                  isSelected={selectedClipId === clip.id}
                  onSelect={handleClipSelect}
                  status={clipStatuses[clip.id] as 'completed' | 'processing' | 'pending' | 'failed'}
                />
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * ClipThumbnail Component
 * Represents a single clip in the timeline
 */
interface ClipThumbnailProps {
  clip: TimelineClip;
  index: number;
  isSelected: boolean;
  onSelect: (clipId: string) => void;
  status?: 'completed' | 'processing' | 'pending' | 'failed';
}

function ClipThumbnail({ clip, index, isSelected, onSelect, status = 'completed' }: ClipThumbnailProps) {
  const isReady = status === 'completed';
  const isProcessing = status === 'processing' || status === 'pending';
  const isFailed = status === 'failed';

  return (
    <div
      className={`
        flex-shrink-0 w-40 h-full bg-gray-800 rounded-lg
        transition-all
        ${isReady ? 'cursor-pointer hover:ring-2 hover:ring-blue-400' : 'opacity-60'}
        ${isSelected && isReady ? 'ring-2 ring-blue-500' : ''}
      `}
      onClick={() => isReady && onSelect(clip.id)}
    >
      <div className="h-full flex flex-col p-2">
        {/* Thumbnail */}
        <div className="flex-1 bg-gray-700 rounded flex items-center justify-center mb-2 relative">
          {isProcessing ? (
            <div className="text-center">
              <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mb-1"></div>
              <span className="text-xs text-gray-400 block">Generating...</span>
            </div>
          ) : isFailed ? (
            <div className="text-center">
              <svg
                className="w-8 h-8 mx-auto mb-1 text-red-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span className="text-xs text-red-400 block">Failed</span>
            </div>
          ) : (
            <div className="text-center">
              <svg
                className="w-8 h-8 mx-auto mb-1 text-gray-500"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z"
                />
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                />
              </svg>
              <span className="text-xs text-gray-400">Clip {index + 1}</span>
            </div>
          )}
        </div>

        {/* Clip Info */}
        <div className="text-xs text-gray-300">
          <div className="font-medium truncate mb-1">Scene {index + 1}</div>
          <div className="text-gray-400">
            {isReady ? `${clip.duration.toFixed(1)}s` : status || 'Loading...'}
          </div>
        </div>
      </div>
    </div>
  );
}
