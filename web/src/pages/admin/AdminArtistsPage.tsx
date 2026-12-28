import { useState, type FormEvent } from 'react';
import { createArtist, deleteArtist, listArtists, updateArtist } from '../../api/admin';
import type { Artist } from '../../api/types';
import { EmptyState, ErrorAlert, LoadingState, SuccessAlert } from '../../components/common/Feedback';
import { slugify, validateSlug } from '../../domain/slug';
import { errorMessage, useAsync } from '../../hooks/useAsync';

interface ArtistFormProps {
  initial?: Artist;
  submitLabel: string;
  onSubmit: (name: string, slug: string) => Promise<void>;
  onCancel?: () => void;
}

function ArtistForm({ initial, submitLabel, onSubmit, onCancel }: ArtistFormProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [slug, setSlug] = useState(initial?.slug ?? '');
  const [slugEdited, setSlugEdited] = useState(Boolean(initial));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError('Informe o nome do artista.');
      return;
    }
    const slugError = validateSlug(slug, 'artist');
    if (slugError) {
      setError(slugError);
      return;
    }
    setSaving(true);
    try {
      await onSubmit(name, slug);
      if (!initial) {
        setName('');
        setSlug('');
        setSlugEdited(false);
      }
    } catch (reason) {
      setError(errorMessage(reason));
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <ErrorAlert message={error} />
      <div className="row g-2 align-items-end">
        <div className="col-md-5">
          <label className="form-label small" htmlFor={`artist-name-${initial?.id ?? 'new'}`}>
            Nome
          </label>
          <input
            id={`artist-name-${initial?.id ?? 'new'}`}
            className="form-control form-control-sm"
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              if (!slugEdited) {
                setSlug(slugify(event.target.value));
              }
            }}
          />
        </div>
        <div className="col-md-4">
          <label className="form-label small" htmlFor={`artist-slug-${initial?.id ?? 'new'}`}>
            Endereço (slug)
          </label>
          <input
            id={`artist-slug-${initial?.id ?? 'new'}`}
            className="form-control form-control-sm"
            value={slug}
            onChange={(event) => {
              setSlug(event.target.value);
              setSlugEdited(true);
            }}
          />
        </div>
        <div className="col-md-3 d-flex gap-2">
          <button type="submit" className="btn btn-sm btn-brand" disabled={saving}>
            {saving ? 'Salvando...' : submitLabel}
          </button>
          {onCancel && (
            <button type="button" className="btn btn-sm btn-link link-secondary" onClick={onCancel}>
              Cancelar
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

export function AdminArtistsPage() {
  const { data, error, loading, reload } = useAsync(() => listArtists(), []);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  async function handleDelete(artist: Artist) {
    if (!window.confirm(`Excluir o artista "${artist.name}"? Só é possível se ele não tiver músicas.`)) {
      return;
    }
    setActionError(null);
    setSuccess(null);
    try {
      await deleteArtist(artist.id);
      setSuccess('Artista excluído.');
      reload();
    } catch (reason) {
      setActionError(errorMessage(reason));
    }
  }

  return (
    <>
      <div className="panel mb-4">
        <h2 className="h5 mb-3">Novo artista</h2>
        <ArtistForm
          submitLabel="Cadastrar"
          onSubmit={async (name, slug) => {
            setSuccess(null);
            await createArtist({ name, slug });
            setSuccess('Artista cadastrado.');
            reload();
          }}
        />
      </div>

      <h2 className="h5 mb-3">Artistas</h2>
      <ErrorAlert message={error ?? actionError} />
      <SuccessAlert message={success} />
      {loading ? (
        <LoadingState />
      ) : !data || data.length === 0 ? (
        <EmptyState>Nenhum artista cadastrado.</EmptyState>
      ) : (
        <ul className="list-group">
          {data.map((artist) => (
            <li key={artist.id} className="list-group-item">
              {editingId === artist.id ? (
                <ArtistForm
                  initial={artist}
                  submitLabel="Salvar"
                  onCancel={() => setEditingId(null)}
                  onSubmit={async (name, slug) => {
                    await updateArtist(artist.id, { name, slug });
                    setEditingId(null);
                    reload();
                  }}
                />
              ) : (
                <div className="d-flex align-items-center gap-2">
                  <span className="fw-semibold">{artist.name}</span>
                  <span className="text-secondary small">/{artist.slug}</span>
                  <button type="button" className="btn btn-sm btn-link link-brand ms-auto" onClick={() => setEditingId(artist.id)}>
                    Editar
                  </button>
                  <button type="button" className="btn btn-sm btn-link link-danger" onClick={() => handleDelete(artist)}>
                    Excluir
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
