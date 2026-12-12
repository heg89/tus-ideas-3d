import React, { useState, useEffect, useRef } from "react";

const scope = "https://www.googleapis.com/auth/drive.appdata";
const base = "https://www.googleapis.com/drive/v3/files";
const name = "tus-ideas-3d.json";
function loadGoogle() {
  if (window.google?.accounts?.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.onload = resolve;
    script.onerror = () =>
      reject(Error("No se pudo cargar Google. Revisá la conexión."));
    document.head.append(script);
  });
}

export default function Drive({ app }) {
  const [client, setClient] = useState(""),
    [ready, setReady] = useState(false),
    [versions, list] = useState(null),
    [msg, note] = useState(""),
    [busy, setBusy] = useState(false);
  const token = useRef("");
  useEffect(() => {
    app.current.db
      .clientId()
      .then(setClient)
      .catch(() => note("Ingresá el ID de cliente."));
  }, []);
  async function run(fn) {
    setBusy(true);
    note("");
    try {
      await fn();
    } catch (e) {
      note(e.message || "No se pudo completar la operación.");
    } finally {
      setBusy(false);
    }
  }
  async function request(url, options = {}) {
    const res = await fetch(url, {
      ...options,
      headers: { ...options.headers, Authorization: "Bearer " + token.current },
    });
    if (res.status === 401) {
      disconnect();
      throw Error("Sesión vencida. Volvé a conectar.");
    }
    if (!res.ok)
      throw Error(
        "Error de Drive (" +
          res.status +
          "). Verificá la cuenta y los permisos.",
      );
    return res.json();
  }
  async function recent() {
    const q = new URLSearchParams({
      spaces: "appDataFolder",
      q: "name = '" + name + "' and trashed = false",
      fields: "files(id,createdTime,size)",
      orderBy: "createdTime desc",
      pageSize: "20",
    });
    return (await request(base + "?" + q)).files;
  }
  function disconnect() {
    token.current = "";
    list(null);
    note("");
  }
  async function prepare() {
    if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(client))
      throw Error("Revisá el ID de cliente web de Google.");
    await loadGoogle();
    await app.current.db.setClientId(client);
    setReady(true);
  }
  function connect() {
    const oauth = window.google.accounts.oauth2.initTokenClient({
      client_id: client,
      scope,
      include_granted_scopes: false,
      callback: (r) => {
        if (!r.access_token) {
          note("Acceso cancelado.");
          setBusy(false);
          return;
        }
        token.current = r.access_token;
        run(async () => list(await recent()));
      },
      error_callback: () => {
        note("No se pudo iniciar sesión. Revisá las ventanas emergentes.");
        setBusy(false);
      },
    });
    setBusy(true);
    oauth.requestAccessToken({ prompt: "select_account" });
  }
  async function upload() {
    const now = await recent();
    if (now[0]?.id !== versions[0]?.id) {
      list(now);
      throw Error("Hay una versión nueva. Revisala antes de subir cambios.");
    }
    if (
      !confirm(
        "¿Guardar una versión con todos los registros locales, incluidos clientes y datos fiscales, en la cuenta de Google elegida? No se combinarán los cambios.",
      )
    )
      return;
    const body = JSON.stringify(app.current.data);
    if (new Blob([body]).size > 4800000)
      throw Error(
        "La copia supera 4,8 MB. Exportá el respaldo manual desde Configuración.",
      );
    const boundary = "ideas-" + crypto.randomUUID();
    const metadata = JSON.stringify({ name, parents: ["appDataFolder"] });
    const parts = [metadata, body].map(
      (json) =>
        "--" +
        boundary +
        "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" +
        json +
        "\r\n",
    );
    await request(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
      {
        method: "POST",
        headers: { "Content-Type": "multipart/related; boundary=" + boundary },
        body: parts.join("") + "--" + boundary + "--\r\n",
      },
    );
    list(await recent());
    note("Versión guardada en Drive.");
  }
  async function restore(id) {
    const obj = await request(
      base + "/" + encodeURIComponent(id) + "?alt=media",
    );
    app.current.importData({
      target: { files: [new Blob([JSON.stringify(obj)])] },
    });
  }
  return (
    <details className="card span-12">
      <summary>Google Drive · Sincronización manual</summary>
      <p className="muted">
        Usá la misma cuenta y el mismo ID de cliente web en ambos dispositivos.
        Traé la última versión antes de trabajar y subí los cambios al terminar.
        Las copias quedan en el espacio privado de la app. No se combinan
        automáticamente.
      </p>
      {location.protocol !== "https:" &&
      !["localhost", "127.0.0.1"].includes(location.hostname) ? (
        <p>
          Para conectar Drive abrí la aplicación desde HTTPS o localhost. Con el
          archivo local podés exportar e importar respaldos.
        </p>
      ) : (
        <>
          <div className="field">
            <label htmlFor="oauth">ID de cliente OAuth de Google</label>
            <input
              id="oauth"
              disabled={busy || !!versions}
              value={client}
              placeholder="…apps.googleusercontent.com"
              onChange={(e) => {
                setClient(e.target.value.trim());
                setReady(false);
              }}
            />
          </div>
          <div className="actions">
            {!versions ? (
              <button
                className="btn"
                disabled={busy}
                onClick={() => (ready ? connect() : run(prepare))}
              >
                {ready ? "Conectar con Google" : "Preparar conexión"}
              </button>
            ) : (
              <>
                <button
                  className="btn yellowbtn"
                  disabled={busy}
                  onClick={() => run(upload)}
                >
                  Subir versión local
                </button>
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() => run(async () => list(await recent()))}
                >
                  Actualizar lista
                </button>
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={disconnect}
                >
                  Desconectar
                </button>
              </>
            )}
          </div>
          <p role="status">{busy ? "Conectando…" : msg}</p>
          {versions && (
            <p>
              Últimas 20 versiones ·{" "}
              {versions.length
                ? "Restaurar reemplaza los registros locales. Exportá una copia antes."
                : "Sin copias todavía."}
            </p>
          )}
          {versions?.map((f) => (
            <div className="item row between" key={f.id}>
              {new Date(f.createdTime).toLocaleString("es-AR")} ·{" "}
              {Math.ceil(f.size / 1024)} KB
              <button
                disabled={busy}
                className="btn small secondary"
                onClick={() => run(() => restore(f.id))}
              >
                Restaurar
              </button>
            </div>
          ))}
        </>
      )}
    </details>
  );
}
