/**
 * Video Editor Page
 * Route: /editor/[storyboardId]
 * Provides interface to view, trim, rearrange, regenerate, and export video clips
 */

import { notFound, redirect } from 'next/navigation';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';
import VideoEditor from '@/src/app/components/VideoEditor';

interface EditorPageProps {
  params: Promise<{
    storyboardId: string;
  }>;
}

export default async function EditorPage({ params }: EditorPageProps) {
  // Await params to access storyboardId
  const { storyboardId } = await params;

  // Check authentication
  const session = await auth();
  if (!session || !session.user || !session.user.id) {
    redirect('/api/auth/signin');
  }

  const userId = session.user.id;

  // Get storyboard with ownership verification
  const storyboard = await prisma.storyboard.findUnique({
    where: { id: storyboardId },
    include: {
      videoJobs: {
        where: {
          status: {
            in: ['completed', 'processing', 'pending'],
          },
        },
        orderBy: {
          createdAt: 'asc',
        },
      },
    },
  });

  // Check if storyboard exists
  if (!storyboard) {
    notFound();
  }

  // Verify ownership
  if (storyboard.userId !== userId) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <h1 className="text-2xl font-bold text-red-600 mb-4">Access Denied</h1>
          <p className="text-gray-600">You do not have permission to access this storyboard.</p>
        </div>
      </div>
    );
  }

  // Check if there are any video jobs
  if (storyboard.videoJobs.length === 0) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center max-w-md">
          <h1 className="text-2xl font-bold text-gray-800 mb-4">No Videos Yet</h1>
          <p className="text-gray-600 mb-6">
            This storyboard doesn't have any generated videos yet. Generate videos for your scenes first.
          </p>
          <a
            href="/"
            className="inline-block px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            Go to Storyboard
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <VideoEditor storyboardId={storyboardId} userId={userId} />
    </div>
  );
}
