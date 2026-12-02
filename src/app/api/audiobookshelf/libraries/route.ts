import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, AuthenticatedRequest } from '@/lib/middleware/auth';
import { getLibrariesForUser } from '@/lib/services/audiobookshelf-library-config.service';
import { prisma } from '@/lib/db';

export async function GET(request: NextRequest) {
  return requireAuth(request, async (req: AuthenticatedRequest) => {
    if (!req.user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    const [libraries, user] = await Promise.all([
      getLibrariesForUser(req.user.id),
      prisma.user.findUnique({ where: { id: req.user.id }, select: { defaultAudiobookshelfLibraryId: true } }),
    ]);
    const defaultLibrary = libraries.find(l => l.id === user?.defaultAudiobookshelfLibraryId)
      || libraries.find(l => l.isDefault)
      || libraries[0];
    return NextResponse.json({ libraries, defaultLibraryId: defaultLibrary?.id ?? null, multiple: libraries.length > 1 });
  });
}
