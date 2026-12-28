# Formato da cifra (ChordPro simplificado)

A cifra de cada música fica em `chord_sheets.content`, em um subconjunto do formato ChordPro.

## Regras

| Elemento | Exemplo | Resultado |
|---|---|---|
| Acorde na letra | `[G]Letra [D]aqui` | O acorde aparece sobre a palavra seguinte |
| Linha só de acordes | `[C]  [G]  [Am]` | Linha de acordes (intro, solo) |
| Seção | `{start_of_verse: Parte 1}` ... `{end_of_verse}` | Bloco com título; também `chorus` e `bridge` |
| Formas curtas | `{sov}` `{eov}` `{soc}` `{eoc}` `{sob}` `{eob}` | Mesmo que as formas longas |
| Comentário visível | `{comment: Repete 2x}` ou `{c: Repete 2x}` | Texto em destaque para o leitor |
| Comentário oculto | `# anotação` | Ignorado |
| Outras diretivas | `{title: ...}`, `{key: ...}` | Ignoradas (título e tom ficam na tabela `songs`) |
| Linha em branco | | Espaço entre linhas |

Acordes aceitos: raiz (`C`, `C#`, `Db`...), qualidade (`m`, `7`, `maj7`, `m7(b5)`, `sus4`, `dim`, `°`, `9`, `add9`...) e baixo (`G/B`). Acordes que o parser não entende são mostrados como estão e não mudam ao transpor; o editor do admin avisa quando isso acontece.

## Índice das linhas (sincronia)

Cada linha de conteúdo (com letra ou só com acordes) recebe um índice sequencial, começando em 0. Diretivas, comentários e linhas em branco não contam. Esse índice é a chave de `song_line_timings.line_index`.

A mesma regra está implementada em dois lugares, que precisam continuar iguais:

- `web/src/domain/chordpro.ts` (site);
- `tools/melody-pipeline/melody_pipeline/chordpro.py` (pipeline).

Os testes dos dois lados conferem o arquivo compartilhado `docs/fixtures/chordpro-lines.json`. Ao mudar uma regra, atualize os dois parsers e o fixture.

O mesmo vale para o conversor "acordes sobre a letra" usado nas músicas locais (`web/src/domain/chordsOverLyrics.ts` e `tools/melody-pipeline/melody_pipeline/chords_over_lyrics.py`), conferido por `docs/fixtures/chords-over-lyrics.json`.

> Se a cifra for editada depois de gerar os tempos e o número de linhas mudar, o editor do admin avisa: rode o pipeline de novo.
