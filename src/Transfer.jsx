import React, { useRef, useState } from "react";
import { titles, pack, prepare } from "./transfers.js";
export function Transfer({ app, section }) {
  const input = useRef(null),
    [feedback, setFeedback] = useState("");
  const title = titles[section];
  async function read(e) {
    const file = e.target.files[0];
    e.target.value = "";
    if (!file) return;
    try {
      const packet = JSON.parse(await file.text());
      const api = app.current;
      const { next, message } = prepare(
        api.data,
        section,
        packet,
        api.modelKey,
      );
      if (!confirm("Importar " + title + "\n\n" + message + "\n\n¿Continuar?"))
        return;
      await api.applyTransfer(next, section);
      setFeedback("Importación completada.");
    } catch (err) {
      alert(
        err instanceof SyntaxError || err instanceof TypeError
          ? "Archivo inválido. Revisá la copia seleccionada."
          : err.message,
      );
    }
  }
  function download() {
    const data = app.current.data;
    const packet = pack(data, section);
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(packet)], { type: "application/json" }),
    );
    const a = document.createElement("a");
    a.href = url;
    a.download =
      "tus-ideas-3d-" +
      title
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase() +
      "-" +
      new Date().toISOString().slice(0, 10) +
      ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    setFeedback(
      section === "settings"
        ? "Configuración exportada."
        : packet.records.length + " registros exportados.",
    );
  }
  return (
    <div className="row section-transfer">
      <small role="status" className="subtle">
        {feedback}
      </small>
      <button
        className="btn secondary small"
        onClick={() => input.current.click()}
      >
        Importar {title.toLowerCase()}
      </button>
      <button className="btn secondary small" onClick={download}>
        Exportar {title.toLowerCase()}
      </button>
      <input
        hidden
        ref={input}
        id={"transfer-" + section}
        type="file"
        accept=".json,application/json"
        onChange={read}
      />
    </div>
  );
}
