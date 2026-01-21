'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { UGCCampaign, CampaignScene } from '@/lib/types';
import VideoPlayer from '@/app/components/VideoPlayer';

interface CampaignDetail extends Omit<UGCCampaign, 'product'> {
  product: {
    id: string;
    title: string;
    description?: string;
    images: any[];
    price: number;
    currency: string;
  };
  productVideos: any[];
}

export default function CampaignDetailPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const params = useParams();
  const campaignId = params.campaignId as string;

  const [campaign, setCampaign] = useState<CampaignDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [generating, setGenerating] = useState(false);
  const [composing, setComposing] = useState(false);

  useEffect(() => {
    async function fetchCampaign() {
      if (status === 'loading') return;

      if (status === 'unauthenticated') {
        router.push('/');
        return;
      }

      try {
        const response = await fetch(`/api/campaigns/${campaignId}`);

        if (!response.ok) {
          if (response.status === 404) {
            setError('Campaign not found');
            return;
          }
          throw new Error('Failed to fetch campaign');
        }

        const data = await response.json();
        setCampaign(data);
      } catch (err: any) {
        console.error('Failed to fetch campaign:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    }

    fetchCampaign();
  }, [status, router, campaignId]);

  // Poll for scene updates when generating
  useEffect(() => {
    if (campaign?.status !== 'generating') return;

    const interval = setInterval(async () => {
      try {
        const response = await fetch(`/api/campaigns/${campaignId}`);
        if (response.ok) {
          const data = await response.json();
          setCampaign(data);
        }
      } catch (err) {
        console.error('Failed to poll campaign:', err);
      }
    }, 5000); // Poll every 5 seconds

    return () => clearInterval(interval);
  }, [campaignId, campaign?.status]);

  const handleGenerateScenes = async () => {
    if (!campaign) return;

    setGenerating(true);

    try {
      const response = await fetch(`/api/campaigns/${campaignId}/generate`, {
        method: 'POST',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to start generation');
      }

      const data = await response.json();
      alert(`Started generation for ${campaign.scenes.length} scenes`);

      // Refresh campaign data
      const refreshResponse = await fetch(`/api/campaigns/${campaignId}`);
      if (refreshResponse.ok) {
        const refreshedData = await refreshResponse.json();
        setCampaign(refreshedData);
      }
    } catch (err: any) {
      console.error('Failed to generate scenes:', err);
      alert('Failed to start generation: ' + err.message);
    } finally {
      setGenerating(false);
    }
  };

  const handleRetryScene = async (sceneId: string) => {
    // TODO: Implement individual scene retry
    alert('Scene retry coming soon!');
  };

  const handleComposeVideo = async () => {
    if (!campaign) return;

    setComposing(true);

    try {
      const response = await fetch(`/api/campaigns/${campaignId}/compose`, {
        method: 'POST',
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to start composition');
      }

      const data = await response.json();
      alert('Video composition started! This may take a few minutes.');

      // Refresh campaign data
      const refreshResponse = await fetch(`/api/campaigns/${campaignId}`);
      if (refreshResponse.ok) {
        const refreshedData = await refreshResponse.json();
        setCampaign(refreshedData);
      }
    } catch (err: any) {
      console.error('Failed to compose video:', err);
      alert('Failed to start composition: ' + err.message);
    } finally {
      setComposing(false);
    }
  };

  if (status === 'loading' || loading) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-12">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4" />
            <p className="text-gray-600 dark:text-gray-400">Loading campaign...</p>
          </div>
        </div>
      </div>
    );
  }

  if (error || !campaign) {
    return (
      <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="text-center py-12">
            <p className="text-red-600 dark:text-red-400 mb-4">{error || 'Campaign not found'}</p>
            <button
              onClick={() => router.push('/campaigns')}
              className="text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
            >
              Back to Campaigns
            </button>
          </div>
        </div>
      </div>
    );
  }

  const scenes = campaign.scenes as CampaignScene[];
  const completedScenes = scenes.filter((s) => s.status === 'completed').length;
  const failedScenes = scenes.filter((s) => s.status === 'failed').length;
  const progressPercentage = scenes.length > 0 ? (completedScenes / scenes.length) * 100 : 0;
  const allScenesComplete = scenes.length > 0 && completedScenes === scenes.length;

  // Get the latest product video
  const latestProductVideo = campaign.productVideos && campaign.productVideos.length > 0
    ? campaign.productVideos[campaign.productVideos.length - 1]
    : null;

  const statusColors = {
    draft: 'bg-gray-100 text-gray-800 dark:bg-gray-700 dark:text-gray-300',
    generating: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200',
    ready: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200',
    rendered: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200',
    failed: 'bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200',
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <button
            onClick={() => router.push('/campaigns')}
            className="text-gray-600 hover:text-gray-900 dark:text-gray-400 dark:hover:text-gray-200 mb-4 inline-flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to Campaigns
          </button>

          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 dark:text-white mb-2">
                {campaign.name}
              </h1>
              <p className="text-gray-600 dark:text-gray-400">{campaign.product.title}</p>
            </div>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${statusColors[campaign.status]}`}>
              {campaign.status}
            </span>
          </div>
        </div>

        {/* Progress Bar */}
        {campaign.status === 'generating' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6 mb-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-gray-900 dark:text-white">Generation Progress</h3>
              <span className="text-sm text-gray-600 dark:text-gray-400">
                {completedScenes} of {scenes.length} scenes complete
              </span>
            </div>
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
              <div
                className="bg-blue-600 h-2.5 rounded-full transition-all duration-500"
                style={{ width: `${progressPercentage}%` }}
              ></div>
            </div>
            {failedScenes > 0 && (
              <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                {failedScenes} scene{failedScenes !== 1 ? 's' : ''} failed
              </p>
            )}
          </div>
        )}

        {/* Actions */}
        {campaign.status === 'draft' && (
          <div className="mb-6">
            <button
              onClick={handleGenerateScenes}
              disabled={generating || scenes.length === 0}
              className="px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium inline-flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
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
              {generating ? 'Starting...' : 'Generate All Scenes'}
            </button>
          </div>
        )}

        {/* Compose Video Button */}
        {allScenesComplete && campaign.status === 'generating' && (
          <div className="mb-6">
            <button
              onClick={handleComposeVideo}
              disabled={composing}
              className="px-6 py-3 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium inline-flex items-center gap-2"
            >
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z"
                />
              </svg>
              {composing ? 'Starting Composition...' : 'Compose Video'}
            </button>
          </div>
        )}

        {/* Final Video Preview */}
        {latestProductVideo && latestProductVideo.videoUrl && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6 mb-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xl font-semibold text-gray-900 dark:text-white">
                Final Video
              </h2>
              <a
                href={latestProductVideo.videoUrl}
                download={`${campaign.name}.mp4`}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-medium inline-flex items-center gap-2"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
                  />
                </svg>
                Download MP4
              </a>
            </div>
            <VideoPlayer videoUrl={latestProductVideo.videoUrl} className="max-w-3xl mx-auto" />
          </div>
        )}

        {/* Render Progress */}
        {latestProductVideo && latestProductVideo.status === 'rendering' && (
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6 mb-6">
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-gray-900 dark:text-white">Rendering Video</h3>
              <span className="text-sm text-gray-600 dark:text-gray-400">
                This may take several minutes...
              </span>
            </div>
            <div className="w-full bg-gray-200 dark:bg-gray-700 rounded-full h-2.5">
              <div className="bg-purple-600 h-2.5 rounded-full transition-all duration-500 animate-pulse" style={{ width: '50%' }}></div>
            </div>
          </div>
        )}

        {/* Scenes List */}
        <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg p-6">
          <h2 className="text-xl font-semibold text-gray-900 dark:text-white mb-4">
            Scenes ({scenes.length})
          </h2>

          <div className="space-y-4">
            {scenes.map((scene, index) => {
              const sceneStatusColors = {
                pending: 'text-gray-600 dark:text-gray-400',
                processing: 'text-blue-600 dark:text-blue-400',
                completed: 'text-green-600 dark:text-green-400',
                failed: 'text-red-600 dark:text-red-400',
              };

              const statusColor = scene.status
                ? sceneStatusColors[scene.status]
                : 'text-gray-600 dark:text-gray-400';

              return (
                <div
                  key={scene.id}
                  className="border border-gray-200 dark:border-gray-700 rounded-lg p-4"
                >
                  <div className="flex items-start justify-between mb-2">
                    <div className="flex-1">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-sm font-medium text-gray-500 dark:text-gray-400">
                          Scene {index + 1}
                        </span>
                        <span className="font-semibold text-gray-900 dark:text-white">
                          {scene.templateName}
                        </span>
                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-300 mb-2">{scene.action}</p>
                      <div className="flex items-center gap-4 text-xs text-gray-500 dark:text-gray-400">
                        <span>Duration: {scene.duration}s</span>
                        {scene.cameraHint && <span>Camera: {scene.cameraHint}</span>}
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`text-sm font-medium ${statusColor}`}>
                        {scene.status ? scene.status : 'Not started'}
                      </span>
                      {scene.status === 'failed' && (
                        <button
                          onClick={() => handleRetryScene(scene.id)}
                          className="mt-2 text-xs text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300"
                        >
                          Retry
                        </button>
                      )}
                    </div>
                  </div>

                  {scene.videoUrl && (
                    <div className="mt-3">
                      <video
                        src={scene.videoUrl}
                        controls
                        className="w-full max-w-md rounded border border-gray-300 dark:border-gray-600"
                      />
                    </div>
                  )}

                  {scene.errorMessage && (
                    <p className="mt-2 text-sm text-red-600 dark:text-red-400">
                      Error: {scene.errorMessage}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
