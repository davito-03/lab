"use strict";

function splitOutsideQuotes(text, separator) {
  const chars = text.split("");
  let quote = null, escaped = false, depth = 0, start = 0, parts = [];
  for (let i = 0; i < chars.length; i++) {
    const c = chars[i];
    if (escaped) { escaped = false; continue; }
    if (c === "\\" && quote !== "'") { escaped = true; continue; }
    if ((c === "'" || c === '"') && !quote) { quote = c; continue; }
    if (quote && c === quote) { quote = null; continue; }
    if (!quote) {
      if (c === "[") depth++;
      if (c === "]") depth--;
      if (depth === 0 && text.startsWith(separator, i)) {
        parts.push(text.slice(start, i)); start = i + separator.length; i += separator.length - 1;
      }
    }
  }
  parts.push(text.slice(start));
  return parts;
}

function tokenizeShell(input, options) {
  const src = String(input || "").replace(/\\\r?\n[ \t]*/g, "");
  const out = [], quoteState = { quote: null };
  let token = "";
  let inToken = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoteState.quote) {
      if (c === quoteState.quote) {
        quoteState.quote = null;
      } else if (c === "\\" && quoteState.quote === '"' && i + 1 < src.length) {
        const n = src[++i];
        if (n === '"' || n === "\\" || n === "$" || n === "`") token += n;
        else token += "\\" + n;
      } else {
        token += c;
      }
      inToken = true;
      continue;
    }
    if (c === "'" || c === '"') {
      quoteState.quote = c; inToken = true; continue;
    }
    if (c === "\\") {
      if (i + 1 < src.length) token += src[++i];
      inToken = true;
      continue;
    }
    if (/[\s]/.test(c)) {
      if (inToken) { out.push(token); token = ""; inToken = false; }
      continue;
    }
    token += c; inToken = true;
  }
  if (quoteState.quote) throw new Error(message(options, "quote"));
  if (inToken) out.push(token);
  return out;
}

function splitDockerCommands(input) {
  const parts = splitOutsideQuotes(String(input || "").replace(/\\\r?\n[ \t]*/g, " "), "\n");
  const commands = [];
  for (const part of parts) {
    for (const item of splitOutsideQuotes(part, "&&")) {
      for (const line of splitOutsideQuotes(item, ";")) {
        const trimmed = line.trim();
        if (trimmed) commands.push(trimmed);
      }
    }
  }
  return commands;
}

function isDockerRun(tokens) {
  return tokens[0] === "docker" && ((tokens[1] === "run") || (tokens[1] === "container" && tokens[2] === "run"));
}

function yamlString(value) {
  const s = String(value);
  if (/^[$A-Za-z0-9_.\/:@{}\[\]-]+$/.test(s) && s.length > 0) return s;
  return '"' + s.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, "\\n") + '"';
}

function sanitizeName(name) {
  const clean = String(name).toLowerCase().replace(/[^a-z0-9_.-]+/g, "-").replace(/^[-_.]+|[-_.]+$/g, "");
  return clean || "service";
}

function serviceNameFromImage(image) {
  let name = String(image).split("@")[0];
  name = name.split("/").pop() || "service";
  name = name.split(":")[0];
  return sanitizeName(name);
}

function splitAtFirstColon(value) {
  let quote = null, bracket = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if ((c === '"' || c === "'") && !quote) { quote = c; continue; }
    if (quote && c === quote) { quote = null; continue; }
    if (!quote) {
      if (c === ":") return [value.slice(0, i).trim(), value.slice(i + 1).trim()];
    }
  }
  return [value.trim(), null];
}

function stripInlineComment(value) {
  let quote = null;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if ((c === '"' || c === "'") && !quote) quote = c;
    else if (c === quote) quote = null;
    else if (c === "#" && !quote && (i === 0 || /\s/.test(value[i - 1]))) return value.slice(0, i).trimEnd();
  }
  return value.trimEnd();
}

function parseInlineScalar(raw, options) {
  let value = stripInlineComment(String(raw).trim());
  if (!value) return null;
  if (value === "null" || value === "~") return null;
  if (value === "true") return true;
  if (value === "false") return false;
  if (/^-?\d+(?:\.\d+)?$/.test(value)) return Number(value);
  if ((value[0] === '"' && value[value.length - 1] === '"') || (value[0] === "'" && value[value.length - 1] === "'")) {
    const q = value[0];
    if (q === "'") return value.slice(1, -1).replace(/''/g, "'");
    let s = value.slice(1, -1);
    s = s.replace(/\\(["\\nrt])/g, (m, c) => ({ '"': '"', "\\": "\\", n: "\n", r: "\r", t: "\t" }[c]));
    return s;
  }
  if (value[0] === "[") return parseInlineArray(value, options);
  if (value[0] === "{") return parseInlineMap(value, options);
  return value;
}

function splitInline(value, delimiter) {
  const out = []; let quote = null, bracket = 0, start = 0;
  for (let i = 0; i < value.length; i++) {
    const c = value[i];
    if ((c === '"' || c === "'") && !quote) quote = c;
    else if (c === quote) quote = null;
    else if (!quote && (c === "[" || c === "{")) bracket++;
    else if (!quote && (c === "]" || c === "}")) bracket--;
    else if (!quote && bracket === 0 && value[i] === delimiter) {
      out.push(value.slice(start, i).trim()); start = i + 1;
    }
  }
  out.push(value.slice(start).trim());
  return out;
}

function parseInlineArray(raw, options) {
  const inner = raw.trim().replace(/^\[/, "").replace(/\]$/, "");
  if (!inner.trim()) return [];
  return splitInline(inner, ",").map(v => parseInlineScalar(v, options));
}

function parseInlineMap(raw, options) {
  const inner = raw.trim().replace(/^\{/, "").replace(/\}$/, "");
  const out = {};
  if (!inner.trim()) return out;
  for (const item of splitInline(inner, ",")) {
    const pair = splitAtFirstColon(item);
    if (pair[1] === null) throw new Error(message(options, "mapInline") + " " + item);
    out[pair[0]] = parseInlineScalar(pair[1], options);
  }
  return out;
}

function yamlError(options, line, detail) {
  return coreLang(options) === "en"
    ? `YAML error on line ${line}: ${detail}`
    : `Error de YAML en la línea ${line}: ${detail}`;
}

function parseComposeYaml(text, options) {
  const src = String(text || "").replace(/\r\n/g, "\n");
  const lines = src.split("\n");
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].includes("\t")) throw new Error(yamlError(options, i + 1, message(options, "yamlTab")));
    const ind = lines[i].match(/^ */)[0].length;
    if (ind % 2 !== 0) throw new Error(yamlError(options, i + 1, message(options, "yamlIndentOdd")));
  }
  function indent(line) { return line.match(/^ */)[0].length; }
  function parseBlock(index, baseIndent) {
    const isList = () => {
      const line = lines[index] || "";
      return line.trim().startsWith("-") && indent(line) === baseIndent;
    };
    if (isList()) {
      const arr = [];
      while (index < lines.length) {
        const line = lines[index];
        if (!line.trim() || line.trim().startsWith("#")) { index++; continue; }
        if (indent(line) < baseIndent) break;
        if (indent(line) !== baseIndent || !line.trim().startsWith("-")) break;
        let rest = line.slice(baseIndent).replace(/^-\s*/, "").trim();
        rest = stripInlineComment(rest);
        if (!rest) {
          index++;
          const childIndent = index < lines.length ? indent(lines[index]) : baseIndent + 2;
          const child = parseBlock(index, childIndent);
          arr.push(child.value); index = child.index;
        } else if (/^[A-Za-z_][A-Za-z0-9_-]*:\s+/.test(rest) &&
                   !rest.includes("/") &&
                   !/^[A-Za-z_][A-Za-z0-9_-]*:\s*\d+(?:-\d+)?(?:\.[A-Za-z0-9_-]+)?$/.test(rest)) {
          const pair = splitAtFirstColon(rest);
          const obj = {};
          if (pair[1] === "" || pair[1] === null) {
            index++;
            if (index < lines.length && indent(lines[index]) > baseIndent) {
              const child = parseBlock(index, indent(lines[index]));
              obj[pair[0]] = child.value; index = child.index;
            } else obj[pair[0]] = null;
          } else {
            obj[pair[0]] = parseInlineScalar(pair[1], options); index++;
          }
          while (index < lines.length) {
            const next = lines[index];
            if (!next.trim() || next.trim().startsWith("#")) { index++; continue; }
            if (indent(next) <= baseIndent) break;
            if (!next.trim().startsWith("-") && indent(next) > baseIndent) {
              const p = splitAtFirstColon(stripInlineComment(next.trim()));
              if (p[1] === "" || p[1] === null) {
                index++;
                if (index < lines.length && indent(lines[index]) > indent(next)) {
                  const child = parseBlock(index, indent(lines[index]));
                  obj[pairKey(p[0])] = child.value; index = child.index;
                } else obj[pairKey(p[0])] = null;
              } else { obj[pairKey(p[0])] = parseInlineScalar(p[1], options); index++; }
            } else break;
          }
          arr.push(obj);
        } else {
          arr.push(parseInlineScalar(rest, options)); index++;
        }
      }
      return { value: arr, index };
    }
    const obj = {};
    while (index < lines.length) {
      const line = lines[index];
      if (!line.trim() || line.trim().startsWith("#")) { index++; continue; }
      const ind = indent(line);
      if (ind < baseIndent) break;
      if (ind !== baseIndent) throw new Error(yamlError(options, index + 1, message(options, "yamlIndent")));
      if (line.trim().startsWith("-")) break;
      const content = stripInlineComment(line.trim());
      const pair = splitAtFirstColon(content);
      const key = pairKey(pair[0]);
      if (pair[1] === null) throw new Error(yamlError(options, index + 1, message(options, "yamlColon")));
      if (Object.prototype.hasOwnProperty.call(obj, key)) throw new Error(yamlError(options, index + 1, `${message(options, "yamlDuplicate")} "${key}"`));
      index++;
      if (pair[1] === "|" || pair[1] === ">") {
        let block = "", blockIndent = null;
        while (index < lines.length) {
          const next = lines[index];
          if (!next.trim()) { block += "\n"; index++; continue; }
          const ni = indent(next);
          if (ni <= baseIndent) break;
          if (blockIndent === null) blockIndent = ni;
          block += next.slice(blockIndent) + "\n"; index++;
        }
        obj[key] = pair[1] === ">" ? block.trim().replace(/\n/g, " ") : block.replace(/\n$/, "");
      } else if (pair[1].trim() === "") {
        if (index < lines.length && indent(lines[index]) > baseIndent) {
          const child = parseBlock(index, indent(lines[index]));
          obj[key] = child.value; index = child.index;
        } else obj[key] = null;
      } else {
        obj[key] = parseInlineScalar(pair[1], options);
      }
    }
    return { value: obj, index };
  }
  const parsed = parseBlock(0, 0);
  if (parsed.index < lines.length) throw new Error(yamlError(options, parsed.index + 1, message(options, "yamlUnrecognized")));
  return parsed.value;
}

function pairKey(value) { return String(value).replace(/^['"]|['"]$/g, "").trim(); }

function optionValue(tokens, i) {
  if (i + 1 < tokens.length) return { value: tokens[i + 1], next: i + 2 };
  return { value: "", next: i + 1 };
}

function parsePortSpec(spec) {
  const parts = String(spec).split(":");
  if (parts.length === 1) return { published: null, target: parts[0], ip: null, protocol: null };
  if (parts.length === 2) return { published: parts[0], target: parts[1], ip: null, protocol: null };
  if (parts.length === 3) return { published: parts[1], target: parts[2], ip: parts[0], protocol: null };
  return { published: parts[2], target: parts[3] || parts[2], ip: parts.slice(0, 2).join(":"), protocol: null };
}

function normalizePortToken(spec) {
  let s = String(spec);
  let protocol = "";
  if (/(?:\/)(tcp|udp)$/.test(s)) { protocol = s.slice(s.lastIndexOf("/")); s = s.slice(0, s.lastIndexOf("/")); }
  const parts = s.split(":");
  if (parts.length >= 2) {
    const target = parts.pop();
    const published = parts.pop();
    const ip = parts.length ? parts.join(":") : null;
    return { published, target: target + protocol, ip };
  }
  return { published: null, target: s + protocol, ip: null };
}

const CORE_MESSAGES = {
  es: {
    quote: "Comilla sin cerrar",
    mapInline: "Mapa en línea sin clave:",
    yamlTab: "los tabuladores no están permitidos",
    yamlIndentOdd: "sangría inválida",
    yamlIndent: "indentación inesperada",
    yamlColon: 'falta ":"',
    yamlDuplicate: 'clave duplicada',
    yamlUnrecognized: "contenido no reconocido",
    yamlRoot: "El YAML no contiene un mapa raíz válido.",
    composeServices: "Error de Compose: falta la clave services:",
    noRun: "No se encontró ningún comando docker run.",
    notConverted: "no convertido:",
    rmComment: "Compose no tiene equivalente para --rm: el contenedor no se borra solo al pararse.",
    volumeComment: "Los volúmenes ya existen porque los creó docker run.",
    serviceComment: "Servicio:",
    depends: "no tiene equivalente en docker run: los comandos van ordenados para que sus dependencias arranquen antes.",
    rmWarning: "usa --rm; Compose no tiene equivalente automático.",
    noRestart: "sin política de reinicio.",
    image: "la imagen no tiene etiqueta o usa latest.",
    privileged: "usa --privileged.",
    host: "usa network_mode: host.",
    ports: "puerto publicado en todas las interfaces; si va detrás de un proxy, considera ",
    socket: "monta /var/run/docker.sock.",
    secret: "la variable {key} parece contener un secreto; considera env_file o secrets."
  },
  en: {
    quote: "Unclosed quote",
    mapInline: "Inline map has no key:",
    yamlTab: "tabs are not allowed",
    yamlIndentOdd: "invalid indentation",
    yamlIndent: "unexpected indentation",
    yamlColon: 'missing ":"',
    yamlDuplicate: "duplicate key",
    yamlUnrecognized: "unrecognized content",
    yamlRoot: "The YAML does not contain a valid root map.",
    composeServices: "Compose error: missing the services: key",
    noRun: "No docker run command was found.",
    notConverted: "not converted:",
    rmComment: "Compose has no equivalent for --rm: the container is not removed when it stops.",
    volumeComment: "The volumes already exist because docker run created them.",
    serviceComment: "Service:",
    depends: "has no docker run equivalent: the commands are ordered so its dependencies start first.",
    rmWarning: "uses --rm; Compose has no automatic equivalent.",
    noRestart: "no restart policy.",
    image: "the image has no tag or uses latest.",
    privileged: "uses --privileged.",
    host: "uses network_mode: host.",
    ports: "port published on all interfaces; if it is behind a proxy, consider ",
    socket: "mounts /var/run/docker.sock.",
    secret: "the {key} variable appears to contain a secret; consider env_file or secrets."
  }
};

function coreLang(options) {
  return options && options.lang === "en" ? "en" : "es";
}

function message(options, key) {
  const lang = coreLang(options);
  return CORE_MESSAGES[lang][key];
}

function runToCompose(input, options) {
  const commands = splitDockerCommands(input);
  if (!commands.length) return { yaml: "", comments: [], warnings: [], errors: [message(options, "noRun")] };
  const services = {}, topVolumes = {}, topNetworks = {}, comments = [];
  for (const command of commands) {
    let tokens;
    try { tokens = tokenizeShell(command, options); }
    catch (e) { return { yaml: "", comments: [], warnings: [], errors: [e.message] }; }
    if (!isDockerRun(tokens)) {
      comments.push(message(options, "notConverted") + " " + command);
      continue;
    }
    const start = tokens[1] === "run" ? 2 : 3;
    const service = { options: {} };
    let image = null, commandArgs = [];
    for (let i = start; i < tokens.length;) {
      let token = tokens[i];
      let matchedLongEq = false;
      if (token.startsWith("--") && token.includes("=")) {
        const eq = token.indexOf("="); token = token.slice(0, eq); tokens[i] = token + "\u0000" + tokens[i].slice(eq + 1);
        matchedLongEq = true;
      }
      if (image) {
        commandArgs.push(...tokens.slice(i));
        break;
      }
      if (token === "--name" || token === "-n") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        service.name = v;
      } else if (token === "-d" || token === "--detach") {
        service.detached = true; i++;
      } else if (token === "-p" || token === "--publish") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        (service.ports ||= []).push(v);
      } else if (token === "-v" || token === "--volume") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        (service.volumes ||= []).push(v);
      } else if (token === "--mount") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        (service.mounts ||= []).push(v);
      } else if (token === "-e" || token === "--env") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        (service.environment ||= []).push(v);
      } else if (token === "--env-file") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        (service.envFile ||= []).push(v);
      } else if (token === "--restart") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        service.restart = v;
      } else if (token === "--network" || token === "--net") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        service.network = v;
      } else if (token === "--network-alias") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        (service.networkAliases ||= []).push(v);
      } else if (token === "-w" || token === "--workdir") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        service.workdir = v;
      } else if (token === "-u" || token === "--user") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        service.user = v;
      } else if (token === "--entrypoint") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        service.entrypoint = v;
      } else if (token === "-h" || token === "--hostname") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        service.hostname = v;
      } else if (token === "-l" || token === "--label") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        (service.labels ||= []).push(v);
      } else if (token === "--cap-add" || token === "--cap-drop") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        (service[token.slice(2).replace("-", "_")] ||= []).push(v);
      } else if (token === "--device") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        (service.devices ||= []).push(v);
      } else if (token === "--privileged" || token === "--read-only" || token === "--init" || token === "-t" || token === "--tty" || token === "-i" || token === "--interactive" || token === "--rm") {
        service[token.replace(/^--/, "").replace(/^-/,"").replace("-","_")] = true; i++;
      } else if (token === "--tmpfs") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        (service.tmpfs ||= []).push(v);
      } else if (["--shm-size","-m","--memory","--cpus","--health-cmd","--health-interval","--health-timeout","--health-retries","--health-start-period","--log-driver","--log-opt","--dns","--add-host","--ulimit","--pull","--platform","--gpus","--sysctl","--security-opt","--stop-signal","--stop-timeout","--pid","--ipc","--expose","--group-add"].includes(token) || token === "--memory") {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : optionValue(tokens, i).value; i = matchedLongEq ? i + 1 : optionValue(tokens, i).next;
        const key = token.replace(/^--/, "").replace(/^-/, "").replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        const normalized = token === "-m" ? "memory" : (token === "--memory" ? "memory" : key);
        (service[normalized] ||= (["logOpt","dns","addHost","ulimit","expose","groupAdd","sysctl","securityOpt","capAdd","capDrop"].includes(normalized) ? [] : "")).push ? service[normalized].push(v) : service[normalized] = v;
      } else if (/^-[dit]+$/.test(token)) {
        if (token.includes("d")) service.detached = true;
        if (token.includes("i")) service.interactive = true;
        if (token.includes("t")) service.tty = true;
        i++;
      } else if (token.startsWith("-")) {
        const v = matchedLongEq ? tokens[i].split("\u0000")[1] : null;
        comments.push(message(options, "notConverted") + " " + (v === null ? token : token + "=" + v));
        i++;
        if (!v && i < tokens.length && !tokens[i].startsWith("-")) i++;
      } else {
        if (!image) image = token;
        else commandArgs.push(token);
        i++;
      }
    }
    if (!image) { comments.push(message(options, "notConverted") + " " + command); continue; }
    let baseName = service.name ? sanitizeName(service.name) : serviceNameFromImage(image);
    let name = baseName;
    let suffix = 2;
    while (Object.prototype.hasOwnProperty.call(services, name)) name = baseName + "-" + suffix++;
    const composeService = {};
    composeService.image = image;
    if (service.restart) composeService.restart = service.restart;
    if (service.ports) composeService.ports = service.ports.map(p => String(p));
    if (service.volumes) {
      composeService.volumes = [];
      for (const spec of service.volumes) {
        const parts = spec.split(":");
        let source = parts.shift(), target = parts.shift(), opts = parts.join(":");
        if (source && target) {
          const named = !source.startsWith("/") && !source.startsWith(".") && !source.includes("/");
          if (named) topVolumes[source] = { external: true };
          composeService.volumes.push(named ? source + ":" + target + (opts ? ":" + opts : "") : spec);
        } else composeService.volumes.push(spec);
      }
    }
    if (service.mounts) {
      composeService.volumes ||= [];
      for (const mount of service.mounts) {
        const fields = Object.fromEntries(mount.split(",").map(x => { const p = x.split("="); return [p[0], p.slice(1).join("=")]; }));
        const source = fields.source || fields.src;
        const target = fields.destination || fields.target || fields.dst;
        if (!target) continue;
        const readonly = fields.readonly === "true" || fields.readonly === "" || fields.ro === "true" || fields.ro === "";
        if (fields.type === "volume" && source) {
          topVolumes[source] = { external: true };
          composeService.volumes.push(source + ":" + target + (readonly ? ":ro" : ""));
        } else if (fields.type === "tmpfs") {
          composeService.tmpfs ||= [];
          composeService.tmpfs.push(target + (fields.size ? ":size=" + fields.size : ""));
        } else if (source) {
          composeService.volumes.push(source + ":" + target + (readonly ? ":ro" : ""));
        } else {
          composeService.volumes.push("type=bind,target=" + target);
        }
      }
    }
    if (service.environment) {
      composeService.environment = {};
      for (const env of service.environment) {
        const p = env.indexOf("=");
        if (p >= 0) composeService.environment[env.slice(0, p)] = env.slice(p + 1);
        else composeService.environment[env] = null;
      }
    }
    if (service.envFile) composeService.env_file = service.envFile;
    if (service.network) {
      if (service.network === "host") composeService.network_mode = "host";
      else { composeService.networks = [service.network]; topNetworks[service.network] = { external: true }; }
    }
    if (service.networkAliases) composeService.networks = service.networkAliases.length && !service.network ? {} : composeService.networks;
    if (service.networkAliases && service.network) {
      composeService.networks = { [service.network]: { aliases: service.networkAliases } };
    }
    if (service.workdir) composeService.working_dir = service.workdir;
    if (service.user) composeService.user = service.user;
    if (service.entrypoint) composeService.entrypoint = service.entrypoint;
    if (service.hostname) composeService.hostname = service.hostname;
    if (service.labels) {
      composeService.labels = service.labels;
    }
    if (service.cap_add) composeService.cap_add = service.cap_add;
    if (service.cap_drop) composeService.cap_drop = service.cap_drop;
    if (service.devices) composeService.devices = service.devices;
    if (service.privileged) composeService.privileged = true;
    if (service.read_only) composeService.read_only = true;
    if (service.tmpfs) composeService.tmpfs = service.tmpfs;
    if (service.shmSize) composeService.shm_size = service.shmSize;
    if (service.memory) composeService.mem_limit = service.memory;
    if (service.cpus) composeService.cpus = service.cpus;
    if (service.init) composeService.init = true;
    if (service.tty) composeService.tty = true;
    if (service.interactive) composeService.stdin_open = true;
    if (service.rm) {
      composeService.composeOnlyNoRm = true;
      comments.push(message(options, "rmComment"));
    }
    if (service.healthCmd) composeService.healthcheck = { test: ["CMD-SHELL", service.healthCmd] };
    if (service.healthInterval) (composeService.healthcheck ||= {}).interval = service.healthInterval;
    if (service.healthTimeout) (composeService.healthcheck ||= {}).timeout = service.healthTimeout;
    if (service.healthRetries) (composeService.healthcheck ||= {}).retries = Number(service.healthRetries) || service.healthRetries;
    if (service.healthStartPeriod) (composeService.healthcheck ||= {}).start_period = service.healthStartPeriod;
    if (service.logDriver) composeService.logging = { driver: service.logDriver };
    if (service.logOpt) {
      composeService.logging = composeService.logging || {};
      composeService.logging.options = {};
      for (const opt of service.logOpt) {
        const p = opt.indexOf("=");
        composeService.logging.options[p >= 0 ? opt.slice(0, p) : opt] = p >= 0 ? opt.slice(p + 1) : null;
      }
    }
    if (service.dns) composeService.dns = service.dns;
    if (service.addHost) composeService.extra_hosts = service.addHost;
    if (service.ulimit) {
      composeService.ulimits = {};
      for (const u of service.ulimit) { const p = u.indexOf("="); composeService.ulimits[p >= 0 ? u.slice(0, p) : u] = p >= 0 ? u.slice(p + 1) : u; }
    }
    if (service.pull) composeService.pull_policy = service.pull;
    if (service.platform) composeService.platform = service.platform;
    if (service.gpus) composeService.gpus = service.gpus;
    if (service.sysctl) { composeService.sysctls = {}; for (const s of service.sysctl) { const p = s.indexOf("="); composeService.sysctls[s.slice(0,p)] = s.slice(p+1); } }
    if (service.securityOpt) composeService.security_opt = service.securityOpt;
    if (service.stopSignal) composeService.stop_signal = service.stopSignal;
    if (service.stopTimeout) composeService.stop_grace_period = service.stopTimeout + "s";
    if (service.pid) composeService.pid = service.pid;
    if (service.ipc) composeService.ipc = service.ipc;
    if (service.expose) composeService.expose = service.expose;
    if (service.groupAdd) composeService.group_add = service.groupAdd;
    if (commandArgs.length) composeService.command = commandArgs;
    services[name] = composeService;
  }
  const out = { services: services };
  if (Object.keys(topNetworks).length) out.networks = topNetworks;
  if (Object.keys(topVolumes).length) out.volumes = topVolumes;
  const yaml = serializeCompose(out, comments, options);
  return { yaml, comments, warnings: collectWarnings(out, options), errors: [] };
}

function serializeCompose(data, comments, options) {
  const lines = [];
  function quoteScalar(v) {
    if (typeof v === "string") return yamlString(v);
    if (v === null) return "null";
    return String(v);
  }
  function writeMap(map, indent) {
    for (const [k, v] of Object.entries(map)) {
      if (Array.isArray(v)) {
        lines.push(" ".repeat(indent) + k + ":");
        for (const item of v) {
          if (Array.isArray(item)) {
            lines.push(" ".repeat(indent + 2) + "-");
            for (const nested of item) lines.push(" ".repeat(indent + 4) + "- " + quoteScalar(nested));
          } else if (item && typeof item === "object") {
            const entries = Object.entries(item);
            if (!entries.length) continue;
            const [firstK, firstV] = entries[0];
            lines.push(" ".repeat(indent + 2) + "- " + firstK + ": " + quoteScalar(firstV));
            for (const [nk, nv] of entries.slice(1)) lines.push(" ".repeat(indent + 4) + nk + ": " + quoteScalar(nv));
          } else {
            const scalar = k === "ports" ? '"' + String(item).replace(/"/g, '\\"') + '"' : quoteScalar(item);
            lines.push(" ".repeat(indent + 2) + "- " + scalar);
          }
        }
      } else if (v && typeof v === "object") {
        lines.push(" ".repeat(indent) + k + ":");
        writeMap(v, indent + 2);
      } else {
        lines.push(" ".repeat(indent) + k + ": " + quoteScalar(v));
      }
    }
  }
  lines.push("services:");
  for (const [name, service] of Object.entries(data.services)) {
    lines.push("  " + name + ":");
    for (const [key, value] of Object.entries(service)) {
      if (key === "composeOnlyNoRm") continue;
      writeMap({ [key]: value }, 4);
    }
  }
  if (data.volumes && Object.keys(data.volumes).length) {
    lines.push("# " + message(options, "volumeComment"));
    lines.push("volumes:");
    for (const name of Object.keys(data.volumes)) { lines.push("  " + name + ":"); lines.push("    external: true"); }
  }
  if (data.networks && Object.keys(data.networks).length) {
    lines.push("networks:");
    for (const name of Object.keys(data.networks)) { lines.push("  " + name + ":"); lines.push("    external: true"); }
  }
  if (comments.length) {
    lines.push("");
    for (const c of comments) lines.push("# " + c);
  }
  return lines.join("\n") + "\n";
}

function composeToRun(input, options) {
  let parsed;
  try { parsed = parseComposeYaml(input, options); }
  catch (e) { return { text: "", errors: [e.message], warnings: [], creates: [] }; }
  if (!parsed || typeof parsed !== "object") return { text: "", errors: [message(options, "yamlRoot")], warnings: [], creates: [] };
  const services = parsed.services;
  if (!services || typeof services !== "object" || Array.isArray(services)) {
    return { text: "", errors: [message(options, "composeServices")], warnings: [], creates: [] };
  }
  const lines = [];
  const creates = [];
  const volumes = parsed.volumes && typeof parsed.volumes === "object" ? parsed.volumes : {};
  const networks = parsed.networks && typeof parsed.networks === "object" ? parsed.networks : {};
  for (const [network, definition] of Object.entries(networks)) {
    if (!definition || definition.external !== true) {
      creates.push("docker network create " + network);
    }
  }
  for (const [volume, definition] of Object.entries(volumes)) {
    if (!definition || definition.external !== true) creates.push("docker volume create " + volume);
  }
  function orderedServiceNames() {
    const names = Object.keys(services);
    const result = [], visiting = new Set(), visited = new Set();
    function visit(name) {
      if (visited.has(name)) return;
      if (visiting.has(name)) return;
      visiting.add(name);
      const deps = services[name] && services[name].depends_on;
      if (deps) for (const dep of Array.isArray(deps) ? deps : Object.keys(deps)) visit(dep);
      visiting.delete(name); visited.add(name); result.push(name);
    }
    for (const name of names) visit(name);
    return result;
  }
  for (const name of orderedServiceNames()) {
    const rawService = services[name];
    if (!rawService || typeof rawService !== "object") continue;
    const service = rawService;
    const image = service.image;
    if (!image) continue;
    lines.push("# " + message(options, "serviceComment") + " " + name);
    const opts = [];
    opts.push("-d");
    opts.push("--name " + name);
    if (service.restart) opts.push("--restart " + String(service.restart));
    if (service.working_dir) opts.push("-w " + String(service.working_dir));
    if (service.user) opts.push("-u " + String(service.user));
    if (service.entrypoint) {
      const entrypointParts = Array.isArray(service.entrypoint)
        ? service.entrypoint
        : tokenizeShell(String(service.entrypoint));
      opts.push("--entrypoint " + quoteShell(entrypointParts.join(" ")));
    }
    if (service.hostname) opts.push("-h " + String(service.hostname));
    if (service.privileged) opts.push("--privileged");
    if (service.read_only) opts.push("--read-only");
    if (service.init) opts.push("--init");
    if (service.tty) opts.push("-t");
    if (service.stdin_open) opts.push("-i");
    if (service.pull_policy) opts.push("--pull " + String(service.pull_policy));
    if (service.platform) opts.push("--platform " + String(service.platform));
    if (service.mem_limit) opts.push("-m " + String(service.mem_limit));
    if (service.cpus) opts.push("--cpus " + String(service.cpus));
    if (service.shm_size) opts.push("--shm-size " + String(service.shm_size));
    if (service.pid) opts.push("--pid " + String(service.pid));
    if (service.ipc) opts.push("--ipc " + String(service.ipc));
    if (service.stop_signal) opts.push("--stop-signal " + String(service.stop_signal));
    if (service.stop_grace_period) opts.push("--stop-timeout " + String(service.stop_grace_period).replace(/s$/, ""));
    if (service.ports) {
      for (const port of service.ports) {
        opts.push("-p " + String(port));
      }
    }
    if (service.expose) {
      for (const exposed of Array.isArray(service.expose) ? service.expose : [service.expose]) opts.push("--expose " + String(exposed));
    }
    if (service.volumes) {
      for (const volume of service.volumes) opts.push("-v " + String(volume));
    }
    if (service.environment) {
      if (Array.isArray(service.environment)) {
        for (const env of service.environment) opts.push("-e " + String(env));
      } else {
        for (const [key, value] of Object.entries(service.environment)) opts.push("-e " + key + (value === null ? "" : "=" + value));
      }
    }
    if (service.env_file) {
      for (const file of Array.isArray(service.env_file) ? service.env_file : [service.env_file]) opts.push("--env-file " + String(file));
    }
    if (service.network_mode) opts.push("--network " + String(service.network_mode));
    else if (service.networks) {
      if (Array.isArray(service.networks)) {
        for (const network of service.networks) opts.push("--network " + String(network));
      } else {
        for (const [network, config] of Object.entries(service.networks)) {
          opts.push("--network " + network);
          if (config && config.aliases) for (const alias of Array.isArray(config.aliases) ? config.aliases : [config.aliases]) opts.push("--network-alias " + alias);
        }
      }
    }
    if (service.labels) {
      if (Array.isArray(service.labels)) for (const label of service.labels) opts.push("-l " + String(label));
      else for (const [key, value] of Object.entries(service.labels)) opts.push("-l " + key + (value === null ? "" : "=" + value));
    }
    if (service.cap_add) for (const cap of service.cap_add) opts.push("--cap-add " + cap);
    if (service.cap_drop) for (const cap of service.cap_drop) opts.push("--cap-drop " + cap);
    if (service.devices) for (const device of service.devices) opts.push("--device " + device);
    if (service.tmpfs) for (const tmpfs of service.tmpfs) opts.push("--tmpfs " + tmpfs);
    if (service.dns) for (const dns of Array.isArray(service.dns) ? service.dns : [service.dns]) opts.push("--dns " + dns);
    if (service.extra_hosts) {
      if (Array.isArray(service.extra_hosts)) for (const host of service.extra_hosts) opts.push("--add-host " + host);
      else if (typeof service.extra_hosts === "object") for (const [host, ip] of Object.entries(service.extra_hosts)) opts.push("--add-host " + host + ":" + ip);
    }
    if (service.ulimits) {
      for (const [nameLimit, config] of Object.entries(service.ulimits)) {
        if (typeof config === "object" && config) opts.push("--ulimit " + nameLimit + "=" + (config.soft || 0) + ":" + (config.hard || 0));
        else opts.push("--ulimit " + nameLimit + "=" + config);
      }
    }
    if (service.healthcheck) {
      const h = service.healthcheck;
      if (h.test) {
        const test = Array.isArray(h.test) ? h.test : [h.test];
        let cmd = test[0] === "CMD-SHELL" ? test.slice(1).join(" ") : test.join(" ");
        opts.push("--health-cmd " + quoteShell(cmd));
      }
      if (h.interval) opts.push("--health-interval " + h.interval);
      if (h.timeout) opts.push("--health-timeout " + h.timeout);
      if (h.retries) opts.push("--health-retries " + h.retries);
      if (h.start_period) opts.push("--health-start-period " + h.start_period);
    }
    if (service.logging) {
      if (service.logging.driver) opts.push("--log-driver " + service.logging.driver);
      if (service.logging.options) for (const [key, value] of Object.entries(service.logging.options)) opts.push("--log-opt " + key + "=" + value);
    }
    if (service.security_opt) for (const opt of Array.isArray(service.security_opt) ? service.security_opt : [service.security_opt]) opts.push("--security-opt " + opt);
    if (service.sysctls) for (const [key, value] of Object.entries(service.sysctls)) opts.push("--sysctl " + key + "=" + value);
    if (service.group_add) for (const group of service.group_add) opts.push("--group-add " + group);
    let cmd = "docker run \\\n";
    if (opts.length) cmd += "  " + opts.join(" \\\n  ") + " \\\n";
    cmd += "  " + String(image);
    if (service.command) {
      const command = Array.isArray(service.command)
        ? service.command
        : tokenizeShell(String(service.command));
      for (const arg of command) cmd += " " + quoteShell(String(arg));
    }
    if (service.entrypoint && service.command) {
      // El entrypoint ya se emitió como opción; el comando conserva los argumentos.
    }
    lines.push(cmd);
  }
  const warnings = collectWarnings(parsed, options);
  for (const [name, service] of Object.entries(services)) {
    if (service && service.depends_on) warnings.push(name + ": depends_on " + message(options, "depends"));
  }
  const text = (creates.length ? creates.join("\n") + "\n\n" : "") + lines.join("\n\n");
  return { text, errors: [], warnings: warnings, creates };
}

function quoteShell(value) {
  if (/^[A-Za-z0-9_./:${}@$%+,-]+$/.test(value)) return value;
  return "'" + value.replace(/'/g, "'\\''") + "'";
}

function collectWarnings(data, options) {
  const warnings = [];
  const services = data && data.services ? data.services : {};
  for (const [name, service] of Object.entries(services)) {
    if (!service) continue;
    // --rm ya queda explicado en un comentario del YAML (y en la lista de avisos): no se repite
    if (!service.restart || service.restart === "no") warnings.push(name + ": " + message(options, "noRestart"));
    const image = String(service.image || "");
    if (!image.includes(":") || /:latest(?:@|$)/.test(image)) warnings.push(name + ": " + message(options, "image"));
    if (service.privileged) warnings.push(name + ": " + message(options, "privileged"));
    if (service.network_mode === "host") warnings.push(name + ": " + message(options, "host"));
    if (service.ports) for (const port of service.ports) {
      const text = String(port);
      const parts = text.split(":");
      const allInterfaces = parts.length === 1 ||
        (parts.length === 2) ||
        text.startsWith("0.0.0.0:") ||
        text.startsWith(":::");
      if (allInterfaces) warnings.push(name + ": " + message(options, "ports") + "127.0.0.1:" + (parts.length >= 2 ? parts.slice(parts.length - 2).join(":") : text));
    }
    const volumes = service.volumes || [];
    for (const volume of volumes) if (String(volume).includes("/var/run/docker.sock")) warnings.push(name + ": " + message(options, "socket"));
    const env = service.environment || {};
    const entries = Array.isArray(env) ? env : Object.entries(env).map(([k,v]) => v === null ? k : k + "=" + v);
    for (const entry of entries) {
      const key = String(entry).split("=")[0].toUpperCase();
      if (/PASSWORD|PASSWD|TOKEN|SECRET|API_KEY|PRIVATE_KEY|ACCESS_KEY/.test(key)) warnings.push(name + ": " + message(options, "secret").replace("{key}", key));
    }
  }
  return Array.from(new Set(warnings));
}

const DockerComposeCore = {
  tokenizeShell,
  splitDockerCommands,
  isDockerRun,
  runToCompose,
  parseComposeYaml,
  composeToRun,
  collectWarnings,
  parsePortSpec,
  normalizePortToken,
  quoteShell
};

if (typeof window !== "undefined") window.DockerComposeCore = DockerComposeCore;
if (typeof module !== "undefined") module.exports = DockerComposeCore;

