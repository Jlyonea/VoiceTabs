import { Route, Routes } from 'react-router-dom';
import { RequireAdmin, RequireAuth } from './auth/guards';
import { SiteLayout } from './components/layout/SiteLayout';
import { AccountPage } from './pages/AccountPage';
import { AdminArtistsPage } from './pages/admin/AdminArtistsPage';
import { AdminLayout } from './pages/admin/AdminLayout';
import { AdminSongEditPage } from './pages/admin/AdminSongEditPage';
import { AdminSongsPage } from './pages/admin/AdminSongsPage';
import { ArtistPage } from './pages/ArtistPage';
import { HomePage } from './pages/HomePage';
import { LoginPage } from './pages/LoginPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { SignUpPage } from './pages/SignUpPage';
import { SongPage } from './pages/SongPage';
import { TunerPage } from './pages/TunerPage';

export function App() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<HomePage />} />
        <Route path="afinador" element={<TunerPage />} />
        <Route path="entrar" element={<LoginPage />} />
        <Route path="cadastro" element={<SignUpPage />} />
        <Route
          path="minha-conta"
          element={
            <RequireAuth>
              <AccountPage />
            </RequireAuth>
          }
        />
        <Route
          path="admin"
          element={
            <RequireAdmin>
              <AdminLayout />
            </RequireAdmin>
          }
        >
          <Route index element={<AdminSongsPage />} />
          <Route path="musicas/nova" element={<AdminSongEditPage />} />
          <Route path="musicas/:id" element={<AdminSongEditPage />} />
          <Route path="artistas" element={<AdminArtistsPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
        {/* Artist and song pages use the root paths (/:artist/:song); fixed pages above are reserved slugs. */}
        <Route path=":artistSlug" element={<ArtistPage />} />
        <Route path=":artistSlug/:songSlug" element={<SongPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
