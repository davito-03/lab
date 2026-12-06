function initCertReader() {
  const panel = document.getElementById("lab-panel-cert");
  if (!panel) return;

  const input = panel.querySelector("#crt-input");
  const fileInput = panel.querySelector("#crt-file");
  const output = panel.querySelector("#crt-output");
  const hostInput = panel.querySelector("#crt-host");
  const hostResult = panel.querySelector("#crt-host-result");
  const pemMode = panel.querySelector("#crt-mode-pem");
  const fileMode = panel.querySelector("#crt-mode-file");
  const pemSource = panel.querySelector("#crt-pem-source");
  const fileSource = panel.querySelector("#crt-file-source");
  const parseButton = panel.querySelector("#crt-parse");
  const sampleButton = panel.querySelector("#crt-example");
  const clearButton = panel.querySelector("#crt-clear");
  const hostButton = panel.querySelector("#crt-check-host");
  let parsed = null;
  let drawId = 0;

  const SAMPLE_CHAIN = `-----BEGIN CERTIFICATE-----
MIIDjzCCAxagAwIBAgISBfu8RxtMLxBBgTG7/e6UclqWMAoGCCqGSM49BAMDMDMx
CzAJBgNVBAYTAlVTMRYwFAYDVQQKEw1MZXQncyBFbmNyeXB0MQwwCgYDVQQDEwNZ
RTEwHhcNMjYxMDIyMDkyNjE1WhcNMjcwMTIwMDkyNjE0WjAVMRMwEQYDVQQDEwpk
YXZpdG8uZGV2MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAEQ9O+O7qQ1y8Q2flQ
TCiCixPhIZflfL8UHuaVXK5oLqzoCz2WfUbIOj1nnx0VzwzBJP6RX2jCZXxANLpY
yxPkLqOCAiYwggIiMA4GA1UdDwEB/wQEAwIHgDATBgNVHSUEDDAKBggrBgEFBQcD
ATAMBgNVHRMBAf8EAjAAMB0GA1UdDgQWBBTG2xNEVMFVAc8YLd/sKOxEEAucWDAf
BgNVHSMEGDAWgBS7IMpHC/7X5Zz5jwkqo4w3RbG82DAzBggrBgEFBQcBAQQnMCUw
IwYIKwYBBQUHMAKGF2h0dHA6Ly95ZTEuaS5sZW5jci5vcmcvMCMGA1UdEQQcMBqC
DCouZGF2aXRvLmRldoIKZGF2aXRvLmRldjATBgNVHSAEDDAKMAgGBmeBDAECATAu
BgNVHR8EJzAlMCOgIaAfhh1odHRwOi8veWUxLmMubGVuY3Iub3JnLzIzLmNybDCC
AQwGCisGAQQB1nkCBAIEgf0EgfoA+AB3AAAaXRocLZN1tkhVePgvcaGubu85fSl8
iuMVe8re4aAeAAABoWMkTTAAAAQDAEgwRgIhAJfVnugB9Cxr0ag73bmnbI5nBeD2
Wc3mGJIz05I57D5IAiEAvxZeZK1MNFbmof8lIUh+PF4JzuMhMFZboGHEiVAJsu0A
fQCOykcLrN5q86IGsKR6hLdG/h/Gv5U+JeabTuQCSPPG6AAAAaFjJE2VAAgAAAUA
KyOS/gQDAEYwRAIgbLG1vCNxTmTAiVCMBur3CX0R6hc7dc+tos097s+uEn0CIHS0
QOUIl2ZxTKFShxquO4ZHWVEb47oC/AuwBfIj58viMAoGCCqGSM49BAMDA2cAMGQC
MHExA1JMuYCfsK8hFrvJesg6hOHFArCFagJnksX8UmOgyzc9Br88Kz4JIAU5lsHK
wwIwOJYBcyOSKsYqiojzxMFLeydBmbO9iO8BUcAs6ANKtxly21ZVT109A5r2T2i1
oaKb
-----END CERTIFICATE-----
-----BEGIN CERTIFICATE-----
MIICizCCAhGgAwIBAgIQXd1w3TH4AchcGGp6BLgK/jAKBggqhkjOPQQDAzAuMQsw
CQYDVQQGEwJVUzENMAsGA1UEChMESVNSRzEQMA4GA1UEAxMHUm9vdCBZRTAeFw0y
NTA5MDMwMDAwMDBaFw0yODA5MDIyMzU5NTlaMDMxCzAJBgNVBAYTAlVTMRYwFAYD
VQQKEw1MZXQncyBFbmNyeXB0MQwwCgYDVQQDEwNZRTEwdjAQBgcqhkjOPQIBBgUr
gQQAIgNiAAQHZVB1/mimla2hfSurylScjPMZaOJXLz/NnAc2sylm8WDyhU9Ccp+z
ASQi5vSwGGJjSGklkD9fdPR8GpyDIOIjCEfrnbt/v+ZSEPLLEGbaM6EccDbN7p9x
teIm2Avf+ryjge4wgeswDgYDVR0PAQH/BAQDAgGGMBMGA1UdJQQMMAoGCCsGAQUF
BwMBMBIGA1UdEwEB/wQIMAYBAf8CAQAwHQYDVR0OBBYEFLsgykcL/tflnPmPCSqj
jDdFsbzYMB8GA1UdIwQYMBaAFKPIJlqOoUzQNWP8myPIOq5W809WMDIGCCsGAQUF
BwEBBCYwJDAiBggrBgEFBQcwAoYWaHR0cDovL3llLmkubGVuY3Iub3JnLzATBgNV
HSAEDDAKMAgGBmeBDAECATAnBgNVHR8EIDAeMBygGqAYhhZodHRwOi8veWUuYy5s
ZW5jci5vcmcvMAoGCCqGSM49BAMDA2gAMGUCMQDgjUEahFT/h3DRakqiPZpLvPgf
Zwkt6K2EOMmh1nvEzl83eMLYcod4GCl3b0J1Nn0CMBNYmEQJb4CEG5WoOe7aRn/L
VKu6saHmHEynI7ysIPd8zQsK1HdmhlHKlw9Z5GpGvA==
-----END CERTIFICATE-----
-----BEGIN CERTIFICATE-----
MIICpjCCAiugAwIBAgIRAIchZfw0tuX7qK3Vs3BftTowCgYIKoZIzj0EAwMwTzEL
MAkGA1UEBhMCVVMxKTAnBgNVBAoTIEludGVybmV0IFNlY3VyaXR5IFJlc2VhcmNo
IEdyb3VwMRUwEwYDVQQDEwxJU1JHIFJvb3QgWDIwHhcNMjYwNTEzMDAwMDAwWhcN
MzIwOTAyMjM1OTU5WjAuMQswCQYDVQQGEwJVUzENMAsGA1UEChMESVNSRzEQMA4G
A1UEAxMHUm9vdCBZRTB2MBAGByqGSM49AgEGBSuBBAAiA2IABDwS/6vhrcVqcbBo
+wgdI3fwn9x7DNJJOY/lTOti0vkwuRN87RhEhTH17E7XyFjWsPYhIPt/wzOqxTd2
b+4ZJNy9ID04YywF9U5zasDVyGSNErVNtz8uSGh5izW87j77GaOB6zCB6DAOBgNV
HQ8BAf8EBAMCAQYwEwYDVR0lBAwwCgYIKwYBBQUHAwEwDwYDVR0TAQH/BAUwAwEB
/zAdBgNVHQ4EFgQUo8gmWo6hTNA1Y/ybI8g6rlbzT1YwHwYDVR0jBBgwFoAUfEKW
rt5LSDv6kviejM9ti6lyN5UwMgYIKwYBBQUHAQEEJjAkMCIGCCsGAQUFBzAChhZo
dHRwOi8veDIuaS5sZW5jci5vcmcvMBMGA1UdIAQMMAowCAYGZ4EMAQIBMCcGA1Ud
HwQgMB4wHKAaoBiGFmh0dHA6Ly94Mi5jLmxlbmNyLm9yZy8wCgYIKoZIzj0EAwMD
aQAwZgIxAMU19WCtmxVND8UHBZRoma49Z7jPs64Dma0eTu1OChVbB/2J7GV3nvYK
Ax54uk1G9QIxAO0miLVJu8PLNiXXXkiE/gsK3CTRTF/aeo4bMX42Zw40csRU6AC2
6hSW1/IWaas6dg==
-----END CERTIFICATE-----
-----BEGIN CERTIFICATE-----
MIIEcDCCAligAwIBAgIQbI8dxyfHEX97r4U6yYD5zTANBgkqhkiG9w0BAQsFADBP
MQswCQYDVQQGEwJVUzEpMCcGA1UEChMgSW50ZXJuZXQgU2VjdXJpdHkgUmVzZWFy
Y2ggR3JvdXAxFTATBgNVBAMTDElTUkcgUm9vdCBYMTAeFw0yNjA1MTMwMDAwMDBa
Fw0zMjA5MDIyMzU5NTlaME8xCzAJBgNVBAYTAlVTMSkwJwYDVQQKEyBJbnRlcm5l
dCBTZWN1cml0eSBSZXNlYXJjaCBHcm91cDEVMBMGA1UEAxMMSVNSRyBSb290IFgy
MHYwEAYHKoZIzj0CAQYFK4EEACIDYgAEzZvVn4CDCuwJSvMWSj5cz3es3mcFDR0H
ttwW+1qLFNvicWDEukWVEYmO6gbf9yoWHKS5xcUy4APgHoIYOIvXRdgKam7mAHf7
AlF9ItgKbppbd9/w+kHsOdx1ymgHDB/qo4H1MIHyMA4GA1UdDwEB/wQEAwIBBjAd
BgNVHSUEFjAUBggrBgEFBQcDAQYIKwYBBQUHAwIwDwYDVR0TAQH/BAUwAwEB/zAd
BgNVHQ4EFgQUfEKWrt5LSDv6kviejM9ti6lyN5UwHwYDVR0jBBgwFoAUebRZ5nu2
5eQBc4AIiMgaWPbpm24wMgYIKwYBBQUHAQEEJjAkMCIGCCsGAQUFBzAChhZodHRw
Oi8veDEuaS5sZW5jci5vcmcvMBMGA1UdIAQMMAowCAYGZ4EMAQIBMCcGA1UdHwQg
MB4wHKAaoBiGFmh0dHA6Ly94MS5jLmxlbmNyLm9yZy8wDQYJKoZIhvcNAQELBQAD
ggIBAD2/e9frmMxNpCV03qUHegg+MV2wz9644YoXdqtH8RyWYcBO7xfjjGEXdU1e
/o0OkEFiynUCOSIk/vLLo7ttz6CPAeNlWfC0XNkoGeWgK6jjXvozBaGuGH5n0Ufo
shMeWTuURqNN5G00sSXDTBrpp2+mgvdZQjb8K11TYMA25QA+YHNfbIEL0BniAhKS
2gsnJjSzrdZLI+EZ7SEyqdR2rkjd1KutLDU+n3TFyxjniZVGur4YlhMP3mY/dV95
IruAkkjOZier6hGBdEgZXXvaCz9u9iVEadsIE75pAGL8oHV5vxdARDiotRpul1IN
/UZwzAbrfUFcw1HkAcYD/mlZfnQ2ieCF2MS7j3Vhv7JPDKp45fmykmzYNSrumRW0
upFFKDBOoF7hsOb7oLyHS+Uft6jOUfOrogj8YUx38hKb2K20r42OgsSdDdxdeYWc
MS3Sb6mwJeSZEYxJ2gaXnDSPaKhhrNkYwljyVQyr4Nq+MEJytXNTnHqaAcrNwZlV
pcJL1KBnMrMjP7eanvUwL3FYj3cF17jtboLt7gLoi4+2rWZFvn+w54jmd/FIuhhZ
cEaU/wvU6BUNMtcVquVGHp7itQeDth5j+XL3j4WJ2SABwzUl6OeYdgpIt/ITZa+p
TT0mQ/r5XyA4MEAiabn7XJjvCERlF2dcn2wqJw+CreTkkQ2R
-----END CERTIFICATE-----`;

  function node(tag, className, value) {
    const item = document.createElement(tag);
    if (className) item.className = className;
    if (value !== undefined && value !== null) item.textContent = String(value);
    return item;
  }

  function text(es, en) { return L(es, en); }
  function dateLabel(date) {
    try {
      return new Intl.DateTimeFormat(text("es-ES", "en-GB"), {
        dateStyle: "medium", timeStyle: "medium", timeZone: "UTC"
      }).format(date) + " UTC";
    } catch (_) {
      return date.toISOString();
    }
  }

  function commonName(name) {
    const common = name.attributes.find((attribute) => attribute.oid === "2.5.4.3");
    return common ? common.value : name.display;
  }

  function stateText(state) {
    return ({
      valid: text("Válido", "Valid"),
      expiring: text("Caduca pronto", "Expiring soon"),
      expired: text("Caducado", "Expired"),
      "not-yet-valid": text("Aún no válido", "Not yet valid")
    })[state] || text("Estado desconocido", "Unknown status");
  }

  function algorithmText(algorithm) {
    const labels = {
      "1.2.840.113549.1.1.5": text("RSA con SHA-1", "RSA with SHA-1"),
      "1.2.840.113549.1.1.11": text("RSA con SHA-256", "RSA with SHA-256"),
      "1.2.840.113549.1.1.12": text("RSA con SHA-384", "RSA with SHA-384"),
      "1.2.840.113549.1.1.13": text("RSA con SHA-512", "RSA with SHA-512"),
      "1.2.840.113549.1.1.10": "RSA-PSS",
      "1.2.840.10045.4.3.2": text("ECDSA con SHA-256", "ECDSA with SHA-256"),
      "1.2.840.10045.4.3.3": text("ECDSA con SHA-384", "ECDSA with SHA-384"),
      "1.2.840.10045.4.3.4": text("ECDSA con SHA-512", "ECDSA with SHA-512"),
      "1.2.840.10045.4.1": text("ECDSA con SHA-1", "ECDSA with SHA-1"),
      "1.2.840.10040.4.3": text("DSA con SHA-1", "DSA with SHA-1"),
      "2.16.840.1.101.3.4.3.2": text("DSA con SHA-256", "DSA with SHA-256"),
      "1.3.101.112": "Ed25519", "1.3.101.113": "Ed448"
    };
    return labels[algorithm.oid] || algorithm.name;
  }

  function extensionTitle(extension) {
    const labels = {
      "2.5.29.14": text("Identificador de clave de sujeto", "Subject Key Identifier"),
      "2.5.29.15": text("Uso de clave", "Key Usage"),
      "2.5.29.17": text("Nombres alternativos del sujeto", "Subject Alternative Name"),
      "2.5.29.18": text("Nombres alternativos del emisor", "Issuer Alternative Name"),
      "2.5.29.19": text("Restricciones básicas", "Basic Constraints"),
      "2.5.29.31": text("Puntos de distribución de CRL", "CRL Distribution Points"),
      "2.5.29.32": text("Políticas del certificado", "Certificate Policies"),
      "2.5.29.35": text("Identificador de clave de autoridad", "Authority Key Identifier"),
      "2.5.29.37": text("Uso extendido de clave", "Extended Key Usage"),
      "1.3.6.1.5.5.7.1.1": text("Acceso a información de autoridad", "Authority Information Access"),
      "1.3.6.1.5.5.7.1.24": "TLS Feature",
      "1.3.6.1.4.1.11129.2.4.2": text("SCT de Certificate Transparency", "Certificate Transparency SCTs")
    };
    return labels[extension.oid] || text("Extensión desconocida", "Unknown extension");
  }

  function extendedUsageText(entry) {
    const labels = {
      "1.3.6.1.5.5.7.3.1": text("Autenticación de servidor TLS", "TLS Web Server Authentication"),
      "1.3.6.1.5.5.7.3.2": text("Autenticación de cliente TLS", "TLS Web Client Authentication"),
      "1.3.6.1.5.5.7.3.3": text("Firma de código", "Code Signing"),
      "1.3.6.1.5.5.7.3.4": text("Protección de correo electrónico", "E-mail Protection"),
      "1.3.6.1.5.5.7.3.8": text("Sellado de tiempo", "Time Stamping"),
      "1.3.6.1.5.5.7.3.9": text("Firma OCSP", "OCSP Signing"),
      "2.5.29.37.0": text("Cualquier uso extendido de clave", "Any Extended Key Usage")
    };
    return labels[entry.oid] || entry.oid;
  }

  function usageText(value) {
    const labels = {
      digitalSignature: text("firma digital", "digital signature"),
      contentCommitment: text("no repudio", "content commitment"),
      keyEncipherment: text("cifrado de claves", "key encipherment"),
      dataEncipherment: text("cifrado de datos", "data encipherment"),
      keyAgreement: text("acuerdo de claves", "key agreement"),
      keyCertSign: text("firma de certificados", "certificate signing"),
      cRLSign: text("firma de CRL", "CRL signing"),
      encipherOnly: text("solo cifrado", "encipher only"),
      decipherOnly: text("solo descifrado", "decipher only")
    };
    return labels[value] || value;
  }

  function addField(grid, label, value, mono) {
    const item = node("div", "crt-data-item");
    item.append(node("dt", "", label));
    item.append(node("dd", mono ? "crt-mono" : "", value));
    grid.append(item);
  }

  function addLineList(container, values) {
    const list = node("ul", "crt-list");
    values.forEach((value) => list.append(node("li", "", value)));
    container.append(list);
  }

  function extensionValues(extension) {
    const value = extension.details;
    if (extension.oid === "2.5.29.17" || extension.oid === "2.5.29.18") {
      const labels = [
        ["dns", text("DNS", "DNS")], ["ip", text("IP", "IP")],
        ["email", text("Correo", "Email")], ["uri", text("URI", "URI")]
      ];
      const lines = [];
      labels.forEach(([key, label]) => (value[key] || []).forEach((entry) => lines.push(label + ": " + entry)));
      (value.other || []).forEach((entry) => lines.push(text("Otro nombre", "Other name") + " (" + entry.tag + "): " + entry.value));
      return lines;
    }
    if (extension.oid === "2.5.29.15") return value.map(usageText);
    if (extension.oid === "2.5.29.19") {
      return [text("CA: ", "CA: ") + (value.ca ? text("sí", "yes") : text("no", "no")) +
        (value.pathLen === null ? "" : "; pathlen: " + value.pathLen)];
    }
    if (extension.oid === "2.5.29.37") return value.map(extendedUsageText);
    if (extension.oid === "2.5.29.32") return value.map((entry) => (entry.class ? entry.class + " · " : "") + entry.oid);
    if (extension.oid === "2.5.29.31") return value;
    if (extension.oid === "2.5.29.14") return [text("Identificador de clave: ", "Key identifier: ") + value];
    if (extension.oid === "2.5.29.35") return value ? [text("Identificador de autoridad: ", "Authority key identifier: ") + value] : [];
    if (extension.oid === "1.3.6.1.5.5.7.1.1") {
      return [
        ...(value.ocsp || []).map((uri) => "OCSP: " + uri),
        ...(value.caIssuers || []).map((uri) => text("Emisor: ", "Issuer: ") + uri),
        ...(value.other || []).map((entry) => entry.oid + ": " + entry.location)
      ];
    }
    if (extension.oid === "1.3.6.1.4.1.11129.2.4.2") return [text("SCT de Certificate Transparency: ", "Certificate Transparency SCTs: ") + value];
    if (value === null) return [text("Extensión no interpretada; se conserva su OID.", "Extension not decoded; its OID is shown.")];
    return [String(value)];
  }

  function renderHostResult() {
    if (!hostResult) return;
    hostResult.textContent = "";
    hostResult.removeAttribute("data-state");
    if (!parsed || !parsed.certs.length || !hostInput.value.trim()) return;
    const result = CertCore.matchHostname(hostInput.value, parsed.certs[0].san);
    if (result.matches) {
      hostResult.dataset.state = "ok";
      hostResult.textContent = text("El nombre coincide con el SAN ", "The name matches SAN ") + result.matchedName + ".";
    } else {
      hostResult.dataset.state = "bad";
      hostResult.textContent = text("El nombre no coincide con ningún SAN de este certificado.", "The name does not match any SAN on this certificate.");
    }
  }

  function renderChain(container, links, certs) {
    const section = node("section", "crt-card");
    section.append(node("h3", "", text("Cadena de certificados", "Certificate chain")));
    if (certs.length === 1) {
      section.append(node("p", "crt-message", certs[0].selfSigned
        ? text("Certificado raíz autofirmado.", "Self-signed root certificate.")
        : text("Solo hay un certificado; no se ha proporcionado el emisor.", "Only one certificate was provided; its issuer is missing.")));
    }
    links.forEach((link) => {
      const row = node("div", "crt-chain-row");
      const child = certs[link.from], issuer = certs[link.to];
      const label = node("span", "", commonName(child.subject));
      const arrow = node("span", "crt-chain-arrow", " → ");
      row.append(label, arrow, node("span", "", commonName(issuer.subject)), document.createTextNode(" · "));
      const status = link.verification === "verified"
        ? text("firma comprobada", "signature verified")
        : link.verification === "invalid"
          ? text("firma no válida", "invalid signature")
          : link.verification === "issuer-mismatch"
            ? text("el emisor no coincide con el sujeto siguiente", "issuer does not match the next subject")
            : text("no se puede comprobar en el navegador", "cannot be verified in this browser");
      row.append(node("span", "", link.matched ? status : text("enlace emisor → sujeto no válido", "issuer → subject link does not match")));
      section.append(row);
    });
    const root = certs.findIndex((cert) => cert.selfSigned);
    if (root >= 0) section.append(node("p", "crt-message", text("Raíz autofirmada: ", "Self-signed root: ") + commonName(certs[root].subject)));
    container.append(section);
  }

  async function renderResults() {
    if (!parsed) return;
    const thisDraw = ++drawId;
    const certs = parsed.certs;
    output.replaceChildren();
    const copyRow = node("div", "crt-copy-row");
    const copyButton = node("button", "btn-lab-secondary", text("Copiar resultados", "Copy results"));
    copyButton.type = "button";
    copyButton.addEventListener("click", () => copyTextToClipboard(output.innerText || output.textContent, text("Resultados copiados", "Results copied")));
    copyRow.append(copyButton);
    output.append(copyRow);

    for (let index = 0; index < certs.length; index++) {
      const cert = certs[index];
      const card = node("section", "crt-card");
      const title = text("Certificado ", "Certificate ") + (index + 1) + ": " + commonName(cert.subject);
      card.append(node("h3", "", title));
      const state = node("div", "crt-state", stateText(cert.status));
      state.dataset.state = cert.status;
      card.append(state);
      const grid = node("dl", "crt-data-grid");
      const daysText = cert.status === "expired"
        ? text("Caducó hace ", "Expired ") + Math.max(1, Math.ceil((Date.now() - cert.notAfter.getTime()) / 86400000)) + text(" días", " days ago")
        : cert.status === "not-yet-valid"
          ? text("Será válido desde ", "Valid from ") + dateLabel(cert.notBefore)
          : text("Caduca en ", "Expires in ") + cert.daysUntilExpiry + text(" días", " days");
      addField(grid, text("Validez desde", "Valid from"), dateLabel(cert.notBefore));
      addField(grid, text("Validez hasta", "Valid until"), dateLabel(cert.notAfter) + " · " + daysText);
      addField(grid, text("Versión", "Version"), "X.509 v" + cert.version);
      addField(grid, text("Número de serie", "Serial number"), cert.serialHex, true);
      addField(grid, text("Algoritmo de firma", "Signature algorithm"), algorithmText(cert.signatureAlgorithm));
      const keyLabel = cert.publicKey.type === "EC"
        ? "EC · " + cert.publicKey.curve + " · " + cert.publicKey.bits + " bits"
        : cert.publicKey.type + (cert.publicKey.bits ? " · " + cert.publicKey.bits + " bits" : "");
      addField(grid, text("Clave pública", "Public key"), keyLabel);
      addField(grid, text("Emisor", "Issuer"), cert.issuer.display);
      addField(grid, text("Sujeto", "Subject"), cert.subject.display);
      card.append(grid);
      const fingerprintHead = node("h4", "crt-subhead", text("Huellas", "Fingerprints"));
      card.append(fingerprintHead);
      const fingerprintGrid = node("dl", "crt-data-grid");
      addField(fingerprintGrid, "SHA-256", text("Calculando…", "Calculating…"), true);
      addField(fingerprintGrid, "SHA-1", text("Calculando…", "Calculating…"), true);
      card.append(fingerprintGrid);
      output.append(card);
      try {
        const hashes = await CertCore.fingerprints(cert);
        if (thisDraw !== drawId) return;
        fingerprintGrid.replaceChildren();
        addField(fingerprintGrid, "SHA-256", hashes.sha256, true);
        addField(fingerprintGrid, "SHA-1", hashes.sha1, true);
      } catch (_) {
        if (thisDraw !== drawId) return;
        fingerprintGrid.replaceChildren();
        addField(fingerprintGrid, "SHA-256", text("No disponible", "Unavailable"), true);
        addField(fingerprintGrid, "SHA-1", text("No disponible", "Unavailable"), true);
      }

      const extensions = cert.extensions;
      const extensionCard = node("section", "crt-card");
      extensionCard.append(node("h3", "", text("Extensiones", "Extensions")));
      if (!extensions.length) extensionCard.append(node("p", "crt-message", text("Este certificado no contiene extensiones.", "This certificate has no extensions.")));
      extensions.forEach((extension) => {
        const block = node("div", "crt-extension");
        const heading = node("div", "crt-extension-title");
        heading.append(node("span", "", extensionTitle(extension)));
        heading.append(node("span", "crt-oid", extension.oid));
        heading.append(node("span", extension.critical ? "crt-critical" : "crt-noncritical",
          extension.critical ? text("crítica", "critical") : text("no crítica", "not critical")));
        block.append(heading);
        const values = extensionValues(extension);
        const body = node("div", "crt-extension-content");
        if (values.length) addLineList(body, values);
        else body.textContent = text("Sin valores adicionales.", "No additional values.");
        block.append(body);
        extensionCard.append(block);
      });
      output.append(extensionCard);
    }

    const chainPlaceholder = node("section", "crt-card");
    chainPlaceholder.append(node("h3", "", text("Cadena de certificados", "Certificate chain")));
    chainPlaceholder.append(node("p", "crt-message", text("Comprobando firmas…", "Checking signatures…")));
    output.append(chainPlaceholder);
    try {
      const links = await CertCore.verifyChain(parsed);
      if (thisDraw !== drawId) return;
      chainPlaceholder.remove();
      renderChain(output, links, certs);
    } catch (_) {
      if (thisDraw !== drawId) return;
      chainPlaceholder.replaceChildren(node("h3", "", text("Cadena de certificados", "Certificate chain")),
        node("p", "crt-message", text("No se pudo comprobar la cadena.", "The chain could not be checked.")));
    }
    renderHostResult();
  }

  function showError(error) {
    drawId++;
    output.replaceChildren();
    const message = error && error.message ? error.message : "No se pudo leer el certificado.";
    const paragraph = node("p", "crt-message", L(message, CertCore.translateError(message, "en")));
    paragraph.dataset.state = "error";
    output.append(paragraph);
    parsed = null;
    hostResult.textContent = "";
    hostResult.removeAttribute("data-state");
  }

  async function processInput() {
    const requestId = ++drawId;
    output.replaceChildren(node("p", "crt-message", text("Leyendo el certificado…", "Reading certificate…")));
    try {
      let source;
      const isFileMode = !fileSource.hidden;
      if (isFileMode) {
        const file = fileInput.files && fileInput.files[0];
        if (!file) throw new Error("Selecciona un archivo de certificado.");
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (requestId !== drawId) return;
        const prefix = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.length, 48))).trimStart();
        source = prefix.startsWith("-----BEGIN CERTIFICATE-----") ? new TextDecoder().decode(bytes) : bytes;
      } else {
        source = input.value;
      }
      parsed = CertCore.parseCertificates(source);
      hostResult.textContent = "";
      await renderResults();
    } catch (error) {
      showError(error);
    }
  }

  // isFile: true = subir archivo, false = pegar PEM
  function setMode(isFile) {
    pemSource.hidden = isFile;
    fileSource.hidden = !isFile;
    pemMode.classList.toggle("is-active", !isFile);
    fileMode.classList.toggle("is-active", isFile);
    pemMode.setAttribute("aria-pressed", String(!isFile));
    fileMode.setAttribute("aria-pressed", String(isFile));
  }

  pemMode.addEventListener("click", () => setMode(false));
  fileMode.addEventListener("click", () => setMode(true));
  parseButton.addEventListener("click", () => { void processInput(); });
  sampleButton.addEventListener("click", () => {
    input.value = SAMPLE_CHAIN;
    fileInput.value = "";
    hostInput.value = "davito.dev";
    setMode(false);
    void processInput();
  });
  clearButton.addEventListener("click", () => {
    input.value = "";
    fileInput.value = "";
    hostInput.value = "";
    parsed = null;
    drawId++;
    hostResult.textContent = "";
    hostResult.removeAttribute("data-state");
    output.replaceChildren(node("p", "crt-empty", text("Pega o selecciona un certificado para ver sus datos.", "Paste or choose a certificate to see its details.")));
  });
  hostButton.addEventListener("click", renderHostResult);
  hostInput.addEventListener("input", renderHostResult);
  fileInput.addEventListener("change", () => {
    if (fileInput.files && fileInput.files.length) {
      setMode(true);
      void processInput();
    }
  });
  window.addEventListener("davito:langchange", () => {
    if (parsed) void renderResults();
    else if (!input.value.trim() && !(fileInput.files && fileInput.files.length)) {
      output.replaceChildren(node("p", "crt-empty", text("Pega o selecciona un certificado para ver sus datos.", "Paste or choose a certificate to see its details.")));
    }
    renderHostResult();
  });
}
