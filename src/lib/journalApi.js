import { supabase } from './supabase';

// Journal entries are scoped to the signed-in user by Row Level Security.
// All calls use the current Supabase session; no user id is passed to reads.

function toEntry(row) {
  return {
    id: row.id,
    title: row.title,
    body: row.body,
    tags: row.tags || [],
    createdAt: row.created_at,
    location: row.location || null,
    observingTime: row.observing_time || null,
  };
}

export async function fetchEntries() {
  const { data, error } = await supabase
    .from('journal_entries')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return (data || []).map(toEntry);
}

export async function createEntry(entry) {
  const { data, error } = await supabase
    .from('journal_entries')
    .insert({
      title: entry.title,
      body: entry.body,
      tags: entry.tags,
      location: entry.location,
      observing_time: entry.observingTime,
    })
    .select()
    .single();
  if (error) throw error;
  return toEntry(data);
}

export async function updateEntry(id, entry) {
  const { data, error } = await supabase
    .from('journal_entries')
    .update({
      title: entry.title,
      body: entry.body,
      tags: entry.tags,
      location: entry.location,
      observing_time: entry.observingTime,
    })
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return toEntry(data);
}

export async function deleteEntry(id) {
  const { error } = await supabase
    .from('journal_entries')
    .delete()
    .eq('id', id);
  if (error) throw error;
}
