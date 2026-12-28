# Formato da melodia e dos tempos

Os dois são gerados pelo pipeline (`tools/melody-pipeline`) a partir de um áudio próprio do admin.

## `song_melodies`

| Coluna | Conteúdo |
|---|---|
| `notes` | Lista JSON de notas, em ordem e sem sobreposição |
| `range_low` / `range_high` | Nota MIDI mais grave e mais aguda da melodia |
| `source` | Origem (nome do arquivo de áudio ou `demo`) |

Cada nota:

```json
{ "startMs": 3600, "durationMs": 550, "midi": 60 }
```

- `startMs`: início em milissegundos no **tempo da melodia** (o tempo do áudio usado no pipeline).
- `durationMs`: duração (> 0).
- `midi`: altura da nota (60 = Dó central, C4).

O site usa a melodia para:

- **Descobrir meu tom:** compara as notas cantadas com as da melodia, nos 12 deslocamentos possíveis, e com a extensão vocal.
- **Treinar afinação:** mostra a nota esperada em cada instante e quantos cents o usuário está acima ou abaixo.

## `song_line_timings`

Uma linha por linha de conteúdo da cifra (veja [chord-format.md](chord-format.md)):

| Coluna | Conteúdo |
|---|---|
| `line_index` | Índice da linha na cifra |
| `start_ms` | Início da linha, no tempo da melodia |
| `chord_times` | Lista JSON com o tempo de cada acorde da linha, na ordem (ou `null` se desconhecido) |

## Tempo da melodia x tempo do vídeo

O áudio do admin e o vídeo do YouTube podem não começar no mesmo ponto. A diferença fica em `songs.youtube_offset_ms`:

```
tempo da melodia = tempo do vídeo - youtube_offset_ms
```

O admin ajusta esse valor na tela de edição da música, em **Ajuste do vídeo**. Músicas sem vídeo tocam um guia sintetizado da melodia, com offset 0.
