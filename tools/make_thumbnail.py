#!/usr/bin/env python3
"""Make a 640x400 (16:10) WebP publication thumbnail.

From a PDF region (coordinates in PDF points, origin at the top left):
    python3 tools/make_thumbnail.py paper.pdf --page 2 --rect 70 71 517 260 images/publications/air.webp

From a whole PDF page (e.g. a compiled TikZ drawing in images/publications/tikz/):
    python3 tools/make_thumbnail.py build/tame.pdf images/publications/tame.webp

From an existing figure image (PNG/JPG):
    python3 tools/make_thumbnail.py figure.png images/publications/tame.webp

Add --palette NAME to recolor a figure's hues (keeping each pixel's lightness), so thumbnails don't
all share the same pastel blue/green/purple look. Neutral pixels (text, black lines, white) are kept.

The figure is scaled to fit inside a white 16:10 canvas with a small margin.
Requires Pillow, plus PyMuPDF (`pip install pymupdf`) for PDF input and NumPy for --palette.
"""

import argparse
import io

from PIL import Image

WIDTH, HEIGHT, MARGIN = 640, 400, 14


def render_pdf_region(path, page_number, rect):
    import pymupdf

    page = pymupdf.open(path)[page_number - 1]
    clip = pymupdf.Rect(*rect) if rect else page.rect
    # Render well above the target size, then downsample for crisp lines and text.
    zoom = max(4.0, 3 * WIDTH / clip.width)
    pixmap = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), clip=clip, alpha=False)
    return Image.open(io.BytesIO(pixmap.tobytes("png")))


# Source hue families, by hue angle in degrees: (name, start, end).
HUE_FAMILIES = [("red", 345, 15), ("orange", 15, 45), ("yellow", 45, 70), ("green", 70, 165),
                ("teal", 165, 195), ("blue", 195, 250), ("purple", 250, 290), ("magenta", 290, 345)]

# Each palette maps a source hue family to (target hue in degrees, saturation scale[, depth]).
# A target hue of None keeps the original hue, and a saturation scale of 0 turns that family gray.
# Depth > 1 darkens light tints (box fills) of that family, leaving dark strokes and text nearly as
# they are, so families can land on different shades. "*" is the fallback for unlisted families.
PALETTES = {
    "gray": {"*": (0, 0.0)},
    # Grayscale where each hue family becomes its own shade, so differently colored blocks stay distinct.
    "grayshades": {"green": (0, 0.0, 1.0), "red": (0, 0.0, 1.5), "purple": (0, 0.0, 2.0), "blue": (0, 0.0, 2.7),
                   "orange": (0, 0.0, 3.3), "yellow": (0, 0.0, 3.3), "*": (0, 0.0, 1.5)},
    # The original hues, desaturated and a little deeper.
    "muted": {"*": (None, 0.6, 2.0)},
    "earth": {"blue": (36, 0.45), "green": (72, 0.42), "red": (12, 0.6), "magenta": (12, 0.55),
              "teal": (30, 0.18), "purple": (340, 0.3), "orange": (34, 0.75), "yellow": (40, 0.7), "*": (30, 0.3)},
    "forest": {"green": (152, 0.9), "teal": (152, 0.7), "blue": (0, 0.0), "purple": (0, 0.0),
               "yellow": (40, 0.35), "orange": (28, 0.5), "red": (8, 0.6), "magenta": (8, 0.55), "*": (0, 0.0)},
    "navy": {"blue": (218, 0.6), "purple": (220, 0.55), "magenta": (220, 0.5), "teal": (210, 0.25),
             "green": (46, 0.6), "yellow": (42, 0.85), "orange": (38, 0.8), "red": (8, 0.7), "*": (215, 0.3)},
}


def recolor(figure, palette):
    """Move each colored pixel's hue to the palette's choice for its hue family, keeping its lightness."""
    import numpy as np

    rgba = np.asarray(figure.convert("RGBA"), dtype=np.float64) / 255
    rgb = rgba[..., :3]
    high, low = rgb.max(-1), rgb.min(-1)
    light = (high + low) / 2
    chroma = high - low
    sat = np.where(chroma == 0, 0, chroma / np.maximum(1e-9, 1 - np.abs(2 * light - 1)))
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    safe = np.maximum(chroma, 1e-9)
    hue = np.select([high == r, high == g], [((g - b) / safe) % 6, (b - r) / safe + 2], (r - g) / safe + 4) * 60
    new_hue, scale, depth = np.zeros_like(hue), np.ones_like(hue), np.ones_like(hue)
    fallback = PALETTES[palette]["*"] if "*" in PALETTES[palette] else None
    for name, start, end in HUE_FAMILIES:
        member = (hue >= start) & (hue < end) if start < end else (hue >= start) | (hue < end)
        target = PALETTES[palette].get(name, fallback)
        if target is None:
            target = (None, 1.0)
        new_hue[member] = hue[member] if target[0] is None else target[0]
        scale[member] = target[1]
        depth[member] = target[2] if len(target) > 2 else 1.0
    colored = chroma > 0.02
    sat = np.clip(sat * scale, 0, 1)
    # Darken light tints by their family's depth; the weight fades out for dark pixels.
    weight = np.clip((light - 0.3) / 0.4, 0, 1)
    light = np.where(colored, np.clip(light - (depth - 1) * (1 - light) * weight, 0, 1), light)
    # HLS back to RGB.
    c = (1 - np.abs(2 * light - 1)) * sat
    x = c * (1 - np.abs((new_hue / 60) % 2 - 1))
    m = light - c / 2
    sector = (new_hue // 60).astype(int) % 6
    zero = np.zeros_like(c)
    table = [(c, x, zero), (x, c, zero), (zero, c, x), (zero, x, c), (x, zero, c), (c, zero, x)]
    out = np.zeros_like(rgb)
    for k, (cr, cg, cb) in enumerate(table):
        mask = sector == k
        out[..., 0][mask], out[..., 1][mask], out[..., 2][mask] = cr[mask], cg[mask], cb[mask]
    out += m[..., None]
    rgba[..., :3] = out
    return Image.fromarray(np.round(np.clip(rgba, 0, 1) * 255).astype(np.uint8), "RGBA")


def make_thumbnail(figure, output, palette=None):
    if palette:
        figure = recolor(figure, palette)
    figure = figure.convert("RGBA")
    figure.thumbnail((WIDTH - 2 * MARGIN, HEIGHT - 2 * MARGIN), Image.LANCZOS)
    canvas = Image.new("RGBA", (WIDTH, HEIGHT), "white")
    canvas.alpha_composite(figure, ((WIDTH - figure.width) // 2, (HEIGHT - figure.height) // 2))
    canvas.convert("RGB").save(output, "WEBP", quality=88, method=6)


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", help="PDF file or figure image")
    parser.add_argument("output", help="Destination .webp path")
    parser.add_argument("--page", type=int, default=1, help="1-based PDF page number (default 1)")
    parser.add_argument("--rect", type=float, nargs=4, metavar=("X0", "Y0", "X1", "Y1"),
                        help="PDF region to crop, in points (default: the whole page)")
    parser.add_argument("--palette", choices=sorted(PALETTES), help="Recolor the figure's hues with this palette")
    args = parser.parse_args()
    if args.source.lower().endswith(".pdf"):
        figure = render_pdf_region(args.source, args.page, args.rect)
    else:
        figure = Image.open(args.source)
    make_thumbnail(figure, args.output, args.palette)
    print("Wrote", args.output)


if __name__ == "__main__":
    main()
