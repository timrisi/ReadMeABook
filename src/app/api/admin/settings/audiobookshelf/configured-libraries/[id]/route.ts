import { readJsonBody } from '@/lib/utils/request-body';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, requireAdmin, AuthenticatedRequest } from '@/lib/middleware/auth';
import { prisma } from '@/lib/db';
import { validateDestinationPath } from '@/lib/services/audiobookshelf-library-config.service';
import { z } from 'zod';

const UpdateSchema = z.object({
  displayName: z.string().trim().min(1).max(100).optional(),
  destinationPath: z.string().trim().min(1).optional(),
  triggerScanAfterImport: z.boolean().optional(),
  isDefault: z.boolean().optional(),
  enabled: z.boolean().optional(),
});

export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return requireAuth(request, (req: AuthenticatedRequest) => requireAdmin(req, async () => {
    try {
      const body = await readJsonBody(request);
      if (!body.ok) return body.response;
      const { id } = await params;
      const input = UpdateSchema.parse(body.data);
      if (input.destinationPath) input.destinationPath = validateDestinationPath(input.destinationPath);
      const library = await prisma.$transaction(async tx => {
        if (input.isDefault) await tx.audiobookshelfLibrary.updateMany({ where: { id: { not: id } }, data: { isDefault: false } });
        return tx.audiobookshelfLibrary.update({ where: { id }, data: input });
      });
      return NextResponse.json({ library });
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid library' }, { status: 400 });
    }
  }));
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return requireAuth(request, (req: AuthenticatedRequest) => requireAdmin(req, async () => {
    const { id } = await params;
    const active = await prisma.request.count({ where: { audiobookshelfLibraryId: id, deletedAt: null, status: { notIn: ['available', 'downloaded', 'failed', 'cancelled', 'denied'] } } });
    if (active) return NextResponse.json({ error: 'Library has active requests' }, { status: 409 });
    const library = await prisma.audiobookshelfLibrary.findUnique({ where: { id } });
    if (library?.isDefault) return NextResponse.json({ error: 'Choose another default before removing this library' }, { status: 409 });
    await prisma.audiobookshelfLibrary.delete({ where: { id } });
    return NextResponse.json({ success: true });
  }));
}
