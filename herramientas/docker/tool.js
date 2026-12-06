function initDockerCompose() {
  const core = window.DockerComposeCore;
  if (!core) return;

  const panel = document.getElementById("lab-panel-docker");
  if (!panel) return;

  const runExample = "docker run -d --name uptime-kuma \\\n  -p 127.0.0.1:3001:3001 \\\n  -v uptime-kuma:/app/data \\\n  --restart=unless-stopped \\\n  louislam/uptime-kuma:1";
  const composeExample = "services:\n  uptime-kuma:\n    image: louislam/uptime-kuma:1\n    restart: unless-stopped\n    ports:\n      - \"127.0.0.1:3001:3001\"\n    volumes:\n      - uptime-kuma:/app/data\n    healthcheck:\n      test: [\"CMD-SHELL\", \"curl -f http://localhost:3001/ || exit 1\"]\n      interval: 30s\n      timeout: 10s\n      retries: 3\nvolumes:\n  uptime-kuma:\n    external: true";

  const input = document.getElementById("dkc-input");
  const output = document.getElementById("dkc-output");
  const status = document.getElementById("dkc-status");
  const warnings = document.getElementById("dkc-warnings");
  const convertButton = document.getElementById("dkc-convert");
  const copyButton = document.getElementById("dkc-copy");
  const downloadButton = document.getElementById("dkc-download");
  const exampleButton = document.getElementById("dkc-example");
  const modeButtons = panel.querySelectorAll("[data-docker-mode]");
  let mode = "run";

  function setMode(nextMode) {
    mode = nextMode;
    modeButtons.forEach((button) => {
      const active = button.getAttribute("data-docker-mode") === mode;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-selected", active ? "true" : "false");
    });
    input.value = mode === "run" ? runExample : composeExample;
    input.placeholder = mode === "run"
      ? (document.documentElement.lang === "en" ? "Paste one or more docker run commands" : "Pega uno o varios comandos docker run")
      : "services:\n  app:\n    image: nginx:alpine";
    input.setAttribute("aria-label", mode === "run"
      ? (document.documentElement.lang === "en" ? "Docker run commands" : "Comandos docker run")
      : (document.documentElement.lang === "en" ? "Docker Compose YAML" : "YAML de Docker Compose"));
    convert();
  }

  function convert() {
    output.textContent = "";
    warnings.replaceChildren();
    status.classList.remove("is-error");
    status.textContent = "";
    const options = { lang: L("es", "en") };
    const result = mode === "run"
      ? core.runToCompose(input.value, options)
      : core.composeToRun(input.value, options);
    if (result.errors && result.errors.length) {
      status.textContent = result.errors.join("\n");
      status.classList.add("is-error");
      return;
    }
    const text = mode === "run" ? result.yaml : result.text;
    output.textContent = text || (document.documentElement.lang === "en" ? "No result." : "Sin resultado.");
    status.textContent = mode === "run"
      ? L("Conversión realizada", "Conversion complete")
      : L("Comandos generados", "Commands generated");
    if (result.comments) for (const comment of result.comments) appendWarning("# " + comment);
    if (result.warnings) for (const warning of result.warnings) appendWarning(warning);
  }

  function appendWarning(text) {
    const li = document.createElement("li");
    li.className = "dkc-warning-item";
    li.textContent = text;
    warnings.appendChild(li);
  }

  modeButtons.forEach((button) => button.addEventListener("click", () => setMode(button.getAttribute("data-docker-mode"))));
  convertButton.addEventListener("click", convert);
  exampleButton.addEventListener("click", () => {
    input.value = mode === "run" ? runExample : composeExample;
    convert();
  });
  copyButton.addEventListener("click", () => {
    copyTextToClipboard(output.textContent, L("Resultado copiado al portapapeles", "Result copied to the clipboard"));
  });
  downloadButton.addEventListener("click", () => {
    const isCompose = mode === "run";
    const blob = new Blob([output.textContent], { type: "text/yaml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = isCompose ? "compose.yaml" : "docker-run.sh";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  });
  window.addEventListener("davito:langchange", () => {
    if (output.textContent.trim()) convert();
  });

  setMode("run");
}
