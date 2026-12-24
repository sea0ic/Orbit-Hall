import { useState, useEffect, useCallback } from 'react';
import { fetchEntries, createEntry, updateEntry, deleteEntry } from '../lib/journalApi';

const STORAGE_KEY = 'nsj_journal_entries';

function loadLocal() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]'); }
  catch { return []; }
}
function saveLocal(entries) { localStorage.setItem(STORAGE_KEY, JSON.stringify(entries)); }

export function useJournal(userId) {
  const [entries, setEntries] = useState([]);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!userId) {
        if (alive) setEntries(loadLocal());
        return;
      }
      setSyncing(true);
      const local = loadLocal();
      if (local.length > 0) {
        for (const e of local) {
          try {
            await createEntry({
              title: e.title, body: e.body, tags: e.tags,
              location: e.location, observingTime: e.observingTime,
            });
          } catch { /* leave entry local if migration fails */ }
        }
        localStorage.removeItem(STORAGE_KEY);
      }
      try {
        const rows = await fetchEntries();
        if (alive) setEntries(rows);
      } catch {
        if (alive) setEntries(loadLocal());
      }
      if (alive) setSyncing(false);
    })();
    return () => { alive = false; };
  }, [userId]);

  const add = useCallback(async (entry) => {
    if (userId) {
      try {
        const created = await createEntry(entry);
        setEntries(prev => [created, ...prev]);
        return created;
      } catch { /* fall back to local storage */ }
    }
    const local = { id: Date.now().toString(), createdAt: new Date().toISOString(), ...entry };
    setEntries(prev => {
      const next = [local, ...prev];
      saveLocal(next);
      return next;
    });
    return local;
  }, [userId]);

  const edit = useCallback(async (id, patch) => {
    if (userId) {
      try {
        const updated = await updateEntry(id, patch);
        setEntries(prev => prev.map(e => e.id === id ? updated : e));
        return updated;
      } catch { /* fall back to local storage */ }
    }
    setEntries(prev => {
      const next = prev.map(e => e.id === id
        ? { ...e, ...patch, updatedAt: new Date().toISOString() }
        : e);
      saveLocal(next);
      return next;
    });
  }, [userId]);

  const remove = useCallback(async (id) => {
    setEntries(prev => {
      const next = prev.filter(e => e.id !== id);
      if (!userId) saveLocal(next);
      return next;
    });
    if (userId) {
      try { await deleteEntry(id); } catch { /* keep UI in sync even if cloud delete fails */ }
    }
  }, [userId]);

  return { entries, syncing, add, edit, remove };
}
