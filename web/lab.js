/**
 * davito.dev - Playground & Micro-Utilidades (lab.js)
 * 100% Client-Side Web APIs: WebCrypto, Web Audio API, Canvas 2D & Bitwise Math
 * Cero dependencias externas, cero telemetría y privacidad total.
 */

(function () {
  // Texto según el idioma de la página (i18n.js cambia <html lang>)
  const L = (es, en) => (document.documentElement.lang === "en" ? en : es);

  // Auxiliar de Toast cyber
  function showToast(message) {
    let toast = document.getElementById("cyber-toast");
    if (!toast) {
      toast = document.createElement("div");
      toast.id = "cyber-toast";
      toast.className = "cyber-toast-notification";
      document.body.appendChild(toast);
    }
    toast.innerHTML = `<span class="toast-lobster">⚡</span> <span>${message}</span>`;
    toast.classList.add("is-visible");
    clearTimeout(toast.__timer);
    toast.__timer = setTimeout(() => {
      toast.classList.remove("is-visible");
    }, 2200);

    if (window.CyberAudio && typeof window.CyberAudio.playSuccess === "function") {
      window.CyberAudio.playSuccess();
    }
  }

  function copyTextToClipboard(text, successMsg) {
    if (!text) return;
    navigator.clipboard.writeText(text).then(() => {
      showToast(successMsg || L("Copiado al portapapeles", "Copied to the clipboard"));
    }).catch(() => {
      // Fallback
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      showToast(successMsg || L("Copiado al portapapeles", "Copied to the clipboard"));
    });
  }

  // ==========================================================================
  // 1. Navegación de Pestañas (Tabs)
  // ==========================================================================
  function initLabTabs() {
    const tabBtns = document.querySelectorAll("[data-lab-tab]");
    const panels = document.querySelectorAll(".lab-tool-panel");

    tabBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetTab = btn.getAttribute("data-lab-tab");
        tabBtns.forEach((b) => b.classList.remove("is-active"));
        panels.forEach((p) => p.classList.remove("is-active"));

        btn.classList.add("is-active");
        const activePanel = document.getElementById(`lab-panel-${targetTab}`);
        if (activePanel) {
          activePanel.classList.add("is-active");
        }

        tabBtns.forEach((b) => b.setAttribute("aria-selected", b === btn ? "true" : "false"));
        if (history.replaceState) history.replaceState(null, "", `#${targetTab}`);
      });
    });

    // Flechas izquierda/derecha entre pestañas (patrón ARIA de tabs)
    tabBtns.forEach((btn, i) => {
      btn.addEventListener("keydown", (e) => {
        if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
        e.preventDefault();
        const next = tabBtns[(i + (e.key === "ArrowRight" ? 1 : -1) + tabBtns.length) % tabBtns.length];
        next.focus();
        next.click();
      });
    });

    // /lab#network, /lab#audio… abren directamente esa herramienta
    const fromHash = (location.hash || "").slice(1);
    const initial = fromHash && document.querySelector(`[data-lab-tab="${fromHash}"]`);
    if (initial) initial.click();
  }

  // ==========================================================================
  // 2. Micro-Herramienta 1: CriptoVault (WebCrypto RNG & Entropy)
  // ==========================================================================
  function initCryptoVault() {
    let currentMode = "password"; // password | token | wireguard
    let tokenFormat = "hex"; // hex | base64 | base64url | uuid

    const outputEl = document.getElementById("crypto-output-val");
    const entropyScoreEl = document.getElementById("crypto-entropy-score");
    const entropyVerdictEl = document.getElementById("crypto-entropy-verdict");
    const entropyBarEl = document.getElementById("crypto-entropy-bar");

    const lengthSlider = document.getElementById("crypto-len-slider");
    const lengthVal = document.getElementById("crypto-len-val");

    const chkLower = document.getElementById("crypto-chk-lower");
    const chkUpper = document.getElementById("crypto-chk-upper");
    const chkDigits = document.getElementById("crypto-chk-digits");
    const chkSymbols = document.getElementById("crypto-chk-symbols");
    const chkNoAmbiguous = document.getElementById("crypto-chk-noambiguous");

    const passwordControls = document.getElementById("crypto-password-controls");
    const tokenControls = document.getElementById("crypto-token-controls");

    // Submodos: Password vs Token vs WireGuard
    document.querySelectorAll(".crypto-mode-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".crypto-mode-btn").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        currentMode = btn.getAttribute("data-crypto-mode");

        if (currentMode === "password") {
          if (passwordControls) passwordControls.style.display = "grid";
          if (tokenControls) tokenControls.style.display = "none";
        } else if (currentMode === "token") {
          if (passwordControls) passwordControls.style.display = "none";
          if (tokenControls) tokenControls.style.display = "flex";
        } else if (currentMode === "wireguard") {
          if (passwordControls) passwordControls.style.display = "none";
          if (tokenControls) tokenControls.style.display = "none";
        }

        generateCrypto();
      });
    });

    // Formato de token
    document.querySelectorAll(".crypto-token-fmt-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".crypto-token-fmt-btn").forEach((b) => b.classList.remove("is-active"));
        btn.classList.add("is-active");
        tokenFormat = btn.getAttribute("data-token-fmt");
        generateCrypto();
      });
    });

    // Slider de longitud
    if (lengthSlider) {
      lengthSlider.addEventListener("input", () => {
        if (lengthVal) lengthVal.textContent = lengthSlider.value;
        generateCrypto();
      });
    }

    // Checkboxes
    [chkLower, chkUpper, chkDigits, chkSymbols, chkNoAmbiguous].forEach((chk) => {
      if (chk) chk.addEventListener("change", generateCrypto);
    });

    // Botones de acción
    document.getElementById("btn-crypto-regen")?.addEventListener("click", generateCrypto);
    document.getElementById("btn-crypto-copy")?.addEventListener("click", () => {
      if (outputEl) copyTextToClipboard(outputEl.textContent.trim(), L("Clave copiada al portapapeles", "Key copied to the clipboard"));
    });

    function generateCrypto() {
      if (!outputEl) return;

      if (currentMode === "password") {
        const len = parseInt(lengthSlider?.value || "24", 10);
        let charset = "";
        if (chkLower?.checked) charset += "abcdefghijklmnopqrstuvwxyz";
        if (chkUpper?.checked) charset += "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
        if (chkDigits?.checked) charset += "0123456789";
        if (chkSymbols?.checked) charset += "!@#$%^&*()_+~|}{[]:;?><,./-=";

        if (chkNoAmbiguous?.checked) {
          charset = charset.replace(/[0O1lI|]/g, "");
        }

        if (!charset) {
          charset = "abcdefghijklmnopqrstuvwxyz0123456789";
          if (chkLower) chkLower.checked = true;
        }

        const randomBytes = new Uint32Array(len);
        window.crypto.getRandomValues(randomBytes);

        let result = "";
        for (let i = 0; i < len; i++) {
          result += charset[randomBytes[i] % charset.length];
        }

        outputEl.textContent = result;

        // Entropía de Shannon H = L * log2(R)
        const entropy = len * (Math.log(charset.length) / Math.LN2);
        updateEntropyUI(entropy, len);

      } else if (currentMode === "token") {
        const randomBytes = new Uint8Array(32); // 256 bits
        window.crypto.getRandomValues(randomBytes);

        let result = "";
        if (tokenFormat === "hex") {
          result = Array.from(randomBytes).map((b) => b.toString(16).padStart(2, "0")).join("");
        } else if (tokenFormat === "base64") {
          let binary = "";
          for (let i = 0; i < randomBytes.byteLength; i++) {
            binary += String.fromCharCode(randomBytes[i]);
          }
          result = btoa(binary);
        } else if (tokenFormat === "base64url") {
          let binary = "";
          for (let i = 0; i < randomBytes.byteLength; i++) {
            binary += String.fromCharCode(randomBytes[i]);
          }
          result = btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
        } else if (tokenFormat === "uuid") {
          result = ([1e7] + -1e3 + -4e3 + -8e3 + -1e11).replace(/[018]/g, (c) =>
            (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16)
          );
        }

        outputEl.textContent = result;
        updateEntropyUI(tokenFormat === "uuid" ? 122 : 256, result.length);

      } else if (currentMode === "wireguard") {
        // Clave WireGuard estándar (32 bytes base64)
        const randomBytes = new Uint8Array(32);
        window.crypto.getRandomValues(randomBytes);
        let binary = "";
        for (let i = 0; i < 32; i++) {
          binary += String.fromCharCode(randomBytes[i]);
        }
        const wgKey = btoa(binary);
        outputEl.textContent = wgKey;
        updateEntropyUI(256, wgKey.length);
      }
    }

    function updateEntropyUI(bits, length) {
      const roundedBits = Math.round(bits * 10) / 10;
      if (entropyScoreEl) entropyScoreEl.textContent = L(`${roundedBits} bits de entropía`, `${roundedBits} bits of entropy`);

      let pct = Math.min(100, Math.round((bits / 128) * 100));
      let color = "var(--c-rose)";
      let verdict = L("Débil", "Weak");

      if (bits >= 120) {
        color = "var(--c-accent)";
        verdict = L("Muy fuerte", "Very strong");
      } else if (bits >= 80) {
        color = "var(--c-emerald)";
        verdict = L("Fuerte", "Strong");
      } else if (bits >= 60) {
        color = "var(--c-amber)";
        verdict = L("Aceptable", "Fair");
      }

      if (entropyBarEl) {
        entropyBarEl.style.width = `${pct}%`;
        entropyBarEl.style.backgroundColor = color;
      }
      if (entropyVerdictEl) {
        entropyVerdictEl.textContent = verdict;
        entropyVerdictEl.style.color = color;
      }
    }

    // Inicialización al arrancar
    generateCrypto();
  }

  // ==========================================================================
  // 3. Micro-Herramienta 2: NetPlanner (IPv4 CIDR & WireGuard)
  // ==========================================================================
  function initNetPlanner() {
    const inputEl = document.getElementById("net-cidr-input");
    const netAddrEl = document.getElementById("net-stat-network");
    const bcastAddrEl = document.getElementById("net-stat-bcast");
    const rangeAddrEl = document.getElementById("net-stat-range");
    const maskAddrEl = document.getElementById("net-stat-mask");
    const binMaskEl = document.getElementById("net-stat-binmask");
    const wildcardEl = document.getElementById("net-stat-wildcard");
    const totalHostsEl = document.getElementById("net-stat-hosts");
    const ipTypeEl = document.getElementById("net-stat-type");
    const wgSnippetEl = document.getElementById("net-wg-snippet");

    function intToIpv4(int) {
      return [(int >>> 24) & 255, (int >>> 16) & 255, (int >>> 8) & 255, int & 255].join(".");
    }

    function ipv4ToInt(ip) {
      return ip.split(".").reduce((acc, oct) => ((acc << 8) + parseInt(oct, 10)) >>> 0, 0);
    }

    function calculateSubnet() {
      if (!inputEl) return;
      const raw = inputEl.value.trim();
      const parts = raw.split("/");
      const ipStr = parts[0].trim();
      let cidr = parts[1] !== undefined ? parseInt(parts[1], 10) : 24;

      if (isNaN(cidr) || cidr < 0 || cidr > 32) cidr = 24;

      const ipRegex = /^(\d{1,3}\.){3}\d{1,3}$/;
      if (!ipRegex.test(ipStr)) {
        if (netAddrEl) netAddrEl.textContent = L("IP no válida", "Invalid IP");
        return;
      }

      const octets = ipStr.split(".").map(Number);
      if (octets.some((o) => o < 0 || o > 255)) {
        if (netAddrEl) netAddrEl.textContent = L("Octeto fuera de rango (0-255)", "Octet out of range (0-255)");
        return;
      }

      const ipInt = ipv4ToInt(ipStr);
      const maskInt = cidr === 0 ? 0 : ((0xffffffff << (32 - cidr)) >>> 0);
      const wildcardInt = (~maskInt) >>> 0;
      const networkInt = (ipInt & maskInt) >>> 0;
      const bcastInt = (networkInt | wildcardInt) >>> 0;

      const totalAddresses = Math.pow(2, 32 - cidr);
      let usableHosts = 0;
      let firstUsable = 0;
      let lastUsable = 0;

      if (cidr === 32) {
        usableHosts = 1;
        firstUsable = networkInt;
        lastUsable = networkInt;
      } else if (cidr === 31) {
        usableHosts = 2;
        firstUsable = networkInt;
        lastUsable = bcastInt;
      } else {
        usableHosts = Math.max(0, totalAddresses - 2);
        firstUsable = networkInt + 1;
        lastUsable = bcastInt - 1;
      }

      // Tipo de IP (RFC 1918)
      let typeStr = L("Pública / WAN", "Public / WAN");
      if (octets[0] === 10) typeStr = L("Privada RFC 1918 (clase A)", "Private RFC 1918 (class A)");
      else if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) typeStr = L("Privada RFC 1918 (clase B)", "Private RFC 1918 (class B)");
      else if (octets[0] === 192 && octets[1] === 168) typeStr = L("Privada RFC 1918 (clase C)", "Private RFC 1918 (class C)");
      else if (octets[0] === 127) typeStr = "Loopback (localhost)";
      else if (octets[0] === 100 && octets[1] >= 64 && octets[1] <= 127) typeStr = "Carrier-Grade NAT (CGNAT)";

      // Máscara binaria
      const binMaskStr = [(maskInt >>> 24) & 255, (maskInt >>> 16) & 255, (maskInt >>> 8) & 255, maskInt & 255]
        .map((o) => o.toString(2).padStart(8, "0"))
        .join(".");

      // Actualizar UI
      if (netAddrEl) netAddrEl.textContent = intToIpv4(networkInt);
      if (bcastAddrEl) bcastAddrEl.textContent = cidr >= 31 ? L("N/A (punto a punto)", "N/A (point-to-point)") : intToIpv4(bcastInt);
      if (rangeAddrEl) rangeAddrEl.textContent = `${intToIpv4(firstUsable)} — ${intToIpv4(lastUsable)}`;
      if (maskAddrEl) maskAddrEl.textContent = `${intToIpv4(maskInt)} (/${cidr})`;
      if (binMaskEl) binMaskEl.textContent = binMaskStr;
      if (wildcardEl) wildcardEl.textContent = intToIpv4(wildcardInt);
      if (totalHostsEl) totalHostsEl.textContent = L(`${usableHosts.toLocaleString("es-ES")} útiles (${totalAddresses.toLocaleString("es-ES")} IPs)`, `${usableHosts.toLocaleString("en-GB")} usable (${totalAddresses.toLocaleString("en-GB")} IPs)`);
      if (ipTypeEl) ipTypeEl.textContent = typeStr;

      // Generar plantilla WireGuard
      const clientIp = intToIpv4(networkInt + 2);
      const serverIp = intToIpv4(networkInt + 1);
      const wgConfig = `# Configuración WireGuard generada para /${cidr}
[Interface]
# IP interna de este cliente en la malla privada
Address = ${clientIp}/32
DNS = ${serverIp}

[Peer]
# Clave pública del servidor VPN de Davo
PublicKey = <SERVER_PUBLIC_KEY>
Endpoint = vps.davito.dev:51820
AllowedIPs = 0.0.0.0/0
PersistentKeepalive = 25`;

      if (wgSnippetEl) wgSnippetEl.textContent = wgConfig;
    }

    if (inputEl) {
      inputEl.addEventListener("input", calculateSubnet);
    }

    // Botones de presets rápidos
    document.querySelectorAll(".lab-net-preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = btn.getAttribute("data-preset");
        if (inputEl && preset) {
          inputEl.value = preset;
          calculateSubnet();
        }
      });
    });

    // Copiar plantilla WireGuard
    document.getElementById("btn-copy-wg-config")?.addEventListener("click", () => {
      if (wgSnippetEl) copyTextToClipboard(wgSnippetEl.textContent, L("Configuración de WireGuard copiada", "WireGuard config copied"));
    });

    calculateSubnet();
  }

  // ==========================================================================
  // 4. Micro-Herramienta 3: AudioProbe (Web Audio & ID3 Inspector)
  // ==========================================================================
  function initAudioProbe() {
    const dropzone = document.getElementById("audio-dropzone");
    const fileInput = document.getElementById("audio-file-input");
    const canvas = document.getElementById("audio-waveform-canvas");
    const playBtn = document.getElementById("audio-play-btn");
    const timeDisplay = document.getElementById("audio-time-display");

    const metaName = document.getElementById("audio-meta-name");
    const metaDuration = document.getElementById("audio-meta-duration");
    const metaSampleRate = document.getElementById("audio-meta-samplerate");
    const metaChannels = document.getElementById("audio-meta-channels");
    const metaSize = document.getElementById("audio-meta-size");
    const metaTags = document.getElementById("audio-meta-tags");

    let audioCtx = null;
    let currentBuffer = null;
    let sourceNode = null;
    let isPlaying = false;
    let startTime = 0;
    let pauseOffset = 0;
    let animFrame = null;

    function getAudioCtx() {
      if (!audioCtx) {
        const AudioClass = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AudioClass();
      }
      if (audioCtx.state === "suspended") {
        audioCtx.resume();
      }
      return audioCtx;
    }

    // Drag & Drop
    if (dropzone) {
      dropzone.addEventListener("click", () => fileInput?.click());
      dropzone.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          fileInput?.click();
        }
      });
      dropzone.addEventListener("dragover", (e) => {
        e.preventDefault();
        dropzone.classList.add("dragover");
      });
      dropzone.addEventListener("dragleave", () => {
        dropzone.classList.remove("dragover");
      });
      dropzone.addEventListener("drop", (e) => {
        e.preventDefault();
        dropzone.classList.remove("dragover");
        if (e.dataTransfer.files.length > 0) {
          processAudioFile(e.dataTransfer.files[0]);
        }
      });
    }

    if (fileInput) {
      fileInput.addEventListener("change", (e) => {
        if (e.target.files.length > 0) {
          processAudioFile(e.target.files[0]);
        }
      });
    }

    // Botón para generar demo procedural en memoria
    document.getElementById("btn-audio-demo")?.addEventListener("click", () => {
      generateProceduralDemo();
    });

    function processAudioFile(file) {
      stopPlayback();
      const ctx = getAudioCtx();

      if (metaName) metaName.textContent = file.name;
      if (metaSize) metaSize.textContent = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;

      // Analizar cabeceras ID3 si es MP3
      parseID3Quick(file);

      const reader = new FileReader();
      reader.onload = function (ev) {
        const arrayBuffer = ev.target.result;
        ctx.decodeAudioData(
          arrayBuffer,
          (buffer) => {
            currentBuffer = buffer;
            displayAudioMetadata(buffer);
            drawWaveform(buffer);
            showToast(L("Audio decodificado en local", "Audio decoded locally"));
          },
          (err) => {
            console.error("Error al decodificar audio:", err);
            showToast(L("No se ha podido decodificar ese formato de audio", "That audio format could not be decoded"));
          }
        );
      };
      reader.readAsArrayBuffer(file);
    }

    // Generador de demo sintético en memoria (C minor 9th synth + vinyl noise)
    function generateProceduralDemo() {
      stopPlayback();
      const ctx = getAudioCtx();
      const sampleRate = 44100;
      const duration = 3.5;
      const length = Math.floor(sampleRate * duration);
      const buffer = ctx.createBuffer(2, length, sampleRate);

      const left = buffer.getChannelData(0);
      const right = buffer.getChannelData(1);

      // Frecuencias acorde Cm9: C3 (130.81), G3 (196.00), Eb4 (311.13), Bb4 (466.16), D5 (587.33)
      const freqs = [130.81, 196.0, 311.13, 466.16, 587.33];

      for (let i = 0; i < length; i++) {
        const t = i / sampleRate;
        // Envolvente suave Attack-Decay
        const env = Math.min(1, t * 4) * Math.exp(-t * 0.45);
        let sampleL = 0;
        let sampleR = 0;

        freqs.forEach((f, idx) => {
          const osc = Math.sin(2 * Math.PI * f * t) * (0.15 / (idx + 1));
          // Stereo panning suave
          sampleL += osc * (idx % 2 === 0 ? 0.9 : 0.4);
          sampleR += osc * (idx % 2 === 0 ? 0.4 : 0.9);
        });

        // Toque sutil de ruido rosa / vinilo
        const noise = (Math.random() * 2 - 1) * 0.008;

        left[i] = (sampleL + noise) * env;
        right[i] = (sampleR + noise) * env;
      }

      currentBuffer = buffer;
      if (metaName) metaName.textContent = "davusic_procedural_chord_cm9.wav";
      if (metaSize) metaSize.textContent = "616 KB (generado al vuelo)";
      if (metaTags) metaTags.textContent = L("Acorde de ejemplo generado con Web Audio", "Sample chord generated with Web Audio");

      displayAudioMetadata(buffer);
      drawWaveform(buffer);
      showToast(L("Sonido de ejemplo generado en memoria", "Sample sound generated in memory"));
    }

    function parseID3Quick(file) {
      if (!metaTags) return;
      metaTags.textContent = L("Analizando ID3…", "Reading ID3…");

      const slice = file.slice(0, 1024 * 128); // Primeros 128 KB
      const reader = new FileReader();
      reader.onload = function (e) {
        const bytes = new Uint8Array(e.target.result);
        // Comprobar "ID3"
        if (bytes[0] === 0x49 && bytes[1] === 0x44 && bytes[2] === 0x33) {
          const version = `v2.${bytes[3]}`;
          metaTags.textContent = L(`ID3${version} detectado (metadatos incrustados)`, `ID3${version} found (embedded metadata)`);
        } else {
          metaTags.textContent = L("Sin ID3v2 (audio en bruto, WAV u OGG)", "No ID3v2 (raw audio, WAV or OGG)");
        }
      };
      reader.readAsArrayBuffer(slice);
    }

    function displayAudioMetadata(buffer) {
      const dur = buffer.duration;
      const mins = Math.floor(dur / 60);
      const secs = (dur % 60).toFixed(2);
      if (metaDuration) metaDuration.textContent = `${mins}:${secs.padStart(5, "0")}`;
      if (metaSampleRate) metaSampleRate.textContent = `${buffer.sampleRate.toLocaleString()} Hz`;
      if (metaChannels) metaChannels.textContent = buffer.numberOfChannels === 1 ? L("Mono (1 canal)", "Mono (1 channel)") : L("Estéreo (2 canales)", "Stereo (2 channels)");
    }

    // Renderizado Canvas 2D de forma de onda
    function drawWaveform(buffer, progress = 0) {
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      const width = canvas.width = canvas.parentElement.clientWidth || 800;
      const height = canvas.height = 90;

      ctx.fillStyle = "#09090c";
      ctx.fillRect(0, 0, width, height);

      const data = buffer.getChannelData(0);
      const step = Math.ceil(data.length / width);
      const amp = height / 2;

      // Línea central tenue
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, amp);
      ctx.lineTo(width, amp);
      ctx.stroke();

      // Gradiente ciber
      const grad = ctx.createLinearGradient(0, 0, width, 0);
      grad.addColorStop(0, "#ff6b4a");
      grad.addColorStop(0.5, "#00d2ff");
      grad.addColorStop(1, "#57f287");

      ctx.fillStyle = grad;

      for (let i = 0; i < width; i++) {
        let min = 1.0;
        let max = -1.0;
        for (let j = 0; j < step; j++) {
          const datum = data[i * step + j];
          if (datum < min) min = datum;
          if (datum > max) max = datum;
        }

        const barHeight = Math.max(2, (max - min) * amp * 0.9);
        const y = amp - barHeight / 2;

        if (i / width <= progress) {
          ctx.fillStyle = "#ffffff";
        } else {
          ctx.fillStyle = grad;
        }
        ctx.fillRect(i, y, 1.5, barHeight);
      }

      // Cursor de reproducción
      if (progress > 0) {
        const cursorX = progress * width;
        ctx.strokeStyle = "var(--c-accent, #ff6b4a)";
        ctx.lineWidth = 2;
        ctx.shadowColor = "#ff6b4a";
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(cursorX, 0);
        ctx.lineTo(cursorX, height);
        ctx.stroke();
        ctx.shadowBlur = 0;
      }
    }

    // Reproducción interactiva
    if (playBtn) {
      playBtn.addEventListener("click", () => {
        if (!currentBuffer) {
          generateProceduralDemo();
          setTimeout(startPlayback, 100);
          return;
        }

        if (isPlaying) {
          pausePlayback();
        } else {
          startPlayback();
        }
      });
    }

    function startPlayback() {
      if (!currentBuffer) return;
      const ctx = getAudioCtx();

      sourceNode = ctx.createBufferSource();
      sourceNode.buffer = currentBuffer;
      sourceNode.connect(ctx.destination);

      sourceNode.onended = () => {
        isPlaying = false;
        pauseOffset = 0;
        updatePlayBtnUI();
        drawWaveform(currentBuffer, 0);
        cancelAnimationFrame(animFrame);
      };

      startTime = ctx.currentTime - pauseOffset;
      sourceNode.start(0, pauseOffset);
      isPlaying = true;
      updatePlayBtnUI();
      trackProgress();
    }

    function pausePlayback() {
      if (!isPlaying || !sourceNode) return;
      const ctx = getAudioCtx();
      pauseOffset = ctx.currentTime - startTime;
      if (pauseOffset >= currentBuffer.duration) pauseOffset = 0;
      sourceNode.stop();
      sourceNode.disconnect();
      isPlaying = false;
      updatePlayBtnUI();
      cancelAnimationFrame(animFrame);
    }

    function stopPlayback() {
      if (sourceNode) {
        try {
          sourceNode.stop();
          sourceNode.disconnect();
        } catch (e) {}
      }
      isPlaying = false;
      pauseOffset = 0;
      updatePlayBtnUI();
      cancelAnimationFrame(animFrame);
    }

    function updatePlayBtnUI() {
      if (!playBtn) return;
      if (isPlaying) {
        playBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4" width="4" height="16"></rect><rect x="14" y="4" width="4" height="16"></rect></svg>`;
      } else {
        playBtn.innerHTML = `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`;
      }
    }

    function trackProgress() {
      if (!isPlaying || !currentBuffer) return;
      const ctx = getAudioCtx();
      const currentSec = ctx.currentTime - startTime;
      const progress = Math.min(1, currentSec / currentBuffer.duration);

      const mins = Math.floor(currentSec / 60);
      const secs = (currentSec % 60).toFixed(1);
      if (timeDisplay) timeDisplay.textContent = `${mins}:${secs.padStart(4, "0")}`;

      drawWaveform(currentBuffer, progress);

      if (progress < 1) {
        animFrame = requestAnimationFrame(trackProgress);
      }
    }
  }

  // ==========================================================================
  // 5. Micro-Herramienta 4: HashMatrix (WebCrypto Digests en Vivo)
  // ==========================================================================
  function initHashMatrix() {
    const textarea = document.getElementById("hash-input-text");
    const sha256El = document.getElementById("hash-val-sha256");
    const sha512El = document.getElementById("hash-val-sha512");
    const sha1El = document.getElementById("hash-val-sha1");
    const base64El = document.getElementById("hash-val-base64");
    const hexDumpEl = document.getElementById("hash-val-hexdump");

    async function computeHashes() {
      if (!textarea) return;
      const text = textarea.value;
      if (!text) {
        if (sha256El) sha256El.textContent = "—";
        if (sha512El) sha512El.textContent = "—";
        if (sha1El) sha1El.textContent = "—";
        if (base64El) base64El.textContent = "—";
        if (hexDumpEl) hexDumpEl.textContent = "—";
        return;
      }

      const encoder = new TextEncoder();
      const data = encoder.encode(text);

      // SHA-256
      const buf256 = await crypto.subtle.digest("SHA-256", data);
      const hex256 = Array.from(new Uint8Array(buf256)).map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha256El) sha256El.textContent = hex256;

      // SHA-512
      const buf512 = await crypto.subtle.digest("SHA-512", data);
      const hex512 = Array.from(new Uint8Array(buf512)).map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha512El) sha512El.textContent = hex512;

      // SHA-1
      const buf1 = await crypto.subtle.digest("SHA-1", data);
      const hex1 = Array.from(new Uint8Array(buf1)).map((b) => b.toString(16).padStart(2, "0")).join("");
      if (sha1El) sha1El.textContent = hex1;

      // Base64
      try {
        let binary = "";
        for (let i = 0; i < data.byteLength; i++) {
          binary += String.fromCharCode(data[i]);
        }
        if (base64El) base64El.textContent = btoa(binary);
      } catch (e) {
        if (base64El) base64El.textContent = L("Error al codificar en Base64", "Base64 encoding failed");
      }

      // Hex Dump
      const hexDump = Array.from(data).map((b) => b.toString(16).padStart(2, "0")).join(" ");
      if (hexDumpEl) hexDumpEl.textContent = hexDump.slice(0, 120) + (hexDump.length > 120 ? "..." : "");
    }

    if (textarea) {
      textarea.addEventListener("input", computeHashes);
    }

    // Botones de copiado de cada hash
    document.querySelectorAll(".btn-copy-hash").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetId = btn.getAttribute("data-hash-target");
        const el = document.getElementById(targetId);
        if (el && el.textContent !== "—") {
          const isHash = targetId.indexOf("hash-") === 0;
          copyTextToClipboard(el.textContent, isHash ? L("Hash copiado al portapapeles", "Hash copied to the clipboard") : undefined);
        }
      });
    });

    computeHashes();
  }

  // ==========================================================================
  // 5. Inspector de JWT: decodifica en local y comprueba firmas HMAC con WebCrypto
  // ==========================================================================
  function initJwtInspector() {
    const input = document.getElementById("jwt-input");
    if (!input) return;
    const colored = document.getElementById("jwt-colored");
    const status = document.getElementById("jwt-status");
    const headerOut = document.getElementById("jwt-header-out");
    const payloadOut = document.getElementById("jwt-payload-out");
    const claimsBox = document.getElementById("jwt-claims");
    const secretInput = document.getElementById("jwt-secret");
    const verifyOut = document.getElementById("jwt-verify-result");
    const sampleBtn = document.getElementById("btn-jwt-sample");
    const HMAC = { HS256: "SHA-256", HS384: "SHA-384", HS512: "SHA-512" };
    const SAMPLE_SECRET = "davito.dev";
    const enc = new TextEncoder();
    let current = null; // { header, payload, parts }
    let verifySeq = 0;

    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;" }[c]));

    function b64urlToBytes(str) {
      if (!/^[A-Za-z0-9_-]*$/.test(str)) throw new Error("base64url");
      let b64 = str.replace(/-/g, "+").replace(/_/g, "/");
      while (b64.length % 4) b64 += "=";
      return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
    }

    function bytesToB64url(bytes) {
      let bin = "";
      bytes.forEach((b) => (bin += String.fromCharCode(b)));
      return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
    }

    function decodeJson(part, label) {
      let text;
      try {
        text = new TextDecoder("utf-8", { fatal: true }).decode(b64urlToBytes(part));
      } catch (e) {
        throw new Error(L(`La parte «${label}» no es base64url válido.`, `The “${label}” part isn't valid base64url.`));
      }
      try {
        return JSON.parse(text);
      } catch (e) {
        throw new Error(L(`La parte «${label}» no es un JSON válido.`, `The “${label}” part isn't valid JSON.`));
      }
    }

    function fmtDate(sec) {
      return new Intl.DateTimeFormat(L("es-ES", "en-GB"), { dateStyle: "medium", timeStyle: "medium" }).format(new Date(sec * 1000));
    }

    function fmtRel(sec) {
      const diff = sec - Date.now() / 1000;
      const units = [["year", 31536000], ["month", 2592000], ["day", 86400], ["hour", 3600], ["minute", 60], ["second", 1]];
      const [unit, size] = units.find(([, s]) => Math.abs(diff) >= s) || units[units.length - 1];
      return new Intl.RelativeTimeFormat(L("es", "en"), { numeric: "auto" }).format(Math.round(diff / size), unit);
    }

    function setState(el, state, text) {
      el.textContent = text || "";
      if (state && text) el.setAttribute("data-state", state);
      else el.removeAttribute("data-state");
    }

    function card(label, value, sub, tone) {
      return `<div class="lab-net-stat-card"><span class="lab-net-stat-label">${esc(label)}</span>` +
        `<span class="lab-net-stat-val${tone ? " " + tone : ""}">${esc(value)}</span>` +
        (sub ? `<span class="lab-net-stat-sub">${esc(sub)}</span>` : "") + "</div>";
    }

    function clear() {
      current = null;
      colored.innerHTML = "";
      headerOut.textContent = "—";
      payloadOut.textContent = "—";
      claimsBox.innerHTML = "";
    }

    function render() {
      clear();
      const raw = input.value.trim().replace(/^Bearer\s+/i, "");
      if (!raw) {
        setState(status, null, "");
        verify();
        return;
      }
      const parts = raw.split(".");
      if (parts.length !== 3) {
        setState(status, "bad", parts.length === 5
          ? L("Parece un JWE (cifrado, cinco partes): sin la clave no se puede leer su contenido.", "This looks like a JWE (encrypted, five parts): its content can't be read without the key.")
          : L("Un JWT tiene tres partes separadas por puntos: cabecera.payload.firma.", "A JWT has three parts separated by dots: header.payload.signature."));
        verify();
        return;
      }
      let header, payload;
      try {
        header = decodeJson(parts[0], "header");
        payload = decodeJson(parts[1], "payload");
      } catch (e) {
        setState(status, "bad", e.message);
        verify();
        return;
      }
      current = { header, payload, parts };

      colored.innerHTML = `<span class="jwt-seg is-header">${esc(parts[0])}</span><span class="jwt-dot">.</span>` +
        `<span class="jwt-seg is-payload">${esc(parts[1])}</span><span class="jwt-dot">.</span>` +
        `<span class="jwt-seg is-signature">${esc(parts[2])}</span>`;
      headerOut.textContent = JSON.stringify(header, null, 2);
      payloadOut.textContent = JSON.stringify(payload, null, 2);

      const claims = payload && typeof payload === "object" && !Array.isArray(payload) ? payload : {};
      const now = Date.now() / 1000;
      const isTime = (v) => typeof v === "number" && isFinite(v);
      let html = card(L("algoritmo", "algorithm"), header.alg || "—", header.typ ? `typ: ${header.typ}` : "", header.alg === "none" ? "" : "accent");
      const text = {
        iss: L("emisor (iss)", "issuer (iss)"),
        sub: L("sujeto (sub)", "subject (sub)"),
        aud: L("audiencia (aud)", "audience (aud)"),
        jti: L("id del token (jti)", "token id (jti)")
      };
      ["iss", "sub", "aud", "jti"].forEach((k) => {
        if (claims[k] !== undefined) html += card(text[k], Array.isArray(claims[k]) ? claims[k].join(", ") : String(claims[k]));
      });
      if (isTime(claims.iat)) html += card(L("emitido (iat)", "issued (iat)"), fmtDate(claims.iat), fmtRel(claims.iat));
      if (isTime(claims.nbf)) html += card(L("válido desde (nbf)", "not before (nbf)"), fmtDate(claims.nbf), fmtRel(claims.nbf), claims.nbf > now ? "" : "emerald");
      if (isTime(claims.exp)) html += card(L("caduca (exp)", "expires (exp)"), fmtDate(claims.exp), fmtRel(claims.exp), claims.exp > now ? "emerald" : "");
      claimsBox.innerHTML = html;

      if (String(header.alg).toLowerCase() === "none") {
        setState(status, "bad", L("alg: none. El token no va firmado: un servidor nunca debería aceptarlo.", "alg: none. The token isn't signed: a server should never accept it."));
      } else if (isTime(claims.exp) && claims.exp <= now) {
        setState(status, "bad", L(`Caducado: venció ${fmtRel(claims.exp)}.`, `Expired ${fmtRel(claims.exp)}.`));
      } else if (isTime(claims.nbf) && claims.nbf > now) {
        setState(status, "warn", L(`Todavía no es válido: empieza a valer ${fmtRel(claims.nbf)}.`, `Not valid yet: it starts being valid ${fmtRel(claims.nbf)}.`));
      } else if (!isTime(claims.exp)) {
        setState(status, "warn", L("No tiene «exp», así que no caduca nunca. Mejor que los tokens duren poco.", "It has no “exp”, so it never expires. Short-lived tokens are safer."));
      } else {
        setState(status, "ok", L(`Vigente: caduca ${fmtRel(claims.exp)}. Las fechas no dicen nada de la firma.`, `Valid: it expires ${fmtRel(claims.exp)}. Dates say nothing about the signature.`));
      }
      verify();
    }

    async function verify() {
      const seq = ++verifySeq;
      const secret = secretInput ? secretInput.value : "";
      if (!current || !secret) {
        setState(verifyOut, null, "");
        return;
      }
      const alg = current.header.alg;
      if (!HMAC[alg]) {
        setState(verifyOut, "warn", L(`Aquí solo se comprueban firmas HMAC (HS256, HS384, HS512). ${alg || "Este token"} necesita la clave pública del emisor.`, `Only HMAC signatures (HS256, HS384, HS512) can be checked here. ${alg || "This token"} needs the issuer's public key.`));
        return;
      }
      try {
        const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: HMAC[alg] }, false, ["verify"]);
        const ok = await crypto.subtle.verify("HMAC", key, b64urlToBytes(current.parts[2]), enc.encode(`${current.parts[0]}.${current.parts[1]}`));
        if (seq !== verifySeq) return;
        setState(verifyOut, ok ? "ok" : "bad", ok
          ? L(`Firma ${alg} válida con este secreto.`, `Valid ${alg} signature for this secret.`)
          : L("La firma no coincide con este secreto.", "The signature doesn't match this secret."));
      } catch (e) {
        if (seq === verifySeq) setState(verifyOut, "bad", L("No se ha podido comprobar la firma.", "The signature couldn't be checked."));
      }
    }

    // Token de ejemplo firmado en el momento (HS256, válido una hora)
    async function makeSample() {
      const now = Math.floor(Date.now() / 1000);
      const header = { alg: "HS256", typ: "JWT" };
      const payload = { iss: "https://davito.dev", sub: L("invitado", "guest"), name: L("Visitante del laboratorio", "Lab visitor"), scope: "lab:read", iat: now, exp: now + 3600 };
      const h = bytesToB64url(enc.encode(JSON.stringify(header)));
      const p = bytesToB64url(enc.encode(JSON.stringify(payload)));
      try {
        const key = await crypto.subtle.importKey("raw", enc.encode(SAMPLE_SECRET), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
        const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, enc.encode(`${h}.${p}`)));
        input.value = `${h}.${p}.${bytesToB64url(sig)}`;
        if (secretInput) secretInput.value = SAMPLE_SECRET;
      } catch (e) {
        input.value = `${h}.${p}.`;
      }
      render();
    }

    input.addEventListener("input", render);
    if (secretInput) secretInput.addEventListener("input", verify);
    if (sampleBtn) sampleBtn.addEventListener("click", makeSample);
    if (!input.value.trim()) makeSample();
    else render();
  }

  // ==========================================================================
  // 6. Explicador de cron: cinco campos (o @daily…), en palabras y con las
  //    próximas ejecuciones calculadas en la zona horaria del navegador
  // ==========================================================================
  function initCronExplainer() {
    const input = document.getElementById("cron-input");
    if (!input) return;
    const humanEl = document.getElementById("cron-human");
    const nextEl = document.getElementById("cron-next");
    const tzEl = document.getElementById("cron-tz");
    const fieldEls = [0, 1, 2, 3, 4].map((i) => document.getElementById(`cron-f-${i}`));

    const MONTHS = {
      es: ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"],
      en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
    };
    const DAYS = {
      es: ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"],
      en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
    };
    const FIELDS = [
      { min: 0, max: 59 },
      { min: 0, max: 23 },
      { min: 1, max: 31 },
      { min: 1, max: 12, names: ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"], base: 1 },
      { min: 0, max: 7, names: ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"], base: 0 } // 0 y 7 = domingo
    ];
    const MACROS = {
      "@yearly": "0 0 1 1 *", "@annually": "0 0 1 1 *", "@monthly": "0 0 1 * *",
      "@weekly": "0 0 * * 0", "@daily": "0 0 * * *", "@midnight": "0 0 * * *", "@hourly": "0 * * * *"
    };

    const lng = () => L("es", "en");
    const pad = (n) => String(n).padStart(2, "0");
    const hhmm = (h, m) => `${pad(h)}:${pad(m)}`;
    const sorted = (set) => [...set].sort((a, b) => a - b);
    const fieldName = (i) => L(["el minuto", "la hora", "el día del mes", "el mes", "el día de la semana"], ["minute", "hour", "day of month", "month", "day of week"])[i];
    const joinList = (arr) => (arr.length <= 1 ? arr.join("") : `${arr.slice(0, -1).join(", ")}${L(" y ", " and ")}${arr[arr.length - 1]}`);
    const isArith = (arr) => arr.length >= 2 && arr.every((v, k) => k === 0 || v - arr[k - 1] === arr[1] - arr[0]);

    function parseField(text, i) {
      const f = FIELDS[i];
      const label = fieldName(i);
      const top = i === 4 ? 6 : f.max;
      const toNum = (tok) => {
        const up = tok.toUpperCase();
        if (f.names && f.names.includes(up)) return f.names.indexOf(up) + f.base;
        if (!/^\d+$/.test(tok)) throw new Error(L(`«${tok}» no es un valor válido para ${label}.`, `“${tok}” isn't a valid ${label}.`));
        const n = parseInt(tok, 10);
        if (n < f.min || n > f.max) throw new Error(L(`${n} está fuera de rango para ${label} (${f.min}–${f.max}).`, `${n} is out of range for ${label} (${f.min}–${f.max}).`));
        return n;
      };
      const items = [];
      const set = new Set();
      for (const part of text.split(",")) {
        const pieces = part.split("/");
        if (!part || pieces.length > 2) throw new Error(L(`No entiendo «${text}» en ${label}.`, `I can't read “${text}” as a ${label}.`));
        let step = 1;
        if (pieces.length === 2) {
          if (!/^\d+$/.test(pieces[1]) || +pieces[1] === 0) throw new Error(L(`Paso no válido en ${label}: «/${pieces[1]}».`, `Invalid step for ${label}: “/${pieces[1]}”.`));
          step = +pieces[1];
        }
        let lo, hi, kind;
        if (pieces[0] === "*") {
          [lo, hi, kind] = [f.min, top, "all"];
        } else if (pieces[0].includes("-")) {
          const ends = pieces[0].split("-");
          if (ends.length !== 2) throw new Error(L(`Rango no válido en ${label}: «${pieces[0]}».`, `Invalid range for ${label}: “${pieces[0]}”.`));
          [lo, hi, kind] = [toNum(ends[0]), toNum(ends[1]), "range"];
          if (lo > hi) throw new Error(L(`El rango «${pieces[0]}» de ${label} va al revés.`, `The ${label} range “${pieces[0]}” is backwards.`));
        } else {
          lo = toNum(pieces[0]);
          [hi, kind] = pieces.length === 2 ? [top, "from"] : [lo, "value"];
        }
        for (let v = lo; v <= hi; v += step) set.add(i === 4 && v === 7 ? 0 : v);
        items.push({ kind, lo, hi, step });
      }
      // Como Vixie cron: un campo de día que empieza por "*" no restringe para la regla del «o»
      return { text, items, set, star: text === "*", starLike: text.startsWith("*") };
    }

    function parse(expr) {
      const clean = expr.trim().replace(/\s+/g, " ");
      if (!clean) throw new Error(L("Escribe una expresión, por ejemplo «30 4 * * *».", "Type an expression, for example “30 4 * * *”."));
      if (clean.toLowerCase() === "@reboot") return { reboot: true };
      const resolved = MACROS[clean.toLowerCase()] || clean;
      if (resolved.startsWith("@")) throw new Error(L(`No conozco la macro «${clean}».`, `Unknown macro “${clean}”.`));
      const parts = resolved.split(" ");
      if (parts.length !== 5) {
        throw new Error(parts.length === 6 || parts.length === 7
          ? L(`Tiene ${parts.length} campos. El cron clásico usa cinco (minuto hora día mes día-de-la-semana); los segundos o el año son de Quartz y similares.`, `It has ${parts.length} fields. Classic cron uses five (minute hour day month weekday); seconds or a year belong to Quartz and friends.`)
          : L(`Tiene ${parts.length} campos y necesita cinco: minuto hora día mes día-de-la-semana.`, `It has ${parts.length} fields and needs five: minute hour day month weekday.`));
      }
      return { fields: parts.map(parseField), resolved };
    }

    function nameOf(i, v) {
      if (i === 3) return MONTHS[lng()][v - 1];
      if (i === 4) return DAYS[lng()][v % 7];
      return String(v);
    }

    // Texto de cada tarjeta: "cada 5", "de lunes a viernes", "1 y 15"…
    function describeField(i, f) {
      if (f.star) return L("cualquiera", "any");
      return joinList(f.items.map((it) => {
        const lo = nameOf(i, it.lo);
        const hi = nameOf(i, it.hi);
        if (it.kind === "value") return lo;
        if (it.kind === "all") return L(`cada ${it.step}`, `every ${it.step}`);
        if (it.kind === "from") return L(`cada ${it.step} desde ${lo}`, `every ${it.step} from ${lo}`);
        const range = L(`de ${lo} a ${hi}`, `${lo} to ${hi}`);
        return it.step > 1 ? L(`cada ${it.step}, ${range}`, `every ${it.step}, ${range}`) : range;
      }));
    }

    function timePhrase(mi, ho) {
      const mins = sorted(mi.set);
      const hrs = sorted(ho.set);
      const everyMin = mi.items.length === 1 && mi.items[0].kind === "all" && mi.items[0].step > 1 ? mi.items[0].step : 0;
      const hoursWindow = () => {
        if (ho.star) return "";
        if (hrs.every((v, k) => k === 0 || v === hrs[k - 1] + 1)) {
          return hrs.length === 1
            ? L(`, entre las ${hhmm(hrs[0], 0)} y las ${hhmm(hrs[0], 59)}`, `, between ${hhmm(hrs[0], 0)} and ${hhmm(hrs[0], 59)}`)
            : L(`, entre las ${hhmm(hrs[0], 0)} y las ${hhmm(hrs[hrs.length - 1], 59)}`, `, between ${hhmm(hrs[0], 0)} and ${hhmm(hrs[hrs.length - 1], 59)}`);
        }
        const few = hrs.length > 4 ? `${hrs.slice(0, 3).join(", ")}…` : joinList(hrs.map(String));
        return L(`, solo en las horas ${few}`, `, only during hours ${few}`);
      };

      if (mi.star) return L("cada minuto", "every minute") + hoursWindow();
      if (everyMin) {
        return (60 % everyMin === 0
          ? L(`cada ${everyMin} minutos`, `every ${everyMin} minutes`)
          : L(`en los minutos múltiplos de ${everyMin} de cada hora`, `at every minute divisible by ${everyMin}`)) + hoursWindow();
      }
      if (mins.length * hrs.length <= 6) {
        const times = [];
        hrs.forEach((h) => mins.forEach((m) => times.push(hhmm(h, m))));
        return L(`a las ${joinList(times)}`, `at ${joinList(times)}`);
      }
      if (mins.length === 1) {
        const m = mins[0];
        if (ho.star) return m === 0 ? L("cada hora en punto", "every hour, on the hour") : L(`en el minuto ${m} de cada hora`, `at minute ${m} past every hour`);
        if (isArith(hrs)) {
          const d = hrs[1] - hrs[0];
          const every = d === 1 ? L("cada hora", "every hour") : L(`cada ${d} horas`, `every ${d} hours`);
          return L(`${every}, de ${hhmm(hrs[0], m)} a ${hhmm(hrs[hrs.length - 1], m)}`, `${every}, from ${hhmm(hrs[0], m)} to ${hhmm(hrs[hrs.length - 1], m)}`);
        }
      }
      if (ho.star) return L(`en los minutos ${describeField(0, mi)} de cada hora`, `at minutes ${describeField(0, mi)} past every hour`);
      return L(`en los minutos ${describeField(0, mi)}`, `at minutes ${describeField(0, mi)}`) + hoursWindow();
    }

    function dowPhrase(dow) {
      const days = sorted(dow.set).sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7)); // lunes primero
      const key = days.join(",");
      if (key === "1,2,3,4,5") return L("de lunes a viernes", "Monday to Friday");
      if (key === "6,0") return L("los fines de semana", "on weekends");
      const plural = (d) => L(d === 6 ? "sábados" : d === 0 ? "domingos" : DAYS.es[d], `${DAYS.en[d]}s`);
      const idx = days.map((d) => (d + 6) % 7);
      if (days.length >= 3 && idx.every((v, k) => k === 0 || v === idx[k - 1] + 1)) {
        return L(`de ${DAYS.es[days[0]]} a ${DAYS.es[days[days.length - 1]]}`, `${DAYS.en[days[0]]} to ${DAYS.en[days[days.length - 1]]}`);
      }
      return L(`los ${joinList(days.map(plural))}`, `on ${joinList(days.map(plural))}`);
    }

    function domPhrase(dom) {
      const days = sorted(dom.set);
      if (dom.items.length === 1 && dom.items[0].kind === "range" && dom.items[0].step === 1) {
        return L(`del día ${days[0]} al ${days[days.length - 1]}`, `from day ${days[0]} to ${days[days.length - 1]}`);
      }
      if (dom.items.length === 1 && dom.items[0].kind === "all") {
        const s = dom.items[0].step;
        return L(`cada ${s} días (${days.slice(0, 3).join(", ")}…)`, `every ${s} days (${days.slice(0, 3).join(", ")}…)`);
      }
      if (days.length === 1) return L(`el día ${days[0]}`, `on day ${days[0]}`);
      if (days.length <= 6) return L(`los días ${joinList(days.map(String))}`, `on days ${joinList(days.map(String))}`);
      return L(`los días ${describeField(2, dom)}`, `on days ${describeField(2, dom)}`);
    }

    function dayPhrase(dom, mo, dow) {
      const months = mo.set.size === 12 ? null : joinList(sorted(mo.set).map((v) => MONTHS[lng()][v - 1]));
      const domAll = dom.set.size === 31;
      const dowAll = dow.set.size === 7;
      let days;
      let byDom = false;
      if (domAll && dowAll) {
        return months ? L(`todos los días de ${months}`, `every day in ${months}`) : L("todos los días", "every day");
      }
      if (!domAll && !dowAll) {
        // Los dos restringidos: cron los une con «o», salvo que uno empiece por "*"
        days = dom.starLike || dow.starLike
          ? L(`${domPhrase(dom)}, solo si cae ${dowPhrase(dow)}`, `${domPhrase(dom)}, only ${dowPhrase(dow)}`)
          : L(`${domPhrase(dom)} o ${dowPhrase(dow)}`, `${domPhrase(dom)} or ${dowPhrase(dow)}`);
      } else if (!domAll) {
        days = domPhrase(dom);
        byDom = true;
      } else {
        days = dowPhrase(dow);
      }
      if (months) return byDom ? L(`${days} de ${months}`, `${days} of ${months}`) : L(`${days} de ${months}`, `${days} in ${months}`);
      return byDom ? L(`${days} de cada mes`, `${days} of every month`) : days;
    }

    function dayMatches(f, date) {
      const okDom = f[2].set.has(date.getDate());
      const okDow = f[4].set.has(date.getDay());
      return f[2].starLike || f[4].starLike ? okDom && okDow : okDom || okDow;
    }

    function nextRuns(f, count) {
      const out = [];
      const from = new Date();
      from.setSeconds(0, 0);
      from.setMinutes(from.getMinutes() + 1);
      const day = new Date(from.getFullYear(), from.getMonth(), from.getDate());
      const limit = new Date(day);
      limit.setFullYear(limit.getFullYear() + 5);
      const hours = sorted(f[1].set);
      const minutes = sorted(f[0].set);
      while (out.length < count && day <= limit) {
        if (f[3].set.has(day.getMonth() + 1) && dayMatches(f, day)) {
          for (const h of hours) {
            for (const m of minutes) {
              const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m);
              if (t.getHours() !== h || t < from) continue; // la hora no existe ese día (cambio de hora) o ya pasó
              out.push(t);
              if (out.length >= count) return out;
            }
          }
        }
        day.setDate(day.getDate() + 1);
      }
      return out;
    }

    function render() {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "";
      if (tzEl) tzEl.textContent = tz ? `· ${tz}` : "";
      let parsed;
      try {
        parsed = parse(input.value);
      } catch (e) {
        humanEl.textContent = e.message;
        humanEl.setAttribute("data-state", "error");
        fieldEls.forEach((el) => el && (el.textContent = "—"));
        nextEl.textContent = "—";
        return;
      }
      humanEl.removeAttribute("data-state");
      if (parsed.reboot) {
        humanEl.textContent = L("Una sola vez, cada vez que arranca el sistema (o el demonio de cron).", "Once, every time the system (or the cron daemon) starts.");
        fieldEls.forEach((el) => el && (el.textContent = "—"));
        nextEl.textContent = L("Depende de cuándo se reinicie la máquina.", "It depends on when the machine reboots.");
        return;
      }
      const f = parsed.fields;
      const sentence = `${timePhrase(f[0], f[1])}, ${dayPhrase(f[2], f[3], f[4])}.`;
      const macro = parsed.resolved !== input.value.trim() ? ` (${parsed.resolved})` : "";
      humanEl.textContent = sentence.charAt(0).toUpperCase() + sentence.slice(1) + macro;
      f.forEach((field, i) => fieldEls[i] && (fieldEls[i].textContent = describeField(i, field)));

      const runs = nextRuns(f, 6);
      if (!runs.length) {
        nextEl.textContent = L("No se ejecuta en los próximos cinco años: esa fecha no existe (¿un 30 de febrero?).", "It doesn't run in the next five years: that date doesn't exist (a 30 February?).");
        return;
      }
      const fmt = new Intl.DateTimeFormat(L("es-ES", "en-GB"), { weekday: "short", day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
      const rel = new Intl.RelativeTimeFormat(L("es", "en"), { numeric: "auto" });
      const relText = (t) => {
        const mins = Math.round((t - Date.now()) / 60000);
        if (Math.abs(mins) < 60) return rel.format(mins, "minute");
        if (Math.abs(mins) < 2880) return rel.format(Math.round(mins / 60), "hour");
        return rel.format(Math.round(mins / 1440), "day");
      };
      nextEl.textContent = runs.map((t) => `${fmt.format(t)}   ${relText(t)}`).join("\n");
    }

    input.addEventListener("input", render);
    document.querySelectorAll(".lab-cron-preset-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        input.value = btn.getAttribute("data-preset");
        render();
      });
    });
    render();
  }

  // ==========================================================================
  // Inicialización General del Laboratorio
  // ==========================================================================
  // Herramientas que viven en su propio archivo (lab-tools.js): se registran con
  // CyberLab.register(init, ids) y arrancan con las demás. `ids` son los campos que
  // hay que volver a disparar al cambiar de idioma para que se traduzca lo generado.
  const extraTools = [];
  const langInputs = ["net-cidr-input", "hash-input-text", "crypto-len-slider", "jwt-input", "cron-input"];
  function startTool(tool) {
    try {
      tool.init();
    } catch (err) {
      console.error("lab: no se pudo iniciar una herramienta", err);
    }
  }

  let booted = false;
  function bootLab() {
    if (booted || !document.querySelector(".lab-workbench-box")) return;
    booted = true;
    initLabTabs();
    initCryptoVault();
    initNetPlanner();
    initAudioProbe();
    initHashMatrix();
    initJwtInspector();
    initCronExplainer();
    extraTools.forEach(startTool);

    // Al cambiar de idioma, recalcular para que los textos generados también cambien
    window.addEventListener("davito:langchange", () => {
      langInputs.forEach((id) => {
        const el = document.getElementById(id);
        if (el) el.dispatchEvent(new Event("input", { bubbles: true }));
      });
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootLab);
  } else {
    bootLab();
  }

  window.CyberLab = {
    boot: bootLab,
    helpers: { L, showToast, copyTextToClipboard },
    register(init, ids) {
      const tool = { init };
      extraTools.push(tool);
      (ids || []).forEach((id) => langInputs.push(id));
      if (booted) startTool(tool);
    }
  };
})();
