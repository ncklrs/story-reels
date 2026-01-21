/**
 * Timeline Editor Client Component
 * Main client-side wrapper for the timeline editor
 */

'use client';

import React from 'react';
import { TimelineProvider } from '@/contexts/TimelineContext';
import { CampaignScene, CampaignOverlay, AudioConfiguration } from '@/lib/types';
import Timeline from '@/components/timeline/Timeline';
import PreviewPlayer from '@/components/timeline/PreviewPlayer';

interface TimelineEditorClientProps {
  campaignId: string;
  campaignName: string;
  productTitle: string;
  initialScenes: CampaignScene[];
  initialOverlays?: CampaignOverlay[];
  initialAudio?: AudioConfiguration;
}

export default function TimelineEditorClient({
  campaignId,
  campaignName,
  productTitle,
  initialScenes,
  initialOverlays,
  initialAudio,
}: TimelineEditorClientProps) {
  return (
    <TimelineProvider
      campaignId={campaignId}
      initialScenes={initialScenes}
      initialOverlays={initialOverlays}
      initialAudio={initialAudio}
    >
      <div className="h-screen flex flex-col">
        {/* Header */}
        <header className="bg-gray-900 text-white border-b border-gray-800 px-6 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold">{campaignName}</h1>
              <p className="text-sm text-gray-400 mt-1">{productTitle}</p>
            </div>
            <div className="flex items-center gap-4">
              <a
                href={`/campaigns/${campaignId}`}
                className="px-4 py-2 text-gray-300 hover:text-white transition"
              >
                Back to Campaign
              </a>
              <button className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition">
                Export Video
              </button>
            </div>
          </div>
        </header>

        {/* Main Editor Area */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left: Preview Player */}
          <div className="w-2/3 border-r border-gray-700">
            <PreviewPlayer />
          </div>

          {/* Right: Timeline */}
          <div className="w-1/3 flex flex-col">
            <Timeline />
          </div>
        </div>
      </div>
    </TimelineProvider>
  );
}
