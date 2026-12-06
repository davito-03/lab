/**
 * Constructor de embeds de Discord y marcas de tiempo — lógica pura (sin DOM ni red).
 */

const DCE_LIMITS = {
  content: 2000,
  title: 256,
  description: 4096,
  fields: 25,
  fieldName: 256,
  fieldValue: 1024,
  footerText: 2048,
  authorName: 256,
  totalEmbed: 6000
};

const DCE_TS_FORMATS = ["t", "T", "d", "D", "f", "F", "R"];

function dceMsg(lang, es, en) {
  return lang === "en" ? en : es;
}

function dceEscapeHtml(str) {
  return String(str == null ? "" : str).replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  }[ch]));
}

function dceValidateHttpUrl(input) {
  const raw = String(input == null ? "" : input).trim();
  if (!raw) return { valid: true, empty: true, url: "" };
  if (/[\s"'<>]/.test(raw)) return { valid: false, empty: false, url: "" };
  try {
    const parsed = new URL(raw);
    if ((parsed.protocol !== "http:" && parsed.protocol !== "https:") || !parsed.hostname) {
      return { valid: false, empty: false, url: "" };
    }
    return { valid: true, empty: false, url: raw };
  } catch (e) {
    return { valid: false, empty: false, url: "" };
  }
}

function dceParseColor(input) {
  if (input === null || input === undefined) {
    return { valid: true, empty: true, int: null, hex: null };
  }
  if (typeof input === "number") {
    if (!Number.isInteger(input) || input < 0 || input > 0xffffff) {
      return { valid: false, empty: false, int: null, hex: null };
    }
    return {
      valid: true,
      empty: false,
      int: input,
      hex: "#" + input.toString(16).padStart(6, "0")
    };
  }
  const raw = String(input).trim();
  if (!raw) {
    return { valid: true, empty: true, int: null, hex: null };
  }
  let hex = raw.replace(/^0x/i, "").replace(/^#/, "");
  if (/^[0-9a-fA-F]{3}$/.test(hex)) {
    hex = hex.split("").map((c) => c + c).join("");
  }
  if (!/^[0-9a-fA-F]{6}$/.test(hex)) {
    return { valid: false, empty: false, int: null, hex: null };
  }
  const normalized = "#" + hex.toLowerCase();
  return {
    valid: true,
    empty: false,
    int: parseInt(hex, 16),
    hex: normalized
  };
}

function dceNormalizeEmbedState(partial) {
  const src = partial && typeof partial === "object" ? partial : {};
  const author = src.author && typeof src.author === "object" ? src.author : {};
  const footer = src.footer && typeof src.footer === "object" ? src.footer : {};
  const fields = Array.isArray(src.fields)
    ? src.fields.map((f) => ({
        name: String(f && f.name != null ? f.name : ""),
        value: String(f && f.value != null ? f.value : ""),
        inline: Boolean(f && f.inline)
      }))
    : [];

  const colorParsed = dceParseColor(src.colorEnabled === false ? null : src.colorHex);
  const timestampMode = src.timestampMode === "now" || src.timestampMode === "custom" ? src.timestampMode : "none";

  return {
    content: String(src.content != null ? src.content : ""),
    author: {
      name: String(author.name != null ? author.name : ""),
      iconUrl: String(author.iconUrl != null ? author.iconUrl : ""),
      url: String(author.url != null ? author.url : "")
    },
    title: String(src.title != null ? src.title : ""),
    url: String(src.url != null ? src.url : ""),
    description: String(src.description != null ? src.description : ""),
    colorEnabled: src.colorEnabled !== undefined ? Boolean(src.colorEnabled) && colorParsed.valid && !colorParsed.empty : !colorParsed.empty && colorParsed.valid,
    colorHex: colorParsed.hex || (src.colorHex != null ? String(src.colorHex) : ""),
    fields,
    thumbnailUrl: String(src.thumbnailUrl != null ? src.thumbnailUrl : ""),
    imageUrl: String(src.imageUrl != null ? src.imageUrl : ""),
    footer: {
      text: String(footer.text != null ? footer.text : ""),
      iconUrl: String(footer.iconUrl != null ? footer.iconUrl : "")
    },
    timestampMode,
    timestampCustom: String(src.timestampCustom != null ? src.timestampCustom : "")
  };
}

function dceComputeLimits(state) {
  const s = dceNormalizeEmbedState(state);
  const contentLen = s.content.length;
  const authorLen = s.author.name.length;
  const titleLen = s.title.length;
  const descLen = s.description.length;
  const footerLen = s.footer.text.length;
  const fieldCount = s.fields.length;

  let fieldsCharSum = 0;
  const fieldLengths = s.fields.map((f) => {
    const nameLen = f.name.length;
    const valueLen = f.value.length;
    fieldsCharSum += nameLen + valueLen;
    return { name: nameLen, value: valueLen };
  });

  const totalEmbed = authorLen + titleLen + descLen + footerLen + fieldsCharSum;
  const issues = [];

  if (contentLen > DCE_LIMITS.content) {
    issues.push({ code: "content", current: contentLen, max: DCE_LIMITS.content });
  }
  if (authorLen > DCE_LIMITS.authorName) {
    issues.push({ code: "authorName", current: authorLen, max: DCE_LIMITS.authorName });
  }
  if (titleLen > DCE_LIMITS.title) {
    issues.push({ code: "title", current: titleLen, max: DCE_LIMITS.title });
  }
  if (descLen > DCE_LIMITS.description) {
    issues.push({ code: "description", current: descLen, max: DCE_LIMITS.description });
  }
  if (fieldCount > DCE_LIMITS.fields) {
    issues.push({ code: "fields", current: fieldCount, max: DCE_LIMITS.fields });
  }
  fieldLengths.forEach((fl, index) => {
    if (fl.name > DCE_LIMITS.fieldName) {
      issues.push({ code: "fieldName", index, current: fl.name, max: DCE_LIMITS.fieldName });
    }
    if (fl.value > DCE_LIMITS.fieldValue) {
      issues.push({ code: "fieldValue", index, current: fl.value, max: DCE_LIMITS.fieldValue });
    }
  });
  if (footerLen > DCE_LIMITS.footerText) {
    issues.push({ code: "footerText", current: footerLen, max: DCE_LIMITS.footerText });
  }
  if (totalEmbed > DCE_LIMITS.totalEmbed) {
    issues.push({ code: "totalEmbed", current: totalEmbed, max: DCE_LIMITS.totalEmbed });
  }

  return {
    counts: {
      content: contentLen,
      authorName: authorLen,
      title: titleLen,
      description: descLen,
      footerText: footerLen,
      fieldCount,
      totalEmbed,
      fields: fieldLengths
    },
    embedExceeded: issues.some((it) => it.code !== "content"),
    contentExceeded: contentLen > DCE_LIMITS.content,
    issues
  };
}

function dceCollectUrlWarnings(state) {
  const s = dceNormalizeEmbedState(state);
  const checks = [
    { key: "authorIcon", kind: "image", raw: s.author.iconUrl },
    { key: "authorUrl", kind: "link", raw: s.author.url },
    { key: "titleUrl", kind: "link", raw: s.url },
    { key: "thumbnail", kind: "image", raw: s.thumbnailUrl },
    { key: "image", kind: "image", raw: s.imageUrl },
    { key: "footerIcon", kind: "image", raw: s.footer.iconUrl }
  ];
  const warnings = [];
  checks.forEach((item) => {
    const res = dceValidateHttpUrl(item.raw);
    if (!res.valid) {
      warnings.push({ key: item.key, kind: item.kind, raw: item.raw.trim() });
    }
  });
  return warnings;
}

function dceGroupEmbedFields(fields) {
  const list = Array.isArray(fields) ? fields : [];
  const rows = [];
  let inlineBuffer = [];

  function flushInline() {
    if (!inlineBuffer.length) return;
    for (let i = 0; i < inlineBuffer.length; i += 3) {
      const slice = inlineBuffer.slice(i, i + 3);
      const colSpan = 12 / slice.length;
      rows.push({
        inline: true,
        items: slice.map((entry) => ({
          field: entry.field,
          index: entry.index,
          colSpan
        }))
      });
    }
    inlineBuffer = [];
  }

  list.forEach((field, index) => {
    if (field && field.inline) {
      inlineBuffer.push({ field, index });
    } else {
      flushInline();
      rows.push({
        inline: false,
        items: [{ field, index, colSpan: 12 }]
      });
    }
  });
  flushInline();
  return rows;
}

function dceApplyInlineFormatting(escapedText, options) {
  const opts = options || {};
  const allowLinks = opts.allowLinks !== false;
  const renderTimestamps = opts.renderTimestamps !== false;
  const lang = opts.lang === "en" ? "en" : "es";
  const nowMs = typeof opts.nowMs === "number" ? opts.nowMs : Date.now();
  const placeholders = [];

  function hold(html) {
    const idx = placeholders.length;
    placeholders.push(html);
    return `\u0001PH${idx}\u0001`;
  }

  let out = String(escapedText == null ? "" : escapedText);
  if (!opts._inlineCodeHandled) {
    out = out.replace(/[\u0000\u0001]/g, "");
  }

  // 1. Proteger códigos inline si no vienen ya protegidos
  if (!opts._inlineCodeHandled) {
    out = out.replace(/`([^`\n]+)`/g, (_, code) => hold(`<code class="dce-md-code">${code}</code>`));
  }

  // 2. Proteger marcas de tiempo de Discord <t:UNIX[:fmt]> (ya escapadas a &lt;t:...&gt;)
  if (renderTimestamps) {
    out = out.replace(/&lt;t:(-?\d{1,13})(?::([tTdDfFR]))?&gt;/g, (full, secStr, fmt) => {
      const sec = Number(secStr);
      const format = fmt || "f";
      if (!Number.isFinite(sec) || !DCE_TS_FORMATS.includes(format)) return full;
      const formatted = dceFormatDiscordTimestamp(sec, format, lang, nowMs);
      if (!formatted) return full;
      return hold(`<span class="dce-md-ts" title="&lt;t:${sec}:${format}&gt;">${dceEscapeHtml(formatted)}</span>`);
    });
  }

  // 3. Proteger enlaces Markdown [texto](https://...) antes de negritas/cursivas para no romper URLs con "_" o "*"
  if (allowLinks) {
    out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s<)]+(?:\([^\s<)]*\)[^\s<)]*)*)\)/g, (full, label, escapedUrl) => {
      const unescapedUrl = escapedUrl.replace(/&amp;/g, "&");
      const check = dceValidateHttpUrl(unescapedUrl);
      if (!check.valid || check.empty) return full;
      const formattedLabel = dceApplyInlineFormatting(label, {
        allowLinks: false,
        renderTimestamps,
        lang,
        nowMs,
        _inlineCodeHandled: true
      });
      return hold(`<a class="dce-md-link" href="${escapedUrl}" target="_blank" rel="noopener noreferrer">${formattedLabel}</a>`);
    });

    // Enlaces sueltos https://...
    out = out.replace(/(^|[\s(>]|&quot;|&#039;)(https?:\/\/(?:(?!&(?:quot|#039|lt|gt);)[^\s<])+)/g, (full, prefix, rawUrl) => {
      let cleanUrl = rawUrl;
      let trail = "";
      while (cleanUrl.length > 0) {
        const last = cleanUrl[cleanUrl.length - 1];
        if (/[.,:;!?}\]]/.test(last)) {
          trail = last + trail;
          cleanUrl = cleanUrl.slice(0, -1);
        } else if (last === ")" && (cleanUrl.match(/\(/g) || []).length < (cleanUrl.match(/\)/g) || []).length) {
          trail = last + trail;
          cleanUrl = cleanUrl.slice(0, -1);
        } else {
          break;
        }
      }
      const unescapedUrl = cleanUrl.replace(/&amp;/g, "&");
      const check = dceValidateHttpUrl(unescapedUrl);
      if (!check.valid || check.empty) return full;
      return `${prefix}${hold(`<a class="dce-md-link" href="${cleanUrl}" target="_blank" rel="noopener noreferrer">${cleanUrl}</a>`)}${trail}`;
    });
  }

  // 4. Formatos de texto (de más específico a menos específico)
  out = out.replace(/\*\*\*([^\s*](?:[^\n]*?[^\s*])?)\*\*\*/g, "<strong><em>$1</em></strong>");
  out = out.replace(/\*\*([^\s*](?:[^\n]*?[^\s*])?)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/__([^\n]+?)__/g, "<u>$1</u>");
  out = out.replace(/\*([^\s*](?:[^*\n]*?[^\s*])?)\*/g, "<em>$1</em>");
  out = out.replace(/(^|[^\w])_([^\s_](?:[^_\n]*?[^\s_])?)_(?=$|[^\w])/g, "$1<em>$2</em>");
  out = out.replace(/~~([^\n]+?)~~/g, "<del>$1</del>");
  out = out.replace(/\|\|([^\n]+?)\|\|/g, '<span class="dce-md-spoiler">$1</span>');

  // 5. Restaurar placeholders (hasta que no quede ninguno anidado)
  let guard = 0;
  while (/\u0001PH\d+\u0001/.test(out) && guard < 10) {
    out = out.replace(/\u0001PH(\d+)\u0001/g, (_, idx) => placeholders[Number(idx)] || "");
    guard++;
  }

  return out;
}

function dceRenderInlineMarkdown(raw, options) {
  const escaped = dceEscapeHtml(raw == null ? "" : raw).replace(/\r\n?/g, "\n");
  return dceApplyInlineFormatting(escaped, options);
}

function dceRenderDiscordMarkdown(raw, options) {
  const opts = options || {};
  const text = String(raw == null ? "" : raw).replace(/[\u0000\u0001]/g, "").replace(/\r\n?/g, "\n");
  if (!text) return "";

  // Escapar HTML primero para garantizar seguridad frente a XSS
  let escaped = dceEscapeHtml(text);

  const codeBlocks = [];
  const inlineCodes = [];

  // Extraer bloques de código ```...``` antes de cualquier formato de bloque o línea
  escaped = escaped.replace(/```(?:([a-zA-Z0-9_+-]+)\n)?([\s\S]*?)```/g, (_, langTag, body) => {
    const idx = codeBlocks.length;
    const cleanBody = body.replace(/\n$/, "");
    const langAttr = langTag ? ` data-lang="${langTag}"` : "";
    codeBlocks.push(`<pre class="dce-md-codeblock"${langAttr}><code>${cleanBody}</code></pre>`);
    return `\u0000CB${idx}\u0000`;
  });

  // Extraer código en línea `...`
  escaped = escaped.replace(/`([^`\n]+)`/g, (_, code) => {
    const idx = inlineCodes.length;
    inlineCodes.push(`<code class="dce-md-code">${code}</code>`);
    return `\u0000IC${idx}\u0000`;
  });

  const inlineOpts = {
    allowLinks: opts.allowLinks !== false,
    renderTimestamps: opts.renderTimestamps !== false,
    lang: opts.lang === "en" ? "en" : "es",
    nowMs: typeof opts.nowMs === "number" ? opts.nowMs : Date.now(),
    _inlineCodeHandled: true
  };

  function formatLine(line) {
    return dceApplyInlineFormatting(line, inlineOpts);
  }

  const lines = escaped.split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Bloque de código aislado en una línea
    const cbExact = line.match(/^\u0000CB(\d+)\u0000$/);
    if (cbExact) {
      blocks.push(line);
      i++;
      continue;
    }

    // Cita multilínea >>> hasta el final
    if (/^&gt;&gt;&gt;\s?/.test(line)) {
      const rest = [line.replace(/^&gt;&gt;&gt;\s?/, "")];
      i++;
      while (i < lines.length) {
        rest.push(lines[i]);
        i++;
      }
      blocks.push(`<blockquote class="dce-md-quote">${rest.map(formatLine).join("<br>")}</blockquote>`);
      continue;
    }

    // Cita de una o varias líneas >
    if (/^&gt;(?: |$)/.test(line)) {
      const qLines = [];
      while (i < lines.length && /^&gt;(?: |$)/.test(lines[i])) {
        qLines.push(formatLine(lines[i].replace(/^&gt; ?/, "")));
        i++;
      }
      blocks.push(`<blockquote class="dce-md-quote">${qLines.join("<br>")}</blockquote>`);
      continue;
    }

    // Títulos #, ##, ###
    const hMatch = line.match(/^(#{1,3})\s+(.+)$/);
    if (hMatch) {
      const level = hMatch[1].length;
      blocks.push(`<h${level} class="dce-md-h${level}">${formatLine(hMatch[2])}</h${level}>`);
      i++;
      continue;
    }

    // Subtexto -#
    const subMatch = line.match(/^-#\s+(.+)$/);
    if (subMatch) {
      blocks.push(`<div class="dce-md-subtext">${formatLine(subMatch[1])}</div>`);
      i++;
      continue;
    }

    // Listas desordenadas (- o *)
    if (/^\s*[-*]\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const m = lines[i].match(/^(\s*)[-*]\s+(.*)$/);
        const nested = m[1].length >= 2 ? ' class="dce-md-li-nested"' : "";
        items.push(`<li${nested}>${formatLine(m[2])}</li>`);
        i++;
      }
      blocks.push(`<ul class="dce-md-list">${items.join("")}</ul>`);
      continue;
    }

    // Listas ordenadas (1. )
    if (/^\s*\d+\.\s+/.test(line)) {
      const items = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const m = lines[i].match(/^(\s*)\d+\.\s+(.*)$/);
        const nested = m[1].length >= 2 ? ' class="dce-md-li-nested"' : "";
        items.push(`<li${nested}>${formatLine(m[2])}</li>`);
        i++;
      }
      blocks.push(`<ol class="dce-md-list dce-md-ol">${items.join("")}</ol>`);
      continue;
    }

    // Línea vacía: separador de párrafo
    if (line === "") {
      blocks.push('<div class="dce-md-gap" aria-hidden="true"></div>');
      i++;
      continue;
    }

    // Líneas normales agrupadas hasta el siguiente bloque especial o línea vacía
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i] !== "" &&
      !/^\u0000CB\d+\u0000$/.test(lines[i]) &&
      !/^&gt;(?: |$)/.test(lines[i]) &&
      !/^&gt;&gt;&gt;\s?/.test(lines[i]) &&
      !/^#{1,3}\s+/.test(lines[i]) &&
      !/^-#\s+/.test(lines[i]) &&
      !/^\s*[-*]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i])
    ) {
      paraLines.push(formatLine(lines[i]));
      i++;
    }
    blocks.push(`<p class="dce-md-p">${paraLines.join("<br>")}</p>`);
  }

  let html = blocks.join("");

  // Restaurar código en línea y bloques de código
  html = html.replace(/\u0000IC(\d+)\u0000/g, (_, idx) => inlineCodes[Number(idx)] || "");
  html = html.replace(/\u0000CB(\d+)\u0000/g, (_, idx) => codeBlocks[Number(idx)] || "");

  return html;
}

function dceToDatetimeLocalValue(date) {
  if (!(date instanceof Date) || Number.isNaN(date.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function dceFromDatetimeLocalValue(str) {
  const raw = String(str == null ? "" : str).trim();
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  const day = Number(m[3]);
  const hour = Number(m[4]);
  const minute = Number(m[5]);
  const second = Number(m[6] || "0");
  const d = new Date(year, month - 1, day, hour, minute, second, 0);
  if (
    Number.isNaN(d.getTime()) ||
    d.getFullYear() !== year ||
    d.getMonth() !== month - 1 ||
    d.getDate() !== day ||
    d.getHours() !== hour ||
    d.getMinutes() !== minute ||
    d.getSeconds() !== second
  ) {
    return null;
  }
  return d;
}

function dceResolveTimestampIso(state, nowDate) {
  const s = dceNormalizeEmbedState(state);
  if (s.timestampMode === "none") return null;
  if (s.timestampMode === "now") {
    const ref = nowDate instanceof Date && !Number.isNaN(nowDate.getTime()) ? nowDate : new Date();
    return ref.toISOString();
  }
  if (s.timestampMode === "custom") {
    const d = dceFromDatetimeLocalValue(s.timestampCustom);
    if (d) return d.toISOString();
    if (s.timestampCustom) {
      const parsed = new Date(s.timestampCustom);
      if (!Number.isNaN(parsed.getTime())) return parsed.toISOString();
    }
  }
  return null;
}

function dceBuildWebhookPayload(state, nowDate) {
  const s = dceNormalizeEmbedState(state);
  const embed = {};

  if (s.author.name) {
    embed.author = { name: s.author.name };
    const authorUrl = dceValidateHttpUrl(s.author.url);
    if (authorUrl.valid && !authorUrl.empty) embed.author.url = authorUrl.url;
    const authorIcon = dceValidateHttpUrl(s.author.iconUrl);
    if (authorIcon.valid && !authorIcon.empty) embed.author.icon_url = authorIcon.url;
  }

  if (s.title) embed.title = s.title;
  const titleUrl = dceValidateHttpUrl(s.url);
  if (titleUrl.valid && !titleUrl.empty) embed.url = titleUrl.url;
  if (s.description) embed.description = s.description;

  if (s.colorEnabled) {
    const parsedColor = dceParseColor(s.colorHex);
    if (parsedColor.valid && !parsedColor.empty) {
      embed.color = parsedColor.int;
    }
  }

  const activeFields = s.fields
    .filter((f) => f.name !== "" || f.value !== "")
    .map((f) => ({
      name: f.name,
      value: f.value,
      inline: Boolean(f.inline)
    }));
  if (activeFields.length) embed.fields = activeFields;

  const thumbCheck = dceValidateHttpUrl(s.thumbnailUrl);
  if (thumbCheck.valid && !thumbCheck.empty) {
    embed.thumbnail = { url: thumbCheck.url };
  }

  const imgCheck = dceValidateHttpUrl(s.imageUrl);
  if (imgCheck.valid && !imgCheck.empty) {
    embed.image = { url: imgCheck.url };
  }

  if (s.footer.text) {
    embed.footer = { text: s.footer.text };
    const footerIcon = dceValidateHttpUrl(s.footer.iconUrl);
    if (footerIcon.valid && !footerIcon.empty) embed.footer.icon_url = footerIcon.url;
  }

  const tsIso = dceResolveTimestampIso(s, nowDate);
  if (tsIso) embed.timestamp = tsIso;

  return {
    content: s.content,
    embeds: Object.keys(embed).length ? [embed] : []
  };
}

function dceEscapePyString(str) {
  let out = '"';
  const s = String(str == null ? "" : str);
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    const code = s.charCodeAt(i);
    if (ch === "\\") out += "\\\\";
    else if (ch === '"') out += '\\"';
    else if (ch === "\n") out += "\\n";
    else if (ch === "\r") out += "\\r";
    else if (ch === "\t") out += "\\t";
    else if (code < 0x20 || code === 0x7f) {
      out += "\\x" + code.toString(16).padStart(2, "0");
    } else {
      out += ch;
    }
  }
  return out + '"';
}

function dceEscapeJsString(str) {
  return JSON.stringify(String(str == null ? "" : str))
    .replace(/\u2028/g, "\\u2028")
    .replace(/\u2029/g, "\\u2029");
}

function dceGenerateDiscordPy(state, nowDate) {
  const s = dceNormalizeEmbedState(state);
  const payload = dceBuildWebhookPayload(s, nowDate);
  const embed = payload.embeds[0] || {};
  const lines = ["import discord"];
  const hasTimestamp = s.timestampMode === "now" || Boolean(embed.timestamp);

  if (hasTimestamp) {
    lines.push("from datetime import datetime, timezone");
  }
  lines.push("");

  const embedArgs = [];
  if (embed.title !== undefined) embedArgs.push(`    title=${dceEscapePyString(embed.title)}`);
  if (embed.url !== undefined) embedArgs.push(`    url=${dceEscapePyString(embed.url)}`);
  if (embed.description !== undefined) embedArgs.push(`    description=${dceEscapePyString(embed.description)}`);
  if (embed.color !== undefined) {
    embedArgs.push(`    color=discord.Color(0x${embed.color.toString(16).padStart(6, "0")})`);
  }
  if (s.timestampMode === "now") {
    embedArgs.push("    timestamp=datetime.now(timezone.utc)");
  } else if (embed.timestamp) {
    const isoUtc = embed.timestamp.replace(/Z$/, "+00:00");
    embedArgs.push(`    timestamp=datetime.fromisoformat(${dceEscapePyString(isoUtc)})`);
  }

  if (embedArgs.length) {
    lines.push("embed = discord.Embed(");
    lines.push(embedArgs.join(",\n"));
    lines.push(")");
  } else {
    lines.push("embed = discord.Embed()");
  }

  if (embed.author) {
    const args = [`name=${dceEscapePyString(embed.author.name)}`];
    if (embed.author.url) args.push(`url=${dceEscapePyString(embed.author.url)}`);
    if (embed.author.icon_url) args.push(`icon_url=${dceEscapePyString(embed.author.icon_url)}`);
    lines.push(`embed.set_author(${args.join(", ")})`);
  }

  if (embed.fields) {
    embed.fields.forEach((f) => {
      lines.push(
        `embed.add_field(name=${dceEscapePyString(f.name)}, value=${dceEscapePyString(f.value)}, inline=${f.inline ? "True" : "False"})`
      );
    });
  }

  if (embed.thumbnail) {
    lines.push(`embed.set_thumbnail(url=${dceEscapePyString(embed.thumbnail.url)})`);
  }
  if (embed.image) {
    lines.push(`embed.set_image(url=${dceEscapePyString(embed.image.url)})`);
  }

  if (embed.footer) {
    const args = [`text=${dceEscapePyString(embed.footer.text)}`];
    if (embed.footer.icon_url) args.push(`icon_url=${dceEscapePyString(embed.footer.icon_url)}`);
    lines.push(`embed.set_footer(${args.join(", ")})`);
  }

  lines.push("");
  if (payload.content) {
    lines.push(`await channel.send(content=${dceEscapePyString(payload.content)}, embed=embed)`);
  } else {
    lines.push("await channel.send(embed=embed)");
  }

  return lines.join("\n");
}

function dceGenerateDiscordJs(state, nowDate) {
  const s = dceNormalizeEmbedState(state);
  const payload = dceBuildWebhookPayload(s, nowDate);
  const embed = payload.embeds[0] || {};
  const lines = ['const { EmbedBuilder } = require("discord.js");', ""];

  const chain = [];
  if (embed.title !== undefined) chain.push(`  .setTitle(${dceEscapeJsString(embed.title)})`);
  if (embed.url !== undefined) chain.push(`  .setURL(${dceEscapeJsString(embed.url)})`);
  if (embed.description !== undefined) chain.push(`  .setDescription(${dceEscapeJsString(embed.description)})`);
  if (embed.color !== undefined) {
    chain.push(`  .setColor(0x${embed.color.toString(16).padStart(6, "0")})`);
  }

  if (embed.author) {
    const props = [`name: ${dceEscapeJsString(embed.author.name)}`];
    if (embed.author.url) props.push(`url: ${dceEscapeJsString(embed.author.url)}`);
    if (embed.author.icon_url) props.push(`iconURL: ${dceEscapeJsString(embed.author.icon_url)}`);
    chain.push(`  .setAuthor({ ${props.join(", ")} })`);
  }

  if (embed.fields && embed.fields.length) {
    const fieldLines = embed.fields.map(
      (f) => `    { name: ${dceEscapeJsString(f.name)}, value: ${dceEscapeJsString(f.value)}, inline: ${f.inline ? "true" : "false"} }`
    );
    chain.push(`  .addFields(\n${fieldLines.join(",\n")}\n  )`);
  }

  if (embed.thumbnail) {
    chain.push(`  .setThumbnail(${dceEscapeJsString(embed.thumbnail.url)})`);
  }
  if (embed.image) {
    chain.push(`  .setImage(${dceEscapeJsString(embed.image.url)})`);
  }

  if (embed.footer) {
    const props = [`text: ${dceEscapeJsString(embed.footer.text)}`];
    if (embed.footer.icon_url) props.push(`iconURL: ${dceEscapeJsString(embed.footer.icon_url)}`);
    chain.push(`  .setFooter({ ${props.join(", ")} })`);
  }

  if (s.timestampMode === "now") {
    chain.push("  .setTimestamp()");
  } else if (embed.timestamp) {
    chain.push(`  .setTimestamp(new Date(${dceEscapeJsString(embed.timestamp)}))`);
  }

  if (chain.length) {
    lines.push("const embed = new EmbedBuilder()");
    lines.push(chain.join("\n") + ";");
  } else {
    lines.push("const embed = new EmbedBuilder();");
  }

  lines.push("");
  if (payload.content) {
    lines.push(`await channel.send({ content: ${dceEscapeJsString(payload.content)}, embeds: [embed] });`);
  } else {
    lines.push("await channel.send({ embeds: [embed] });");
  }

  return lines.join("\n");
}

function dceImportEmbedJson(rawText, lang) {
  const l = lang === "en" ? "en" : "es";
  const text = String(rawText == null ? "" : rawText).trim();
  if (!text) {
    return {
      ok: false,
      error: dceMsg(l, "Pega un JSON de webhook o de embed antes de importar.", "Paste a webhook or embed JSON before importing.")
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (e) {
    return {
      ok: false,
      error: dceMsg(l, `El JSON no es válido: ${e.message}`, `Invalid JSON: ${e.message}`)
    };
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return {
      ok: false,
      error: dceMsg(l, "El JSON debe ser un objeto (un webhook con «embeds» o un embed suelto).", "The JSON must be an object (a webhook with “embeds” or a standalone embed).")
    };
  }

  const warnings = [];
  let content = "";
  let embedObj = null;

  const isWebhook = "embeds" in parsed || "content" in parsed || "username" in parsed || "avatar_url" in parsed;
  if (isWebhook) {
    if ("content" in parsed && parsed.content !== null && parsed.content !== undefined) {
      if (typeof parsed.content !== "string") {
        return {
          ok: false,
          error: dceMsg(l, "El campo «content» debe ser una cadena de texto.", "The “content” field must be a string.")
        };
      }
      content = parsed.content;
    }
    if ("embeds" in parsed && parsed.embeds !== undefined) {
      if (!Array.isArray(parsed.embeds)) {
        return {
          ok: false,
          error: dceMsg(l, "El campo «embeds» debe ser un array.", "The “embeds” field must be an array.")
        };
      }
      if (parsed.embeds.length > 1) {
        warnings.push(dceMsg(
          l,
          `El webhook incluye ${parsed.embeds.length} embeds; se ha cargado el primero.`,
          `The webhook contains ${parsed.embeds.length} embeds; the first one was loaded.`
        ));
      }
      if (parsed.embeds.length > 0) {
        if (!parsed.embeds[0] || typeof parsed.embeds[0] !== "object" || Array.isArray(parsed.embeds[0])) {
          return {
            ok: false,
            error: dceMsg(l, "El primer elemento de «embeds» debe ser un objeto.", "The first element of “embeds” must be an object.")
          };
        }
        embedObj = parsed.embeds[0];
      } else {
        embedObj = {};
      }
    } else {
      embedObj = {};
    }
  } else {
    const embedKeys = ["title", "description", "url", "color", "author", "fields", "image", "thumbnail", "footer", "timestamp"];
    const hasKnown = embedKeys.some((k) => k in parsed);
    if (!hasKnown) {
      return {
        ok: false,
        error: dceMsg(
          l,
          "El objeto no contiene campos conocidos de webhook ni de embed de Discord.",
          "The object doesn't contain any recognized Discord webhook or embed fields."
        )
      };
    }
    embedObj = parsed;
  }

  // Validar tipos del embed
  for (const strKey of ["title", "description", "url"]) {
    if (embedObj[strKey] !== undefined && embedObj[strKey] !== null && typeof embedObj[strKey] !== "string") {
      return {
        ok: false,
        error: dceMsg(l, `El campo «${strKey}» debe ser texto.`, `The “${strKey}” field must be a string.`)
      };
    }
  }

  let colorEnabled = false;
  let colorHex = "";
  if (embedObj.color !== undefined && embedObj.color !== null) {
    const c = dceParseColor(embedObj.color);
    if (!c.valid) {
      return {
        ok: false,
        error: dceMsg(
          l,
          "El campo «color» debe ser un entero entre 0 y 16777215 o un color hexadecimal válido.",
          "The “color” field must be an integer between 0 and 16777215 or a valid hex color."
        )
      };
    }
    if (!c.empty) {
      colorEnabled = true;
      colorHex = c.hex;
    }
  }

  const author = { name: "", iconUrl: "", url: "" };
  if (embedObj.author !== undefined && embedObj.author !== null) {
    if (typeof embedObj.author !== "object" || Array.isArray(embedObj.author)) {
      return {
        ok: false,
        error: dceMsg(l, "El campo «author» debe ser un objeto.", "The “author” field must be an object.")
      };
    }
    if (embedObj.author.name != null) author.name = String(embedObj.author.name);
    if (embedObj.author.icon_url != null) author.iconUrl = String(embedObj.author.icon_url);
    else if (embedObj.author.iconURL != null) author.iconUrl = String(embedObj.author.iconURL);
    if (embedObj.author.url != null) author.url = String(embedObj.author.url);
  }

  const fields = [];
  if (embedObj.fields !== undefined && embedObj.fields !== null) {
    if (!Array.isArray(embedObj.fields)) {
      return {
        ok: false,
        error: dceMsg(l, "El campo «fields» debe ser un array.", "The “fields” field must be an array.")
      };
    }
    for (let idx = 0; idx < embedObj.fields.length; idx++) {
      const f = embedObj.fields[idx];
      if (!f || typeof f !== "object" || Array.isArray(f)) {
        return {
          ok: false,
          error: dceMsg(l, `El campo en la posición ${idx + 1} debe ser un objeto.`, `Field at position ${idx + 1} must be an object.`)
        };
      }
      fields.push({
        name: f.name != null ? String(f.name) : "",
        value: f.value != null ? String(f.value) : "",
        inline: Boolean(f.inline)
      });
    }
  }

  let thumbnailUrl = "";
  if (embedObj.thumbnail !== undefined && embedObj.thumbnail !== null) {
    if (typeof embedObj.thumbnail !== "object" || Array.isArray(embedObj.thumbnail)) {
      return {
        ok: false,
        error: dceMsg(l, "El campo «thumbnail» debe ser un objeto con «url».", "The “thumbnail” field must be an object with “url”.")
      };
    }
    if (embedObj.thumbnail.url != null) thumbnailUrl = String(embedObj.thumbnail.url);
  }

  let imageUrl = "";
  if (embedObj.image !== undefined && embedObj.image !== null) {
    if (typeof embedObj.image !== "object" || Array.isArray(embedObj.image)) {
      return {
        ok: false,
        error: dceMsg(l, "El campo «image» debe ser un objeto con «url».", "The “image” field must be an object with “url”.")
      };
    }
    if (embedObj.image.url != null) imageUrl = String(embedObj.image.url);
  }

  const footer = { text: "", iconUrl: "" };
  if (embedObj.footer !== undefined && embedObj.footer !== null) {
    if (typeof embedObj.footer !== "object" || Array.isArray(embedObj.footer)) {
      return {
        ok: false,
        error: dceMsg(l, "El campo «footer» debe ser un objeto.", "The “footer” field must be an object.")
      };
    }
    if (embedObj.footer.text != null) footer.text = String(embedObj.footer.text);
    if (embedObj.footer.icon_url != null) footer.iconUrl = String(embedObj.footer.icon_url);
    else if (embedObj.footer.iconURL != null) footer.iconUrl = String(embedObj.footer.iconURL);
  }

  let timestampMode = "none";
  let timestampCustom = "";
  if (embedObj.timestamp !== undefined && embedObj.timestamp !== null && embedObj.timestamp !== "") {
    if (typeof embedObj.timestamp !== "string" && typeof embedObj.timestamp !== "number") {
      return {
        ok: false,
        error: dceMsg(l, "El campo «timestamp» debe ser una fecha ISO 8601 válida.", "The “timestamp” field must be a valid ISO 8601 date.")
      };
    }
    const tsDate = new Date(embedObj.timestamp);
    if (Number.isNaN(tsDate.getTime())) {
      return {
        ok: false,
        error: dceMsg(l, "La fecha de «timestamp» no es válida.", "The “timestamp” date isn't valid.")
      };
    }
    timestampMode = "custom";
    timestampCustom = dceToDatetimeLocalValue(tsDate);
  }

  const state = dceNormalizeEmbedState({
    content,
    author,
    title: embedObj.title || "",
    url: embedObj.url || "",
    description: embedObj.description || "",
    colorEnabled,
    colorHex,
    fields,
    thumbnailUrl,
    imageUrl,
    footer,
    timestampMode,
    timestampCustom
  });

  return { ok: true, state, warnings };
}

function dceGetSampleEmbed(lang) {
  if (lang === "en") {
    return dceNormalizeEmbedState({
      content: "Scheduled maintenance completed with no service interruptions.",
      author: {
        name: "Deploy Monitor · v2.4.0",
        iconUrl: "",
        url: "https://davito.dev"
      },
      title: "Release notes and cluster status",
      url: "https://status.davito.dev",
      description: [
        "The **queue worker** and the *HTTP gateway* are now running on the new release.",
        "",
        "> Remember to update your local `.env` template if you run the staging environment.",
        "",
        "### Main changes",
        "- Reduced SQLite WAL lock contention during peak hours",
        "- Added automatic health checks before switching traffic",
        "- Full changelog in [the documentation](https://davito.dev/lab)",
        "",
        "-# Automatic notice sent from the release pipeline"
      ].join("\n"),
      colorEnabled: true,
      colorHex: "#ff6b4a",
      fields: [
        { name: "Environment", value: "`production`", inline: true },
        { name: "Version", value: "`v2.4.0`", inline: true },
        { name: "Latency (p95)", value: "`18 ms`", inline: true },
        {
          name: "Rollback plan",
          value: "Previous container image tagged as `v2.3.9` and ready if health checks fail.",
          inline: false
        }
      ],
      thumbnailUrl: "",
      imageUrl: "",
      footer: {
        text: "Deployed on Ubuntu 26.04 LTS",
        iconUrl: ""
      },
      timestampMode: "now",
      timestampCustom: ""
    });
  }

  return dceNormalizeEmbedState({
    content: "Mantenimiento programado completado sin cortes de servicio.",
    author: {
      name: "Monitor de despliegues · v2.4.0",
      iconUrl: "",
      url: "https://davito.dev"
    },
    title: "Notas de la versión y estado del clúster",
    url: "https://status.davito.dev",
    description: [
      "El **procesador de colas** y la *pasarela HTTP* ya corren sobre la nueva versión.",
      "",
      "> Recuerda actualizar la plantilla `.env` si levantas el entorno de pruebas en local.",
      "",
      "### Cambios principales",
      "- Menos bloqueos en SQLite en modo WAL durante las horas punta",
      "- Comprobación automática de salud antes de redirigir el tráfico",
      "- Registro completo en [la documentación](https://davito.dev/lab)",
      "",
      "-# Aviso automático enviado desde la tubería de despliegue"
    ].join("\n"),
    colorEnabled: true,
    colorHex: "#ff6b4a",
    fields: [
      { name: "Entorno", value: "`producción`", inline: true },
      { name: "Versión", value: "`v2.4.0`", inline: true },
      { name: "Latencia (p95)", value: "`18 ms`", inline: true },
      {
        name: "Plan de vuelta atrás",
        value: "Imagen anterior etiquetada como `v2.3.9` y lista si fallan los health checks.",
        inline: false
      }
    ],
    thumbnailUrl: "",
    imageUrl: "",
    footer: {
      text: "Desplegado en Ubuntu 26.04 LTS",
      iconUrl: ""
    },
    timestampMode: "now",
    timestampCustom: ""
  });
}

function dceFormatRelativeTime(targetUnixSec, nowMs, lang) {
  const refMs = typeof nowMs === "number" ? nowMs : Date.now();
  const diffSec = targetUnixSec - refMs / 1000;
  const absRounded = Math.round(Math.abs(diffSec));
  const units = [
    ["year", 31536000],
    ["month", 2592000],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
    ["second", 1]
  ];
  const [unit, size] = units.find(([, s]) => absRounded >= s) || units[units.length - 1];
  const value = Math.round(diffSec / size);
  const rtf = new Intl.RelativeTimeFormat(lang === "en" ? "en" : "es", { numeric: "auto" });
  return rtf.format(value, unit);
}

function dceFormatDiscordTimestamp(unixSec, format, lang, nowMs) {
  const sec = Number(unixSec);
  if (!Number.isFinite(sec)) return "";
  const date = new Date(sec * 1000);
  if (Number.isNaN(date.getTime())) return "";

  const l = lang === "en" ? "en" : "es";
  const locale = l === "en" ? "en-GB" : "es-ES";

  switch (format) {
    case "t":
      return new Intl.DateTimeFormat(locale, { timeStyle: "short" }).format(date);
    case "T":
      return new Intl.DateTimeFormat(locale, { timeStyle: "medium" }).format(date);
    case "d":
      return new Intl.DateTimeFormat(locale, { day: "2-digit", month: "2-digit", year: "numeric" }).format(date);
    case "D":
      return new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(date);
    case "f":
      return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short" }).format(date);
    case "F":
      return new Intl.DateTimeFormat(locale, { dateStyle: "full", timeStyle: "short" }).format(date);
    case "R":
      return dceFormatRelativeTime(sec, nowMs, l);
    default:
      return "";
  }
}

function dceGetAllTimestampPreviews(unixSec, lang, nowMs) {
  const sec = Math.trunc(Number(unixSec));
  return DCE_TS_FORMATS.map((format) => ({
    format,
    tag: `<t:${sec}:${format}>`,
    preview: dceFormatDiscordTimestamp(sec, format, lang, nowMs)
  }));
}

function dceParseTimestampInput(raw, lang) {
  const l = lang === "en" ? "en" : "es";
  const text = String(raw == null ? "" : raw).trim();
  if (!text) return { ok: false, empty: true, error: "" };

  // Formato Discord <t:UNIX[:t|T|d|D|f|F|R]>
  if (text.startsWith("<")) {
    const m = text.match(/^<t:(-?\d+)(?::([A-Za-z]))?>$/);
    if (!m) {
      return {
        ok: false,
        empty: false,
        error: dceMsg(
          l,
          "La marca debe seguir el formato <t:SEGUNDOS> o <t:SEGUNDOS:t|T|d|D|f|F|R>.",
          "The tag must match <t:SECONDS> or <t:SECONDS:t|T|d|D|f|F|R>."
        )
      };
    }
    const fmt = m[2] || null;
    if (fmt && !DCE_TS_FORMATS.includes(fmt)) {
      return {
        ok: false,
        empty: false,
        error: dceMsg(
          l,
          `Formato «:${fmt}» no válido. Usa uno de: t, T, d, D, f, F o R.`,
          `Invalid format “:${fmt}”. Use one of: t, T, d, D, f, F or R.`
        )
      };
    }
    const sec = Number(m[1]);
    const date = new Date(sec * 1000);
    if (!Number.isSafeInteger(sec) || Number.isNaN(date.getTime())) {
      return {
        ok: false,
        empty: false,
        error: dceMsg(l, "Ese timestamp Unix está fuera de rango.", "That Unix timestamp is out of range.")
      };
    }
    return {
      ok: true,
      unit: "tag",
      format: fmt,
      unixSec: sec,
      date
    };
  }

  // Número Unix (segundos o milisegundos)
  if (!/^-?\d+$/.test(text)) {
    return {
      ok: false,
      empty: false,
      error: dceMsg(
        l,
        "Introduce un timestamp Unix en segundos o milisegundos, o una marca <t:…>.",
        "Enter a Unix timestamp in seconds or milliseconds, or a <t:…> tag."
      )
    };
  }

  const num = Number(text);
  if (!Number.isSafeInteger(num)) {
    return {
      ok: false,
      empty: false,
      error: dceMsg(l, "El número es demasiado grande para representarlo como fecha.", "The number is too large to represent as a date.")
    };
  }

  const isMs = Math.abs(num) >= 1e11;
  const unixSec = isMs ? Math.floor(num / 1000) : num;
  const date = new Date(isMs ? num : num * 1000);

  if (Number.isNaN(date.getTime())) {
    return {
      ok: false,
      empty: false,
      error: dceMsg(l, "Ese timestamp está fuera del rango válido de fechas.", "That timestamp is outside the valid date range.")
    };
  }

  return {
    ok: true,
    unit: isMs ? "ms" : "s",
    format: null,
    unixSec,
    date
  };
}

if (typeof module !== "undefined") {
  module.exports = {
    DCE_LIMITS,
    DCE_TS_FORMATS,
    dceEscapeHtml,
    dceValidateHttpUrl,
    dceParseColor,
    dceNormalizeEmbedState,
    dceComputeLimits,
    dceCollectUrlWarnings,
    dceGroupEmbedFields,
    dceRenderInlineMarkdown,
    dceRenderDiscordMarkdown,
    dceToDatetimeLocalValue,
    dceFromDatetimeLocalValue,
    dceResolveTimestampIso,
    dceBuildWebhookPayload,
    dceEscapePyString,
    dceEscapeJsString,
    dceGenerateDiscordPy,
    dceGenerateDiscordJs,
    dceImportEmbedJson,
    dceGetSampleEmbed,
    dceFormatRelativeTime,
    dceFormatDiscordTimestamp,
    dceGetAllTimestampPreviews,
    dceParseTimestampInput
  };
}
