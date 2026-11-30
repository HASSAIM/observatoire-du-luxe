"use strict";
(() => {
  const trigger=document.getElementById("orvance-ai");
  if(!trigger)return;
  const endpoint=trigger.dataset.endpoint;
  if(!endpoint || !/^https:\/\/[a-z0-9.-]+\.workers\.dev\/analyse$/.test(endpoint))return;
  if(location.protocol==="file:"){
    const link=document.createElement("a");
    link.href="https://hassaim.github.io/observatoire-du-luxe/AVA.html";
    link.textContent="Ouvrir l’assistant en ligne";
    trigger.replaceWith(link);
    return;
  }
  trigger.hidden=false;
  const question=document.getElementById("query");
  const output=document.getElementById("orvance-ai-report");
  const create=(name,text)=>{
    const el=document.createElement(name);
    if(text!==undefined)el.textContent=text;
    return el;
  };
  const addLink=(parent,text,url)=>{
    try {
      const safe=new URL(url);
      if(safe.protocol!=="https:")return;
      const a=create("a",text);a.href=safe.href;parent.append(a," · ");
    } catch { /* Une référence invalide est ignorée. */ }
  };
  function exportTable(block,button) {
    const escaped=v=>{
      const value=typeof v==="number"?String(v).replace(".",","):String(v);
      return '"'+(/^[=+@-]/.test(value)&&typeof v!=="number"?"'":"")+value.replaceAll('"','""')+'"';
    };
    const csv="\ufeff"+[block.columns,...block.rows].map(row=>row.map(escaped).join(";")).join("\r\n");
    const url=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
    const a=create("a");a.href=url;a.download=block.id+".csv";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
    button.focus();
  }
  function drawSeries(parent,block) {
    const active=block.series.filter(series=>series.values.some(value=>value!==null));
    if(!active.length)return;
    const ns="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(ns,"svg");
    svg.setAttribute("viewBox","0 0 600 175");
    svg.setAttribute("class","trend");
    svg.setAttribute("role","img");
    svg.setAttribute("aria-label",block.title+" · chiffres exacts dans le tableau");
    const palette=["#f4a6df","#91c9ff","#ffb18b","#c9adff","#dbe187","#98ddd3","#fba9ac","#e8e0ff"];
    const max=Math.max(1,...active.flatMap(series=>series.values));
    const x=i=>25+550*i/Math.max(1,block.labels.length-1);
    const legend=create("ul");
    active.forEach((series,index)=>{
      const color=palette[index%palette.length];
      const item=create("li",series.name);
      item.style.color=color;
      legend.append(item);
      let line="";
      let previous=false;
      series.values.forEach((value,i)=>{
        if(value===null){previous=false;return;}
        const y=138-115*value/max;
        line+=(previous?"L":"M")+x(i)+" "+y+" ";
        previous=true;
        const point=document.createElementNS(ns,"circle");
        point.setAttribute("cx",x(i));point.setAttribute("cy",y);point.setAttribute("r","3");point.setAttribute("fill",color);
        point.append(Object.assign(document.createElementNS(ns,"title"),{textContent:series.name+" · "+block.labels[i]+" · "+value+" M€"}));
        svg.append(point);
      });
      const path=document.createElementNS(ns,"path");
      path.setAttribute("d",line);path.setAttribute("fill","none");path.setAttribute("stroke",color);path.setAttribute("stroke-width","2");
      svg.prepend(path);
    });
    const tickStep=Math.max(1,Math.ceil(block.labels.length/10));
    block.labels.forEach((label,index)=>{
      if(index%tickStep)return;
      const tick=document.createElementNS(ns,"text");
      tick.setAttribute("x",x(index));tick.setAttribute("y","163");tick.setAttribute("text-anchor","middle");tick.setAttribute("fill","#f5f2f6");tick.setAttribute("font-size","11");
      tick.textContent=label;svg.append(tick);
    });
    legend.className="ava-legend";
    parent.append(svg,legend);
  }
  function drawPlot(parent,block) {
    if(Array.isArray(block.series)){drawSeries(parent,block);return;}
    if(!Array.isArray(block.plot)||!block.plot.length)return;
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 600 155");
    svg.setAttribute("class","trend");svg.setAttribute("role","img");
    svg.setAttribute("aria-label",block.title+" · "+(block.plotUnit||block.unit)+" · données exactes dans le tableau");
    if(block.chart==="bars") {
      const rows=block.plot.length, max=Math.max(...block.plot);
      svg.setAttribute("viewBox","0 0 600 "+(rows*25+12));
      block.plot.forEach((value,i)=>{
        const y=i*25+7;
        const rect=document.createElementNS(svg.namespaceURI,"rect");
        rect.setAttribute("x","155");rect.setAttribute("y",y);rect.setAttribute("height","16");
        rect.setAttribute("width",410*value/max);rect.setAttribute("fill","#f4a6df");
        const label=document.createElementNS(svg.namespaceURI,"text");
        label.setAttribute("x","8");label.setAttribute("y",y+12);label.setAttribute("fill","#f5f2f6");
        label.setAttribute("font-size","13");label.textContent=block.labels[i];
        svg.append(rect,label);
      });
      parent.append(svg);return;
    }
    const min=Math.min(...block.plot), max=Math.max(...block.plot), delta=max-min||1;
    const curve=document.createElementNS(svg.namespaceURI,"polyline");
    curve.setAttribute("points",block.plot.map((v,i)=>[20+560*i/Math.max(1,block.plot.length-1),136-116*(v-min)/delta].join(",")).join(" "));
    curve.setAttribute("fill","none");curve.setAttribute("stroke","#f4a6df");curve.setAttribute("stroke-width","3");
    svg.append(curve);parent.append(svg);
  }
  function render(report,request) {
    output.replaceChildren(create("h2",report.heading));
    output.append(create("p",report.mode==="llm"?"Synthèse organisée avec le modèle, calculs ORVANCE.":"Synthèse calculée par ORVANCE. Le modèle est indisponible ou son résultat a été écarté."));
    if(report.version){
      const date=new Date().toISOString();
      const archive=create("button","Télécharger le rapport et sa version (JSON)");
      archive.type="button";
      archive.addEventListener("click",()=>{
        const snapshot={date,demande:request,rapport:report};
        const url=URL.createObjectURL(new Blob([JSON.stringify(snapshot,null,2)],{type:"application/json"}));
        const link=create("a");
        link.href=url;
        link.download="orvance-"+report.version.slice(0,12)+".json";
        link.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
      });
      output.append(create("p","Version des données : "+report.version.slice(0,12)),archive);
    }
    const points=create("ul");
    for(const fact of report.highlights)points.append(create("li",fact));
    output.append(points);
    for(const block of report.blocks) {
      const section=create("section");
      section.append(create("h3",block.title),create("p",block.unit));
      drawPlot(section,block);
      if(block.rows.length) {
        const wrap=create("div");wrap.className="table-wrap";wrap.tabIndex=0;
        const table=create("table"),head=create("thead"),body=create("tbody");
        const heading=create("tr");
        for(const col of block.columns){const th=create("th",col);th.scope="col";heading.append(th);}
        head.append(heading);
        for(const row of block.rows){
          const tr=create("tr");
          row.forEach((v,i)=>{
            const cell=create(i?"td":"th",typeof v==="number"?new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2}).format(v):v);
            if(!i)cell.scope="row";
            tr.append(cell);
          });
          body.append(tr);
        }
        table.append(head,body);wrap.append(table);
        const download=create("button","CSV de cette analyse");download.type="button";
        download.addEventListener("click",()=>exportTable(block,download));
        section.append(wrap,download);
      }
      const links=create("p");
      addLink(links,"Analyse source",block.source.view);
      addLink(links,"CSV complet",block.source.csv);
      block.source.official.forEach((url,i)=>addLink(links,"Source "+(i+1),url));
      section.append(links);output.append(section);
    }
    if(report.limits.length){
      const list=create("ul");report.limits.forEach(l=>list.append(create("li",l)));
      output.append(create("h3","Limites"),list);
    }
  }
  const start=document.getElementById("ava-start");
  const end=document.getElementById("ava-end");
  const countries=[...document.querySelectorAll('[name="ava-country"]')];
  const saved=new URLSearchParams(location.hash.slice(1));
  question.value=(saved.get("q")||"").slice(0,420);
  start.value=saved.get("debut")||"";
  end.value=saved.get("fin")||"";
  countries.forEach(c=>{c.checked=saved.getAll("pays").includes(c.value);});
  if(start.value||end.value||countries.some(c=>c.checked))document.getElementById("ava-filters").open=true;
  document.querySelectorAll(".ava-examples button").forEach(example=>example.addEventListener("click",()=>{
    question.value=example.dataset.question;
    question.focus();
  }));
  document.getElementById("ava-form").addEventListener("submit",async event=>{
    event.preventDefault();
    const value=question.value.trim();
    if(value.length<4){output.textContent="Saisis une question pour lancer l’analyse.";question.focus();return;}
    const filters={countries:countries.filter(c=>c.checked).map(c=>c.value)};
    if(start.value||end.value){
      if(!start.value||!end.value||Number(start.value)>Number(end.value)){
        output.textContent="Indique deux années dans l’ordre chronologique.";
        start.focus();
        return;
      }
      filters.start=Number(start.value);
      filters.end=Number(end.value);
    }
    const share=new URLSearchParams({q:value});
    if(filters.start){share.set("debut",filters.start);share.set("fin",filters.end);}
    filters.countries.forEach(country=>share.append("pays",country));
    document.getElementById("ava-permalink").href="#"+share;
    document.getElementById("ava-share").hidden=false;
    trigger.disabled=true;output.textContent="Calcul des résultats…";output.setAttribute("aria-busy","true");
    try {
      const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:value,filters}),signal:AbortSignal.timeout(20000)});
      if(!res.ok)throw new Error();
      render(await res.json(),{question:value,filters});
    } catch {
      output.textContent="L’analyse est indisponible. Les résultats de la recherche documentaire restent accessibles ci-dessous.";
    } finally {trigger.disabled=false;output.removeAttribute("aria-busy");}
  });
})();
