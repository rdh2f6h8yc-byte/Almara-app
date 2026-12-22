function bindParte(){
  document.querySelectorAll(".acc>button").forEach(b=>{
    b.onclick = ()=> b.parentElement.classList.toggle("cerrado");
  });
  document.querySelectorAll("[data-f]").forEach(b=>{
    b.onclick = ()=>{ leerCampos(); guardar(); fase=+b.dataset.f; pintarParte(); };
  });
  if($("bAnt")) $("bAnt").onclick = ()=>{ leerCampos(); guardar(); fase--; pintarParte(); };
  if($("bSig")) $("bSig").onclick = ()=>{ leerCampos(); guardar(); fase++; pintarParte(); };
  if($("bGuardar")) $("bGuardar").onclick = ()=>{ leerCampos(); guardar(); aviso("Guardado"); };
  if($("bBorrar")) $("bBorrar").onclick = async ()=>{
    if(!await confirmar("¿Eliminar este parte Starlink? No se puede deshacer.")) return;
    db.partes = db.partes.filter(x=>x.id!==cur.id); guardar(); irLista();
  };
  if($("bFin")) $("bFin").onclick = finalizar;

  document.querySelectorAll("[data-hoy]").forEach(b=>b.onclick=()=>{ leerCampos(); cur.sePuedeInstalar=b.dataset.hoy==="1"; pintarParte(); });
  document.querySelectorAll("[data-test]").forEach(b=>b.onclick=()=>{ leerCampos(); cur.evaluacion.testObstrucciones=b.dataset.test; pintarParte(); });
  document.querySelectorAll("[data-perf]").forEach(b=>b.onclick=()=>{ leerCampos(); cur.evaluacion.perforacion=b.dataset.perf==="1"; pintarParte(); });
  document.querySelectorAll("[data-serv]").forEach(b=>b.onclick=()=>{ leerCampos(); cur.evaluacion.serviciosAdicionales=b.dataset.serv==="1"; pintarParte(); });
  document.querySelectorAll("[data-expl]").forEach(b=>b.onclick=()=>{ leerCampos(); cur.evaluacion.obstruccionesExplicadas=b.dataset.expl==="1"; pintarParte(); });
  document.querySelectorAll("[data-inev]").forEach(b=>b.onclick=()=>{ leerCampos(); cur.evaluacion.obstruccionesInevitables=b.dataset.inev==="1"; pintarParte(); });
  document.querySelectorAll("[data-sop]").forEach(b=>b.onclick=()=>{ leerCampos(); cur.instalacion.soporte=b.dataset.sop; pintarParte(); });
  document.querySelectorAll("[data-dan]").forEach(b=>b.onclick=()=>{ leerCampos(); cur.instalacion.danosExistentes=b.dataset.dan==="1"; pintarParte(); });
  document.querySelectorAll("[data-est]").forEach(b=>b.onclick=()=>{ leerCampos(); cur.cierre.estadoInstalacion=b.dataset.est; pintarParte(); });

  if($("bGps")) $("bGps").onclick = ()=>{
    if(!navigator.geolocation){ aviso("Geolocalización no disponible"); return; }
    $("bGps").textContent = "…";
    navigator.geolocation.getCurrentPosition(pos=>{
      cur.tecnico.lat = pos.coords.latitude;
      cur.tecnico.lng = pos.coords.longitude;
      cur.tecnico.precision = pos.coords.accuracy;
      guardar(); pintarParte();
    }, ()=>{ aviso("No se pudo obtener la ubicación"); $("bGps").textContent="Capturar"; }, {enableHighAccuracy:true, timeout:12000});
  };

  bindFoto("fzSelfie", id=>{ cur.tecnico.selfieId=id; });
  bindFoto("fzObstr", id=>{ cur.evaluacion.fotoObstruccionesId=id; });
  bindFoto("fzZona", id=>{ cur.evaluacion.fotoZonaAntenaId=id; });
  bindFoto("fzRouterLugar", id=>{ cur.evaluacion.fotoRouterLugarId=id; });
  bindFoto("fzAntena", id=>{ cur.instalacion.fotoAntenaFinalId=id; });
  bindFoto("fzEntrada", id=>{ cur.instalacion.fotoEntradaCableId=id; });
  bindFoto("fzRecorrido", id=>{ cur.instalacion.fotoRecorridoCableId=id; });
  bindFoto("fzDanos", id=>{ cur.instalacion.danosFotoId=id; });
  bindFoto("fzRouter", id=>{ cur.instalacion.fotoRouterId=id; });
  bindFoto("fzAline", id=>{ cur.instalacion.capturaAlineacionId=id; });
  bindFoto("fzSoft", id=>{ cur.instalacion.capturaSoftwareId=id; });
  bindFoto("fzVel", id=>{ cur.instalacion.capturaVelocidadId=id; });

  if($("bFotoExt")) $("bFotoExt").onclick = ()=> elegirFoto(async id=>{
    cur.cliente.fotosExterior = cur.cliente.fotosExterior||[];
    cur.cliente.fotosExterior.push(id); guardar(); pintarParte();
  });

  document.querySelectorAll("[data-rm]").forEach(b=>{
    b.onclick = e=>{ e.stopPropagation(); const id=b.dataset.rm;
      if(id==="fzSelfie") cur.tecnico.selfieId=null;
      else if(id==="fzObstr") cur.evaluacion.fotoObstruccionesId=null;
      else if(id==="fzZona") cur.evaluacion.fotoZonaAntenaId=null;
      else if(id==="fzRouterLugar") cur.evaluacion.fotoRouterLugarId=null;
      else if(id==="fzAntena") cur.instalacion.fotoAntenaFinalId=null;
      else if(id==="fzEntrada") cur.instalacion.fotoEntradaCableId=null;
      else if(id==="fzRecorrido") cur.instalacion.fotoRecorridoCableId=null;
      else if(id==="fzDanos") cur.instalacion.danosFotoId=null;
      else if(id==="fzRouter") cur.instalacion.fotoRouterId=null;
      else if(id==="fzAline") cur.instalacion.capturaAlineacionId=null;
      else if(id==="fzSoft") cur.instalacion.capturaSoftwareId=null;
      else if(id==="fzVel") cur.instalacion.capturaVelocidadId=null;
      guardar(); pintarParte();
    };
  });

  if($("bFirmaPre")) $("bFirmaPre").onclick = ()=> abrirFirma("pre");
  if($("bFirmaCli")) $("bFirmaCli").onclick = ()=> abrirFirma("cli");
  if($("bFirmaTec")) $("bFirmaTec").onclick = ()=> abrirFirma("tec");
  if($("bExtras")) $("bExtras").onclick = abrirExtras;
}

function bindFoto(zoneId, onDone){
  const el = $(zoneId); if(!el) return;
  el.onclick = e=>{ if(e.target.classList.contains("rm")) return; elegirFoto(onDone); };
}

function elegirFoto(onDone){
  const inp = document.createElement("input");
  inp.type="file"; inp.accept="image/*"; inp.capture="environment";
  inp.onchange = async ()=>{
    const f = inp.files&&inp.files[0]; if(!f) return;
    aviso("Procesando foto…");
    try{
      const blob = await comprimir(f);
      const id = "psl-"+uid();
      await IDB.set(id, blob);
      Nube.subirFoto(id, blob).catch(()=>{});
      onDone(id); guardar(); pintarParte(); aviso("Foto guardada");
    }catch(e){ aviso("Error al procesar la foto"); }
  };
  inp.click();
}
