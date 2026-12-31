import { History as VersionHistory } from "./History.jsx";
import { Transfer } from "./Transfer.jsx";
import React from "react";
import { CatalogCards, History } from "./Lists.jsx";
export const titles = {
  catalog: ["Catálogo", "Productos, variantes y costos por unidad."],
  clients: ["Clientes", "Agenda de contactos y datos de facturación."],
  home: ["Resumen general", "Tu taller, organizado en un solo lugar."],
  calculator: [
    "Calculadora de costos",
    "Estimá cuánto cuesta fabricar y cuánto cobrar.",
  ],
  budgets: ["Presupuestar", "Armá cotizaciones y prepará pedidos."],
  inventory: ["Inventario", "Controlá materiales, reservas y compras."],
  orders: ["Producción", "Seguí el avance de cada pedido confirmado."],
  settings: ["Configuración", "Ajustes generales y copias de seguridad."],
};
const fields = {
  Client: "Nombre o razón social",
  Address: "Domicilio",
  City: "Localidad",
  Phone: "Teléfono",
  Email: "Correo electrónico",
  Province: "Provincia",
  Zip: "Código postal",
  Doc: "Tipo de documento",
  Number: "Número de documento",
  Iva: "Condición frente al IVA",
  Contact: "Persona de contacto",
  Payment: "Condición de venta",
  Tax: "CUIT/CUIL para recibos X",
};
function ContactFields({ prefix }) {
  return Object.keys(fields)
    .slice(prefix === "a" ? 0 : 4)
    .map((k) => (
      <div key={k} className="field span-6">
        <label htmlFor={prefix + k}>{fields[k]}</label>
        <input
          id={prefix + k}
          type={k === "Email" ? "email" : k === "Phone" ? "tel" : "text"}
          list={
            ["Doc", "Iva", "Payment"].includes(k) ? "options" + k : undefined
          }
        />
      </div>
    ));
}
export function Calculator({ app, view }) {
  return (
    <section
      id="calculator"
      className={view === "calculator" ? "view active" : "view"}
    >
      <div className="grid">
        <div className="card span-7">
          <h2>Calculadora de costos</h2>
          <div className="grid">
            <div className="field span-6">
              <label>Nombre del producto</label>
              <input id="cName" defaultValue="Producto 3D" />
            </div>
            <div className="field span-6">
              <label>Cantidad de unidades</label>
              <input id="cQty" type="number" min="1" defaultValue="1" />
            </div>
            <div className="field span-12">
              <label>Filamento del inventario</label>
              <select
                id="calcStock"
                onChange={(event) => {
                  app.current.syncCalcPrice();
                }}
              ></select>
            </div>
            <div className="field span-6">
              <label>Precio del filamento ($/kg)</label>
              <input
                id="cFilPrice"
                readOnly
                title="Precio de Inventario o precio general de Configuración"
                type="number"
                defaultValue="25000"
              />
            </div>
            <div className="field span-6">
              <label>Filamento por unidad (g)</label>
              <input id="cGrams" type="number" defaultValue="30" />
            </div>
            <div className="field span-6">
              <label>Horas de impresión por unidad</label>
              <input
                id="cHours"
                type="text"
                inputmode="decimal"
                defaultValue="5"
              />
              <small className="subtle">
                Se redondea siempre hacia arriba: 1,32 h se calcula como 2 h.
              </small>
            </div>
            <div className="field span-6">
              <label>Adicionales por unidad ($)</label>
              <input id="cExtras" type="number" defaultValue="0" />
              <small className="subtle">
                Al costo del adicional se le suma un recargo fijo del 50 %.
              </small>
            </div>
            <div className="field span-6">
              <label>Multiplicador de fabricación</label>
              <select id="cMultiplier">
                <option value="2">×2</option>
                <option value="2.5">×2,5</option>
                <option value="3">×3</option>
                <option value="3.5">×3,5</option>
                <option value="4">×4</option>
                <option value="5">×5</option>
              </select>
            </div>
          </div>
          <button
            className="btn"
            onClick={(event) => {
              app.current.calculate();
            }}
          >
            Calcular costo
          </button>
        </div>
        <div className="card span-5">
          <h2>Resultado estimado</h2>
          <div id="calcResult" className="empty">
            Completá los datos y presioná Calcular.
          </div>
        </div>
      </div>
    </section>
  );
}
export function Clients({ app, view }) {
  return (
    <section
      id="clients"
      className={view === "clients" ? "view active" : "view"}
    >
      <Transfer app={app} section="clients" />
      <div className="grid">
        <div className="card span-6">
          <div className="row between">
            <h2 id="editTitle">Nuevo cliente</h2>
            <button
              className="btn secondary small"
              onClick={(event) => {
                app.current.fillPerson("a");
              }}
            >
              Limpiar
            </button>
          </div>
          <div id="clientForm" className="grid">
            <ContactFields prefix="a" />
          </div>
          <div className="actions">
            <button
              className="btn yellowbtn"
              onClick={(event) => {
                app.current.savePerson("a");
              }}
            >
              Guardar cliente
            </button>
            <button
              className="btn secondary"
              onClick={(event) => {
                app.current.savePerson("a", true);
              }}
            >
              Guardar y usar en presupuesto
            </button>
          </div>
          <p className="subtle" id="savedClient" role="status"></p>
        </div>
        <div className="card span-6">
          <h2>Agenda</h2>
          <div className="field">
            <label>Buscar por nombre, teléfono, correo o documento</label>
            <input
              id="findClient"
              onInput={(event) => {
                app.current.clientsList("a");
              }}
            />
          </div>
          <div id="contacts"></div>
        </div>
      </div>
    </section>
  );
}
export function Catalog({ app, view }) {
  return (
    <section
      id="catalog"
      className={view === "catalog" ? "view active" : "view"}
    >
      <Transfer app={app} section="models" />
      <div className="card">
        <div className="row between">
          <div>
            <h2>Mis productos</h2>
            <div id="catCount" className="muted">
              {app.current?.data.models?.length ?? 0} variantes guardadas
            </div>
          </div>
          <div className="actions">
            <button
              className="btn yellowbtn"
              onClick={(event) => {
                app.current.editProduct();
              }}
            >
              ＋ Nuevo producto
            </button>
          </div>
        </div>
        <div className="field" style={{ marginTop: "15px" }}>
          <input
            id="catSearch"
            type="search"
            placeholder="Buscar por producto, color o adicional"
            onInput={(event) => {
              app.current.renderCatalog();
            }}
          />
        </div>
        <div role="status" id="catMsg" className="yellow"></div>

        <form id="catForm" hidden className="item">
          <h3 id="catTitle"></h3>
          <div className="grid">
            <div className="span-4">
              <div id="photoBox"></div>
              <div className="field">
                <label>Foto del producto</label>
                <input
                  type="file"
                  id="photoFile"
                  accept="image/*"
                  onChange={(event) => {
                    app.current.choosePhoto(event.currentTarget);
                  }}
                />
              </div>
              <button
                type="button"
                className="btn secondary small"
                onClick={(event) => {
                  app.current.setPhoto("");
                }}
              >
                Quitar foto
              </button>
            </div>
            <div className="span-8">
              <div className="grid">
                <div className="field span-7">
                  <label>Nombre del producto</label>
                  <input id="catName" required placeholder="Vaso Boca" />
                </div>
                <div className="field span-5">
                  <label>Producción</label>
                  <select id="catType"></select>
                </div>
                <div className="field span-4">
                  <label>Horas por unidad</label>
                  <input
                    id="catHours"
                    min="0"
                    step="any"
                    type="number"
                    required
                  />
                </div>
                <div className="field span-4">
                  <label>Multiplicador</label>
                  <select id="catMult">
                    <option value="1">×1</option>
                    <option value="2">×2</option>
                    <option value="2.5">×2,5</option>
                    <option value="3">×3</option>
                    <option value="3.5">×3,5</option>
                    <option value="4">×4</option>
                    <option value="5">×5</option>
                  </select>
                </div>
                <div className="field span-4">
                  <label>Venta por unidad ($)</label>
                  <input
                    id="catPrice"
                    min="0"
                    step="0.01"
                    type="number"
                    required
                  />
                </div>
              </div>
              <div id="catCost" className="item"></div>
            </div>
          </div>
          <div className="row between" style={{ marginTop: "26px" }}>
            <h3>Consumos por unidad</h3>
            <div className="actions">
              <button
                type="button"
                className="btn secondary small"
                onClick={(event) => {
                  app.current.addComponent();
                }}
              >
                ＋ Material
              </button>
              <button
                type="button"
                className="btn secondary small"
                onClick={(event) => {
                  app.current.addComponent({ insert: true, unit: "u", per: 1 });
                }}
              >
                ＋ Adicional
              </button>
            </div>
          </div>
          <p className="subtle">
            Usá el mismo nombre que en Inventario. Diferenciá cada medida, por
            ejemplo «Aluminio 500 ml».
          </p>
          <div id="components"></div>
          <div className="actions" style={{ marginTop: "16px" }}>
            <button className="btn yellowbtn" id="catSave">
              Guardar producto
            </button>
            <button
              type="button"
              className="btn secondary"
              onClick={(event) => {
                document.getElementById("catForm").hidden = true;
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      </div>
      <CatalogCards app={app} />
    </section>
  );
}
export function Budgets({ app, view }) {
  return (
    <section
      id="budgets"
      className={view === "budgets" ? "view active" : "view"}
    >
      <Transfer app={app} section="budgets" />
      <div className="grid">
        <div className="card span-12">
          <div className="section-title">
            <div>
              <h2 id="quoteHeading">Nuevo presupuesto</h2>
              <button className="btn secondary small" id="cancelQuote" hidden
                onClick={() => app.current.newBudget()}>Cancelar edición</button>
              <div className="muted">
                Agregá productos y sus consumos estimados por unidad.
              </div>
            </div>
          </div>
          <div className="item">
            <div className="field">
              <label>Buscar en la agenda</label>
              <input
                id="lookup"
                autoComplete="off"
                placeholder="Nombre, teléfono, correo o documento"
                onFocus={(event) => {
                  app.current.clientsList("b");
                }}
                onInput={(event) => {
                  app.current.clientsList("b");
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape")
                    document.getElementById("matches").replaceChildren();
                }}
              />
            </div>
            <div
              id="matches"
              style={{ maxHeight: "230px", overflow: "auto" }}
            ></div>
            <div className="row between">
              <div id="clientChip" hidden>
                <span id="selectedName"></span>
                <button
                  type="button"
                  aria-label="Quitar cliente del presupuesto"
                  title="Quitar del presupuesto"
                  onClick={(event) => {
                    app.current.fillPerson("b");
                  }}
                >
                  <svg
                    aria-hidden="true"
                    width="18"
                    height="18"
                    viewBox="0 0 18 18"
                  >
                    <path
                      d="M4 4L14 14M14 4L4 14"
                      stroke="currentColor"
                      strokeWidth="2.3"
                      strokeLinecap="round"
                    />
                  </svg>
                </button>
              </div>
            </div>
          </div>
          <div className="grid">
            <div className="field span-6">
              <label>Nombre del cliente</label>
              <input id="bClient" placeholder="Nombre del cliente" />
            </div>
            <div className="field span-3">
              <label>Fecha</label>
              <input id="bDate" type="date" />
            </div>
            <div className="field span-3">
              <label>Validez</label>
              <input id="bValidity" readOnly defaultValue="48 horas" />
            </div>
            <div className="field span-6">
              <label>Domicilio</label>
              <input id="bAddress" />
            </div>
            <div className="field span-3">
              <label>Localidad</label>
              <input id="bCity" />
            </div>
            <div className="field span-3">
              <label>Tel.</label>
              <input id="bPhone" />
            </div>
          </div>
          <details className="billing-section">
            <summary>Datos de facturación</summary>
            <p className="subtle">
              Para uso interno. La cotización no emite una factura fiscal.
            </p>
            <div id="billingFields" className="grid">
              <ContactFields prefix="b" />
            </div>
          </details>
          <div className="add-article">
            <h3>Artículos</h3>
            <button
              className="btn secondary no-print"
              onClick={(event) => {
                app.current.addBudgetLine();
              }}
            >
              ＋ Agregar artículo
            </button>
          </div>
          <div className="model-picker">
            <div className="field">
              <label htmlFor="modelQuery">Buscar en el catálogo</label>
              <input
                type="search"
                autoComplete="off"
                id="modelQuery"
                placeholder="Producto, color o medida del adicional"
                onFocus={(event) => {
                  app.current.catalogRows();
                }}
                onInput={(event) => {
                  app.current.catalogRows();
                }}
                onKeyDown={(event) => {
                  if (event.key === "Escape")
                    document.getElementById("modelList").replaceChildren();
                }}
              />
            </div>
            <div id="modelList"></div>
          </div>
          <small id="modelStatus" role="status"></small>
          <div id="budgetLines"></div>
          <div
            className="card"
            style={{ margin: "14px 0", background: "#17171e" }}
          >
            <h3>Resumen interno de consumo estimado</h3>
            <p id="missingHours" className="yellow" role="status" hidden />
            <div id="budgetConsumption" className="muted">
              Agregá consumos por artículo para ver el total de materiales y
              electricidad.
            </div>
          </div>
          <div className="field">
            <label>Observaciones / condiciones visibles en el PDF</label>
            <textarea
              id="bNotes"
              placeholder="Tiempo estimado, forma de entrega, seña, etc."
            ></textarea>
          </div>
          <div className="row between">
            <div>
              <div className="muted">Total del presupuesto</div>
              <div className="stat yellow" id="budgetTotal">
                $ 0
              </div>
            </div>
            <div className="actions no-print">
              <button
                className="btn secondary"
                onClick={(event) => {
                  app.current.saveBudget(false);
                }}
              >
                <span id="saveQuoteLabel">Guardar presupuesto</span>
              </button>
              <button
                className="btn yellowbtn"
                onClick={(event) => {
                  app.current.saveBudget(true);
                }}
              >
                Guardar y descargar PDF
              </button>
            </div>
          </div>
        </div>
        <div className="card span-12">
          <h2>Presupuestos guardados</h2>
          <History app={app} />
        </div>
      </div>
    </section>
  );
}
export function Inventory({ app, view }) {
  return (
    <section
      id="inventory"
      className={view === "inventory" ? "view active" : "view"}
    >
      <Transfer app={app} section="stock" />
      <div className="grid">
        <div className="card span-5">
          <details id="newStock">
            <summary>Agregar material al inventario</summary>
            <div className="field">
              <label>Material / color</label>
              <input id="sName" placeholder="Ej. PLA negro" />
            </div>
            <div className="field">
              <label>Tipo</label>
              <select
                id="sType"
                onChange={(event) => {
                  app.current.stockMode();
                }}
              >
                <option>Filamento</option>
                <option>Adicional</option>
                <option>Embalaje</option>
                <option>Otro</option>
              </select>
            </div>
            <div className="field">
              <label id="qtyTitle">Rollos completos (unidades)</label>
              <input id="sQty" type="number" min="0" step="1" placeholder="0" />
            </div>
            <div id="extraPriceBox" hidden>
              <div className="field">
                <label>Precio por unidad ($)</label>
                <input
                  type="number"
                  id="extraCost"
                  step="0.01"
                  min="0"
                  placeholder="Costo del adicional"
                />
              </div>
            </div>
            <datalist id="brandNames"></datalist>
            <div id="rollFields">
              <div className="field">
                <label>Marca del filamento</label>
                <input
                  id="sBrand"
                  list="brandNames"
                  placeholder="Elegí una marca o escribí una nueva"
                />
              </div>
              <div className="field">
                <label>Precio de esta variante ($/kg)</label>
                <input id="sKg" type="number" min="0" step="0.01" />
                <small id="priceHint" className="subtle">
                  Dejá el precio vacío para usar el valor general de
                  Configuración.
                </small>
              </div>
              <div className="field">
                <label>Gramos netos por rollo</label>
                <input id="sWeight" type="number" min="1" defaultValue="1000" />
              </div>
              <div className="field">
                <label>Gramos sueltos de rollos abiertos</label>
                <input
                  id="sRest"
                  type="number"
                  min="0"
                  step="any"
                  placeholder="0"
                />
              </div>
              <p className="subtle">
                El stock se muestra en rollos equivalentes y gramos restantes.
                En el presupuesto ingresá los gramos por color.
              </p>
            </div>
            <button
              className="btn"
              onClick={(event) => {
                app.current.addStock();
              }}
            >
              ＋ Guardar material
            </button>
          </details>
          <div id="stockMsg" className="subtle" role="status"></div>
        </div>
        <div className="card span-7">
          <h2>Inventario actual</h2>
          <div id="stockTable" className="empty">
            Todavía no cargaste materiales.
          </div>
        </div>
        <div className="card span-12">
          <details>
            <summary>Necesidades de compra</summary>
            <div id="buyList" className="empty">
              Al confirmar pedidos aparecerán acá los faltantes.
            </div>
          </details>
        </div>
      </div>
    </section>
  );
}
export function Orders({ app, view }) {
  return (
    <section id="orders" className={view === "orders" ? "view active" : "view"}>
      <Transfer app={app} section="orders" />
      <div className="card">
        <h2>Pedidos confirmados</h2>
        <div className="muted" style={{ marginBottom: "14px" }}>
          Registrá la seña o el pago del pedido en efectivo, por transferencia o
          combinando ambos. Cerrar la producción conserva lo que resta cobrar.
        </div>
        <div id="orderList" className="empty">
          Todavía no hay pedidos confirmados.
        </div>
      </div>
    </section>
  );
}
export function Settings({ app, view, cloud }) {
  return (
    <section
      id="settings"
      className={view === "settings" ? "view active" : "view"}
    >
      <Transfer app={app} section="settings" />
      {view === "settings" && <VersionHistory {...cloud} />}
      <div className="grid">
        <div className="card span-6">
          <h2>Datos del emprendimiento</h2>
          <div className="field">
            <label>Nombre</label>
            <input defaultValue="Tus Ideas 3D" disabled />
          </div>
          <div className="field">
            <label>Teléfono comercial</label>
            <input id="bizphone" />
          </div>
          <div className="field">
            <label>Correo comercial</label>
            <input id="bizemail" />
          </div>
          <div className="field">
            <label>Instagram sin @</label>
            <input id="bizinstagram" />
          </div>
          <div className="field">
            <label htmlFor="setTax">CUIT/CUIL de Tus Ideas 3D</label>
            <input id="setTax" placeholder="Para recibos X" maxLength="13" />
          </div>
          <div className="field">
            <label htmlFor="setLegal">Nombre / Razón social</label>
            <input id="setLegal" type="text" />
          </div>
          <div className="field">
            <label htmlFor="setStreet">Domicilio comercial</label>
            <input id="setStreet" />
          </div>
          <div className="field">
            <label htmlFor="setTown">Localidad y provincia</label>
            <input id="setTown" />
          </div>
          <div className="field">
            <label htmlFor="setVat">Condición frente al IVA</label>
            <input id="setVat" type="text" />
          </div>
          <div className="field">
            <label htmlFor="setGross">Ingresos Brutos</label>
            <input id="setGross" type="text" />
          </div>
          <div className="field">
            <label htmlFor="setStart">Inicio de actividades</label>
            <input id="setStart" type="date" />
          </div>
          <div className="field">
            <label htmlFor="setKg">Precio general del filamento ($/kg)</label>
            <input
              id="setKg"
              type="number"
              min="0"
              step="0.01"
              defaultValue="25000"
            />
          </div>
          <div className="field">
            <label>Valor de referencia de máquina ($)</label>
            <input
              id="setMachine"
              type="number"
              min="0"
              defaultValue="853000"
            />
          </div>
          <div className="field">
            <label>Consumo eléctrico de máquina (W)</label>
            <input id="setWatts" type="number" min="0" defaultValue="120" />
          </div>
          <div className="field">
            <label>Precio de electricidad ($/kWh)</label>
            <input id="setKwh" type="number" min="0" defaultValue="140" />
          </div>
          <div className="field">
            <label>Margen de error (%)</label>
            <input
              id="setError"
              type="number"
              min="0"
              step="0.1"
              defaultValue="5"
            />
          </div>
          <p className="subtle">
            Estos valores se aplican automáticamente en la calculadora y no hace
            falta cargarlos en cada producto.
          </p>
          <button
            className="btn"
            onClick={(event) => {
              app.current.saveSettings();
            }}
          >
            Guardar configuración
          </button>
        </div>
        <div className="card span-6">
          <h2>Copia completa</h2>
          <p className="muted">
            Para trasladar todas las secciones juntas, exportá una copia
            completa. Importarla reemplaza los datos actuales y, si iniciaste
            sesión, los del taller compartido.
          </p>
          <div className="actions">
            <button
              className="btn secondary"
              onClick={(event) => {
                app.current.exportData();
              }}
            >
              Exportar copia de seguridad
            </button>
            <label className="btn secondary" htmlFor="importFile">
              Importar copia
            </label>
            <input
              id="importFile"
              type="file"
              accept="application/json"
              hidden
              onChange={(event) => {
                app.current.importData(event);
              }}
            />
          </div>
          <p className="subtle" style={{ marginTop: "14px" }}>
            Recomendación: exportá una copia antes de cambiar de dispositivo o
            navegador.
          </p>
          <div className="item" style={{ border: "1px solid #98525a" }}>
            <h3>Empezar de cero</h3>
            <p className="subtle">
              Se borrarán presupuestos, recibos asociados, pedidos, señas y
              pagos de este navegador. Los PDF descargados se conservan.
            </p>
            <div className="field">
              <label htmlFor="wipeMode">Elegí qué limpiar</label>
              <select
                id="wipeMode"
                onChange={(event) => {
                  app.current.cancelWipe();
                }}
              >
                <option value="sales">Solo presupuestos y pedidos</option>
                <option value="all">Todos los datos y ajustes</option>
              </select>
            </div>
            <p id="wipeHint" className="subtle">
              Conserva clientes, configuración y stock físico actual. Libera las
              reservas. Los consumos de pedidos terminados no se revierten.
            </p>
            <button
              className="btn secondary small"
              onClick={(event) => {
                app.current.prepareWipe();
              }}
            >
              Descargar respaldo y continuar
            </button>
            <div id="wipeStep" hidden>
              <p id="wipeInfo"></p>
              <p>
                Verificá que se haya descargado el archivo JSON. Para confirmar
                escribí BORRAR.
              </p>
              <div className="field">
                <input
                  aria-label="Confirmar borrado"
                  autoComplete="off"
                  id="wipeText"
                  placeholder="BORRAR"
                />
              </div>
              <div className="actions">
                <button
                  className="btn danger"
                  onClick={(event) => {
                    app.current.applyWipe();
                  }}
                >
                  Confirmar limpieza
                </button>
                <button
                  className="btn secondary"
                  onClick={(event) => {
                    app.current.cancelWipe();
                  }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
export function Options() {
  return (
    <>
      <datalist id="optionsDoc">
        <option>DNI</option>
        <option>CUIT</option>
        <option>CUIL</option>
        <option>Pasaporte</option>
      </datalist>
      <datalist id="optionsIva">
        <option>Consumidor final</option>
        <option>Monotributista</option>
        <option>Responsable inscripto</option>
        <option>Exento</option>
      </datalist>
      <datalist id="optionsPayment">
        <option>Contado</option>
        <option>Transferencia</option>
        <option>Cuenta corriente</option>
      </datalist>
      <datalist id="brandNames"></datalist>
      <datalist id="extras"></datalist>
      <datalist id="names"></datalist>
    </>
  );
}
