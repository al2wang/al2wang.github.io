# Guangyuan Wang's academic website

Static academic homepage at [al2wang.github.io](https://al2wang.github.io/),
with a design adapted from [Jonas Hübotter's website](https://jonhue.github.io/)
and [al-folio](https://github.com/alshedivat/al-folio).

The site uses plain HTML, CSS, and JavaScript. GitHub Pages serves the root of
the `main` branch; no package installation or framework build is required.

## Preview

From the repository root:

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open <http://127.0.0.1:8000/>. The homepage also works when opened directly
as a file. Its content does not require JavaScript; JavaScript adds a persistent
theme preference.

## Update content

- The homepage shows the name, one introductory sentence, a cartoon placeholder
  portrait, a Research Interests list, and Publications and Preprints. Edit the
  sentence in `index.html`; keep the description and Open Graph description in sync.
- Publications live in `publications.json`. Each entry has `title`, `authors`,
  `venue`, an optional `url` (linked from the title), and `selected` (only selected
  entries are shown, in file order). Suffix an author with `*` for equal
  contribution or `†` for equal advising; use an empty `authors` list to
  withhold authors (e.g. for anonymous review). Each selected entry also needs
  `topics`, a list of ids from the top-level `topics` array; these drive the
  topic tabs above the list (the renderer fails if one is missing or unknown).
  After editing, run
  `python3 tools/render_publications.py` to regenerate the HTML between the
  `PUBLICATIONS:START` / `PUBLICATIONS:END` markers in `index.html`.
  To temporarily hide a paper, set `selected` to `false` and regenerate; keep
  its complete record and thumbnail for later. To restore it, set `selected`
  back to `true` and regenerate. Keep research-map links in `index.html` in
  sync when hiding or restoring a paper.
- Each publication can set `thumbnail` to a 640x400 (16:10) WebP in
  `images/publications/`; entries without one show a text card (`short_title`, or
  the title before its colon). Make thumbnails with `tools/make_thumbnail.py`,
  either from a figure region in a PDF (`--page`, `--rect` in PDF points) or from
  a PNG/JPG. Schematic thumbnails are TikZ drawings in
  `images/publications/tikz/` (shared style in `thumbstyle.tex`); rebuild them
  with `tools/build_tikz_thumbnails.sh`. Both tools need PyMuPDF and Pillow, and
  the TikZ build needs `pdflatex` with `fontawesome5`.
- News, talks, additional biography, and contact links are omitted.
- The displayed portrait is `images/profile-placeholder.png`; the original photo
  is retained as `images/profile.jpg`. The existing `resume.pdf`
  belongs to the previous template's author and is intentionally not linked;
  replace it with your own résumé before adding a résumé link.
- Adjust the theme and responsive layout in `styles.css`. Theme initialization
  lives in `theme.js`; theme controls live in `scripts.js`.
- `index_new.html` and `index_backup.html` redirect old bookmarks to the homepage.

Before committing changes:

```sh
python3 tools/render_publications.py --check
git diff --check
```

Push to `main` to deploy through the existing GitHub Pages configuration.

## Credits

The layout follows Jonas Hübotter's al-folio site, with type matching amyx.lu.
The al-folio MIT license is retained in
`assets/licenses/al-folio.txt`. All text is set in Palatino from the visitor's system (Palatino on macOS, Palatino
Linotype or Book Antiqua on Windows). Where none is installed, the browser downloads TeX Gyre Pagella, a free Palatino
clone served unmodified from `assets/fonts/texgyrepagella-*.woff2` (GUST Font License in
`assets/fonts/GUST-FONT-LICENSE.txt`). Headings use Neue Haas Grotesk where the visitor has it, otherwise Helvetica
(neither is served). The profile icons under the bio follow amyx.lu: Google Scholar, GitHub, X and ORCID come from
the Hugo PaperMod theme (MIT), and the OpenReview (document) and Mila profile (person) icons from Feather Icons (MIT).
The repository's existing MIT license is preserved in `LICENSE`.

## Placeholder portrait

Saved asset: `images/profile-placeholder.png`. Generated with the built-in
imagegen tool, using `images/profile.jpg` as the reference. The original photo
is unchanged.

Generation prompt:

> Transform the reference portrait into a simple, friendly 2D cartoon avatar for an academic website. Preserve the person's recognizable dark side-swept hair, rectangular glasses, face shape, and light gray shirt. Use clean linework, soft flat colors, a subtle smile, and a plain warm off-white background. Center a head-and-shoulders portrait in a square crop. Remove earbud wires. No text, logos, props, or watermark.

The displayed cartoon was then edited with the built-in imagegen tool to remove
facial hair. Edit prompt:

> Edit this cartoon portrait to remove the mustache completely. Make the entire upper lip and the skin around the mouth clean-shaven, with no mustache, beard, stubble, facial-hair strokes, or facial-hair shadow. Preserve the lips and smile. Change only the facial hair; keep the person's identity, face shape, eyes, eyebrows, glasses, hairstyle, gray shirt, pose, background, colors, illustration style, framing, and canvas dimensions unchanged.
