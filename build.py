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
.tiles{
  display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:0;
}
.tile{
  display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px;
  min-height:134px;padding:14px 12px;
  border:1px solid rgba(194,150,60,.45);border-radius:16px;
  background:rgba(255,250,240,.75);
  font:inherit;color:var(--brown);text-align:center;cursor:pointer;
  -webkit-tap-highlight-color:transparent;
  transition:background .15s ease,border-color .15s ease,transform .15s ease;
}
.tile:active{background:#fffaf0;border-color:rgba(194,150,60,.7);transform:scale(.985)}
.tile:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.tile-accent{color:var(--gold);opacity:.85}
.tile-accent svg{width:25px;height:25px;display:block}
.tile-nm{
  font-size:16px;font-weight:700;line-height:1.4;
  overflow-wrap:break-word;
}
.tile-ct{
  font-size:11.5px;font-weight:600;color:var(--gold-dk);opacity:.8;
}
.tile-wide{grid-column:1 / -1;min-height:112px}
.items{list-style:none;margin:0;padding:0}
.it{
  display:flex;align-items:flex-end;gap:6px;
  padding:9px 0;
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
/* section panel */
.panel{position:fixed;inset:0;z-index:58;display:none}
.panel.on{display:block}
.panel-bg{position:absolute;inset:0;background:rgba(24,14,7,.55)}
.panel-sheet{
  position:absolute;inset:0;display:flex;flex-direction:column;
  outline:none;
  background:var(--cream);
  padding-bottom:env(safe-area-inset-bottom);
  animation:panelIn .2s ease-out;
}
@keyframes panelIn{from{transform:translateY(16px);opacity:.55}to{transform:none;opacity:1}}
.panel-top{
  flex:0 0 auto;display:flex;align-items:center;gap:10px;
  padding:calc(10px + env(safe-area-inset-top)) 14px 10px;
  border-bottom:1px solid rgba(194,150,60,.28);
  background:rgba(255,250,240,.94);
}
.panel-back{
  display:inline-flex;align-items:center;gap:5px;
  min-height:40px;padding:0 12px 0 10px;border-radius:999px;
  border:1px solid rgba(194,150,60,.5);background:#fffaf0;
  color:var(--brown);font:inherit;font-size:13.5px;font-weight:700;
  cursor:pointer;-webkit-tap-highlight-color:transparent;
}
.panel-back svg{width:16px;height:16px;display:block}
.panel-back:active{background:rgba(194,150,60,.14)}
.panel-back:focus-visible{outline:2px solid var(--gold);outline-offset:2px}
.panel-title{
  flex:1 1 auto;min-width:0;margin:0;
  font-size:15.5px;font-weight:700;color:var(--brown);text-align:start;
}
.panel-body{
  flex:1 1 auto;overflow-y:auto;-webkit-overflow-scrolling:touch;
  overscroll-behavior:contain;
  padding:8px 18px 30px;
}
.panel-sec .items{padding:0}
@media (prefers-reduced-motion:reduce){
  .tile{transition:none}
  .panel-sheet{animation:none}
}
/* menu:end */"""

SCRIPT = """<script>
(function(){
  function lock(){document.body.style.overflow='hidden';}
  function unlock(){document.body.style.overflow='';}

  var lb=document.getElementById('lb'),imgs=document.getElementById('lbImgs');
  function openLb(srcs,alt){
    imgs.innerHTML='';
    srcs.forEach(function(s){
      var i=document.createElement('img');
      i.src=s;i.alt=alt||'';i.decoding='async';
      imgs.appendChild(i);
    });
    lb.classList.add('on');lock();
  }
  function closeLb(){lb.classList.remove('on');imgs.innerHTML='';unlock();}
  var link=document.getElementById('printedLink');
  if(link){
    link.addEventListener('click',function(e){
      e.preventDefault();
      openLb(['img/menu-1-full.jpg?v=2','img/menu-2-full.jpg?v=2'],'المنيو المطبوع - مخبوزات النادي');
    });
  }
  document.getElementById('lbClose').addEventListener('click',closeLb);
  lb.addEventListener('click',function(e){if(e.target===lb)closeLb();});

  var panel=document.getElementById('panel'),
      pBody=document.getElementById('panelBody'),
      pTitle=document.getElementById('panelTitle'),
      pBack=document.getElementById('panelBack'),
      pSheet=document.getElementById('panelSheet'),
      pBg=document.getElementById('panelBg'),
      tiles=[].slice.call(document.querySelectorAll('.tile')),
      current=null;
  function secs(){return document.querySelectorAll('.panel-sec');}
  function openPanel(id,name){
    var target=document.getElementById('p-'+id);
    if(!target)return;
    [].forEach.call(secs(),function(s){s.hidden=(s!==target);});
    pTitle.textContent=name;
    panel.classList.add('on');
    panel.setAttribute('aria-hidden','false');
    lock();
    pBody.scrollTop=0;
    current=id;
    pSheet.focus({preventScroll:true});
  }
  function closePanel(){
    if(!panel.classList.contains('on'))return;
    panel.classList.remove('on');
    panel.setAttribute('aria-hidden','true');
    unlock();
    var t=current?document.querySelector('.tile[data-target="p-'+current+'"]'):null;
    current=null;
    if(t)t.focus({preventScroll:true});
  }
  tiles.forEach(function(t){
    t.addEventListener('click',function(){
      openPanel(t.getAttribute('data-target').slice(2),
                t.querySelector('.tile-nm').textContent);
    });
  });
  pBack.addEventListener('click',closePanel);
  pBg.addEventListener('click',closePanel);

  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape')return;
    if(lb.classList.contains('on')){closeLb();}
    else{closePanel();}
  });
})();
</script>"""


def esc(text):
    return html.escape(text, quote=True)


WHEAT = ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"'
         ' stroke-linecap="round" stroke-linejoin="round">'
         '<path d="M12 21.5V7"/>'
         '<path d="M12 15.2c2.5 0 4.4-1.7 4.6-4.2-2.5 0-4.4 1.7-4.6 4.2z"/>'
         '<path d="M12 15.2c-2.5 0-4.4-1.7-4.6-4.2 2.5 0 4.4 1.7 4.6 4.2z"/>'
         '<path d="M12 10.9c2.1 0 3.7-1.4 3.9-3.5-2.1 0-3.7 1.4-3.9 3.5z"/>'
         '<path d="M12 10.9c-2.1 0-3.7-1.4-3.9-3.5 2.1 0 3.7 1.4 3.9 3.5z"/>'
         '<path d="M12 7.1c-.9-1.3-.6-3 .6-3.9.9 1.3.6 3-.6 3.9z"/>'
         '</svg>')


def esc(text):
    return html.escape(text, quote=True)


def count_label(n):
    if n == 1:
        return "صنف واحد"
    if n == 2:
        return "صنفان"
    return "%d %s" % (n, "أصناف" if n <= 10 else "صنفاً")


def tile_html(sec, wide):
    cls = "tile tile-wide" if wide else "tile"
    return (
        '      <button type="button" class="%s" data-target="p-%s" aria-haspopup="dialog">\n'
        '        <span class="tile-accent" aria-hidden="true">%s</span>\n'
        '        <span class="tile-nm">%s</span>\n'
        '        <span class="tile-ct">%s</span>\n'
        '      </button>' % (cls, sec["id"], WHEAT, esc(sec["name"]), count_label(len(sec["items"])))
    )


def panel_html(sec):
    rows = "\n".join(
        '            <li class="it"><span class="nm">%s</span>'
        '<span class="ld" aria-hidden="true"></span>'
        '<span class="pr">%s</span></li>' % (esc(name), esc(price))
        for name, price in sec["items"]
    )
    return (
        '        <div class="panel-sec" id="p-%s" hidden>\n'
        '          <ul class="items">\n%s\n          </ul>\n'
        '        </div>' % (sec["id"], rows)
    )


def menu_block(sections):
    last = len(sections) - 1
    tiles = "\n".join(tile_html(s, i == last) for i, s in enumerate(sections))
    return (
        '<!-- menu:start -->\n'
        '  <section class="menu" id="menu">\n'
        '    <h2 class="sec"><span>المنيو</span></h2>\n'
        '    <p class="menu-hint">اضغط على أي قسم لعرض الأصناف والأسعار</p>\n'
        '    <div class="tiles">\n%s\n    </div>\n'
        '    <p class="printed"><a href="img/menu-1-full.jpg?v=2" id="printedLink">'
        'المنيو المطبوع (صور الصفحتين)</a></p>\n'
        '  </section>\n'
        '<!-- menu:end -->' % tiles
    )


def panel_block(sections):
    panels = "\n".join(panel_html(s) for s in sections)
    return (
        '<!-- panel:start -->\n'
        '<div class="panel" id="panel" aria-hidden="true">\n'
        '  <div class="panel-bg" id="panelBg"></div>\n'
        '  <div class="panel-sheet" role="dialog" aria-modal="true" aria-labelledby="panelTitle" tabindex="-1" id="panelSheet">\n'
        '    <div class="panel-top">\n'
        '      <button type="button" class="panel-back" id="panelBack">\n'
        '        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"'
        ' stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6"/></svg>\n'
        '        <span>رجوع</span>\n'
        '      </button>\n'
        '      <h3 class="panel-title" id="panelTitle"></h3>\n'
        '    </div>\n'
        '    <div class="panel-body" id="panelBody">\n%s\n    </div>\n'
        '  </div>\n'
        '</div>\n'
        '<!-- panel:end -->' % panels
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
    doc = replace_between(doc, "<!-- panel:start -->", "<!-- panel:end -->", panel_block(sections))
    doc = replace_between(doc, "<script>", "</script>", SCRIPT)
    INDEX.write_text(doc, encoding="utf-8")

    lines = ["# منيو مخبوزات النادي — النسخة النصية", ""]
    lines.append("منسوخ حرفياً من صفحتي المنيو المطبوع. الأسعار أرقام فقط كما هي مطبوعة، بدون عملة.")
    lines.append("")
    total = 0
    for sec in sections:
        lines.append("## %s" % sec.get("print_name", sec["name"]))
        lines.append("")
        lines.append("_(صفحة %d)_" % sec["page"])
        if sec.get("print_name"):
            lines.append("")
            lines.append("> على الموقع يظهر اسم هذا القسم: %s" % sec["name"])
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
