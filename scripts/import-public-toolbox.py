"""Import the public toolbox HTML into a local, static catalogue snapshot."""
from html.parser import HTMLParser
from pathlib import Path
import json
import sys


class ToolboxParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.article = None
        self.capture = None
        self.articles = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "article" and attrs.get("id"):
            self.article = {"id": attrs["id"], "parts": []}
        elif self.article is not None and tag in ("h3", "p"):
            self.capture = [tag, ""]

    def handle_data(self, data):
        if self.capture is not None:
            self.capture[1] += data

    def handle_endtag(self, tag):
        if self.capture is not None and tag == self.capture[0]:
            self.article["parts"].append(self.capture[1].strip())
            self.capture = None
        if tag == "article" and self.article is not None:
            parts = self.article["parts"]
            if len(parts) == 4 and "Comment" in parts[2] and not any(item["id"] == self.article["id"] for item in self.articles):
                self.articles.append({"id": self.article["id"], "title": parts[0], "description": parts[1], "usage": parts[3]})
            self.article = None


parser = ToolboxParser()
parser.feed(Path(sys.argv[1]).read_text(encoding="utf-8-sig"))
if not parser.articles:
    raise SystemExit("No toolbox articles found")
target = Path(__file__).resolve().parents[1] / "src/lib/public-toolbox.json"
target.write_text(json.dumps(parser.articles, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
print(f"Imported {len(parser.articles)} tools")
