import React from "react";
export function CatalogCards({ app }) {
  const a = app.current;
  if (!a) return null;
  const q = a.norm(document.getElementById("catSearch").value);
  const cards = (a.data.models || [])
    .map((m, i) => {
      if (
        !a
          .norm([m.name, ...m.materials.map((x) => x.name)].join(" "))
          .includes(q)
      )
        return null;
      const e = a.estimate(m);
      return (
        <article key={m.id || i} className="card">
          <div className="catPhoto">
            {/^data:image\/(png|webp|jpeg);base64,/.test(m.photo) ? (
              <img alt={m.name} src={m.photo} />
            ) : (
              "Sin foto"
            )}
          </div>
          <h3>{m.name}</h3>
          <div className="muted">
            {m.materials.length
              ? m.materials.map((x, j) => (
                  <div key={j}>
                    {x.name} · {Number(x.per)} {x.unit === "g" ? "g" : "u"}
                  </div>
                ))
              : "Sin insumos"}
          </div>
          <div className="item">
            {[
              ["Costo estimado", e?.cost],
              ["Sugerido", e?.suggested],
              ["Venta", m.price],
            ].map(([label, value]) => (
              <div key={label} className="row between">
                {label}
                <b className={label === "Venta" ? "yellow" : ""}>
                  {value == null ? "Pendiente" : a.money(value)}
                </b>
              </div>
            ))}
          </div>
          <div className="actions">
            <button
              className="btn small yellowbtn"
              onClick={() => {
                a.showView("budgets");
                a.loadModel(m);
              }}
            >
              Presupuestar
            </button>
            <button
              className="btn small secondary"
              onClick={() => a.editProduct(i)}
            >
              Editar
            </button>
            <button
              className="btn small secondary"
              onClick={() => a.editProduct(i, true)}
            >
              Duplicar
            </button>
            <button
              className="btn small danger"
              onClick={() => a.removeModel(i)}
            >
              Eliminar
            </button>
          </div>
        </article>
      );
    })
    .filter(Boolean);
  return (
    <div id="catCards">
      {cards.length ? (
        cards
      ) : (
        <div className="empty">Sin productos para mostrar.</div>
      )}
    </div>
  );
}
export function History({ app }) {
  const a = app.current;
  return (
    <div id="budgetHistory">
      {a?.data.budgets.length ? (
        a.data.budgets.map((b) => (
          <div key={b.id} className="item quoteEntry">
            <div className="row between">
              <div>
                <b>
                  #{b.number} · {b.client || "Sin cliente"}
                </b>
                <div className="subtle">
                  {b.date} · {b.lines.length} artículo(s) · {b.status}
                </div>
                <details>
                  <summary>Consumos internos</summary>
                  <div dangerouslySetInnerHTML={{ __html: a.summary(b) }} />
                </details>
              </div>
              <div className="row">
                <b>{a.money(b.total)}</b>
                <button className="btn secondary small" onClick={() => a.editQuote(b.id)}>
                  Editar presupuesto
                </button>
                <button
                  className="btn secondary small"
                  onClick={() => a.printSaved(b.id)}
                >
                  PDF
                </button>
                <button
                  className="btn yellowbtn small"
                  onClick={() => a.printReceipt(b.id)}
                >
                  Generar recibo X
                </button>
                {b.status === "Presupuesto" && (
                  <button
                    className="btn small"
                    onClick={() => a.confirmOrder(b.id)}
                  >
                    Confirmar pedido
                  </button>
                )}
                <button
                  className="btn danger small"
                  onClick={() => a.deleteBudget(b.id)}
                >
                  ×
                </button>
              </div>
            </div>
            <div dangerouslySetInnerHTML={{ __html: a.quoteBubbles(b) }} />
          </div>
        ))
      ) : (
        <div className="empty">Todavía no hay presupuestos.</div>
      )}
    </div>
  );
}
