const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const CertCore = require('./core.js');

const sample = (name) => fs.readFileSync(path.join(__dirname, 'muestras', name), 'utf8');
const devPem = sample('davito-dev-chain.pem');

function der(tag, body) {
  const bytes = Buffer.from(body);
  let length;
  if (bytes.length < 128) length = Buffer.from([bytes.length]);
  else {
    const parts = [];
    let remaining = bytes.length;
    while (remaining) { parts.unshift(remaining & 255); remaining >>>= 8; }
    length = Buffer.from([0x80 | parts.length, ...parts]);
  }
  return Buffer.concat([Buffer.from([tag]), length, bytes]);
}
const seq = (...parts) => der(0x30, Buffer.concat(parts));
function encodeArc(value) {
  let n = BigInt(value);
  const parts = [Number(n & 0x7fn)];
  n >>= 7n;
  while (n) { parts.unshift(Number(n & 0x7fn) | 0x80); n >>= 7n; }
  return parts;
}
function oid(value) {
  const arcs = value.split('.').map(BigInt);
  return der(0x06, Buffer.from([...encodeArc(arcs[0] * 40n + arcs[1]), ...arcs.slice(2).flatMap(encodeArc)]));
}
const integer = (value) => der(0x02, Buffer.from(value));
const utf8 = (value) => der(0x0c, Buffer.from(value, 'utf8'));
function generalizedFixture() {
  const signatureAlgorithm = seq(oid('1.2.840.113549.1.1.11'), der(0x05, []));
  const name = seq(der(0x31, seq(oid('2.5.4.3'), utf8('future.example'))));
  const validity = seq(der(0x18, Buffer.from('20500101000000Z')), der(0x18, Buffer.from('20501231235959Z')));
  const rsaPublic = seq(integer([0, 0x80, 0x01]), integer([1, 0, 1]));
  const spki = seq(seq(oid('1.2.840.113549.1.1.1'), der(0x05, [])), der(0x03, Buffer.concat([Buffer.from([0]), rsaPublic])));
  const unknownExtension = seq(oid('1.2.3.4.5'), der(0x01, [0xff]), der(0x04, der(0x05, [])));
  const extensions = der(0xa3, seq(unknownExtension));
  const tbs = seq(der(0xa0, integer([2])), integer([1]), signatureAlgorithm, name, validity, name, spki, extensions);
  return seq(tbs, signatureAlgorithm, der(0x03, [0, 1]));
}

function makePssFixture(hashName, hashOid, saltLength, keys) {
  const hashAlgorithm = seq(oid(hashOid), der(0x05, []));
  const mgfAlgorithm = seq(oid('1.2.840.113549.1.1.8'), hashAlgorithm);
  const params = seq(
    der(0xa0, hashAlgorithm),
    der(0xa1, mgfAlgorithm),
    der(0xa2, integer([saltLength]))
  );
  const signatureAlgorithm = seq(oid('1.2.840.113549.1.1.10'), params);
  const name = seq(der(0x31, seq(oid('2.5.4.3'), utf8('pss.example'))));
  const validity = seq(der(0x18, Buffer.from('20500101000000Z')), der(0x18, Buffer.from('20501231235959Z')));
  const spki = keys.publicKey.export({ type: 'spki', format: 'der' });
  const tbs = seq(der(0xa0, integer([2])), integer([2]), signatureAlgorithm, name, validity, name, spki);
  const signature = crypto.sign(hashName, tbs, {
    key: keys.privateKey,
    padding: crypto.constants.RSA_PKCS1_PSS_PADDING,
    saltLength
  });
  return seq(tbs, signatureAlgorithm, der(0x03, Buffer.concat([Buffer.from([0]), signature])));
}

 test('lee la cadena davito.dev, sus nombres, extensiones y claves EC', () => {
  const parsed = CertCore.parseCertificates(devPem, Date.UTC(2026, 11, 6));
  assert.equal(parsed.certs.length, 4);
  assert.equal(parsed.certs[0].version, 3);
  assert.equal(parsed.certs[0].subject.attributes.find((entry) => entry.name === 'CN').value, 'davito.dev');
  assert.equal(parsed.certs[0].publicKey.type, 'EC');
  assert.equal(parsed.certs[0].publicKey.curve, 'P-256');
  assert.deepEqual(parsed.certs[0].san.dns, ['*.davito.dev', 'davito.dev']);
  assert.ok(parsed.certs[0].extensions.some((extension) => extension.oid === '2.5.29.15' && extension.details.includes('digitalSignature')));
  assert.ok(parsed.certs[0].extensions.some((extension) => extension.oid === '1.3.6.1.4.1.11129.2.4.2' && extension.details === 2));
  assert.ok(parsed.links.every((link) => link.matched));
  assert.equal(parsed.certs[0].status, 'valid');
});

test('lee una segunda cadena y reconoce nombres de uso extendido y política DV', () => {
  const parsed = CertCore.parseCertificates(sample('davito-es-chain.pem'));
  const leaf = parsed.certs[0];
  assert.equal(leaf.subject.attributes.find((entry) => entry.name === 'CN').value, 'davito.es');
  assert.deepEqual(leaf.san.dns, ['*.davito.es', 'davito.es']);
  const eku = leaf.extensions.find((extension) => extension.oid === '2.5.29.37');
  assert.ok(eku.details.some((entry) => entry.name === 'TLS Web Server Authentication'));
  const policies = leaf.extensions.find((extension) => extension.oid === '2.5.29.32');
  assert.ok(policies.details.some((entry) => entry.class === 'DV'));
});

test('decodifica el certificado RSA ISRG Root X1 y sus parámetros', () => {
  const cert = CertCore.parseCertificates(sample('isrg-root-x1.pem')).certs[0];
  assert.equal(cert.publicKey.type, 'RSA');
  assert.equal(cert.publicKey.bits, 4096);
  assert.equal(cert.publicKey.exponent, 65537);
  assert.equal(cert.signatureAlgorithm.name, 'sha256WithRSAEncryption');
  assert.equal(cert.selfSigned, true);
});

test('decodifica GeneralizedTime y conserva el OID y la criticidad de extensiones desconocidas', () => {
  const cert = CertCore.parseCertificate(generalizedFixture(), Date.UTC(2050, 5, 1));
  assert.equal(cert.notBefore.toISOString(), '2050-01-01T00:00:00.000Z');
  assert.equal(cert.notAfter.toISOString(), '2050-12-31T23:59:59.000Z');
  assert.equal(cert.extensions[0].oid, '1.2.3.4.5');
  assert.equal(cert.extensions[0].critical, true);
  assert.equal(cert.extensions[0].name, null);
});

test('aplica comodines solo a una etiqueta y compara SAN de IP', () => {
  const san = { dns: ['*.example.com', 'example.com'], ip: ['192.0.2.7', '2001:db8::1'] };
  assert.equal(CertCore.matchHostname('a.example.com', san).matches, true);
  assert.equal(CertCore.matchHostname('example.com', san).matches, true);
  assert.equal(CertCore.matchHostname('a.b.example.com', san).matches, false);
  assert.equal(CertCore.matchHostname('notexample.com', san).matches, false);
  assert.equal(CertCore.matchHostname('192.0.2.7', san).matches, true);
  assert.equal(CertCore.matchHostname('192.0.2.8', san).matches, false);
  assert.equal(CertCore.matchHostname('2001:0db8:0:0:0:0:0:1', san).matches, true);
  assert.equal(CertCore.matchHostname('bad host.example.com', san).matches, false);
});

test('calcula las huellas SHA-256 y SHA-1 en hexadecimal separado por dos puntos', async () => {
  const cert = CertCore.parseCertificates(devPem).certs[0];
  const hashes = await CertCore.fingerprints(cert);
  assert.match(hashes.sha256, /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  assert.match(hashes.sha1, /^(?:[0-9A-F]{2}:){19}[0-9A-F]{2}$/);
});

test('comprueba las firmas ECDSA de los enlaces de la cadena cuando hay WebCrypto', async () => {
  const parsed = CertCore.parseCertificates(devPem);
  const links = await CertCore.verifyChain(parsed);
  assert.equal(links.length, 3);
  for (const link of links) {
    assert.equal(link.matched, true);
    assert.equal(link.verification, globalThis.crypto && globalThis.crypto.subtle ? 'verified' : 'unavailable');
  }
});

test('comprueba una firma RSA autofirmada cuando hay WebCrypto', async () => {
  const cert = CertCore.parseCertificates(sample('isrg-root-x1.pem')).certs[0];
  const verification = await CertCore.verifyCertificateSignature(cert, cert);
  assert.equal(verification, globalThis.crypto && globalThis.crypto.subtle ? 'verified' : 'unavailable');
});

test('comprueba RSA-PSS con SHA-256, SHA-384 y SHA-512', async () => {
  const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const algorithms = [
    ['sha256', '2.16.840.1.101.3.4.2.1', 32],
    ['sha384', '2.16.840.1.101.3.4.2.2', 48],
    ['sha512', '2.16.840.1.101.3.4.2.3', 64]
  ];
  for (const [hash, oidValue, saltLength] of algorithms) {
    const cert = CertCore.parseCertificate(makePssFixture(hash, oidValue, saltLength, keys));
    assert.equal(cert.signatureAlgorithm.hash, hash.toUpperCase().replace('SHA', 'SHA-'));
    const verification = await CertCore.verifyCertificateSignature(cert, cert);
    assert.equal(verification, globalThis.crypto && globalThis.crypto.subtle ? 'verified' : 'unavailable');
  }
});

test('clasifica los límites de validez con un reloj controlado', () => {
  const bytes = CertCore.parseCertificates(devPem).certs[0].der;
  const cert = CertCore.parseCertificate(bytes, 0);
  assert.equal(CertCore.parseCertificate(bytes, cert.notBefore.getTime() - 1).status, 'not-yet-valid');
  assert.equal(CertCore.parseCertificate(bytes, cert.notAfter.getTime() + 1).status, 'expired');
  assert.equal(CertCore.parseCertificate(bytes, cert.notAfter.getTime() - 30 * 86400000).status, 'valid');
  assert.equal(CertCore.parseCertificate(bytes, cert.notAfter.getTime() - 30 * 86400000 + 1).status, 'expiring');
  assert.equal(CertCore.parseCertificate(bytes, cert.notAfter.getTime() - 29 * 86400000).status, 'expiring');
});

test('rechaza PEM truncado, base64 inválido y longitudes DER incorrectas', () => {
  assert.throws(() => CertCore.parseCertificates(devPem.replace(/-----END CERTIFICATE-----[\s\S]*$/, '')), /PEM/);
  assert.throws(() => CertCore.parseCertificates('-----BEGIN CERTIFICATE-----\n!!!!\n-----END CERTIFICATE-----'), /base64/);
  assert.throws(() => CertCore.parseCertificates(Uint8Array.from([0x30, 0x82, 0x01, 0x00, 0x30])), /DER truncado/);
  assert.throws(() => CertCore.parseCertificates(Uint8Array.from([0x30, 0x80, 0x00, 0x00])), /indefinida/);
});

test('rechaza texto fuera de los bloques PEM y entrada vacía con errores legibles', () => {
  assert.throws(() => CertCore.parseCertificates(''), /Pega un certificado/);
  assert.throws(() => CertCore.parseCertificates('comentario\n' + devPem), /fuera de los bloques/);
});

test("traduce los errores al inglés, avisa de claves privadas e ignora hosts con comodín", () => {
  const core = require("./core.js");
  assert.equal(core.translateError("Hay texto fuera de los bloques PEM.", "en"), "There is text outside the PEM blocks.");
  assert.equal(core.translateError("Hay texto fuera de los bloques PEM.", "es"), "Hay texto fuera de los bloques PEM.");
  assert.match(core.translateError("La extensión Key Usage no se puede leer: OID truncado.", "en"), /^The Key Usage extension could not be read: Truncated OID\.$/);
  assert.match(core.translateError("algo nuevo", "en"), /could not be read/);
  assert.throws(() => core.decodeInput("-----BEGIN PRIVATE KEY-----\nMIIB\n-----END PRIVATE KEY-----"), /clave privada/);
  assert.throws(() => core.decodeInput("-----BEGIN EC PRIVATE KEY-----\nMIIB\n-----END EC PRIVATE KEY-----"), /clave privada/);
  assert.deepEqual(core.matchHostname("*.davito.dev", { dns: ["*.davito.dev"], ip: [] }), { matches: false, matchedName: null });
  assert.equal(core.matchHostname("www.davito.dev", { dns: ["*.davito.dev"], ip: [] }).matches, true);
});
