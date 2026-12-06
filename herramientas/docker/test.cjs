const test = require("node:test");
const assert = require("node:assert/strict");
const core = require("./core.js");

test("tokeniza comillas, escapes y continuaciones", () => {
  assert.deepEqual(
    core.tokenizeShell("docker run -e 'A=x y' -v \"/tmp/a:/data\" ubuntu sh -c 'echo $VAR'"),
    ["docker", "run", "-e", "A=x y", "-v", "/tmp/a:/data", "ubuntu", "sh", "-c", "echo $VAR"]
  );
  assert.deepEqual(core.tokenizeShell("docker\\ run --name web nginx"), ["docker run", "--name", "web", "nginx"]);
});

test("convierte run con puertos, nombre, volumen, entorno y red", () => {
  const result = core.runToCompose("docker run -dit --name db -p 127.0.0.1:5432:5432/tcp -v pgdata:/var/lib/postgresql/data -e POSTGRES_PASSWORD=test --network app postgres:16");
  assert.equal(result.errors.length, 0);
  assert.match(result.yaml, /services:/);
  assert.match(result.yaml, /  db:/);
  assert.match(result.yaml, /127\.0\.0\.1:5432:5432\/tcp/);
  assert.match(result.yaml, /pgdata:/);
  assert.match(result.yaml, /external: true/);
  assert.match(result.yaml, /POSTGRES_PASSWORD/);
});

test("soporta docker container run, host, mounts y opciones agrupadas", () => {
  const result = core.runToCompose("docker container run -dit --mount type=bind,source=/srv/app,target=/app,readonly=true --network host nginx:alpine");
  assert.match(result.yaml, /network_mode: host/);
  assert.match(result.yaml, /tty: true/);
  assert.match(result.yaml, /stdin_open: true/);
  assert.match(result.yaml, /\/srv\/app:\/app:ro/);
});

test("conserva variables y coloca el comando tras la imagen", () => {
  const result = core.runToCompose('docker run -e TOKEN="$TOKEN" -w /work alpine:3 sh -c "echo ${HOME}"');
  assert.match(result.yaml, /\$TOKEN/);
  assert.match(result.yaml, /working_dir/);
  assert.match(result.yaml, /command:/);
  assert.match(result.yaml, /echo \$\{HOME\}/);
});

test("separa varios comandos y añade comentarios para opciones desconocidas", () => {
  const result = core.runToCompose("docker run --name uno nginx:1 && docker run --name dos redis:7");
  assert.match(result.yaml, /uno:/);
  assert.match(result.yaml, /dos:/);
});

test("parser YAML admite mapas, listas, inline, comentarios y bloques", () => {
  const parsed = core.parseComposeYaml(`services:\n  app:\n    image: nginx:1\n    ports: [\"8080:80\", \"127.0.0.1:9000:90\"]\n    environment:\n      FOO: \"bar\"\n      EMPTY: null\n    command:\n      - sh\n      - -c\n    labels: {test: \"uno\", prod: true}\n    healthcheck:\n      test: |\n        curl -f http://localhost\n        && echo ok\n`);
  assert.equal(parsed.services.app.image, "nginx:1");
  assert.deepEqual(parsed.services.app.ports, ["8080:80", "127.0.0.1:9000:90"]);
  assert.equal(parsed.services.app.environment.FOO, "bar");
  assert.deepEqual(parsed.services.app.labels, { test: "uno", prod: true });
  assert.match(parsed.services.app.healthcheck.test, /curl -f/);
});

test("compose a run genera creaciones y una orden por servicio", () => {
  const result = core.composeToRun(`services:\n  db:\n    image: postgres:16\n    restart: unless-stopped\n    ports:\n      - "5432:5432"\n    volumes:\n      - pgdata:/var/lib/postgresql/data\n    networks:\n      - backend\n    environment:\n      POSTGRES_PASSWORD: prueba\nvolumes:\n  pgdata:\n    external: true\nnetworks:\n  backend:\n    external: true`);
  assert.equal(result.errors.length, 0);
  assert.match(result.text, /docker run/);
  assert.match(result.text, /--name db/);
  assert.match(result.text, /-p 5432:5432/);
  assert.match(result.text, /-e POSTGRES_PASSWORD=prueba/);
});

test("compose inválido devuelve una línea clara", () => {
  const result = core.composeToRun("services:\n  app:\n    image nginx");
  assert.equal(result.errors.length, 1);
  assert.match(result.errors[0], /línea 3|indentación/);
});

test("genera avisos de puertos, secretos, host y reinicio", () => {
  const warnings = core.collectWarnings({
    services: {
      app: {
        image: "nginx",
        privileged: true,
        network_mode: "host",
        ports: ["8080:80"],
        environment: { API_TOKEN: "visible", SAFE: "ok" },
        volumes: ["/var/run/docker.sock:/var/run/docker.sock"]
      }
    }
  });
  assert.ok(warnings.some(v => /todas las interfaces/.test(v)));
  assert.ok(warnings.some(v => /imagen/.test(v)));
  assert.ok(warnings.some(v => /reinicio/.test(v)));
  assert.ok(warnings.some(v => /privileged/.test(v)));
  assert.ok(warnings.some(v => /docker\.sock/.test(v)));
  assert.ok(warnings.some(v => /secreto/.test(v)));
});

test("revision 1: healthcheck test se serializa como lista anidada", () => {
  const r = core.runToCompose('docker run --health-cmd "wg show" alpine');
  assert.match(r.yaml, /test:\n\s+- CMD-SHELL\n\s+- "wg show"/);
  assert.match(r.yaml, /CMD-SHELL/);
  assert.doesNotMatch(r.yaml, /\n\s+0: CMD-SHELL/);
});

test("revision 2: -m se convierte en mem_limit", () => {
  const r = core.runToCompose("docker run -m 256m lscr.io/linuxserver/wireguard:latest");
  assert.match(r.yaml, /mem_limit: 256m/);
  assert.equal(r.warnings.some(v => /256m|mem_limit/.test(v)), false);
});

test("revision 3: mount readonly, ro y volume/tmpfs", () => {
  const bind = core.runToCompose("docker run --mount type=bind,source=/srv/data,target=/data,readonly alpine");
  assert.match(bind.yaml, /\/srv\/data:\/data:ro/);
  const ro = core.runToCompose("docker run --mount type=bind,source=/srv/data,target=/data,ro=true alpine");
  assert.match(ro.yaml, /\/srv\/data:\/data:ro/);
  const volume = core.runToCompose("docker run --mount type=volume,source=cache,target=/cache alpine");
  assert.match(volume.yaml, /cache:\/cache/);
  assert.match(volume.yaml, /cache:/);
  const tmpfs = core.runToCompose("docker run --mount type=tmpfs,target=/run,size=64m alpine");
  assert.match(tmpfs.yaml, /tmpfs:/);
  assert.match(tmpfs.yaml, /\/run/);
});

test("revision 4: opciones repetibles se acumulan", () => {
  const r = core.runToCompose("docker run --add-host a:b --add-host c:d --dns 1.1.1.1 --dns 8.8.8.8 --device /dev/a --device /dev/b alpine");
  assert.match(r.yaml, /extra_hosts:/);
  assert.match(r.yaml, /a:b/);
  assert.match(r.yaml, /c:d/);
  assert.match(r.yaml, /dns:/);
  assert.match(r.yaml, /devices:/);
});

test("revision 5: nombre derivado y sufijo ante duplicados", () => {
  const r = core.runToCompose("docker run lscr.io/linuxserver/wireguard:latest\ndocker run lscr.io/linuxserver/wireguard@sha256:abc");
  assert.match(r.yaml, /  wireguard:/);
  assert.match(r.yaml, /  wireguard-2:/);
});

test("revision 6: create suelto, -d, restart, depends_on y orden", () => {
  const r = core.composeToRun(`services:
  web:
    image: nginx
    depends_on: [db]
    restart: always
    networks: [front]
  db:
    image: postgres:17
volumes:
  pgdata:
networks:
  front:
`);
  assert.match(r.text, /docker network create front\n/);
  assert.match(r.text, /-d/);
  assert.match(r.text, /--restart always/);
  assert.ok(r.text.indexOf("# Servicio: db") < r.text.indexOf("# Servicio: web"));
  assert.ok(r.warnings.some(v => /depends_on/.test(v)));
});

test("revision 7: command y entrypoint en cadena se dividen", () => {
  const r = core.composeToRun(`services:
  db:
    image: postgres:17
    entrypoint: docker-entrypoint.sh
    command: >
      postgres -c max_connections=200
`);
  assert.match(r.text, /--entrypoint docker-entrypoint\.sh/);
  assert.match(r.text, /postgres '?-c'?/);
  assert.match(r.text, /max_connections=200/);
});

test("revision 8: YAML mal sangrado, tabs y claves duplicadas fallan", () => {
  for (const yaml of [
    "services:\n  a:\n    image: x\n   mal: sangria\n",
    "services:\n\ta:\n    image: x\n",
    "services:\n  a:\n    image: x\n    image: y\n"
  ]) {
    const r = core.composeToRun(yaml);
    assert.equal(r.errors.length, 1);
    assert.match(r.errors[0], /línea \d+/);
  }
});

test("revision 9: rm se explica una sola vez y los volumenes llevan explicación", () => {
  const r = core.runToCompose("docker run --rm alpine");
  assert.ok(r.comments.some(v => /Compose no tiene equivalente para --rm/.test(v)));
  assert.match(r.yaml, /Compose no tiene equivalente para --rm/);
  assert.ok(!r.warnings.some(v => /--rm/.test(v)));
  const withVolume = core.runToCompose("docker run -v cache:/data alpine");
  assert.match(withVolume.yaml, /Los volúmenes ya existen porque los creó docker run/);
});

test("idioma inglés: aviso, comentario y YAML en inglés", () => {
  const run = core.runToCompose("docker run --rm -v cache:/data alpine");
  const runEn = core.runToCompose("docker run --rm -v cache:/data alpine", { lang: "en" });
  assert.match(run.yaml, /Los volúmenes ya existen/);
  assert.match(runEn.yaml, /The volumes already exist/);
  assert.match(runEn.yaml, /Compose has no equivalent for --rm/);
  assert.ok(runEn.warnings.some(v => /no restart policy/.test(v)));
  assert.ok(runEn.comments.some(v => /Compose has no equivalent for --rm/.test(v)));
});

test("idioma inglés y español por defecto en errores YAML", () => {
  const yaml = "services:\n  a:\n    image: x\n   mal: sangria\n";
  const es = core.composeToRun(yaml);
  const en = core.composeToRun(yaml, { lang: "en" });
  assert.match(es.errors[0], /Error de YAML en la línea 4/);
  assert.match(en.errors[0], /YAML error on line 4/);
});

test("comentario de servicio y aviso depends_on en inglés", () => {
  const r = core.composeToRun(`services:
  web:
    image: nginx
    depends_on: [db]
  db:
    image: postgres
`, { lang: "en" });
  assert.match(r.text, /# Service: db/);
  assert.ok(r.warnings.some(v => /has no docker run equivalent/.test(v)));
  assert.doesNotMatch(r.text, /# Servicio:/);
});
