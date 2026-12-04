#!/usr/bin/env python3
"""Render publications.json into the homepage using only the standard library."""

import argparse
from html import escape
import json
from pathlib import Path
import re
from textwrap import indent
from urllib.parse import urlsplit


ROOT = Path(__file__).resolve().parent.parent
START = "      <!-- PUBLICATIONS:START -->"
END = "      <!-- PUBLICATIONS:END -->"
MORE_LABEL = "More papers in preparation"
# Author lists stay in publications.json but are not shown for papers behind the toggle (for now).
SHOW_HELD_AUTHORS = False
SELF = "Guangyuan Wang"
# Trailing author marks: * equal contribution, † equal advising.
AUTHOR_MARKS = "*†"
# Thumbnails are 16:10 images; see tools/make_thumbnail.py.
THUMB_WIDTH, THUMB_HEIGHT = 640, 400


def link_url(value):
    """Allow web links and local files, but never executable URL schemes."""
    parsed = urlsplit(value)
    if parsed.scheme not in ("", "https", "http") or value.startswith("//"):
        raise ValueError("Unsupported publication URL: " + value)
    return escape(value, quote=True)


def render_author(author):
    name = author.rstrip(AUTHOR_MARKS)
    formatted = escape(name)
    if name == SELF:
        formatted = '<span class="self">{}</span>'.format(formatted)
    marks = author[len(name):]
    if marks:
        formatted += "<sup>{}</sup>".format(escape(marks))
    return formatted


def render_thumbnail(publication):
    """A figure linked to the paper, or a text card when no figure is available yet."""
    image = publication.get("thumbnail")
    if image:
        inner = '<img src="{}" alt="" width="{}" height="{}" loading="lazy" decoding="async">'.format(
            link_url(image), THUMB_WIDTH, THUMB_HEIGHT)
        classes = "publication-thumb"
    else:
        label = publication.get("short_title") or publication["title"].split(":")[0]
        inner = "<span>{}</span>".format(escape(label))
        classes = "publication-thumb publication-thumb--placeholder"
    # The title link carries the accessible name; the thumbnail duplicates it visually.
    if publication.get("url"):
        return '<a class="{}" href="{}" tabindex="-1" aria-hidden="true">{}</a>'.format(
            classes, link_url(publication["url"]), inner)
    return '<div class="{}" aria-hidden="true">{}</div>'.format(classes, inner)


def render_links(publication, slug):
    """Tag buttons (Paper, Code, Webpage, ...) plus a TL;DR toggle when the paper has a one-sentence summary.

    Without explicit "links", the main URL becomes a Paper tag.
    """
    links = publication.get("links")
    if links is None:
        links = [{"label": "Paper", "url": publication["url"]}] if publication.get("url") else []
    tags = "".join('<li><a href="{}">{}</a></li>'.format(link_url(link["url"]), escape(link["label"]))
                   for link in links)
    if publication.get("tldr"):
        tags += ('<li><button class="tldr-toggle" type="button" aria-expanded="false" '
                 'aria-controls="tldr-{}">TL;DR</button></li>'.format(slug))
    if not tags:
        return ""
    return '<ul class="publication-links" aria-label="Links">{}</ul>'.format(tags)


def render_topic_tabs(topics):
    """Tabs that filter the list by topic (scripts.js); hidden until the script runs, so no-JS shows every paper."""
    buttons = ['<button class="topic-tab" type="button" data-topic="all" data-label="All" aria-pressed="true">All</button>']
    buttons += ['<button class="topic-tab" type="button" data-topic="{0}" data-label="{1}" aria-pressed="false">{1}</button>'.format(
        escape(topic["id"], quote=True), escape(topic["label"])) for topic in topics]
    return "\n".join(['      <div class="publication-topics" role="group" aria-label="Show publications by topic" hidden>',
                      *["        " + button for button in buttons],
                      "      </div>"])


def render_publication(publication, show_authors=True):
    title = escape(publication["title"])
    if publication.get("url"):
        title = '<a href="{}">{}</a>'.format(link_url(publication["url"]), title)
    slug = re.sub(r"[^a-z0-9]+", "-", publication["title"].lower()).strip("-")
    lines = [
        '<li id="{}" data-topics="{}">'.format(slug, escape(" ".join(publication.get("topics", [])), quote=True)),
        "  " + render_thumbnail(publication),
        '  <div class="publication-body">',
        '    <h3 class="publication-title">{}</h3>'.format(title),
    ]
    # An empty author list withholds authors (e.g. papers under anonymous review).
    if show_authors and publication.get("authors"):
        lines.append('    <p class="publication-authors">{}</p>'.format(
            ", ".join(render_author(author) for author in publication["authors"])))
    lines.append('    <p class="publication-venue">{}</p>'.format(escape(publication["venue"])))
    links = render_links(publication, slug)
    if links:
        lines.append("    " + links)
    if publication.get("tldr"):
        lines.append('    <p class="publication-tldr" id="tldr-{}" hidden>{}</p>'.format(slug, escape(publication["tldr"])))
    lines.extend(["  </div>", "</li>"])
    return indent("\n".join(lines), " " * 8)


def has_links(publication):
    return bool(publication.get("url") or publication.get("links"))


def check_topics(selected, topics):
    """Every shown paper needs at least one topic, and only topics listed in publications.json."""
    known = {topic["id"] for topic in topics}
    for publication in selected:
        tags = publication.get("topics") or []
        unknown = [tag for tag in tags if tag not in known]
        if not tags or unknown:
            raise ValueError("Publication needs topics from {}: {} (got {})".format(
                sorted(known), publication["title"], tags))


def render_section(selected, topics):
    """Topic tabs, then papers with a link up front; the rest wait behind a toggle, like the older news."""
    shown = [publication for publication in selected if has_links(publication)]
    held = [publication for publication in selected if not has_links(publication)]
    parts = [render_topic_tabs(topics)] if topics else []
    parts += ['      <ol class="publication-list">',
             *[render_publication(publication) for publication in shown],
             "      </ol>"]
    if held:
        parts += ['      <details class="more-publications">',
                  "        <summary>{}</summary>".format(MORE_LABEL),
                  '        <ol class="publication-list">',
                  *[indent(render_publication(publication, SHOW_HELD_AUTHORS), "  ") for publication in held],
                  "        </ol>",
                  "      </details>"]
    return "\n".join(parts)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail if the homepage needs regeneration.")
    args = parser.parse_args()
    data = json.loads((ROOT / "publications.json").read_text(encoding="utf-8"))
    publications, topics = data["publications"], data.get("topics", [])
    selected = [publication for publication in publications if publication.get("selected")]
    if topics:
        check_topics(selected, topics)
    content = render_section(selected, topics)
    homepage = ROOT / "index.html"
    original = homepage.read_text(encoding="utf-8")
    if START not in original and END not in original:
        print("The minimal homepage omits publications; no changes needed.")
        return
    if original.count(START) != 1 or original.count(END) != 1:
        raise ValueError("The homepage must have exactly one pair of publication markers.")
    before, rest = original.split(START, 1)
    _, after = rest.split(END, 1)
    updated = before + START + "\n" + content + "\n" + END + after
    if args.check:
        if original != updated:
            parser.exit(1, "Publications are out of date. Run python3 tools/render_publications.py\n")
        print("Publication HTML matches publications.json ({} entries).".format(len(selected)))
    else:
        homepage.write_text(updated, encoding="utf-8")
        print("Rendered {} publications into index.html.".format(len(selected)))


if __name__ == "__main__":
    main()
