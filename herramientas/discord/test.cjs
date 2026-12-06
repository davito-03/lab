const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");

const core = require("./core.js");

test("escapeHtml escapes special HTML characters", () => {
  assert.equal(
    core.dceEscapeHtml(`<script>alert("x" & 'y')</script>`),
    "&lt;script&gt;alert(&quot;x&quot; &amp; &#039;y&#039;)&lt;/script&gt;"
  );
});

test("Markdown escapes HTML first and blocks dangerous URL schemes", () => {
  const html = core.dceRenderDiscordMarkdown(
    `<img src=x onerror=alert(1)> [bad](javascript:alert(1)) [data](data:text/html,<script>) [ok](https://davito.dev/a?x=1&y=2)`
  );
  assert.doesNotMatch(html, /<img/i);
  assert.doesNotMatch(html, /<script/i);
  assert.doesNotMatch(html, /href="javascript:/i);
  assert.doesNotMatch(html, /href="data:/i);
  assert.match(html, /&lt;img src=x onerror=alert\(1\)&gt;/);
  assert.match(html, /<a class="dce-md-link" href="https:\/\/davito\.dev\/a\?x=1&amp;y=2" target="_blank" rel="noopener noreferrer">ok<\/a>/);
});

test("Markdown prevents placeholder injection, attribute breakout, and trims trailing punctuation on bare URLs", () => {
  const html = core.dceRenderDiscordMarkdown(
    `\u0000CB0\u0000 \u0001PH0\u0001 [x](https://example.com" onclick="alert(1)) "https://davito.dev/lab" (https://es.wikipedia.org/wiki/Discord_(software)).`
  );
  assert.doesNotMatch(html, /<[^>]*\sonclick=/i);
  assert.doesNotMatch(html, /href="[^"]*&quot/);
  assert.match(html, /href="https:\/\/davito\.dev\/lab"/);
  assert.match(html, /href="https:\/\/es\.wikipedia\.org\/wiki\/Discord_\(software\)"/);
});

test("Markdown renders bold, italic, underline, strike, code, blocks, links, quotes, lists, headings and subtext", () => {
  const md = [
    "# Título uno",
    "## Título dos",
    "### Título tres",
    "-# Subtexto pequeño",
    "#### No es título",
    "Texto **negrita**, *cursiva*, _también cursiva_, __subrayado__, ~~tachado~~ y `**no_negrita**`.",
    "Variable snake_case_nombre y 2 * 3 * 4 sin cursiva.",
    "[Enlace con __guiones__](https://example.com/a__b__c)",
    "> Primera línea de cita",
    "> Segunda línea con **negrita**",
    "- Elemento uno",
    "* Elemento dos",
    "1. Ordenado uno",
    "2. Ordenado dos",
    "```js",
    "# Esto tampoco es título",
    "const x = '<script>';",
    "```"
  ].join("\n");

  const html = core.dceRenderDiscordMarkdown(md, { lang: "es" });
  assert.match(html, /<h1 class="dce-md-h1">Título uno<\/h1>/);
  assert.match(html, /<h2 class="dce-md-h2">Título dos<\/h2>/);
  assert.match(html, /<h3 class="dce-md-h3">Título tres<\/h3>/);
  assert.match(html, /<div class="dce-md-subtext">Subtexto pequeño<\/div>/);
  assert.match(html, /<p class="dce-md-p">#### No es título/);
  assert.match(html, /<strong>negrita<\/strong>/);
  assert.match(html, /<em>cursiva<\/em>/);
  assert.match(html, /<em>también cursiva<\/em>/);
  assert.match(html, /<u>subrayado<\/u>/);
  assert.match(html, /<del>tachado<\/del>/);
  assert.match(html, /<code class="dce-md-code">\*\*no_negrita\*\*<\/code>/);
  assert.match(html, /snake_case_nombre y 2 \* 3 \* 4/);
  assert.match(html, /<a class="dce-md-link" href="https:\/\/example\.com\/a__b__c"/);
  assert.doesNotMatch(html, /<u>guiones<\/u>.*href="https:\/\/example\.com\/a<u>/);
  assert.match(html, /<blockquote class="dce-md-quote">Primera línea de cita<br>Segunda línea con <strong>negrita<\/strong><\/blockquote>/);
  assert.match(html, /<ul class="dce-md-list"><li>Elemento uno<\/li><li>Elemento dos<\/li><\/ul>/);
  assert.match(html, /<ol class="dce-md-list dce-md-ol"><li>Ordenado uno<\/li><li>Ordenado dos<\/li><\/ol>/);
  assert.match(html, /<pre class="dce-md-codeblock" data-lang="js"><code># Esto tampoco es título\nconst x = &#039;&lt;script&gt;&#039;;<\/code><\/pre>/);
});

test("Markdown renders Discord timestamp tags inside preview text", () => {
  const nowMs = Date.UTC(2026, 11, 6, 12, 0, 0);
  const unix = Math.floor(nowMs / 1000) - 120;
  const html = core.dceRenderDiscordMarkdown(`Ocurrió <t:${unix}:R>`, { lang: "es", nowMs });
  assert.match(html, /class="dce-md-ts"/);
  assert.match(html, /hace 2 minutos/);
});

test("URL validation accepts only http(s) and collects warnings for images/links", () => {
  assert.equal(core.dceValidateHttpUrl("https://davito.dev/a.png").valid, true);
  assert.equal(core.dceValidateHttpUrl("http://localhost:8080/x").valid, true);
  assert.equal(core.dceValidateHttpUrl("").empty, true);
  assert.equal(core.dceValidateHttpUrl("javascript:alert(1)").valid, false);
  assert.equal(core.dceValidateHttpUrl("data:image/png;base64,AAA").valid, false);
  assert.equal(core.dceValidateHttpUrl("/relative/path.png").valid, false);
  assert.equal(core.dceValidateHttpUrl("ftp://files.example.com/a.png").valid, false);

  const warnings = core.dceCollectUrlWarnings({
    author: { name: "Bot", iconUrl: "data:image/svg+xml,bad", url: "javascript:void(0)" },
    url: "/not-absolute",
    imageUrl: "ftp://bad.test/a.png",
    thumbnailUrl: "https://valid.test/thumb.png",
    footer: { text: "Pie", iconUrl: "not a url" }
  });
  assert.equal(warnings.length, 5);
  assert.deepEqual(
    warnings.map((w) => w.key),
    ["authorIcon", "authorUrl", "titleUrl", "image", "footerIcon"]
  );
});

test("Color parser handles hex, shorthand hex, 0x prefix, integers including 0, and invalid colors", () => {
  assert.deepEqual(core.dceParseColor("#ff6b4a"), { valid: true, empty: false, int: 16739146, hex: "#ff6b4a" });
  assert.deepEqual(core.dceParseColor("f64"), { valid: true, empty: false, int: 16737860, hex: "#ff6644" });
  assert.deepEqual(core.dceParseColor("0x5865F2"), { valid: true, empty: false, int: 5793266, hex: "#5865f2" });
  assert.deepEqual(core.dceParseColor(0), { valid: true, empty: false, int: 0, hex: "#000000" });
  assert.deepEqual(core.dceParseColor(16777215), { valid: true, empty: false, int: 16777215, hex: "#ffffff" });
  assert.equal(core.dceParseColor("").empty, true);
  assert.equal(core.dceParseColor(null).empty, true);
  assert.equal(core.dceParseColor("#zzzzzz").valid, false);
  assert.equal(core.dceParseColor(-1).valid, false);
  assert.equal(core.dceParseColor(16777216).valid, false);
  assert.equal(core.dceParseColor(1.5).valid, false);
});

test("Official Discord embed limits are enforced accurately", () => {
  const exactOk = core.dceComputeLimits({
    content: "c".repeat(2000),
    author: { name: "a".repeat(256) },
    title: "t".repeat(256),
    description: "d".repeat(4096),
    footer: { text: "f".repeat(1392) },
    fields: Array.from({ length: 25 }, () => ({ name: "", value: "", inline: true }))
  });
  // 256 + 256 + 4096 + 1392 = 6000 exacto, content = 2000 exacto, fields = 25 exacto
  assert.equal(exactOk.counts.totalEmbed, 6000);
  assert.equal(exactOk.embedExceeded, false);
  assert.equal(exactOk.contentExceeded, false);
  assert.equal(exactOk.issues.length, 0);

  const exceeded = core.dceComputeLimits({
    content: "c".repeat(2001),
    author: { name: "a".repeat(257) },
    title: "t".repeat(257),
    description: "d".repeat(4097),
    footer: { text: "f".repeat(2049) },
    fields: [
      ...Array.from({ length: 25 }, () => ({ name: "n", value: "v", inline: true })),
      { name: "n".repeat(257), value: "v".repeat(1025), inline: false }
    ]
  });
  assert.equal(exceeded.embedExceeded, true);
  assert.equal(exceeded.contentExceeded, true);
  const codes = exceeded.issues.map((i) => i.code);
  for (const expected of ["content", "authorName", "title", "description", "fields", "fieldName", "fieldValue", "footerText", "totalEmbed"]) {
    assert.ok(codes.includes(expected), `Missing issue code ${expected}`);
  }
});

test("Inline fields group up to 3 per row matching Discord layout", () => {
  const rows = core.dceGroupEmbedFields([
    { name: "1", value: "a", inline: true },
    { name: "2", value: "b", inline: true },
    { name: "3", value: "c", inline: true },
    { name: "4", value: "d", inline: true },
    { name: "5", value: "e", inline: false },
    { name: "6", value: "f", inline: true },
    { name: "7", value: "g", inline: true }
  ]);
  assert.equal(rows.length, 4);
  assert.deepEqual(rows[0].items.map((x) => x.colSpan), [4, 4, 4]);
  assert.deepEqual(rows[1].items.map((x) => x.colSpan), [12]);
  assert.deepEqual(rows[2].items.map((x) => x.colSpan), [12]);
  assert.deepEqual(rows[3].items.map((x) => x.colSpan), [6, 6]);
});

test("Exports produce valid webhook JSON (integer color), discord.py and discord.js v14 with safe escaping", () => {
  const fixedNow = new Date("2026-12-06T14:30:00.000Z");
  const trickyState = {
    content: 'Aviso "importante" \\ barra\nnueva línea',
    author: { name: 'Bot "v2"', iconUrl: "javascript:bad", url: "https://davito.dev" },
    title: "Título con 'comillas' y \\",
    url: "https://davito.dev/lab",
    description: "Línea 1\nLínea 2\tcon tabulación",
    colorEnabled: true,
    colorHex: "#000000",
    fields: [
      { name: "Campo 1", value: 'Valor "A"', inline: true },
      { name: "Campo 2", value: "Valor 'B'", inline: false }
    ],
    thumbnailUrl: "https://example.com/thumb.png",
    imageUrl: "ftp://ignored.example.com/img.png",
    footer: { text: "Pie\nmultilínea", iconUrl: "https://example.com/icon.png" },
    timestampMode: "now"
  };

  const jsonPayload = core.dceBuildWebhookPayload(trickyState, fixedNow);
  assert.equal(jsonPayload.content, trickyState.content);
  assert.equal(jsonPayload.embeds.length, 1);
  assert.equal(jsonPayload.embeds[0].color, 0);
  assert.equal(jsonPayload.embeds[0].author.icon_url, undefined);
  assert.equal(jsonPayload.embeds[0].image, undefined);
  assert.equal(jsonPayload.embeds[0].thumbnail.url, "https://example.com/thumb.png");
  assert.equal(jsonPayload.embeds[0].timestamp, "2026-12-06T14:30:00.000Z");

  const py = core.dceGenerateDiscordPy(trickyState, fixedNow);
  assert.match(py, /discord\.Embed\(/);
  assert.match(py, /color=discord\.Color\(0x000000\)/);
  assert.match(py, /timestamp=datetime\.now\(timezone\.utc\)/);
  assert.match(py, /embed\.set_author\(/);
  assert.match(py, /embed\.add_field\(name="Campo 1", value="Valor \\"A\\"", inline=True\)/);
  assert.match(py, /embed\.add_field\(name="Campo 2", value="Valor 'B'", inline=False\)/);
  assert.match(py, /embed\.set_thumbnail\(url="https:\/\/example\.com\/thumb\.png"\)/);
  assert.doesNotMatch(py, /embed\.set_image/);
  assert.match(py, /embed\.set_footer\(/);
  assert.match(py, /"Línea 1\\nLínea 2\\tcon tabulación"/);

  const js = core.dceGenerateDiscordJs(trickyState, fixedNow);
  assert.match(js, /new EmbedBuilder\(\)/);
  assert.match(js, /\.setColor\(0x000000\)/);
  assert.match(js, /\.setTimestamp\(\)/);
  assert.match(js, /\.addFields\(/);
  assert.match(js, /iconURL: "https:\/\/example\.com\/icon\.png"/);
  assert.doesNotMatch(js, /\.setImage/);

  // Comprobar que el JS generado es sintácticamente válido al envolverlo en async function
  const jsBody = js.replace(/^const \{ EmbedBuilder \} = require\("discord\.js"\);\n+/, "");
  assert.doesNotThrow(() => {
    new vm.Script(`async function run(EmbedBuilder, channel) {\n${jsBody}\n}`);
  });
});

test("JSON import supports webhook payloads, standalone embeds, color 0, and rejects malformed inputs", () => {
  const sample = core.dceGetSampleEmbed("es");
  const exported = core.dceBuildWebhookPayload(sample, new Date("2026-12-06T10:00:00.000Z"));
  const importedWebhook = core.dceImportEmbedJson(JSON.stringify(exported), "es");
  assert.equal(importedWebhook.ok, true);
  assert.equal(importedWebhook.state.title, sample.title);
  assert.equal(importedWebhook.state.colorHex, "#ff6b4a");
  assert.equal(importedWebhook.state.fields.length, sample.fields.length);
  assert.equal(importedWebhook.state.timestampMode, "custom");

  // Embed suelto con color 0 y hex
  const standalone = core.dceImportEmbedJson(JSON.stringify({
    title: "Solo embed",
    color: 0,
    footer: { text: "Footer", iconURL: "https://example.com/f.png" }
  }), "en");
  assert.equal(standalone.ok, true);
  assert.equal(standalone.state.colorEnabled, true);
  assert.equal(standalone.state.colorHex, "#000000");
  assert.equal(standalone.state.footer.iconUrl, "https://example.com/f.png");

  // Múltiples embeds producen aviso pero cargan el primero
  const multi = core.dceImportEmbedJson(JSON.stringify({
    embeds: [{ title: "Primero" }, { title: "Segundo" }]
  }), "es");
  assert.equal(multi.ok, true);
  assert.equal(multi.state.title, "Primero");
  assert.equal(multi.warnings.length, 1);

  // Casos inválidos
  for (const bad of [
    "",
    "{malformed",
    "[]",
    "123",
    "null",
    "{}",
    '{"unknown": true}',
    '{"embeds": "not-array"}',
    '{"title": 123}',
    '{"title": "ok", "color": "invalid"}',
    '{"title": "ok", "fields": "bad"}',
    '{"title": "ok", "timestamp": "not-a-date"}'
  ]) {
    const res = core.dceImportEmbedJson(bad, "es");
    assert.equal(res.ok, false, `Expected failure for ${bad}`);
    assert.ok(res.error.length > 0);
  }
});

test("Timestamp parser accepts Unix seconds, milliseconds, and Discord <t:...> tags", () => {
  const sec = core.dceParseTimestampInput("1735689600", "es");
  assert.equal(sec.ok, true);
  assert.equal(sec.unit, "s");
  assert.equal(sec.unixSec, 1735689600);

  const ms = core.dceParseTimestampInput("1735689600000", "es");
  assert.equal(ms.ok, true);
  assert.equal(ms.unit, "ms");
  assert.equal(ms.unixSec, 1735689600);

  const tag = core.dceParseTimestampInput("<t:1735689600:R>", "es");
  assert.equal(tag.ok, true);
  assert.equal(tag.unit, "tag");
  assert.equal(tag.format, "R");
  assert.equal(tag.unixSec, 1735689600);

  const tagNoFmt = core.dceParseTimestampInput("<t:-3600>", "es");
  assert.equal(tagNoFmt.ok, true);
  assert.equal(tagNoFmt.format, null);
  assert.equal(tagNoFmt.unixSec, -3600);

  const zero = core.dceParseTimestampInput("0", "es");
  assert.equal(zero.ok, true);
  assert.equal(zero.unixSec, 0);

  for (const bad of ["abc", "<t:abc:R>", "<t:123:Z>", "<t:123", "99999999999999999"]) {
    const res = core.dceParseTimestampInput(bad, "en");
    assert.equal(res.ok, false, `Expected failure for ${bad}`);
    assert.ok(res.error.length > 0);
  }
});

test("Timestamp formatting generates all 7 formats in ES and EN and handles relative boundaries", () => {
  const nowMs = Date.UTC(2026, 11, 6, 12, 0, 0);
  const targetSec = Math.floor(nowMs / 1000) + 300;
  const esAll = core.dceGetAllTimestampPreviews(targetSec, "es", nowMs);
  const enAll = core.dceGetAllTimestampPreviews(targetSec, "en", nowMs);

  assert.equal(esAll.length, 7);
  assert.deepEqual(esAll.map((x) => x.format), ["t", "T", "d", "D", "f", "F", "R"]);
  assert.equal(esAll[6].tag, `<t:${targetSec}:R>`);
  assert.match(esAll[6].preview, /5 minutos/);
  assert.match(enAll[6].preview, /5 minutes/);

  // Comprobar que 59.6s se redondea a 1 minuto y no "60 segundos"
  const edge = core.dceFormatRelativeTime(Math.floor(nowMs / 1000) + 59.6, nowMs, "es");
  assert.match(edge, /1 minuto/);
  assert.doesNotMatch(edge, /60 segundos/);

  assert.equal(core.dceFormatRelativeTime(Math.floor(nowMs / 1000), nowMs, "es"), "ahora");
  assert.equal(core.dceFormatRelativeTime(Math.floor(nowMs / 1000), nowMs, "en"), "now");
});

test("Datetime-local helpers round-trip valid dates and reject impossible calendar dates", () => {
  const dt = new Date(2026, 11, 6, 9, 5, 3);
  const str = core.dceToDatetimeLocalValue(dt);
  assert.equal(str, "2026-12-06T09:05:03");
  const back = core.dceFromDatetimeLocalValue(str);
  assert.ok(back instanceof Date);
  assert.equal(back.getTime(), dt.getTime());

  assert.equal(core.dceFromDatetimeLocalValue("2026-02-30T10:00"), null);
  assert.equal(core.dceFromDatetimeLocalValue("bad"), null);
});

test("Sample embeds have valid limits and no URL warnings", () => {
  for (const lang of ["es", "en"]) {
    const sample = core.dceGetSampleEmbed(lang);
    const limits = core.dceComputeLimits(sample);
    const warnings = core.dceCollectUrlWarnings(sample);
    assert.equal(limits.embedExceeded, false);
    assert.equal(limits.contentExceeded, false);
    assert.equal(warnings.length, 0);
  }
});
