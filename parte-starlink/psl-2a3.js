function leerCampos(){
  const p = cur; if(!p) return;
  if($("tecFecha")) p.tecnico.fechaHora = $("tecFecha").value;
  if($("tecNombre")) p.tecnico.nombre = $("tecNombre").value.trim();
  if($("tecCert")) p.tecnico.certificacion = $("tecCert").value.trim();
  if($("cliOrder")) p.cliente.orderId = $("cliOrder").value.trim();
  if($("cliCuenta")) p.cliente.cuentaStarlink = $("cliCuenta").value.trim();
  if($("cliNombre")) p.cliente.nombre = $("cliNombre").value.trim();
  if($("cliDir")) p.cliente.direccion = $("cliDir").value.trim();
  if($("cliTel")) p.cliente.tel = $("cliTel").value.trim();
  if($("cliEmail")) p.cliente.email = $("cliEmail").value.trim();
  if($("motivoNo")) p.motivoNo = $("motivoNo").value.trim();
  if($("evUbic")) p.evaluacion.ubicacionOptima = $("evUbic").value.trim();
  if($("perfDesc")) p.evaluacion.perforacionDesc = $("perfDesc").value.trim();
  if($("servDesc")) p.evaluacion.serviciosDesc = $("servDesc").value.trim();
  if($("danosDesc")) p.instalacion.danosDesc = $("danosDesc").value.trim();
  if($("cableCada")) p.instalacion.cableAseguradoCada = $("cableCada").value;
  if($("ssid")) p.instalacion.ssid = $("ssid").value.trim();
  if($("ckMontaje")) p.cierre.checklist.montaje = $("ckMontaje").checked;
  if($("ckCable")) p.cierre.checklist.cable = $("ckCable").checked;
  if($("ckRouter")) p.cierre.checklist.router = $("ckRouter").checked;
  if($("ckLimpia")) p.cierre.checklist.limpia = $("ckLimpia").checked;
  if($("ckFormacion")) p.cierre.formacion = $("ckFormacion").checked;
  if($("ckLimpieza")) p.cierre.limpieza = $("ckLimpieza").checked;
  if($("danosAnot")) p.cierre.danosAnotados = $("danosAnot").value.trim();
  if($("ckCalidad")) p.cierre.controlCalidad = $("ckCalidad").checked;
  if($("comentarios")) p.cierre.comentariosCliente = $("comentarios").value.trim();
  if($("fechaFin")) p.cierre.fechaFin = $("fechaFin").value;
  p.actualizado = new Date().toISOString();
  if(p.estado==="borrador") p.estado = "en_curso";
}

async function cargarFotos(){
  const p = cur; if(!p) return;
  const map = {
    fzSelfie: p.tecnico.selfieId, fzObstr: p.evaluacion.fotoObstruccionesId, fzZona: p.evaluacion.fotoZonaAntenaId,
    fzRouterLugar: p.evaluacion.fotoRouterLugarId, fzAntena: p.instalacion.fotoAntenaFinalId,
    fzEntrada: p.instalacion.fotoEntradaCableId, fzRecorrido: p.instalacion.fotoRecorridoCableId,
    fzDanos: p.instalacion.danosFotoId, fzRouter: p.instalacion.fotoRouterId,
    fzAline: p.instalacion.capturaAlineacionId, fzSoft: p.instalacion.capturaSoftwareId, fzVel: p.instalacion.capturaVelocidadId
  };
  for(const [id,fotoId] of Object.entries(map)){
    const el = $(id); if(!el||!fotoId) continue;
    const u = await urlFoto(fotoId);
    if(u){ el.classList.add("has"); el.innerHTML = `<img src="${u}"><button type="button" class="rm" data-rm="${id}">Eliminar foto</button>`; }
  }
  const row = $("fotosExt");
  if(row){
    row.innerHTML = "";
    for(const id of (p.cliente.fotosExterior||[])){
      const u = await urlFoto(id);
      if(u){
        const img = document.createElement("img");
        img.src = u; img.dataset.id = id;
        img.onclick = async ()=>{ if(await confirmar("¿Eliminar esta foto?")){ p.cliente.fotosExterior=p.cliente.fotosExterior.filter(x=>x!==id); guardar(); pintarParte(); } };
        row.appendChild(img);
      }
    }
  }
  const er = $("extrasResumen");
  if(er){
    const ex = p.cierre.extras||[];
    er.innerHTML = ex.length ? ex.map(x=>`• ${esc(x.nombre)} — ${x.precio} €`).join("<br>") : "Ningún extra cobrado";
  }
}
