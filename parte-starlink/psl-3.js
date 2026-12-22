// ---------- Firmas ----------
function abrirFirma(target){
  firmaTarget = target;
  $("fNom").value = target==="tec" ? (cur.tecnico.nombre||"") : (cur.cliente.nombre||"");
  $("fDni").value = "";
  const cv = $("firmaCv"), ctx = cv.getContext("2d");
  const rect = cv.parentElement.getBoundingClientRect();
  cv.width = Math.floor(rect.width-28); cv.height = Math.max(200, Math.floor(window.innerHeight*0.35));
  ctx.fillStyle="#fff"; ctx.fillRect(0,0,cv.width,cv.height);
  ctx.strokeStyle="#0B1F3A"; ctx.lineWidth=2.5; ctx.lineCap="round"; ctx.lineJoin="round";
  let dibujando=false, last=null;
  const pos = e=>{ const r=cv.getBoundingClientRect(); const t=e.touches?e.touches[0]:e; return {x:t.clientX-r.left, y:t.clientY-r.top}; };
  const start = e=>{ e.preventDefault(); dibujando=true; last=pos(e); };
  const move = e=>{ if(!dibujando) return; e.preventDefault(); const p=pos(e); ctx.beginPath(); ctx.moveTo(last.x,last.y); ctx.lineTo(p.x,p.y); ctx.stroke(); last=p; };
  const end = ()=>{ dibujando=false; };
  cv.ontouchstart=start; cv.ontouchmove=move; cv.ontouchend=end; cv.ontouchcancel=end;
  cv.onmousedown=start; cv.onmousemove=move; cv.onmouseup=end; cv.onmouseleave=end;
  $("vFirma").classList.add("on");
  $("fBorrar").onclick = ()=>{ ctx.fillStyle="#fff"; ctx.fillRect(0,0,cv.width,cv.height); };
  $("fCancelar").onclick = ()=> $("vFirma").classList.remove("on");
  $("fAceptar").onclick = ()=>{
    const png = cv.toDataURL("image/png");
    const firma = { png, nombre: $("fNom").value.trim(), dni: $("fDni").value.trim(), fecha: new Date().toISOString() };
    if(firmaTarget==="pre") cur.evaluacion.firmaPre = firma;
    else if(firmaTarget==="cli") cur.cierre.firmaCliente = firma;
    else cur.cierre.firmaTecnico = firma;
    guardar(); $("vFirma").classList.remove("on"); pintarParte();
  };
}

function abrirExtras(){
  const lista = $("extrasLista");
  const render = ()=>{
    const sel = new Set((cur.cierre.extras||[]).map(x=>x.id||x.nombre));
    lista.innerHTML = EXTRAS_DEF.map(ex=>{
      const on = sel.has(ex.id);
      return `<label class="chk"><input type="checkbox" data-ex="${ex.id}" ${on?"checked":""}> ${esc(ex.nombre)} <span style="margin-left:auto;font-weight:700">${ex.precio} €</span></label>`;
    }).join("") + `
    <div style="margin-top:12px;border-top:1px solid var(--claro);padding-top:10px">
      <b style="font-size:13px">Extras personalizados</b>
      ${(cur.cierre.extras||[]).filter(x=>!EXTRAS_DEF.find(d=>d.id===x.id)).map((x,i)=>`
        <div class="g2" style="margin-top:6px;align-items:end">
          <label>Nombre<input data-cn="${i}" value="${esc(x.nombre)}"></label>
          <label>Precio €<input data-cp="${i}" type="number" value="${x.precio}"></label>
        </div>`).join("")}
    </div>`;
    lista.querySelectorAll("[data-ex]").forEach(cb=>{
      cb.onchange = ()=>{
        const def = EXTRAS_DEF.find(d=>d.id===cb.dataset.ex);
        cur.cierre.extras = cur.cierre.extras||[];
        if(cb.checked){ if(!cur.cierre.extras.find(x=>x.id===def.id)) cur.cierre.extras.push({...def}); }
        else cur.cierre.extras = cur.cierre.extras.filter(x=>x.id!==def.id);
        guardar();
      };
    });
  };
  render();
  $("bAddExtra").onclick = ()=>{
    cur.cierre.extras = cur.cierre.extras||[];
    cur.cierre.extras.push({id:"custom-"+uid(), nombre:"Otro", precio:0});
    guardar(); render();
  };
  $("vExtras").classList.add("on");
  $("vExtras").querySelectorAll("[data-cerrar]").forEach(b=>b.onclick=()=>{ $("vExtras").classList.remove("on"); pintarParte(); });
}

async function aJPGLocal(dataUrl, maxW, q){
  if(typeof aJPG === "function") return aJPG(dataUrl, maxW, q);
  return new Promise((ok,ko)=>{
    const im = new Image();
    im.onload = ()=>{
      const k = Math.min(1, (maxW||400)/Math.max(im.naturalWidth, im.naturalHeight));
      const cv = document.createElement("canvas");
      cv.width = Math.round(im.naturalWidth*k); cv.height = Math.round(im.naturalHeight*k);
      cv.getContext("2d").drawImage(im,0,0,cv.width,cv.height);
      cv.toBlob(b=>{
        if(!b) return ko(new Error("blob"));
        const fr = new FileReader();
        fr.onload = ()=> ok({ jpg: new Uint8Array(fr.result), w: cv.width, h: cv.height });
        fr.readAsArrayBuffer(b);
      }, "image/jpeg", q||0.9);
    };
    im.onerror = ko; im.src = dataUrl;
  });
}

async function finalizar(){
  leerCampos();
  if(!cur.cierre.firmaCliente || !cur.cierre.firmaTecnico){ aviso("Faltan firmas finales"); return; }
  if(!cur.cierre.estadoInstalacion){ aviso("Indica si la instalación está completa o parcial"); return; }
  if(!cur.cierre.fechaFin) cur.cierre.fechaFin = ahora();
  cur.estado = "finalizado";
  guardar();
  aviso("Generando PDF…");
  try{
    const blob = await generarPDF(cur);
    const url = URL.createObjectURL(blob);
    const nombre = `Parte-Starlink-${(cur.cliente.nombre||"cliente").replace(/\s+/g,"_")}.pdf`;
    if(navigator.share && navigator.canShare){
      try{
        const file = new File([blob], nombre, {type:"application/pdf"});
        if(navigator.canShare({files:[file]})){ await navigator.share({files:[file], title:"Parte Starlink ALMARA"}); aviso("PDF compartido"); irLista(); return; }
      }catch(e){}
    }
    const a = document.createElement("a"); a.href=url; a.download=nombre; a.click();
    const tel = (cur.cliente.tel||"").replace(/\D/g,"");
    let wa = "";
    if(tel){ let n=tel; if(n.length===9) n="34"+n; wa = `https://wa.me/${n}?text=${encodeURIComponent("Hola, te envío el parte de instalación Starlink de ALMARA.")}`; }
    if(wa) setTimeout(()=>window.open(wa,"_blank"), 400);
    aviso("PDF listo");
    irLista();
  }catch(e){
    console.error(e);
    aviso("Error al generar el PDF");
  }
}

async function generarPDF(p){
  const pdf = new MiniPDF();
  const azul = "#0B1F3A", gris = "#5F6B7A";
  let y = 18;
  pdf.rect(0,0,210,28, azul);
  pdf.txt(14, 12, "ALMARA", 16, true, "#FFFFFF");
  pdf.txt(14, 20, "Parte de instalación Starlink", 10, false, "#B8C7DA");
  pdf.txt(196, 12, fES(p.creado), 9, false, "#B8C7DA", "r");
  pdf.txt(196, 20, p.estado==="finalizado"?"FINALIZADO":"EN CURSO", 9, true, "#FFFFFF", "r");
  y = 36;
  pdf.txt(14, y, "TÉCNICO", 9, true, gris); y += 6;
  pdf.txt(14, y, (p.tecnico.nombre||"—") + (p.tecnico.certificacion?" · Cert: "+p.tecnico.certificacion:""), 11, true, azul); y += 5;
  pdf.txt(14, y, "Fecha: " + (p.tecnico.fechaHora||"—"), 9, false, gris); y += 8;
  pdf.txt(14, y, "CLIENTE", 9, true, gris); y += 6;
  pdf.txt(14, y, p.cliente.nombre||"—", 12, true, azul); y += 5;
  pdf.txt(14, y, "Order ID: " + (p.cliente.orderId||"—"), 9, false, gris); y += 4;
  pdf.txt(14, y, "Cuenta Starlink: " + (p.cliente.cuentaStarlink||"—"), 9, false, gris); y += 4;
  pdf.txt(14, y, p.cliente.direccion||"", 9, false, gris); y += 8;
  pdf.txt(14, y, "RESUMEN DE LA INSTALACIÓN", 9, true, gris); y += 6;
  const lineas = [
    "¿Se pudo instalar hoy?: " + (p.sePuedeInstalar===true?"Sí":p.sePuedeInstalar===false?"No — "+(p.motivoNo||""):"—"),
    "Soporte: " + (p.instalacion.soporte||"—"),
    "SSID WiFi: " + (p.instalacion.ssid||"—"),
    "Estado: " + (p.cierre.estadoInstalacion==="completa"?"Completa":p.cierre.estadoInstalacion==="parcial"?"Parcial / Incompleta":"—"),
    "Perforación: " + (p.evaluacion.perforacion===true?"Sí"+(p.evaluacion.perforacionDesc?" — "+p.evaluacion.perforacionDesc:""):p.evaluacion.perforacion===false?"No":"—")
  ];
  for(const l of lineas){ pdf.txt(14, y, l, 9, false, azul); y += 4.5; }
  y += 4;
  if((p.cierre.extras||[]).length){
    pdf.txt(14, y, "EXTRAS COBRADOS (Anexo B)", 9, true, gris); y += 5;
    for(const ex of p.cierre.extras){ pdf.txt(14, y, "• " + ex.nombre + " — " + ex.precio + " €", 9, false, azul); y += 4.2; }
    y += 4;
  }
  if(y > 200){ pdf.nueva(); y = 18; }
  pdf.txt(14, y, "FIRMAS", 9, true, gris); y += 6;
  if(p.evaluacion.firmaPre){
    try{
      const j = await aJPGLocal(p.evaluacion.firmaPre.png, 400, .9);
      pdf.imagen(j.jpg, j.w, j.h, 14, y, 70, 22);
      pdf.txt(14, y+24, "Pre-instalación: " + (p.evaluacion.firmaPre.nombre||""), 8, false, gris);
    }catch(e){}
  }
  if(p.cierre.firmaCliente){
    try{
      const j = await aJPGLocal(p.cierre.firmaCliente.png, 400, .9);
      pdf.imagen(j.jpg, j.w, j.h, 110, y, 70, 22);
      pdf.txt(110, y+24, "Cliente: " + (p.cierre.firmaCliente.nombre||""), 8, false, gris);
    }catch(e){}
  }
  y += 32;
  if(p.cierre.firmaTecnico){
    try{
      const j = await aJPGLocal(p.cierre.firmaTecnico.png, 400, .9);
      pdf.imagen(j.jpg, j.w, j.h, 14, y, 70, 22);
      pdf.txt(14, y+24, "Técnico: " + (p.cierre.firmaTecnico.nombre||""), 8, false, gris);
    }catch(e){}
  }
  pdf.txt(105, 290, "ALMARA · Starlink · WiFi · Redes · Videovigilancia · Electricidad", 7, false, gris, "c");
  return pdf.salida();
}

$("bAtras").onclick = ()=>{
  if(vista==="lista") location.href = "/";
  else { leerCampos(); guardar(); irLista(); }
};
$("fab").onclick = ()=>{
  const p = nuevoParte();
  db.partes.unshift(p); guardar(); irParte(p, 1);
};

cargar();
Nube.sincronizar(["partesStarlink"]).then(()=>{ cargar(); pintar(); }).catch(()=>pintar());
pintar();
