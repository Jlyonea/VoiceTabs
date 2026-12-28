# VoiceTabs

Site de cifras para violão e guitarra, no estilo do CifraClub, com um diferencial: **o usuário canta e o site encontra o tom da voz dele**, gerando a cifra já transposta. Também tem um treino de afinação que toca a música e mostra, em tempo real, se a voz deve subir ou descer.

## Funcionalidades

- **Cifra** com acordes sobre a letra, troca de tom (meio em meio tom ou escolhendo a tonalidade) e capotraste com sugestão de formas fáceis.
- **Descobrir meu tom:** o usuário canta a música a capela; o site compara as notas cantadas com a melodia de referência e sugere o tom (com ajuste manual). Usuários logados salvam o tom por música.
- **Treinar afinação:** com fone de ouvido, a música toca no tom original (YouTube ou guia sintetizado), a cifra acompanha a linha atual e o site mostra a nota esperada, os cents e uma seta para subir ou descer.
- **Afinador** com nota e cents, para treinar a voz ou afinar o instrumento.
- **Admin:** artistas, músicas, editor de cifra com prévia, publicação e ajuste do vídeo.

O áudio do microfone é processado só no navegador e nunca é enviado.

## Estrutura

| Pasta | Conteúdo |
|---|---|
| `web/` | SPA em Vite + React + TypeScript (Bootstrap, Supabase JS, pitchy) |
| `web/src/domain/` | Teoria musical, ChordPro, detecção de tom e sincronia (puro e testado) |
| `web/src/audio/` | Microfone, AudioWorklet e detecção de pitch |
| `web/src/player/` | YouTube IFrame API, relógio e guia sintetizado |
| `supabase/` | Migrations (tabelas, RLS) e seed de demonstração |
| `tools/melody-pipeline/` | Script Python que extrai a melodia e os tempos de um áudio próprio |
| `docs/` | Formatos e guia de publicação |

## Como rodar

Requer Node 20.19+ ou 22.12+.

```bash
cd web
npm install
npm run dev        # http://localhost:5173
```

Sem `web/.env.local` o site roda em **modo demonstração**, com uma música de exemplo (melodia de domínio público) e sem login. Para testar outras músicas sem banco, coloque arquivos em `web/src/demo/local/` (ignorados pelo git, exceto o modelo `louca-de-saudade.chordpro`; veja o [README da pasta](web/src/demo/local/README.md)). Para usar o Supabase, copie `web/.env.example` para `web/.env.local` e preencha as variáveis (veja [docs/deploy.md](docs/deploy.md)).

| Comando (em `web/`) | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm test` | Testes (Vitest) |
| `npm run build` | Checagem de tipos e build de produção |

## Conteúdo e direitos

- Letras sem licença servem **só para testes locais**, em `supabase/seed.local.sql` (ignorado pelo git). Nunca vão para o GitHub nem para produção.
- Nada é copiado do CifraClub nem de outros sites.
- O pipeline usa áudio próprio do admin; o áudio não é enviado a lugar nenhum. Não baixamos áudio do YouTube.

## Documentação

- [Formato da cifra](docs/chord-format.md)
- [Formato da melodia e dos tempos](docs/melody-format.md)
- [Pipeline da melodia](tools/melody-pipeline/README.md)
- [Publicação (Supabase + Vercel)](docs/deploy.md)
