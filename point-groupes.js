"use strict";
(() => {
  const data=window.orvancePointGroupes;
  const body=document.getElementById("point-rows");
  const order=document.getElementById("point-sort");
  const filter=document.getElementById("point-search");
  const target=document.getElementById("point-ava");
  const count=document.getElementById("point-count");
  const amount=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:3});
  const change=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2,signDisplay:"exceptZero"});
  const simplify=value=>value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
  const parse=value=>Number(value.replace(",","."));
  const cell=(kind,value)=>{
    const el=document.createElement(kind);
    el.textContent=value;
    return el;
  };
  const parameter=new URLSearchParams(location.search);
  filter.value=(parameter.get("q")||"").slice(0,80);
  if(["groupe","montant","variation"].includes(parameter.get("tri")))order.value=parameter.get("tri");
  function render(update){
    const search=simplify(filter.value.trim());
    const results=data.filter(row=>simplify(row.groupe).includes(search));
    const key={montant:"ca_9m_2026_m_eur",variation:"variation_publiee_pct"}[order.value];
    results.sort((a,b)=>(key?parse(b[key])-parse(a[key]):0)||a.groupe.localeCompare(b.groupe,"fr"));
    body.replaceChildren(...results.map(row=>{
      const tr=document.createElement("tr");
      const name=cell("th",row.groupe);name.scope="row";
      const sources=cell("td",row.definition+" ");
      row.sources.split(" | ").forEach((url,index)=>{
        if(!url.startsWith("https://"))return;
        const a=cell("a","Source "+(index+1));
        a.href=url;sources.append(a," ");
      });
      tr.append(name,cell("td",amount.format(parse(row.ca_9m_2025_m_eur))+" M€"),
        cell("td",amount.format(parse(row.ca_9m_2026_m_eur))+" M€"),
        cell("td",change.format(parse(row.variation_publiee_pct))+" %"),
        cell("td",change.format(parse(row.variation_comparable_pct))+" %"),sources);
      return tr;
    }));
    count.textContent=results.length?results.length+" groupe(s) affiché(s).":"Aucun groupe trouvé.";
    target.hidden=!results.length;
    if(results.length){
      const names=results.map(row=>["Moncler","Prada"].includes(row.groupe)?row.groupe+" Group":row.groupe);
      target.href="AVA.html#"+new URLSearchParams({q:"Compare le chiffre d’affaires de "+names.join(", ")+" sur les neuf premiers mois de 2026."});
    }
    if(update){
      if(location.protocol==="file:")return;
      const url=new URL(location.href);
      url.searchParams.delete("q");
      url.searchParams.delete("tri");
      if(filter.value.trim())url.searchParams.set("q",filter.value.trim());
      if(order.value!=="groupe")url.searchParams.set("tri",order.value);
      history.replaceState(null,"",url);
    }
  }
  filter.addEventListener("input",()=>render(true));
  order.addEventListener("change",()=>render(true));
  render(false);
})();
