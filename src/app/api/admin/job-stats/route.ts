/**
 * GET /api/admin/job-stats - Get job success rates and failure analytics
 *
 * Protected admin endpoint for monitoring job queue health.
 */

import { NextRequest, NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export async function GET(request: NextRequest) {
  try {
    // Verify admin API key
    const apiKey = request.headers.get('x-admin-api-key');
    if (!apiKey || apiKey !== process.env.ADMIN_API_KEY) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      );
    }

    // Calculate date ranges
    const now = new Date();
    const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const last30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

    // Get video job statistics
    const [
      totalJobs,
      completedJobs,
      failedJobs,
      pendingJobs,
      last24hJobs,
      last7dJobs,
      last30dJobs,
      failuresByProvider,
    ] = await Promise.all([
      prisma.videoJob.count(),
      prisma.videoJob.count({ where: { status: 'completed' } }),
      prisma.videoJob.count({ where: { status: 'failed' } }),
      prisma.videoJob.count({ where: { status: 'pending' } }),
      prisma.videoJob.count({ where: { createdAt: { gte: last24h } } }),
      prisma.videoJob.count({ where: { createdAt: { gte: last7d } } }),
      prisma.videoJob.count({ where: { createdAt: { gte: last30d } } }),
      prisma.videoJob.groupBy({
        by: ['provider', 'status'],
        where: { status: 'failed' },
        _count: true,
      }),
    ]);

    // Get product video (Remotion render) statistics
    const [
      totalRenders,
      completedRenders,
      failedRenders,
      pendingRenders,
      last24hRenders,
      last7dRenders,
      last30dRenders,
    ] = await Promise.all([
      prisma.productVideo.count(),
      prisma.productVideo.count({ where: { status: 'completed' } }),
      prisma.productVideo.count({ where: { status: 'failed' } }),
      prisma.productVideo.count({ where: { status: 'pending' } }),
      prisma.productVideo.count({ where: { createdAt: { gte: last24h } } }),
      prisma.productVideo.count({ where: { createdAt: { gte: last7d } } }),
      prisma.productVideo.count({ where: { createdAt: { gte: last30d } } }),
    ]);

    // Calculate success rates
    const videoSuccessRate = totalJobs > 0 ? (completedJobs / totalJobs) * 100 : 0;
    const renderSuccessRate = totalRenders > 0 ? (completedRenders / totalRenders) * 100 : 0;

    return NextResponse.json({
      timestamp: now.toISOString(),
      videoJobs: {
        total: totalJobs,
        completed: completedJobs,
        failed: failedJobs,
        pending: pendingJobs,
        successRate: Math.round(videoSuccessRate * 100) / 100,
        last24h: last24hJobs,
        last7d: last7dJobs,
        last30d: last30dJobs,
        failuresByProvider: failuresByProvider.reduce((acc, item) => {
          acc[item.provider] = (acc[item.provider] || 0) + item._count;
          return acc;
        }, {} as Record<string, number>),
      },
      renders: {
        total: totalRenders,
        completed: completedRenders,
        failed: failedRenders,
        pending: pendingRenders,
        successRate: Math.round(renderSuccessRate * 100) / 100,
        last24h: last24hRenders,
        last7d: last7dRenders,
        last30d: last30dRenders,
      },
    });
  } catch (error) {
    console.error('[API] Error fetching job stats:', error);
    return NextResponse.json(
      { error: 'Failed to fetch job statistics' },
      { status: 500 }
    );
  }
}
