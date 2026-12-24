#!/usr/bin/env python3
"""Makes meanings.json, phrases.json and other-spellings.json in src/nepali from the Nepali Brihat Sabdakosh.

    python3 scripts/dictionary.py nepali-brihat-sabdakosh.xlsx

Run it again after changing the word list. The spreadsheet isn't in the repository. Its columns
are headword, origin, part of speech and definition; a definition of several senses has one
numbered line for each. Needs nothing but Python.
"""

import json
import re
import sys
import unicodedata
import zipfile
from collections import defaultdict
from pathlib import Path
from xml.etree import ElementTree

NEPALI = Path(__file__).resolve().parent.parent / "src" / "nepali"
NS = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
MAX_SENSES = 3
MAX_LENGTH = 130
# Not for a typing trainer that children may use.
CRUDE = re.compile(
    "मैथुन|योनि|वेश्या|यौन|मलद्वार|गुदा|गुदद्वार|वीर्य|मूत्र|पिसाब|सम्भोग|बलात्कार|स्तन|नितम्ब|रन्डी|राँड|कामुक|"
    "कामवासना|कामक्रीडा|गर्भाशय|गर्भपात|रजस्वला|शिश्न|जननेन्द्रिय|लिँड|व्यभिचार|स्त्रीसहवास|आत्महत्या|"
    r"(?<![\u0900-\u097f])(?:लिङ्ग|दिसा|मुत|मुत्नु|हग्नु|पाद|पाद्नु|चाक|पुठो|गुहु|गु|लाँडो|पुती|तुरी|चिक्नु)(?![\u0900-\u097f])"
)

# Bodily words are fine in the explanation of an ordinary word such as मधुमेह; these aren't.
EXPLICIT = re.compile("मैथुन|वेश्या|यौन|सम्भोग|बलात्कार|रन्डी|राँडी|कामवासना|कामक्रीडा|योनि|शिश्न|लिँडे?|लम्पट|शुक्रकीट")


def rows(path):
    """Each row as {column letter: text}."""
    with zipfile.ZipFile(path) as book:
        shared = []
        with book.open("xl/sharedStrings.xml") as file:
            for _, node in ElementTree.iterparse(file):
                if node.tag == NS + "si":
                    shared.append("".join(t.text or "" for t in node.iter(NS + "t")))
                    node.clear()
        with book.open("xl/worksheets/sheet1.xml") as file:
            for _, node in ElementTree.iterparse(file):
                if node.tag != NS + "row":
                    continue
                row = {}
                for cell in node:
                    value = cell.find(NS + "v")
                    column = re.match("[A-Z]+", cell.get("r"))[0]
                    if value is not None:
                        row[column] = shared[int(value.text)] if cell.get("t") == "s" else value.text
                    else:
                        row[column] = "".join(t.text or "" for t in cell.iter(NS + "t"))
                yield row
                node.clear()


def senses(definition):
    """The senses of an entry, without the numbers."""
    for line in definition.split("\n"):
        text = re.sub(r"\s+", " ", re.sub(r"^\s*[\d०-९]+\s*\.\s*", "", line)).strip()
        # "See ...": another spelling of a word, which says nothing about what it means.
        if text.startswith("हे.") or not re.search(r"[\u0905-\u0939]", text) or EXPLICIT.search(shorten(text)):
            continue
        yield text


def shorten(text):
    if len(text) <= MAX_LENGTH:
        return text
    return re.sub(r"[\s;,।]+\S*$", "", text[:MAX_LENGTH]) + "…"


def rank(head, entries):
    """Main sense first. The dictionary sorts them by alphabet, so पानी starts with "pride".

    The main sense is usually the one with synonyms that in turn are explained with this word
    (विष and जहर), and the one described at most length.
    """

    def score(sense):
        names = {name.strip(" ।") for name in re.split("[;,]", sense)}
        mutual = sum(any(head in re.findall(r"[^\s;,।()]+", s) for s in entries.get(name, ())) for name in names - {head})
        # छ is a letter too, but that's not what it means in a sentence.
        letter = 1000 if "वर्णमाला" in sense else 0
        return min(len(sense), 200) + 60 * min(mutual, 3) - letter

    return sorted(entries[head], key=score, reverse=True)


def write(name, entries):
    lines = (f"{json.dumps(k, ensure_ascii=False)}:{json.dumps(v, ensure_ascii=False, separators=(',', ':'))}"
             for k, v in sorted(entries.items()))
    text = "{\n" + ",\n".join(lines) + "\n}\n"
    (NEPALI / name).write_text(text, encoding="utf-8")
    print(f"{name}: {len(entries)} entries, {len(text.encode()):,} bytes")


def write_list(name, items):
    text = "[\n" + ",\n".join(json.dumps(item, ensure_ascii=False) for item in sorted(items)) + "\n]\n"
    (NEPALI / name).write_text(text, encoding="utf-8")
    print(f"{name}: {len(items)} entries")


def variants(word):
    """The word with one letter changed to another that sounds the same."""
    for i, letter in enumerate(word):
        for group in ("िी", "ुू", "शषस", "बव"):
            if letter in group:
                yield from (word[:i] + other + word[i + 1 :] for other in group if other != letter)


def main(path):
    entries = defaultdict(list)
    see = {}
    for row in rows(path):
        clean = lambda column: unicodedata.normalize("NFC", (row.get(column) or "").strip())
        head = re.sub(r"[:\d०-९\s]+$", "", clean("A"))
        for sense in senses(clean("D")):
            if head and sense not in entries[head]:
                entries[head].append(sense)
        # "See X" with nothing else: आँखा leads to आँखो, and is explained there.
        if other := re.fullmatch(r"(?:[१1]\s*\.\s*)?हे\.\s*([\u0900-\u097f\u200d]+?)[:\d०-९]*\s*(?:[;/।].*)?", clean("D")):
            see.setdefault(head, other[1])

    # Before the plurals and pointers below, which aren't words of their own.
    explained = {head for head in entries if entries[head]}

    def borrow(head, other):
        entries[head] = [f"{other}: {sense}" if i == 0 else sense for i, sense in enumerate(rank(other, entries))]

    for head, other in see.items():
        if not entries.get(head) and entries.get(other):
            borrow(head, other)

    def best(head, most):
        return [shorten(sense) for sense in rank(head, entries)[:most]]

    # Both files hold their words in template literals, and nothing else.
    source = "".join((NEPALI / name).read_text(encoding="utf-8") for name in ("words.ts", "dictionary-words.ts"))
    words = {word for block in re.findall(r"`([^`$]*)`", source) for word in block.split()}
    # Plurals such as केटा are under केटो.
    for word in words:
        if not entries.get(word) and word.endswith("ा") and entries.get(word[:-1] + "ो"):
            borrow(word, word[:-1] + "ो")
    write("meanings.json", {w: best(w, MAX_SENSES) for w in words if entries.get(w)})
    # तिमि and पुरा are words too, so तिमी and पूरा can't be asked for by meaning alone.
    write_list("other-spellings.json", [w for w in words if any(v in explained for v in variants(w))])

    keys = set(re.findall(r"(?:base|shift): '(.)'", (NEPALI / "layout.ts").read_text(encoding="utf-8")))
    # Expressions such as गाँठो फुक्नु. Other entries of several words are mostly names of things.
    write("phrases.json", {
        head: best(head, 1)[0]
        for head in list(entries)
        if entries[head] and head.endswith("नु") and 2 <= len(head.split()) <= 4 and set(head) <= keys | {" "}
        and not CRUDE.search(head + " " + entries[head][0]) and " ".join(head.split()) == head
    })


if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
