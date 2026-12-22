#!/usr/bin/env python3
"""Build the digital menu into index.html from data/menu.json.

Run: python3 build.py   (from the repo root)
Idempotent: rewrites the block between the MENU markers and the CSS block
between the STYLE markers, and regenerates data/menu.md.
"""
import html
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent
DATA = ROOT / "data" / "menu.json"
INDEX = ROOT / "index.html"

CSS = """/* menu:start */
.menu{margin:0}
.menu-list{margin:0}
.ms{
  margin:0 0 10px;
  border:1px solid rgba(194,150,60,.45);
  border-radius:14px;
  background:rgba(255,250,240,.72);
  overflow:hidden;
}
.ms[open]{
  background:#fffaf0;
  border-color:rgba(194,150,60,.62);
  box-shadow:0 2px 9px rgba(61,36,19,.07);
}
.ms summary{
  display:flex;align-items:center;gap:10px;
  min-height:52px;padding:11px 13px;
  list-style:none;cursor:pointer;
  font-size:15.5px;font-weight:700;line-height:1.35;
  color:var(--brown);
  -webkit-tap-highlight-color:transparent;
}
.ms summary::-webkit-details-marker{display:none}
.ms summary:active{background:rgba(194,150,60,.08)}
.ms[open] summary{border-bottom:1px solid rgba(194,150,60,.2)}
.ms summary:focus-visible{outline:2px solid var(--gold);outline-offset:-2px;border-radius:14px}
.ms-name{flex:1 1 auto;min-width:0;text-align:start}
.ms-chev{
  flex:0 0 auto;width:26px;height:26px;border-radius:50%;
  display:flex;align-items:center;justify-content:center;
  border:1px solid rgba(194,150,60,.5);
  color:var(--gold-dk);
  transition:transform .18s ease,background .18s ease;
}
.ms-chev svg{width:15px;height:15px;display:block}
.ms[open] .ms-chev{transform:rotate(180deg);background:rgba(194,150,60,.16)}
.ms-thumb{
  flex:0 0 auto;width:34px;height:34px;border-radius:50%;
  object-fit:cover;display:block;
  border:1px solid rgba(194,150,60,.55);
  background:#f2e3c9;
}
.items{list-style:none;margin:0;padding:0 13px 10px}
.it{
  display:flex;align-items:flex-end;gap:6px;
  padding:8px 0;
}
.nm{
  flex:0 1 auto;min-width:0;
  font-size:14.5px;font-weight:600;line-height:1.55;
  color:var(--brown);
  overflow-wrap:break-word;
}
.ld{
  flex:1 1 10px;min-width:10px;
  border-bottom:1px dotted rgba(150,112,42,.62);
  margin-bottom:.45em;
}
.pr{
  flex:0 0 auto;
  font-size:14.5px;font-weight:700;
  color:var(--gold-dk);
  font-variant-numeric:tabular-nums;
  direction:ltr;white-space:nowrap;
}
.menu-hint{
  margin:-4px 0 14px;text-align:center;
  font-size:12px;font-weight:600;color:var(--gold-dk);opacity:.85;
}
.printed{
  margin:16px 0 0;text-align:center;
  font-size:12.5px;font-weight:600;
}
.printed a{
  color:var(--gold-dk);text-decoration:none;
  border-bottom:1px dotted rgba(150,112,42,.55);
  padding-bottom:1px;
}
.printed a:active{color:var(--brown)}
@media (prefers-reduced-motion:reduce){
  .ms-chev{transition:none}
}
/* menu:end */"""

SCRIPT = """<script>
(function(){
  var lb=document.getElementById('lb'),imgs=document.getElementById('lbImgs');
  function open(srcs,alt){
    imgs.innerHTML='';
    srcs.forEach(function(s){
      var i=document.createElement('img');
      i.src=s;i.alt=alt||'';i.decoding='async';
      imgs.appendChild(i);
    });
    lb.classList.add('on');document.body.style.overflow='hidden';
  }
  function close(){lb.classList.remove('on');imgs.innerHTML='';document.body.style.overflow='';}
  var link=document.getElementById('printedLink');
  if(link){
    link.addEventListener('click',function(e){
      e.preventDefault();
      open(['img/menu-1-full.jpg?v=2','img/menu-2-full.jpg?v=2'],'المنيو المطبوع - مخبوزات النادي');
    });
  }
  document.getElementById('lbClose').addEventListener('click',close);
  lb.addEventListener('click',function(e){if(e.target===lb)close();});
  document.addEventListener('keydown',function(e){if(e.key==='Escape')close();});
})();
</script>"""


def esc(text):
    return html.escape(text, quote=True)


def section_html(sec):
    thumb = ROOT / "img" / "menu-thumbs" / (sec["id"] + ".jpg")
    thumb_html = ""
    if thumb.exists():
        thumb_html = (
            '<img class="ms-thumb" src="img/menu-thumbs/%s.jpg" width="34" height="34"'
            ' alt="" loading="lazy" decoding="async">' % sec["id"]
        )
    rows = "\n".join(
        '          <li class="it"><span class="nm">%s</span>'
        '<span class="ld" aria-hidden="true"></span>'
        '<span class="pr">%s</span></li>' % (esc(name), esc(price))
        for name, price in sec["items"]
    )
    return (
        '      <details class="ms" id="sec-%s">\n'
        "        <summary>%s<span class=\"ms-name\">%s</span>"
        '<span class="ms-chev" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"'
        ' stroke="currentColor" stroke-width="2.2" stroke-linecap="round"'
        ' stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></span></summary>\n'
        '        <ul class="items">\n%s\n        </ul>\n'
        "      </details>" % (sec["id"], thumb_html, esc(sec["name"]), rows)
    )


def menu_block(sections):
    body = "\n".join(section_html(s) for s in sections)
    return (
        '<!-- menu:start -->\n'
        '  <section class="menu" id="menu">\n'
        '    <h2 class="sec"><span>المنيو</span></h2>\n'
        '    <p class="menu-hint">اضغط على أي قسم لعرض الأصناف والأسعار</p>\n'
        '    <div class="menu-list">\n%s\n    </div>\n'
        '    <p class="printed"><a href="img/menu-1-full.jpg?v=2" id="printedLink">'
        "المنيو المطبوع (صور الصفحتين)</a></p>\n"
        "  </section>\n"
        "<!-- menu:end -->" % body
    )


def replace_between(text, start, end, new):
    i = text.index(start)
    j = text.index(end, i) + len(end)
    return text[:i] + new + text[j:]


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    sections = data["sections"]

    doc = INDEX.read_text(encoding="utf-8")
    doc = replace_between(doc, "/* menu:start */", "/* menu:end */", CSS)
    doc = replace_between(doc, "<!-- menu:start -->", "<!-- menu:end -->", menu_block(sections))
    doc = replace_between(doc, "<script>", "</script>", SCRIPT)
    INDEX.write_text(doc, encoding="utf-8")

    lines = ["# منيو مخبوزات النادي — النسخة النصية", ""]
    lines.append("منسوخ حرفياً من صفحتي المنيو المطبوع. الأسعار أرقام فقط كما هي مطبوعة، بدون عملة.")
    lines.append("")
    total = 0
    for sec in sections:
        lines.append("## %s" % sec["name"])
        lines.append("")
        lines.append("_(صفحة %d)_" % sec["page"])
        lines.append("")
        for name, price in sec["items"]:
            lines.append("- %s — %s" % (name, price))
            total += 1
        lines.append("")
    lines.append("الإجمالي: %d صنف في %d أقسام." % (total, len(sections)))
    (ROOT / "data" / "menu.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("sections:", len(sections), "items:", total)


if __name__ == "__main__":
    main()
