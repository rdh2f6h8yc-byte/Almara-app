function pintarParte(){
  const p = cur;
  $("titulo").textContent = p.cliente.nombre || "Nuevo parte Starlink";
  const pct = progreso(p);
  const fases = [{n:1,t:"1 · Registro"},{n:2,t:"2 · Evaluación"},{n:3,t:"3 · Instalación"},{n:4,t:"4 · Cierre"}];
  let h = `<div class="prog"><i style="width:${pct}%"></i></div><div class="fase-nav">${fases.map(f=>`<button data-f="${f.n}" class="${fase===f.n?"on":""}">${f.t}</button>`).join("")}</div>`;
  if(fase===1) h += htmlFase1(p); else if(fase===2) h += htmlFase2(p); else if(fase===3) h += htmlFase3(p); else h += htmlFase4(p);
  h += `<div class="fila2" style="margin-top:18px">${fase>1?`<button class="btn" id="bAnt">‹ Anterior</button>`:""}${fase<4?`<button class="btn az" id="bSig">Siguiente ›</button>`:`<button class="btn lima" id="bFin">Finalizar y generar PDF</button>`}</div><button class="btn" id="bGuardar" style="margin-top:8px">Guardar progreso</button>${p.estado!=="finalizado"?`<button class="btn rojo" id="bBorrar" style="margin-top:8px">Eliminar este parte</button>`:""}`;
  $("main").innerHTML = h; bindParte(); cargarFotos();
}

function htmlFase1(p){
  return `<div class="acc"><button type="button"><span style="font-size:18px">👷</span> Información del técnico <span>▾</span></button><div class="cuerpo">
<label>Fecha / Hora <span class="req">*</span><input type="datetime-local" id="tecFecha" value="${esc((p.tecnico.fechaHora||"").replace(" ","T").slice(0,16))}"></label>
<label>Nombre del técnico <span class="req">*</span><input id="tecNombre" value="${esc(p.tecnico.nombre)}"></label>
<label>Nº de certificación <span class="req">*</span><input id="tecCert" value="${esc(p.tecnico.certificacion)}" placeholder="Ej: a602-e518-3537-a1ac"></label>
<label>Selfie del instalador <span class="req">*</span></label><div class="foto-zone" id="fzSelfie">${p.tecnico.selfieId?"":"📷 Toca para hacer o elegir foto"}</div>
<label>Ubicación actual</label><div class="gps"><span id="gpsTxt">${p.tecnico.lat?`📍 ${p.tecnico.lat.toFixed(5)}, ${p.tecnico.lng.toFixed(5)}`:"Sin ubicación"}</span><button type="button" id="bGps">Capturar</button></div>
</div></div>
<div class="acc"><button type="button"><span style="font-size:18px">🏠</span> Información cliente y vivienda <span>▾</span></button><div class="cuerpo">
<label>Order ID <span class="req">*</span><input id="cliOrder" value="${esc(p.cliente.orderId)}" placeholder="ES-RE-..."></label>
<label>Nº de cuenta Starlink <span class="req">*</span><input id="cliCuenta" value="${esc(p.cliente.cuentaStarlink)}" placeholder="ACC-..."></label>
<label>Nombre completo del cliente <span class="req">*</span><input id="cliNombre" value="${esc(p.cliente.nombre)}"></label>
<label>Dirección de la instalación <span class="req">*</span><input id="cliDir" value="${esc(p.cliente.direccion)}"></label>
<div class="g2"><label>Teléfono<input id="cliTel" type="tel" value="${esc(p.cliente.tel)}"></label><label>Email<input id="cliEmail" type="email" value="${esc(p.cliente.email)}"></label></div>
<label>Fotos del exterior de la vivienda</label><div class="fotos-row" id="fotosExt"></div><button class="btn" id="bFotoExt" style="margin-top:6px">＋ Añadir foto exterior</button>
</div></div>
<div class="acc"><button type="button"><span style="font-size:18px">📅</span> ¿Se puede instalar hoy? <span>▾</span></button><div class="cuerpo">
<label>¿Se puede hacer hoy la instalación? <span class="req">*</span></label>
<div class="seg"><button type="button" data-hoy="1" class="${p.sePuedeInstalar===true?"on":""}">Sí</button><button type="button" data-hoy="0" class="${p.sePuedeInstalar===false?"on":""}">No</button></div>
<div id="motivoNoBox" ${p.sePuedeInstalar===false?"":"hidden"}><label>Motivo<input id="motivoNo" value="${esc(p.motivoNo)}"></label></div>
</div></div>`;
}

function htmlFase2(p){
  const e = p.evaluacion;
  return `<div class="acc"><button type="button"><span style="font-size:18px">📡</span> Estudio del sitio <span>▾</span></button><div class="cuerpo">
<label>Ubicación óptima de la antena<textarea id="evUbic" rows="2">${esc(e.ubicacionOptima)}</textarea></label>
<label>Foto: análisis de obstrucción (app Starlink)</label><div class="foto-zone" id="fzObstr">${e.fotoObstruccionesId?"":"📷 Subir captura del test"}</div>
<label>¿Test de obstrucciones completo?</label><div class="seg"><button type="button" data-test="completo" class="${e.testObstrucciones==="completo"?"on":""}">Sí, completo</button><button type="button" data-test="parcial" class="${e.testObstrucciones==="parcial"?"on":""}">Parcial</button></div>
<label>Foto: zona antena antes de tocar nada <span class="req">*</span></label><div class="foto-zone" id="fzZona">${e.fotoZonaAntenaId?"":"📷 Foto de la zona"}</div>
<label>¿Perforación requerida? <span class="req">*</span></label><div class="seg"><button type="button" data-perf="1" class="${e.perforacion===true?"on":""}">Sí</button><button type="button" data-perf="0" class="${e.perforacion===false?"on":""}">No</button></div>
<div id="perfBox" ${e.perforacion===true?"":"hidden"}><label>Tamaño y ubicación<input id="perfDesc" value="${esc(e.perforacionDesc)}"></label></div>
<label>Foto: lugar del router <span class="req">*</span></label><div class="foto-zone" id="fzRouterLugar">${e.fotoRouterLugarId?"":"📷 Foto del lugar del router"}</div>
</div></div>
<div class="acc"><button type="button"><span style="font-size:18px">➕</span> Servicios adicionales <span>▾</span></button><div class="cuerpo">
<label>¿Servicios adicionales?</label><div class="seg"><button type="button" data-serv="0" class="${!e.serviciosAdicionales?"on":""}">No</button><button type="button" data-serv="1" class="${e.serviciosAdicionales?"on":""}">Sí</button></div>
<div id="servBox" ${e.serviciosAdicionales?"":"hidden"}><label>Descripción<textarea id="servDesc" rows="2">${esc(e.serviciosDesc)}</textarea></label></div>
</div></div>
<div class="acc"><button type="button"><span style="font-size:18px">✅</span> Reconocimientos del cliente <span>▾</span></button><div class="cuerpo">
<label>¿Obstrucciones explicadas? <span class="req">*</span></label><div class="seg"><button type="button" data-expl="1" class="${e.obstruccionesExplicadas===true?"on":""}">Sí</button><button type="button" data-expl="0" class="${e.obstruccionesExplicadas===false?"on":""}">No</button></div>
<label>¿Obstrucciones inevitables? <span class="req">*</span></label><div class="seg"><button type="button" data-inev="1" class="${e.obstruccionesInevitables===true?"on":""}">Sí</button><button type="button" data-inev="0" class="${e.obstruccionesInevitables===false?"on":""}">No</button></div>
<label>Firma del cliente (pre-instalación) <span class="req">*</span></label>
<div id="firmaPreBox">${e.firmaPre?`<div class="card" style="padding:10px"><img src="${e.firmaPre.png}" style="max-width:100%;max-height:80px"><small>Firmado por ${esc(e.firmaPre.nombre||"")} · ${fES(e.firmaPre.fecha)}</small><br><button class="btn" id="bFirmaPre" style="margin-top:6px">Cambiar firma</button></div>`:`<button class="btn az" id="bFirmaPre">Agregar firma del cliente</button>`}</div>
</div></div>`;
}

function htmlFase3(p){
  const i = p.instalacion;
  return `<div class="acc"><button type="button"><span style="font-size:18px">🛰️</span> Instalación de la antena <span>▾</span></button><div class="cuerpo">
<label>Tipo de soporte <span class="req">*</span></label><div class="seg"><button type="button" data-sop="Standard" class="${i.soporte==="Standard"?"on":""}">Starlink Standard</button><button type="button" data-sop="Mini" class="${i.soporte==="Mini"?"on":""}">Starlink Mini</button></div>
<label>Foto: antena instalada <span class="req">*</span></label><div class="foto-zone" id="fzAntena">${i.fotoAntenaFinalId?"":"📷 Foto final de la antena"}</div>
</div></div>
<div class="acc"><button type="button"><span style="font-size:18px">🔌</span> Tendido de cable <span>▾</span></button><div class="cuerpo">
<label>Foto: punto de entrada del cable <span class="req">*</span></label><div class="foto-zone" id="fzEntrada">${i.fotoEntradaCableId?"":"📷 Foto del punto de entrada"}</div>
<label>Foto: recorrido del cable <span class="req">*</span></label><div class="foto-zone" id="fzRecorrido">${i.fotoRecorridoCableId?"":"📷 Foto del recorrido"}</div>
<label>¿Daños existentes?</label><div class="seg"><button type="button" data-dan="0" class="${!i.danosExistentes?"on":""}">No</button><button type="button" data-dan="1" class="${i.danosExistentes?"on":""}">Sí</button></div>
<div id="danosBox" ${i.danosExistentes?"":"hidden"}><label>Descripción<textarea id="danosDesc" rows="2">${esc(i.danosDesc)}</textarea></label><label>Foto daños</label><div class="foto-zone" id="fzDanos">${i.danosFotoId?"":"📷 Foto de daños"}</div></div>
<label>Cable asegurado cada (m)<input id="cableCada" type="number" step="0.1" value="${esc(i.cableAseguradoCada)}" placeholder="0.6"></label>
</div></div>
<div class="acc"><button type="button"><span style="font-size:18px">📶</span> Router y configuración <span>▾</span></button><div class="cuerpo">
<label>Foto: router instalado <span class="req">*</span></label><div class="foto-zone" id="fzRouter">${i.fotoRouterId?"":"📷 Foto del router"}</div>
<label>Captura alineación final <span class="req">*</span></label><div class="foto-zone" id="fzAline">${i.capturaAlineacionId?"":"📷 Captura de alineación"}</div>
<label>Captura actualización software</label><div class="foto-zone" id="fzSoft">${i.capturaSoftwareId?"":"📷 Captura de software"}</div>
<label>SSID WiFi configurado <span class="req">*</span><input id="ssid" value="${esc(i.ssid)}"></label>
<label>Captura test de velocidad <span class="req">*</span></label><div class="foto-zone" id="fzVel">${i.capturaVelocidadId?"":"📷 Captura del speed test"}</div>
</div></div>`;
}

function htmlFase4(p){
  const c = p.cierre; const ck = c.checklist || {};
  return `<div class="acc"><button type="button"><span style="font-size:18px">🔍</span> Revisión de la instalación <span>▾</span></button><div class="cuerpo">
<label class="chk"><input type="checkbox" id="ckMontaje" ${ck.montaje?"checked":""}> Montaje nivelado y sellado</label>
<label class="chk"><input type="checkbox" id="ckCable" ${ck.cable?"checked":""}> Cable asegurado y sellado</label>
<label class="chk"><input type="checkbox" id="ckRouter" ${ck.router?"checked":""}> Router encendido y app enseñada</label>
<label class="chk"><input type="checkbox" id="ckLimpia" ${ck.limpia?"checked":""}> Zona de trabajo limpia</label>
</div></div>
<div class="acc"><button type="button"><span style="font-size:18px">📚</span> Formación y limpieza <span>▾</span></button><div class="cuerpo">
<label class="chk"><input type="checkbox" id="ckFormacion" ${c.formacion?"checked":""}> Formación realizada</label>
<label class="chk"><input type="checkbox" id="ckLimpieza" ${c.limpieza?"checked":""}> Limpieza realizada</label>
<label>Daños anotados<textarea id="danosAnot" rows="2">${esc(c.danosAnotados)}</textarea></label>
<label class="chk"><input type="checkbox" id="ckCalidad" ${c.controlCalidad?"checked":""}> Control de calidad OK</label>
</div></div>
<div class="acc"><button type="button"><span style="font-size:18px">💬</span> Conformidad del cliente <span>▾</span></button><div class="cuerpo">
<label>Comentarios del cliente<textarea id="comentarios" rows="2">${esc(c.comentariosCliente)}</textarea></label>
</div></div>
<div class="acc"><button type="button"><span style="font-size:18px">🧾</span> Cierre y firmas <span>▾</span></button><div class="cuerpo">
<label>Fecha y hora de finalización <span class="req">*</span><input type="datetime-local" id="fechaFin" value="${esc((c.fechaFin||"").replace(" ","T").slice(0,16))}"></label>
<label>Extras cobrados (Anexo B)</label><button class="btn" id="bExtras">Gestionar extras (${(c.extras||[]).length})</button>
<div id="extrasResumen" style="margin:8px 0;font-size:13.5px;color:var(--gris)"></div>
<label>Estado de la instalación <span class="req">*</span></label>
<div class="seg"><button type="button" data-est="completa" class="${c.estadoInstalacion==="completa"?"on":""}">Completa</button><button type="button" data-est="parcial" class="${c.estadoInstalacion==="parcial"?"on":""}">Parcial / Incompleta</button></div>
<label>Firma FINAL del cliente <span class="req">*</span></label>
<div id="firmaCliBox">${c.firmaCliente?`<div class="card" style="padding:10px"><img src="${c.firmaCliente.png}" style="max-width:100%;max-height:80px"><small>${esc(c.firmaCliente.nombre||"")}</small><br><button class="btn" id="bFirmaCli" style="margin-top:6px">Cambiar</button></div>`:`<button class="btn az" id="bFirmaCli">Agregar firma del cliente</button>`}</div>
<label>Firma del técnico <span class="req">*</span></label>
<div id="firmaTecBox">${c.firmaTecnico?`<div class="card" style="padding:10px"><img src="${c.firmaTecnico.png}" style="max-width:100%;max-height:80px"><small>${esc(c.firmaTecnico.nombre||"")}</small><br><button class="btn" id="bFirmaTec" style="margin-top:6px">Cambiar</button></div>`:`<button class="btn az" id="bFirmaTec">Agregar firma del técnico</button>`}</div>
</div></div>`;
}
