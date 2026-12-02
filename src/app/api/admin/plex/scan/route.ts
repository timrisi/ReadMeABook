/**
 * Component: Admin Plex Library Scan API
 * Documentation: documentation/integrations/plex.md
 */

import { NextRequest, NextResponse } from 'next/server';
import { requireAuth, requireAdmin } from '@/lib/middleware/auth';
import { processConfiguredLibraryScans } from '@/lib/processors/scan-plex.processor';
import { RMABLogger } from '@/lib/utils/logger';

const logger = RMABLogger.create('API.Admin.Plex.Scan');

/**
 * POST /api/admin/plex/scan
 * Trigger a Plex library scan to update availability status for audiobooks
 * Admin-only endpoint
 */
export async function POST(request: NextRequest) {
  return requireAuth(request, async (req) => {
    return requireAdmin(req, async () => {
      try {
        // Audiobookshelf scans every enabled mapping; Plex keeps its configured library.
        const result = await processConfiguredLibraryScans({
          libraryId: undefined,
          partial: false,
        });

        return NextResponse.json({
          success: true,
          ...result,
        });
      } catch (error) {
        logger.error('Plex scan failed', { error: error instanceof Error ? error.message : String(error) });
        return NextResponse.json(
          {
            error: 'ScanFailed',
            message: error instanceof Error ? error.message : 'Failed to scan Plex library',
          },
          { status: 500 }
        );
      }
    });
  });
}
