"""Command line: python -m melody_pipeline --song-id 1 --audio musica.mp3

Local songs (demo mode): python -m melody_pipeline --local web/src/demo/local/musica.chordpro --audio musica.mp3
"""

from __future__ import annotations

import argparse
import json
import tempfile
from pathlib import Path
from typing import Sequence

from melody_pipeline.alignment import MIN_MATCHED_RATIO, LineTiming, align_lines
from melody_pipeline.chordpro import ContentLine, parse_content_lines
from melody_pipeline.chords_over_lyrics import chords_over_lyrics_to_chordpro
from melody_pipeline.local_song import local_song_problems, melody_path_for
from melody_pipeline.notes import clean_monophonic
from melody_pipeline.result import build_result


def parse_args(argv: Sequence[str] | None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        prog="python -m melody_pipeline",
        description="Extrai a melodia de referência e os tempos da cifra a partir de um áudio próprio.",
    )
    parser.add_argument("--song-id", type=int, help="id da música no Supabase (obrigatório sem --local)")
    parser.add_argument("--audio", type=Path, required=True, help="arquivo de áudio da música (nunca é enviado)")
    parser.add_argument(
        "--local",
        type=Path,
        help="música local do modo demonstração (.chordpro); salva <nome>.melody.json ao lado, sem Supabase",
    )
    parser.add_argument("--sheet", type=Path, help="cifra local; sem ela, a cifra é lida do Supabase")
    parser.add_argument("--vocals", type=Path, help="voz já separada (pula o Demucs)")
    parser.add_argument("--out", type=Path, help="salva o resultado em JSON")
    parser.add_argument("--no-upload", action="store_true", help="não envia o resultado ao Supabase")
    parser.add_argument("--language", default="pt", help="idioma da letra para o Whisper (padrão: pt)")
    parser.add_argument("--whisper-model", default="small", help="modelo do faster-whisper (padrão: small)")
    parser.add_argument("--work-dir", type=Path, help="pasta para os arquivos do Demucs (padrão: temporária)")
    args = parser.parse_args(argv)
    if args.local is not None:
        if args.song_id is not None or args.sheet is not None:
            parser.error("--local não combina com --song-id nem com --sheet")
        args.sheet = args.local
        args.no_upload = True
        args.song_id = 0
        args.out = args.out or melody_path_for(args.local)
    elif args.song_id is None:
        parser.error("informe --song-id (música do Supabase) ou --local (música local)")
    return args


def read_sheet_file(path: Path) -> str:
    """Reads a sheet file the way the site reads local songs (chords above the lyrics are converted)."""
    return chords_over_lyrics_to_chordpro(path.read_text(encoding="utf-8-sig")).source


def first_sung_line_ms(lines: Sequence[ContentLine], timings: Sequence[LineTiming]) -> int | None:
    lyrics_lines = {line.index for line in lines if line.kind == "lyrics"}
    starts = [timing.start_ms for timing in timings if timing.line_index in lyrics_lines]
    return min(starts) if starts else None


def format_ms(value: int) -> str:
    minutes, milliseconds = divmod(round(value / 100) * 100, 60_000)
    return f"{minutes}:{milliseconds / 1000:04.1f}"


def main(argv: Sequence[str] | None = None) -> int:
    args = parse_args(argv)
    try:
        return run(args)
    except (RuntimeError, ValueError, OSError) as error:
        print(f"Erro: {error}")
        return 1


def run(args: argparse.Namespace) -> int:
    if not args.audio.is_file():
        print(f"Arquivo de áudio não encontrado: {args.audio}")
        return 2
    if args.sheet is not None and not args.sheet.is_file():
        print(f"Cifra não encontrada: {args.sheet}")
        return 2

    needs_supabase = args.sheet is None or not args.no_upload
    client = None
    if needs_supabase:
        from melody_pipeline.supabase_api import SupabaseClient

        client = SupabaseClient.from_env()

    print("1/5 Lendo a cifra...")
    if args.sheet:
        sheet = read_sheet_file(args.sheet)
        if args.local:
            for problem in local_song_problems(args.sheet.read_text(encoding="utf-8-sig")):
                print(f"    Atenção: o site só mostra a música depois que você {problem}.")
    else:
        assert client is not None
        sheet = client.get_chord_sheet(args.song_id)
    lines = parse_content_lines(sheet)
    if not lines:
        print("A cifra não tem linhas de conteúdo.")
        return 1

    with tempfile.TemporaryDirectory(prefix="voicetabs-") as temporary:
        vocals = args.vocals
        if vocals is None:
            from melody_pipeline.separation import separate_vocals

            print("2/5 Separando a voz com o Demucs (pode levar alguns minutos)...")
            vocals = separate_vocals(args.audio, args.work_dir or Path(temporary))
        else:
            print("2/5 Usando a voz já separada.")

        from melody_pipeline.speech import recognize_words
        from melody_pipeline.transcription import transcribe_vocals

        print("3/5 Transcrevendo as notas com o Basic Pitch...")
        notes = clean_monophonic(transcribe_vocals(vocals))
        print(f"    {len(notes)} notas.")
        if not notes:
            print("Nenhuma nota foi detectada na voz. Confira se o áudio tem voz cantada.")
            return 1

        print("4/5 Reconhecendo as palavras com o faster-whisper...")
        words = recognize_words(vocals, args.language, args.whisper_model)

    alignment = align_lines(lines, words)
    print(f"    {alignment.matched_ratio:.0%} das palavras da cifra encontradas no áudio.")
    if alignment.matched_ratio < MIN_MATCHED_RATIO:
        print("    Atenção: poucas palavras reconhecidas; confira a sincronia na página da música.")
    first_sung = first_sung_line_ms(lines, alignment.timings)
    if first_sung is not None:
        print(f"    A primeira linha cantada começa em {format_ms(first_sung)} do áudio ({first_sung} ms).")

    result = build_result(args.song_id, args.audio.name, notes, alignment.timings)
    if args.out:
        args.out.write_text(json.dumps(result, ensure_ascii=False, indent=2), encoding="utf-8")
        print(f"    Resultado salvo em {args.out}.")

    if args.local:
        print("5/5 Música local: nada é enviado ao Supabase.")
        print(
            "Pronto. Para sincronizar com o vídeo, anote em que ponto do vídeo (em ms) a primeira linha começa e use\n"
            "{youtube_offset: <ms no vídeo> - <ms no áudio acima>} no arquivo da música."
        )
        return 0
    if args.no_upload:
        print("5/5 Envio ao Supabase pulado (--no-upload).")
        return 0
    print("5/5 Enviando ao Supabase...")
    assert client is not None
    client.save_melody(args.song_id, result)
    client.replace_line_timings(args.song_id, result["timings"])
    print('Pronto. No admin, ajuste o offset do YouTube em "Ajuste do vídeo".')
    return 0
