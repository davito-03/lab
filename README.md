# Laboratorio de davito.dev

Utilidades que uso a menudo, hechas para funcionar enteras en el navegador: no hacen peticiones de
red, no cargan nada de terceros y lo que pegas en ellas no sale de tu equipo.

**Pruébalas en <https://davito.dev/lab>** (en inglés: <https://davito.dev/en/lab>).

## Herramientas

| Herramienta | Qué hace | Código |
| --- | --- | --- |
| [Contraseñas](https://davito.dev/lab#crypto) | Contraseñas, tokens y claves precompartidas de WireGuard con `crypto.getRandomValues`, con su entropía | `web/lab.js` |
| [Subredes](https://davito.dev/lab#network) | Red, broadcast y rango de hosts de un CIDR, con plantilla de cliente WireGuard | `web/lab.js` |
| [Audio](https://davito.dev/lab#audio) | Forma de onda y metadatos de un MP3, WAV, OGG o FLAC, decodificado en local con Web Audio | `web/lab.js` |
| [Hashes](https://davito.dev/lab#hash) | SHA-256, SHA-512, SHA-1 y Base64 de cualquier texto con WebCrypto | `web/lab.js` |
| [JWT](https://davito.dev/lab#jwt) | Cabecera, claims y caducidad de un token, y comprobación de firmas HMAC | `web/lab.js` |
| [Cron](https://davito.dev/lab#cron) | Una expresión de cron explicada con palabras y sus próximas ejecuciones en tu zona horaria | `web/lab.js` |
| [Discord](https://davito.dev/lab#discord) | Constructor de embeds con vista previa y Markdown seguro, exportación a JSON de webhook, discord.py o discord.js, y conversor de marcas de tiempo `<t:…>` | `herramientas/discord` |
| [Docker](https://davito.dev/lab#docker) | `docker run` ⇄ Docker Compose en los dos sentidos, con avisos: sin política de reinicio, imagen sin etiqueta, puertos abiertos a todas las interfaces, secretos en variables, `docker.sock` montado… | `herramientas/docker` |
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

Las seis primeras están en `web/lab.js`, junto con las pestañas y el registro de herramientas.

En la web, `scripts/integrate-lab.py` junta las tres en `lab-tools.js` y `lab-tools.css`.
También añade sus pestañas, paneles, tarjetas de la portada y textos a `lab.html`, `index.html`
e `i18n.js`. Todo va entre marcadores, así que se puede repetir tantas veces como haga falta:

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

## Licencia

Código bajo licencia [MIT](LICENSE). Mantenido por [David Doleo](https://davito.dev).
