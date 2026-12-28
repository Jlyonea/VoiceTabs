import { db, execute, unwrap } from './client';
import type { Profile, Role } from './types';

interface ProfileRow {
  id: string;
  display_name: string;
  role: Role;
}

export async function getProfile(id: string): Promise<Profile | null> {
  const row = await unwrap<ProfileRow | null>(
    db().from('profiles').select('id, display_name, role').eq('id', id).maybeSingle(),
  );
  return row ? { id: row.id, displayName: row.display_name, role: row.role } : null;
}

export async function updateDisplayName(id: string, displayName: string): Promise<void> {
  await execute(
    db()
      .from('profiles')
      .update({ display_name: displayName.trim(), updated_at: new Date().toISOString() })
      .eq('id', id),
  );
}
