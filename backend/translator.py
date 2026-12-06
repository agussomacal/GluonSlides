"""Translating text offline (the Translations table's Translate button).

Uses the Argos Translate models (open translation models, one per pair
of languages, about 65 MB each, from argos-net.com, listed by the Argos
package index on GitHub) run by CTranslate2 with SentencePiece (from
PyPI, the wheel for this system and Python checked against PyPI's
SHA-256). Neither is in the app: the first translation asks, then
downloads them into the user's data folder (extras/translate/), where
later translations find them; nothing is sent anywhere to translate.

A pair the index doesn't have goes through English (fr -> es: fr -> en
-> es). The texts come ready (core/translateText.js: what must not be
translated swapped for {0}, {1}…); each is cut into sentences here.

    route(src, dst)                 [(from, to)] the models it takes, or None
    missing(src, dst)               what is still to download: {"packages", "models"}
    install(src, dst, fetch=None)   downloads them: {"success"} / {"success": False, "error"}
    translate(src, dst, texts)      the texts translated (same order)
"""

import json
import os
import re
import shutil
import sys
import tempfile
import threading
import zipfile

from .importers import extras, progress

INDEX_URL = "https://raw.githubusercontent.com/argosopentech/argospm-index/main/index.json"
PACKAGES = [("ctranslate2", "4.9.2"), ("sentencepiece", "0.2.3")]
PIVOT = "en"


def _dir():
    return os.path.join(extras.extras_dir(), "translate")


def _site():
    return os.path.join(_dir(), "site")


def _models():
    return os.path.join(_dir(), "models")


def _code(lang):
    """A project's language value as the models name it: pt-BR -> pt, zh-Hant -> zt."""
    lang = str(lang or "").strip().lower().replace("_", "-")
    if lang in ("zh-hant", "zh-tw", "zh-hk"):
        return "zt"
    if lang in ("pt-br",):
        return "pb" if _index_has_code("pb") else "pt"
    return lang.split("-")[0]


# ---------- the index ----------

_index = None


def _index_path():
    return os.path.join(_dir(), "index.json")


def index(fetch=None):
    """The packages the Argos index lists: [{from_code, to_code, links, ...}] (kept once fetched)."""
    global _index
    if _index is not None:
        return _index
    path = _index_path()
    if os.path.isfile(path):
        try:
            with open(path, encoding="utf-8") as f:
                _index = json.load(f)
            return _index
        except (OSError, ValueError):
            pass
    if fetch is False:
        return []
    data = (fetch or extras._download)(INDEX_URL)
    _index = json.loads(data.decode("utf-8"))
    os.makedirs(_dir(), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(_index, f)
    return _index


def _index_has_code(code):
    try:
        return any(p.get("from_code") == code or p.get("to_code") == code for p in index(fetch=False))
    except Exception:
        return False


def _package(a, b, fetch=None):
    return next((p for p in index(fetch) if p.get("from_code") == a and p.get("to_code") == b), None)


def route(src, dst, fetch=None):
    """The pairs it takes: [(src, dst)], [(src, en), (en, dst)], or None (no model)."""
    a, b = _code(src), _code(dst)
    if a == b:
        return []
    if _package(a, b, fetch):
        return [(a, b)]
    if a != PIVOT and b != PIVOT and _package(a, PIVOT, fetch) and _package(PIVOT, b, fetch):
        return [(a, PIVOT), (PIVOT, b)]
    return None


# ---------- what is installed ----------

def _model_dir(a, b):
    return os.path.join(_models(), f"{a}_{b}")


def _model_ready(a, b):
    d = _model_dir(a, b)
    return os.path.isfile(os.path.join(d, "model", "model.bin")) and os.path.isfile(os.path.join(d, "sentencepiece.model"))


def _load_packages():
    """(ctranslate2, sentencepiece), or None when they are missing."""
    site = _site()
    if os.path.isdir(site) and site not in sys.path:
        sys.path.insert(0, site)
    try:
        import ctranslate2
        import sentencepiece
        return ctranslate2, sentencepiece
    except Exception:
        return None


def missing(src, dst, fetch=None):
    """What a translation src -> dst still needs: {"packages": bool, "models": [(a, b)], "route"}."""
    pairs = route(src, dst, fetch)
    if pairs is None:
        return None
    return {"packages": _load_packages() is None, "models": [p for p in pairs if not _model_ready(*p)], "route": pairs}


def message(src, dst, need):
    """The question asked before downloading (sizes rounded)."""
    parts = []
    if need["packages"]:
        parts.append("the translator (CTranslate2, up to 25 MB, from PyPI)")
    if need["models"]:
        names = ", ".join(f"{a}→{b}" for a, b in need["models"])
        one = len(need["models"]) == 1
        parts.append(f"{'a model' if one else str(len(need['models'])) + ' models'} ({names}, about 65 MB{'' if one else ' each'}, from argos-net.com)")
    via = f" (through English: there is no {_code(src)}→{_code(dst)} model)" if len(need["route"]) > 1 else ""
    return (f"Translating {_code(src)}→{_code(dst)} offline needs {' and '.join(parts)}{via}. "
            "It is downloaded once and kept; the texts never leave your computer. Download it now?")


# ---------- installing ----------

def install(src, dst, fetch=None):
    """Downloads what src -> dst needs: {"success"} or {"success": False, "error"}."""
    mb = 1024 * 1024
    get = fetch or extras._download
    try:
        need = missing(src, dst, fetch)
        if need is None:
            return {"success": False, "error": f"There is no offline model to translate {_code(src)}→{_code(dst)}."}
        if need["packages"]:
            for name, version in PACKAGES:
                progress.report(f"Downloading {name}", 0, 0)
                url, sha = extras._pypi_wheel(name, version, fetch)
                data = get(url) if fetch else extras._download(url, lambda d, t, n=name: progress.report(f"Downloading {n} (MB)", d // mb, t // mb))
                import hashlib
                if hashlib.sha256(data).hexdigest() != sha:
                    return {"success": False, "error": f"The downloaded {name} is not the expected file; nothing was installed."}
                extras._unpack(data, _site())
        for a, b in need["models"]:
            pkg = _package(a, b, fetch)
            links = (pkg or {}).get("links") or []
            if not links:
                return {"success": False, "error": f"No download for the {a}→{b} model."}
            url = links[0]
            if not url.startswith("https://"):
                return {"success": False, "error": f"The {a}→{b} model is not offered over https."}
            data = get(url) if fetch else extras._download(url, lambda d, t, a=a, b=b: progress.report(f"Downloading the {a}→{b} model (MB)", d // mb, t // mb))
            _unpack_model(data, a, b)
    except Exception as e:
        from .desktop import debug
        debug(f"[translate] install {src}->{dst}: {e!r}")
        return {"success": False, "error": f"Could not download the translator: {e}"}
    finally:
        progress.reset()
    if _load_packages() is None:
        return {"success": False, "error": "The translator was downloaded but could not be loaded."}
    return {"success": True}


def _unpack_model(data, a, b):
    """An .argosmodel (a zip: <name>/model/, <name>/sentencepiece.model…) into models/a_b."""
    import io
    os.makedirs(_models(), exist_ok=True)
    with tempfile.TemporaryDirectory(dir=_models()) as tmp:
        root = os.path.realpath(tmp)
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            for info in zf.infolist():
                dest = os.path.realpath(os.path.join(tmp, info.filename))
                if dest.startswith(root + os.sep):
                    zf.extract(info, tmp)
        inner = next((os.path.join(tmp, n) for n in os.listdir(tmp)
                      if os.path.isfile(os.path.join(tmp, n, "model", "model.bin"))), None)
        if not inner or not os.path.isfile(os.path.join(inner, "sentencepiece.model")):
            raise OSError(f"the {a}→{b} model is not a translation model")
        shutil.rmtree(os.path.join(inner, "stanza"), ignore_errors=True)  # (Argos' sentence splitter: not used)
        target = _model_dir(a, b)
        if os.path.isdir(target):
            shutil.rmtree(target)
        os.replace(inner, target)


# ---------- translating ----------

_loaded = {}
_lock = threading.Lock()


def _translator(a, b):
    """(Translator, SentencePieceProcessor) for a -> b, loaded once."""
    with _lock:
        if (a, b) not in _loaded:
            ct2, spm = _load_packages()
            d = _model_dir(a, b)
            _loaded[(a, b)] = (ct2.Translator(os.path.join(d, "model"), device="cpu", inter_threads=1),
                               spm.SentencePieceProcessor(model_file=os.path.join(d, "sentencepiece.model")))
        return _loaded[(a, b)]


# a sentence ends at . ! ? … (or 。！？) and spaces, before what starts another
_SENTENCE = re.compile(r"(?<=[.!?…])\s+(?=[\"'«“(\[]?[A-ZÀ-ÖØ-Þ0-9{])|(?<=[。！？])")


# a full stop that doesn't end a sentence (Fig. 3, e.g. this, Dr. Smith)
_ABBREV = re.compile(r"(?:^|\s)(?:e\.g|i\.e|etc|vs|cf|al|fig|figs|eq|eqs|sec|ch|no|vol|pp|dr|mr|mrs|ms|prof|st|approx|resp|ref|refs)\.$", re.I)


def sentences(text):
    """A text cut into sentences (the models translate one at a time best); not after an abbreviation."""
    parts = [x.strip() for x in _SENTENCE.split(text) if x is not None]
    out = []
    for part in (x for x in parts if x):
        if out and _ABBREV.search(out[-1]):
            out[-1] = f"{out[-1]} {part}"
        else:
            out.append(part)
    return out or ([text.strip()] if text.strip() else [])


_BYTES = re.compile(r"(?:<0x[0-9A-Fa-f]{2}>)+")


def _decode(tokens):
    """SentencePiece pieces as text: ▁ a space, byte pieces (<0xE2>…) as their character, <unk> dropped."""
    text = "".join(t for t in tokens if t not in ("<unk>", "<s>", "</s>"))
    text = _BYTES.sub(lambda m: bytes(int(b, 16) for b in re.findall(r"<0x([0-9A-Fa-f]{2})>", m.group(0))).decode("utf-8", "replace"), text)
    return text.replace("▁", " ").strip()


def _joiner(lang):
    """How sentences are put back together: no space in Chinese and Japanese."""
    return "" if lang in ("zh", "zt", "ja") else " "


def _one_step(a, b, texts):
    translator, sp = _translator(a, b)
    cut = [sentences(t) for t in texts]
    flat = [s for c in cut for s in c]
    if not flat:
        return ["" for _ in texts]
    out = []
    batch = 32
    for i in range(0, len(flat), batch):
        chunk = flat[i:i + batch]
        res = translator.translate_batch([sp.encode(s, out_type=str) for s in chunk], beam_size=2,
                                         max_decoding_length=512)
        out += [_decode(r.hypotheses[0]) for r in res]
        progress.report("Translating", min(i + batch, len(flat)), len(flat))
    joined, k = [], 0
    for c in cut:
        joined.append(_joiner(b).join(out[k:k + len(c)]))
        k += len(c)
    return joined


def translate(src, dst, texts):
    """The texts translated src -> dst (same order); raises when the translator is missing."""
    pairs = route(src, dst)
    if pairs is None:
        raise ValueError(f"There is no offline model to translate {_code(src)}→{_code(dst)}.")
    out = [str(t or "") for t in texts]
    try:
        for a, b in pairs:
            out = _one_step(a, b, out)
    finally:
        progress.reset()
    return out
