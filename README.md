# Laboratorio de davito.dev

Utilidades que uso a menudo, hechas para funcionar enteras en el navegador: no hacen peticiones de
red, no cargan nada de terceros y lo que pegas en ellas no sale de tu equipo.

**Pruébalas en <https://davito.dev/lab>** (en inglés: <https://davito.dev/en/lab>).

## Herramientas

| Herramienta | Qué hace | Código |
| --- | --- | --- |
| [Contraseñas](https://davito.dev/lab#crypto) | Contraseñas, tokens y claves precompartidas de WireGuard con `crypto.getRandomValues`, con su entropía | `web/lab.js` |
| [Subredes](https://davito.dev/lab#network) | Red, broadcast y rango de hosts de un CIDR, con plantilla de cliente WireGuard | `web/lab.js` |
| [Audio](https://davito.dev/lab#audio) | Forma de onda y datos de un MP3, WAV, OGG, FLAC o M4A, decodificado en local con Web Audio | `web/lab.js` |
| [Hashes](https://davito.dev/lab#hash) | SHA-256, SHA-512, SHA-1, Base64 y hexadecimal de cualquier texto | `web/lab.js` |
| [JWT](https://davito.dev/lab#jwt) | Cabecera, claims y caducidad de un token, y comprobación de firmas HMAC | `web/lab.js` |
| [Cron](https://davito.dev/lab#cron) | Una expresión de cron explicada con palabras y sus próximas ejecuciones en tu zona horaria | `web/lab.js` |
| [Discord](https://davito.dev/lab#discord) | Constructor de embeds con vista previa y Markdown seguro, exportación a JSON de webhook, discord.py o discord.js, y conversor de marcas de tiempo `<t:…>` | `herramientas/discord` |
| [Docker](https://davito.dev/lab#docker) | De `docker run` a Docker Compose y al revés. Avisa si falta la política de reinicio, la imagen no lleva etiqueta, un puerto queda abierto a todas las interfaces, hay secretos en variables o se monta `docker.sock` | `herramientas/docker` |
| [Certificados](https://davito.dev/lab#cert) | Lector de certificados X.509: cadena y firmas (RSA, RSA-PSS y ECDSA con WebCrypto), SAN y comprobación de nombre de host, huellas y extensiones | `herramientas/cert` |

## Cómo están hechas

Las tres últimas separan la lógica de la interfaz, para poder probarla sin navegador:

- `core.js`: lógica pura, sin DOM ni red. En Node se exporta con `module.exports`.
- `tool.js`: una función `init…()` que conecta el panel con `core.js`. Usa los auxiliares que
  expone `web/lab.js` en `CyberLab.helpers` (`L(es, en)` para el idioma, `showToast` y
  `copyTextToClipboard`) y se registra con `CyberLab.register(init)`.
- `panel.html`, `tool.css` e `i18n.json`: el panel con las clases del resto del laboratorio,
  sus estilos para tema oscuro, claro y móvil, y los textos en español e inglés.
- `test.cjs`: tests con el runner de Node, incluidos los casos difíciles. Por ejemplo: HTML y
  enlaces `javascript:` en el Markdown de Discord, YAML mal sangrado o con claves duplicadas,
  PEM truncado, comodines que solo cubren una etiqueta o una clave privada pegada por error.

Las seis primeras están en `web/lab.js`, junto con las pestañas y el registro de herramientas. Los
estilos comunes están en `web/lab.css`.

En la web, `scripts/integrate-lab.py` junta las tres en `lab-tools.js` y `lab-tools.css`, y pone
sus pestañas, paneles y textos en `lab.html` e `i18n.js`. Todo va entre marcadores, así que se
puede repetir tantas veces como haga falta:

```bash
python3 scripts/integrate-lab.py ../davito.dev herramientas discord docker cert
```

## Tests

Sin dependencias; basta con Node 20 o superior.

```bash
npm test        # node --test herramientas/*/test.cjs
npm run check   # node --check de todos los scripts
```

GitHub Actions los pasa en cada push y comprueba además que ningún script use `fetch`,
`XMLHttpRequest` ni `eval`.

## Quién las ha hecho

Las tres últimas (Discord, Docker y certificados) las escribieron agentes de IA a partir de un
mismo encargo. El encargo fijaba qué entregar y con qué estructura y clases, además de
accesibilidad, cero red y cero dependencias, y tests de los casos difíciles.

| Herramienta | Primera versión |
| --- | --- |
| Discord | Antigravity |
| Docker | GitHub Copilot CLI |
| Certificados | OpenAI Codex |

[Claude Code](https://claude.com/claude-code) revisó cada entrega antes de publicarla. Pasó sus
tests, añadió pruebas propias con casos rebuscados y probó cada herramienta en Chrome headless:
tema oscuro y claro, móvil e inglés. De esa revisión salieron, entre otras, estas correcciones:

- **Docker:** nueve fallos en la primera versión:
  - listas anidadas que salían como objetos en el YAML;
  - `-m` y otras opciones que se perdían sin avisar;
  - `--mount` de solo lectura que perdía el `:ro`;
  - opciones repetibles como `--add-host` que no se acumulaban;
  - nombres de servicio mal sacados de la imagen;
  - comandos `docker run` rotos al pasar de Compose, que además no respetaban el orden de `depends_on`;
  - `command:` en cadena que no se partía en argumentos;
  - YAML mal sangrado o con claves duplicadas que se aceptaba sin error;
  - `--rm` ignorado.

  Después se añadieron los mensajes en inglés y se quitó un aviso que salía repetido.
- **Certificados:**
  - el panel se rompía al abrirse, porque una variable tapaba al botón de subir archivo;
  - los errores solo salían en español;
  - un nombre de host escrito con `*` contaba como válido;
  - no avisaba si se pegaba una clave privada.
- **Discord:** salió bien a la primera. El único arreglo fue en la web: los textos con `<t:…>`
  se recortaban en los placeholders.

Claude también hizo el montaje en la web (`scripts/integrate-lab.py` y `CyberLab.register`) y
los estilos del tema claro de todo el laboratorio. En diciembre de 2026 rehízo el aspecto y los
textos de las nueve herramientas para que fueran más sencillas. Yo elegí las herramientas y
decido qué se publica.

## Licencia

Código bajo licencia [MIT](LICENSE). Mantenido por [David Doleo](https://davito.dev).
