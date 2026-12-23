"""Build the offline Olist workbook with the Python standard library."""

import argparse
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SRC = ROOT / "src"


def read(name):
    return (SRC / name).read_text(encoding="utf-8")


def build():
    data = json.dumps(
        json.loads(read("project-data.json")),
        ensure_ascii=False,
        separators=(",", ":"),
    ).replace("<", "\\u003c")
    content = "\n".join(read(name) for name in ("content.js", "questions.js", "sections.js"))

    html = read("template.html")
    for marker, value in {"@@DATA@@": data, "@@CONTENT@@": content, "@@APP@@": read("app.js")}.items():
        if html.count(marker) != 1:
            raise ValueError(f"Expected one template marker {marker}")
        html = html.replace(marker, value, 1)
    return html.encode("utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Check if index.html matches the sources.")
    args = parser.parse_args()
    output = ROOT / "index.html"
    expected = build()
    if args.check:
        if not output.is_file() or output.read_bytes() != expected:
            parser.exit(1, "index.html is out of date. Run python3 build.py.\n")
        print("index.html matches the sources.")
        return
    output.write_bytes(expected)
    print(f"Built {output.name} ({len(expected):,} bytes).")


if __name__ == "__main__":
    main()
