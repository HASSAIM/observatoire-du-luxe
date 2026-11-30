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
    const series=block.series.filter(item=>item.values.some(Number.isFinite));
    if(!series.length)return;
    const ns="http://www.w3.org/2000/svg";
    const colors=["#f4a6df","#91c9ff","#ffb18b","#c9adff","#dbe187","#98ddd3","#fba9ac","#e8e0ff"];
    const displayed=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
    const base=block.allowIndex===false?-1:block.labels.findIndex((_,i)=>series.every(item=>item.values[i]>0));
    const svg=document.createElementNS(ns,"svg");
    svg.setAttribute("viewBox","0 0 600 205");
    svg.setAttribute("class","trend");
    svg.setAttribute("aria-hidden","true");
    const valueUnit=block.plotUnit||"M€ courants";
    const unit=create("p","Échelle : "+valueUnit);
    const summary=create("p");
    summary.setAttribute("aria-live","polite");
    const controls=create("div");
    controls.className="ava-chart-controls";
    const toggle=create("button","Évolution, base 100");
    toggle.type="button";
    toggle.setAttribute("aria-pressed","false");
    const note=create("p",base<0?"La base 100 nécessite une année commune avec des valeurs positives.":
      "Base commune : "+block.labels[base]+". Les ruptures de périmètre sont laissées vides en base 100.");
    note.hidden=base>=0;
    const picker=create("select");
    const yearLabel=create("label",block.plotUnit?"Période à lire ":"Année à lire ");
    block.labels.forEach((year,index)=>{
      const option=create("option",year);
      option.value=String(index);
      picker.append(option);
    });
    picker.value=String(Math.max(0,base));
    yearLabel.append(picker);
    controls.append(yearLabel);
    if(base>=0)controls.append(toggle);
    let indexed=false;
    const x=i=>62+523*i/Math.max(1,block.labels.length-1);
    function element(tag,attrs,text){
      const node=document.createElementNS(ns,tag);
      Object.entries(attrs).forEach(([key,value])=>node.setAttribute(key,String(value)));
      if(text!==undefined)node.textContent=text;
      return node;
    }
    function values(item){
      if(!indexed)return item.values;
      return item.values.map((value,i)=>Number.isFinite(value)&&(!item.scopes||item.scopes[i]===item.scopes[base])?
        value/item.values[base]*100:null);
    }
    function render(){
      svg.replaceChildren();
      const selected=Number(picker.value);
      const ceiling=Math.max(1,...series.flatMap(values));
      const step=Math.max(1,Math.ceil(ceiling/4/Math.pow(10,Math.floor(Math.log10(ceiling/4))))*Math.pow(10,Math.floor(Math.log10(ceiling/4))));
      const y=value=>169-144*value/(step*4);
      for(let i=0;i<=4;i++){
        const height=y(i*step);
        svg.append(element("line",{x1:62,y1:height,x2:585,y2:height,stroke:"#554e5b"}),
          element("text",{x:54,y:height+4,"text-anchor":"end","font-size":13,fill:"#f5f2f6"},displayed.format(i*step)));
      }
      svg.append(element("line",{x1:x(selected),x2:x(selected),y1:25,y2:169,stroke:"#ede5ef","stroke-dasharray":"4 4"}));
      series.forEach((item,index)=>{
        const color=colors[index%colors.length];
        const points=values(item);
        let path="", previous=false;
        points.forEach((value,i)=>{
          if(value===null){previous=false;return;}
          path+=(previous?"L":"M")+x(i)+" "+y(value)+" ";
          previous=true;
        });
        svg.append(element("path",{d:path,fill:"none",stroke:color,"stroke-width":2.5}));
        points.forEach((value,i)=>{
          if(value===null)return;
          const hit=element("circle",{cx:x(i),cy:y(value),r:11,fill:"transparent"});
          hit.classList.add("ava-plot-hit");
          hit.addEventListener("click",()=>{picker.value=String(i);render();});
          svg.append(element("circle",{cx:x(i),cy:y(value),r:i===selected?5:3,fill:color}),hit);
        });
      });
      const stride=Math.max(1,Math.ceil(block.labels.length/7));
      block.labels.forEach((label,i)=>{
        if(i%stride&&i!==block.labels.length-1)return;
        svg.append(element("text",{x:x(i),y:190,"text-anchor":i===0?"start":i===block.labels.length-1?"end":"middle",
          fill:"#f5f2f6","font-size":13},label));
      });
      summary.textContent=block.labels[selected]+" · "+series.map(item=>{
        const value=values(item)[selected];
        return item.name+" : "+(value===null?"indisponible":displayed.format(value)+(indexed?" points":" "+(block.plotUnit||"M€")));
      }).join(" · ");
      unit.textContent=indexed?"Échelle : indice, "+block.labels[base]+" = 100":"Échelle : "+valueUnit;
      note.hidden=block.allowIndex===false||!indexed&&base>=0;
    }
    picker.addEventListener("change",render);
    toggle.addEventListener("click",()=>{
      indexed=!indexed;
      toggle.setAttribute("aria-pressed",String(indexed));
      render();
    });
    const legend=create("ul");
    series.forEach((item,index)=>{
      const label=create("li",item.name);
      label.style.color=colors[index%colors.length];
      legend.append(label);
    });
    legend.className="ava-legend";
    render();
    parent.append(controls,unit,note,svg,legend,summary);
  }
  function drawPlot(parent,block) {
    if(Array.isArray(block.series)){drawSeries(parent,block);return;}
    if(!Array.isArray(block.plot)||!block.plot.length)return;
    const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
    svg.setAttribute("viewBox","0 0 600 155");
    svg.setAttribute("class","trend");svg.setAttribute("role","img");
    svg.setAttribute("aria-label",block.title+" · "+(block.plotUnit||block.unit)+" · données exactes dans le tableau");
    if(block.chart==="signed"){
      const rows=block.plot.length,max=Math.max(...block.plot.map(Math.abs),0.01);
      svg.setAttribute("viewBox","0 0 600 "+(rows*30+20));
      const node=(tag,attrs,text)=>{
        const element=document.createElementNS(svg.namespaceURI,tag);
        Object.entries(attrs).forEach(([key,value])=>element.setAttribute(key,value));
        if(text!==undefined)element.textContent=text;
        svg.append(element);
      };
      node("line",{x1:350,x2:350,y1:4,y2:rows*30+10,stroke:"#ede5ef","stroke-dasharray":"3 3"});
      const formatter=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2,signDisplay:"exceptZero"});
      block.plot.forEach((value,index)=>{
        const y=index*30+10, width=162*Math.abs(value)/max;
        node("text",{x:8,y:y+13,fill:"#f5f2f6","font-size":14},block.labels[index]);
        node("rect",{x:value>=0?350:350-width,y,width,height:17,fill:value>=0?"#91c9ff":"#f4a6df"});
        node("text",{x:value>=0?357+width:343-width,y:y+13,fill:"#f5f2f6","font-size":13,
          "text-anchor":value>=0?"start":"end"},formatter.format(value)+" %");
      });
      parent.append(svg);
      return;
    }
    if(block.chart==="bars") {
      const rows=block.plot.length, max=Math.max(1,...block.plot);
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
  function renderCoverage(report) {
    if(!report.coverage?.length)return;
    const box=create("section");
    box.className="ava-coverage";
    box.append(create("h3","Ce qu’AVA a compris"));
    if(report.selection?.length)box.append(create("p","Années indiquées dans la demande ou les filtres : "+report.selection.join(", ")+"."));
    const list=create("ul");
    for(const item of report.coverage){
      const row=create("li");
      row.append(create("strong",item.label+" · "+item.status));
      const detail=[item.entities?.join(", "),item.periods?.length?"Années effectivement utilisées : "+item.periods.join(", "):""].filter(Boolean).join(" · ");
      if(detail)row.append(create("p",detail));
      for(const note of item.notes||[])row.append(create("p",note));
      if(item.label==="Flux douaniers mensuels"&&item.status!=="Calculé")addLink(row,"Ouvrir l’explorateur douanier","https://hassaim.github.io/observatoire-du-luxe/ETUDES-MARCHE.html#douanes");
      list.append(row);
    }
    box.append(list);
    output.append(box);
  }
  function render(report,request) {
    output.replaceChildren(create("h2",report.heading));
    if(request.original&&request.original!==request.question)output.append(create("p","Question comprise : "+request.question));
    const answer=create("div");
    answer.className="ava-text-answer";
    answer.append(create("h3","Réponse d’AVA"));
    const available=report.blocks.flatMap(block=>block.facts);
    const ordered=[...new Set([...report.highlights,...available])];
    const numeric=ordered.filter(fact=>/\d/.test(fact)&&!/^[^:]*\bbases?\b/i.test(fact));
    const facts=[...new Set([...numeric,...ordered])];
    if(facts.length)answer.append(create("p",facts.slice(0,3).join(" ")));
    else answer.append(create("p",report.limits[0]||"Je n’ai pas trouvé ce résultat dans les données disponibles."));
    output.append(answer);
    renderCoverage(report);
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

    for(const block of report.blocks) {
      const section=create("section");
      section.append(create("h3",block.title),create("p",block.unit));
      const chart=create("div");
      chart.className="ava-display-chart";
      drawPlot(chart,block);
      if(chart.childElementCount)section.append(chart);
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
        if(chart.childElementCount){
          const switcher=create("div");
          switcher.className="ava-display-options";
          const choices=["Tout afficher","Graphique","Tableau"].map((label,index)=>{
            const button=create("button",label);
            button.type="button";
            button.setAttribute("aria-pressed",String(index===0));
            button.addEventListener("click",()=>{
              section.dataset.avaView=["all","chart","table"][index];
              choices.forEach((choice,i)=>choice.setAttribute("aria-pressed",String(i===index)));
            });
            switcher.append(button);
            return button;
          });
          chart.before(switcher);
        }
      }
      const links=create("p");
      addLink(links,"Analyse source",block.source.view);
      addLink(links,"CSV complet",block.source.csv);
      for(const url of block.source.additionalCsv||[])addLink(links,"CSV historique complémentaire",url);
      block.source.official.forEach((url,i)=>addLink(links,"Source "+(i+1),url));
      section.append(links);output.append(section);
    }
    if(report.limits.length){
      const list=create("ul");report.limits.forEach(l=>list.append(create("li",l)));
      output.append(create("h3","Limites"),list);
    }
    window.avaRapport?.attach(output,report,request);
    if(report.blocks.length&&report.version&&window.orvanceCarnet){
      const action=create("button","Enregistrer dans mon carnet");
      action.type="button";
      const note=create("span");
      note.setAttribute("role","status");
      const area=create("p");
      area.className="ava-carnet-actions";
      area.append(action," ",note);
      output.firstElementChild.after(area);
      action.addEventListener("click",()=>{
        try {
          const saved=window.orvanceCarnet.saveReport(report,request,permalink.href);
          note.textContent=saved?"Analyse enregistrée.":"Cette analyse figure déjà dans le carnet.";
          addLink(note,"Ouvrir le carnet",new URL("CARNET.html",location.href).href);
        } catch(error) {
          note.textContent=error.message||"Le navigateur ne peut pas enregistrer cette analyse.";
        }
      });
    }
  }
  const start=document.getElementById("ava-start");
  const end=document.getElementById("ava-end");
  const months=new Intl.DateTimeFormat("fr-FR",{month:"long",timeZone:"UTC"});
  const monthStart=document.getElementById("ava-month-start");
  const monthEnd=document.getElementById("ava-month-end");
  for(const input of [monthStart,monthEnd])for(let i=0;i<12;i++){
    const option=create("option",months.format(new Date(Date.UTC(2000,i,1))));
    option.value=String(i+1);
    input.append(option);
  }
  const followup=document.getElementById("ava-followup");
  const followupQuery=document.getElementById("ava-followup-query");
  const followupStatus=document.getElementById("ava-followup-status");
  const form=document.getElementById("ava-form");
  let last=null;
  window.addEventListener("ava-thread-clear",()=>{last=null;});
  const countries=[...document.querySelectorAll('[name="ava-country"]')];
  const saved=new URLSearchParams(location.hash.slice(1));
  question.value=(saved.get("q")||"").slice(0,420);
  start.value=saved.get("debut")||"";
  end.value=saved.get("fin")||"";
  monthStart.value=saved.get("mois-debut")||"";
  monthEnd.value=saved.get("mois-fin")||"";
  countries.forEach(c=>{c.checked=saved.getAll("pays").includes(c.value);});
  if(start.value||end.value||monthStart.value||monthEnd.value||countries.some(c=>c.checked))document.getElementById("ava-filters").open=true;
  document.querySelectorAll(".ava-examples button").forEach(example=>example.addEventListener("click",()=>{
    question.value=example.dataset.question;
    question.focus();
  }));
  followup.addEventListener("submit",event=>{
    event.preventDefault();
    if(!last||trigger.disabled)return;
    const text=followupQuery.value.trim();
    const requestedYears=text.match(/^depuis (20\d{2})$|^(?:de |entre )?(20\d{2}) (?:à|et) (20\d{2})$/i);
    const houses=text.match(/^(?:garde )?seulement (.+)$/i);
    let revisedQuestion=last.request.question;
    let revisedYears=[last.request.filters.start||"",last.request.filters.end||""];
    if(requestedYears){
      const observed=last.report.coverage.flatMap(item=>item.periods||[]);
      const from=Number(requestedYears[1]||requestedYears[2]);
      const to=Number(requestedYears[3]||last.request.filters.end||Math.max(...observed));
      if(!Number.isInteger(to)||to<from){
        followupStatus.textContent="Indique une période complète, par exemple « de 2022 à 2025 ».";
        return;
      }
      revisedYears=[from,to];
    }else if(houses&&last.report.coverage.every(item=>/^(Ventes|Marges) des maisons$/.test(item.label))){
      const observed=new Set(last.report.coverage.flatMap(item=>item.entities||[]));
      const names=houses[1].split(/,| et /i).map(name=>name.trim().toLowerCase());
      const selected=[...observed].filter(name=>names.includes(name.toLowerCase()));
      if(selected.length!==names.length){
        followupStatus.textContent="Choisis des maisons de la réponse précédente.";
        return;
      }
      const measures=last.report.coverage.map(item=>item.label.startsWith("Marges")?"la marge":"le chiffre d’affaires");
      const years=last.report.selection||[];
      const period=years.length===2?" de "+years[0]+" à "+years[1]:years.length?" en "+years.join(", "):"";
      revisedQuestion="Compare "+measures.join(" et ")+" de "+selected.join(" et ")+period+".";
    }else{
      followupStatus.textContent="Essaie « Depuis 2023 » ou filtre les maisons d’une analyse dédiée.";
      return;
    }
    start.value=revisedYears[0];end.value=revisedYears[1];
    monthStart.value=last.request.filters.monthStart||"";
    monthEnd.value=last.request.filters.monthEnd||"";
    countries.forEach(c=>{c.checked=last.request.filters.countries.includes(c.value);});
    question.value=revisedQuestion;
    followupStatus.textContent="";
    form.requestSubmit();
  });
  const copy=document.getElementById("ava-copy");
  const copyStatus=document.getElementById("ava-copy-status");
  const permalink=document.getElementById("ava-permalink");
  copy.addEventListener("click",async ()=>{
    try {
      await navigator.clipboard.writeText(permalink.href);
      copyStatus.textContent="Lien copié.";
    } catch {
      copyStatus.textContent="Ouvre le lien vers la demande pour copier son adresse.";
      permalink.focus();
    }
  });
  form.addEventListener("submit",async event=>{
    event.preventDefault();
    const original=question.value.trim();
    const resolved=window.avaConversation?.resolve(original)||{question:original};
    if(resolved.local){
      const previous=resolved.previous;
      window.avaConversation.retain(original,previous.effective,resolved.answer,previous.filters,previous.reportContext,resolved.links);
      question.value="";
      document.querySelector("#ava-thread li:last-child")?.scrollIntoView({block:"nearest"});
      return;
    }
    if(resolved.clarification){
      output.replaceChildren(create("p",resolved.clarification));
      return;
    }
    const value=resolved.question;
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
    if(monthStart.value||monthEnd.value){
      if(!monthStart.value||!monthEnd.value||Number(monthStart.value)>Number(monthEnd.value)){
        output.textContent="Indique deux mois dans l’ordre chronologique.";
        monthStart.focus();
        return;
      }
      filters.monthStart=Number(monthStart.value);
      filters.monthEnd=Number(monthEnd.value);
    }
    Object.assign(filters,resolved.filters||{});
    const share=new URLSearchParams({q:value});
    if(filters.monthStart){share.set("mois-debut",filters.monthStart);share.set("mois-fin",filters.monthEnd);}
    if(filters.start){share.set("debut",filters.start);share.set("fin",filters.end);}
    filters.countries.forEach(country=>share.append("pays",country));
    permalink.href="#"+share;
    copyStatus.textContent="";
    document.getElementById("ava-share").hidden=false;
    trigger.disabled=true;document.getElementById("ava-clear-thread").disabled=true;output.textContent="Calcul des résultats…";output.setAttribute("aria-busy","true");
    try {
      const res=await fetch(endpoint,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({question:value,filters}),signal:AbortSignal.timeout(20000)});
      if(!res.ok)throw new Error();
      const report=await res.json();
      const request={question:value,original,filters};
      render(report,request);
      const answer=output.querySelector(".ava-text-answer p")?.textContent||"";
      if(answer)window.avaConversation?.retain(original,value,answer,filters,{
        brief:report.blocks.flatMap(block=>block.facts).slice(0,2).join(" ")||answer,
        limits:report.limits.slice(0,8),
        sources:[...new Set(report.blocks.flatMap(block=>[...block.source.official,block.source.csv]))].slice(0,8)
      });
      last=report.blocks.length&&report.coverage?.length?{report,request}:null;
      followup.hidden=!last;
      followupQuery.value="";
      question.value="";
    } catch {
      output.replaceChildren(create("p","L’analyse est indisponible pour le moment."));
      addLink(output,"Ouvrir la recherche documentaire",new URL("DONNEES.html",location.href).href);
    } finally {trigger.disabled=false;document.getElementById("ava-clear-thread").disabled=false;output.removeAttribute("aria-busy");}
  });
})();
