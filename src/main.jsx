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
  budgets: "▤　Presupuestar",
  orders: "☷　Producción",
};
const extras = {
  inventory: "◈　Inventario",
  catalog: "▧　Catálogo",
  clients: "◎　Clientes",
};

function Navigation({ view, onNavigate }) {
  const [expanded, setExpanded] = useState(false);
  const inExtras = Object.hasOwn(extras, view);
  function link([key, label]) {
    return (
      <button
        key={key}
        data-view={key}
        aria-current={view === key ? "page" : undefined}
        className={view === key ? "active" : ""}
        onClick={() => {
          setExpanded(false);
          onNavigate(key);
        }}
      >
        {label}
      </button>
    );
  }
  return (
    <nav className="nav" aria-label="Principal">
      <div className="nav-main">
        {Object.entries(links).map(link)}
        <button
          aria-expanded={expanded}
          aria-controls="nav-extras"
          className={inExtras && !expanded ? "active" : ""}
          onClick={() => setExpanded(!expanded)}
        >
          <span aria-hidden="true">{expanded ? "▾" : "▸"}　</span>Agregados
        </button>
        {link(["settings", "⚙　Configuración"])}
      </div>
      <div id="nav-extras" hidden={!expanded}>
        {Object.entries(extras).map(link)}
      </div>
    </nav>
  );
}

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
import { connect, watchAccount, login, logout } from "./cloud.js";
const messages = {
  waiting: "Conectando con Firebase…",
  offline: "Sin conexión · Los cambios quedan en este dispositivo.",
  synced: "Sincronizado",
  empty:
    "Nube vacía · Importá tu respaldo desde Configuración en un solo dispositivo.",
  sending: "Sincronizando…",
  denied:
    "Esta cuenta no tiene acceso al taller. Volvé al modo local o elegí otra cuenta.",
  failed: "Sincronización interrumpida. Exportá una copia y reintentá.",
  conflict:
    "Hay cambios en ambos dispositivos. La sincronización está en pausa. Exportá esta copia antes de usar la versión de la nube.",
};
function App({ db, status, user }) {
  const [state, setState] = useState(user ? "waiting" : "local");
  const [problem, setProblem] = useState("");
  useEffect(() => {
    if (!user) return;
    return connect(user, db, setState, (next) =>
      app.current.receiveCloud(next),
    );
  }, [user, db]);
  async function changeAccount() {
    try {
      if (user) {
        if (
          !["synced", "empty", "denied"].includes(state) &&
          !confirm(
            "Puede haber cambios pendientes en este navegador. ¿Volver al modo local?",
          )
        )
          return;
        await logout();
      } else {
        await login();
      }
    } catch (e) {
      setProblem(
        "No se pudo cambiar la sesión. Revisá las ventanas emergentes y la conexión. " +
          (e.code || ""),
      );
    }
  }

  const app = useRef(null),
    [view, setView] = useState("home"),
    [, refresh] = useReducer((n) => n + 1, 0);
  useLayoutEffect(() => {
    app.current = attach(db, setView, refresh);
    return () => {
      app.current.dispose();
      db.close();
    };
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
        <Navigation view={view} onNavigate={(key) => app.current.showView(key)} />
        <div className="side-note">
          Tus Ideas 3D · Panel de gestión
          <br />
          {user ? "Datos de la cuenta de Google" : "Datos de este navegador"}
        </div>
      </aside>
      <main className="main">
        <div className="account-bar">
          <div>
            <strong>
              {user ? user.email : "Modo local"}
              {user && ["synced", "empty", "sending"].includes(state)
                ? " · Administrador"
                : ""}
            </strong>
            <div role="status">
              {problem ||
                (user
                  ? messages[state]
                  : "Para migrar, exportá una copia antes de iniciar sesión.")}
            </div>
          </div>
          <div className="actions">
            {["failed", "conflict"].includes(state) && (
              <button
                className="btn secondary small"
                onClick={() => app.current.exportData()}
              >
                Exportar pendientes
              </button>
            )}
            {state === "conflict" && (
              <button
                className="btn small"
                onClick={async () => {
                  if (
                    !confirm(
                      "Se descargará tu respaldo. ¿Descartar los cambios locales pendientes y recuperar la nube?",
                    )
                  )
                    return;
                  app.current.exportData();
                  await db.setPreference("sync", {
                    base: "recover",
                    version: (await db.readSync()).version,
                  });
                  location.reload();
                }}
              >
                Recuperar nube
              </button>
            )}
            {state === "failed" && (
              <button
                className="btn secondary small"
                onClick={() => location.reload()}
              >
                Reintentar
              </button>
            )}
            <button
              disabled={status === "saving"}
              className="btn secondary small"
              onClick={changeAccount}
            >
              {user ? "Cerrar sesión" : "Ingresar con Google"}
            </button>
          </div>
        </div>
        {status === "error" && (
          <div role="alert" className="sticky top-0 z-50 bg-red-950 p-[16px]">
            No se pudo guardar. Exportá un respaldo antes de recargar y cerrá
            otras pestañas.{" "}
            <button className="btn" onClick={() => app.current.exportData()}>
              Exportar
            </button>
          </div>
        )}
        <div hidden={state === "denied" || (user && state === "waiting")}>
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
            <Screen
              cloud={{ user, db, state }}
              key={Screen.name}
              app={app}
              view={view}
            />
          ))}
          <Options />
        </div>
      </main>
    </div>
  );
}
function Workspace({ user }) {
  const [db, setDb] = useState(),
    [status, report] = useState("loading");
  useEffect(() => {
    let active = true;
    openDatabase(report, user?.uid)
      .then((next) => (active ? setDb(next) : next.close()))
      .catch(() => report("blocked"));
    return () => {
      active = false;
    };
  }, []);
  return db ? (
    <App db={db} status={status} user={user} />
  ) : (
    <p className="p-[25px]">
      {status === "blocked"
        ? "No se pudo abrir la base local. Revisá los permisos del navegador y la copia anterior."
        : "Abriendo Tus Ideas 3D…"}
    </p>
  );
}
function Root() {
  const [user, setUser] = useState(undefined);
  useEffect(() => watchAccount(setUser), []);
  return user === undefined ? (
    <p className="p-[25px]">Abriendo Tus Ideas 3D…</p>
  ) : (
    <Workspace key={user?.uid || "local"} user={user} />
  );
}
createRoot(document.getElementById("root")).render(<Root />);
