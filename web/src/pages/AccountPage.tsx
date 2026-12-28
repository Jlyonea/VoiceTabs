import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { updateDisplayName } from '../api/profiles';
import { deleteUserSongKey, listUserSongKeys } from '../api/userKeys';
import { useAuth } from '../auth/AuthProvider';
import { validateDisplayName, validatePassword } from '../auth/validation';
import { EmptyState, ErrorAlert, LoadingState, SuccessAlert } from '../components/common/Feedback';
import { PageHeader } from '../components/common/PageHeader';
import { keyName, parseKey, transposeKey } from '../domain/keys';
import { errorMessage, useAsync } from '../hooks/useAsync';
import { requireSupabase } from '../lib/supabase';

function ProfileForm() {
  const { session, profile, refreshProfile } = useAuth();
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDisplayName(profile?.displayName ?? '');
  }, [profile]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (!session) {
      return;
    }
    setError(null);
    setSuccess(null);
    const validationError = validateDisplayName(displayName);
    if (validationError) {
      setError(validationError);
      return;
    }
    setSaving(true);
    try {
      await updateDisplayName(session.user.id, displayName);
      await refreshProfile();
      setSuccess('Perfil atualizado.');
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel h-100" onSubmit={handleSubmit}>
      <h2 className="h5 mb-3">Perfil</h2>
      <ErrorAlert message={error} />
      <SuccessAlert message={success} />
      <div className="mb-3">
        <label htmlFor="account-email" className="form-label">
          E-mail
        </label>
        <input id="account-email" className="form-control" value={session?.user.email ?? ''} disabled readOnly />
      </div>
      <div className="mb-4">
        <label htmlFor="account-name" className="form-label">
          Nome
        </label>
        <input
          id="account-name"
          className="form-control"
          required
          maxLength={60}
          value={displayName}
          onChange={(event) => setDisplayName(event.target.value)}
          autoComplete="name"
        />
      </div>
      <button type="submit" className="btn btn-brand" disabled={saving}>
        {saving ? 'Salvando...' : 'Salvar perfil'}
      </button>
    </form>
  );
}

function PasswordForm() {
  const { passwordRecovery } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSuccess(null);
    const passwordError = validatePassword(password, confirmation);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setSaving(true);
    try {
      const { error: updateError } = await requireSupabase().auth.updateUser({ password });
      if (updateError) {
        throw updateError;
      }
      setPassword('');
      setConfirmation('');
      setSuccess('Senha alterada.');
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="panel h-100" onSubmit={handleSubmit}>
      <h2 className="h5 mb-3">Trocar senha</h2>
      {passwordRecovery && <div className="alert alert-info small">Defina sua nova senha abaixo.</div>}
      <ErrorAlert message={error} />
      <SuccessAlert message={success} />
      <div className="mb-3">
        <label htmlFor="account-password" className="form-label">
          Nova senha
        </label>
        <input
          id="account-password"
          type="password"
          className="form-control"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          autoComplete="new-password"
        />
      </div>
      <div className="mb-4">
        <label htmlFor="account-password-confirmation" className="form-label">
          Confirmar nova senha
        </label>
        <input
          id="account-password-confirmation"
          type="password"
          className="form-control"
          required
          value={confirmation}
          onChange={(event) => setConfirmation(event.target.value)}
          autoComplete="new-password"
        />
      </div>
      <button type="submit" className="btn btn-brand" disabled={saving}>
        {saving ? 'Salvando...' : 'Trocar senha'}
      </button>
    </form>
  );
}

function SavedKeys() {
  const { data, error, loading, reload } = useAsync(() => listUserSongKeys(), []);
  const [actionError, setActionError] = useState<string | null>(null);

  async function handleDelete(songId: number) {
    setActionError(null);
    try {
      await deleteUserSongKey(songId);
      reload();
    } catch (reason) {
      setActionError(errorMessage(reason));
    }
  }

  return (
    <div className="panel">
      <h2 className="h5 mb-3">Meus tons salvos</h2>
      <ErrorAlert message={error ?? actionError} />
      {loading ? (
        <LoadingState />
      ) : !data || data.length === 0 ? (
        <EmptyState>Você ainda não salvou o seu tom em nenhuma música.</EmptyState>
      ) : (
        <div className="table-responsive">
          <table className="table align-middle mb-0">
            <thead>
              <tr>
                <th>Música</th>
                <th>Tom original</th>
                <th>Seu tom</th>
                <th>Capotraste</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((entry) => {
                const original = parseKey(entry.song.originalKey);
                const yours = original ? keyName(transposeKey(original, entry.semitoneOffset)) : '—';
                return (
                  <tr key={entry.songId}>
                    <td>
                      <Link to={`/${entry.song.artistSlug}/${entry.song.slug}`} className="link-brand">
                        {entry.song.title}
                      </Link>
                      <div className="small text-secondary">{entry.song.artistName}</div>
                    </td>
                    <td>{entry.song.originalKey}</td>
                    <td className="fw-semibold">{yours}</td>
                    <td>{entry.capo > 0 ? `casa ${entry.capo}` : '—'}</td>
                    <td className="text-end">
                      <button type="button" className="btn btn-sm btn-link link-danger" onClick={() => handleDelete(entry.songId)}>
                        Remover
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function AccountPage() {
  const { loading } = useAuth();
  return (
    <>
      <PageHeader title="Minha conta" subtitle="Seus dados de acesso e os tons salvos." />
      {loading ? (
        <LoadingState />
      ) : (
        <div className="row g-4">
          <div className="col-lg-6">
            <ProfileForm />
          </div>
          <div className="col-lg-6">
            <PasswordForm />
          </div>
          <div className="col-12">
            <SavedKeys />
          </div>
        </div>
      )}
    </>
  );
}
