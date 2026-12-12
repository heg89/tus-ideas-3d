import React, {
  useEffect,
  useState,
  useReducer,
  useLayoutEffect,
  useRef,
} from "react";
import { createRoot } from "react-dom/client";
import "./styles.css";
import logo from "./logo.webp";
import {
  titles,
  Options,
  Calculator,
  Clients,
  Catalog,
  Budgets,
  Inventory,
  Orders,
  Settings,
} from "./Screens.jsx";
import { attach } from "./controller.js";
import { openDatabase } from "./database.js";
const links = {
  home: "⌂　Resumen",
  calculator: "▦　Calculadora",
  clients: "◎　Clientes",
  catalog: "▧　Catálogo",
  budgets: "▤　Presupuestos",
  inventory: "◈　Inventario",
  orders: "☷　Producción",
  settings: "⚙　Configuración",
};
function Home({ api }) {
  if (!api) return null;
  const { budgets, orders, stock } = api.data;
  const low = stock.filter((s) => s.qty - s.reserved <= s.min);
  return (
    <section id="home" className="grid">
      {[
        "Presupuestos guardados",
        "Pedidos en producción",
        "Materiales registrados",
      ].map((label, i) => (
        <div className="card span-4" key={label}>
          <div className="muted">{label}</div>
          <div className={"stat " + ["", "pink", "yellow"][i]}>
            {
              [
                budgets.length,
                orders.filter((o) => o.status !== "Terminado").length,
                stock.length,
              ][i]
            }
          </div>
        </div>
      ))}
      <div className="card span-7">
        <h2>Actividad reciente</h2>
        {budgets.length ? (
          budgets.slice(0, 4).map((b) => (
            <div className="item row between" key={b.id}>
              <span>
                #{b.number} · {b.client || "Sin cliente"}
              </span>
              <b>{api.money(b.total)}</b>
            </div>
          ))
        ) : (
          <div className="empty">
            Todavía no hay actividad. Creá tu primer presupuesto.
          </div>
        )}
      </div>
      <div className="card span-5">
        <h2>Alertas de inventario</h2>
        {low.length ? (
          low.map((s) => (
            <div className="item row between" key={s.id}>
              {s.name}
              <b className={s.qty <= s.reserved ? "red" : "yellow"}>
                {s.qty < s.reserved ? "Faltan " : ""}
                {api.stockLabel(s, Math.abs(s.qty - s.reserved))}
              </b>
            </div>
          ))
        ) : (
          <div className="empty">No hay alertas de stock.</div>
        )}
      </div>
      <div className="card span-12 flex flex-wrap items-center justify-between gap-[14px]">
        <h2>Empezá por acá</h2>
        <div className="actions">
          <button
            className="btn secondary"
            onClick={() => api.showView("inventory")}
          >
            Inventario
          </button>
          <button
            className="btn yellowbtn"
            onClick={() => api.showView("budgets")}
          >
            Nuevo presupuesto
          </button>
        </div>
      </div>
    </section>
  );
}
function App({ db, status }) {
  const app = useRef(null),
    [view, setView] = useState("home"),
    [, refresh] = useReducer((n) => n + 1, 0);
  useLayoutEffect(() => {
    app.current = attach(db, setView, refresh);
  }, [db]);
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <img src={logo} alt="Tus Ideas 3D" />
          <div>
            <strong>Tus Ideas 3D</strong>
            <small>GESTIÓN 3D</small>
          </div>
        </div>
        <nav className="nav">
          {Object.entries(links).map(([key, label]) => (
            <button
              key={key}
              data-view={key}
              className={view === key ? "active" : ""}
              onClick={() => app.current.showView(key)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="side-note">
          Tus Ideas 3D · Panel de gestión
          <br />
          Los datos se guardan en este navegador.
        </div>
      </aside>
      <main className="main">
        {status === "error" && (
          <div role="alert" className="sticky top-0 z-50 bg-red-950 p-[16px]">
            No se pudo guardar. Exportá un respaldo antes de recargar y cerrá
            otras pestañas.{" "}
            <button className="btn" onClick={() => app.current.exportData()}>
              Exportar
            </button>
          </div>
        )}
        <header className="top">
          <div>
            <div className="eyebrow">Panel de control</div>
            <h1>{titles[view][0]}</h1>
            <p>{titles[view][1]}</p>
          </div>
          <div className="pill">
            {status === "saving" ? "Guardando…" : "● VERSIÓN 2.0"}
          </div>
        </header>
        <div id="cloud-status" aria-live="polite" />
        {view === "home" && <Home api={app.current} />}
        {[
          Calculator,
          Clients,
          Catalog,
          Budgets,
          Inventory,
          Orders,
          Settings,
        ].map((Screen) => (
          <Screen key={Screen.name} app={app} view={view} />
        ))}
        <Options />
      </main>
    </div>
  );
}
function Root() {
  const [db, setDb] = useState(),
    [status, report] = useState("loading");
  useEffect(() => {
    openDatabase(report)
      .then(setDb)
      .catch(() => report("blocked"));
  }, []);
  return db ? (
    <App db={db} status={status} />
  ) : (
    <p className="p-[25px]">
      {status === "blocked"
        ? "No se pudo abrir la base local. Revisá los permisos del navegador y la copia anterior."
        : "Abriendo Tus Ideas 3D…"}
    </p>
  );
}
createRoot(document.getElementById("root")).render(<Root />);
