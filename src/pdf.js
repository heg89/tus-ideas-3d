import { jsPDF } from "jspdf";
import bold from "./Nunito_700Bold.ttf?inline";
import boldItalic from "./Nunito_700Bold_Italic.ttf?inline";
export function makePDF(b, receipt, data, money) {
  try {
    const p = new jsPDF(),
      canvas = document.createElement("canvas");
    canvas.width = canvas.height = 420;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 420, 420);
    ctx.drawImage(document.querySelector(".brand img"), 0, 0, 420, 420);
    const logo = canvas.toDataURL("image/jpeg", 0.95);
    /*Copyright 2014 The Nunito Project Authors (https://github.com/googlefonts/nunito)

This Font Software is licensed under the SIL Open Font License, Version 1.1.
This license is copied below, and is also available with a FAQ at:
http://scripts.sil.org/OFL


-----------------------------------------------------------
SIL OPEN FONT LICENSE Version 1.1 - 26 February 2007
-----------------------------------------------------------

PREAMBLE
The goals of the Open Font License (OFL) are to stimulate worldwide
development of collaborative font projects, to support the font creation
efforts of academic and linguistic communities, and to provide a free and
open framework in which fonts may be shared and improved in partnership
with others.

The OFL allows the licensed fonts to be used, studied, modified and
redistributed freely as long as they are not sold by themselves. The
fonts, including any derivative works, can be bundled, embedded, 
redistributed and/or sold with any software provided that any reserved
names are not used by derivative works. The fonts and derivatives,
however, cannot be released under any other type of license. The
requirement for fonts to remain under this license does not apply
to any document created using the fonts or their derivatives.

DEFINITIONS
"Font Software" refers to the set of files released by the Copyright
Holder(s) under this license and clearly marked as such. This may
include source files, build scripts and documentation.

"Reserved Font Name" refers to any names specified as such after the
copyright statement(s).

"Original Version" refers to the collection of Font Software components as
distributed by the Copyright Holder(s).

"Modified Version" refers to any derivative made by adding to, deleting,
or substituting -- in part or in whole -- any of the components of the
Original Version, by changing formats or by porting the Font Software to a
new environment.

"Author" refers to any designer, engineer, programmer, technical
writer or other person who contributed to the Font Software.

PERMISSION & CONDITIONS
Permission is hereby granted, free of charge, to any person obtaining
a copy of the Font Software, to use, study, copy, merge, embed, modify,
redistribute, and sell modified and unmodified copies of the Font
Software, subject to the following conditions:

1) Neither the Font Software nor any of its individual components,
in Original or Modified Versions, may be sold by itself.

2) Original or Modified Versions of the Font Software may be bundled,
redistributed and/or sold with any software, provided that each copy
contains the above copyright notice and this license. These can be
included either as stand-alone text files, human-readable headers or
in the appropriate machine-readable metadata fields within text or
binary files as long as those fields can be easily viewed by the user.

3) No Modified Version of the Font Software may use the Reserved Font
Name(s) unless explicit written permission is granted by the corresponding
Copyright Holder. This restriction only applies to the primary font name as
presented to the users.

4) The name(s) of the Copyright Holder(s) or the Author(s) of the Font
Software shall not be used to promote, endorse or advertise any
Modified Version, except to acknowledge the contribution(s) of the
Copyright Holder(s) and the Author(s) or with their explicit written
permission.

5) The Font Software, modified or unmodified, in part or in whole,
must be distributed entirely under this license, and must not be
distributed under any other license. The requirement for fonts to
remain under this license does not apply to any document created
using the Font Software.

TERMINATION
This license becomes null and void if any of the above conditions are
not met.

DISCLAIMER
THE FONT SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO ANY WARRANTIES OF
MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT
OF COPYRIGHT, PATENT, TRADEMARK, OR OTHER RIGHT. IN NO EVENT SHALL THE
COPYRIGHT HOLDER BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,
INCLUDING ANY GENERAL, SPECIAL, INDIRECT, INCIDENTAL, OR CONSEQUENTIAL
DAMAGES, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING
FROM, OUT OF THE USE OR INABILITY TO USE THE FONT SOFTWARE OR FROM
OTHER DEALINGS IN THE FONT SOFTWARE.
*/
    p.addFileToVFS("Nunito_700Bold.ttf", bold.split(",")[1]);
    p.addFont("Nunito_700Bold.ttf", "Nunito", "bold");
    p.addFileToVFS("Nunito_700Bold_Italic.ttf", boldItalic.split(",")[1]);
    p.addFont("Nunito_700Bold_Italic.ttf", "Nunito", "bolditalic");
    let y,
      page = 0;
    function label(
      t,
      x,
      h,
      size = 10,
      bold = false,
      align = "left",
      color = "#301a2a",
      width = 180,
    ) {
      p.setFont("helvetica", bold ? "bold" : "normal")
        .setFontSize(size)
        .setTextColor(color);
      let s = String(t).replaceAll("\u00a0", " ");
      if (p.getTextWidth(s) > width)
        p.setFontSize((size * width) / p.getTextWidth(s));
      p.text(s, x, h, { align });
    }
    let clientBottom = 100;
    function header(table = false) {
      if (page++) p.addPage();
      if (receipt && page === 1) {
        const c = b.customer || {},
          cfg = data.settings;
        function pair(k, v, x, h, w) {
          p.setFont("helvetica", "bold").setFontSize(9);
          const gap = p.getTextWidth(k + ":") + 1.6;
          label(k + ":", x, h, 9, true, "left", "#111111");
          label(
            v || "Sin informar",
            x + gap,
            h,
            9,
            false,
            "left",
            "#222222",
            w - gap,
          );
        }
        p.setLineWidth(0.28).setDrawColor("#222222").rect(15, 12, 180, 52);
        p.line(15, 21, 195, 21).rect(97, 21, 16, 15).line(105, 36, 105, 64);
        label("SIN VALIDEZ FISCAL", 105, 18, 11, true, "center", "#000000");
        label("X", 105, 32, 23, true, "center", "#000000");
        p.addImage(logo, "JPEG", 18, 22, 19, 19, "brand");
        label("Tus Ideas 3D", 40, 31, 16, true, "left", "#111111");
        label("Impresión 3D · Mayorista y minorista", 40, 36, 8, false);
        pair("Razón social", cfg.Legal, 18, 46, 84);
        pair("Domicilio comercial", cfg.Street, 18, 53, 84);
        pair("Localidad", cfg.Town, 18, 60, 84);

        label("RECIBO X", 117, 31, 17, true, "left", "#111111");
        pair("Cotización", "#" + b.number, 117, 39, 75);
        pair(
          "Fecha de emisión",
          receipt.date.split("-").reverse().join("/"),
          117,
          46,
          75,
        );
        pair("CUIT/CUIL", receipt.issuer, 117, 53, 75);

        pair(
          "Inicio de actividades",
          cfg.Start?.split("-").reverse().join("/"),
          117,
          60,
          75,
        );
        const clientCells = [
          ["CUIT/CUIL", receipt.tax],
          ["Apellido y nombre / Razón social", b.client],
          ["Teléfono", b.phone],
          [
            "Domicilio",
            [b.address, b.city, c.Province].filter(Boolean).join(", "),
          ],
        ];
        let top = 66;
        const cells = clientCells.map(([key, value], i) => {
          const x = i % 2 ? 93 : 18,
            width = i % 2 ? 99 : 69;
          p.setFont("helvetica", "bold").setFontSize(9);
          const gap = p.getTextWidth(key + ":") + 1.7;
          p.setFont("helvetica", "normal");
          const lines = p.splitTextToSize(
            String(value || "Sin informar"),
            width - gap,
          );
          return { x, key, gap, width, lines };
        });
        p.setDrawColor("#797979").setLineWidth(0.14);
        for (let i = 0; i < cells.length; i += 2) {
          const pairCells = cells.slice(i, i + 2);
          const height =
            8.5 + 3.8 * (Math.max(...pairCells.map((c) => c.lines.length)) - 1);
          if (i) p.line(15, top, 195, top);
          for (const { x, key, gap, width, lines } of pairCells) {
            const h = top + height / 2 + 1.1 - (lines.length - 1) * 1.9;
            label(key + ":", x, h, 9, true, "left", "#111111");
            lines.forEach((line, j) =>
              label(
                line,
                x + gap,
                h + j * 3.8,
                9,
                false,
                "left",
                "#222222",
                width - gap,
              ),
            );
          }
          top += height;
        }
        clientBottom = top;
        p.line(90, 66, 90, top);
        p.setDrawColor("#222222")
          .setLineWidth(0.32)
          .rect(15, 66, 180, top - 66)
          .setLineWidth(0.2);
      } else {
        p.addImage(logo, "JPEG", 12, 8, 32, 32, "brand");
        p.setFont("Nunito", "bold")
          .setFontSize(21)
          .setTextColor("#000000")
          .text("Tus Ideas 3D", 47, 22);
        p.setFont("Nunito", "bolditalic")
          .setFontSize(11)
          .text("Impresión 3D  ·  Venta mayorista - minorista", 47, 30);
        p.setFont("Nunito", "bold")
          .setFontSize(16)
          .text(receipt ? "RECIBO X" : "COTIZACIÓN", 195, 19, {
            align: "right",
          });
        label(
          (receipt ? "Cotización #" : "#") + b.number,
          195,
          26,
          12,
          true,
          "right",
          "#59606a",
          65,
        );
        label(
          (receipt ? receipt.date : b.date).split("-").reverse().join("/"),
          195,
          33,
          12,
          true,
          "right",
          "#000000",
        );
        if (receipt)
          label("SIN VALIDEZ FISCAL", 195, 39, 9, true, "right", "#000000");
        p.setDrawColor("#c4c4c4").setLineWidth(0.2).line(15, 42, 195, 42);
      }
      p.setDrawColor("#c4c4c4").line(15, 257, 195, 257);
      label(
        ["Tus Ideas 3D", data.settings.Street, data.settings.Town, "Argentina"]
          .filter(Boolean)
          .join(" - "),
        105,
        264,
        9,
        true,
        "center",
      );
      if (data.settings.phone || data.settings.email || data.settings.instagram)
        label(
          "Para tener un mejor asesoramiento:",
          105,
          270,
          9,
          false,
          "center",
        );
      const { phone = "", email = "", instagram = "" } = data.settings;
      const contacts = [
        [phone, "Tel: ", "tel:"],
        [email, "Correo: ", "mailto:"],
        [instagram, "Instagram: @", "https://www.instagram.com/"],
      ]
        .filter(([v]) => v)
        .map(([v, k, url]) => [k + v, url + v]);
      p.setFont("helvetica", "normal").setFontSize(9);
      const sep = "    |    ",
        row = contacts.map((c) => c[0]).join(sep);
      let x = 105 - p.getTextWidth(row) / 2;
      label(row, 105, 276, 9, false, "center");
      for (const [txt, url] of contacts) {
        p.link(x, 272, p.getTextWidth(txt), 6, { url });
        x += p.getTextWidth(txt + sep);
      }
      label(
        receipt
          ? "Recibo X sin validez fiscal. No válido como factura."
          : "Cotización válida por 48 horas desde su emisión.",
        105,
        284,
        10,
        true,
        "center",
      );
      label(
        receipt ? "Cotización #" + b.number : "No válido como factura",
        15,
        291,
        8,
      );
      label("Página " + page, 195, 291, 8, false, "right");
      y = 52;
      if (table) head();
    }
    function head() {
      p.setFillColor("#ffefc1")
        .setDrawColor("#393939")
        .rect(15, y - 6, 180, 10, "FD");
      for (const x of [95, 135, 154]) p.line(x, y - 6, x, y + 4);
      ["Producto", "Precio unitario", "Cant.", "Total"].forEach((s, i) =>
        label(s, [55, 115, 144.5, 174.5][i], y, 11, true, "center", "#000000"),
      );
      y += 9;
    }
    function block(t, w, table = false) {
      p.setFont("helvetica", "normal").setFontSize(10);
      for (let s of p.splitTextToSize(t, w)) {
        if (y > 249) header(table);
        label(s, 18, y, 10, false, "left", "#301a2a", w);
        y += 6;
      }
    }
    header();
    function party(top, title, values, tax) {
      const height = receipt ? 39 : 29;
      p.setFillColor("#ffefc1").rect(15, top, 180, 9, "F");
      p.setDrawColor("#817680").setLineWidth(0.2).rect(15, top, 180, height);
      p.line(15, top + 9, 195, top + 9)
        .line(15, top + 19, 195, top + 19)
        .line(105, top + 9, 105, top + 29);
      label(title, 18, top + 6, 11, true, "left", "#000000");
      ["Nombre", "Domicilio", "Localidad", "Tel"].forEach((k, i) => {
        const x = i % 2 ? 108 : 18,
          h = top + (i < 2 ? 15 : 25);
        label(k + ":", x, h, 10, true, "left", "#000000");
        label(values[i] || "—", x + 21, h, 10, false, "left", "#301a2a", 63);
      });
      if (receipt) {
        p.line(15, top + 29, 195, top + 29);
        label("CUIT/CUIL:", 18, top + 35, 10, true, "left", "#000000");
        label(
          tax || "Sin informar",
          42,
          top + 35,
          10,
          false,
          "left",
          "#301a2a",
          147,
        );
      }
    }
    if (!receipt)
      party(48, "Datos del cliente", [b.client, b.address, b.city, b.phone]);
    y = receipt ? clientBottom + 11 : 90;
    head();
    for (const l of b.lines) {
      p.setFont("helvetica", "normal").setFontSize(10);
      const lines = p.splitTextToSize(l.name || "Artículo", 74);
      if (y + 5 * (lines.length - 1) > 248 && lines.length <= 38) header(true);
      let first = true;
      while (lines.length) {
        if (y > 248) header(true);
        const part = lines.splice(0, 1 + Math.floor((248 - y) / 5)),
          height = 10 + 5 * (part.length - 1);
        p.setDrawColor("#817680").rect(15, y - 5, 180, height);
        for (const x of [95, 135, 154]) p.line(x, y - 5, x, y - 5 + height);
        if (first)
          [l.qty, money(l.price), money(l.price * l.qty)].forEach((v, i) =>
            label(
              v,
              [144.5, 115, 174.5][i],
              y + 1,
              10,
              i === 2,
              "center",
              "#301a2a",
              [13, 34, 35][i],
            ),
          );
        part.forEach((v, i) =>
          label(v, 55, y + 1 + i * 5, 10, false, "center", "#301a2a", 74),
        );
        first = false;
        y += height;
      }
    }
    if (y > 241) header();
    p.setFillColor("#ffefc1").rect(105, y - 5, 90, 14, "F");
    label("TOTAL  ·  ARS", 109, y + 4, 11, true);
    label(money(b.total), 191, y + 4, 15, true, "right", "#301a2a", 53);
    y += 21;
    if (b.notes) {
      if (y > 241) header();
      label("Condiciones", 18, y, 11, true);
      y += 7;
      block(b.notes, 174);
    }
    p.save(
      (receipt ? "Tus-Ideas-3D-Recibo-X-" : "Tus-Ideas-3D-Cotizacion-") +
        b.number +
        ".pdf",
    );
    return true;
  } catch (e) {
    console.error(e);
    alert(
      "El presupuesto está guardado. Volvé a descargarlo desde el historial cuando termine de cargar el logo.",
    );
  }
}
