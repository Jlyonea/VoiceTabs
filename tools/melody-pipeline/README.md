# Pipeline da melodia de referência

Gera a melodia (`song_melodies`) e os tempos da cifra (`song_line_timings`) de uma música a partir de um arquivo de áudio **próprio** do admin. O áudio fica só na máquina local: nunca é enviado ao Supabase nem ao GitHub. Não use áudio baixado do YouTube (termos de uso).

## Etapas

1. Lê a cifra do Supabase ou de um arquivo (`--local` ou `--sheet`). Arquivos no formato acordes sobre a letra são convertidos para ChordPro igual ao site (`chords_over_lyrics.py`, mesmo fixture do TypeScript), para os índices das linhas baterem.
2. **Demucs** (`htdemucs`, duas trilhas) separa a voz.
3. **Basic Pitch** transcreve as notas da voz. A limpeza deixa uma nota por vez:
   - remove notas com menos de 80 ms e fora da extensão da voz (C2 a C7);
   - em sobreposições, a nota mais forte fica com o trecho;
   - junta notas iguais separadas por menos de 50 ms.
4. **faster-whisper** reconhece as palavras com o tempo de cada uma.
5. As palavras são alinhadas com a letra da cifra; as não reconhecidas têm o tempo interpolado. Linhas só de acordes são distribuídas entre as linhas vizinhas.
6. Envia o resultado ao Supabase (service role).

## Instalação

Requer Python 3.10 ou 3.11 (as dependências de áudio ainda não suportam todas as versões novas), `ffmpeg` e cerca de 3 GB de espaço para os modelos. GPU é opcional. **Mac com Apple Silicon (M1/M2/M3...): use Python 3.10**, a única versão suportada pelo Basic Pitch nesses Macs. O passo a passo completo para o Mac está no vault (`ambientes/pessoal/projetos/VoiceTabs-pipeline-mac.md`).

```bash
cd tools/melody-pipeline
python3.10 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
```

## Uso com música local (modo demonstração, sem Supabase)

Para as músicas de `web/src/demo/local` (veja o README dessa pasta). Rode a partir de `tools/melody-pipeline`:

```bash
python -m melody_pipeline --local ../../web/src/demo/local/louca-de-saudade.chordpro --audio ~/Musicas/louca-de-saudade.mp3
```

- Salva `louca-de-saudade.melody.json` ao lado da cifra (ou no caminho de `--out`); nada é enviado.
- Avisa se falta título, artista ou tom (o site esconde a música até corrigir).
- Mostra em que tempo do áudio começa a primeira linha cantada. Para o vídeo acompanhar a cifra, use no arquivo da música `{youtube_offset: <ms em que a primeira linha começa no vídeo> - <ms mostrado pelo pipeline>}`.
- Se mudar as linhas da cifra depois, rode de novo: os tempos são guardados pelo índice da linha.

## Uso com o Supabase

As chaves ficam só em variáveis de ambiente (nunca no repositório). A service role key está em Supabase > Project Settings > API.

```bash
export SUPABASE_URL=https://seu-projeto.supabase.co
export SUPABASE_SERVICE_ROLE_KEY=...

python -m melody_pipeline --song-id 12 --audio ~/Musicas/minha-musica.mp3 --out output/12.json
```

| Opção | Uso |
|---|---|
| `--song-id` | Id da música (a tela de edição da música, em **Melodia e sincronização**, mostra o comando pronto). Obrigatório sem `--local` |
| `--audio` | Arquivo de áudio (mp3, wav, flac...) |
| `--local` | Música local do modo demonstração (`.chordpro`); implica `--no-upload` e salva `<nome>.melody.json` ao lado |
| `--sheet` | Cifra local (ChordPro ou acordes sobre a letra), em vez da cadastrada no Supabase |
| `--vocals` | Voz já separada (pula o Demucs) |
| `--out` | Salva o JSON do resultado |
| `--no-upload` | Não envia ao Supabase (com `--sheet`, nem precisa das variáveis) |
| `--language` | Idioma da letra para o Whisper (padrão `pt`) |
| `--whisper-model` | Modelo do faster-whisper (padrão `small`; `medium` é mais preciso e mais lento) |
| `--work-dir` | Pasta para os arquivos do Demucs (padrão: temporária) |

Depois de enviar, abra a música no admin e ajuste o offset em **Ajuste do vídeo**.

Formato do resultado: [docs/melody-format.md](../../docs/melody-format.md).

## Testes

```bash
python -m pytest
```

Os testes cobrem o parser e o conversor da cifra (com os fixtures compartilhados com o site), a limpeza das notas, o alinhamento e as opções da linha de comando. Eles não precisam do Demucs, do Basic Pitch nem do Whisper.
