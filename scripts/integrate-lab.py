#!/usr/bin/env python3
"""Integra en una copia de davito.dev las herramientas del laboratorio (discord, docker, cert).

Uso: integrate-lab.py STAGE HERRAMIENTAS herramienta [herramienta...]
     (p. ej. integrate-lab.py ../davito.dev herramientas discord docker cert)

Se puede repetir: todo lo que genera va entre marcadores y se sustituye entero en cada pasada.
  - lab.html: pestañas y paneles (los sellos ?v= los pone stamp-assets.py)
  - assets/js/i18n.js: claves ES y EN (escapadas: van por innerHTML)
  - assets/js/lab-tools.js y assets/css/lab-tools.css: generados desde core.js + tool.js y tool.css

La lista de herramientas de la portada va a mano en index.html (.row-list--cols).
Después de este script: scripts/sync-es.py (atributos en español) y scripts/build-en.py.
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

stage, ai_dir, *names = sys.argv[1:]
if not names or any(n not in TOOLS for n in names):
    sys.exit("herramientas válidas: " + ", ".join(TOOLS))


def read(path):
    with open(path, encoding="utf-8") as f:
        return f.read()


def write(path, text):
    with open(path, "w", encoding="utf-8") as f:
        f.write(text)


def put_block(text, name, block, indent=""):
    """Sustituye lo que hay entre los marcadores de `name`."""
    start, end = f"<!-- lab-tools:{name} -->", f"<!-- /lab-tools:{name} -->"
    if name.startswith("i18n"):
        start, end = f"// lab-tools:{name}", f"// /lab-tools:{name}"
    if text.count(start) != 1 or text.count(end) != 1:
        sys.exit(f"faltan los marcadores de {name}")
    a = text.rindex("\n", 0, text.index(start)) + 1
    b = text.index(end) + len(end) + 1
    return text[:a] + f"{indent}{start}\n{block}{indent}{end}\n" + text[b:]


tabs, panels, js_parts, css_parts = [], [], [], []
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
    tabs.append("        " + tab.strip() + "\n")
    panels.append(f"        <!-- {name} -->\n        " + rest.replace("\n", "\n        ").rstrip() + "\n\n")

    strings = json.loads(read(os.path.join(out, "i18n.json")))
    if set(strings["es"]) != set(strings["en"]):
        sys.exit(f"{name}: i18n.json no tiene las mismas claves en los dos idiomas")
    for lang in ("es", "en"):
        for key, value in strings[lang].items():
            i18n[lang][key] = html.escape(value, quote=False)

    core = read(os.path.join(out, "core.js")).strip()
    tool = read(os.path.join(out, "tool.js")).strip()
    spec = TOOLS[name]
    js_parts.append(
        f"// ==== {name}: generado por integrate-lab.py; no editar a mano ====\n"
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
header = "/* davito.dev, herramientas del laboratorio: " + ", ".join(names) + ". Generado: no editar a mano. */\n"
write(os.path.join(stage, "assets/js/lab-tools.js"), header + "\n".join(js_parts))
write(os.path.join(stage, "assets/css/lab-tools.css"), header + "\n".join(css_parts))

# lab.html
p = os.path.join(stage, "lab.html")
s = read(p)
s = put_block(s, "tabs", "".join(tabs), "        ")
s = put_block(s, "panels", "".join(panels), "        ")
# El texto de los elementos tiene que ser el mismo que el del diccionario en español
def sync(m):
    key = m.group(2)
    return m.group(1) + i18n["es"][key] + m.group(4) if key in i18n["es"] else m.group(0)
s = re.sub(r'(<[^>]*\sdata-i18n="(\w+)"[^>]*>)([^<]*)(</)', sync, s)
write(p, s)

# i18n.js
p = os.path.join(stage, "assets/js/i18n.js")
s = read(p)
for lang in ("es", "en"):
    lines = "".join(f"      {k}: {json.dumps(v, ensure_ascii=False)},\n" for k, v in i18n[lang].items())
    s = put_block(s, f"i18n-{lang}", lines, "      ")
write(p, s)

used = set(re.findall(r'data-i18n(?:-\w+)?="(\w+)"', read(os.path.join(stage, "lab.html"))))
unused = sorted(k for k in i18n["es"] if k not in used)
print(f"integradas: {', '.join(names)} ({len(i18n['es'])} textos por idioma)")
if unused:
    print("claves sin usar en lab.html:", ", ".join(unused))
