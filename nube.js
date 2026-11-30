// ALMARA · conexión con Supabase (sesión, datos y fotos). Sin librerías externas.
"use strict";
window.Nube = (() => {
  const C = window.ALMARA_CONFIG || {};
  // ---------- Equipo: "ver como" (el administrador abre los datos de un técnico) ----------
  // Mientras se ve a un técnico, sus datos se guardan en el móvil aparte de los tuyos.
  const DATOS = ["almara-clientes-v1", "almara-planos-v1", "almara-pres-v1", "almara-material-v1",
    "almara-ts-clientes", "almara-ts-planos", "almara-ts-presupuestos", "almara-ts-material", "almara-fotos-pend", "almara-cobertura-v1", "almara-ts-cobertura"];
  const verComo = () => { try { return JSON.parse(sessionStorage.getItem("almara-ver")); } catch (e) { return null; } };
  (() => {
    const P = Storage.prototype, g = P.getItem, st = P.setItem, rm = P.removeItem;
    const map = function (k) { const v = this === window.localStorage && DATOS.includes(k) && verComo(); return v ? "almara-ver-" + v.uid + "-" + k : k; };
    P.getItem = function (k) { return g.call(this, map.call(this, k)); };
    P.setItem = function (k, v) { return st.call(this, map.call(this, k), v); };
    P.removeItem = function (k) { return rm.call(this, map.call(this, k)); };
  })();
  const URLB = String(C.supabaseUrl || "").replace(/\/+$/, ""), KEY = String(C.supabaseAnonKey || "");
  const SK = "almara-sesion", PEND = "almara-fotos-pend";
  // Qué se sincroniza y dónde vive en el móvil
  const CLAVES = {
    clientes: ["almara-clientes-v1"],
    planos: ["almara-planos-v1"],
    presupuestos: ["almara-pres-v1"],
    empresa: ["almara-empresa-v1", "almara-tarifas-v1"],
    material: ["almara-material-v1"],
    cobertura: ["almara-cobertura-v1"]
  };
  const configurado = () => /^https:\/\//.test(URLB) && KEY.length > 30;
  const sesion = () => { try { return JSON.parse(localStorage.getItem(SK)); } catch (e) { return null; } };
  const setSesion = s => { try { s ? localStorage.setItem(SK, JSON.stringify(s)) : localStorage.removeItem(SK); } catch (e) {} };
  const guardaSesion = r => setSesion({ access_token: r.access_token, refresh_token: r.refresh_token,
    expires_at: Date.now() / 1000 + (r.expires_in || 3600), user: { id: r.user.id, email: r.user.email } });

  async function pedir(path, opt = {}, ms = 9000) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), ms);
    try { return await fetch(URLB + path, { ...opt, signal: ctl.signal }); } finally { clearTimeout(t); }
  }
  async function entrar(email, password) {
    const r = await pedir("/auth/v1/token?grant_type=password", { method: "POST",
      headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ email, password }) });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(j.error_description || j.msg || j.error || ("Error " + r.status));
    // Si en este móvil había datos de otra cuenta, se borran (para no mezclarlos)
    sessionStorage.removeItem("almara-ver");
    const dueno = localStorage.getItem("almara-dueno");
    if (dueno && dueno !== j.user.id) { for (const k of DATOS) localStorage.removeItem(k); localStorage.removeItem("almara-ts-empresa");
      for (const k of ["almara-empresa-v1", "almara-tarifas-v1", "almara-contactos-cache", "almara-perfil"]) localStorage.removeItem(k); }
    localStorage.setItem("almara-dueno", j.user.id);
    guardaSesion(j); await cargarPerfil().catch(() => {}); return j;
  }
  // ---------- Perfil: administrador o técnico ----------
  function perfil() {
    const s = sesion(); let p = null;
    try { p = JSON.parse(localStorage.getItem("almara-perfil")); } catch (e) {}
    if (!s) return null;
    if (!p || p.user_id !== s.user.id) return { user_id: s.user.id, rol: "admin", nombre: "", serie: "", provisional: true };
    return p;
  }
  async function cargarPerfil() {
    if (!configurado() || !sesion()) return perfil();
    const r = await pedir("/rest/v1/rpc/mi_perfil", { method: "POST", headers: await cab({ "Content-Type": "application/json" }), body: "{}" });
    if (r.status === 404) { localStorage.setItem("almara-perfil", JSON.stringify({ user_id: sesion().user.id, rol: "admin", nombre: "", serie: "" })); return perfil(); }
    if (!r.ok) throw new Error("HTTP " + r.status);
    const p = await r.json(); localStorage.setItem("almara-perfil", JSON.stringify(p));
    if (p.rol !== "admin") sessionStorage.removeItem("almara-ver");
    return p;
  }
  const esAdmin = () => { const p = perfil(); return !p || p.rol === "admin"; };
  const esTecnico = () => { const p = perfil(); return !!p && p.rol !== "admin"; };
  // Serie de numeración (P-2026-J001): la del técnico, o la del técnico que estás viendo
  const serie = () => { const v = verComo(); if (v) return v.serie || ""; const p = perfil(); return p && p.rol !== "admin" ? (p.serie || "") : ""; };
  const objetivo = () => { const v = verComo(); return v ? v.uid : sesion().user.id; };
  function ver(m) { // m = {uid, nombre, serie} o null para volver a lo tuyo
    if (m) sessionStorage.setItem("almara-ver", JSON.stringify({ uid: m.uid, nombre: m.nombre, serie: m.serie || "" }));
    else sessionStorage.removeItem("almara-ver");
  }
  // Solo para páginas del administrador (contactos, estadísticas)
  function soloAdmin() {
    if (esTecnico()) { location.replace("/"); return false; }
    cargarPerfil().then(p => { if (p && p.rol !== "admin") location.replace("/"); }).catch(() => {});
    return true;
  }
  async function token() {
    const s = sesion();
    if (!s) throw Object.assign(new Error("Sin sesión"), { auth: true });
    if (s.expires_at - 60 > Date.now() / 1000) return s.access_token;
    const r = await pedir("/auth/v1/token?grant_type=refresh_token", { method: "POST",
      headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ refresh_token: s.refresh_token }) });
    if (r.status === 400 || r.status === 401) { setSesion(null); throw Object.assign(new Error("Sesión caducada"), { auth: true }); }
    if (!r.ok) throw new Error("Sin conexión");
    const j = await r.json(); guardaSesion(j); return j.access_token;
  }
  const cab = async extra => ({ apikey: KEY, Authorization: "Bearer " + await token(), ...extra });
  // Lista del equipo (solo administrador)
  async function equipo() { return api("equipo?select=user_id,email,nombre,rol,serie&order=creado"); }
  // Datos de todos (solo administrador): {user_id: {clave: valor}}
  async function datosEquipo(claves) {
    const filas = await api("datos?select=user_id,clave,valor&clave=in.(" + claves.join(",") + ")"), o = {};
    for (const f of filas) (o[f.user_id] = o[f.user_id] || {})[f.clave] = f.valor;
    return o;
  }
  // Aviso fijo arriba mientras ves los datos de un técnico
  function bandaVer() {
    const v = verComo(); if (!v || document.getElementById("bandaVer")) return;
    const b = document.createElement("a"); b.id = "bandaVer"; b.href = "#";
    b.style.cssText = "position:fixed;z-index:9999;left:50%;transform:translateX(-50%);top:calc(env(safe-area-inset-top,0px) + 2px);background:#E8730C;color:#fff;font:700 12px -apple-system,Helvetica,Arial,sans-serif;padding:5px 12px;border-radius:20px;box-shadow:0 2px 8px rgba(0,0,0,.25);white-space:nowrap;text-decoration:none";
    b.textContent = "👁 Viendo a " + v.nombre + " · Volver a lo mío";
    b.onclick = e => { e.preventDefault(); ver(null); location.href = "/"; };
    document.body.appendChild(b);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", bandaVer); else setTimeout(bandaVer);
  // ---------- Deslizar desde el borde izquierdo para volver atrás (en la app instalada) ----------
  function atras() {
    const vis = e => e && !e.hidden && e.offsetParent !== null;
    const velos = [...document.querySelectorAll(".velo.on")]; // 1) una hoja abierta: se cierra
    if (velos.length) { velos[velos.length - 1].classList.remove("on"); return; }
    const x3d = document.querySelector(".v3d .v3d-x"); if (vis(x3d)) { x3d.click(); return; } // 2) vista 3D
    const v = [...document.querySelectorAll('[data-pa="volver"]')].find(vis); if (v) { v.click(); return; } // 3) «‹ Presupuestos»
    const b = document.getElementById("bAtras") || document.getElementById("bInicio"); if (vis(b)) { b.click(); return; } // 4) botón ‹/⌂ de la pantalla
    if (location.pathname !== "/" && location.pathname !== "/index.html") location.href = "/"; // 5) al inicio
  }
  (() => {
    const app = (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone;
    if (!app || window.ALMARA_SIN_GESTO) return; // en Safari normal ya existe su propio gesto
    let x0 = 0, y0 = 0, dx = 0, on = false, ind = null;
    const pinta = (d, listo) => {
      if (!ind) { ind = document.createElement("div"); ind.style.cssText = "position:fixed;z-index:10000;left:-46px;top:50%;width:44px;height:44px;margin-top:-22px;border-radius:50%;background:#0B1F3A;color:#fff;font:700 26px/42px -apple-system,Helvetica,Arial,sans-serif;text-align:center;box-shadow:0 4px 14px rgba(0,0,0,.25);pointer-events:none;transition:background .15s"; ind.textContent = "‹"; document.body.appendChild(ind); }
      ind.style.transform = "translateX(" + Math.min(d, 90) + "px)"; ind.style.background = listo ? "#1E88E5" : "#0B1F3A";
    };
    const quita = () => { if (ind) { ind.remove(); ind = null; } on = false; };
    document.addEventListener("touchstart", e => {
      const t = e.touches[0]; on = false;
      if (e.touches.length !== 1 || t.clientX > 24) return;
      if (e.target.closest && e.target.closest("#lienzo,svg,canvas,.v3d,[data-sin-gesto]")) return; // dibujar en el plano no cuenta
      x0 = t.clientX; y0 = t.clientY; dx = 0; on = true;
    }, { passive: true });
    document.addEventListener("touchmove", e => {
      if (!on) return; const t = e.touches[0]; dx = t.clientX - x0; const dy = Math.abs(t.clientY - y0);
      if (dy > 40 && dy > dx) { quita(); return; }
      if (dx > 10) pinta(dx, dx > 70);
    }, { passive: true });
    document.addEventListener("touchend", () => { if (!on) return; const ok = dx > 70; quita(); if (ok) atras(); });
    document.addEventListener("touchcancel", quita);
  })();
  function salir() {
    sessionStorage.removeItem("almara-ver");
    const s = sesion();
    if (s && configurado()) pedir("/auth/v1/logout", { method: "POST", headers: { apikey: KEY, Authorization: "Bearer " + s.access_token } }).catch(() => {});
    setSesion(null);
  }
  // Si no hay sesión, a la portada. Sin Supabase configurado, la app funciona solo en el móvil.
  function requerir() {
    if (!configurado()) return true;
    if (!sesion()) { location.replace("/?volver=" + encodeURIComponent(location.pathname + location.search)); return false; }
    return true;
  }

  // ---------- Estado visible ----------
  let est = { t: "", c: "" };
  function estado(t, c) { est = { t, c }; const el = document.getElementById("nubeEst"); if (el) { el.title = t; el.style.color = c; } }
  const OK = "#7BD99B", PENDIENTE = "#F5B266", OFF = "#8FA3BC";

  // ---------- Datos ----------
  const ts = k => +localStorage.getItem("almara-ts-" + k) || 0;
  const setTs = (k, v) => localStorage.setItem("almara-ts-" + k, String(v));
  function leer(k) {
    const [a, b] = CLAVES[k];
    const pa = JSON.parse(localStorage.getItem(a) || "null");
    return b ? { a: pa, b: JSON.parse(localStorage.getItem(b) || "null") } : pa;
  }
  function escribir(k, v) {
    const [a, b] = CLAVES[k];
    if (b) { if (v && v.a != null) localStorage.setItem(a, JSON.stringify(v.a)); if (v && v.b != null) localStorage.setItem(b, JSON.stringify(v.b)); }
    else if (v != null) localStorage.setItem(a, JSON.stringify(v));
  }
  const tim = {};
  // Llamar después de cada guardado local: sube a la nube 1,5 s después
  function marcar(k) {
    try { setTs(k, Date.now()); } catch (e) {}
    if (!configurado() || !sesion()) return;
    estado("Pendiente de guardar en la nube", PENDIENTE);
    clearTimeout(tim[k]); tim[k] = setTimeout(() => subir(k).catch(() => {}), 1500);
  }
  async function subir(k) {
    if (k === "empresa" && (esTecnico() || verComo())) return;
    const valor = leer(k); if (valor == null) return;
    const r = await pedir("/rest/v1/datos?on_conflict=user_id,clave", { method: "POST",
      headers: await cab({ "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" }),
      body: JSON.stringify({ user_id: objetivo(), clave: k, valor, actualizado: new Date(ts(k) || Date.now()).toISOString() }) }, 20000);
    if (!r.ok) { estado("No se ha podido guardar en la nube", PENDIENTE); throw new Error(await r.text()); }
    estado("Guardado en la nube", OK);
  }
  // Compara móvil y nube y se queda con lo más reciente. Devuelve las claves que han cambiado en el móvil.
  async function sincronizar(claves) {
    claves = claves || Object.keys(CLAVES);
    if (!configurado() || !sesion()) return [];
    if (verComo()) claves = claves.filter(k => k !== "empresa");
    if (!claves.length) return [];
    const cambiadas = [];
    try {
      await cargarPerfil().catch(() => {});
      const tec = esTecnico(), yo = objetivo();
      // El técnico ve sus filas y la de empresa del administrador; el administrador filtra por la persona
      const r = await pedir("/rest/v1/datos?select=user_id,clave,valor,actualizado&clave=in.(" + claves.join(",") + ")" + (tec ? "" : "&user_id=eq." + yo), { headers: await cab() });
      if (!r.ok) throw new Error("HTTP " + r.status);
      const filas = await r.json(), rem = {};
      for (const f of filas) {
        if (tec && f.clave === "empresa") { if (f.user_id !== yo) rem.empresa = f; continue; }
        if (f.user_id && f.user_id !== yo) continue;
        rem[f.clave] = f;
      }
      if (!localStorage.getItem("almara-dueno")) localStorage.setItem("almara-dueno", sesion().user.id);
      for (const k of claves) {
        if (tec && k === "empresa") { // tarifas y datos de empresa: siempre los del administrador
          const f = rem.empresa;
          if (f && Date.parse(f.actualizado) !== ts(k)) { escribir(k, f.valor); setTs(k, Date.parse(f.actualizado)); cambiadas.push(k); }
          continue;
        }
        const loc = ts(k), f = rem[k], tr = f ? Date.parse(f.actualizado) : 0;
        if (f && tr > loc) { escribir(k, f.valor); setTs(k, tr); cambiadas.push(k); }
        else if (loc > tr && leer(k) != null) await subir(k);
      }
      estado("Sincronizado", OK);
    } catch (e) {
      if (e.auth) { requerir(); return []; }
      estado("Sin conexión: se guardará cuando vuelva", OFF);
    }
    return cambiadas;
  }

  // ---------- Fotos (Supabase Storage, carpeta privada del usuario) ----------
  const pend = () => { try { return JSON.parse(localStorage.getItem(PEND)) || []; } catch (e) { return []; } };
  const setPend = a => localStorage.setItem(PEND, JSON.stringify([...new Set(a)]));
  const ruta = id => `fotos/${objetivo()}/${encodeURIComponent(id)}.jpg`;
  async function subirFoto(id, blob) {
    if (!configurado() || !sesion()) return;
    try {
      const r = await pedir("/storage/v1/object/" + ruta(id), { method: "POST",
        headers: await cab({ "Content-Type": "image/jpeg", "x-upsert": "true" }), body: blob }, 60000);
      if (!r.ok) throw new Error("HTTP " + r.status);
      setPend(pend().filter(x => x !== id));
    } catch (e) { setPend(pend().concat(id)); }
  }
  async function bajarFoto(id) {
    if (!configurado() || !sesion()) return null;
    try {
      const r = await pedir("/storage/v1/object/authenticated/" + ruta(id), { headers: await cab() }, 60000);
      return r.ok ? await r.blob() : null;
    } catch (e) { return null; }
  }
  function borrarFoto(id) {
    if (!configurado() || !sesion()) return;
    cab().then(h => pedir("/storage/v1/object/" + ruta(id), { method: "DELETE", headers: h })).catch(() => {});
  }
  // Reintenta las fotos que no se pudieron subir (obtener(id) devuelve el blob local o null)
  async function reintentarFotos(obtener) {
    for (const id of pend()) { const b = await obtener(id).catch(() => null); if (b) await subirFoto(id, b); }
  }
  // Clientes guardados en este móvil (para enlazar planos y presupuestos)
  function clientes() { try { return (JSON.parse(localStorage.getItem("almara-clientes-v1")) || {}).clientes || []; } catch (e) { return []; } }

  // Peticiones directas a la base de datos (contactos, enlaces de presupuestos…)
  async function api(path, opt = {}) {
    if (!configurado() || !sesion()) throw new Error("Sin conexión con la nube");
    const r = await pedir("/rest/v1/" + path, { ...opt, headers: await cab({ "Content-Type": "application/json", ...(opt.headers || {}) }) }, 20000);
    if (!r.ok) throw new Error("HTTP " + r.status + " " + (await r.text()).slice(0, 200));
    const t = await r.text(); return t ? JSON.parse(t) : null;
  }
  // Funciones de Supabase (Edge Functions) con tu sesión, p. ej. la IA de presupuestos
  async function funcion(nombre, cuerpo, ms = 90000) {
    if (!configurado() || !sesion()) throw new Error("Hay que tener conexión e iniciar sesión");
    const r = await pedir("/functions/v1/" + nombre, { method: "POST", body: JSON.stringify(cuerpo), headers: await cab({ "Content-Type": "application/json" }) }, ms);
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch (e) {}
    if (!r.ok) throw new Error((j && j.error) || ("Error " + r.status + (r.status === 404 ? ": falta crear la función «" + nombre + "» en Supabase" : "")));
    return j;
  }
  // Funciones públicas (sin sesión), para la página que ve el cliente
  async function rpcPublica(fn, args) {
    const r = await pedir("/rest/v1/rpc/" + fn, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify(args) }, 15000);
    if (!r.ok) throw new Error("HTTP " + r.status);
    return r.json();
  }
  return { perfil, cargarPerfil, esAdmin, esTecnico, serie, ver, verComo, soloAdmin, equipo, datosEquipo, yo: () => sesion() && sesion().user.id,
    atras, api, funcion, rpcPublica, configurado, sesion, entrar, salir, requerir, marcar, sincronizar, subirFoto, bajarFoto, borrarFoto, reintentarFotos,
    clientes, estado: () => est, CLAVES };
})();

// ---------- Deslizar hacia abajo para actualizar (solo con la app abierta desde la pantalla de inicio) ----------
(function () {
  const app = window.navigator.standalone === true || (window.matchMedia && matchMedia("(display-mode: standalone)").matches);
  if (!app || !("ontouchstart" in window)) return;
  const UMBRAL = 70, MAX = 110;
  let y0 = null, tirando = false, dist = 0, ind = null, recargando = false;
  function crear() {
    if (ind) return ind;
    const st = document.createElement("style");
    st.textContent = "#ptr{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 8px);z-index:9999;width:40px;height:40px;margin-left:-20px;border-radius:50%;background:#fff;box-shadow:0 4px 14px rgba(11,31,58,.25);display:grid;place-items:center;pointer-events:none;opacity:0;transform:translateY(-60px)}" +
      "#ptr svg{width:22px;height:22px;transition:transform .15s}#ptr.listo svg{transform:rotate(180deg)}#ptr.gira svg{animation:ptrg .8s linear infinite}@keyframes ptrg{to{transform:rotate(360deg)}}";
    document.head.appendChild(st);
    ind = document.createElement("div"); ind.id = "ptr"; ind.setAttribute("aria-hidden", "true");
    ind.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="#0B1F3A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>';
    document.body.appendChild(ind); return ind;
  }
  function pintar(d, anim) {
    const el = crear(); el.style.transition = anim ? "transform .25s, opacity .25s" : "none";
    el.style.transform = "translateY(" + (d - 60) + "px)"; el.style.opacity = Math.min(1, d / UMBRAL);
    el.classList.toggle("listo", d >= UMBRAL);
  }
  function bloqueado(t) {
    const de = document.scrollingElement || document.documentElement;
    if (de.scrollTop > 0 || window.scrollY > 0) return true;
    const ov = getComputedStyle(document.body).overflow + getComputedStyle(document.documentElement).overflow;
    if (/hidden/.test(ov)) return true;                               // pantallas fijas, como el editor de planos
    if (document.querySelector(".velo.on")) return true;              // con una ventana abierta
    const a = document.activeElement;
    if (a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return true; // escribiendo en un campo
    for (let e = t; e && e !== document.body; e = e.parentElement) {
      if (e.tagName === "CANVAS" || e.hasAttribute("data-no-ptr")) return true;
      if (e.scrollTop > 0) return true;                                // dentro de una lista ya desplazada
    }
    return false;
  }
  document.addEventListener("touchstart", e => {
    if (recargando || e.touches.length !== 1 || bloqueado(e.target)) { y0 = null; return; }
    y0 = e.touches[0].clientY; tirando = false; dist = 0;
  }, { passive: true });
  document.addEventListener("touchmove", e => {
    if (y0 === null) return;
    const dy = e.touches[0].clientY - y0;
    if (dy <= 0) { if (tirando) pintar(0, false); y0 = tirando ? y0 : null; dist = 0; return; }
    tirando = true; dist = Math.min(MAX, dy * 0.5); pintar(dist, false);
  }, { passive: true });
  function soltar() {
    if (y0 === null) return; y0 = null;
    if (!tirando) return; tirando = false;
    if (dist >= UMBRAL) {
      recargando = true; pintar(UMBRAL, true); ind.classList.remove("listo"); ind.classList.add("gira");
      setTimeout(() => location.reload(), 150);
    } else pintar(0, true);
  }
  document.addEventListener("touchend", soltar, { passive: true });
  document.addEventListener("touchcancel", soltar, { passive: true });
})();
