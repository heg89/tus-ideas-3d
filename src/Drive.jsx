import { createPortal } from "react-dom";
import React, { useState, useEffect, useRef } from "react";

const configured = import.meta.env.VITE_GOOGLE_CLIENT_ID?.trim() || "";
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
  const [hint, setHint] = useState(""),
    [client, setClient] = useState(configured),
    [ready, setReady] = useState(false),
    [versions, list] = useState(null),
    [msg, note] = useState(""),
    [busy, setBusy] = useState(false);
  const token = useRef("");
  const [auto, enable] = useState(false),
    [dirty, changed] = useState(0),
    [notice, notify] = useState("");
  const baseline = useRef(null);
  function pause(reason) {
    enable(false);
    changed(0);
    baseline.current = null;
    notify(reason);
  }
  useEffect(() => {
    if (!auto) return;
    const mark = () => {
      changed(Date.now());
      notify("Drive · Cambios pendientes");
    };
    const warn = (e) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = true;
      }
    };
    window.addEventListener("ideas-saved", mark);
    window.addEventListener("beforeunload", warn);
    return () => {
      window.removeEventListener("ideas-saved", mark);
      window.removeEventListener("beforeunload", warn);
    };
  }, [auto, dirty]);
  useEffect(() => {
    if (!auto || busy) return;
    const timer = setTimeout(
      () =>
        run(async () => {
          if (dirty) {
            await upload(true);
            return;
          }
          const latest = await recent();
          if (latest[0]?.id !== baseline.current) {
            list(latest);
            pause(
              "Otra versión en Drive. Revisá Configuración antes de continuar.",
            );
          }
        }),
      dirty ? 5000 : 60000,
    );
    return () => clearTimeout(timer);
  }, [auto, busy, dirty]);

  useEffect(() => {
    app.current.db
      .preference("driveHint")
      .then(setHint)
      .catch(() => {});
    if (!configured)
      app.current.db
        .preference("oauthClient")
        .then(setClient)
        .catch(() => note("Ingresá el ID de cliente."));
  }, []);
  async function run(fn) {
    setBusy(true);
    note("");
    try {
      await fn();
    } catch (e) {
      if (auto) pause("Drive en pausa. Revisá Configuración. " + e.message);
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
    if (res.status === 204) return null;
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
    pause("");
    token.current = "";
    list(null);
    note("");
  }
  async function prepare() {
    if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(client))
      throw Error("Revisá el ID de cliente web de Google.");
    await loadGoogle();
    if (!configured) await app.current.db.setPreference("oauthClient", client);
    await app.current.db.setPreference("driveHint", hint.trim());
    setReady(true);
  }
  async function useTemporaryToken(event) {
    event.preventDefault();
    const field = event.currentTarget.elements.access;
    const value = field.value.trim().replace(/^Bearer +/i, "");
    field.value = "";
    await run(async () => {
      if (!value || /\s/.test(value)) throw Error("Revisá el token de acceso.");
      token.current = value;
      try {
        list(await recent());
      } catch (error) {
        token.current = "";
        throw error;
      }
    });
  }
  function connect() {
    const oauth = window.google.accounts.oauth2.initTokenClient({
      client_id: client,
      login_hint: hint.trim() || undefined,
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
    oauth.requestAccessToken({ prompt: hint.trim() ? "" : "select_account" });
  }
  async function createFile(filename, body) {
    const boundary = "ideas-" + crypto.randomUUID();
    const metadata = JSON.stringify({
      name: filename,
      parents: ["appDataFolder"],
    });
    const parts = [metadata, body].map(
      (json) =>
        "--" +
        boundary +
        "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" +
        json +
        "\r\n",
    );
    return request(
      "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart",
      {
        method: "POST",
        headers: { "Content-Type": "multipart/related; boundary=" + boundary },
        body: parts.join("") + "--" + boundary + "--\r\n",
      },
    );
  }
  async function validateDrive() {
    const probe = crypto.randomUUID();
    const payload = { prueba: probe, articulo: "Vaso de prueba", cantidad: 2 };
    const sample = await createFile(
      "prueba-conexion-" + probe + ".json",
      JSON.stringify(payload),
    );
    if (!sample?.id) throw Error("Drive no confirmó la escritura.");
    const url = base + "/" + encodeURIComponent(sample.id);
    let verified = false;
    try {
      const read = await request(url + "?alt=media", { cache: "no-store" });
      verified =
        read?.prueba === probe &&
        read.articulo === payload.articulo &&
        read.cantidad === payload.cantidad;
      if (!verified)
        throw Error("Los datos leídos no coinciden con la prueba.");
    } finally {
      try {
        await request(url, { method: "DELETE" });
      } catch {
        throw Error(
          (verified
            ? "Lectura y escritura correctas."
            : "Lectura sin verificar.") +
            " No se pudo retirar el archivo de prueba.",
        );
      }
    }
    note(
      "Conexión validada. Drive guardó y devolvió los datos de prueba. Archivo temporal eliminado.",
    );
  }
  async function upload(automatic = false) {
    const body = JSON.stringify(app.current.data);
    const now = await recent();
    if (now[0]?.id !== (automatic ? baseline.current : versions[0]?.id)) {
      list(now);
      throw Error("Hay una versión nueva. Revisala antes de subir cambios.");
    }
    if (
      !automatic &&
      !confirm(
        "¿Guardar una versión con todos los registros locales, incluidos clientes y datos fiscales, en la cuenta de Google elegida? No se combinarán los cambios.",
      )
    )
      return;
    if (new Blob([body]).size > 4800000)
      throw Error(
        "La copia supera 4,8 MB. Exportá el respaldo manual desde Configuración.",
      );
    const uploaded = await createFile(name, body);
    const latest = await recent();
    list(latest);
    if (!uploaded.id || latest[0]?.id !== uploaded.id) {
      pause("Verificá la última versión en Drive.");
      throw Error("Revisá la lista de copias.");
    }
    baseline.current = uploaded.id;
    if (automatic) {
      changed((t) => (t === dirty ? 0 : t));
      notify("Drive · Última copia " + new Date().toLocaleTimeString("es-AR"));
    } else if (auto) {
      changed(JSON.stringify(app.current.data) === body ? 0 : Date.now());
      notify("Drive · Copias automáticas activas");
    }
    note("Versión guardada en Drive.");
    return true;
  }
  async function restore(id) {
    pause("");
    const obj = await request(
      base + "/" + encodeURIComponent(id) + "?alt=media",
    );
    app.current.importData({
      target: { files: [new Blob([JSON.stringify(obj)])] },
    });
  }
  return (
    <details className="card span-12">
      <summary>Google Drive · Copias y sincronización</summary>
      {notice &&
        document.getElementById("cloud-status") &&
        createPortal(
          <p className="yellow">{notice}</p>,
          document.getElementById("cloud-status"),
        )}
      <p className="muted">
        Usá la misma cuenta y el mismo ID de cliente web en ambos dispositivos.
        Traé la última versión antes de trabajar y subí los cambios al terminar.
        Las copias quedan en el espacio privado de la app. No se combinan
        automáticamente. Validar conexión crea, lee y elimina solo un archivo
        ficticio.
      </p>
      {location.protocol !== "https:" &&
      !["localhost", "127.0.0.1"].includes(location.hostname) ? (
        <p>
          Para conectar Drive abrí la aplicación desde HTTPS o localhost. Con el
          archivo local podés exportar e importar respaldos.
        </p>
      ) : (
        <>
          {!versions && (
            <details className="item">
              <summary>Acceso manual con token temporal</summary>
              <p className="muted">
                Usá un token de acceso de Google del mismo proyecto, limitado a
                drive.appdata. Solo dura esta sesión o hasta su vencimiento.
                Nunca ingreses la contraseña, el secreto de cliente ni un token
                de renovación.
              </p>
              <form autoComplete="off" onSubmit={useTemporaryToken}>
                <div className="field">
                  <label htmlFor="driveAccess">Token de acceso temporal</label>
                  <input
                    disabled={busy}
                    type="password"
                    autoComplete="off"
                    id="driveAccess"
                    name="access"
                    required
                  />
                </div>
                <button className="btn secondary" disabled={busy} type="submit">
                  Conectar con token
                </button>
              </form>
            </details>
          )}
          {!configured && (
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
          )}
          <div className="field">
            <label htmlFor="driveHint">
              Cuenta de Google sugerida en este dispositivo (opcional)
            </label>
            <input
              type="email"
              id="driveHint"
              disabled={busy || !!versions}
              value={hint}
              onChange={(e) => {
                setHint(e.target.value);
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
                  onClick={() => run(validateDrive)}
                >
                  Validar conexión
                </button>
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() => run(() => upload())}
                >
                  Subir versión local
                </button>
                <button
                  className="btn secondary"
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      const rows = await recent();
                      list(rows);
                      if (auto && rows[0]?.id !== baseline.current)
                        pause("Drive en pausa. Hay otra versión.");
                    })
                  }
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
          {versions && (
            <div className="item">
              <p>
                Las copias automáticas suben los registros 5 segundos después de
                guardarlos durante esta sesión. Antes de activar, restaurá la
                última versión si trabajaste en otro dispositivo. Cada copia
                ocupa espacio en Drive.
              </p>
              <button
                disabled={busy}
                className="btn secondary"
                onClick={() =>
                  auto
                    ? pause("Copias automáticas desactivadas")
                    : run(async () => {
                        const start = JSON.stringify(app.current.data);
                        if (await upload()) {
                          enable(true);
                          changed(
                            start === JSON.stringify(app.current.data)
                              ? 0
                              : Date.now(),
                          );
                          notify("Drive · Copias automáticas activas");
                        }
                      })
                }
              >
                {auto
                  ? "Pausar copias"
                  : "Activar copias automáticas y subir ahora"}
              </button>
            </div>
          )}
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
