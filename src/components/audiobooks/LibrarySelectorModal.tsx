'use client';

import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import { fetchWithAuth } from '@/lib/utils/api';

export interface RequestLibrary { id: string | null; displayName: string; destinationPath: string; }

export function useRequestLibraries() {
  const { data } = useSWR('/api/audiobookshelf/libraries', (url: string) => fetchWithAuth(url).then(r => r.json()));
  return { libraries: (data?.libraries || []) as RequestLibrary[], defaultLibraryId: data?.defaultLibraryId ?? null, multiple: data?.multiple === true };
}

export function LibrarySelectorModal({ isOpen, onClose, onSelect, libraries, defaultLibraryId }: {
  isOpen: boolean; onClose: () => void; onSelect: (libraryId: string | null) => Promise<void> | void;
  libraries: RequestLibrary[]; defaultLibraryId: string | null;
}) {
  const [selected, setSelected] = useState('');
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => { if (isOpen) setSelected(defaultLibraryId || libraries[0]?.id || ''); }, [isOpen, defaultLibraryId, libraries]);
  const submit = async () => { setSubmitting(true); try { await onSelect(selected || null); onClose(); } finally { setSubmitting(false); } };
  return <Modal isOpen={isOpen} onClose={onClose} title="Choose destination library" size="sm">
    <div className="space-y-4">
      <select value={selected} onChange={event => setSelected(event.target.value)} className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800">
        {libraries.map(library => <option key={library.id || 'default'} value={library.id || ''}>{library.displayName}</option>)}
      </select>
      <div className="flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={submitting}>Request</Button></div>
    </div>
  </Modal>;
}
