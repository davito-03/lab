#!/usr/bin/env python3
"""Integra en una copia de davito.dev las herramientas del laboratorio (discord, docker, cert).

Uso: integrate-lab.py STAGE HERRAMIENTAS herramienta [herramienta...]
     (p. ej. integrate-lab.py ../davito.dev herramientas discord docker cert)

Se puede repetir: todo lo que genera va entre marcadores y se sustituye entero en cada pasada.
  - lab.html: pestañas, paneles, <link> de lab-tools.css y <script> de lab-tools.js
  - index.html: tarjetas de la portada (sección «Herramientas»)
  - assets/js/i18n.js: claves ES y EN (escapadas: van por innerHTML)
  - assets/js/lab-tools.js y assets/css/lab-tools.css: generados desde core.js + tool.js y tool.css
"""
import html
import json
import os
import re
import sys

TOOLS = {
    "discord": {"init": "initDiscordEmbed", "ids": []},
    "docker": {"init": "initDockerCompose", "ids": []},
    "cert": {"init": "initCertReader", "ids": []},
}
VERSION = "20261206b"

stage, ai_dir, *names = sys.argv[1:]
if not names or any(n not in TOOLS for n in names):
    sys.exit("herramientas válidas: " + ", ".join(TOOLS))


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def put_block(text, name, block, anchor, where="after", indent=""):
    """Sustituye el bloque entre marcadores o, la primera vez, lo coloca junto a `anchor`."""
    start, end = f"<!-- lab-tools:{name} -->", f"<!-- /lab-tools:{name} -->"
    js = name.startswith("i18n")
    if js:
        start, end = f"// lab-tools:{name}", f"// /lab-tools:{name}"
    wrapped = f"{indent}{start}\n{block}{indent}{end}\n"
    if start in text:
        a = text.index(start)
        a = text.rindex("\n", 0, a) + 1
        b = text.index(end) + len(end) + 1
        return text[:a] + wrapped + text[b:]
    if text.count(anchor) != 1:
        sys.exit(f"ancla de {name} encontrada {text.count(anchor)} veces")
    i = text.index(anchor)
    if where == "after":
        i += len(anchor)
    return text[:i] + wrapped + text[i:]


tabs, panels, cards, js_parts, css_parts = [], [], [], [], []
i18n = {"es": {}, "en": {}}

for name in names:
    # Admite la carpeta de trabajo (<dir>/<herramienta>/out) y la del repo (herramientas/<herramienta>)
    out = os.path.join(ai_dir, name, "out")
    if not os.path.isdir(out):
        out = os.path.join(ai_dir, name)
    panel_html = read(os.path.join(out, "panel.html"))
    m = re.search(r"<button\b[^>]*data-lab-tab=\"" + name + r"\"[^>]*>.*?</button>", panel_html, re.S)
    if not m:
        sys.exit(f"{name}: no encuentro el botón de la pestaña")
    tab = m.group(0)
    rest = (panel_html[: m.start()] + panel_html[m.end():]).strip()
    rest = re.sub(r"<!--.*?-->", "", rest, flags=re.S).strip()
    # El panel entra oculto; lab.js activa el que toque
    rest = re.sub(r'(class="lab-tool-panel)\s+is-active', r"\1", rest, count=1)
    tab = tab.replace(' is-active"', '"').replace('aria-selected="true"', 'aria-selected="false"')
    tab = re.sub(r'\s+id="tab-[^"]*"', "", tab)
    tabs.append("        " + tab.strip() + "\n")
    panels.append(f"        <!-- {name} -->\n        " + rest.replace("\n", "\n        ").rstrip() + "\n\n")

    svg = re.search(r"<svg\b.*?</svg>", tab, re.S).group(0)
    svg = re.sub(r'width="\d+"', 'width="18"', svg, count=1)
    svg = re.sub(r'height="\d+"', 'height="18"', svg, count=1)
    cards.append(
        f'        <a class="lab-teaser-card" href="/lab#{name}">\n'
        f"          {svg}\n"
        f'          <span class="lab-teaser-title" data-i18n="lab_{name}_title">{{title}}</span>\n'
        f'          <span class="lab-teaser-desc" data-i18n="lab_{name}_teaser">{{teaser}}</span>\n'
        f"        </a>\n"
    )

    strings = json.loads(read(os.path.join(out, "i18n.json")))
    for lang in ("es", "en"):
        for key, value in strings[lang].items():
            i18n[lang][key] = html.escape(value, quote=False)
    cards[-1] = cards[-1].format(title=i18n["es"][f"lab_{name}_title"], teaser=i18n["es"][f"lab_{name}_teaser"])

    core = read(os.path.join(out, "core.js")).strip()
    tool = read(os.path.join(out, "tool.js")).strip()
    spec = TOOLS[name]
    js_parts.append(
        f"// ==== {name}: generado por integrate-lab.py desde la entrega revisada; no editar a mano ====\n"
        "(function () {\n"
        '  "use strict";\n'
        "  if (!window.CyberLab || !window.CyberLab.register) return;\n"
        "  const { L, showToast, copyTextToClipboard } = window.CyberLab.helpers;\n\n"
        f"{core}\n\n{tool}\n\n"
        f"  window.CyberLab.register({spec['init']}, {json.dumps(spec['ids'])});\n"
        "})();\n"
    )
    css_parts.append(f"/* ==== {name} ==== */\n" + read(os.path.join(out, "tool.css")).strip() + "\n")

# Archivos generados
header = "/* davito.dev · herramientas del laboratorio (" + ", ".join(names) + "). Generado: no editar a mano. */\n"
write(os.path.join(stage, "assets/js/lab-tools.js"), header + "\n".join(js_parts))
write(os.path.join(stage, "assets/css/lab-tools.css"), header + "\n".join(css_parts))

# lab.html
p = os.path.join(stage, "lab.html")
s = read(p)
s = put_block(s, "tabs", "".join(tabs), '<span data-i18n="lab_tab_cron">Cron</span>\n        </button>\n')
s = put_block(s, "panels", "".join(panels), "      </div>\n    </section>\n    </main>", where="before", indent="        ")
s = re.sub(r'\n\s*<link rel="stylesheet" href="/assets/css/lab-tools\.css\?v=[^"]*">', "", s)
s, n = re.subn(r'<link rel="stylesheet" href="/assets/css/lab\.css\?v=[^"]*">',
                f'<link rel="stylesheet" href="/assets/css/lab.css?v={VERSION}">\n  <link rel="stylesheet" href="/assets/css/lab-tools.css?v={VERSION}">', s, count=1)
if n != 1:
    sys.exit("no encuentro el <link> de lab.css")
s = re.sub(r'\n  <script src="/assets/js/lab-tools\.js\?v=[^"]*"></script>', "", s)
s = re.sub(r'<script src="/assets/js/lab\.js\?v=[^"]*"></script>',
           f'<script src="/assets/js/lab.js?v={VERSION}"></script>\n  <script src="/assets/js/lab-tools.js?v={VERSION}"></script>', s, count=1)
s = re.sub(r'(/assets/js/i18n\.js\?v=)[^"]*', r"\g<1>" + VERSION, s)
write(p, s)

# index.html (tarjetas de la portada)
p = os.path.join(stage, "index.html")
s = read(p)
cron_card_end = '<span class="lab-teaser-desc" data-i18n="lab_cron_teaser">Una expresión de cron explicada con palabras y sus próximas ejecuciones en tu zona horaria.</span>\n        </a>\n'
s = put_block(s, "cards", "".join(cards), cron_card_end, indent="        ")
s = re.sub(r'(/assets/js/i18n\.js\?v=)[^"]*', r"\g<1>" + VERSION, s)
write(p, s)

# i18n.js
p = os.path.join(stage, "assets/js/i18n.js")
s = read(p)
existing = set(re.findall(r"^\s{6}(\w+):", s, re.M))
for lang, last in (("es", '      lab_f_dow: "Día de la semana"'), ("en", '      lab_f_dow: "Day of week"')):
    clash = [k for k in i18n[lang] if k in existing and f"// lab-tools:i18n-{lang}" not in s]
    if clash:
        sys.exit(f"claves ya existentes en i18n.js: {clash[:5]}")
    lines = "".join(f"      {k}: {json.dumps(v, ensure_ascii=False)},\n" for k, v in i18n[lang].items())
    if f"// lab-tools:i18n-{lang}" not in s:
        if s.count(last + "\n") != 1:
            sys.exit(f"no encuentro el final del diccionario {lang}")
        s = s.replace(last + "\n", last + ",\n", 1)
        s = put_block(s, f"i18n-{lang}", lines, last + ",\n", indent="      ")
    else:
        s = put_block(s, f"i18n-{lang}", lines, None, indent="      ")
write(p, s)
print("integradas:", ", ".join(names), "·", sum(len(v) for v in i18n.values()), "textos")
