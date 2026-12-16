#!/usr/bin/env python3
"""Brand swap: one logo in, every site file and social profile size out.

Usage:
  python3 tools/brand_swap.py --brand ma --logo path/to/logo.png [--bg "#0b0b0b"] [--kit-dir out/]

What it does for one brand (from brand/brands.json):
  1. Writes the site's standard brand slot: <site>/brand/
       logo.png (header), mark-512.png, icon-192.png, apple-touch-icon.png,
       favicon-32.png, favicon-16.png, favicon.ico
  2. Points every page of that site at the slot: replaces the icon <link> tags
     with one standard block and swaps the old header logo paths listed in
     brands.json for /brand/logo.png. After the first run, later swaps only
     replace the files in <site>/brand/.
  3. Cuts a social kit (square, circle-safe) for every channel in brands.json
     and writes swap-plan.json saying which channels update by API and which
     are a manual upload.
Nothing here touches a live account. The site changes ship only when the
branch is merged; the Facebook Page picture runs only when Kyle says yes.
"""
import argparse, json, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ICON_LINK = re.compile(r'[ \t]*<link\b[^>]*\brel="(?:shortcut icon|icon|apple-touch-icon|mask-icon)"[^>]*>[ \t]*\n?', re.I)
STANDARD_BLOCK = (
    '<link rel="icon" href="/brand/favicon.ico" sizes="48x48">\n'
    '<link rel="icon" href="/brand/favicon-32.png" sizes="32x32" type="image/png">\n'
    '<link rel="apple-touch-icon" href="/brand/apple-touch-icon.png">\n'
)
SOCIAL_SIZES = {  # px, square; circle crop safe zone handled by padding
    "facebook": 720, "instagram": 1080, "youtube": 800, "tiktok": 1080,
    "linkedin": 400, "x": 400, "pinterest": 600, "google_ads_logo": 1200,
}


def hex_rgb(h):
    h = h.lstrip("#")
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def trim(img):
    """Cut empty margins: transparent ones, or a flat background colour (JPG logos)."""
    from PIL import ImageChops
    bbox = img.getchannel("A").getbbox()
    if bbox and bbox != (0, 0) + img.size:
        return img.crop(bbox)
    rgb = img.convert("RGB")
    bg = Image.new("RGB", rgb.size, rgb.getpixel((0, 0)))
    diff = ImageChops.difference(rgb, bg).convert("L").point(lambda v: 255 if v > 24 else 0)
    bbox = diff.getbbox()
    if not bbox:
        return img
    pad = max(2, int(0.02 * max(img.size)))
    l, t, r, b = bbox
    return img.crop((max(0, l - pad), max(0, t - pad), min(img.width, r + pad), min(img.height, b + pad)))


def square(img, size, bg, fill=0.78):
    """Logo centred on a square tile; fill = share of the side the logo may use."""
    tile = Image.new("RGBA", (size, size), bg + (255,) if bg else (0, 0, 0, 0))
    box = size * fill
    k = min(box / img.width, box / img.height)  # scales up as well as down
    lg = img.resize((max(1, round(img.width * k)), max(1, round(img.height * k))), Image.LANCZOS)
    tile.alpha_composite(lg, ((size - lg.width) // 2, (size - lg.height) // 2))
    return tile


def rewrite_html(path, old_logo_refs):
    with open(path, encoding="utf-8") as f:
        html = f.read()
    orig = html
    if "</head>" in html:
        html = ICON_LINK.sub("", html)
        marker = re.search(r'^([ \t]*)<meta charset="[^"]*">[^\n]*\n', html, re.I | re.M)
        if marker:
            block = "".join(marker.group(1) + line + "\n" for line in STANDARD_BLOCK.splitlines())
            html = html[:marker.end()] + block + html[marker.end():]
        else:
            html = html.replace("</head>", STANDARD_BLOCK + "</head>", 1)
    for ref in old_logo_refs:
        def fix(m):
            tag = m.group(0).replace(f'src="{ref}"', 'src="/brand/logo.png"')
            # the new logo may have another shape: keep the height, let the width follow
            tag = re.sub(r'\swidth="\d+"', "", tag)
            if "style=" not in tag:
                tag = tag.replace("<img", '<img style="width:auto"', 1)
            return tag
        html = re.sub(r'<img\b[^>]*\bsrc="' + re.escape(ref) + r'"[^>]*>', fix, html)
    if html != orig:
        with open(path, "w", encoding="utf-8") as f:
            f.write(html)
        return True
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--brand", required=True)
    ap.add_argument("--logo", required=True)
    ap.add_argument("--bg", help="tile colour for icons and socials, e.g. #0b0b0b (default from brands.json)")
    ap.add_argument("--kit-dir", help="where to write the social kit (default: brand/kits/<brand>)")
    a = ap.parse_args()

    reg = json.load(open(os.path.join(ROOT, "brand", "brands.json")))
    b = reg["brands"].get(a.brand)
    if not b:
        sys.exit(f"unknown brand {a.brand}; known: {', '.join(reg['brands'])}")
    bg = hex_rgb(a.bg or b.get("tile_bg", "#ffffff"))
    site = os.path.join(ROOT, b["site_folder"])
    slot = os.path.join(site, "brand")
    os.makedirs(slot, exist_ok=True)

    logo = trim(Image.open(a.logo).convert("RGBA"))
    head = logo.copy(); head.thumbnail((1024, 1024), Image.LANCZOS)
    head.save(os.path.join(slot, "logo.png"), optimize=True)
    square(logo, 512, bg, 0.86).save(os.path.join(slot, "mark-512.png"), optimize=True)
    square(logo, 192, bg, 0.86).save(os.path.join(slot, "icon-192.png"), optimize=True)
    square(logo, 180, bg, 0.80).convert("RGB").save(os.path.join(slot, "apple-touch-icon.png"), optimize=True)
    for s in (32, 16):
        square(logo, s, bg, 0.96).save(os.path.join(slot, f"favicon-{s}.png"), optimize=True)
    square(logo, 256, bg, 0.96).save(os.path.join(slot, "favicon.ico"), sizes=[(16, 16), (32, 32), (48, 48)])

    changed = []
    for dp, dn, fn in os.walk(site):
        dn[:] = [d for d in dn if d not in ("preview", "brand", "node_modules")]
        rel_dir = os.path.relpath(dp, site)
        if any(rel_dir == sp or rel_dir.startswith(sp + os.sep) for sp in b.get("skip_paths", [])):
            continue  # generated pages: their generator owns these files
        for n in fn:
            if n.endswith(".html") and rewrite_html(os.path.join(dp, n), b.get("old_logo_refs", [])):
                changed.append(os.path.relpath(os.path.join(dp, n), ROOT))

    kit = a.kit_dir or os.path.join(ROOT, "brand", "kits", a.brand)
    os.makedirs(kit, exist_ok=True)
    plan = {"brand": a.brand, "name": b["name"], "site": {"slot": os.path.relpath(slot, ROOT), "pages_changed": len(changed)}, "channels": []}
    for ch, info in b.get("channels", {}).items():
        size = SOCIAL_SIZES.get(ch)
        fname = None
        if size:
            fname = f"{a.brand}-{ch}-{size}.png"
            square(logo, size, bg, 0.70).convert("RGB").save(os.path.join(kit, fname), optimize=True)
        plan["channels"].append({"channel": ch, **info, "file": fname})
    with open(os.path.join(kit, "swap-plan.json"), "w") as f:
        json.dump(plan, f, indent=2)
    print(json.dumps({"slot_files": sorted(os.listdir(slot)), "pages_changed": len(changed), "kit": os.path.relpath(kit, ROOT), "channels": [(c["channel"], c["how"]) for c in plan["channels"]]}, indent=1))


if __name__ == "__main__":
    main()
