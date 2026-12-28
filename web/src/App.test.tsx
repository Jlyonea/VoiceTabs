import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { App } from './App';
import { AuthProvider } from './auth/AuthProvider';
import { DEMO_SONG_DETAILS } from './demo/demoCatalog';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <App />
      </AuthProvider>
    </MemoryRouter>,
  );
}

const demoSongPath = `/${DEMO_SONG_DETAILS.song.artist.slug}/${DEMO_SONG_DETAILS.song.slug}`;

// Tests run without web/.env.local, so the site uses the demo catalog.
describe('App in demo mode', () => {
  it('finds the demo song on the home page', async () => {
    renderAt('/?q=estrelas');
    expect(await screen.findByRole('link', { name: /Escala das Estrelas/ })).toBeTruthy();
  });

  it('opens the demo song with its chord sheet and tabs', async () => {
    renderAt(demoSongPath);
    expect(await screen.findByRole('heading', { name: /Escala das Estrelas/ })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Descobrir meu tom' })).toBeTruthy();
    await userEvent.click(screen.getByRole('tab', { name: 'Treinar afinação' }));
    expect(screen.getByRole('tab', { name: 'Treinar afinação' }).getAttribute('aria-selected')).toBe('true');
  });

  it('shows the not found page for unknown songs', async () => {
    renderAt('/voicetabs-demo/nao-existe');
    expect(await screen.findByText(/não encontrad/i)).toBeTruthy();
  });
});
