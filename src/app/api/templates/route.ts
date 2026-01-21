import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth';
import { prisma } from '@/lib/db';

/**
 * Get UGC Templates
 * GET /api/templates
 *
 * Returns available campaign templates
 */
export async function GET(request: NextRequest) {
  try {
    const session = await auth();

    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized. Please sign in.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const category = searchParams.get('category') || '';

    const where: any = {
      isPublic: true,
    };

    if (category) {
      where.category = category;
    }

    const templates = await prisma.uGCTemplate.findMany({
      where,
      orderBy: [{ useCount: 'desc' }, { createdAt: 'desc' }],
    });

    return NextResponse.json({ templates });
  } catch (error: any) {
    console.error('[Templates] Fetch error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch templates', details: error.message },
      { status: 500 }
    );
  }
}
