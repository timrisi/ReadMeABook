import { readJsonBody } from '@/lib/utils/request-body';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, requireAdmin, AuthenticatedRequest } from '@/lib/middleware/auth';
import { prisma } from '@/lib/db';
import { z } from 'zod';

const Schema = z.object({ libraryId: z.string().uuid() });
const CHANGEABLE = ['awaiting_approval', 'pending', 'awaiting_search', 'searching', 'awaiting_release'];

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return requireAuth(request, (req: AuthenticatedRequest) => requireAdmin(req, async () => {
    try {
      const body = await readJsonBody(request);
      if (!body.ok) return body.response;
      const { id } = await params;
      const { libraryId } = Schema.parse(body.data);
      const [existing, library] = await Promise.all([
        prisma.request.findUnique({ where: { id }, select: { status: true } }),
        prisma.audiobookshelfLibrary.findFirst({ where: { id: libraryId, enabled: true } }),
      ]);
      if (!existing) return NextResponse.json({ error: 'Request not found' }, { status: 404 });
      if (!CHANGEABLE.includes(existing.status)) return NextResponse.json({ error: 'Destination can no longer be changed' }, { status: 409 });
      if (!library) return NextResponse.json({ error: 'Library unavailable' }, { status: 400 });
      const updated = await prisma.request.update({ where: { id }, data: { audiobookshelfLibraryId: libraryId } });
      return NextResponse.json({ request: updated });
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid request' }, { status: 400 });
    }
  }));
}
