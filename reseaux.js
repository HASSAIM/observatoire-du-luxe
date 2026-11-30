"use strict";
(() => {
  const stores=window.orvanceStores,channels=window.orvanceBrandChannels;
  const byId=id=>document.getElementById(id);
  const brand=byId("net-brand"),date=byId("net-date");
  const dates=[...new Set(stores.map(row=>row.date))].sort().reverse();
  const format=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:3});
  const signed=new Intl.NumberFormat("fr-FR",{signDisplay:"exceptZero"});
  const percent=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:1});
  const displayDate=value=>value.split("-").reverse().join("/");
  const amount=value=>Number(value.replace(",","."));
  const direct=row=>row.canal.startsWith("Boutiques")&&row.region==="Monde";
  const name=row=>brand.value==="all"||row.marque===brand.value;
  const canonical="https://hassaim.github.io/observatoire-du-luxe/RESEAUX.html";
  function tr(values){
    const row=document.createElement("tr");
    values.forEach((value,i)=>{
      const cell=document.createElement(i?"td":"th");
      if(i===0)cell.scope="row";
      cell.textContent=value;
      row.append(cell);
    });
    return row;
  }
  function ask(question){return "AVA.html#"+new URLSearchParams({q:question});}
  dates.forEach(value=>date.add(new Option(displayDate(value),value)));
  const params=new URLSearchParams(location.search);
  if([...brand.options].some(option=>option.value===params.get("marque")))brand.value=params.get("marque");
  if(dates.includes(params.get("date")))date.value=params.get("date");
  function render(update){
    const inventory=stores.filter(row=>row.date===date.value&&name(row));
    const sales=channels.filter(name);
    const totalByBrand=new Map();
    for(const row of sales)totalByBrand.set(row.marque,(totalByBrand.get(row.marque)||0)+amount(row.ventes_9m_2026_m_eur));
    byId("net-store-rows").replaceChildren(...inventory.map(r=>tr([r.marque,r.region,r.canal,format.format(r.nombre)])));
    byId("net-sales-rows").replaceChildren(...sales.map(r=>tr([
      r.marque,r.canal,format.format(amount(r.ventes_9m_2025_m_eur))+" M€",format.format(amount(r.ventes_9m_2026_m_eur))+" M€",
      signed.format(amount(r.variation_changes_constants_pct))+" %",percent.format(100*amount(r.ventes_9m_2026_m_eur)/totalByBrand.get(r.marque))+" %"
    ])));
    byId("net-summary").textContent="Au "+displayDate(date.value)+" · "+inventory.filter(direct)
      .map(row=>row.marque+" : "+format.format(row.nombre)+" boutiques exploitées directement dans le monde").join(" · ")+".";
    const previous=dates[dates.indexOf(date.value)+1];
    const changes=inventory.filter(direct).flatMap(row=>{
      const last=stores.find(candidate=>direct(candidate)&&candidate.date===previous&&candidate.marque===row.marque);
      if(!last)return [];
      const line=document.createElement("li");
      line.textContent=row.marque+" : "+signed.format(row.nombre-last.nombre)+" boutiques directes depuis le "+displayDate(previous)+".";
      return [line];
    });
    byId("net-change").replaceChildren(...changes);
    byId("net-source").href=inventory[0].source;
    const selected=brand.value==="all"?"Moncler et Stone Island":brand.value;
    byId("net-ava-stores").href=ask("Combien de boutiques "+selected+" avaient au "+date.value+" ?");
    byId("net-ava-sales").href=ask("Compare les ventes par canal de "+selected+" sur les neuf premiers mois de 2026.");
    const link=new URL(canonical);
    if(brand.value!=="all")link.searchParams.set("marque",brand.value);
    link.searchParams.set("date",date.value);
    byId("net-share").href=link.href;
    if(update&&location.protocol!=="file:")history.replaceState(null,"",location.pathname+link.search);
  }
  for(const input of [brand,date])input.addEventListener("change",()=>render(true));
  render(false);
})();
