"use strict";
(() => {
  const {date,files}=window.orvanceLibrary;
  const byId=id=>document.getElementById(id);
  const el=(tag,text)=>{
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const makeLink=(text,url,download=false)=>{
    const a=el("a",text);
    a.href=url;
    if(download)a.download="";
    return a;
  };
  const query=byId("library-query"),topic=byId("library-topic"),domain=byId("library-domain");
  const sort=byId("library-sort"),verified=byId("library-verified");
  const list=byId("library-list"),button=byId("library-export"),share=byId("library-share");
  const format=new Intl.NumberFormat("fr-FR");
  const canonical="https://hassaim.github.io/observatoire-du-luxe/BIBLIOTHEQUE.html";
  const normalize=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
  const indexed=files.map(file=>({...file,search:normalize([file.id,file.title,file.topic,file.period,file.words,file.description,...file.domains].join(" "))}));
  const values=all=>[...new Set(all)].sort((a,b)=>a.localeCompare(b,"fr"));
  for(const name of values(files.map(f=>f.topic)))topic.add(new Option(name,name));
  for(const source of values(files.flatMap(f=>f.domains)))domain.add(new Option(source.replace(/^www\./,""),source));
  const initial=new URLSearchParams(location.search);
  query.value=(initial.get("q")||"").slice(0,200);
  for(const [field,key] of [[topic,"theme"],[domain,"source"],[sort,"tri"]]){
    if([...field.options].some(option=>option.value===initial.get(key)))field.value=initial.get(key);
  }
  verified.checked=initial.get("controle")==="1";
  const storageKey="orvance.library.pins.v1";
  let pins=[];
  try {
    const saved=JSON.parse(localStorage.getItem(storageKey)||"[]");
    if(Array.isArray(saved))pins=[...new Set(saved.filter(id=>files.some(file=>file.id===id)))].slice(0,3);
  }catch{}
  const savePins=()=>{
    try{localStorage.setItem(storageKey,JSON.stringify(pins));}catch{}
  };
  function renderPins(){
    const items=pins.map(id=>indexed.find(file=>file.id===id));
    const section=byId("library-pins");
    section.hidden=!items.length;
    const comparison=byId("library-pin-comparison");
    comparison.replaceChildren();
    byId("library-pin-status").textContent=items.length+" fichier(s) épinglé(s) sur 3.";
    if(!items.length)return;
    const selectedTable=el("table"),head=el("thead"),body=el("tbody"),header=el("tr");
    for(const text of ["Champ",...items.map(item=>item.title)]){
      const th=el("th",text);th.scope="col";header.append(th);
    }
    head.append(header);
    const dimensions=[
      ["Lignes",f=>format.format(f.rows)],["Période",f=>f.period||"Consulter le fichier"],
      ["Thème",f=>f.topic],["Sources",f=>f.domains.join(", ")||"Consulter le fichier"],
      ["Colonnes",f=>f.columns.join(", ")]
    ];
    for(const [label,read] of dimensions){
      const row=el("tr"),th=el("th",label);th.scope="row";row.append(th);
      items.forEach(item=>row.append(el("td",read(item))));body.append(row);
    }
    selectedTable.append(head,body);comparison.append(selectedTable);
  }
  byId("library-pin-clear").addEventListener("click",()=>{
    if(!pins.length)return;
    pins=[];savePins();renderPins();
    list.querySelectorAll("[data-pin]").forEach(button=>button.setAttribute("aria-pressed","false"));
    byId("library-pin-message").textContent="Épingles retirées.";
  });
  let selected=[];
  const openIds=new Set();
  const target=()=>{
    try{return decodeURIComponent(location.hash.slice(1));}catch{return "";}
  };
  function sample(file){
    const wrapper=el("div");
    wrapper.className="table-wrap";
    wrapper.tabIndex=0;
    wrapper.setAttribute("role","region");
    wrapper.setAttribute("aria-label","Aperçu de "+file.title);
    const table=el("table"),head=el("thead"),body=el("tbody"),line=el("tr");
    table.append(el("caption",file.preview.length===2?"Première et dernière ligne du fichier":"Première ligne du fichier"));
    for(const column of file.columns){const th=el("th",column);th.scope="col";line.append(th);}
    head.append(line);
    for(const row of file.preview) {
      const tr=el("tr");
      row.forEach(value=>tr.append(el("td",value||"—")));
      body.append(tr);
    }
    table.append(head,body);wrapper.append(table);
    return wrapper;
  }
  function card(file){
    const li=el("li");li.id=file.id;
    const details=el("details");
    details.append(el("summary",file.title+" · "+format.format(file.rows)+" lignes"));
    const meta=[file.topic,file.period,format.format(file.size)+" octets"].filter(Boolean);
    const links=el("p");links.className="explorer-links";
    links.append(makeLink("Télécharger le CSV","data/"+file.id+".csv",true),makeLink("Voir dans ORVANCE",file.page));
    for(const url of file.official)links.append(makeLink("Source officielle · "+new URL(url).hostname.replace(/^www\./,""),url));
    const direct=new URL(canonical);direct.hash=file.id;
    links.append(makeLink("Lien public du fichier",direct.href));
    const pin=el("button","Épingler");
    pin.type="button";pin.dataset.pin=file.id;
    pin.setAttribute("aria-pressed",String(pins.includes(file.id)));
    pin.addEventListener("click",()=>{
      if(pins.includes(file.id))pins=pins.filter(id=>id!==file.id);
      else if(pins.length<3)pins.push(file.id);
      else{
        byId("library-pin-message").textContent="Le comparatif accepte trois fichiers. Retire d’abord une épingle.";
        return;
      }
      pin.setAttribute("aria-pressed",String(pins.includes(file.id)));
      byId("library-pin-message").textContent=pins.includes(file.id)?"Fichier épinglé.":"Fichier retiré du comparatif.";
      savePins();renderPins();
    });
    links.append(pin);
    details.append(el("p",meta.join(" · ")));
    if(file.description)details.append(el("p",file.description));
    details.append(links,el("p","Colonnes de données : "+file.columns.join(", ")));
    if(file.preview.length&&file.columns.length)details.append(sample(file));
    details.append(el("p",file.checked.length?"Clé contrôlée : "+file.checked.join(", "):"Clé de doublons spécifique non renseignée."));
    const fingerprint=el("p","SHA-256 : "+file.sha);fingerprint.className="explorer-fingerprint";
    details.append(fingerprint);
    details.open=openIds.has(file.id)||target()===file.id;
    details.addEventListener("toggle",()=>{if(details.open)openIds.add(file.id);else openIds.delete(file.id);});
    li.append(details);return li;
  }
  function render(update){
    const terms=normalize(query.value.trim()).split(/\s+/).filter(Boolean);
    selected=indexed.filter(file=>(!topic.value||file.topic===topic.value)&&(!domain.value||file.domains.includes(domain.value))&&
      (!verified.checked||file.checked.length)&&terms.every(term=>file.search.includes(term)));
    selected.sort((a,b)=>(sort.value==="rows"?b.rows-a.rows:0)||a.title.localeCompare(b.title,"fr"));
    list.replaceChildren(...selected.map(card));
    if(!selected.length)list.append(el("li","Aucun fichier trouvé. Essaie un terme plus court ou enlève un filtre."));
    byId("library-summary").textContent=format.format(selected.length)+" fichier(s) sur "+format.format(files.length)+" · "+
      format.format(selected.reduce((n,f)=>n+f.rows,0))+" lignes dans la sélection · Manifeste du "+date.split("-").reverse().join("/");
    button.disabled=!selected.length;
    const url=new URL(canonical);
    for(const [key,value] of [["q",query.value.trim()],["theme",topic.value],["source",domain.value],["tri",sort.value==="rows"?"rows":""],["controle",verified.checked?"1":""]]){
      if(value)url.searchParams.set(key,value);
    }
    share.href=url.href;
    if(update&&location.protocol!=="file:")history.replaceState(null,"",location.pathname+url.search);
  }
  const filters=byId("library-filters");
  filters.addEventListener("submit",event=>{event.preventDefault();render(true);});
  filters.addEventListener("input",()=>render(true));
  filters.addEventListener("reset",()=>setTimeout(()=>render(true),0));
  button.addEventListener("click",()=>{
    const quote=value=>'"'+String(value).replaceAll('"','""')+'"';
    const rows=[["Fichier","Titre","Thème","Période","Lignes","Octets","Sources","SHA-256"],...selected.map(f=>[f.id+".csv",f.title,f.topic,f.period,f.rows,f.size,f.domains.join(" | "),f.sha])];
    const url=URL.createObjectURL(new Blob(["\ufeff",rows.map(row=>row.map(quote).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"}));
    const a=makeLink("",url);a.download="orvance-bibliotheque.csv";a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  render(false);
  renderPins();
  if(target())byId(target())?.scrollIntoView();
})();
