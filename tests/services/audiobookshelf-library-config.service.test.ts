import { beforeEach, describe, expect, it, vi } from 'vitest';

const db = vi.hoisted(() => ({
  audiobookshelfLibrary: { findMany: vi.fn(), count: vi.fn(), create: vi.fn(), findUnique: vi.fn() },
  user: { findUnique: vi.fn() },
  request: { findUnique: vi.fn() },
}));
const configGet = vi.hoisted(() => vi.fn());

vi.mock('@/lib/db', () => ({ prisma: db }));
vi.mock('@/lib/services/config.service', () => ({ getConfigService: () => ({ get: configGet }) }));

import { listConfiguredAudiobookshelfLibraries, resolveAudiobookshelfLibrary, resolveRequestAudiobookshelfLibrary, validateDestinationPath } from '@/lib/services/audiobookshelf-library-config.service';

const general = { id: 'general-id', displayName: 'General', absLibraryId: 'abs-general', destinationPath: '/media/general', isDefault: true, triggerScanAfterImport: false, enabled: true, createdAt: new Date(), updatedAt: new Date() };
const kids = { ...general, id: 'kids-id', displayName: 'Kids', absLibraryId: 'abs-kids', destinationPath: '/media/kids', isDefault: false };

describe('Audiobookshelf library configuration', () => {
  beforeEach(() => { vi.clearAllMocks(); db.audiobookshelfLibrary.findMany.mockResolvedValue([]); });

  it('preserves the existing single-library configuration without database rows', async () => {
    configGet.mockImplementation(async key => ({ 'audiobookshelf.library_id': 'legacy-id', media_dir: '/media/audiobooks', 'audiobookshelf.trigger_scan_after_import': 'true' }[key] ?? null));
    await expect(listConfiguredAudiobookshelfLibraries()).resolves.toEqual([expect.objectContaining({ id: null, absLibraryId: 'legacy-id', destinationPath: '/media/audiobooks', isDefault: true, implicit: true })]);
  });

  it('uses a permitted per-user default and rejects a restricted destination', async () => {
    db.audiobookshelfLibrary.findMany.mockResolvedValue([general, kids]);
    db.user.findUnique.mockResolvedValueOnce({ role: 'user', allowedAudiobookshelfLibraries: [{ libraryId: 'kids-id' }] }).mockResolvedValueOnce({ defaultAudiobookshelfLibraryId: 'kids-id' });
    await expect(resolveAudiobookshelfLibrary('user-id')).resolves.toMatchObject({ id: 'kids-id' });
    db.user.findUnique.mockResolvedValue({ role: 'user', allowedAudiobookshelfLibraries: [{ libraryId: 'kids-id' }] });
    await expect(resolveAudiobookshelfLibrary('user-id', 'general-id')).rejects.toThrow('not available');
  });

  it('keeps a request destination stable after user permissions change', async () => {
    db.request.findUnique.mockResolvedValue({ userId: 'user-id', audiobookshelfLibraryId: 'kids-id' });
    db.audiobookshelfLibrary.findUnique.mockResolvedValue(kids);
    await expect(resolveRequestAudiobookshelfLibrary('request-id')).resolves.toMatchObject({ id: 'kids-id', destinationPath: '/media/kids' });
  });

  it('rejects unsafe destination roots', () => {
    expect(() => validateDestinationPath('relative/path')).toThrow('absolute');
    expect(() => validateDestinationPath('/')).toThrow('filesystem root');
    expect(validateDestinationPath('/media/kids/../kids')).toBe('/media/kids');
  });
});
