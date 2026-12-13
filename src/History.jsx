import React, { useState, useEffect } from "react";
import { readVersion, restoreVersion, watchHistory } from "./cloud.js";
import { limit } from "./history.js";
const date = (ms) =>
  new Date(ms).toLocaleString("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
  });
export function History({ user, db, state }) {
  const [open, toggle] = useState(false),
    [rows, list] = useState(null),
    [busy, lock] = useState(false),
    [note, say] = useState("");
  const ready = state === "synced" || state === "empty";
  useEffect(() => {
    if (!open || !ready) return;
    return watchHistory(list, () =>
      say(
        "No se pudo consultar el historial. Cerrá y abrí el panel para reintentar.",
      ),
    );
  }, [open, ready]);
  async function useCopy(row, restore) {
    lock(true);
    say("");
    try {
      const { base, dirty } = await db.readSync();
      if (restore && dirty) throw Error("conflict");
      const data = await readVersion(row);
      if (!restore) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(
          new Blob([JSON.stringify(data)], { type: "application/json" }),
        );
        a.download = "taller-antes-de-" + row.at.toMillis() + ".json";
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
        return;
      }
      if (
        !confirm(
          "¿Restaurar todo el taller al momento anterior al cambio del " +
            date(row.at.toMillis()) +
            "?\n\n" +
            data.clients.length +
            " clientes · " +
            data.models.length +
            " productos · " +
            data.budgets.length +
            " presupuestos · " +
            data.orders.length +
            " pedidos · " +
            data.stock.length +
            " insumos\n\nSe reemplazarán los datos y la configuración de ambas cuentas. La versión actual quedará en el historial.",
        )
      )
        return;
      say(
        (await restoreVersion(user, db, row, data, base))
          ? "Versión restaurada en la nube."
          : "La copia coincide con los datos actuales.",
      );
    } catch (e) {
      say(
        e.message === "conflict"
          ? "Hay cambios recientes. Revisá el historial antes de reintentar."
          : "No se pudo verificar o guardar la copia. Revisá la conexión y actualizá el historial.",
      );
    } finally {
      lock(false);
    }
  }
  return (
    <details
      className="card span-12"
      onToggle={(e) => toggle(e.currentTarget.open)}
    >
      <summary>Historial de movimientos y copias automáticas</summary>
      {!user ? (
        <p className="muted">
          Ingresá con Google para guardar y consultar versiones del taller. En
          modo local podés exportar una copia completa.
        </p>
      ) : (
        <>
          <p className="muted">
            Últimos {limit} movimientos sincronizados · Hora de Buenos Aires.
            Cada copia contiene todo el taller justo antes de ese cambio.
            Restaurarla también revierte los cambios posteriores.
          </p>
          <p role="status">{note}</p>
          {!ready ? (
            <p>Esperando sincronización…</p>
          ) : !rows ? (
            <p>Consultando historial…</p>
          ) : !rows.length ? (
            <p>El primer movimiento aparecerá cuando guardes un cambio.</p>
          ) : (
            rows.map((row) => (
              <div className="item" key={row.id}>
                <div className="row between">
                  <strong>{date(row.at.toMillis())}</strong>
                  <small style={{ overflowWrap: "anywhere" }}>
                    {row.author}
                  </small>
                </div>
                {row.restored ? (
                  <b>Restauración al estado anterior al {date(row.restored)}</b>
                ) : null}
                {row.lines.map((line, i) => (
                  <div key={i} style={{ overflowWrap: "anywhere" }}>
                    {line}
                  </div>
                ))}
                {Object.keys(row.parts).length ? (
                  <div className="actions mt-3">
                    <button
                      className="btn secondary small"
                      disabled={busy}
                      onClick={() => useCopy(row, false)}
                    >
                      Descargar copia anterior
                    </button>
                    <button
                      className="btn secondary small"
                      disabled={busy}
                      onClick={() => useCopy(row, true)}
                    >
                      Restaurar versión anterior
                    </button>
                  </div>
                ) : (
                  <small>Primera carga · Sin versión anterior</small>
                )}
              </div>
            ))
          )}
        </>
      )}
    </details>
  );
}
