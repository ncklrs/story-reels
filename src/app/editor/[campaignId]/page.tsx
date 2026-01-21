/**
 * Campaign Timeline Editor Page
 * Route: /editor/[campaignId]
 * Professional timeline editor for multi-scene video campaigns
 */

import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import TimelineEditorClient from './TimelineEditorClient';

interface EditorPageProps {
  params: Promise<{
    campaignId: string;
  }>;
}

export default async function CampaignEditorPage({ params }: EditorPageProps) {
  const { campaignId } = await params;

  // Check authentication
  const session = await auth();
  if (!session || !session.user || !session.user.id) {
    redirect('/api/auth/signin');
  }

  const userId = session.user.id;

  // Get campaign with scenes and product data
  const campaign = await prisma.uGCCampaign.findUnique({
    where: { id: campaignId },
    include: {
      product: {
        select: {
          id: true,
          title: true,
          description: true,
          images: true,
          price: true,
          currency: true,
        },
      },
    },
  });

  // Check if campaign exists
  if (!campaign) {
    notFound();
  }

  // Verify ownership
  if (campaign.userId !== userId) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Access Denied</h1>
          <p className="text-gray-600">You do not have permission to access this campaign.</p>
        </div>
      </div>
    );
  }

  // Check if campaign has scenes
  if (!campaign.scenes || (campaign.scenes as any[]).length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">No Scenes Yet</h1>
          <p className="text-gray-600 mb-6">
            This campaign doesn't have any scenes yet. Add scenes to your campaign first.
          </p>
          <a
            href={`/campaigns/${campaignId}`}
            className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            Go to Campaign
          </a>
        </div>
      </div>
    );
  }

  return (
    <TimelineEditorClient
      campaignId={campaignId}
      campaignName={campaign.name}
      productTitle={campaign.product.title}
      initialScenes={campaign.scenes as any}
      initialOverlays={(campaign.overlays as any) || []}
      initialAudio={(campaign.audio as any) || undefined}
    />
  );
}
