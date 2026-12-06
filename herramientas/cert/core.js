const CertCore = (() => {
  "use strict";

  const OID_NAMES = {
    "2.5.4.3": "CN", "2.5.4.6": "C", "2.5.4.7": "L", "2.5.4.8": "ST",
    "2.5.4.9": "street", "2.5.4.10": "O", "2.5.4.11": "OU",
    "2.5.4.12": "title", "2.5.4.5": "serialNumber", "1.2.840.113549.1.9.1": "emailAddress",
    "2.5.4.4": "SN", "2.5.4.42": "GN", "2.5.4.46": "dnQualifier"
  };
  const ALGORITHM_NAMES = {
    "1.2.840.113549.1.1.1": "RSA", "1.2.840.113549.1.1.5": "sha1WithRSAEncryption",
    "1.2.840.113549.1.1.10": "RSASSA-PSS", "1.2.840.113549.1.1.11": "sha256WithRSAEncryption",
    "1.2.840.113549.1.1.12": "sha384WithRSAEncryption", "1.2.840.113549.1.1.13": "sha512WithRSAEncryption",
    "1.2.840.10045.2.1": "EC", "1.2.840.10045.4.1": "ecdsaWithSHA1",
    "1.2.840.10045.4.3.2": "ecdsaWithSHA256", "1.2.840.10045.4.3.3": "ecdsaWithSHA384",
    "1.2.840.10045.4.3.4": "ecdsaWithSHA512", "1.3.101.112": "Ed25519", "1.3.101.113": "Ed448",
    "2.16.840.1.101.3.4.3.2": "id-dsa-with-sha256", "1.2.840.10040.4.3": "dsaWithSHA1"
  };
  const HASH_OIDS = {
    "1.3.14.3.2.26": "SHA-1", "2.16.840.1.101.3.4.2.1": "SHA-256",
    "2.16.840.1.101.3.4.2.2": "SHA-384", "2.16.840.1.101.3.4.2.3": "SHA-512"
  };
  const CURVES = {
    "1.2.840.10045.3.1.7": { name: "P-256", bits: 256 },
    "1.3.132.0.34": { name: "P-384", bits: 384 },
    "1.3.132.0.35": { name: "P-521", bits: 521 },
    "1.3.132.0.10": { name: "secp256k1", bits: 256 },
    "1.3.132.0.33": { name: "P-224", bits: 224 },
    "1.3.132.0.1": { name: "P-160", bits: 160 }
  };
  const EXTENSION_NAMES = {
    "2.5.29.14": "Subject Key Identifier", "2.5.29.15": "Key Usage",
    "2.5.29.17": "Subject Alternative Name", "2.5.29.18": "Issuer Alternative Name",
    "2.5.29.19": "Basic Constraints", "2.5.29.31": "CRL Distribution Points",
    "2.5.29.32": "Certificate Policies", "2.5.29.35": "Authority Key Identifier",
    "2.5.29.37": "Extended Key Usage", "1.3.6.1.5.5.7.1.1": "Authority Information Access",
    "1.3.6.1.5.5.7.1.24": "TLS Feature", "1.3.6.1.4.1.11129.2.4.2": "Signed Certificate Timestamps"
  };
  const EKU_NAMES = {
    "1.3.6.1.5.5.7.3.1": "TLS Web Server Authentication",
    "1.3.6.1.5.5.7.3.2": "TLS Web Client Authentication",
    "1.3.6.1.5.5.7.3.3": "Code Signing", "1.3.6.1.5.5.7.3.4": "E-mail Protection",
    "1.3.6.1.5.5.7.3.8": "Time Stamping", "1.3.6.1.5.5.7.3.9": "OCSP Signing",
    "2.5.29.37.0": "Any Extended Key Usage"
  };
  const POLICY_CLASS = {
    "2.16.840.1.114412.2.1": "EV", "2.16.840.1.114412.2.2": "OV",
    "2.16.840.1.114412.2.3": "DV", "2.16.840.1.114413.1.7.23.1": "DV",
    "2.16.840.1.114413.1.7.23.2": "OV", "2.16.840.1.114413.1.7.23.3": "EV",
    "1.3.6.1.4.1.34697.2.1": "EV", "1.3.6.1.4.1.34697.2.2": "OV",
    "1.3.6.1.4.1.34697.2.3": "DV", "2.23.140.1.1": "EV",
    "2.23.140.1.2.1": "DV", "2.23.140.1.2.2": "OV",
    "1.3.6.1.4.1.4146.1.1": "EV", "1.3.6.1.4.1.4146.1.10": "OV",
    "1.3.6.1.4.1.4146.1.20": "DV", "1.3.6.1.4.1.6449.1.2.1.3.3": "EV",
    "1.3.6.1.4.1.6449.1.2.1.3.4": "OV", "1.3.6.1.4.1.6449.1.2.1.3.5": "DV",
    "2.16.840.1.114028.10.1.2": "EV"
  };

  function fail(message) { throw new Error(message); }

  function asBytes(input) {
    if (input instanceof Uint8Array) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    fail("La entrada no contiene datos de certificado.");
  }

  function readTLV(bytes, offset, limit) {
    const endLimit = limit === undefined ? bytes.length : limit;
    if (offset >= endLimit) fail("DER truncado: falta una etiqueta ASN.1.");
    const start = offset;
    let tag = bytes[offset++];
    if ((tag & 31) === 31) fail("DER no compatible: etiqueta ASN.1 de número alto.");
    if (offset >= endLimit) fail("DER truncado: falta la longitud ASN.1.");
    const firstLength = bytes[offset++];
    let length;
    if (firstLength < 128) {
      length = firstLength;
    } else {
      const count = firstLength & 127;
      if (count === 0) fail("Longitud DER indefinida; el certificado debe usar longitudes definidas.");
      if (count > 6 || offset + count > endLimit) fail("Longitud DER incompleta o demasiado grande.");
      if (bytes[offset] === 0) fail("Longitud DER no canónica.");
      length = 0;
      for (let i = 0; i < count; i++) length = length * 256 + bytes[offset++];
      if (length < 128) fail("Longitud DER no canónica.");
    }
    const contentStart = offset;
    const nodeEnd = contentStart + length;
    if (!Number.isSafeInteger(nodeEnd) || nodeEnd > endLimit) fail("DER truncado: la longitud ASN.1 supera los datos disponibles.");
    return { tag, start, contentStart, end: nodeEnd, bytes };
  }

  function rootNode(input) {
    const bytes = asBytes(input);
    const node = readTLV(bytes, 0, bytes.length);
    if (node.end !== bytes.length) fail("DER inválido: hay datos después de la estructura ASN.1.");
    return node;
  }

  function children(node) {
    const result = [];
    let offset = node.contentStart;
    while (offset < node.end) {
      const child = readTLV(node.bytes, offset, node.end);
      result.push(child);
      offset = child.end;
    }
    if (offset !== node.end) fail("Estructura ASN.1 incompleta.");
    return result;
  }

  function content(node) { return node.bytes.subarray(node.contentStart, node.end); }
  function encoded(node) { return node.bytes.subarray(node.start, node.end); }
  function expectTag(node, tag, label) {
    if (!node || node.tag !== tag) fail("Certificado inválido: se esperaba " + label + ".");
    return node;
  }

  function decodeOID(node) {
    expectTag(node, 0x06, "un identificador OID");
    const bytes = content(node);
    if (!bytes.length) fail("OID vacío.");
    const values = [];
    let value = 0n;
    let pending = false;
    for (const byte of bytes) {
      value = (value << 7n) | BigInt(byte & 0x7f);
      pending = (byte & 0x80) !== 0;
      if (!pending) {
        values.push(value);
        value = 0n;
      }
    }
    if (pending) fail("OID truncado.");
    const first = values.shift();
    const firstArc = first < 40n ? 0n : first < 80n ? 1n : 2n;
    const secondArc = first - firstArc * 40n;
    return [firstArc, secondArc, ...values].map(String).join(".");
  }

  function decodeText(node) {
    const bytes = content(node);
    if (node.tag === 0x1e) {
      let out = "";
      if (bytes.length % 2) fail("Cadena BMPString inválida.");
      for (let i = 0; i < bytes.length; i += 2) out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
      return out;
    }
    if (node.tag === 0x1c) {
      let out = "";
      if (bytes.length % 4) fail("Cadena UniversalString inválida.");
      for (let i = 0; i < bytes.length; i += 4) {
        const code = bytes[i] * 0x1000000 + (bytes[i + 1] << 16) + (bytes[i + 2] << 8) + bytes[i + 3];
        out += String.fromCodePoint(code);
      }
      return out;
    }
    if (node.tag === 0x0c) return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    if ([0x12, 0x13, 0x14, 0x16, 0x17, 0x18, 0x1a].includes(node.tag)) return Array.from(bytes, (b) => String.fromCharCode(b)).join("");
    return "#" + toHex(encoded(node));
  }

  function toHex(bytes) { return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("").toUpperCase(); }
  function cleanInteger(bytes) {
    let offset = 0;
    while (offset < bytes.length - 1 && bytes[offset] === 0) offset++;
    return bytes.subarray(offset);
  }

  function parseName(node) {
    expectTag(node, 0x30, "un nombre X.509");
    const rdns = [];
    const attributes = [];
    for (const set of children(node)) {
      expectTag(set, 0x31, "un conjunto de atributos del nombre");
      const rdn = [];
      for (const pair of children(set)) {
        expectTag(pair, 0x30, "un atributo del nombre");
        const parts = children(pair);
        if (parts.length !== 2) fail("Atributo de nombre X.509 incompleto.");
        const oid = decodeOID(parts[0]);
        const attribute = { oid, name: OID_NAMES[oid] || oid, value: decodeText(parts[1]) };
        rdn.push(attribute);
        attributes.push(attribute);
      }
      rdns.push(rdn);
    }
    return { rdns, attributes, display: attributes.map((a) => a.name + "=" + a.value).join(", ") || "(vacío)" };
  }

  function normalizedName(name) {
    return name.rdns.map((rdn) => rdn.map((a) => a.oid + "=" + a.value.trim().replace(/\s+/g, " ").toLocaleLowerCase()).sort().join("+")).join(",");
  }

  function namesEqual(a, b) { return normalizedName(a) === normalizedName(b); }

  function algoIdentifier(node) {
    expectTag(node, 0x30, "un algoritmo");
    const parts = children(node);
    if (!parts.length) fail("Identificador de algoritmo vacío.");
    const oid = decodeOID(parts[0]);
    return { oid, name: ALGORITHM_NAMES[oid] || oid, params: parts[1] || null, hash: null, saltLength: null };
  }

  function hashFromAlgorithm(node) {
    const alg = algoIdentifier(node);
    return HASH_OIDS[alg.oid] || null;
  }

  function parsePssParameters(alg) {
    const params = alg.params;
    let hash = "SHA-1";
    let saltLength = 20;
    if (params && params.tag === 0x30) {
      for (const field of children(params)) {
        const inner = children(field);
        if (field.tag === 0xa0 && inner.length) hash = hashFromAlgorithm(inner[0]) || hash;
        if (field.tag === 0xa2 && inner.length && inner[0].tag === 0x02) {
          const bytes = content(inner[0]);
          saltLength = bytes.reduce((n, b) => n * 256 + b, 0);
        }
      }
    }
    alg.hash = hash;
    alg.saltLength = saltLength;
  }

  function parseTime(node) {
    if (node.tag !== 0x17 && node.tag !== 0x18) fail("Certificado inválido: fecha ASN.1 no reconocida.");
    const value = decodeText(node);
    let match;
    let year, rest;
    if (node.tag === 0x17) {
      match = /^(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(Z|[+-]\d{4})$/.exec(value);
      if (!match) fail("Fecha UTCTime inválida.");
      const yy = Number(match[1]);
      year = yy >= 50 ? 1900 + yy : 2000 + yy;
      rest = match.slice(2, 7);
    } else {
      match = /^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})(?:\.(\d+))?(Z|[+-]\d{4})$/.exec(value);
      if (!match) fail("Fecha GeneralizedTime inválida.");
      year = Number(match[1]);
      rest = match.slice(2, 7);
    }
    const month = Number(rest[0]);
    const day = Number(rest[1]);
    const hour = Number(rest[2]);
    const minute = Number(rest[3]);
    const second = Number(rest[4] || 0);
    const fraction = node.tag === 0x18 && match[7] ? Number("0." + match[7]) : 0;
    const zone = match[match.length - 1];
    let ms = Date.UTC(year, month - 1, day, hour, minute, second, Math.floor(fraction * 1000));
    const localDate = new Date(ms);
    if (localDate.getUTCFullYear() !== year || localDate.getUTCMonth() !== month - 1 || localDate.getUTCDate() !== day ||
        localDate.getUTCHours() !== hour || localDate.getUTCMinutes() !== minute || localDate.getUTCSeconds() !== second) {
      fail("Fecha X.509 fuera de rango.");
    }
    if (zone !== "Z") {
      const sign = zone[0] === "+" ? 1 : -1;
      const minutes = Number(zone.slice(1, 3)) * 60 + Number(zone.slice(3, 5));
      if (Number(zone.slice(1, 3)) > 23 || Number(zone.slice(3, 5)) > 59) fail("Zona horaria X.509 inválida.");
      ms -= sign * minutes * 60000;
    }
    const date = new Date(ms);
    if (!Number.isFinite(date.getTime())) fail("Fecha X.509 fuera de rango.");
    return date;
  }

  function intValue(node) {
    expectTag(node, 0x02, "un entero ASN.1");
    const bytes = cleanInteger(content(node));
    if (!bytes.length) return 0;
    let value = 0;
    for (const byte of bytes) value = value * 256 + byte;
    return value;
  }

  function decodeIP(bytes) {
    if (bytes.length === 4) return Array.from(bytes).join(".");
    if (bytes.length !== 16) return toHex(bytes);
    const groups = [];
    for (let i = 0; i < 16; i += 2) groups.push((bytes[i] << 8) | bytes[i + 1]);
    let bestStart = -1, bestLength = 1;
    for (let i = 0; i < groups.length;) {
      if (groups[i] !== 0) { i++; continue; }
      let j = i;
      while (j < groups.length && groups[j] === 0) j++;
      if (j - i > bestLength) { bestStart = i; bestLength = j - i; }
      i = j;
    }
    if (bestStart < 0) return groups.map((v) => v.toString(16)).join(":");
    const left = groups.slice(0, bestStart).map((v) => v.toString(16)).join(":");
    const right = groups.slice(bestStart + bestLength).map((v) => v.toString(16)).join(":");
    return left + "::" + right;
  }

  function parseSAN(node) {
    expectTag(node, 0x30, "Subject Alternative Name");
    const result = { dns: [], ip: [], email: [], uri: [], other: [] };
    for (const name of children(node)) {
      const bytes = content(name);
      if (name.tag === 0x82) result.dns.push(decodeText({ ...name, tag: 0x16 }));
      else if (name.tag === 0x87) result.ip.push(decodeIP(bytes));
      else if (name.tag === 0x81) result.email.push(decodeText({ ...name, tag: 0x16 }));
      else if (name.tag === 0x86) result.uri.push(decodeText({ ...name, tag: 0x16 }));
      else result.other.push({ tag: name.tag, value: toHex(bytes) });
    }
    return result;
  }

  function parseKeyUsage(node) {
    expectTag(node, 0x03, "Key Usage");
    const bytes = content(node);
    if (bytes.length < 2 || bytes[0] > 7) fail("Key Usage inválido.");
    const names = ["digitalSignature", "contentCommitment", "keyEncipherment", "dataEncipherment", "keyAgreement", "keyCertSign", "cRLSign", "encipherOnly", "decipherOnly"];
    const values = [];
    for (let bit = 0; bit < names.length; bit++) {
      const byteIndex = 1 + Math.floor(bit / 8);
      if (byteIndex < bytes.length && (bytes[byteIndex] & (0x80 >> (bit % 8)))) values.push(names[bit]);
    }
    return values;
  }

  function parseBasicConstraints(node) {
    expectTag(node, 0x30, "Basic Constraints");
    const parts = children(node);
    let ca = false, pathLen = null;
    for (const part of parts) {
      if (part.tag === 0x01) ca = content(part)[0] !== 0;
      else if (part.tag === 0x02) pathLen = intValue(part);
    }
    return { ca, pathLen };
  }

  function parseAuthorityKeyIdentifier(node) {
    expectTag(node, 0x30, "Authority Key Identifier");
    const keyId = children(node).find((child) => child.tag === 0x80);
    return keyId ? toHex(content(keyId)) : null;
  }

  function parseAIA(node) {
    expectTag(node, 0x30, "Authority Information Access");
    const result = { ocsp: [], caIssuers: [], other: [] };
    for (const access of children(node)) {
      const parts = children(access);
      if (parts.length < 2) continue;
      const method = decodeOID(parts[0]);
      const location = parts[1].tag === 0x86 ? decodeText({ ...parts[1], tag: 0x16 }) : toHex(content(parts[1]));
      if (method === "1.3.6.1.5.5.7.48.1") result.ocsp.push(location);
      else if (method === "1.3.6.1.5.5.7.48.2") result.caIssuers.push(location);
      else result.other.push({ oid: method, location });
    }
    return result;
  }

  function collectURIs(node, output) {
    if (node.tag === 0x86) output.push(decodeText({ ...node, tag: 0x16 }));
    else if (node.tag & 0x20) for (const child of children(node)) collectURIs(child, output);
  }

  function parseCRLPoints(node) {
    expectTag(node, 0x30, "CRL Distribution Points");
    const result = [];
    for (const point of children(node)) {
      const uris = [];
      collectURIs(point, uris);
      if (uris.length) result.push(...uris);
    }
    return result;
  }

  function parsePolicies(node) {
    expectTag(node, 0x30, "Certificate Policies");
    return children(node).map((info) => {
      const parts = children(info);
      const oid = parts.length ? decodeOID(parts[0]) : "";
      return { oid, class: POLICY_CLASS[oid] || null };
    });
  }

  function countSCTs(node) {
    expectTag(node, 0x04, "la lista de SCT");
    const bytes = content(node);
    if (bytes.length < 2) return 0;
    const total = (bytes[0] << 8) | bytes[1];
    if (total !== bytes.length - 2) return 0;
    let offset = 2, count = 0;
    while (offset < bytes.length) {
      if (offset + 2 > bytes.length) return 0;
      const length = (bytes[offset] << 8) | bytes[offset + 1];
      offset += 2;
      if (!length || offset + length > bytes.length) return 0;
      offset += length;
      count++;
    }
    return count;
  }

  function parseExtensions(wrapper) {
    const result = [];
    if (!wrapper) return result;
    expectTag(wrapper, 0xa3, "la lista de extensiones");
    const wrapped = children(wrapper);
    if (wrapped.length !== 1) fail("Lista de extensiones X.509 inválida.");
    expectTag(wrapped[0], 0x30, "la secuencia de extensiones");
    for (const extNode of children(wrapped[0])) {
      const parts = children(extNode);
      if (parts.length < 2 || parts.length > 3) fail("Extensión X.509 incompleta.");
      const oid = decodeOID(parts[0]);
      let index = 1;
      let critical = false;
      if (parts[index].tag === 0x01) { critical = content(parts[index])[0] !== 0; index++; }
      expectTag(parts[index], 0x04, "el valor de una extensión");
      const rawValue = content(parts[index]);
      const ext = { oid, name: EXTENSION_NAMES[oid] || null, critical, valueHex: toHex(rawValue), details: null };
      try {
        if (oid === "2.5.29.14") ext.details = toHex(content(rootNode(rawValue)));
        else if (oid === "2.5.29.15") ext.details = parseKeyUsage(rootNode(rawValue));
        else if (oid === "2.5.29.17" || oid === "2.5.29.18") ext.details = parseSAN(rootNode(rawValue));
        else if (oid === "2.5.29.19") ext.details = parseBasicConstraints(rootNode(rawValue));
        else if (oid === "2.5.29.35") ext.details = parseAuthorityKeyIdentifier(rootNode(rawValue));
        else if (oid === "2.5.29.37") ext.details = children(rootNode(rawValue)).map((item) => {
          const value = decodeOID(item);
          return { oid: value, name: EKU_NAMES[value] || value };
        });
        else if (oid === "2.5.29.31") ext.details = parseCRLPoints(rootNode(rawValue));
        else if (oid === "1.3.6.1.5.5.7.1.1") ext.details = parseAIA(rootNode(rawValue));
        else if (oid === "2.5.29.32") ext.details = parsePolicies(rootNode(rawValue));
        else if (oid === "1.3.6.1.4.1.11129.2.4.2") ext.details = countSCTs(rootNode(rawValue));
      } catch (error) {
        throw new Error("La extensión " + (ext.name || oid) + " no se puede leer: " + error.message);
      }
      result.push(ext);
    }
    return result;
  }

  function parsePublicKey(spki) {
    expectTag(spki, 0x30, "SubjectPublicKeyInfo");
    const parts = children(spki);
    if (parts.length !== 2) fail("SubjectPublicKeyInfo incompleto.");
    const alg = algoIdentifier(parts[0]);
    expectTag(parts[1], 0x03, "la clave pública BIT STRING");
    const bitString = content(parts[1]);
    if (!bitString.length || bitString[0] !== 0) fail("BIT STRING de clave pública inválido.");
    const keyBytes = bitString.subarray(1);
    const result = { oid: alg.oid, type: alg.name, bits: null, curve: null, spki: new Uint8Array(encoded(spki)), raw: new Uint8Array(keyBytes), exponent: null };
    if (alg.oid === "1.2.840.113549.1.1.1") {
      const rsa = children(rootNode(keyBytes));
      if (rsa.length < 2) fail("Clave pública RSA incompleta.");
      const modulus = cleanInteger(content(rsa[0]));
      const first = modulus[0] || 0;
      let highBits = 0;
      for (let mask = 0x80; mask && !(first & mask); mask >>= 1) highBits++;
      result.type = "RSA";
      result.bits = modulus.length * 8 - highBits;
      result.exponent = intValue(rsa[1]);
    } else if (alg.oid === "1.2.840.10045.2.1") {
      const curveOid = alg.params ? decodeOID(alg.params) : "";
      const curve = CURVES[curveOid] || { name: curveOid || "curva desconocida", bits: Math.max(0, (keyBytes.length - 1) * 4) };
      result.type = "EC";
      result.curve = curve.name;
      result.bits = curve.bits;
    } else if (alg.oid === "1.3.101.112" || alg.oid === "1.3.101.113") {
      result.type = alg.name;
      result.bits = alg.oid === "1.3.101.112" ? 256 : 448;
    } else {
      result.type = alg.name;
    }
    return result;
  }

  function parseCertificate(input, now) {
    const der = asBytes(input);
    const certNode = rootNode(der);
    expectTag(certNode, 0x30, "la secuencia Certificate");
    const certParts = children(certNode);
    if (certParts.length !== 3) fail("Certificado inválido: se esperaban tres campos principales.");
    const tbs = expectTag(certParts[0], 0x30, "TBSCertificate");
    const outerSignatureAlgorithm = algoIdentifier(certParts[1]);
    if (outerSignatureAlgorithm.oid === "1.2.840.113549.1.1.10") parsePssParameters(outerSignatureAlgorithm);
    const signatureBits = expectTag(certParts[2], 0x03, "la firma BIT STRING");
    const sigContents = content(signatureBits);
    if (!sigContents.length || sigContents[0] !== 0) fail("BIT STRING de firma inválido.");
    const fields = children(tbs);
    let index = 0;
    let version = 1;
    if (fields[index] && fields[index].tag === 0xa0) {
      const explicit = children(fields[index++]);
      if (explicit.length !== 1) fail("Versión X.509 inválida.");
      version = intValue(explicit[0]) + 1;
    }
    const serialNode = expectTag(fields[index++], 0x02, "el número de serie");
    const tbsAlgorithm = algoIdentifier(fields[index++]);
    if (tbsAlgorithm.oid !== outerSignatureAlgorithm.oid) fail("Los algoritmos de firma de TBSCertificate y Certificate no coinciden.");
    const issuerNode = expectTag(fields[index++], 0x30, "el emisor");
    const validity = expectTag(fields[index++], 0x30, "la validez");
    const validityParts = children(validity);
    if (validityParts.length !== 2) fail("Periodo de validez incompleto.");
    const notBefore = parseTime(validityParts[0]);
    const notAfter = parseTime(validityParts[1]);
    const subjectNode = expectTag(fields[index++], 0x30, "el sujeto");
    const spki = expectTag(fields[index++], 0x30, "la clave pública");
    let extensionsWrapper = null;
    for (; index < fields.length; index++) if (fields[index].tag === 0xa3) extensionsWrapper = fields[index];
    const issuer = parseName(issuerNode);
    const subject = parseName(subjectNode);
    const publicKey = parsePublicKey(spki);
    const extensions = parseExtensions(extensionsWrapper);
    const nowTime = now === undefined ? Date.now() : Number(now);
    const dayMs = 86400000;
    const remainingMs = notAfter.getTime() - nowTime;
    const daysUntilExpiry = Math.ceil(remainingMs / dayMs);
    const status = nowTime < notBefore.getTime() ? "not-yet-valid" : nowTime > notAfter.getTime() ? "expired" : remainingMs < 30 * dayMs ? "expiring" : "valid";
    const sanExt = extensions.find((ext) => ext.oid === "2.5.29.17");
    return {
      der: new Uint8Array(der), tbsDer: new Uint8Array(encoded(tbs)), spkiDer: new Uint8Array(encoded(spki)),
      signature: new Uint8Array(sigContents.subarray(1)), version,
      serialHex: toHex(cleanInteger(content(serialNode))),
      signatureAlgorithm: outerSignatureAlgorithm, tbsSignatureAlgorithm: tbsAlgorithm,
      issuer, subject, issuerDer: new Uint8Array(encoded(issuerNode)), subjectDer: new Uint8Array(encoded(subjectNode)),
      notBefore, notAfter, daysUntilExpiry, status, publicKey, extensions,
      san: sanExt ? sanExt.details : null,
      selfSigned: namesEqual(issuer, subject)
    };
  }

  function decodeBase64(text) {
    const clean = text.replace(/\s+/g, "");
    if (!clean || clean.length % 4 !== 0 || !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(clean)) {
      fail("El bloque PEM contiene base64 inválido o incompleto.");
    }
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const output = new Uint8Array((clean.length / 4) * 3 - (clean.endsWith("==") ? 2 : clean.endsWith("=") ? 1 : 0));
    let out = 0;
    for (let i = 0; i < clean.length; i += 4) {
      const a = alphabet.indexOf(clean[i]), b = alphabet.indexOf(clean[i + 1]);
      const c = clean[i + 2] === "=" ? 0 : alphabet.indexOf(clean[i + 2]);
      const d = clean[i + 3] === "=" ? 0 : alphabet.indexOf(clean[i + 3]);
      const n = (a << 18) | (b << 12) | (c << 6) | d;
      if (out < output.length) output[out++] = (n >> 16) & 255;
      if (out < output.length) output[out++] = (n >> 8) & 255;
      if (out < output.length) output[out++] = n & 255;
    }
    return output;
  }

  function decodeInput(input) {
    if (typeof input !== "string") return [asBytes(input)];
    const text = input.trim();
    if (!text) fail("Pega un certificado PEM o selecciona un archivo.");
    if (/-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----/.test(text)) {
      fail("Eso es una clave privada, no un certificado. Aquí no sale de tu navegador, pero no conviene pegarla en ninguna web.");
    }
    const marker = /-----BEGIN CERTIFICATE-----|-----END CERTIFICATE-----/g;
    const hasMarker = marker.test(text);
    marker.lastIndex = 0;
    if (!hasMarker) fail("No se encontró un bloque PEM. Para DER, selecciona el archivo binario.");
    const pattern = /-----BEGIN CERTIFICATE-----([\s\S]*?)-----END CERTIFICATE-----/g;
    const blocks = [];
    let match, last = 0;
    while ((match = pattern.exec(text))) {
      if (text.slice(last, match.index).trim()) fail("Hay texto fuera de los bloques PEM.");
      blocks.push(decodeBase64(match[1]));
      last = pattern.lastIndex;
    }
    if (!blocks.length || text.slice(last).trim()) fail("El bloque PEM está truncado o mal formado.");
    return blocks;
  }

  function parseCertificates(input, now) {
    const certs = decodeInput(input).map((bytes) => parseCertificate(bytes, now));
    return { certs, links: certs.slice(0, -1).map((cert, index) => ({
      from: index, to: index + 1, matched: namesEqual(cert.issuer, certs[index + 1].subject), verification: "pending"
    })) };
  }

  function parseIPv4(host) {
    const parts = host.split(".");
    if (parts.length !== 4 || parts.some((part) => !/^\d{1,3}$/.test(part) || Number(part) > 255)) return null;
    return parts.map(Number);
  }

  function parseIPAddress(host) {
    const v4 = parseIPv4(host);
    if (v4) return v4;
    let source = host.toLowerCase();
    if (!source.includes(":")) return null;
    if (source.includes(".")) {
      const split = source.lastIndexOf(":");
      const tail = parseIPv4(source.slice(split + 1));
      if (!tail) return null;
      source = source.slice(0, split + 1) + ((tail[0] << 8) | tail[1]).toString(16) + ":" + ((tail[2] << 8) | tail[3]).toString(16);
    }
    if ((source.match(/::/g) || []).length > 1) return null;
    const halves = source.split("::");
    const left = halves[0] ? halves[0].split(":") : [];
    const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
    if (left.concat(right).some((piece) => !/^[0-9a-f]{1,4}$/.test(piece))) return null;
    const fill = 8 - left.length - right.length;
    if ((halves.length === 1 && fill !== 0) || (halves.length === 2 && fill < 1)) return null;
    const groups = left.map((v) => parseInt(v, 16)).concat(Array(Math.max(0, fill)).fill(0), right.map((v) => parseInt(v, 16)));
    if (groups.length !== 8) return null;
    return groups.flatMap((v) => [v >> 8, v & 255]);
  }

  // Mensajes de error en inglés (/en/lab). Los dinámicos se traducen por partes o, si no,
  // con un mensaje general.
  const ERRORS_EN = {
    "Atributo de nombre X.509 incompleto.": "Incomplete X.509 name attribute.",
    "BIT STRING de clave pública inválido.": "Invalid public key BIT STRING.",
    "BIT STRING de firma inválido.": "Invalid signature BIT STRING.",
    "Cadena BMPString inválida.": "Invalid BMPString.",
    "Cadena UniversalString inválida.": "Invalid UniversalString.",
    "Certificado inválido: fecha ASN.1 no reconocida.": "Invalid certificate: unrecognised ASN.1 date.",
    "Certificado inválido: se esperaban tres campos principales.": "Invalid certificate: expected three top-level fields.",
    "Clave pública RSA incompleta.": "Incomplete RSA public key.",
    "DER inválido: hay datos después de la estructura ASN.1.": "Invalid DER: there is data after the ASN.1 structure.",
    "DER no compatible: etiqueta ASN.1 de número alto.": "Unsupported DER: high-number ASN.1 tag.",
    "DER truncado: falta la longitud ASN.1.": "Truncated DER: the ASN.1 length is missing.",
    "DER truncado: falta una etiqueta ASN.1.": "Truncated DER: an ASN.1 tag is missing.",
    "DER truncado: la longitud ASN.1 supera los datos disponibles.": "Truncated DER: the ASN.1 length is longer than the data.",
    "El bloque PEM contiene base64 inválido o incompleto.": "The PEM block contains invalid or incomplete base64.",
    "El bloque PEM está truncado o mal formado.": "The PEM block is truncated or malformed.",
    "Eso es una clave privada, no un certificado. Aquí no sale de tu navegador, pero no conviene pegarla en ninguna web.": "That is a private key, not a certificate. It never leaves your browser here, but you shouldn't paste it into any website.",
    "Estructura ASN.1 incompleta.": "Incomplete ASN.1 structure.",
    "Extensión X.509 incompleta.": "Incomplete X.509 extension.",
    "Fecha GeneralizedTime inválida.": "Invalid GeneralizedTime date.",
    "Fecha UTCTime inválida.": "Invalid UTCTime date.",
    "Fecha X.509 fuera de rango.": "X.509 date out of range.",
    "Firma ECDSA DER inválida.": "Invalid DER ECDSA signature.",
    "Firma ECDSA fuera del tamaño de la curva.": "ECDSA signature larger than the curve size.",
    "Hay texto fuera de los bloques PEM.": "There is text outside the PEM blocks.",
    "Identificador de algoritmo vacío.": "Empty algorithm identifier.",
    "Key Usage inválido.": "Invalid Key Usage.",
    "La entrada no contiene datos de certificado.": "The input contains no certificate data.",
    "Lista de extensiones X.509 inválida.": "Invalid X.509 extension list.",
    "Longitud DER incompleta o demasiado grande.": "Incomplete or oversized DER length.",
    "Longitud DER indefinida; el certificado debe usar longitudes definidas.": "Indefinite DER length; certificates must use definite lengths.",
    "Longitud DER no canónica.": "Non-canonical DER length.",
    "Los algoritmos de firma de TBSCertificate y Certificate no coinciden.": "The TBSCertificate and Certificate signature algorithms do not match.",
    "No se encontró un bloque PEM. Para DER, selecciona el archivo binario.": "No PEM block found. For DER, choose the binary file.",
    "OID truncado.": "Truncated OID.",
    "OID vacío.": "Empty OID.",
    "Pega un certificado PEM o selecciona un archivo.": "Paste a PEM certificate or choose a file.",
    "Periodo de validez incompleto.": "Incomplete validity period.",
    "SubjectPublicKeyInfo incompleto.": "Incomplete SubjectPublicKeyInfo.",
    "Versión X.509 inválida.": "Invalid X.509 version.",
    "WebCrypto no está disponible para calcular las huellas.": "WebCrypto is not available to compute the fingerprints.",
    "Zona horaria X.509 inválida.": "Invalid X.509 time zone."
  };

  function translateError(message, lang) {
    if (lang !== "en" || !message) return message;
    if (ERRORS_EN[message]) return ERRORS_EN[message];
    const ext = /^La extensión (.+?) no se puede leer: ([\s\S]*)$/.exec(message);
    if (ext) return "The " + ext[1] + " extension could not be read: " + translateError(ext[2], lang);
    if (message.indexOf("Certificado inválido: se esperaba ") === 0) return "Invalid certificate: unexpected ASN.1 structure.";
    return "The certificate could not be read. Check the PEM or DER data and try again.";
  }

  function matchHostname(host, san) {
    if (!san || typeof host !== "string") return { matches: false, matchedName: null };
    const normalized = host.trim().replace(/\.$/, "").toLowerCase();
    if (!normalized || /[\s\/?#@*]/.test(normalized)) return { matches: false, matchedName: null };
    const ip = parseIPAddress(normalized.replace(/^\[|\]$/g, ""));
    if (ip) {
      const matched = (san.ip || []).find((entry) => {
        const bytes = parseIPAddress(entry);
        return bytes && bytes.length === ip.length && bytes.every((value, i) => value === ip[i]);
      });
      return { matches: Boolean(matched), matchedName: matched || null };
    }
    for (const entry of san.dns || []) {
      const pattern = String(entry).replace(/\.$/, "").toLowerCase();
      if (pattern === normalized) return { matches: true, matchedName: entry };
      if (!pattern.startsWith("*.") || pattern.slice(2).includes("*") || normalized.includes("*")) continue;
      const hostParts = normalized.split("."), suffixParts = pattern.slice(2).split(".");
      if (hostParts.length === suffixParts.length + 1 && hostParts[0].length > 0 && suffixParts.every((part, i) => hostParts[i + 1] === part)) {
        return { matches: true, matchedName: entry };
      }
    }
    return { matches: false, matchedName: null };
  }

  function derIntegerBytes(node) {
    expectTag(node, 0x02, "un entero de firma ECDSA");
    let bytes = content(node);
    while (bytes.length > 1 && bytes[0] === 0) bytes = bytes.subarray(1);
    return bytes;
  }

  function ecdsaDerToRaw(signature, size) {
    const parts = children(rootNode(signature));
    if (parts.length !== 2) fail("Firma ECDSA DER inválida.");
    const r = derIntegerBytes(parts[0]), s = derIntegerBytes(parts[1]);
    if (r.length > size || s.length > size) fail("Firma ECDSA fuera del tamaño de la curva.");
    const raw = new Uint8Array(size * 2);
    raw.set(r, size - r.length);
    raw.set(s, size * 2 - s.length);
    return raw;
  }

  async function verifyCertificateSignature(certificate, issuer) {
    const subtle = globalThis.crypto && globalThis.crypto.subtle;
    if (!subtle) return "unavailable";
    const alg = certificate.signatureAlgorithm;
    try {
      if (/^1\.2\.840\.113549\.1\.1\.(5|11|12|13)$/.test(alg.oid)) {
        const hash = ({ "1.2.840.113549.1.1.5": "SHA-1", "1.2.840.113549.1.1.11": "SHA-256", "1.2.840.113549.1.1.12": "SHA-384", "1.2.840.113549.1.1.13": "SHA-512" })[alg.oid];
        if (issuer.publicKey.type !== "RSA") return "unavailable";
        const key = await subtle.importKey("spki", issuer.spkiDer, { name: "RSASSA-PKCS1-v1_5", hash }, false, ["verify"]);
        return await subtle.verify("RSASSA-PKCS1-v1_5", key, certificate.signature, certificate.tbsDer) ? "verified" : "invalid";
      }
      if (alg.oid === "1.2.840.113549.1.1.10") {
        const hash = alg.hash;
        if (!hash || issuer.publicKey.type !== "RSA" || !["SHA-256", "SHA-384", "SHA-512"].includes(hash)) return "unavailable";
        const key = await subtle.importKey("spki", issuer.spkiDer, { name: "RSA-PSS", hash }, false, ["verify"]);
        return await subtle.verify({ name: "RSA-PSS", saltLength: alg.saltLength }, key, certificate.signature, certificate.tbsDer) ? "verified" : "invalid";
      }
      const ecdsa = { "1.2.840.10045.4.3.2": "SHA-256", "1.2.840.10045.4.3.3": "SHA-384", "1.2.840.10045.4.3.4": "SHA-512" }[alg.oid];
      if (ecdsa && issuer.publicKey.type === "EC") {
        const curve = issuer.publicKey.curve;
        if (!(["P-256", "P-384"].includes(curve))) return "unavailable";
        const size = curve === "P-256" ? 32 : 48;
        const key = await subtle.importKey("spki", issuer.spkiDer, { name: "ECDSA", namedCurve: curve }, false, ["verify"]);
        const rawSignature = ecdsaDerToRaw(certificate.signature, size);
        return await subtle.verify({ name: "ECDSA", hash: ecdsa }, key, rawSignature, certificate.tbsDer) ? "verified" : "invalid";
      }
      return "unavailable";
    } catch (_) {
      return "unavailable";
    }
  }

  async function verifyChain(parsed) {
    const links = [];
    for (let i = 0; i < parsed.certs.length - 1; i++) {
      const child = parsed.certs[i], issuer = parsed.certs[i + 1];
      const matched = namesEqual(child.issuer, issuer.subject);
      links.push({ from: i, to: i + 1, matched, verification: matched ? await verifyCertificateSignature(child, issuer) : "issuer-mismatch" });
    }
    return links;
  }

  async function fingerprints(certificate) {
    const subtle = globalThis.crypto && globalThis.crypto.subtle;
    if (!subtle) fail("WebCrypto no está disponible para calcular las huellas.");
    const [sha256, sha1] = await Promise.all([
      subtle.digest("SHA-256", certificate.der), subtle.digest("SHA-1", certificate.der)
    ]);
    const format = (buffer) => Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0").toUpperCase()).join(":");
    return { sha256: format(sha256), sha1: format(sha1) };
  }

  return {
    decodeInput, parseCertificate, parseCertificates, parseIPv4, parseIPAddress,
    matchHostname, verifyCertificateSignature, verifyChain, fingerprints, decodeIP,
    namesEqual, toHex, translateError
  };
})();

if (typeof module !== "undefined") module.exports = {
  decodeInput: CertCore.decodeInput,
  translateError: CertCore.translateError,
  parseCertificate: CertCore.parseCertificate,
  parseCertificates: CertCore.parseCertificates,
  parseIPv4: CertCore.parseIPv4,
  parseIPAddress: CertCore.parseIPAddress,
  matchHostname: CertCore.matchHostname,
  verifyCertificateSignature: CertCore.verifyCertificateSignature,
  verifyChain: CertCore.verifyChain,
  fingerprints: CertCore.fingerprints,
  decodeIP: CertCore.decodeIP,
  namesEqual: CertCore.namesEqual,
  toHex: CertCore.toHex
};
