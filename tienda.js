(() => {
  const C = structuredClone(window.CONFIG), $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const local = ["localhost", "127.0.0.1"].includes(location.hostname);
  const prueba = local && params.has("prueba");

  if (prueba) {
    Object.assign(C, { abierta: true, proveedor_confirmado: true, comprobante_listo: true,
      plazo: "plazo ficticio de prueba", garantia: "garantía ficticia de prueba", fotos: ["prueba"] });
    C.vendedor = { nombre: "Vendedor Ficticio", ruc: "0000000000001", correo: "prueba@example.com",
      whatsapp: "593990000000", direccion: "Dirección ficticia" };
    C.producto.medidas = "medidas ficticias"; C.producto.voltaje = "voltaje ficticio";
  }

  // El checkout solo abre con todos los datos reales completos.
  const faltan = [
    ...Object.entries(C.vendedor).filter(([, v]) => !v).map(([k]) => "vendedor." + k),
    ...["abierta", "proveedor_confirmado", "comprobante_listo", "plazo", "garantia"].filter((k) => !C[k]),
    ...(C.fotos.length ? [] : ["fotos"]), ...["medidas", "voltaje"].filter((k) => !C.producto[k]).map((k) => "producto." + k),
  ];
  const abierta = faltan.length === 0;
  const total = "$" + C.producto.precio.toFixed(2);
  const canal = (params.get("c") || "directo").replace(/[^a-z0-9_-]/gi, "").slice(0, 20) || "directo";

  const medir = (evento) => {
    if (!C.goatcounter || prueba) return;
    new Image().src = `https://${C.goatcounter}.goatcounter.com/count?e=true&p=${evento}-${canal}`;
  };

  document.querySelectorAll("[data-v]").forEach((e) => { e.textContent = C[e.dataset.v] || "por confirmar"; });
  $("vendedor").textContent = C.vendedor.ruc
    ? `Vende: ${C.vendedor.nombre} · RUC ${C.vendedor.ruc} · ${C.vendedor.direccion} · ${C.vendedor.correo} · WhatsApp +${C.vendedor.whatsapp}`
    : "Datos del vendedor: por confirmar antes de abrir las ventas.";
  if (prueba || !abierta) {
    $("aviso").hidden = false;
    $("aviso").textContent = prueba ? "MODO DE PRUEBA: datos ficticios, no se envía nada."
      : "Vista previa: la tienda aún no está abierta.";
  }
  if (!$("formulario")) return;

  $("contenido").textContent = `Incluye ${C.producto.incluye}.`
    + (C.producto.medidas ? ` Medidas: ${C.producto.medidas}.` : "");
  $("precio").textContent = $("total").textContent = total;
  $("voltaje").textContent = C.producto.voltaje ? ", " + C.producto.voltaje : "";
  $("plazo").textContent = C.plazo || "por confirmar.";
  if (C.fotos.length && !prueba) {
    $("visual").replaceChildren(...C.fotos.map((src) => Object.assign(new Image(), { src, alt: C.producto.nombre })));
    $("pie").textContent = C.pie_fotos || "Fotos del producto.";
  }
  medir("visita");

  const f = $("formulario");
  if (!abierta) { f.hidden = true; $("cerrada").hidden = false; console.info("Falta para abrir:", faltan.join(", ")); return; }

  const celular = (v) => {
    const n = v.replace(/\D/g, "").replace(/^593/, "").replace(/^0+/, "");
    return /^9\d{8}$/.test(n) ? "0" + n : null;
  };
  const una = (v) => v.trim().replace(/\s+/g, " "); // una línea: evita campos inyectados en el mensaje
  const nuevoId = () => "EC-" + Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => (b % 32).toString(32)).join("").toUpperCase();

  f.addEventListener("input", (e) => { e.target.removeAttribute("aria-invalid"); $("error").textContent = ""; });
  f.addEventListener("focusin", () => medir("checkout"), { once: true });
  f.addEventListener("submit", (e) => {
    e.preventDefault();
    $("error").textContent = "";
    f.querySelectorAll("[aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid"));
    const d = Object.fromEntries(["nombre", "telefono", "direccion", "referencia"].map((k) => [k, una(f[k].value)]));
    const tel = celular(d.telefono);
    const fallo = d.nombre.length < 5 ? ["nombre", "Escribe tu nombre y apellido."]
      : !tel ? ["telefono", "Escribe un celular de Ecuador, por ejemplo 0991234567."]
      : d.direccion.length < 10 ? ["direccion", "Escribe la dirección completa: calle, número y sector."]
      : !f.acepta.checked ? ["acepta", "Marca la casilla para confirmar el pedido."] : null;
    if (fallo) {
      $("error").textContent = fallo[1];
      f[fallo[0]].setAttribute("aria-invalid", "true");
      f[fallo[0]].focus();
      return;
    }
    // Mismo celular en esta pestaña = mismo número de pedido, aunque reintente.
    const previo = JSON.parse(sessionStorage.getItem("pedido") || "null");
    const id = previo?.tel === tel ? previo.id : nuevoId();
    sessionStorage.setItem("pedido", JSON.stringify({ id, tel }));
    const mensaje = ["Hola, quiero confirmar este pedido:", `Pedido: ${id}`, `Producto: 1 ${C.producto.nombre}`,
      `Total: ${total} (pago al recibir)`, `Nombre: ${d.nombre}`, `Celular: ${tel}`, `Ciudad: ${C.ciudad}`,
      `Dirección: ${d.direccion}`, ...(d.referencia ? [`Referencia: ${d.referencia}`] : []), `Canal: ${canal}`].join("\n");
    const url = `https://wa.me/${C.vendedor.whatsapp}?text=${encodeURIComponent(mensaje)}`;
    $("numero").textContent = id;
    f.hidden = true;
    $("gracias").hidden = false;
    $("gracias").focus();
    medir("pedido");
    if (prueba) { $("abrir").hidden = true; $("mensaje").hidden = false; $("mensaje").textContent = mensaje; }
    else { $("abrir").href = url; window.open(url, "_blank", "noopener"); }
  });
  $("corregir").addEventListener("click", () => { $("gracias").hidden = true; f.hidden = false; f.nombre.focus(); });
})();
