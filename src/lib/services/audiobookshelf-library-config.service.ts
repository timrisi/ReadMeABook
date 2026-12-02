import path from 'path';
import { prisma } from '@/lib/db';
import { getConfigService } from '@/lib/services/config.service';

export interface ResolvedAudiobookshelfLibrary {
  id: string | null;
  displayName: string;
  absLibraryId: string;
  destinationPath: string;
  isDefault: boolean;
  triggerScanAfterImport: boolean;
  enabled: boolean;
  implicit: boolean;
}

async function getImplicitLibrary(): Promise<ResolvedAudiobookshelfLibrary | null> {
  const config = getConfigService();
  const [absLibraryId, destinationPath, scan] = await Promise.all([
    config.get('audiobookshelf.library_id'),
    config.get('media_dir'),
    config.get('audiobookshelf.trigger_scan_after_import'),
  ]);
  if (!absLibraryId) return null;
  return {
    id: null,
    displayName: 'Audiobooks',
    absLibraryId,
    destinationPath: destinationPath || process.env.MEDIA_DIR || '/media/audiobooks',
    isDefault: true,
    triggerScanAfterImport: scan === 'true',
    enabled: true,
    implicit: true,
  };
}

export async function listConfiguredAudiobookshelfLibraries(): Promise<ResolvedAudiobookshelfLibrary[]> {
  const delegate = (prisma as any).audiobookshelfLibrary;
  const rows = delegate ? await delegate.findMany({ orderBy: [{ isDefault: 'desc' }, { displayName: 'asc' }] }) : [];
  if (rows.length) return rows.map((row: any) => ({ ...row, implicit: false }));
  const implicit = await getImplicitLibrary();
  return implicit ? [implicit] : [];
}

/** Materialize today's single-library settings only when multi-library is first enabled. */
export async function ensurePrimaryAudiobookshelfLibrary(): Promise<void> {
  if (await prisma.audiobookshelfLibrary.count()) return;
  const implicit = await getImplicitLibrary();
  if (!implicit) return;
  await prisma.$transaction(async tx => {
    const primary = await tx.audiobookshelfLibrary.create({ data: {
      displayName: implicit.displayName,
      absLibraryId: implicit.absLibraryId,
      destinationPath: implicit.destinationPath,
      isDefault: true,
      triggerScanAfterImport: implicit.triggerScanAfterImport,
    } });
    // Freeze all existing audiobook requests to the destination they used before
    // multi-library mode was enabled, including pending and retrying requests.
    await tx.request.updateMany({
      where: { type: 'audiobook', audiobookshelfLibraryId: null },
      data: { audiobookshelfLibraryId: primary.id },
    });
  });
}

export async function getLibrariesForUser(userId: string): Promise<ResolvedAudiobookshelfLibrary[]> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { role: true, allowedAudiobookshelfLibraries: { select: { libraryId: true } } },
  });
  if (!user) return [];
  const libraries = (await listConfiguredAudiobookshelfLibraries()).filter(l => l.enabled);
  const permissions = user.allowedAudiobookshelfLibraries || [];
  if (user.role === 'admin' || permissions.length === 0) return libraries;
  const allowed = new Set(permissions.map((row: { libraryId: string }) => row.libraryId));
  return libraries.filter(library => library.id !== null && allowed.has(library.id));
}

export async function resolveAudiobookshelfLibrary(userId: string, requestedId?: string | null): Promise<ResolvedAudiobookshelfLibrary> {
  const allowed = await getLibrariesForUser(userId);
  if (!allowed.length) throw new Error('No Audiobookshelf library is available for this user');
  if (requestedId) {
    const selected = allowed.find(library => library.id === requestedId);
    if (!selected) throw new Error('Selected Audiobookshelf library is not available to this user');
    return selected;
  }
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { defaultAudiobookshelfLibraryId: true } });
  return allowed.find(library => library.id === user?.defaultAudiobookshelfLibraryId)
    || allowed.find(library => library.isDefault)
    || allowed[0];
}

export async function resolveRequestAudiobookshelfLibrary(requestId: string, knownRequest?: { userId: string; audiobookshelfLibraryId?: string | null }): Promise<ResolvedAudiobookshelfLibrary> {
  const request = knownRequest || await prisma.request.findUnique({ where: { id: requestId }, select: { userId: true, audiobookshelfLibraryId: true } });
  if (!request) throw new Error(`Request ${requestId} not found`);
  // Stored request destinations remain valid even if user permissions later change.
  if (request.audiobookshelfLibraryId) {
    const row = await (prisma as any).audiobookshelfLibrary.findUnique({ where: { id: request.audiobookshelfLibraryId } });
    if (!row || !row.enabled) throw new Error('The request Audiobookshelf library is unavailable');
    return { ...row, implicit: false };
  }
  const libraries = (await listConfiguredAudiobookshelfLibraries()).filter(library => library.enabled);
  const fallback = libraries.find(library => library.isDefault) || libraries[0];
  if (!fallback) throw new Error('No Audiobookshelf library is configured');
  return fallback;
}

export function validateDestinationPath(destinationPath: string): string {
  if (!path.isAbsolute(destinationPath)) throw new Error('Destination path must be absolute inside the ReadMeABook container');
  const normalized = path.normalize(destinationPath);
  if (normalized === path.parse(normalized).root) throw new Error('Destination path cannot be the filesystem root');
  return normalized;
}
