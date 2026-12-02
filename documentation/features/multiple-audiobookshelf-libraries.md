# Multiple Audiobookshelf Libraries

**Status:** ✅ Implemented | Optional multi-library destinations with unchanged single-library defaults

## Overview
Existing installations continue using `audiobookshelf.library_id`, `media_dir`, and the existing scan toggle. Additional library mappings activate destination selection.

## Key Details
- Mapping: display name, ABS library ID, ReadMeABook container destination, enabled/default flags, per-library scan toggle
- Discovery: authenticated `GET /api/libraries`; only `mediaType: book` entries are offered
- Requests: selected mapping stored in `requests.audiobookshelf_library_id`; legacy null values resolve to the default
- Users: null default uses global default; no access rows means unrestricted; explicit rows restrict available destinations
- Organization: audiobook path template is applied beneath the selected mapping destination
- Scan: `POST /api/libraries/{absLibraryId}/scan` only when that mapping enables scan-after-import
- Availability: full/manual scans index every enabled mapping; lightweight recently-added polling remains limited to the newest items
- Adding an enabled mapping queues an initial full scan so existing books become globally available in search results
- Manual admin library scans aggregate results from every enabled ABS library; explicit scan jobs remain library-specific

## Mount Example
```yaml
volumes:
  - /host/general:/media/general
  - /host/kids:/media/kids
  - /host/romance:/media/romance
  - /host/zeke:/media/zeke
```

The ABS `folders[].fullPath` is informational because ABS and ReadMeABook containers may use different paths for the same host folder.

## Related
- [Settings](../settings-pages.md)
- [File organization](../phase3/file-organization.md)
- [Docker](../deployment/docker.md)
