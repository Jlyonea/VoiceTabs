import { requireSupabase } from '../lib/supabase';

interface QueryError {
  message: string;
  code?: string;
}

interface QueryResult<T> {
  data: T | null;
  error: QueryError | null;
}

/** Turns common Postgres errors into messages the user understands. */
export function friendlyErrorMessage(error: QueryError): string {
  const message = error.message ?? '';
  if (error.code === '23505' || /duplicate key/i.test(message)) {
    return 'Já existe um registro com esses dados (verifique o slug).';
  }
  if (error.code === '23503' || /foreign key/i.test(message)) {
    return 'O registro está em uso por outros dados e não pode ser alterado/removido.';
  }
  if (error.code === '23514' || /check constraint/i.test(message)) {
    return 'Algum campo tem um valor inválido.';
  }
  if (error.code === '42501' || /row-level security|permission denied/i.test(message)) {
    return 'Você não tem permissão para esta ação.';
  }
  return message || 'Erro inesperado.';
}

export async function unwrap<T>(query: PromiseLike<QueryResult<T>>): Promise<T> {
  const { data, error } = await query;
  if (error) {
    throw new Error(friendlyErrorMessage(error));
  }
  return data as T;
}

export async function execute(query: PromiseLike<{ error: QueryError | null }>): Promise<void> {
  const { error } = await query;
  if (error) {
    throw new Error(friendlyErrorMessage(error));
  }
}

export function db() {
  return requireSupabase();
}

/** PostgREST returns one-to-one embeds as an object, but older relations may come as arrays. */
export function single<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) {
    return value[0] ?? null;
  }
  return value ?? null;
}
