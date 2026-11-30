"use strict";
(() => {
  const data=window.orvanceUpdates;
  if(!data)return;
  const byId=id=>document.getElementById(id);
  const make=(tag,text)=>{
    const node=document.createElement(tag);
    if(text!==undefined)node.textContent=text;
    return node;
  };
  const link=(label,url)=>{
    const a=make("a",label);
    a.href=url;
    return a;
  };
  const month=new Intl.DateTimeFormat("fr-FR",{month:"long",year:"numeric",timeZone:"UTC"});
  const monthOnly=new Intl.DateTimeFormat("fr-FR",{month:"long",timeZone:"UTC"});
  const date=new Intl.DateTimeFormat("fr-FR",{dateStyle:"long",timeZone:"UTC"});
  const fmt=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:3});
  const showMonth=value=>month.format(new Date(value+"-01T00:00:00Z"));
  const showDate=value=>date.format(new Date(value.slice(0,10)+"T00:00:00Z"));
  const clearText=value=>value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
  const filters=byId("veille-filtres");
  const search=byId("veille-query");
  const source=byId("veille-source");
  const kind=byId("veille-type");
  const rows=byId("veille-rows");
  const button=byId("veille-export");
  const labels={FR:"France",IT:"Italie",DE:"Allemagne","7113":"Bijoux en métaux précieux",
    "9101":"Montres à boîtier en métal précieux","9102":"Autres montres",G47:"Commerce de détail total",
    G47_NFOOD_X_G473:"Commerce non alimentaire hors carburants"};
  function subject(change){
    return Object.entries(change.cle).filter(([key])=>!["mois","periode"].includes(key)).map(([,value])=>labels[value]||value).join(" · ");
  }
  function number(value,unit){
    if(value===null)return "—";
    return fmt.format(Number(value.replace(",",".")))+" "+unit;
  }
  function avaQuestion(change){
    const {maison,declarant,hs4,code}=change.cle;
    if(maison)return (change.source==="Kering"?"Montre la marge de ":"Montre le chiffre d’affaires de ")+maison+" en "+change.periode.slice(0,4)+".";
    const monthLabel=monthOnly.format(new Date(change.periode+"-01T00:00:00Z"));
    const period=" en "+monthLabel+" "+change.periode.slice(0,4)+".";
    if(declarant)return "Donne les exportations mensuelles de "+labels[hs4]+" de "+labels[declarant]+period;
    return "Donne le volume du "+labels[code].toLowerCase()+" de l’UE à 27"+period;
  }
  byId("veille-bilan").textContent="Contrôle du "+showDate(data.date)+" · "+data.modifications_cette_collecte+" valeur ajoutée ou révisée lors de cette collecte.";
  for(const item of data.checks){
    const card=make("article");
    card.className="panel";
    card.append(make("h3",item.source),make("p","Dernier mois disponible : "+showMonth(item.dernier_mois)),
      make("p","Mise à jour indiquée par la source le "+showDate(item.date_source)+" · "+fmt.format(item.observations)+" observations."),
      make("p",item.ajouts+" nouvelles observations · "+item.revisions+" valeurs révisées."),
      link("Source officielle",item.lien)," · ",link("Fichier dans ORVANCE","data/"+item.fichier));
    byId("veille-sources").append(card);
  }
  for(const [field,select] of [["source",source],["type",kind]]){
    for(const value of [...new Set([...data.changes.map(item=>item[field]),...(field==="source"?data.checks.map(item=>item.source):[])])].sort()){
      const option=make("option",value);
      option.value=value;
      select.append(option);
    }
  }
  const params=new URLSearchParams(location.search);
  search.value=(params.get("q")||"").slice(0,150);
  source.value=params.get("source")||"";
  kind.value=params.get("type")||"";
  let displayed=[];
  function render(updateUrl){
    const tokens=clearText(search.value.trim()).split(/\s+/).filter(Boolean);
    displayed=data.changes.filter(row=>(!source.value||source.value===row.source)&&(!kind.value||kind.value===row.type)&&
      tokens.every(token=>clearText([subject(row),row.periode,row.source,row.type].join(" ")).includes(token)));
    rows.replaceChildren();
    for(const row of displayed){
      const tr=make("tr");
      tr.id=row.id;
      const heading=make("th",subject(row)+" · "+row.periode);
      heading.scope="row";
      const actions=make("td");
      actions.append(link(row.source,row.lien)," · ", link("Analyser dans AVA","AVA.html#"+new URLSearchParams({q:avaQuestion(row)}))," · ",link("Lien de la ligne","#"+row.id));
      if(row.lienAvant)actions.append(" · ",link("Publication précédente",row.lienAvant));
      tr.append(heading,make("td",row.type),make("td",number(row.avant,row.unite)),make("td",number(row.apres,row.unite)),actions);
      rows.append(tr);
    }
    byId("veille-count").textContent=displayed.length?displayed.length+" changement(s) affiché(s).":"Aucun changement ne correspond à ces filtres.";
    button.disabled=!displayed.length;
    if(updateUrl){
      const active=new URLSearchParams();
      for(const [key,value] of [["q",search.value.trim()],["source",source.value],["type",kind.value]])if(value)active.set(key,value);
      history.replaceState(null,"",location.pathname+(active.size?"?"+active:"")+location.hash);
    }
  }
  filters.addEventListener("submit",event=>{event.preventDefault();render(true);});
  filters.addEventListener("input",()=>render(true));
  filters.addEventListener("reset",()=>queueMicrotask(()=>render(true)));
  button.addEventListener("click",()=>{
    const escape=value=>'"'+String(value??"").replaceAll('"','""')+'"';
    const dataRows=[["Source","Observation","Période","Type","Avant","Après","Unité","Source retenue","Publication précédente"],
      ...displayed.map(row=>[row.source,subject(row),row.periode,row.type,row.avant,row.apres,row.unite,row.lien,row.lienAvant])];
    const blob=new Blob(["\ufeff",dataRows.map(row=>row.map(escape).join(";")).join("\r\n")],{type:"text/csv;charset=utf-8"});
    const url=URL.createObjectURL(blob);
    const download=link("",url);
    download.download="orvance-changements.csv";
    download.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  render(false);
  if(location.hash)byId(location.hash.slice(1))?.scrollIntoView();
})();
