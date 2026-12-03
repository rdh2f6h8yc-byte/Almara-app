// ALMARA · Lee un presupuesto (PDF o foto) con Claude y devuelve sus datos para guardarlo en la app.
// Secretos en Supabase (Edge Functions → Secrets):
//   ANTHROPIC_API_KEY  (obligatorio, el mismo que usa ia-presupuesto)
//   ANTHROPIC_MODEL    (opcional, por defecto claude-sonnet-5-5)
// Se despliega con «Verify JWT» activado: solo la puede usar quien ha iniciado sesión en la app.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (o: unknown, status = 200) =>
  new Response(JSON.stringify(o), { status, headers: { ...CORS, "Content-Type": "application/json" } });

const TOOL = {
  name: "guardar_presupuesto",
  description: "Guarda los datos de un presupuesto de una empresa instaladora española.",
  input_schema: {
    type: "object",
    properties: {
      es_presupuesto: { type: "boolean", description: "true si el documento es un presupuesto, oferta, proforma o factura con partidas e importes; false si no tiene nada que ver" },
      numero: { type: "string", description: "Número o referencia del presupuesto; vacío si no aparece" },
      fecha: { type: "string", description: "Fecha en formato AAAA-MM-DD; vacío si no aparece" },
      titulo: { type: "string", description: "Título corto del trabajo (máx. 8 palabras), por ejemplo «Instalación Starlink y WiFi en masía»" },
      cliente: {
        type: "object",
        properties: {
          nombre: { type: "string" }, nif: { type: "string", description: "NIF/CIF/NIE sin espacios" },
          direccion: { type: "string" }, contacto: { type: "string", description: "Persona de contacto si es una empresa" },
          telefono: { type: "string" }, email: { type: "string" },
        },
      },
      cliente_es_empresa: { type: "boolean", description: "true si el cliente es una empresa o sociedad (S.L., S.A., CIF que empieza por letra distinta de X/Y/Z, etc.)" },
      iva_porcentaje: { type: "number", description: "Tipo de IVA aplicado (normalmente 21). 0 si no lleva IVA" },
      precios_con_iva: { type: "boolean", description: "true si los precios de las partidas ya incluyen el IVA" },
      partidas: {
        type: "array",
        description: "Una entrada por cada línea con importe del presupuesto, en el mismo orden. No incluyas las líneas de subtotal, IVA ni total.",
        items: {
          type: "object",
          properties: {
            concepto: { type: "string", description: "Concepto principal de la línea" },
            descripcion: { type: "string", description: "Detalle o descripción adicional; vacío si no hay" },
            cantidad: { type: "number" },
            precio_unitario: { type: "number", description: "Precio por unidad tal como aparece (con o sin IVA según precios_con_iva)" },
            importe: { type: "number", description: "Importe de la línea tal como aparece" },
          },
          required: ["concepto", "cantidad", "precio_unitario"],
        },
      },
      base_imponible: { type: "number", description: "Base imponible total sin IVA; 0 si no aparece" },
      total: { type: "number", description: "Total a pagar con IVA; 0 si no aparece" },
      notas: { type: "array", items: { type: "string" }, description: "Condiciones, validez, forma de pago u otras notas del documento, una por línea" },
    },
    required: ["es_presupuesto", "partidas", "cliente"],
  },
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Método no permitido" }, 405);
  const env = (k: string) => (Deno.env.get(k) || "").replace(/\s+/g, "").replace(/^["']+|["']+$/g, "");
  const key = env("ANTHROPIC_API_KEY");
  if (!key) return json({ error: "Falta el secreto ANTHROPIC_API_KEY en Supabase" }, 500);
  // Solo tú y tu equipo activo (como ia-presupuesto)
  const auth = req.headers.get("authorization") || "";
  const pr = await fetch(env("SUPABASE_URL") + "/rest/v1/rpc/mi_perfil", {
    method: "POST", body: "{}",
    headers: { authorization: auth, apikey: env("SUPABASE_ANON_KEY"), "content-type": "application/json" },
  });
  const perfil = pr.ok ? await pr.json() : null;
  if (!perfil || !["admin", "tecnico"].includes(perfil.rol)) return json({ error: "No autorizado" }, 401);
  try {
    const { archivo, tipo } = await req.json();
    if (!archivo || !tipo) return json({ error: "No llega el documento" }, 400);
    if (archivo.length > 14_000_000) return json({ error: "El archivo es demasiado grande (máx. unos 10 MB)" }, 413);
    const doc = tipo === "application/pdf"
      ? { type: "document", source: { type: "base64", media_type: "application/pdf", data: archivo } }
      : { type: "image", source: { type: "base64", media_type: tipo, data: archivo } };
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-5-5",
        max_tokens: 16000,
        tools: [TOOL],
        tool_choice: { type: "auto" },
        messages: [{
          role: "user",
          content: [doc, {
            type: "text",
            text: "Es un presupuesto de una empresa instaladora española (Starlink, WiFi, redes, cámaras, electricidad, ICT). " +
              "Extrae todos sus datos llamando OBLIGATORIAMENTE a la herramienta guardar_presupuesto (una sola vez, sin escribir texto aparte), copiando los conceptos y las cifras tal como aparecen. " +
              "Importes en euros con punto decimal. El cliente es a quien va dirigido el presupuesto, no la empresa que lo emite. " +
              "Si una línea no indica cantidad, pon 1.",
          }],
        }],
      }),
    });
    const t = await r.text();
    if (!r.ok) return json({ error: "La IA ha devuelto un error (" + r.status + "): " + t.slice(0, 200) }, 502);
    const out = JSON.parse(t);
    const bloques = (out.content || []) as { type: string; input?: unknown; text?: string }[];
    const uso = bloques.find((c) => c.type === "tool_use");
    if (uso) return json(uso.input);
    // Por si el modelo responde en texto: buscar el JSON dentro
    const texto = bloques.filter((c) => c.type === "text").map((c) => c.text || "").join("\n");
    const i = texto.indexOf("{"), f = texto.lastIndexOf("}");
    if (i >= 0 && f > i) {
      try { return json(JSON.parse(texto.slice(i, f + 1))); } catch (_) { /* sigue */ }
    }
    return json({ error: "La IA no ha devuelto datos. Prueba otra vez." }, 502);
  } catch (e) {
    return json({ error: "No se ha podido leer: " + ((e as Error).message || e) }, 500);
  }
});
