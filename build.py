#!/usr/bin/env python3
"""Build the digital menu into index.html from data/menu.json.

Run: python3 build.py   (from the repo root)
Reads src/menu.css and src/menu.js, rewrites the marked blocks in index.html,
and regenerates data/menu.md.
"""
import html
import json
import math
import os
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
DATA = ROOT / "data" / "menu.json"
INDEX = ROOT / "index.html"
CSS_SRC = ROOT / "src" / "menu.css"
JS_SRC = ROOT / "src" / "menu.js"


def esc(text):
    return html.escape(text, quote=True)


def price_of(item):
    return str(item["price"])


def unit_of(item):
    return item.get("unit", "قطعة")


UNIT_MARK = {"قطعة": "/قطعة", "بوكس": "/بوكس", "كيلو": "/كجم", "باكيت": "/باكيت"}


def half_up(x):
    return int(math.floor(x + 0.5))


def options_for(item):
    """Weight choices. Explicit item["options"] wins; otherwise derived from a kilo unit."""
    if item.get("options"):
        return item["options"]
    if unit_of(item) != "كيلو":
        return None
    price = float(item["price"])
    return [
        {"l": "كيلو", "p": half_up(price)},
        {"l": "نص كيلو", "p": half_up(price / 2)},
        {"l": "ربع كيلو", "p": half_up(price / 4)},
    ]


def count_label(n):
    if n == 1:
        return "صنف واحد"
    if n == 2:
        return "صنفان"
    return "%d %s" % (n, "أصناف" if n <= 10 else "صنفاً")


def tile_html(sec, wide):
    thumb = tile_thumb(sec.get("tile_image"))
    cls = "tile"
    if wide:
        cls += " tile-wide"
    if not thumb:
        # a section with no real photo keeps the plain, centred tile it had before
        cls += " tile-bare"
    return (
        '      <button type="button" class="%s" data-target="p-%s" aria-haspopup="dialog">\n'
        '%s'
        '        <span class="tile-tx">\n'
        '          <span class="tile-nm">%s</span>\n'
        '          <span class="tile-ct">%s</span>\n'
        '        </span>\n'
        '      </button>'
        % (cls, sec["id"], thumb, esc(sec["name"]), count_label(len(sec["items"])))
    )


PHOTO_EXTS = (".jpg", ".jpeg", ".png", ".webp")
PHOTO_DIR = "img/items"


def photo_path(sec_id, idx, item=None):
    """Photo file for an item.

    An item may name a shared photo with "photo": "<name>" in menu.json, so several
    items can point at one file (img/items/<name>.jpg) without duplicating bytes.
    Otherwise the item falls back to its own slot: img/items/<section>-<n>.jpg.
    """
    stems = []
    if item and (item.get("photo") or "").strip():
        stems.append(item["photo"].strip())
    stems.append("%s-%d" % (sec_id, idx + 1))
    for stem in stems:
        for ext in PHOTO_EXTS:
            rel = "%s/%s%s" % (PHOTO_DIR, stem, ext)
            if os.path.exists(rel):
                return rel
    return None


def tile_thumb(path):
    """Section tile thumbnail.

    A section names its picture in menu.json with "tile_image": "<path>". For a section
    that has its own picture printed on the menu, that is the crop in img/sections/;
    a section without one has no key and renders as a plain text tile.
    """
    path = (path or "").strip()
    if not path or not os.path.exists(path):
        return ""
    return ('        <span class="tile-th"><img src="%s" alt="" loading="lazy"'
            ' decoding="async" width="54" height="54"></span>\n' % esc(path))


def photo_html(sec_id, idx, item):
    rel = photo_path(sec_id, idx, item)
    if rel:
        return ('<span class="ph"><img src="%s" alt="%s" loading="lazy" decoding="async"'
                ' width="144" height="144"></span>' % (rel, esc(item["name"])))
    return '<span class="ph ph-empty" aria-hidden="true"></span>'

def desc_html(item):
    """Short description, when the item has one. Never generated: absent means no line."""
    d = (item.get("desc") or "").strip()
    if not d:
        return ""
    return '<span class="ds">%s</span>' % esc(d)

def row_html(sec, idx, item):
    key = "%s:%d" % (sec["id"], idx)
    mark = UNIT_MARK.get(unit_of(item), "")
    ctl = ('<span class="addw"><span class="cnt" hidden>0</span>'
           '<button type="button" class="addbtn"'
           ' aria-label="\u0623\u0636\u0641 %s \u0625\u0644\u0649 \u0627\u0644\u0633\u0644\u0629">'
           '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"'
           ' stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
           '<span>\u0623\u0636\u0641 \u0644\u0644\u0633\u0644\u0629</span></button></span>') % esc(item["name"])
    av = "%s|%s" % (sec["id"], item["name"])
    return (
        '            <li class="it" data-k="%s" data-av="%s">\n'
        '              %s\n'
        '              <span class="body"><span class="nw"><span class="nm">%s</span>'
        '<span class="sold">\u063a\u064a\u0631 \u0645\u062a\u0648\u0641\u0631</span></span>%s'
        '<span class="row2"><span class="prg"><span class="pr">%s</span><span class="cur">\u062c.\u0645</span><span class="un">%s</span></span>'
        '%s</span></span>\n'
        '            </li>' % (key, esc(av), photo_html(sec["id"], idx, item), esc(item["name"]), desc_html(item), price_of(item), mark, ctl)
    )


def panel_html(sec):
    rows = "\n".join(row_html(sec, i, it) for i, it in enumerate(sec["items"]))
    return (
        '    <div class="panel-sec" id="p-%s" hidden>\n'
        '      <ul class="items">\n%s\n      </ul>\n'
        '    </div>' % (sec["id"], rows)
    )


def menu_block(sections, featured=None):
    total = len(sections) + (1 if featured else 0)
    last = len(sections) - 1
    # the last tile spans both columns only when the grid would otherwise end with a hole
    tiles = "\n".join(tile_html(s, i == last and total % 2 == 1) for i, s in enumerate(sections))
    if featured:
        tiles = featured_tile_html(featured) + "\n" + tiles
    return (
        '<!-- menu:start -->\n'
        '  <section class="menu" id="menu">\n'
        '    <div id="menuHeadRow">\n'
        '      <h2 class="sec"><span>المنيو</span></h2>\n'
        '      <p class="menu-hint">تصفح المنتجات او طلب اوردر</p>\n'
        '    </div>\n'
        '    <div class="branch-picker" id="menuBranchPicker" role="group" aria-label="الفرع">\n'
        '      <button type="button" class="branch-choice" data-branch="العبور" aria-pressed="false">فرع العبور</button>\n'
        '      <button type="button" class="branch-choice" data-branch="حلمية الزيتون" aria-pressed="false">فرع حلمية الزيتون</button>\n'
        '    </div>\n'
        '    <div class="menutools" id="menuTools" hidden>\n'
        '      <button type="button" class="mt-btn" id="menuSearchBtn">\n'
        '        <svg class="mt-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"'
        ' stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>\n'
        '        <span>دوّر على صنف أو صفّي المنيو</span>\n'
        '      </button>\n'
        '    </div>\n'
        '    <div class="tiles" id="menuTiles" hidden>\n%s\n    </div>\n'
        '    <p class="printed" id="printedMenu" hidden><a href="img/menu-1-full.jpg?v=2" id="printedLink">'
        'المنيو المطبوع (صور الصفحتين)</a></p>\n'
        '  </section>\n'
        '<!-- menu:end -->' % tiles
    )




def featured_of(data):
    """The curated best-sellers view.

    data/menu.json carries {"featured": {"id", "name", "keys": ["<section>|<item name>", ...]}}.
    Each key resolves to the real item in its own section, so the row keeps that item's
    price, photo, unit and cart key. Nothing is copied; adding or dropping a key is one line.
    """
    f = data.get("featured")
    if not f:
        return None
    index = {}
    for sec in data["sections"]:
        for i, it in enumerate(sec["items"]):
            index["%s|%s" % (sec["id"], it["name"])] = (sec, i, it)
    rows = []
    for key in f.get("keys", []):
        if key not in index:
            raise SystemExit("featured key not found in menu.json: %s" % key)
        rows.append(index[key])
    return {"id": f.get("id", "featured"), "name": f["name"], "rows": rows,
            "tile_image": f.get("tile_image")}


def featured_panel_html(f):
    rows = "\n".join(row_html(sec, idx, it) for sec, idx, it in f["rows"])
    return (
        '    <div class="panel-sec" id="p-%s" hidden>\n'
        '      <ul class="items">\n%s\n      </ul>\n'
        '    </div>' % (f["id"], rows)
    )


FLAME = (
    '<svg class="flame" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"'
    ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
    '<path d="M8.5 14.5A2.5 2.5 0 0 0 11 12c0-1.38-.5-2-1-3-1.072-2.143-.224-4.054 2-6'
    ' .5 2.5 2 4.9 4 6.5 2 1.6 3 3.5 3 5.5a7 7 0 1 1-14 0c0-1.153.433-2.294 1-3a2.5 2.5 0 0 0 2.5 2.5z"/></svg>'
)


def featured_tile_html(f):
    return (
        '      <button type="button" class="tile" data-target="p-%s" aria-haspopup="dialog">\n'
        '%s'
        '        <span class="tile-tx">\n'
        '          <span class="tile-nm">%s%s</span>\n'
        '          <span class="tile-ct">%s</span>\n'
        '        </span>\n'
        '      </button>'
        % (f["id"], tile_thumb(f.get("tile_image")), esc(f["name"]), FLAME,
           count_label(len(f["rows"])))
    )

def data_json(sections):
    payload = {
        "sections": [
            {
                "id": s["id"],
                "name": s["name"],
                "items": [
                    dict(
                        [("n", it["name"]), ("p", str(it["price"])), ("u", unit_of(it))]
                        + ([("o", options_for(it))] if options_for(it) else [])
                        + ([("d", it["desc"].strip())] if (it.get("desc") or "").strip() else [])
                        + ([("ph", photo_path(s["id"], i, it))] if photo_path(s["id"], i, it) else [])
                    )
                    for i, it in enumerate(s["items"])
                ],
            }
            for s in sections
        ]
    }
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    return raw.replace("<", "\\u003c")


def checkout_fields():
    def field(fid, label, kind, required, extra=""):
        star = ' <span class="req">*</span>' if required else ' <span class="opt">(اختياري)</span>'
        if kind == "area":
            ctl = '<textarea id="%s" name="%s" rows="2" %s></textarea>' % (fid, fid, extra)
        else:
            ctl = '<input id="%s" name="%s" type="%s" %s>' % (fid, fid, kind, extra)
        return (
            '        <div class="fld" data-f="%s">\n'
            '          <label for="%s">%s%s</label>\n'
            '          %s\n'
            '          <span class="msg"></span>\n'
            '        </div>' % (fid, fid, label, star, ctl)
        )

    return "\n".join([
        field("fName", "الاسم", "text", True, 'autocomplete="name" inputmode="text"'),
        field("fPhone", "رقم الموبايل", "tel", True, 'autocomplete="tel" inputmode="tel"'),
        '        <div class="fld" data-f="fBranch">\n'
        '          <label>الفرع <span class="req">*</span></label>\n'
        '          <div class="seg" id="segBranch">\n'
        '            <label><input type="radio" name="branch" value="العبور"><span>فرع العبور</span></label>\n'
        '            <label><input type="radio" name="branch" value="حلمية الزيتون"><span>فرع حلمية الزيتون</span></label>\n'
        '          </div>\n'
        '          <span class="msg"></span>\n'
        '        </div>\n'
        '        <div class="fld" data-f="fMode">\n'
        '          <label>طريقة الاستلام <span class="req">*</span></label>\n'
        '          <div class="seg" id="segMode">\n'
        '            <label><input type="radio" name="mode" value="توصيل"><span>توصيل</span></label>\n'
        '            <label><input type="radio" name="mode" value="استلام من الفرع"><span>استلام من الفرع</span></label>\n'
        '          </div>\n'
        '          <span class="msg"></span>\n'
        '        </div>\n'
        '        <p class="dlv" id="dlvNote" hidden></p>\n'
        '        <div class="addrbox" id="addrBlock" hidden>\n'
        + "\n".join([
            field("fArea", "الحي / الشارع / الكمبوند", "text", True),
            field("fBldg", "رقم العمارة أو الفيلا", "text", True),
            field("fFloor", "الدور", "text", False),
            field("fFlat", "رقم الشقة", "text", False),
        ]) + '\n'
        '          <div class="fld" data-f="fLoc">\n'
        '          <div class="locwrap">\n'
        '            <button type="button" class="locbtn" id="locBtn">\n'
        '              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s7-5.6 7-11a7 7 0 1 0-14 0c0 5.4 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>\n'
        '              <span>حدد موقعك</span><em class="req">*</em>\n'
        '            </button>\n'
        '            <div class="locbox" id="locBox" hidden>\n'
        '              <div class="locmap" aria-hidden="true">\n'
        '                <svg viewBox="0 0 320 120" preserveAspectRatio="none">\n'
        '                  <rect width="320" height="120" fill="#efe3cd"/>\n'
        '                  <path d="M-10 88 L110 66 L200 84 L330 58" stroke="#e2d2b4" stroke-width="14" fill="none"/>\n'
        '                  <path d="M-10 30 L90 44 L210 22 L330 40" stroke="#e7d9bf" stroke-width="9" fill="none"/>\n'
        '                  <path d="M70 -10 L92 60 L76 130" stroke="#e7d9bf" stroke-width="7" fill="none"/>\n'
        '                  <path d="M232 -10 L214 52 L236 130" stroke="#e2d2b4" stroke-width="10" fill="none"/>\n'
        '                  <circle cx="160" cy="58" r="26" fill="#c2963c" opacity=".16"/>\n'
        '                  <path d="M160 34c-8.8 0-16 7-16 15.6 0 11.2 16 26.4 16 26.4s16-15.2 16-26.4C176 41 168.8 34 160 34z" fill="#3d2413"/>\n'
        '                  <circle cx="160" cy="49.6" r="5.6" fill="#f7eddd"/>\n'
        '                </svg>\n'
        '              </div>\n'
        '              <div class="locinfo">\n'
        '                <b>تم تحديد موقعك</b>\n'
        '                <span id="locCoords"></span>\n'
        '              </div>\n'
        '              <a class="locopen" id="locOpen" href="#" target="_blank" rel="noopener">افتح في خرائط جوجل</a>\n'
        '              <button type="button" class="locrm" id="locRm">إزالة الموقع</button>\n'
        '            </div>\n'
        '            <p class="locnote" id="locNote" hidden></p>\n'
        '          </div>\n'
        '          <span class="msg"></span>\n'
        '          </div>\n'
        '        </div>\n'
        '        <div class="fld" data-f="fNotes">\n'
        '          <label for="fNotes">ملاحظات <span class="opt">(اختياري)</span></label>\n'
        '          <textarea id="fNotes" name="fNotes" rows="2"></textarea>\n'
        '        </div>\n'
    ])


def cart_block(sections, featured=None):
    panels = "\n".join(panel_html(s) for s in sections)
    if featured:
        panels = featured_panel_html(featured) + "\n" + panels
    return (
        '<!-- panel:start -->\n'
        '<div class="panel" id="panel" aria-hidden="true">\n'
        '  <div class="panel-bg" id="panelBg"></div>\n'
        '  <div class="panel-sheet" role="dialog" aria-modal="true" aria-labelledby="panelTitle" tabindex="-1" id="panelSheet">\n'
        '    <div class="panel-top">\n'
        '      <button type="button" class="panel-back" id="panelBack">\n'
        '        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>\n'
        '        <span>رجوع</span>\n'
        '      </button>\n'
        '      <h3 class="panel-title" id="panelTitle"></h3>\n'
        '    </div>\n'
        '    <div class="panel-body" id="panelBody">\n%s\n    </div>\n'
        '  </div>\n'
        '</div>\n'
        '\n'
        '<button type="button" class="cartbar" id="cartBar" aria-haspopup="dialog" aria-label="\u0627\u0637\u0644\u0639 \u0639\u0644\u0649 \u0633\u0644\u062a\u0643">\n'
        '  <span class="cn" id="cartN">0</span>\n'
        '  <span class="cl">\u0627\u0637\u0644\u0639 \u0639\u0644\u0649 \u0633\u0644\u062a\u0643</span>\n'
        '  <span class="ct" id="cartT"></span>\n'
        '  <span class="cw"><svg class="ci" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7.2 6.2 6.1 3.4A1 1 0 0 0 5.2 2.8H2.6a1 1 0 1 0 0 2h1.7l3.4 8.6-1.3 2.9A2.4 2.4 0 0 0 8.6 20h10.2a1 1 0 1 0 0-2H8.6a.4.4 0 0 1-.4-.6l.9-2h8.1a2.2 2.2 0 0 0 2.1-1.5l2-6.1a1 1 0 0 0-1-1.3H7.9a1 1 0 0 1 0-2h11.3a3 3 0 0 1 2.8 3.9l-2 6.1a4.2 4.2 0 0 1-4 2.9H9.9z"/><circle cx="9.6" cy="21" r="1.6"/><circle cx="18.4" cy="21" r="1.6"/></svg></span>\n'
        '</button>\n'
        '\n'
        '<div class="panel panel-cart" id="cart" aria-hidden="true">\n'
        '  <div class="panel-bg" id="cartBg"></div>\n'
        '  <div class="panel-sheet" role="dialog" aria-modal="true" aria-labelledby="cartTitle" tabindex="-1" id="cartSheet">\n'
        '    <div class="panel-top">\n'
        '      <button type="button" class="panel-back" id="cartBack">\n'
        '        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>\n'
        '        <span>رجوع</span>\n'
        '      </button>\n'
        '      <h3 class="panel-title" id="cartTitle">\u0627\u0644\u0633\u0644\u0629</h3>\n'
        '    </div>\n'
        '    <div class="stepper" id="stepper">\n'
        '      <span class="stp on" data-s="1"><i>1</i><b>\u0627\u0644\u0633\u0644\u0629</b></span>\n'
        '      <span class="sep" aria-hidden="true"></span>\n'
        '      <span class="stp" data-s="2"><i>2</i><b>\u0628\u064a\u0627\u0646\u0627\u062a\u0643</b></span>\n'
        '      <span class="sep" aria-hidden="true"></span>\n'
        '      <span class="stp" data-s="3"><i>3</i><b>\u0625\u062a\u0645\u0627\u0645 \u0627\u0644\u0637\u0644\u0628</b></span>\n'
        '    </div>\n'
        '    <div class="panel-body cart-body" id="cartBody">\n'
        '      <div class="stepview" id="step1">\n'
        '        <div id="cartLines"></div>\n'
        '      </div>\n'
        '      <div class="stepview" id="step2" hidden>\n'
        '        <p class="form-hint">\u0627\u0644\u062d\u0642\u0648\u0644 \u0627\u0644\u0645\u0639\u0644\u0651\u0645\u0629 \u0628\u0640 * \u0645\u0637\u0644\u0648\u0628\u0629.</p>\n'
        '        <form class="frm" id="orderForm" novalidate>\n%s\n        </form>\n'
        '      </div>\n'
        '    </div>\n'
        '    <div class="cart-foot">\n'
        '      <p class="foot-note">\u0625\u062c\u0645\u0627\u0644\u064a \u0627\u0644\u0645\u0646\u062a\u062c\u0627\u062a \u063a\u064a\u0631 \u0634\u0627\u0645\u0644 \u062e\u062f\u0645\u0629 \u0627\u0644\u062a\u0648\u0635\u064a\u0644\u060c \u0627\u0644\u0641\u0631\u0639 \u0647\u0648 \u0627\u0644\u0644\u064a \u0628\u064a\u062d\u062f\u062f\u0647\u0627.</p>\n'
        '      <p class="foot-note" id="weightsNote" hidden>الأوزان قابلة للزيادة</p>\n'
        '      <p class="foot-note" id="weightFinalNote" hidden>الوزن النهائي بيتحدد في الفرع وقت التجهيز، والمبلغ ممكن يفرق شوية.</p>\n'
        '      <div class="footrow">\n'
        '        <div class="ft"><span>\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a</span><b id="cartTotal">0</b></div>\n'
        '        <button type="button" class="primary" id="primaryBtn">\u0645\u062a\u0627\u0628\u0639\u0629 \u0627\u0644\u0637\u0644\u0628</button>\n'
        '      </div>\n'
        '    </div>\n'
        '  </div>\n'
        '</div>\n'
        '\n'
        '<div class="opts" id="opts" aria-hidden="true">\n'
        '  <div class="opts-bg" id="optsBg"></div>\n'
        '  <div class="opts-sheet" role="dialog" aria-modal="true" aria-labelledby="optsTitle" tabindex="-1" id="optsSheet">\n'
        '    <div class="opts-top">\n'
        '      <button type="button" class="panel-back" id="optsBack">\n'
        '        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"'
        ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>\n'
        '        <span>رجوع</span>\n'
        '      </button>\n'
        '    </div>\n'
        '    <h3 class="opts-title" id="optsTitle"></h3>\n'
        '    <div id="optsList"></div>\n'
        '    <button type="button" class="opts-cancel" id="optsCancel">إلغاء</button>\n'
        '  </div>\n'
        '</div>\n'
        '\n'
        '<script type="application/json" id="menuData">%s</script>\n'
        '<!-- panel:end -->' % (panels, checkout_fields(), data_json(sections))
    )


def replace_between(text, start, end, new):
    i = text.index(start)
    j = text.index(end, i) + len(end)
    return text[:i] + new + text[j:]


def write_md(sections):
    lines = ["# منيو مخبوزات النادي — النسخة النصية", ""]
    lines.append("منسوخ حرفياً من صفحتي المنيو المطبوع. الأسعار أرقام فقط كما هي مطبوعة، بدون عملة.")
    lines.append("")
    total = 0
    printed = 0
    for sec in sections:
        if "page" not in sec:
            # الفينو and anything else that is not on the printed pages: the site has it,
            # this text copy stays a copy of the printed menu
            continue
        printed += 1
        lines.append("## %s" % sec.get("print_name", sec["name"]))
        lines.append("")
        lines.append("_(صفحة %d)_" % sec["page"])
        if sec.get("print_name"):
            lines.append("")
            lines.append("> على الموقع يظهر اسم هذا القسم: %s" % sec["name"])
        lines.append("")
        for it in sec["items"]:
            lines.append("- %s — %s" % (it["name"], it["price"]))
            total += 1
        lines.append("")
    lines.append("الإجمالي: %d صنف في %d أقسام." % (total, printed))
    (ROOT / "data" / "menu.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    return total


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    sections = data["sections"]
    featured = featured_of(data)

    css = "/* menu:start */\n" + CSS_SRC.read_text(encoding="utf-8").strip() + "\n/* menu:end */"
    js = "<script>\n" + JS_SRC.read_text(encoding="utf-8").strip() + "\n</script>"

    doc = INDEX.read_text(encoding="utf-8")
    doc = replace_between(doc, "/* menu:start */", "/* menu:end */", css)
    doc = replace_between(doc, "<!-- menu:start -->", "<!-- menu:end -->", menu_block(sections, featured))
    doc = replace_between(doc, "<!-- panel:start -->", "<!-- panel:end -->", cart_block(sections, featured))
    doc = replace_between(doc, "<script>", "</script>", js)
    INDEX.write_text(doc, encoding="utf-8")

    total = write_md(sections)
    on_site = sum(len(s["items"]) for s in sections)
    print("sections:", len(sections), "items:", on_site, "(printed copy:", total, ")")


if __name__ == "__main__":
    main()
