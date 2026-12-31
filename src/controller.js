import { orderBalance } from "./payments.js";
import { makePDF } from "./pdf.js";
export function attach(db, navigate, refresh) {
  const $ = (id) => document.getElementById(id);
  const money = (n) =>
    new Intl.NumberFormat("es-AR", {
      style: "currency",
      currency: "ARS",
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(Number(n) || 0);
  const uid = () =>
    Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  let data = db.data;
  data.settings = {
    machine: 853000,
    watts: 120,
    kwh: 140,
    error: 5,
    ...(data.settings || {}),
  };
  let currentCalc = null, quoteEdit = null;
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
  const keys = Object.keys(fields);
  data.clients ??= [];
  let editing = "",
    selected = "";
  const readPerson = (p) =>
    Object.fromEntries(keys.map((k) => [k, $(p + k).value.trim()]));
  function refreshChip() {
    const name = $("bClient").value.trim();
    $("selectedName").textContent = name || "Cliente seleccionado";
    $("clientChip").hidden = !name && !selected;
  }
  $("bClient").addEventListener("input", refreshChip);
  function fillPerson(p, obj = {}) {
    for (const k of keys) $(p + k).value = obj[k] || "";
    if (p === "a") {
      editing = obj.id || "";
      $("editTitle").textContent = editing ? "Editar cliente" : "Nuevo cliente";
    } else {
      selected = obj.id || "";
      $("lookup").value = "";
      $("matches").innerHTML = "";
      refreshChip();
    }
  }
  const norm = (t) =>
    t
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f\s.()+-]/g, "");
  function clientsList(p) {
    const q = norm($(p === "a" ? "findClient" : "lookup").value);
    const rows = data.clients
      .filter((c) => keys.some((k) => norm(c[k] || "").includes(q)))
      .sort((a, b) => a.Client.localeCompare(b.Client, "es"));
    const el = $(p === "a" ? "contacts" : "matches");
    el.replaceChildren();
    if (!rows.length)
      el.textContent = data.clients.length
        ? "No se encontraron clientes."
        : "Todavía no hay clientes agendados.";
    for (const c of rows) {
      if (p === "b") {
        const chip = document.createElement("button");
        chip.type = "button";
        const info = [c.City, c.Phone || c.Email || c.Number]
          .filter(Boolean)
          .join(" · ");
        chip.innerHTML =
          "<span><b>" +
          escapeHtml(c.Client) +
          "</b>" +
          (info ? "<small>" + escapeHtml(info) + "</small>" : "") +
          "</span>";
        chip.onclick = () => fillPerson("b", c);
        el.append(chip);
        continue;
      }
      const row = document.createElement("div");
      row.className = "item";
      row.innerHTML =
        "<b>" +
        escapeHtml(c.Client) +
        '</b><div class="subtle">' +
        escapeHtml(
          [c.City, c.Phone, c.Email, c.Number].filter(Boolean).join(" · "),
        ) +
        '</div><div class="actions" style="margin-top:8px"></div>';
      function action(t, fn, style = "secondary") {
        const btn = document.createElement("button");
        btn.className = "btn small " + style;
        btn.textContent = t;
        btn.onclick = fn;
        row.lastChild.append(btn);
      }
      action(
        p === "a" ? "Usar en presupuesto" : "Seleccionar",
        () => {
          fillPerson("b", c);
          showView("budgets");
          window.scrollTo(0, 0);
        },
        "yellowbtn",
      );
      if (p === "a") {
        action("Editar", () => {
          fillPerson("a", c);
          $("aClient").focus();
        });
        action(
          "Eliminar",
          () => {
            if (
              confirm(
                "¿Eliminar a " +
                  c.Client +
                  " de la agenda? Se conservan las cotizaciones anteriores.",
              )
            ) {
              data.clients = data.clients.filter((x) => x.id !== c.id);
              if (editing === c.id) fillPerson("a");
              if (selected === c.id) {
                selected = "";
                refreshChip();
              }
              persist();
            }
          },
          "danger",
        );
      }
      el.append(row);
    }
  }
  function savePerson(p, use = false) {
    const c = readPerson(p),
      id = p === "a" ? editing : selected;
    if (!c.Client) return $(p + "Client").focus();
    if (!$(p + "Email").reportValidity()) return;
    const dupe = data.clients.find(
      (x) =>
        x.id !== id &&
        ((c.Number &&
          norm(x.Number || "") === norm(c.Number) &&
          norm(x.Doc || "") === norm(c.Doc)) ||
          (!c.Number &&
            !x.Number &&
            norm(c.Client) === norm(x.Client) &&
            norm(c.Phone) === norm(x.Phone || ""))),
    );
    if (dupe)
      return alert(
        "Ya existe una ficha con esos datos. Buscala en Clientes para editarla.",
      );
    if (
      id &&
      p === "b" &&
      !confirm("¿Actualizar los datos del cliente seleccionado en la agenda?")
    )
      return;
    c.id = id || uid();
    data.clients = [c, ...data.clients.filter((x) => x.id !== id)];
    $("findClient").value = "";
    persist();
    if (p === "a") fillPerson("a");
    if (use || p === "b") {
      fillPerson("b", c);
      showView("budgets");
      window.scrollTo(0, 0);
    }
    $("savedClient").textContent = "Guardado · " + c.Client;
    if (p === "b") refreshChip();
  }
  function persist() {
    const write = db.save(data);
    renderAll();
    return write;
  }
  function showView(v) {
    navigate(v);
    if (v === "catalog") renderCatalog();
    if (v === "budgets") renderBudgetHistory();
    if (v === "inventory") renderStock();
    if (v === "orders") renderOrders();
  }
  function calculate() {
    let g = +$("cGrams").value || 0,
      q = +$("cQty").value || 1,
      rawHours = Math.max(0, Number($("cHours").value.replace(",", "."))),
      h = Math.ceil(rawHours),
      w = data.settings.watts,
      fp = +$("cFilPrice").value || 0,
      kp = data.settings.kwh,
      m = data.settings.machine,
      ex = +$("cExtras").value || 0,
      err = data.settings.error / 100,
      mult = Math.max(2, +$("cMultiplier").value || 2);
    if (
      !Number.isFinite(h) ||
      !Number.isInteger(q) ||
      +$("cQty").value < 1 ||
      Math.min(g, fp, ex) < 0
    )
      return alert("Revisá horas, cantidades y precios.");
    $("calcResult").className = "";
    $("cHours").value = h;
    let filament = (g / 1000) * fp,
      electric = ((h * w) / 1000) * kp,
      wear = h * m * (8 / (4.25 * 853000)),
      base = filament + electric + wear,
      error = base * err,
      production = base + error,
      cost = production + ex,
      extraProfit = ex * 0.5,
      price = production * mult + ex + extraProfit;
    currentCalc = {
      g,
      h,
      w,
      fp,
      ex,
      name: $("cName").value,
      qty: q,
      cost,
      price,
      mult,
      filament,
      electric,
      wear,
      error,
    };
    $("calcResult").innerHTML =
      `<div class="item"><div class="muted">Costo estimado por unidad</div><div class="stat">${money(cost)}</div></div><div class="item row between"><span>Filamento</span><b>${money(filament)}</b></div><div class="item row between"><span>Electricidad</span><b>${money(electric)}</b></div><div class="item row between"><span>Amortización estimada</span><b>${money(wear)}</b></div><div class="item row between"><span>Gastos adicionales</span><b>${money(ex)}</b></div><div class="item row between"><span>Margen de error de fabricación</span><b>${money(error)}</b></div><div class="item row between"><span>Precio de venta por unidad</span><b class="stat yellow">${money(price)}</b></div><div class="item row between split" style="--accent:var(--yellow)"><span>Gastos</span><b>${money(cost)}</b></div><div class="item row between split" style="--accent:var(--green)"><span>Ganancia<small style="display:block">Incluye ${money(extraProfit)} por adicionales</small></span><b class="green">${money(production * Math.min(1, Math.max(0, mult - 1)) + extraProfit)}</b></div><div class="item row between split" style="--accent:var(--pink)"><span>Fondo de ahorro</span><b class="pink">${money(Math.max(mult - 2, 0) * production)}</b></div><button class="btn secondary" style="margin-top:12px" onclick="useCalcInBudget()">Pasar a presupuesto</button><p class="subtle">Amortización provisional calibrada para replicar el cálculo de referencia anterior; debe revisarse con la vida útil real de la máquina.</p>`;
  }
  function useCalcInBudget() {
    let l =
      [...document.querySelectorAll(".budget-line")].find(
        (row) =>
          !row.dataset.hours &&
          !row.querySelector(".line-name").value &&
          !row.querySelector(".material-line:not(.fixed-power)") &&
          !+row.querySelector(".line-price").value &&
          +row.querySelector(".line-qty").value === 1,
      ) || addBudgetLine();
    if (currentCalc.ex) {
      const box = document.createElement("div");
      box.className = "field";
      box.innerHTML =
        '<label>Adicionales de la calculadora por unidad ($)</label><input class="other-cost" type="number" min="0" step="any" oninput="updateBudgetTotal()"><small class="subtle">Sin reserva de stock. Si cargás el mismo adicional como material, dejá este importe en cero.</small>';
      box.querySelector("input").value = currentCalc.ex;
      l.querySelector(".materials").after(box);
    }
    l.dataset.mult = String(currentCalc.mult);
    l.dataset.hours = String(currentCalc.h);

    l.querySelector(".line-name").value = currentCalc.name;
    l.querySelector(".line-qty").value = currentCalc.qty;
    l.querySelector(".line-price").value = currentCalc.price.toFixed(2);
    const { g, h, w, fp } = currentCalc;
    function fill(n, amount, unit, price) {
      const d = addMaterial(l),
        [a, b, c, r] = d.querySelectorAll("input,select");
      a.value = n;
      b.value = amount;
      c.value = unit;
      r.value = price;
      d.oninput({ target: c });
    }
    if (g) fill(selectedStock()?.name || "", g, "g", fp);

    updateBudgetTotal();
    showView("budgets");
  }
  const productTypes = {
    cup: "Vaso / chop",
    key: "Llavero",
    plain: "Sin agregados",
  };
  function typeOfLine(l) {
    if (Object.hasOwn(productTypes, l.productType)) return l.productType;
    if (/\bllaver(os?|itos?)\b/i.test(l.name)) return "key";
    if (
      /\b(vasos?|vasitos?|chopp?s?|chopp?es|jarros?|chopp?eras?)\b/i.test(
        l.name,
      )
    )
      return "cup";
    return l.front || l.back || l.stage0 ? "cup" : "plain";
  }
  function typeOptions(t) {
    return Object.entries(productTypes)
      .map(
        ([k, v]) =>
          `<option value="${k}" ${k === t ? "selected" : ""}>${v}</option>`,
      )
      .join("");
  }
  function changeTracking(oid, lid, t) {
    const o = data.orders.find((x) => x.id === oid);
    if (o.status === "Terminado" || !Object.hasOwn(productTypes, t)) return;
    o.lines.find((x) => x.id === lid).productType = t;
    persist();
  }
  function completeLine(l) {
    l.finished = true;
    l.done = l.qty;
  }
  function trackingPanel(o, l) {
    const t = typeOfLine(l),
      locked = o.status === "Terminado" ? "disabled" : "";
    const ids = "'" + o.id + "','" + l.id + "'";
    return `<div class="grid" style="margin-top:12px"><div class="field span-4"><label>Tipo de producto</label><select class="track-type" ${locked} onchange="changeTracking(${ids},this.value)">${typeOptions(t)}</select></div>
 <div class="field span-4"><label>Unidades fabricadas · ${l.done || 0}/${l.qty}</label><input type="number" min="0" max="${l.qty}" value="${l.done || 0}" onchange="setCount(${ids},'done',this.value)"></div></div>`;
  }

  let editingModel = null,
    photo = "",
    photoVersion = 0;
  const modelKey = (m) =>
    JSON.stringify([
      norm(m.name),
      m.materials
        .filter((x) => x.unit === "u")
        .map((x) => norm(x.name))
        .sort(),
    ]);
  const rateKey = (m) => JSON.stringify([m.name.trim().toLowerCase(), m.unit]);
  function estimate(m) {
    const cfg = data.settings,
      h = Math.ceil(m.hours || 0);
    let base =
        h *
        ((cfg.watts * cfg.kwh) / 1000 + (cfg.machine * 8) / (4.25 * 853000)),
      extras = 0;
    for (const x of m.materials) {
      if (!Number.isFinite(x.rate) || !(x.per > 0)) return null;
      if (x.unit === "g") base += (x.rate * x.per) / 1000;
      else extras += x.rate * x.per;
    }
    base *= 1 + cfg.error / 100;
    return {
      cost: base + extras,
      suggested: base * (m.mult || 3) + extras * 1.5,
    };
  }
  function photoHtml(src) {
    return /^data:image\/jpeg;base64,[a-zA-Z0-9+/=]+$/.test(src)
      ? '<img alt="Foto del producto" src="' + src + '">'
      : "<span>Sin foto</span>";
  }
  function renderCatalog() {
    refresh();
  }
  function commitModels(models, msg) {
    db.save({ ...data, models });
    data.models = models;
    $("catForm").hidden = true;
    $("modelList").replaceChildren();
    $("catSearch").value = "";
    $("catMsg").textContent = msg;
    renderCatalog();
    return true;
  }
  function removeModel(i) {
    if (
      confirm(
        "¿Eliminar esta variante del catálogo? Los presupuestos se conservan.",
      )
    )
      commitModels(
        data.models.filter((_, j) => i !== j),
        "Variante eliminada",
      );
  }
  function setPhoto(src) {
    photoVersion++;
    photo = src;
    $("photoBox").innerHTML = photoHtml(src);
    $("photoFile").value = "";
    $("catSave").disabled = false;
  }
  async function choosePhoto(input) {
    const file = input.files[0];
    if (!file) return;
    const version = ++photoVersion;
    $("catSave").disabled = true;
    try {
      const img = await createImageBitmap(file);
      if (version !== photoVersion) {
        img.close();
        return;
      }
      const canvas = document.createElement("canvas"),
        scale = Math.min(1, 480 / Math.max(img.width, img.height));
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "white";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      img.close();
      setPhoto(canvas.toDataURL("image/jpeg", 0.76));
    } catch {
      if (version === photoVersion) {
        setPhoto(photo);
        alert("Probá con una foto JPG o PNG.");
      }
    }
  }
  function editProduct(i, copy = false) {
    const m = data.models?.[i];
    editingModel = copy ? null : m;
    $("catMsg").textContent = "";
    $("catForm").hidden = false;
    $("catTitle").textContent = copy
      ? "Nueva variante"
      : m
        ? "Editar producto"
        : "Nuevo producto";
    $("catName").value = m?.name || "";
    $("catHours").value = m?.hours ?? 0;
    $("catPrice").value = m?.price ?? "";
    $("catMult").value = m?.mult || 3;
    $("catType").innerHTML =
      '<option value="auto">Automático</option>' + typeOptions(m?.productType);
    setPhoto(m?.photo || "");
    $("components").replaceChildren();
    for (const x of m?.materials || []) addComponent(x);
    updateEstimate();
    $("catName").focus();
  }
  function kgPrice(name) {
    const m = matchStock(name);
    return m?.unit === "g" && Number.isFinite(m.kgPrice)
      ? m.kgPrice
      : data.settings.kg;
  }
  function selectedStock() {
    return data.stock.find(
      (x) => x.id === $("calcStock").value && x.unit === "g",
    );
  }
  function syncCalcPrice() {
    $("cFilPrice").value = kgPrice(selectedStock()?.name || "");
    if (currentCalc) calculate();
  }
  function filamentName(base, brand) {
    return brand ? base + " · " + brand : base;
  }
  function syncFilamentFields() {
    for (const model of data.models || [])
      for (const m of model.materials)
        if (m.unit === "g") m.rate = kgPrice(m.name);
    for (const row of document.querySelectorAll(
      "#components .material-line,.materials .material-line",
    )) {
      const [name, q, u, r] = row.querySelectorAll("input,select");
      if (u.value === "g" && !row.savedName) r.value = kgPrice(name.value);
    }
    if (!$("catForm").hidden) updateEstimate();
    updateBudgetTotal();
  }
  function syncExtras() {
    syncFilamentFields();
    for (const m of data.models || [])
      for (const item of m.materials) {
        if (item.unit !== "u") continue;
        const rate = matchStock(item.name)?.unitCost;
        if (Number.isFinite(rate)) item.rate = rate;
      }
    for (const d of document.querySelectorAll(".insert-row")) {
      const [n, q, u, r] = d.querySelectorAll("input,select");
      if (d.savedName) continue;
      const v = matchStock(n.value)?.unitCost;
      if (Number.isFinite(v)) r.value = v;
    }
    if (!$("catForm").hidden) updateEstimate();
    updateBudgetTotal();
  }
  function additionalRate(name) {
    const price = matchStock(name)?.unitCost;
    if (Number.isFinite(price)) return price;
    return (
      (data.models || [])
        .flatMap((m) => m.materials)
        .find(
          (a) =>
            a.unit === "u" &&
            a.name.trim().toLowerCase() === name.trim().toLowerCase(),
        )?.rate ?? ""
    );
  }
  function addComponent(x = {}) {
    x = { ...x, insert: x.insert || x.unit === "u" };
    const d = document.createElement("div");
    d.className = "material-line" + (x.insert ? " insert-row" : "");
    d.innerHTML = `<label>${x.insert ? "Adicional" : "Material / color"}<input required list="names"></label><label>Cantidad<input required type="number" min="0.000001" step="any"></label><label>Medida<select><option value="g">Gramos</option><option value="u">Unidades</option></select></label><label><span></span><input type="number" min="0" step="any" placeholder="Pendiente"></label><button type="button" class="btn danger small" aria-label="Quitar insumo">×</button>`;
    const [name, qty, unit, cost] = d.querySelectorAll("input,select");
    name.value = x.name || "";
    qty.value = x.per ?? "";
    unit.value = x.unit || "g";
    unit.disabled = !!x.insert;
    cost.value = x.rate ?? "";
    cost.required = !!x.insert;
    name.setAttribute("list", x.insert ? "extras" : "names");
    unit.value = x.insert ? "u" : "g";
    unit.disabled = true;
    d.querySelector("span").textContent = x.insert
      ? "Precio / unidad"
      : "Precio / kg";
    if (x.insert) {
      cost.value = matchStock(name.value)?.unitCost ?? x.rate ?? "";
      qty.step = "1";
      qty.min = "1";
      name.oninput = () => (cost.value = additionalRate(name.value));
    } else {
      cost.readOnly = true;
      name.oninput = () => (cost.value = kgPrice(name.value));
      cost.value = kgPrice(name.value);
    }
    d.querySelector("button").onclick = () => {
      d.remove();
      updateEstimate();
    };
    $("components").append(d);
    updateEstimate();
  }
  function draftProduct() {
    const materials = [...$("components").children].map((d) => {
      const [n, q, u, r] = d.querySelectorAll("input,select");
      return {
        name: n.value.trim(),
        per: +q.value,
        unit: u.value,
        rate: r.value === "" ? null : +r.value,
        kind: "stock",
        insert: d.classList.contains("insert-row"),
      };
    });
    return {
      name: $("catName").value.trim(),
      productType: $("catType").value,
      hours: +$("catHours").value,
      price: +$("catPrice").value,
      mult: +$("catMult").value,
      photo,
      materials,
    };
  }
  function updateEstimate() {
    const e = estimate(draftProduct());
    $("catCost").textContent = e
      ? "Costo estimado " + money(e.cost) + " · Sugerido " + money(e.suggested)
      : "Completá cantidades y costos para calcular el sugerido.";
  }
  $("catForm").oninput = updateEstimate;
  $("catForm").onsubmit = (e) => {
    e.preventDefault();
    const m = draftProduct(),
      all = [...(data.models || [])];
    if (
      !m.name ||
      m.materials.some(
        (x) =>
          !x.name || (matchStock(x.name) && matchStock(x.name).unit !== x.unit),
      )
    )
      return alert("Revisá los nombres y las medidas del inventario.");
    if (all.some((a) => a !== editingModel && modelKey(a) === modelKey(m)))
      return alert(
        "Ya existe este producto con ese adicional. Cambiá el nombre o la medida.",
      );
    if (editingModel && !all.includes(editingModel))
      return alert("Volvé a abrir la variante desde el catálogo.");
    if (editingModel) all[all.indexOf(editingModel)] = m;
    else all.unshift(m);
    commitModels(all, "Guardado · " + m.name);
  };
  function catalogRows() {
    const q = norm($("modelQuery").value),
      box = $("modelList");
    box.replaceChildren();
    if (!q) return;
    for (const m of data.models || []) {
      if (
        !norm([m.name, ...m.materials.map((x) => x.name)].join(" ")).includes(q)
      )
        continue;
      const row = document.createElement("button");
      row.type = "button";
      const title = document.createElement("strong"),
        info = document.createElement("small");
      title.textContent = m.name + " · " + money(m.price);
      info.textContent = m.materials
        .map((x) => x.name + " · " + x.per + " " + x.unit)
        .join(" / ");
      row.append(title, info);
      row.onclick = () => loadModel(m);
      box.append(row);
    }
    if (!box.children.length) box.textContent = "Sin coincidencias";
  }
  const events = new AbortController();
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.target.closest(".model-picker")) $("modelList").replaceChildren();
    },
    { signal: events.signal },
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "Escape") $("modelList").replaceChildren();
    },
    { signal: events.signal },
  );
  function newInsert(btn, focus = true) {
    const line = btn.closest(".budget-line");

    const row = addMaterial(line);
    row.classList.add("insert-row");
    const [name, count, unit, price] = row.querySelectorAll("input,select");
    name.parentElement.firstChild.nodeValue = "Adicional";
    name.placeholder = "Ej. Aluminio 500 ml";
    count.value = 1;
    unit.value = "u";
    unit.disabled = true;
    name.setAttribute("list", "extras");
    price.readOnly = false;
    price.value = "";
    price.placeholder = "Costo por unidad";
    row.oninput = (e) => {
      unit.value = "u";
      if (e.target === name) price.value = additionalRate(name.value);
      updateBudgetTotal();
    };
    row.querySelector("span").textContent = "Costo / unidad";
    if (focus && !line.querySelector(".line-body").hidden)
      name.focus({ preventScroll: true });
    return row;
  }
  function saveModel(btn) {
    const line = btn.closest(".budget-line"),
      fields = [...line.querySelectorAll(".materials .material-line")];
    const model =
      readBudget().lines[
        [...document.querySelectorAll(".budget-line")].indexOf(line)
      ];
    model.name = line.querySelector(".line-name").value.trim();
    if (!model.name || !Number.isFinite(model.price) || model.price < 0)
      return alert("Revisá el nombre y el precio de venta.");
    if (fields.length !== model.materials.length)
      return alert("Completá o quitá las filas de material vacías.");
    for (const [i, m] of model.materials.entries()) {
      m.insert = fields[i].classList.contains("insert-row");
      if (
        !(m.per > 0) ||
        m.rate < 0 ||
        (m.unit === "u" && !Number.isInteger(m.per)) ||
        (m.insert && m.rate == null)
      )
        return alert("Revisá las cantidades y el costo del adicional.");
      const stock = matchStock(m.name);
      if (stock && stock.unit !== m.unit)
        return alert("La medida de " + m.name + " no coincide con Inventario.");
    }
    const saved = {
      name: model.name,
      price: model.price,
      productType: model.productType,
      hours: model.energy.hours,
      materials: model.materials,
    };
    const key = (m) =>
      JSON.stringify([
        norm(m.name),
        m.materials
          .filter((x) => x.unit === "u")
          .map((x) => norm(x.name))
          .sort(),
      ]);
    data.models ??= [];
    if (line.dataset.mult) saved.mult = Number(line.dataset.mult);
    const pos = data.models.findIndex((x) => key(x) === key(saved));
    if (
      pos >= 0 &&
      !confirm(
        "¿Actualizar esta variante con los valores actuales? Los presupuestos anteriores se conservan.",
      )
    )
      return;
    const next = [...data.models];
    if (pos >= 0) next[pos] = { ...next[pos], ...saved };
    else next.unshift(saved);
    if (!commitModels(next, "Producto guardado")) return;
    $("modelList").replaceChildren();
    $("modelStatus").textContent = "Guardado · " + saved.name;
    btn.textContent = "Guardado ✓";
    setTimeout(() => (btn.textContent = "Guardar en catálogo"), 1800);
  }
  function loadModel(m) {
    const line =
      [...document.querySelectorAll(".budget-line")].find(
        (l) =>
          !l.dataset.hours &&
          !l.querySelector(".line-name").value &&
          !l.querySelector(".materials .material-line") &&
          !+l.querySelector(".line-price").value,
      ) || addBudgetLine();
    line.dataset.mult = String(m.mult || 3);
    line.querySelector(".line-name").value = m.name;
    line.dataset.productType = m.productType || "auto";
    line.querySelector(".line-price").value = m.price;
    line.dataset.hours = String(m.hours || 0);
    for (const item of m.materials) {
      const row =
        item.unit === "u" ? newInsert(line, false) : addMaterial(line);
      const [name, count, unit, rate] = row.querySelectorAll("input,select");
      name.value = item.name;
      count.value = item.per;
      unit.value = item.unit;
      rate.value =
        item.unit === "g"
          ? kgPrice(item.name)
          : (matchStock(item.name)?.unitCost ?? item.rate ?? "");
      row.oninput({ target: unit });
    }
    updateBudgetTotal();
    $("modelQuery").value = "";
    $("modelList").replaceChildren();
    $("modelStatus").textContent = "";
    foldLine(line, true);
    $("modelQuery").focus({ preventScroll: true });
  }

  function foldLine(line, closed) {
    line.querySelector(".line-body").hidden = closed;
    line
      .querySelector(".line-toggle")
      .setAttribute("aria-expanded", String(!closed));
  }
  function addBudgetLine() {
    let d = document.createElement("div");
    d.className = "item budget-line";
    d.innerHTML = `<div class="line-head"><button type="button" class="line-toggle" aria-expanded="true" onclick="foldLine(this.closest('.budget-line'),this.getAttribute('aria-expanded')==='true')"><strong class="line-title"></strong><span class="line-value"></span></button><button class="btn danger small no-print" onclick="this.closest('.budget-line').remove();updateBudgetTotal()">Quitar</button></div><div class="line-body"><div class="grid"><div class="field span-5"><label>Producto</label><input class="line-name" oninput="updateBudgetTotal()" placeholder="Ej. Vaso cervecero"></div><div class="field span-2"><label>Cantidad</label><input class="line-qty" type="number" min="1" value="1" oninput="updateBudgetTotal()"></div><div class="field span-2"><label>Valor unitario ($)</label><input class="line-price" step="0.01" type="number" min="0" value="0" oninput="updateBudgetTotal()"></div><div class="field span-3"><label>Subtotal</label><div class="stat line-subtotal">$ 0</div></div></div><div class="row between"><b class="subtle">Consumo estimado por unidad</b><button class="btn secondary small no-print" onclick="addMaterial(this)">＋ Material</button></div><div class="materials"></div><div class="model-actions"><button class="btn small secondary" onclick="newInsert(this)">＋ Adicional</button><button class="btn small secondary" onclick="saveModel(this)">Guardar en catálogo</button></div><p class="subtle">Para reservar stock, el nombre del material debe coincidir con el inventario. Filamento en gramos; adicionales en unidades.</p></div>`;
    const hours = document.createElement("div");
    hours.className = "field span-4";
    hours.innerHTML = '<label>Horas de impresión por unidad<input class="quote-hours" type="number" min="0" step="any" placeholder="Sin cargar"></label>';
    hours.oninput = () => {
      d.dataset.hours = hours.querySelector("input").value;
      updateBudgetTotal();
    };
    d.querySelector(".line-body .grid").append(hours);
    $("budgetLines").appendChild(d);
    updateBudgetTotal();
    return d;
  }
  const matchStock = (name) =>
    data.stock.find((s) => s.name.toLowerCase() === name.trim().toLowerCase());
  function addMaterial(btn) {
    const d = document.createElement("div");
    d.className = "material-line";
    d.innerHTML = `<label>Material / color<input class="mat-name" list="names" placeholder="Ej. PLA negro"></label><label>Por unidad<input class="mat-qty" type="number" min="0" step="any"></label><label>Medida<select class="mat-unit"><option value="g">Gramos</option><option value="u">Unidades</option></select></label><label><span>Precio / kg</span><input type="number" min="0" step="any" class="rate" placeholder="Sin costo cargado"></label><button class="btn danger small" onclick="this.parentElement.remove();updateBudgetTotal()">×</button>`;
    btn.closest(".budget-line").querySelector(".materials").appendChild(d);
    const [name, q, u, r] = d.querySelectorAll("input,select");
    u.disabled = true;
    r.readOnly = true;
    r.value = kgPrice(name.value);
    d.oninput = (e) => {
      u.value = "g";
      r.value = d.savedName === name.value ? d.savedRate : kgPrice(name.value);
      d.querySelector("span").textContent =
        "Precio / " + { g: "kg", u: "unidad" }[u.value];
      updateBudgetTotal();
    };
    return d;
  }
  function fixedPower(el) {
    const hours = Math.ceil(Math.max(0, Number(el.dataset.hours ?? 0) || 0));
    if (el.savedEnergy && hours === el.savedEnergy.hours) return el.savedEnergy;
    return {
      hours,
      per: (hours * data.settings.watts) / 1000,
      rate: data.settings.kwh,
    };
  }
  function summary(b) {
    const map = new Map();
    for (const l of b.lines)
      for (const m of l.energy
        ? [...l.materials.filter(m => m.unit !== "kwh" && m.kind !== "energy"), { ...l.energy, name: "Electricidad", unit: "kwh" }]
        : l.materials) {
        const k = m.name.toLowerCase() + m.unit;
        const x = map.get(k) || { name: m.name, unit: m.unit, qty: 0, cost: 0 };
        x.qty += m.per * l.qty;
        if (m.rate == null) x.unknown = true;
        else x.cost += (m.per * l.qty * m.rate) / (m.unit === "g" ? 1000 : 1);
        map.set(k, x);
      }
    const other = b.lines.reduce((v, l) => v + (l.otherCost || 0) * l.qty, 0);
    if (other)
      map.set("calc-extra", {
        name: "Adicionales de la calculadora",
        qty: 1,
        unit: "total",
        cost: other,
      });
    const rows = [...map.values()];
    if (!rows.length) return "Sin consumos cargados.";
    const row = (label, value) =>
      `<div class="row between"><span>${label}</span><b>${value}</b></div>`;
    const items = rows.map(x => row(
      `${x.unit === "kwh" ? "Gasto fijo · Electricidad" : escapeHtml(x.name)} · ${+x.qty.toFixed(6)} ${x.unit === "kwh" ? "kWh" : escapeHtml(x.unit)}`,
      x.unknown ? "Precio pendiente" : money(x.cost),
    )).join("");
    const result = quoteCosts(b);
    const values = b.breakdown === undefined ? result?.amounts : b.breakdown;
    const total = row("Total de gastos", values ? money(values[0]) : "Pendiente");
    if (rows.some(x => x.unknown) || !result || !values)
      return items + "<hr>" + row("Desgaste de impresoras", "Pendiente") +
        row("Margen de error", "Pendiente") + total;

    const subtotal = Math.round(rows.reduce((sum, x) => sum + x.cost, 0) * 100);
    const base = items + "<hr>" + row("Subtotal de consumos", money(subtotal / 100));
    const difference = Math.round(values[0] * 100) - subtotal;
    if (values[0] !== result.amounts[0])
      return base + row("Desgaste y margen de error", money(difference / 100)) +
        '<small class="subtle">El registro original no permite separar estos dos importes.</small><hr>' + total;
    const wear = Math.round(result.wear * 100);
    return base + row("Desgaste de impresoras", money(wear / 100)) +
      row("Margen de error · " + escapeHtml(result.rate) + " %", money((difference - wear) / 100)) +
      "<hr>" + total;
  }
  function updateBudgetTotal() {
    const b = readBudget();
    document
      .querySelectorAll(".line-subtotal")
      .forEach(
        (el, i) => (el.textContent = money(b.lines[i].qty * b.lines[i].price)),
      );
    document.querySelectorAll(".budget-line").forEach((line, i) => {
      const item = b.lines[i];
      const input = line.querySelector(".quote-hours");
      if (document.activeElement !== input) input.value = line.dataset.hours || "";
      line.querySelector(".line-title").textContent =
        line.querySelector(".line-name").value.trim() || "Nuevo producto";
      line.querySelector(".line-value").textContent =
        item.qty +
        " × " +
        money(item.price) +
        " · " +
        money(item.qty * item.price);
    });
    $("budgetTotal").textContent = money(b.total);
    $("budgetConsumption").innerHTML = summary(b);
    const missing = b.lines.filter(l => !l.energy.hours).map(l => l.name);
    $("missingHours").hidden = !missing.length;
    $("missingHours").textContent = missing.length
      ? "Sin horas de impresión: " + missing.join(", ") + ". Revisá la electricidad y el desgaste antes de guardar." : "";
  }
  function newBudget() {
    quoteEdit = null;
    $("quoteHeading").textContent = "Nuevo presupuesto";
    $("saveQuoteLabel").textContent = "Guardar presupuesto";
    $("cancelQuote").hidden = true;
    $("bDate").readOnly = false;
    $("modelList").replaceChildren();
    $("modelQuery").value = "";
    $("modelStatus").textContent = "";
    fillPerson("b");
    $("budgetLines").innerHTML = "";
    $("bAddress").value = "";
    $("bCity").value = "";
    $("bPhone").value = "";
    $("bClient").value = "";
    $("bDate").value = new Date().toLocaleDateString("sv-SE");
    $("bNotes").value = "";
    updateBudgetTotal();
  }
  function linkedQuote(id) {
    const b = data.budgets.find(x => x.id === id);
    const o = data.orders.find(x => x.budgetId === id);
    return { b, o, revision: JSON.stringify([b, o]) };
  }
  function editQuote(id) {
    const { b, o, revision } = linkedQuote(id);
    if (!b && !o) return;
    if (o?.status === "Terminado")
      return alert("Pedido cerrado. El stock físico ya fue descontado.");
    if (!o && b.status === "Pedido confirmado")
      return alert("Importá también Producción para actualizar las reservas de este pedido.");
    if ((quoteEdit || $("budgetLines").children.length || $("bClient").value || $("bNotes").value)
      && !confirm("¿Descartar el borrador actual y abrir esta cotización?")) return;
    const source = o || b;
    newBudget();
    quoteEdit = { id, revision };
    $("quoteHeading").textContent = (o ? "Editar pedido #" : "Editar presupuesto #") + source.number;
    $("saveQuoteLabel").textContent = "Guardar cambios";
    $("cancelQuote").hidden = false;
    $("bDate").value = b?.date || o?.quoteDate || "";
    $("bDate").readOnly = !!$("bDate").value;
    $("bNotes").value = source.notes || "";
    fillPerson("b", { ...source.customer, id: source.customerId, Client: source.client,
      Address: source.address, City: source.city, Phone: source.phone });
    for (const l of source.lines) {
      const line = addBudgetLine();
      line.dataset.lineId = l.id;
      line.dataset.productType = l.productType || "auto";
      line.dataset.hours = String(l.energy?.hours || 0);
      line.savedEnergy = l.energy;
      line.querySelector(".line-name").value = l.name;
      line.querySelector(".line-qty").value = l.qty;
      line.querySelector(".line-price").value = l.price;
      if (l.otherCost) {
        const box = document.createElement("div");
        box.className = "field";
        box.innerHTML = '<label>Adicionales de la calculadora por unidad ($)<input type="number" class="other-cost" min="0" step="any"></label>';
        box.querySelector("input").value = l.otherCost;
        box.oninput = updateBudgetTotal;
        line.querySelector(".materials").after(box);
      }
      for (const m of l.materials) {
        if (m.unit === "kwh" || m.kind === "energy") {
          if (!l.energy) line.savedEnergy = { hours: 0, per: m.per, rate: m.rate };
          continue;
        }
        const row = m.unit === "u" ? newInsert(line, false) : addMaterial(line);
        row.savedName = row.querySelector(".mat-name").value = m.name;
        row.querySelector(".mat-qty").value = m.per;
        row.savedRate = row.querySelector(".rate").value = m.rate ?? "";
      }
      foldLine(line, !!l.energy?.hours);
    }
    updateBudgetTotal();
    showView("budgets");
    window.scrollTo(0, 0);
  }
  async function updateQuote(draft, print) {
    const { id, revision } = quoteEdit;
    const { b, o, revision: current } = linkedQuote(id);
    if (revision !== current)
      return alert("El pedido o presupuesto cambió. Volvé a abrirlo antes de editar.");
    if (!$("bDate").value) return alert("Ingresá la fecha original de cotización.");
    const quote = { ...b, ...draft, id, number: (b || o).number,
      date: b?.date || o?.quoteDate || draft.date, created: (b || o).created,
      status: o ? "Pedido confirmado" : b.status };
    if (b && (b.customerId !== draft.customerId || b.customer?.Tax !== draft.customer.Tax))
      delete quote.receiptClientTax;
    const next = { ...data, budgets: data.budgets.map(x => x === b ? quote : x) };
    if (o) {
      const { cash, transfer, unknown, received } = orderBalance(o);
      const lines = draft.lines.map(l => {
        const old = o.lines.find(x => x.id === l.id);
        return { ...old, ...l, done: old?.done || 0,
          finished: !!old?.finished && old.qty === l.qty };
      });
      if (o.lines.some(old => old.done && !lines.some(l => l.id === old.id && l.qty >= old.done)))
        return alert("Revisá las unidades ya fabricadas antes de quitar o reducir un artículo.");
      const order = { ...o, lines, breakdown: quote.breakdown, costSettings: quote.costSettings, payment: { cash, transfer, unknown },
        quoteDate: quote.date, notes: quote.notes, client: quote.client,
        customer: quote.customer, customerId: quote.customerId, address: quote.address,
        city: quote.city, phone: quote.phone };
      if (o.customerId !== draft.customerId || o.customer?.Tax !== draft.customer.Tax)
        delete order.receiptClientTax;
      try { orderBalance(order); } catch {
        return alert("El nuevo total es menor que lo cobrado (" + money(received / 100) + "). Revisá los pagos.");
      }
      const plan = planReservation(quote, o.needs);
      if (!plan) return;
      next.stock = plan.stock;
      order.needs = Object.entries(plan.needs).map(([stockId, qty]) => ({ stockId, qty }));
      next.orders = data.orders.map(x => x === o ? order : x);
    }
    const previous = data;
    data = next;
    try { await db.save(next); } catch {
      if (data === next) data = previous;
      return alert("No se guardaron los cambios. Revisá la conexión y volvé a intentar.");
    }
    if (data !== next) return;
    newBudget();
    renderAll();
    if (o) showView("orders");
    if (print) renderPrintable(quote);
  }
  function nextQuoteCode() {
    const used = new Set([
      ...data.usedCodes,
      ...data.budgets.map((b) => b.number),
      ...data.orders.map((o) => o.number),
    ]);
    const alpha = "ABCDEFGHJKLMNPQRSTUVWXYZ",
      digits = "23456789";
    let code;
    do {
      const bytes = crypto.getRandomValues(new Uint8Array(8));
      code = Array.from(bytes, (n, i) =>
        i % 2 ? digits[n % 8] : alpha[n % alpha.length],
      ).join("");
    } while (used.has(code));
    return code;
  }
  function readBudget() {
    let lines = [...document.querySelectorAll(".budget-line")].map((el) => ({
      id: el.dataset.lineId || uid(),
      name: el.querySelector(".line-name").value || "Artículo",
      qty: Math.max(1, +el.querySelector(".line-qty").value || 1),
      price: +el.querySelector(".line-price").value || 0,
      productType: el.dataset.productType || "auto",
      otherCost: Math.max(0, +el.querySelector(".other-cost")?.value || 0),
      energy: fixedPower(el),
      materials: [...el.querySelectorAll(".material-line:not(.fixed-power)")]
        .map((m) => ({
          name: m.querySelector(".mat-name").value.trim(),
          per: +m.querySelector(".mat-qty").value || 0,
          unit: m.querySelector(".mat-unit").value,
          kind: "stock",
          rate:
            m.querySelector(".rate").value === ""
              ? null
              : +m.querySelector(".rate").value,
        }))
        .filter((m) => m.name && m.per > 0),
    }));
    return {
      id: uid(),
      number: null,
      address: $("bAddress").value.trim(),
      city: $("bCity").value.trim(),
      phone: $("bPhone").value.trim(),
      client: $("bClient").value,
      customer: readPerson("b"),
      customerId: selected,
      date: $("bDate").value || new Date().toLocaleDateString("sv-SE"),
      validity: 2,
      notes: $("bNotes").value,
      lines,
      total: lines.reduce((s, l) => s + l.qty * l.price, 0),
      status: "Presupuesto",
      created: new Date().toISOString(),
    };
  }
  function saveBudget(print) {
    const units = new Map(
      data.stock.map((s) => [s.name.toLowerCase(), s.unit]),
    );
    for (const el of document.querySelectorAll(".budget-line")) {
      if (!el.querySelector(".line-name").value.trim())
        return alert("Ingresá el nombre del producto.");
      let q = +el.querySelector(".line-qty").value;
      if (
        !Number.isInteger(q) ||
        q < 1 ||
        +el.querySelector(".line-price").value < 0
      )
        return alert("Revisá cantidad y precio.");

      for (const d of el.querySelectorAll(".material-line:not(.fixed-power)")) {
        const [a, v, u, r] = d.querySelectorAll("input,select");
        const key = a.value.trim().toLowerCase();
        if (u.value !== "kwh") {
          if (units.has(key) && units.get(key) !== u.value)
            return alert(
              "Medida incorrecta para " +
                a.value +
                ". Usá " +
                units.get(key) +
                ".",
            );
          units.set(key, u.value);
        }
        if (
          !a.value.trim() ||
          !(+v.value > 0) ||
          +r.value < 0 ||
          (u.value === "u" && !Number.isInteger(+v.value))
        )
          return alert(
            "Completá el material y su cantidad por unidad o quitá la fila.",
          );
      }
    }
    let b = readBudget();
    if (!b.lines.length || b.lines.every((l) => !l.name)) {
      alert("Agregá al menos un artículo.");
      return;
    }
    if (b.lines.some(l => !l.energy.hours) &&
      !confirm($("missingHours").textContent + "\n¿Guardar de todas formas?")) return;
    b.costSettings = { machine: data.settings.machine, error: data.settings.error };
    b.breakdown = quoteAmounts(b);
    if (quoteEdit) return updateQuote(b, print);
    b.number = nextQuoteCode();
    data.usedCodes.push(b.number);
    data.budgets.unshift(b);
    persist();
    if (print) {
      renderPrintable(b);
    }
    newBudget();
  }
  function customerTax(c) {
    return c?.Tax || (/^CU(IT|IL)$/i.test(c?.Doc || "") ? c.Number : "");
  }
  function printReceipt(id) {
    const b = data.budgets.find((x) => x.id === id);
    if (!b) return;
    const c = data.clients.find((x) => x.id === b.customerId);
    const tax = customerTax(b.customer) || customerTax(c) || "";
    const receipt = {
      date: b.date,
      tax: b.receiptClientTax || tax,
      issuer: b.receiptIssuerTax || data.settings.tax || "",
    };
    if (renderPrintable(b, receipt)) {
      b.receiptClientTax = receipt.tax;
      b.receiptIssuerTax = receipt.issuer;
      b.receiptDate ||= receipt.date;
      db.save(data);
    }
  }
  function copyQuote(o, b) {
    if (o.breakdown === undefined && b.breakdown !== undefined)
      o.breakdown = b.breakdown;
    if (b.costSettings && !o.costSettings) o.costSettings = b.costSettings;
    o.quoteDate ||= b.date;
    o.notes ??= b.notes || "";
    o.receiptClientTax ||= b.receiptClientTax || "";
    o.receiptIssuerTax ||= b.receiptIssuerTax || "";
  }
  function printOrder(id, receipt = false) {
    const o = data.orders.find((item) => item.id === id);
    if (!o) return;
    if (!o.quoteDate) {
      const input = prompt("Falta la fecha original de la cotización #" + o.number +
        ". Ingresala en formato DD/MM/AAAA. Se guardará en el pedido.");
      if (!input) return;
      const date = input.trim().split("/").reverse().join("-");
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
          new Date(date).toISOString().slice(0, 10) !== date)
        return alert("Fecha inválida. Usá DD/MM/AAAA.");
      o.quoteDate = date;
      db.save(data);
    }
    const quote = { ...o, date: o.quoteDate,
      total: o.lines.reduce((sum, l) => sum + l.qty * l.price, 0) };
    if (!receipt) return renderPrintable(quote);
    const client = data.clients.find((c) => c.id === o.customerId);
    return renderPrintable(quote, {
      date: quote.date,
      tax: o.receiptClientTax || customerTax(o.customer) || customerTax(client) || "",
      issuer: o.receiptIssuerTax || data.settings.tax || "",
    });
  }
  function renderPrintable(b, receipt = null) {
    return makePDF(b, receipt, data, money);
  }
  function escapeHtml(s) {
    return String(s).replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  }
  function quoteCosts(b) {
    const { machine, error } = b.costSettings ?? data.settings;
    let wear = 0;
    let costs = 0,
      profit = 0;
    for (const l of b.lines) {
      const e = l.energy || {},
        h = e.hours || 0;
      const unitWear = (h * machine * 8) / (4.25 * 853000);
      wear += unitWear * l.qty;
      let production = (e.per || 0) * (e.rate || 0) + unitWear;
      let extras = l.otherCost || 0;
      if (!l.materials.length && !production && !extras) return null;
      for (const m of l.materials) {
        if (m.rate == null && m.per > 0) return null;
        if (m.unit === "g") production += (m.per * m.rate) / 1000;
        else if (m.unit === "kwh" || m.kind === "energy") {
          if (!l.energy) production += m.per * m.rate;
        } else extras += m.per * m.rate;
      }
      production *= 1 + error / 100;
      costs += (production + extras) * l.qty;
      const basePrice = 2 * production + 1.5 * extras;
      profit +=
        Math.max(0, Math.round(l.price * 100) - Math.round(basePrice * 100)) *
        l.qty;
    }
    const sale = b.total ?? b.lines.reduce((sum, l) => sum + l.qty * l.price, 0);
    const total = Math.round(sale * 100),
      cost = Math.round(costs * 100);
    return { wear, rate: error, amounts: [cost / 100, (total - cost - profit) / 100, profit / 100] };
  }
  function quoteAmounts(b) {
    return quoteCosts(b)?.amounts ?? null;
  }
  function quoteBubbles(b) {
    const legacy = b.breakdown === undefined,
      values = legacy ? quoteAmounts(b) : b.breakdown;
    const note = !values
      ? "Faltan costos para calcular el desglose."
      : legacy
        ? "Estimación histórica con los consumos disponibles y la configuración actual."
        : "";
    return `<div class="quoteAmounts no-print">${["Gastos", "Ahorro", "Ganancia"].map((name, i) => `<div class="amountChip" style="--accent:var(--${["yellow", "green", "pink"][i]})"><span>${name}</span><strong>${values ? money(values[i]) : "Pendiente"}</strong></div>`).join("")}</div>${note ? '<small class="subtle no-print">' + note + "</small>" : ""}`;
  }

  function renderBudgetHistory() {
    refresh();
  }
  function printSaved(id) {
    let b = data.budgets.find((x) => x.id === id);
    if (b) renderPrintable(b);
  }
  function deleteBudget(id) {
    if (confirm("¿Eliminar este presupuesto?")) {
      data.budgets = data.budgets.filter((x) => x.id !== id);
      persist();
    }
  }
  function spool(s) {
    return +s.spool > 0 && Number.isFinite(+s.spool) ? +s.spool : 1000;
  }
  function parts(s, q) {
    const w = spool(s),
      grams = +q.toFixed(6),
      n = Math.floor(grams / w);
    return [n, +(grams - n * w).toFixed(6)];
  }
  function stockLabel(s, q) {
    if (s.unit !== "g") return q + " u";
    const [n, r] = parts(s, q);
    return (
      (n ? n + (n === 1 ? " rollo" : " rollos") : "") +
      (r
        ? (n ? " + " : "") +
          r.toLocaleString("es-AR", { maximumFractionDigits: 6 }) +
          " g"
        : n
          ? ""
          : "0 rollos")
    );
  }
  function stockMode() {
    const g = $("sType").value === "Filamento";
    $("rollFields").hidden = !g;
    $("extraPriceBox").hidden = $("sType").value !== "Adicional";
    $("qtyTitle").textContent = g
      ? "Rollos completos (unidades)"
      : "Cantidad física (unidades)";
  }
  function brandKey(value) {
    return String(value || "")
      .trim()
      .replace(/\s+/g, " ")
      .toLocaleLowerCase("es-AR");
  }
  function sharedPrice(brand) {
    const key = brandKey(brand);
    if (!key) return null;
    return (
      data.stock.find(
        (x) => x.unit === "g" && x.sharedKg && brandKey(x.brand) === key,
      )?.kgPrice ?? null
    );
  }
  function updateBrandInput() {
    const field = $("sKg");
    const price = sharedPrice($("sBrand").value);
    if (price !== null || field.readOnly) field.value = price ?? "";
    field.readOnly = price !== null;
    $("priceHint").textContent =
      price !== null
        ? "Precio de la marca. Podés cambiarlo desde Filamentos."
        : "Dejá el precio vacío para usar el valor general de Configuración.";
  }
  function priceForm(name, items) {
    if (!name) return "";
    const rates = new Set(items.map((x) => x.kgPrice ?? data.settings.kg));
    const value = rates.size === 1 ? [...rates][0] : "";
    return `<form class="item" data-brand="${escapeHtml(name)}" onsubmit="event.preventDefault();setBrandPrice(this)">
    <label class="field">Precio de la marca ($/kg)
    <input type="number" name="rate" min="0" step="0.01" required value="${escapeHtml(String(value))}" placeholder="Precios distintos"></label>
    <p class="subtle">Se aplica a todos los colores actuales y nuevos de esta marca.</p>
    <button class="btn small" type="submit">Aplicar a toda la marca</button></form>`;
  }
  function setBrandPrice(form) {
    const brand = form.dataset.brand;
    const rate = form.elements.rate.valueAsNumber;
    if (!Number.isFinite(rate) || rate < 0 || !brand) return;
    const items = data.stock.filter(
      (x) => x.unit === "g" && brandKey(x.brand) === brandKey(brand),
    );
    if (
      !items.length ||
      !confirm(
        `¿Aplicar ${money(rate)}/kg a todos los filamentos de ${brand} (${items.length})? Se reemplazarán sus precios individuales.`,
      )
    )
      return;
    for (const item of items)
      Object.assign(item, { kgPrice: rate, sharedKg: true });
    syncFilamentFields();
    persist();
    $("stockMsg").textContent =
      brand + " · " + items.length + " actualizados a " + money(rate) + "/kg";
  }
  function addStock() {
    const base = $("sName").value.trim(),
      type = $("sType").value,
      g = type === "Filamento";
    const brand = g ? $("sBrand").value.trim() : "",
      name = filamentName(base, brand);
    if (!base) return alert("Ingresá el material y color.");
    if (g && !$("sKg").checkValidity())
      return alert("Revisá el precio por kg.");
    const kg = g && $("sKg").value !== "" ? +$("sKg").value : null;
    const count = Number($("sQty").value),
      w = g ? Number($("sWeight").value) : 1,
      r = g ? Number($("sRest").value) : 0;
    if (!name) return alert("Ingresá un material y su color.");
    if (matchStock(name))
      return alert(
        "Ese material ya existe. Usá Ajustar stock para actualizarlo.",
      );
    if (
      !Number.isSafeInteger(count) ||
      count < 0 ||
      !Number.isSafeInteger(w) ||
      w < 1 ||
      r < 0 ||
      !Number.isFinite(count * w + r)
    )
      return alert("Revisá las unidades, el peso por rollo y el sobrante.");
    const unitCost =
      type === "Adicional" && $("extraCost").value !== ""
        ? +$("extraCost").value
        : null;
    if (type === "Adicional" && !$("extraCost").checkValidity())
      return alert("Revisá el precio por unidad.");
    data.stock.push({
      id: uid(),
      name,
      type,
      base,
      brand,
      kgPrice: sharedPrice(brand) ?? kg,
      sharedKg: sharedPrice(brand) !== null,
      unitCost,
      unit: g ? "g" : "u",
      qty: +(count * w + r).toFixed(6),
      spool: w,
      min: 0,
      reserved: 0,
    });
    $("sBrand").value = "";
    $("sKg").value = "";
    $("stockMsg").textContent = "Guardado · " + name;
    $("sName").value = "";
    $("sQty").value = "";
    $("sRest").value = "";
    $("extraCost").value = "";
    syncExtras();
    persist();
  }
  function stockCard(s) {
    const g = s.unit === "g",
      w = spool(s),
      [n, r] = parts(s, s.qty),
      free = +(s.qty - s.reserved).toFixed(6);
    return `<div class="item stock-card"><div class="stock-heading"><b>${escapeHtml(g && s.brand && s.base ? s.base : s.name)}</b><span class="subtle">${g ? w + " g por rollo" : s.type === "Adicional" ? (Number.isFinite(s.unitCost) ? money(s.unitCost) + " / unidad" : "Precio pendiente") : escapeHtml(s.type)}</span></div>
 <div class="stock-amounts">${[
   ["En stock", s.qty],
   ["Reservado", s.reserved],
   ["Disponible", Math.max(0, free)],
 ]
   .map(
     ([label, q], i) =>
       `<div class="span-4"><div class="subtle">${label}</div><strong class="${i === 2 ? (free < 0 ? "red" : "green") : ""}">${stockLabel(s, q)}</strong></div>`,
   )
   .join("")}</div>
 <details><summary>${s.type === "Adicional" ? "Ajustar stock y precio" : "Ajustar stock"}</summary>
 <form onsubmit="event.preventDefault();adjustStock('${s.id}',this)">
 <div class="grid"><div class="field span-4"><label>${g ? "Rollos completos" : "Unidades"}</label><input name="count" type="number" min="0" required value="${g ? n : s.qty}"></div>
 ${s.type === "Adicional" ? `<div class="field span-6"><label>Precio por unidad ($)</label><input type="number" name="unitCost" min="0" step="0.01" value="${Number.isFinite(s.unitCost) ? s.unitCost : ""}"></div>` : ""}
 ${g && !brandKey(s.brand) ? `<div class="field span-4"><label>Marca</label><input list="brandNames" name="brand" value="${escapeHtml(s.brand || "")}"></div><div class="field span-4"><label>Precio ($/kg)</label><input type="number" name="kgPrice" ${s.sharedKg ? "readonly" : ""} min="0" step="0.01" placeholder="General · ${data.settings.kg}" value="${Number.isFinite(s.kgPrice) ? s.kgPrice : ""}"></div>` : ""}
 ${g ? `<div class="field span-4"><label>Gramos por rollo</label><input type="number" name="weight" required min="1" value="${w}"></div><div class="field span-4"><label>Gramos sueltos</label><input name="rest" type="number" step="any" min="0" required value="${r}"></div>` : ""}</div>
 <div class="row between"><button class="btn small">Guardar cambios</button><button type="button" class="btn danger small" onclick="removeStock('${s.id}')">Eliminar material</button></div></form></details></div>`;
  }
  function adjustStock(id, form) {
    const s = data.stock.find((x) => x.id === id),
      f = form.elements;
    const w = +(f.weight?.value || 1),
      q = +f.count.value * w + Number(f.rest?.value || 0);
    if (!Number.isFinite(q) || q < 0 || w < 1)
      return alert("Revisá las cantidades.");
    if (s.unit === "g" && f.brand) {
      const brand = f.brand.value.trim(),
        base = s.base || s.name,
        next = filamentName(base, brand),
        old = s.name;
      if (next !== old) {
        if (
          data.stock.some(
            (x) => x !== s && x.name.toLowerCase() === next.toLowerCase(),
          )
        )
          return alert("Ya existe esa marca para este material y color.");
        const same = (n) => n.trim().toLowerCase() === old.toLowerCase();
        for (const m of data.models || [])
          for (const x of m.materials)
            if (x.unit === "g" && same(x.name)) x.name = next;
        for (const b of data.budgets)
          for (const l of b.lines)
            for (const x of l.materials)
              if (x.unit === "g" && same(x.name)) x.stockId = s.id;
        for (const d of document.querySelectorAll(
          "#components .material-line,.materials .material-line",
        )) {
          const [n, q, u] = d.querySelectorAll("input,select");
          if (u.value === "g" && same(n.value)) n.value = next;
        }
      }
      Object.assign(s, {
        name: next,
        brand,
        base,
        sharedKg: sharedPrice(brand) !== null,
        kgPrice:
          sharedPrice(brand) ??
          (f.kgPrice.value === "" ? null : +f.kgPrice.value),
      });
    }
    $("stockMsg").textContent = "Actualizado · " + s.name;
    if (f.unitCost)
      s.unitCost = f.unitCost.value === "" ? null : +f.unitCost.value;
    s.spool = w;
    s.qty = +q.toFixed(6);
    syncExtras();
    persist();
  }
  function filamentGroups(rows) {
    const groups = new Map();
    for (const item of rows) {
      const name = String(item.brand || "")
        .trim()
        .replace(/\s+/g, " ");
      const key = brandKey(name);
      if (!groups.has(key)) groups.set(key, { name, items: [] });
      groups.get(key).items.push(item);
    }
    const compare = new Intl.Collator("es-AR", {
      sensitivity: "base",
      numeric: true,
    }).compare;
    return [...groups.values()]
      .sort(
        (a, b) => Number(!a.name) - Number(!b.name) || compare(a.name, b.name),
      )
      .map(
        ({ name, items }) =>
          `<details class="stock-brand"><summary>${escapeHtml(name || "Sin marca")} · ${items.length}</summary>${priceForm(name, items)}${items
            .sort((a, b) => compare(a.name, b.name))
            .map(stockCard)
            .join("")}</details>`,
      )
      .join("");
  }
  function renderStock() {
    document
      .querySelectorAll("#inventory details")
      .forEach((d) => (d.open = false));
    const sel = $("calcStock"),
      keep = sel.value,
      filaments = data.stock.filter((x) => x.unit === "g");
    sel.replaceChildren(new Option("Usar precio general", ""));
    for (const x of filaments)
      sel.add(
        new Option(x.name + " · " + money(kgPrice(x.name)) + "/kg", x.id),
      );
    if (filaments.some((x) => x.id === keep)) sel.value = keep;
    syncCalcPrice();
    $("brandNames").replaceChildren(
      ...[...new Set(filaments.map((x) => x.brand).filter(Boolean))].map(
        (b) => new Option(b, b),
      ),
    );
    $("sBrand").oninput = updateBrandInput;
    updateBrandInput();
    $("sKg").placeholder = "General · " + money(data.settings.kg);

    $("extras").innerHTML = data.stock
      .filter((s) => s.type === "Adicional")
      .map((s) => '<option value="' + escapeHtml(s.name) + '"></option>')
      .join("");
    $("names").innerHTML = data.stock
      .filter((s) => s.unit === "g")
      .map((s) => '<option value="' + escapeHtml(s.name) + '"></option>')
      .join("");
    const el = $("stockTable");
    el.className = data.stock.length ? "" : "empty";
    const materials = data.stock.filter(
      (s) => s.unit === "g" || s.type === "Filamento",
    );
    el.innerHTML =
      `<details class="stock-group"><summary>Filamentos · ${materials.length}</summary>` +
      (filamentGroups(materials) || '<p class="subtle">Sin filamentos</p>') +
      "</details>" +
      [
        ["Adicional", "Adicionales"],
        ["Embalaje", "Embalajes"],
        ["Otro", "Otros"],
      ]
        .map(([key, title]) => {
          const rows = data.stock.filter(
            (s) => (s.unit === "g" ? "Filamento" : s.type) === key,
          );
          return (
            '<details class="stock-group"><summary>' +
            title +
            " · " +
            rows.length +
            "</summary>" +
            (rows.map(stockCard).join("") ||
              '<p class="subtle">Sin materiales</p>') +
            "</details>"
          );
        })
        .join("");
    $("buyList").innerHTML =
      data.stock
        .filter((s) => s.reserved - s.qty > 1e-8)
        .map((s) => {
          const missing = +(s.reserved - s.qty).toFixed(6),
            count = Math.ceil(missing / spool(s));
          return `<div class="item row between"><b>${escapeHtml(s.name)}</b><span class="red">${s.unit === "g" ? "Faltan " + missing + " g · Comprar " + count + (count === 1 ? " rollo" : " rollos") : "Comprar " + missing + " u"}</span></div>`;
        })
        .join("") ||
      '<div class="empty">No hay faltantes detectados en los pedidos activos.</div>';
  }
  function removeStock(id) {
    if (data.stock.find((x) => x.id === id)?.reserved > 0)
      return alert("Este material tiene reservas activas.");
    if (confirm("¿Eliminar este material?")) {
      data.stock = data.stock.filter((x) => x.id !== id);
      syncFilamentFields();
      persist();
    }
  }
  function confirmOrder(bid) {
    let b = data.budgets.find((x) => x.id === bid);
    if (
      !b ||
      b.status !== "Presupuesto" ||
      data.orders.some((o) => o.budgetId === bid)
    )
      return;
    const plan = planReservation(b);
    if (!plan) return;
    data.stock = plan.stock;
    const needs = plan.needs;
    createOrder(b, needs);
  }
  function planReservation(b, previous = []) {
    const needs = {}, stock = data.stock.map(s => ({ ...s }));
    for (const n of previous) {
      const s = stock.find(x => x.id === n.stockId);
      if (!s || s.reserved + 1e-8 < n.qty)
        return alert("Revisá las reservas de inventario antes de editar este pedido.");
      s.reserved = +(s.reserved - n.qty).toFixed(6);
    }
    for (const l of b.lines)
      for (const m of l.materials) {
        if (m.kind === "energy" || m.unit === "kwh") continue;
        let s =
          (m.stockId && stock.find((x) => x.id === m.stockId)) ||
          stock.find((x) => x.name.toLowerCase() === m.name.toLowerCase());
        if (!s) {
          s = {
            id: uid(),
            name: m.name,
            type: m.unit === "g" ? "Filamento" : "Adicional",
            unit: m.unit,
            qty: 0,
            reserved: 0,
            min: 0,
          };
          stock.push(s);
        }
        if (s.unit !== m.unit)
          return alert(
            "Revisá la medida de " + m.name + " en inventario y presupuesto.",
          );
        needs[s.id] = +((needs[s.id] || 0) + m.per * l.qty).toFixed(6);
      }
    const missing = stock
      .filter((s) => needs[s.id] && needs[s.id] > s.qty - s.reserved + 1e-8)
      .map(
        (s) =>
          s.name +
          " · " +
          +(needs[s.id] + s.reserved - s.qty).toFixed(6) +
          " " +
          s.unit,
      );
    if (
      missing.length &&
      !confirm(
        "Falta comprar:\n" +
          missing.join("\n") +
          "\n¿Confirmar y registrar el faltante?",
      )
    )
      return;
    Object.entries(needs).forEach(([id, q]) => {
      let s = stock.find((x) => x.id === id);
      if (s) s.reserved = +(s.reserved + q).toFixed(6);
    });
    return { stock, needs };
  }
  function createOrder(b, needs) {
    let order = {
      id: uid(),
      number: b.number,
      budgetId: b.id,
      client: b.client,
      customer: b.customer,
      customerId: b.customerId,
      address: b.address,
      city: b.city,
      phone: b.phone,
      lines: b.lines.map((l) => ({
        ...l,
        productType: typeOfLine(l),

        done: 0,
        finished: false,
      })),
      needs: Object.entries(needs).map(([stockId, qty]) => ({ stockId, qty })),
      status: "En producción",
      created: new Date().toISOString(),
    };
    copyQuote(order, b);
    data.orders.unshift(order);
    b.status = "Pedido confirmado";
    persist();
    showView("orders");
  }
  function dueBadge(due) {
    return `<strong class="order-due${due === 0 ? " cleared" : ""}">Resta ${money(due / 100)}</strong>`;
  }
  function paySummary(o) {
    const { cash, transfer, unknown, total, received, due } = orderBalance(o);
    const state = !total
      ? "Sin importe"
      : !due
        ? "Pagado"
        : received
          ? "Señado"
          : "Pendiente de pago";
    const field = (key, label, value) =>
      `<label>${label} ($)<input name="${key}" type="number" min="0" max="${total / 100}" step="0.01" inputmode="decimal" placeholder="0" value="${value ? value / 100 : ""}"></label>`;
    return `<div class="paystrip"><div><b class="${due ? "yellow" : "green"}">${state}</b>
      <div>Total ${money(total / 100)} · Cobrado ${money(received / 100)}</div>
      <div class="subtle">Efectivo ${money(cash / 100)} · Transferencia ${money(transfer / 100)}${unknown ? " · Sin especificar " + money(unknown / 100) : ""}</div></div>
      ${dueBadge(due)}
      ${
        total
          ? `<details class="order-payment"><summary>${received ? "Editar cobro" : "Registrar seña o pago"}</summary>
      <p class="subtle">Ingresá los totales acumulados del pedido, incluida la seña. Podés combinar ambos medios.</p>
      <form oninput="previewPayment(this)" onsubmit="event.preventDefault();savePayment(this)">
      ${field("cash", "Efectivo", cash)}${field("transfer", "Transferencia", transfer)}${unknown ? field("unknown", "Sin especificar", unknown) : ""}
      <div class="actions"><button type="button" class="btn secondary small" onclick="completePayment(this.form,'cash')">Completar en efectivo</button>
      <button type="button" class="btn secondary small" onclick="completePayment(this.form,'transfer')">Completar por transferencia</button></div>
      <output aria-live="polite"></output><button type="submit" class="btn small yellowbtn">Guardar cobro</button>
      </form></details>`
          : ""
      }</div>`;
  }
  function readPayment(form) {
    const cents = (key) =>
      Math.round(Number(form.elements[key]?.value || 0) * 100);
    return {
      cash: cents("cash"),
      transfer: cents("transfer"),
      unknown: cents("unknown"),
    };
  }
  function previewPayment(form) {
    const { cash, transfer, unknown } = readPayment(form);
    const sum = cash + transfer + unknown;
    const due = orderBalance(form.order).total - sum;
    const invalid = !form.checkValidity() || due < 0;
    form.querySelector("output").innerHTML = invalid
      ? "Revisá los importes. El cobro no puede superar el total."
      : `Cobrado ${money(sum / 100)} ${dueBadge(due)}`;
    form.querySelector('[type="submit"]').disabled = invalid;
  }
  function completePayment(form, key) {
    const p = readPayment(form);
    const rest =
      orderBalance(form.order).total - p.cash - p.transfer - p.unknown;
    if (rest > 0) form.elements[key].value = (p[key] + rest) / 100;
    previewPayment(form);
  }
  function savePayment(form) {
    const o = form.order,
      payment = readPayment(form);
    const prev = orderBalance(o);
    let next;
    try {
      next = orderBalance({ ...o, payment });
    } catch (e) {
      return alert(e.message);
    }
    if (
      next.received < prev.received &&
      !confirm(
        "¿Reducir el cobro registrado de " +
          money(prev.received / 100) +
          " a " +
          money(next.received / 100) +
          "?",
      )
    )
      return;
    o.payment = payment;
    for (const l of o.lines) {
      delete l.paid;
      delete l.depositCents;
    }
    persist();
  }
  function orderBadge(o) {
    const { total, due } = orderBalance(o);
    const paid = total > 0 && !due;
    const closed = o.status === "Terminado";
    if (closed && paid) return ["settled", "✓ Terminado y cobrado"];
    if (closed)
      return [
        "waiting",
        total > 0 ? "Terminado · Revisar cobro" : "Terminado · Sin importe",
      ];
    return paid
      ? ["prepaid", "Cobrado · En producción"]
      : ["working", "En producción"];
  }
  function renderOrders() {
    let el = $("orderList");
    if (!data.orders.length) {
      el.className = "empty";
      el.textContent = "Todavía no hay pedidos confirmados.";
      return;
    }
    el.className = "";
    el.innerHTML = data.orders
      .map((o) => {
        const [tone, badge] = orderBadge(o);
        let total = o.lines.reduce((s, l) => s + l.qty, 0),
          done = o.lines.reduce((s, l) => s + Math.min(l.done, l.qty), 0),
          pct = total ? Math.round((done / total) * 100) : 0;
        return `<div class="item ${tone} ${o.status === "Terminado" ? "closed" : ""}"><div class="row between"><div><b>Pedido #${o.number} · ${escapeHtml(o.client || "Sin cliente")}</b><div class="subtle"><span class="orderBadge">${badge}</span> · ${pct}% de fabricación</div></div><div class="actions"><button class="btn secondary small" onclick="printOrder('${o.id}')">PDF cotización</button><button class="btn yellowbtn small" onclick="printOrder('${o.id}',true)">Recibo X</button>${o.status !== "Terminado" ? `<button class="btn secondary small" onclick="editQuote('${o.budgetId}')">Editar pedido</button><button class="btn secondary small" onclick="finishOrder('${o.id}')">Cerrar pedido</button>` : ""}<button class="btn danger small" onclick="deleteOrderRecord('${o.id}')">Eliminar pedido</button><button class="btn secondary small" onclick="toggleOrder('${o.id}')">${o.open ? "Ocultar" : "Abrir seguimiento"}</button></div></div><div class="progress" style="margin:10px 0"><span style="width:${pct}%"></span></div>${paySummary(o)}<details class="no-print"><summary>Consumos internos</summary><div>${summary(o)}</div></details>${quoteBubbles(o)}${o.open ? o.lines.map((l) => `<div class="item ${l.finished ? "completed" : ""}"><div class="row between"><b class="item-name">${escapeHtml(l.name)} · ${l.qty} unidades</b><button class="btn ${l.finished ? "secondary" : "yellowbtn"} small" ${o.status === "Terminado" ? "disabled" : ""} onclick="toggleLine('${o.id}','${l.id}')">${l.finished ? "Reactivar línea" : "Marcar terminado"}</button></div>${trackingPanel(o, l)}</div>`).join("") : '<div class="subtle" style="margin-top:10px">Seguimiento plegado.</div>'}</div>`;
      })
      .join("");
    Array.from(el.children).forEach((card, i) => {
      const form = card.querySelector(".order-payment form");
      if (form) {
        form.order = data.orders[i];
        previewPayment(form);
      }
    });
    el.querySelectorAll("input[type=number]:not(.order-payment input)").forEach(
      (e) => {
        e.disabled = !!e.closest(".closed");
        e.parentElement.classList.toggle("ready", +e.value >= +e.max);
      },
    );
  }
  function toggleOrder(id) {
    let o = data.orders.find((x) => x.id === id);
    o.open = !o.open;
    persist();
  }
  function setCount(oid, lid, k, v) {
    let o = data.orders.find((x) => x.id === oid),
      l = o.lines.find((x) => x.id === lid);
    if (o.status === "Terminado") return;
    l.productType = typeOfLine(l);
    l.finished = false;
    l[k] = Math.max(0, Math.min(l.qty, Math.floor(+v || 0)));
    persist();
  }
  function toggleLine(oid, lid) {
    let o = data.orders.find((x) => x.id === oid),
      l = o.lines.find((x) => x.id === lid);
    l.finished = !l.finished;
    if (l.finished) completeLine(l);
    persist();
  }
  function deleteOrderRecord(id) {
    const o = data.orders.find((x) => x.id === id);
    if (!o) return;
    const closed = o.status === "Terminado";
    let restore = false;
    if (closed && o.needs?.some(n => (n.deducted ?? n.qty) > 0)) {
      const choice = prompt(
        "Pedido #" +
          o.number +
          " terminado. ¿Qué hacemos con los materiales ya descontados?\n1 · Mantener el stock actual.\n2 · Devolver los materiales al inventario si fue una prueba.\nCancelar conserva el pedido.",
        "1",
      );
      if (!["1", "2"].includes(choice)) return;
      restore = choice === "2";
      if (
        restore &&
        o.needs.some((n) => (n.deducted ?? n.qty) > 0 && !data.stock.some((s) => s.id === n.stockId))
      )
        return alert(
          "Faltan materiales en el inventario. El pedido se conservó. Podés elegir mantener el stock actual.",
        );
    }
    const effect = closed
      ? restore
        ? "Se devolverán los materiales al inventario."
        : "El stock actual se mantendrá."
      : "Se liberarán las reservas sin descontar stock físico.";
    const b = data.budgets.find((x) => x.id === o.budgetId);
    const { received } = orderBalance(o);
    const warning = received
      ? "\n\nSe borrará el registro de cobros por " +
        money(received / 100) +
        ". Esto no devuelve dinero al cliente."
      : "";
    const note = b
      ? " La cotización quedará disponible para volver a confirmar."
      : "";
    if (
      !confirm(
        "¿Eliminar el pedido #" +
          o.number +
          (o.client ? " de " + o.client : "") +
          "?\n\nSe eliminará el seguimiento. " +
          effect +
          note +
          warning,
      )
    )
      return;
    for (const n of o.needs || []) {
      const material = data.stock.find((x) => x.id === n.stockId);
      if (material && restore)
        material.qty = +(material.qty + (n.deducted ?? n.qty)).toFixed(6);
      if (material && !closed)
        material.reserved = Math.max(
          0,
          +(material.reserved - n.qty).toFixed(6),
        );
    }
    data.orders = data.orders.filter((x) => x.id !== id);
    if (b) b.status = "Presupuesto";
    persist();
  }
  function finishOrder(id) {
    let o = data.orders.find((x) => x.id === id);
    if (!o || o.status === "Terminado") return;
    const stock = new Map(data.stock.map(s => [s.id, s]));
    const missing = [];
    for (const n of o.needs) {
      const s = stock.get(n.stockId);
      const shortage = +(n.qty - (s?.qty ?? 0)).toFixed(6);
      if (shortage > 0)
        missing.push(s ? s.name + " · " + shortage + " " + s.unit : "Material sin registro en inventario");
    }
    const message = missing.length
      ? "Falta stock físico para el pedido #" + o.number + ":\n" +
        missing.slice(0, 6).join("\n") +
        (missing.length > 6 ? "\nY " + (missing.length - 6) + " materiales más." : "") +
        "\n\n¿Ignorar el faltante y cerrar igual? Se descontará solo el stock disponible y se liberarán las reservas de este pedido."
      : "Se marcarán todas las unidades como fabricadas y se descontarán los materiales reservados. ¿Cerrar pedido?";
    if (!confirm(message + "\nEl estado del pago no cambia.")) return;
    for (const n of o.needs) {
      const s = stock.get(n.stockId);
      // Al eliminar un pedido cerrado solo se devuelve lo realmente descontado.
      n.deducted = Math.max(0, Math.min(n.qty, s?.qty ?? 0));
      if (!s) continue;
      s.reserved = Math.max(0, +(s.reserved - n.qty).toFixed(6));
      s.qty = Math.max(0, +(s.qty - n.deducted).toFixed(6));
    }
    o.status = "Terminado";
    o.lines.forEach(completeLine);
    persist();
  }
  function saveSettings() {
    if (!$("setKg").value || !$("setKg").checkValidity())
      return alert("Revisá el precio por kg.");
    data.settings = {
      instagram: $("bizinstagram").value.trim().replace(/^@/, ""),
      email: $("bizemail").value.trim().replace(/^@/, ""),
      phone: $("bizphone").value.trim().replace(/^@/, ""),
      kg: +$("setKg").value,
      Street: $("setStreet").value.trim(),
      Town: $("setTown").value.trim(),
      Start: $("setStart").value.trim(),
      Gross: $("setGross").value.trim(),
      Vat: $("setVat").value.trim(),
      Legal: $("setLegal").value.trim(),
      tax: $("setTax").value.trim(),
      machine: Math.max(0, +$("setMachine").value || 0),
      watts: Math.max(0, +$("setWatts").value || 0),
      kwh: Math.max(0, +$("setKwh").value || 0),
      error: Math.max(0, +$("setError").value || 0),
    };
    syncSettings();
    persist();
    alert("Configuración guardada. La calculadora ya utiliza estos valores.");
  }
  let wipeSnapshot = null;
  function cancelWipe() {
    wipeSnapshot = null;
    $("wipeText").value = "";
    $("wipeStep").hidden = true;
    $("wipeHint").textContent =
      $("wipeMode").value === "all"
        ? "También borra clientes, catálogo e inventario. Vuelve a los ajustes iniciales con los datos precargados de Tus Ideas 3D."
        : "Conserva clientes, configuración y stock físico actual. Libera las reservas. Los consumos de pedidos terminados no se revierten.";
  }
  function prepareWipe() {
    cancelWipe();
    exportData();
    wipeSnapshot = JSON.stringify(data);
    $("wipeInfo").textContent =
      (db.cloud
        ? "Este cambio también se enviará a los demás dispositivos. "
        : "") +
      "Se eliminarán " +
      data.budgets.length +
      " presupuestos y " +
      data.orders.length +
      " pedidos." +
      ($("wipeMode").value === "all"
        ? " También se eliminarán " +
          data.clients.length +
          " clientes y " +
          data.stock.length +
          " materiales."
        : "");
    $("wipeStep").hidden = false;
  }
  async function applyWipe() {
    if (!wipeSnapshot || wipeSnapshot !== JSON.stringify(data)) {
      cancelWipe();
      return alert("Descargá un respaldo actualizado para continuar.");
    }
    if ($("wipeText").value.trim() !== "BORRAR")
      return alert("Escribí BORRAR para confirmar.");
    if ($("wipeMode").value === "all") await db.reset();
    else {
      const clean = {
        ...data,
        budgets: [],
        orders: [],
        stock: data.stock.map((s) => ({ ...s, reserved: 0 })),
      };
      await db.save(clean);
    }
    location.reload();
  }
  async function applyTransfer(next, section) {
    await db.save(next);
    data = next;
    editingModel = null;
    cancelWipe();
    if (section === "clients") {
      fillPerson("a");
      $("findClient").value = "";
      refreshChip();
    }
    if (section === "models") {
      $("catForm").hidden = true;
      $("catSearch").value = "";
    }
    if (section === "settings" || section === "stock") syncSettings();
    $("modelList").replaceChildren();
    renderAll();
  }
  function exportData() {
    let blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      }),
      a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "tus-ideas-3d-respaldo.json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  function importData(e) {
    let f = e.target.files[0];
    if (!f) return;
    let r = new FileReader();
    r.onload = async () => {
      try {
        let d = JSON.parse(r.result);
        if (
          !d.settings ||
          ![d.stock, d.orders, d.budgets].every(Array.isArray) ||
          !d.stock.every(
            (s) => Number.isFinite(s.reserved) && Number.isFinite(s.qty),
          ) ||
          !d.orders
            .concat(d.budgets)
            .every(
              (b) =>
                Array.isArray(b.lines) &&
                b.lines.every((l) => Array.isArray(l.materials)),
            ) ||
          ![
            ...d.stock,
            ...d.orders,
            ...d.budgets,
            ...d.orders.flatMap((o) => o.lines),
          ].every((x) => /^[a-zA-Z0-9_-]+$/.test(x.id))
        )
          throw Error();
        d.orders.forEach(orderBalance);
        if (!confirm("¿Reemplazar los datos actuales con esta copia?")) return;
        d.models ??= [];
        if (
          !Array.isArray(d.models) ||
          !d.models.every(
            (m) =>
              typeof m.name === "string" &&
              Array.isArray(m.materials) &&
              m.materials.every((x) => typeof x.name === "string"),
          )
        )
          throw Error();
        $("modelList").replaceChildren();
        d.clients ??= [];
        if (
          !Array.isArray(d.clients) ||
          !d.clients.every(
            (c) =>
              c.Client &&
              typeof c.id === "string" &&
              keys.every((k) => typeof (c[k] ?? "") === "string"),
          )
        )
          throw Error();
        data = d;
        $("catForm").hidden = true;
        fillPerson("a");
        selected = "";
        refreshChip();
        syncSettings();
        await persist();
        alert("Copia importada correctamente.");
      } catch (err) {
        alert("El archivo no parece ser una copia válida.");
      }
    };
    r.readAsText(f);
  }
  function renderAll() {
    const quotes = new Map(data.budgets.map((b) => [b.id, b]));
    for (const order of data.orders) {
      const b = quotes.get(order.budgetId);
      if (b && b.number === order.number) copyQuote(order, b);
    }
    clientsList("a");
    $("matches").replaceChildren();
    renderStock();
    renderOrders();
    refresh();
  }
  function syncSettings() {
    $("bizinstagram").value = data.settings.instagram || "";
    $("bizemail").value = data.settings.email || "";
    $("bizphone").value = data.settings.phone || "";
    if (!Number.isFinite(data.settings.kg) || data.settings.kg < 0)
      data.settings.kg = 25000;
    $("setKg").value = data.settings.kg;
    syncFilamentFields();
    syncCalcPrice();
    $("modelList").replaceChildren();

    if (!Array.isArray(data.usedCodes)) data.usedCodes = [];
    data.settings.tax ||= "";
    data.settings.Start ||= "";
    data.settings.Legal ||= "";
    data.settings.Street ||= "";
    data.settings.Town ||= "";
    $("setStreet").value = data.settings.Street;
    $("setTown").value = data.settings.Town;
    $("setStart").value = data.settings.Start || "";
    $("setGross").value = data.settings.Gross || "";
    $("setVat").value = data.settings.Vat || "";
    $("setLegal").value = data.settings.Legal || "";
    $("setTax").value = data.settings.tax || "";
    $("setMachine").value = data.settings.machine;
    $("setWatts").value = data.settings.watts;
    $("setKwh").value = data.settings.kwh;
    $("setError").value = data.settings.error;
    updateBudgetTotal();
    if (currentCalc) calculate();
  }
  syncSettings();
  $("bDate").value = new Date().toLocaleDateString("sv-SE");
  renderAll();
  $("calculator").addEventListener("input", () => {
    currentCalc = null;
    $("calcResult").textContent =
      "Presioná Calcular para actualizar el resultado.";
  });

  Object.assign(window, {
    addMaterial,
    adjustStock,
    setBrandPrice,
    changeTracking,
    editQuote,
    printOrder,
    deleteOrderRecord,
    finishOrder,
    foldLine,
    newInsert,
    previewPayment,
    completePayment,
    savePayment,
    removeStock,

    saveModel,
    setCount,
    toggleLine,
    toggleOrder,

    updateBudgetTotal,
    useCalcInBudget,
  });
  return {
    db,
    get data() {
      return data;
    },
    addBudgetLine,
    addComponent,
    addStock,
    applyWipe,
    calculate,
    cancelWipe,
    catalogRows,
    choosePhoto,
    clientsList,
    confirmOrder,
    deleteBudget,
    editProduct,
    editQuote,
    estimate,
    exportData,
    modelKey,
    dispose() {
      events.abort();
    },
    receiveCloud(next) {
      data = next;
      editingModel = null;
      $("catForm").hidden = true;
      cancelWipe();
      syncSettings();
      renderAll();
    },
    applyTransfer,
    fillPerson,
    importData,
    loadModel,
    money,
    newBudget,
    norm,
    prepareWipe,
    printReceipt,
    printSaved,
    quoteBubbles,
    removeModel,
    renderCatalog,
    saveBudget,
    savePerson,
    saveSettings,
    setPhoto,
    showView,
    stockLabel,
    stockMode,
    summary,
    syncCalcPrice,
  };
}
