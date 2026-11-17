#!/usr/bin/env python3
"""Lister flervalgsspørsmål der riktig svar er lengst. Bruk: list_bias.py <fil.txt> [...]"""
import re, sys
for path in sys.argv[1:]:
    blocks = re.split(r"\n(?=## )", open(path, encoding="utf-8").read())
    for b in blocks:
        q = re.search(r"^Q: (.*)$", b, re.M); a = re.search(r"^A: (.*)$", b, re.M)
        ds = re.findall(r"^D: (.*)$", b, re.M)
        if not (q and a and ds): continue
        la, ld = len(a.group(1)), max(len(d) for d in ds)
        if la > ld:
            flag = "!!" if la > 1.6 * ld else "  "
            print(f"{flag} [{la}>{ld}] {q.group(1)[:60]}")
            print(f"     A: {a.group(1)}")
            for i, d in enumerate(ds, 1):
                print(f"     D{i}: {d}")
