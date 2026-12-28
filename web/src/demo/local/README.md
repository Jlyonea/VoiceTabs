# Músicas locais (modo demonstração)

Esta pasta guarda músicas **só para testes na sua máquina**. Tudo aqui é ignorado pelo git, exceto este README e `louca-de-saudade.chordpro` (versionado a pedido, para levar o arquivo para outra máquina): letras sem licença nunca vão para o GitHub nem para a Vercel. Como o repositório é público, não faça commit desse arquivo com a letra colada. Também não publique um build feito localmente (`web/dist`), porque ele inclui estas músicas.

As músicas aparecem no site quando ele roda em **modo demonstração**, sem `web/.env.local`.

## Arquivo da música: `<nome>.chordpro`

```text
{title: Nome da Música}
{artist: Nome do Artista}
{key: G}
{youtube: https://www.youtube.com/watch?v=XXXXXXXXXXX}
{youtube_offset: 0}

Cole aqui a cifra.
```

| Diretiva | Obrigatória | Uso |
|---|---|---|
| `{title: ...}` | sim | Título |
| `{artist: ...}` | sim | Artista (a URL usa o nome sem acentos: `jorge-mateus`) |
| `{key: ...}` | sim* | Tom original (`G`, `Bb`, `F#m`). *Pode faltar se a cifra colada tiver uma linha `Tom: G` |
| `{youtube: ...}` | não | Link ou id do vídeo oficial |
| `{youtube_offset: ...}` | não | Milissegundos; só importa quando houver melodia (pipeline) |

A cifra pode estar:

- em **ChordPro** (`[G]Letra [D]aqui`, veja [docs/chord-format.md](../../../../docs/chord-format.md)); ou
- no formato **acordes sobre a letra**, como nos sites de cifra. O site converte sozinho:
  - linhas `[Intro]`, `[Refrão]` viram títulos;
  - linhas de tablatura (`E|--3--|`) são ignoradas;
  - a linha `Tom: G` preenche o tom.

Se faltar algo obrigatório, a música não aparece e o motivo é mostrado no console do navegador (F12).

## Melodia (opcional): `<nome>.melody.json`

É o resultado do pipeline (`tools/melody-pipeline`). Com ele, a música ganha o treino de afinação, a sincronia da cifra e o "Descobrir meu tom" baseado na melodia real. O nome deve ser igual ao da cifra, por exemplo `louca-de-saudade.chordpro` e `louca-de-saudade.melody.json`.

Gere com um áudio próprio da música (não baixe do YouTube), a partir de `tools/melody-pipeline`:

```bash
python -m melody_pipeline --local ../../web/src/demo/local/louca-de-saudade.chordpro --audio ~/Musicas/louca-de-saudade.mp3
```

O pipeline lê a cifra do mesmo jeito que o site (inclusive no formato acordes sobre a letra). Ele mostra em que tempo do áudio começa a primeira linha cantada; para o vídeo acompanhar, use `{youtube_offset: <ms em que essa linha começa no vídeo> - <ms do pipeline>}`. Se mudar as linhas da cifra, rode o pipeline de novo.

Depois de criar ou mudar um arquivo, reinicie o `npm run dev` se a música não aparecer.
