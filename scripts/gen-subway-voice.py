#!/usr/bin/env python3
"""Pre-render the Line 5 subway announcements (src/game/scenes/subway) offline.

Model: MeloTTS by MyShell.ai, https://github.com/myshell-ai/MeloTTS
  - code: MIT licence (LICENSE in the repo, (c) 2024 MyShell.ai)
  - weights: myshell-ai/MeloTTS-Korean and myshell-ai/MeloTTS-English on
    Hugging Face, both published under the MIT licence
  - its text front ends pull kykim/bert-kor-base (MIT) and bert-base-uncased
    (Apache-2.0); g2pkk (Apache-2.0) with python-mecab-ko (BSD) for Korean
  Voices: KR (the Korean speaker) and EN-US.
Nothing runs at play time: the game ships the rendered clips in
public/audio/subway/ (Opus in WebM, mono, 24 kbps, trimmed, loudness-normalised),
fetched only when the station is entered.

Usage, in a scratch venv with MeloTTS installed from its repo (Python 3.11),
python-mecab-ko and ffmpeg (with libopus) on PATH:
  python scripts/gen-subway-voice.py [out_dir]
Wording is original, in the style of Seoul metro announcements: Korean first,
then English.
"""
import os
import subprocess
import sys
import tempfile

STATIONS = {
    "plaza": ("광장", "Plaza"),
    "pier": ("한강나루", "Hangang Pier"),
    "airport": ("공항", "Airport"),
}
LINES = {
    "approach": ("열차가 들어오고 있습니다. 안전선 밖으로 한 걸음 물러서 주시기 바랍니다.",
                 "A train is now arriving. Please stand behind the yellow line."),
    "closing": ("출입문 닫습니다.", "The doors are closing."),
}
for sid, (ko, en) in STATIONS.items():
    LINES[f"bound-{sid}"] = (f"이 열차는 {ko}행 열차입니다. 오늘도 5호선을 이용해 주셔서 감사합니다.",
                            f"This train is bound for {en}. Thank you for riding Line 5.")
    if sid == "airport":
        LINES[f"arrive-{sid}"] = (f"이번 역은 종착역인 {ko}역입니다. 내리실 문은 오른쪽입니다. 두고 내리는 물건이 없는지 확인하시기 바랍니다.",
                                 f"This stop is {en}, the last stop. The doors are on your right. Please take all your belongings.")
    else:
        LINES[f"arrive-{sid}"] = (f"이번 역은 {ko}역입니다. 내리실 문은 오른쪽입니다.",
                                 f"This stop is {en}. The doors are on your right.")

TRIM = "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse"


def main():
    from melo.api import TTS

    out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "..", "public", "audio", "subway")
    only = set(sys.argv[2].split(",")) if len(sys.argv) > 2 else None
    os.makedirs(out, exist_ok=True)
    ko = TTS(language="KR", device="cpu")
    en = TTS(language="EN", device="cpu")
    with tempfile.TemporaryDirectory() as tmp:
        for name, (ko_text, en_text) in LINES.items():
            if only and name not in only:
                continue
            a, b = os.path.join(tmp, f"{name}-ko.wav"), os.path.join(tmp, f"{name}-en.wav")
            ko.tts_to_file(ko_text, ko.hps.data.spk2id["KR"], a, speed=0.95, quiet=True)
            en.tts_to_file(en_text, en.hps.data.spk2id["EN-US"], b, speed=0.95, quiet=True)
            # Korean, a short breath, English; trimmed, normalised, mono Opus.
            subprocess.run([
                "ffmpeg", "-y", "-loglevel", "error", "-i", a, "-i", b, "-filter_complex",
                f"[0:a]{TRIM},apad=pad_dur=0.6[k];[1:a]{TRIM}[e];"
                "[k][e]concat=n=2:v=0:a=1,highpass=f=80,loudnorm=I=-17:TP=-1.5:LRA=7,aresample=48000",
                "-ac", "1", "-c:a", "libopus", "-b:a", "24k", "-application", "voip",
                os.path.join(out, f"{name}.webm"),
            ], check=True)
            print(name, flush=True)


if __name__ == "__main__":
    main()
