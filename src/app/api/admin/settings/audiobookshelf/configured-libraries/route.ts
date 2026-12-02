import { readJsonBody } from '@/lib/utils/request-body';
import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, requireAdmin, AuthenticatedRequest } from '@/lib/middleware/auth';
import { prisma } from '@/lib/db';
import { ensurePrimaryAudiobookshelfLibrary, listConfiguredAudiobookshelfLibraries, validateDestinationPath } from '@/lib/services/audiobookshelf-library-config.service';
import { z } from 'zod';
import { getJobQueueService } from '@/lib/services/job-queue.service';
import { RMABLogger } from '@/lib/utils/logger';

const logger = RMABLogger.create('API.Admin.Settings.ABSLibraries');

const LibrarySchema = z.object({
  displayName: z.string().trim().min(1).max(100),
  absLibraryId: z.string().trim().min(1),
  destinationPath: z.string().trim().min(1),
  triggerScanAfterImport: z.boolean().default(false),
  isDefault: z.boolean().default(false),
  enabled: z.boolean().default(true),
});

export async function GET(request: NextRequest) {
  return requireAuth(request, req => requireAdmin(req, async () =>
    NextResponse.json({ libraries: await listConfiguredAudiobookshelfLibraries() })));
}

export async function POST(request: NextRequest) {
  return requireAuth(request, (req: AuthenticatedRequest) => requireAdmin(req, async () => {
    try {
      const body = await readJsonBody(request);
      if (!body.ok) return body.response;
      const input = LibrarySchema.parse(body.data);
      await ensurePrimaryAudiobookshelfLibrary();
      const destinationPath = validateDestinationPath(input.destinationPath);
      const library = await prisma.$transaction(async tx => {
        if (input.isDefault) await tx.audiobookshelfLibrary.updateMany({ data: { isDefault: false } });
        return tx.audiobookshelfLibrary.create({ data: { ...input, destinationPath } });
      });
      let scanQueued = false;
      if (library.enabled) {
        try {
          await getJobQueueService().addPlexScanJob(library.absLibraryId);
          scanQueued = true;
        } catch (error) {
          logger.error('Library saved but initial full scan could not be queued', {
            libraryId: library.absLibraryId,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
      return NextResponse.json({ library, scanQueued }, { status: 201 });
    } catch (error) {
      return NextResponse.json({ error: error instanceof Error ? error.message : 'Invalid library' }, { status: 400 });
    }
  }));
}
