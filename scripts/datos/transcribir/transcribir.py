"""Escribe lo que se dice en una charla en hindi, bengalí o inglés (Whisper, 31-12-2026: «si quiero transcribir más audios, ¿cómo lo hago?»).

Se usa arrastrando los audios al icono «Arrastra aquí los audios» (o con doble clic, que los pide). Está en
«O:\\Gaudiya Vaisnavas DB\\Transcribir»: programa/transcribir.py, programa/modelo (bodhan-ai/indic-transcribe-core) y programa/python.
Los textos van a su carpeta «Textos», y no al lado del audio: ahí la app los encontraría y se mezclarían con los buenos.
"""
import ctypes, os, sys, time, traceback
from pathlib import Path

HERE = Path(__file__).resolve().parent
MODEL, TEXTS = HERE / "modelo", HERE.parent / "Textos"
KINDS = {".mp3", ".wav", ".wma", ".m4a", ".aac", ".ogg", ".opus", ".flac", ".mp4", ".wmv", ".avi", ".mkv", ".mov", ".mpg", ".mpeg", ".webm"}
RATE, BATCH = 16000, 7
NAMES = {"hi": "hindi", "bn": "bengalí", "en": "inglés"}

# palabras inglesas corrientes, escritas en devanāgarī y en bengalí: si hay muchas, el trozo está en inglés
LOANS = set("द एंड ऑफ इज दैट टू ही वॉज इट वी आई हैव विद दे यू बट फॉर ऑन एट नॉट दिस सो हिज आर इन वन वेन".split()) | set(
    "দ্যাট ইজ অ্যান্ড অলসো দ্য উই ইন আর টু ইট হি বাট মেনি সো ক্যান দেন অ্যাজ দেয়ার নট হিস আই অফ হু ফ্রম অ্যাট দো ওয়াজ হিজ মাই লাইক দি ইউ দে হ্যাভ উইথ ফর অন দিস".split())

CONS = dict(zip("কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযরলশষসহ", "k kh g gh ṅ c ch j jh ñ ṭ ṭh ḍ ḍh ṇ t th d dh n p ph b bh m y r l ś ṣ s h".split()))
CONS |= dict(zip("कखगघङचछजझञटठडढणतथदधनपफबभमयरलशषसह", "k kh g gh ṅ c ch j jh ñ ṭ ṭh ḍ ḍh ṇ t th d dh n p ph b bh m y r l ś ṣ s h".split())) | {"व": "v", "ळ": "ḷ", "\u09df": "y", "\u09dc": "ḍ", "\u09dd": "ḍh"}
SIGNS = dict(zip("ািীুূৃেৈোৌ", "ā i ī u ū ṛ e ai o au".split())) | dict(zip("ािीुूृेैोौ", "ā i ī u ū ṛ e ai o au".split())) | {"ॉ": "o", "ॅ": "e"}
OPEN = dict(zip("অআইঈউঊঋএঐওঔ", "a ā i ī u ū ṛ e ai o au".split())) | dict(zip("अआइईउऊऋएऐओऔ", "a ā i ī u ū ṛ e ai o au".split())) | {"ऑ": "o"}
MARKS = {"ং": "ṁ", "ং": "ṁ", "ं": "ṁ", "ঃ": "ḥ", "ः": "ḥ", "ঁ": "\u0303", "ँ": "\u0303", "ৎ": "t"}


def latin(text):
    """en letras latinas, como se lee: sin la «a» del final de la palabra"""
    words = []
    for word in text.split():
        out, a = "", False
        for ch in word:
            if ch in "\u09bc\u093c":
                continue
            if ch in "\u09cd\u094d":
                a = False
                continue
            if ch in SIGNS:
                out, a = out + SIGNS[ch], False
                continue
            if a:
                out, a = out + "a", False
            if ch in CONS:
                out, a = out + CONS[ch], True
            else:
                out += OPEN.get(ch) or MARKS.get(ch) or ch
        words.append(out)
    return " ".join(words)


def clock(s):
    s = int(s)
    return f"{s // 3600}:{s // 60 % 60:02d}:{s % 60:02d}" if s >= 3600 else f"{s // 60}:{s % 60:02d}"


def english(text):
    words = text.split()
    return sum(w in LOANS for w in words) / max(1, len(words))


def read(path):
    """el sonido de cualquier audio o vídeo, en una sola pista a 16.000"""
    import av, numpy as np
    parts = []
    with av.open(str(path)) as f:
        if not f.streams.audio:
            raise ValueError("no tiene sonido")
        to = av.AudioResampler(format="flt", layout="mono", rate=RATE)
        for packet in f.demux(f.streams.audio[0]):
            try:
                frames = packet.decode()
            except av.FFmpegError:  # un pedazo estropeado de la cinta: se sigue
                continue
            for frame in frames:
                frame.pts = None
                parts += [x.to_ndarray().reshape(-1) for x in to.resample(frame)]
        parts += [x.to_ndarray().reshape(-1) for x in to.resample(None)]
    return np.concatenate(parts) if parts else np.zeros(0, dtype="float32")


def cuts(wav, low=16.0, high=29.0, win=0.03):
    """los trozos, de menos de 30 s (más, el modelo se pierde): se corta donde menos suena, que en una cinta con ruido no hay silencios"""
    import numpy as np
    hop = int(RATE * win)
    n = len(wav) // hop
    power = np.convolve((wav[: n * hop].reshape(n, hop) ** 2).mean(1), np.ones(11) / 11, "same") if n else np.zeros(0)
    out, at = [], 0
    while len(wav) - at > high * RATE:
        a, b = at // hop + int(low / win), at // hop + int(high / win)
        # (entre dos sitios igual de callados, el que está más lejos)
        spot = a + int(np.argmin(power[a:b] * np.linspace(1.5, 1, b - a) + 1e-12))
        out.append((at, spot * hop))
        at = spot * hop
    return [(x, y) for x, y in out + [(at, len(wav))] if y - x >= RATE]


class Machine:
    def __init__(self):
        sys.path.insert(0, str(MODEL))
        import torch
        from indic_transcribe import IndicTranscribe
        from lid import lid_from_encoder_states
        import long_form
        import logging
        logging.getLogger("transformers.generation.utils").setLevel(logging.ERROR)
        self.torch, self.lid, self.lf = torch, lid_from_encoder_states, long_form
        self.asr = IndicTranscribe.from_pretrained(str(MODEL))
        self.fast = self.asr.device.startswith("cuda")

    def features(self, wav, part):
        t = self.torch
        batch = t.zeros(len(part), max(y - x for x, y in part))
        for k, (x, y) in enumerate(part):
            batch[k, : y - x] = t.from_numpy(wav[x:y].copy())
        feats, n = self.asr.fe(batch.to(self.asr.device), t.tensor([y - x for x, y in part]).to(self.asr.device))
        return feats, (t.arange(feats.size(2), device=self.asr.device)[None, :] < n[:, None]).long()

    def write(self, feats, mask, lang):
        """lo que se dice, si es en esa lengua"""
        t, tok = self.torch, self.asr.tokenizer
        prompt = tok.encode_prompt(lang, itn=False, romanized=False)
        got = self.asr.model.generate(input_features=feats, attention_mask=mask, decoder_input_ids=t.tensor([prompt] * len(feats), device=self.asr.device), max_new_tokens=400)
        out = []
        for g in got:
            words = tok.decode(tok.strip_prompt_and_trim(g.tolist(), prompt)).split()
            if len(words) >= 20 and self.lf._repetition(words) > 0.5:
                words = self.lf._collapse_repeats(words)
            out.append(" ".join(words))
        return out

    def pieces(self, wav, part):
        """de cada trozo, su lengua y lo que dice; de uno a medias, también en inglés"""
        t = self.torch
        with t.inference_mode():
            feats, mask = self.features(wav, part)
            enc = self.asr.model.model.encoder(feats, attention_mask=mask)
            langs = [x[0][0] for x in self.lid(self.asr.model, enc.last_hidden_state, enc.lengths, tokenizer=self.asr.tokenizer, topk=1, allowed_langs=list(NAMES))]
            del enc
            rows = [{} for _ in part]
            for lang in NAMES:
                ks = [k for k, x in enumerate(langs) if x == lang]
                if ks:
                    for k, text in zip(ks, self.write(feats[ks], mask[ks], lang)):
                        rows[k][lang] = text
            again = [k for k, row in enumerate(rows) if "en" not in row and english(next(iter(row.values()))) > 0.06]
            if again:
                for k, text in zip(again, self.write(feats[again], mask[again], "en")):
                    if english(rows[k][langs[k]]) > 0.2:
                        rows[k] = {}
                    rows[k]["en"] = text
        return rows

    def all(self, wav, tell):
        parts, rows, size, i = cuts(wav), [], BATCH if self.fast else 1, 0
        while i < len(parts):
            part = parts[i : i + size]
            try:
                got = self.pieces(wav, part)
            except self.torch.OutOfMemoryError:
                self.torch.cuda.empty_cache()
                if size == 1:
                    raise MemoryError("La tarjeta gráfica no tiene memoria libre: cierra el juego o el programa que la esté usando.")
                size = max(1, size // 2)
                continue
            rows += [{"a": x / RATE, **row} for (x, _), row in zip(part, got)]
            i += len(part)
            tell(parts[i - 1][1] / RATE)
        return rows


def page(path, seconds, rows):
    count = {k: sum(k in r for r in rows) for k in NAMES}
    said = [NAMES[k] for k in sorted(NAMES, key=lambda k: -count[k]) if count[k] > 0.1 * len(rows)]
    said = " y ".join(x for x in (", ".join(said[:-1]), *said[-1:]) if x)
    top = f"""{path.stem}
{path}
Dura {clock(seconds)}. En {said or "¿?"}. Escrito por el ordenador el {time.strftime("%d-%m-%Y")}.

OJO: vale para saber de qué habla y en qué minuto. Se equivoca en los nombres y en los versos en sánscrito:
antes de citar algo, escúchalo en su minuto.
"""
    body = []
    for r in rows:
        lines = [f"[{clock(r['a'])}]"]
        for lang in ("hi", "bn"):
            if r.get(lang):
                lines += [r[lang], latin(r[lang])]
        if r.get("en"):
            lines.append(r["en"])
        body.append("\n".join(lines) if len(lines) > 1 else lines[0] + " (nada)")
    return top + "\n\n" + "\n\n".join(body) + "\n"


def free(stem):
    """un nombre que no esté cogido por otro audio que se llama igual"""
    n = 1
    while True:
        to = TEXTS / f"{stem}{'' if n == 1 else f' ({n})'}.txt"
        if not to.exists():
            return to
        n += 1


def done(path):
    return any(str(path) in t.read_text("utf-8-sig", errors="ignore")[:1500].splitlines() for t in TEXTS.glob("*.txt") if t.name.startswith(path.stem))


def choose():
    import tkinter
    from tkinter import filedialog
    root = tkinter.Tk()
    root.withdraw()
    got = filedialog.askopenfilenames(title="Elige los audios", filetypes=[("Audio y vídeo", " ".join("*" + k for k in sorted(KINDS))), ("Todo", "*.*")])
    root.destroy()
    return list(got)


def main():
    TEXTS.mkdir(exist_ok=True)
    files = []
    for p in map(Path, sys.argv[1:] or choose()):
        files += sorted(x for x in p.iterdir() if x.suffix.lower() in KINDS) if p.is_dir() else [p]
    if not files:
        return print("No has elegido ningún audio.")
    todo = [p for p in files if not done(p)]
    for p in files:
        if p not in todo:
            print(f"  Ya está escrito, no lo repito: {p.name}")
    if not todo:
        return os.startfile(TEXTS) if sys.stdin.isatty() else None
    print(f"{len(todo)} audio{'s' * (len(todo) > 1)} por escribir. Abriendo el programa (medio minuto)...", flush=True)
    machine = Machine()
    if not machine.fast:
        print("OJO: no encuentro la tarjeta gráfica; irá muy lento.")
    bad = 0
    for n, p in enumerate(todo, 1):
        print(f"\n{n} de {len(todo)}: {p.name}", flush=True)
        try:
            t, wav = time.time(), read(p)
            total = len(wav) / RATE
            rows = machine.all(wav, lambda s: print(f"\r   {clock(s)} de {clock(total)}   ", end="", flush=True))
            to = free(p.stem)
            part = to.with_suffix(".parte")
            part.write_text(page(p, total, rows), "utf-8-sig", newline="\r\n")
            part.replace(to)
            print(f"\n   Hecho en {clock(time.time() - t)}: {to.name}")
        except Exception as e:
            bad += 1
            print(f"\n   No he podido: {e}")
            with open(HERE / "errores.txt", "a", encoding="utf-8") as f:
                f.write(f"{time.ctime()} {p}\n{traceback.format_exc()}\n")
    print(f"\nTerminado{f', con {bad} que no se han podido' if bad else ''}. Los textos están en {TEXTS}")
    if sys.stdin.isatty():
        os.startfile(TEXTS)


if __name__ == "__main__":
    os.environ |= {"HF_HUB_OFFLINE": "1", "TRANSFORMERS_OFFLINE": "1", "HF_HUB_DISABLE_PROGRESS_BARS": "1", "TRANSFORMERS_VERBOSITY": "error"}
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ctypes.windll.kernel32.SetConsoleTitleW("Transcribir")
    ctypes.windll.kernel32.SetPriorityClass(ctypes.c_void_p(-1), 0x4000)  # (-1: este programa) sin molestar a lo demás
    try:
        main()
    except KeyboardInterrupt:
        print("\nParado. Lo que ya estaba terminado, está guardado.")
    except Exception as e:
        print(f"\nNo ha podido ser: {e}")
        with open(HERE / "errores.txt", "a", encoding="utf-8") as f:
            f.write(f"{time.ctime()}\n{traceback.format_exc()}\n")
    try:
        input("\nPulsa Intro para cerrar.")
    except EOFError:
        pass
