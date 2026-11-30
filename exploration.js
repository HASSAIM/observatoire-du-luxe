"use strict";
const {markets: baseMarkets, divisions} = window.exploration;
const brands=[...window.exploration.brands,window.societes.brand].map(brand=>({
  ...brand,rows:[...brand.rows,...(window.marquesHistoriques||[]).filter(row=>row.name===brand.name)]
}));
const groups=[...window.exploration.groups,window.societes.group];
const publishedPeriods=[...window.reperes.extra,...window.societes.extra];
const markets = [...baseMarkets.map(row=>({
  ...row,
  geo: row.zone==="Monde et destinations" ? "Suisse" : row.geo,
  series: row.zone==="Monde et destinations" ? row.series+" → "+row.geo :
    row.series.replace(/.* · HS (7113|9101|9102)$/,(_,code)=>window.productLabels[code]).replace(/Commerce spécialisé · NAF (47\.77Z|47\.75Z|47\.71Z|47\.72B)/,(_,code)=>({"47.77Z":"Bijouteries et horlogeries","47.75Z":"Parfumeries et beauté","47.71Z":"Magasins de vêtements","47.72B":"Maroquinerie et articles de voyage"})[code])
})), ...window.reperes.markets.map(row=>({...row,values:window.euHistory?.[row.category==="Commerce total"?"G47":row.category==="Non-alimentaire"?"G47_NFOOD_X_G473":""]||row.values}))];
const byId = id => document.getElementById(id);
const clean = s => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const french = new Intl.NumberFormat("fr-FR", {maximumFractionDigits: 2});
const unitLabel = unit => ({"M EUR":"M€","M USD":"M USD","M GBP":"M GBP","M CHF":"M CHF","pts":"points","%":"%"})[unit];
const aliases = {"saint-laurent":"ysl yves saint laurent","louis-vuitton":"lv","bvlgari":"bulgari","tiffany-co":"tiffany","mcqueen":"alexander mcqueen","christian-dior-couture":"dior","tag-heuer":"tag","iwc-schaffhausen":"iwc"};
const textMatch = (query, item) => clean(query).split(" ").every(term =>
  clean([item.name,item.group || "",item.category || "",aliases[item.id] || ""].join(" ")).includes(term));
const unique = arr => [...new Set(arr)];
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[c]);
const external = (url,label="Source officielle") => '<a href="'+esc(url)+'">'+label+'</a>';
const number = value => french.format(value);
const date = value => /^\d{4}-\d{2}-\d{2}$/.test(value) ? value.split("-").reverse().join("/") : value;
const months = new Intl.DateTimeFormat("fr-FR",{month:"long",timeZone:"UTC"});
function select(id, values, preferred) {
  const el = byId(id), current = preferred ?? el.value;
  el.replaceChildren(...values.map(value => {
    const [key,label] = Array.isArray(value) ? value : [value,value];
    return new Option(label,key);
  }));
  if (values.some(value => (Array.isArray(value)?value[0]:value)===current)) el.value=current;
  return el.value;
}
function table(headers, rows, label) {
  return '<div class="table-wrap" tabindex="0" role="region" aria-label="'+esc(label)+'"><table><thead><tr>'+
    headers.map(t=>'<th scope="col">'+esc(t)+'</th>').join("")+'</tr></thead><tbody>'+
    rows.map(([key,...cells])=>'<tr><th scope="row">'+esc(key)+'</th>'+cells.map(t=>'<td>'+t+'</td>').join("")+'</tr>').join("")+
    '</tbody></table></div>';
}
function entityLink(item,type) {
  return '<a href="'+(type==="brands"?"MARQUES":"GROUPES")+'.html#'+esc(item.id)+'">'+esc(item.name)+'</a>';
}
function spark(values,labels,unit) {
  const amplitudes=values.map(([,value])=>value);
  const min=Math.min(...amplitudes), max=Math.max(...amplitudes), pad=(max-min || 1)*.08;
  const points=amplitudes.map((v,i)=>[20+i*560/Math.max(1,amplitudes.length-1),128-(v-min+pad)*108/(max-min+2*pad)]);
  const summary=i=>labels[i]+" · "+number(amplitudes[i])+" "+unit;
  return '<div class="interactive-chart" tabindex="0" aria-label="Graphique, utiliser les flèches gauche et droite pour parcourir les valeurs"><svg class="trend" viewBox="0 0 600 150" aria-hidden="true"><path class="axis" d="M20 128H580" fill="none" stroke="#d1d6e1"/><polyline class="curve" fill="none" stroke="#254dcc" stroke-width="3" vector-effect="non-scaling-stroke" points="'+points.map(p=>p.join(",")).join(" ")+'"/>'+
    points.map(([x,y],i)=>'<circle cx="'+x+'" cy="'+y+'" r="4" class="plot-point" data-point="'+i+'"><title>'+esc(summary(i))+'</title></circle>').join("")+'</svg><p class="chart-reading" role="status">'+esc(summary(0))+'</p></div>';
}
function listenChart(container,labels,values,unit) {
  const graph=container.querySelector(".interactive-chart");
  if(!graph) return;
  const points=[...graph.querySelectorAll(".plot-point")];
  let active=0;
  function show(index) {
    active=Math.max(0,Math.min(points.length-1,index));
    points.forEach((p,i)=>p.classList.toggle("active",i===active));
    graph.querySelector(".chart-reading").textContent=labels[active]+" · "+number(values[active][1])+" "+unit;
  }
  graph.addEventListener("keydown",e=>{
    if(!["ArrowLeft","ArrowRight","Home","End"].includes(e.key))return;
    e.preventDefault();
    show(e.key==="Home"?0:e.key==="End"?points.length-1:active+(e.key==="ArrowRight"?1:-1));
  });
  const pick=e=>{
    if(!e.target.closest("svg"))return;
    const box=graph.querySelector("svg").getBoundingClientRect();
    const x=(e.clientX-box.left)/box.width;
    show(Math.round((x-20/600)/(560/600)*(points.length-1)));
  };
  graph.addEventListener("pointermove",pick);
  graph.addEventListener("pointerdown",pick);
  show(0);
}
function initMarket() {
  select("category",unique(markets.map(m=>m.category)),"Horlogerie et joaillerie");
  const major=["Monde","Europe (UE à 27)","France","Allemagne"];
  select("zone",[...major,...unique(markets.map(m=>m.geo)).filter(g=>!major.includes(g)).sort((a,b)=>a.localeCompare(b,"fr"))],"France");
  function render() {
    const subset=markets.filter(m=>m.category===byId("category").value && m.geo===byId("zone").value);
    const series=select("series",unique(subset.map(row=>row.series)));
    const m=subset.find(row=>row.series===series);
    byId("series").disabled=!subset.length;
    const output=byId("market-result");
    if(!m) {
      const alternatives=unique(markets.filter(m=>m.geo===byId("zone").value).map(m=>m.category));
      output.innerHTML="<p>Aucune série vérifiée pour cette combinaison.</p><p>Catégories disponibles pour ce périmètre : "+esc(alternatives.join(", "))+".</p>";
      window.revealResult(output);
      return;
    }
    const calendar=m.values[0][0].length===2;
    const label=p=>calendar ? months.format(new Date(Date.UTC(2024, Number(p)-1,1))) : /^\d{4}-\d{2}$/.test(p) ? months.format(new Date(p+"-01T12:00:00Z"))+" "+p.slice(0,4) : date(p);
    const labels=m.values.map(([p])=>label(p));
    const latest=calendar?m.values.reduce((a,b)=>a[1]>b[1]?a:b):m.values.at(-1);
    const low=calendar?m.values.reduce((a,b)=>a[1]<b[1]?a:b):null;
    const unit=unitLabel(m.unit);
    output.innerHTML='<div class="exposure"><div><p class="eyebrow">'+esc(m.geo)+' · '+esc(m.series)+'</p><h3>'+esc(m.measure)+'</h3></div>'+
      '<p class="reading"><strong>'+number(latest[1])+' '+esc(unit)+'</strong> <span>'+esc(label(latest[0]))+(calendar?" · mois le plus haut du profil":" · dernière observation affichée")+'</span></p></div>'+
      (low?'<p>Mois le plus bas : '+esc(label(low[0]))+' · '+number(low[1])+' '+esc(unit)+'.</p>':'')+
      '<div class="market-tools"><button id="view-toggle" type="button" aria-pressed="false">Afficher le tableau</button> '+external(m.source,'Source')+' <a href="'+esc(m.link)+'">Données</a></div>'+
      '<div id="graph-view">'+spark(m.values,labels,unit)+'</div>'+
      '<div id="table-view" hidden>'+table(["Période",unit],m.values.map(([p,v])=>[label(p),number(v)]),"Valeurs de la série")+'</div>'+
      '<details><summary>Unité et périmètre</summary><p>'+esc(m.note)+'</p></details>';
    window.revealResult(output);
    byId("view-toggle").onclick=()=>{
      const showTable=byId("table-view").hidden;
      byId("table-view").hidden=!showTable;byId("graph-view").hidden=showTable;
      byId("view-toggle").setAttribute("aria-pressed",showTable);
      byId("view-toggle").textContent=showTable?"Afficher le graphique":"Afficher le tableau";
      window.revealResult(byId(showTable?"table-view":"graph-view"));
    };
    listenChart(output,labels,m.values,unit);
  }
  for(const id of ["category","zone","series"]) byId(id).addEventListener("change",render);
  const shortcuts={
    "#ue27":["Commerce total","Europe (UE à 27)"],"#monde":["Habillement","Monde"],
    "#allemagne":["Commerce total","Allemagne"],"#mois-fr":["Horlogerie et joaillerie","France","Bijouteries et horlogeries"],
    "#export-fr":["Horlogerie et joaillerie","France","7113"]
  };
  function fromHash() {
    const filters=shortcuts[location.hash];
    if(filters) {byId("category").value=filters[0];byId("zone").value=filters[1];}
    render();
    if(filters?.[2]) {
      const option=[...byId("series").options].find(o=>o.value===(window.productLabels[filters[2]]||filters[2]));
      if(option){byId("series").value=option.value;render();}
    }
  }
  window.addEventListener("hashchange",fromHash);
  document.querySelectorAll(".question-links a").forEach(a=>a.addEventListener("click",()=>{
    if(location.hash===a.hash)fromHash();
  }));
  fromHash();
}
function initEntities(type) {
  const all=(type==="brands"?brands:groups).slice().sort((a,b)=>a.name.localeCompare(b.name,"fr"));
  const filter=byId("entity-filter");
  const query=byId("entity-query");
  const entity=byId("entity");
  const hash=()=>location.hash.slice(1);
  select("entity-filter",type==="brands"?[["","Tous les groupes"],...unique(all.map(i=>i.group)).sort().map(g=>[g, groups.find(i=>i.id===clean(g).replaceAll(" ","-"))?.name || g])]:[["","Toutes les devises"],...unique(all.flatMap(i=>i.rows.map(r=>r.unit)))]);
  function render(preferred) {
    const items=all.filter(i=>textMatch(query.value,i) && (!filter.value || (type==="brands"?i.group===filter.value:i.rows.some(r=>r.unit===filter.value))));
    const key=select("entity",items.map(i=>[i.id,i.name]),preferred);
    entity.disabled=!items.length;
    byId("entity-count").textContent=items.length+" fiches disponibles";
    const item=items.find(i=>i.id===key);
    if (!item) {
      byId("entity-result").textContent="Aucun résultat. Essayez un nom plus court ou élargissez le filtre.";
      return;
    }
    const parent=groups.find(g=>g.id===clean(item.group||"").replaceAll(" ","-"));
    const meta=item.group ? '<p>'+esc(item.category)+' · '+(parent?entityLink(parent,"groups"):esc(item.group))+' · '+external(item.source,"Rattachement officiel")+'</p>' : '';
    const rows=item.rows.slice().sort((a,b)=>b.period.localeCompare(a.period));
    const coverage=type==="brands"?'<p><strong>Couverture :</strong> '+(rows.length?
      esc(unique(rows.map(r=>r.period.slice(0,4))).join(", "))+' · '+esc(unique(rows.map(r=>unitLabel(r.unit))).join(", "))+' · '+rows.length+' observation(s) annuelle(s). Ventilation par pays indisponible dans cette fiche.':
      "Aucun chiffre annuel individuel dans le corpus.")+'</p>':"";
    const headers=["Fin de période","Chiffre d’affaires","Périmètre","Source"];
    if(type==="brands")headers.splice(2,0,"Variation calculée sur un an");
    if(type==="groups") headers.splice(2,0,"Marge et indicateur");
    const growth=r=>{
      if(!r.period.endsWith("-12-31")||!/civil complet/i.test(r.note))return "—";
      const prior=rows.find(p=>p.period===(Number(r.period.slice(0,4))-1)+"-12-31"&&p.unit===r.unit&&p.note===r.note&&p.source===r.source);
      return prior?.value>0?number(100*(r.value/prior.value-1))+" %":"—";
    };
    const values=rows.map(r=>[date(r.period),number(r.value)+" "+esc(unitLabel(r.unit)),...(type==="groups"?[number(r.margin)+" % · "+esc(r.profit)]:[growth(r)]),esc(r.note),external(r.source)]);
    const margins=(window.marquesMarges||[]).filter(row=>row.marque===item.name);
    const marginTable=margins.length?'<h3>Marge opérationnelle courante</h3>'+table(
      ["Année civile","Marge publiée","Source"],margins.map(row=>[
        row.annee,esc(row.marge_operationnelle_courante_pct)+" %",external(row.source)
      ]),"Marge par exercice"):"";
    const regions=(window.marquesRegions||[]).filter(row=>row.marque===item.name);
    const regionTable=regions.length?'<h3>Ventes directes par région</h3><p>Variation annuelle publiée sur le réseau exploité directement. Les montants régionaux tous canaux restent indisponibles ici.</p>'+table(
      ["Année","Région","Variation comparable","Source"],regions.map(row=>[
        row.annee,esc(row.region),esc(row.croissance_comparable_pct)+" %",external(row.source)
      ]),"Croissance régionale du réseau direct"):"";
    const channels=(window.orvanceBrandChannels||[]).filter(row=>row.marque===item.name);
    const channelTable=channels.length?'<h3>Ventes par canal à neuf mois</h3>'+table(
      ["Canal","Janv.–sept. 2025","Janv.–sept. 2026","À changes constants","Source"],channels.map(row=>[
        esc(row.canal),esc(row.ventes_9m_2025_m_eur)+" M€",esc(row.ventes_9m_2026_m_eur)+" M€",esc(row.variation_changes_constants_pct)+" %",external(row.source)
      ]),"Ventes publiées par canal"):'';
    const recentRetail=(window.orvanceRetail2026||[]).filter(row=>row.marque===item.name);
    const retailTable=recentRetail.length?'<h3>Ventes retail à neuf mois</h3><p>Le périmètre couvre les ventes retail publiées par Prada Group. Le comparatif 2025 de Versace est indisponible sur ce périmètre.</p>'+table(
      ["Janv.–sept. 2025","Janv.–sept. 2026","Croissance organique","Source"],recentRetail.map(row=>[
        row.retail_9m_2025_m_eur?esc(row.retail_9m_2025_m_eur)+" M€":"—",esc(row.retail_9m_2026_m_eur)+" M€",
        row.croissance_organique_9m_pct?esc(row.croissance_organique_9m_pct)+" %":"—",external(row.source)
      ]),"Ventes retail publiées"):'';
    const stores=(window.orvanceStores||[]).filter(row=>row.marque===item.name);
    const storeTable=stores.length?'<h3>Réseau de boutiques monomarques</h3>'+table(
      ["Date","Zone","Canal","Boutiques","Source"],stores.map(row=>[
        date(row.date),esc(row.region),esc(row.canal),number(row.nombre),external(row.source)
      ]),"Réseau publié"):'';
    const more=publishedPeriods.filter(r=>r.type===type&&r.id===item.id);
    const details=more.length?'<h3>Trimestres et cumuls publiés</h3>'+table(["Dates","Mesure","Montant","Source"],more.map(r=>[date(r.start)+" – "+date(r.end),esc(r.kind||"Chiffre d’affaires"),number(r.value)+" "+unitLabel(r.unit),external(r.source)]),"Périodes publiées"):"";
    const divisionInfo=type==="groups"&&item.id==="lvmh"?'<h3>Activités de LVMH</h3>'+table(["Division","2025, M€","Source"],divisions.map(r=>[r.name,number(r.value),external(r.source)]),"Divisions LVMH"):"";
    const members=type==="groups"?brands.filter(b=>clean(b.group).replaceAll(" ","-")===item.id):[];
    byId("entity-result").innerHTML='<h2>'+esc(item.name)+'</h2>'+meta+coverage+
      (rows.length?table(headers,values,"Chiffres publiés pour "+item.name):'<p>Aucun chiffre d’affaires individuel retenu dans les publications consultées. Les totaux de groupe et de division restent sur leurs fiches.</p>')+
      details+marginTable+regionTable+channelTable+retailTable+storeTable+divisionInfo+(members.length?'<h3>Marques documentées</h3><ul class="related">'+members.map(b=>'<li>'+entityLink(b,"brands")+'</li>').join("")+'</ul>':"")+
      '<p><a href="#'+item.id+'" data-entity-id="'+item.id+'">Lien direct vers cette fiche</a> · <a href="COMPARATEUR.html#'+type+':'+item.id+'">Ajouter au comparateur</a></p>';
  }
  query.addEventListener("input",()=>render());
  filter.addEventListener("change",()=>render());
  entity.addEventListener("change",()=>{location.hash=entity.value;render();});
  window.addEventListener("hashchange",()=>{query.value="";filter.value="";render(hash());});
  render(hash());
}
function initComparison() {
  const all=[...groups.map(item=>({...item,key:"groups:"+item.id,type:"groups"})),...brands.map(item=>({...item,key:"brands:"+item.id,type:"brands"}))];
  const selected=new Set(location.hash.slice(1).split(",").filter(k=>all.some(i=>i.key===k)));
  if(!location.hash) for(const k of ["brands:gucci","brands:saint-laurent","brands:moncler"]) selected.add(k);
  const periodLabel = (start,end) => {
    const full=new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
    const monthDay=new Intl.DateTimeFormat("fr-FR",{day:"numeric",month:"long",timeZone:"UTC"});
    const from=start?monthDay.format(new Date(start+"T12:00:00Z")).replace(/^1 /,"1er "):"exercice jusqu’au";
    return from+(start?" – ":" ")+full.format(new Date(end+"T12:00:00Z"));
  };
  const allRows=new Map(all.map(item=>[item.key,item.rows.map(r=>{
    const year=Number(r.period.slice(0,4)), month=r.period.slice(5,7);
    const start=month==="12"?year+"-01-01":item.id==="richemont"?(year-1)+"-04-01":"";
    return {...r,end:r.period,start,grain:"annee",scope:r.kind};
  })]));
  const limits=[["01-01","03-31"],["04-01","06-30"],["07-01","09-30"],["10-01","12-31"]];
  for(const [name,year,q,value,share,source,note] of window.reperes.quarters) {
    const key="groups:"+clean(name).replaceAll(" ","-");
    if(!allRows.has(key))continue;
    const [start,end]=limits[q-1].map(m=>year+"-"+m);
    allRows.get(key).push({start,end,value,share,source,note,complete:true,grain:"trimestre",unit:"M EUR",kind:"Chiffre d’affaires consolidé"});
  }
  for(const r of publishedPeriods) {
    const bucket=allRows.get(r.type+":"+r.id);
    if(!bucket)continue;
    const existing=bucket.findIndex(x=>x.start===r.start&&x.end===r.end&&x.grain===r.grain&&(!r.kind||x.kind===r.kind));
    if(existing>=0) {
      // Le trimestriel civil existant garde son éventuelle part annuelle et sa source.
      continue;
    }
    bucket.push({...r,complete:true,note:r.note||"Euros courants, période civile publiée.",kind:r.kind||(r.type==="groups"?"Chiffre d’affaires consolidé":"Chiffre d’affaires de marque")});
  }
  const periodKey=r=>r.start+"|"+r.end;
  const todayParts=Object.fromEntries(new Intl.DateTimeFormat("fr-FR",{timeZone:"Europe/Paris",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).map(({type,value})=>[type,value]));
  const today=todayParts.year+"-"+todayParts.month+"-"+todayParts.day;
  const isCivil=r=>r.grain==="annee"&&r.start===r.end.slice(0,4)+"-01-01"&&r.end.endsWith("-12-31");
  const metricMatches=(r,metric)=>metric==="retail"?r.kind==="Ventes nettes au détail de marque":r.kind!=="Ventes nettes au détail de marque";
  function updatePeriods() {
    const metric=byId("metric").value, trade=metric==="trade";
    byId("entity-picks").hidden=trade;byId("period").disabled=trade;byId("grain").disabled=trade;
    byId("compare-query").disabled=trade;
    byId("period-help").textContent=trade?"Les flux concernent des déclarants et produits, sans ventilation par groupe ou marque.":
      "Année civile : janvier à décembre. Les exercices décalés restent dans les fiches. La date observée dépend de chaque publication. Les données mensuelles ou hebdomadaires des entreprises sont indisponibles ici.";
    if(trade){renderResults();return;}
    const grain=select("grain",metric==="season"?[["trimestre","Trimestre civil"]]:metric==="retail"?[["cumul","Cumul depuis janvier"]]:[["annee","Année civile"],["trimestre","Trimestre civil"],["cumul","Cumul depuis janvier"]]);
    const rows=[...allRows.values()].flat();
    if(grain==="annee") {
      const years=unique([todayParts.year,...rows.filter(r=>isCivil(r)&&r.complete&&r.end<=today).map(r=>r.end.slice(0,4))]).sort().reverse();
      select("period",years.map(year=>["year:"+year,periodLabel(year+"-01-01",year===todayParts.year?today:year+"-12-31")]));
    } else {
      const periods=[...new Map(rows.filter(r=>r.grain===grain&&metricMatches(r,metric)&&(metric!=="season"||r.share!=null)).map(r=>[periodKey(r),r])).values()]
        .sort((a,b)=>b.end.localeCompare(a.end)||b.start.localeCompare(a.start));
      select("period",periods.map(r=>[periodKey(r),periodLabel(r.start,r.end)]));
    }
    renderResults();
  }
  const query=byId("compare-query");
  function renderResults() {
    const metric=byId("metric").value;
    if(metric==="trade") {
      byId("chosen").textContent="";
      byId("comparison").innerHTML='<p><a href="ETUDES-MARCHE.html#douanes">Comparer les flux par pays, produit et année</a> · <a href="RYTHMES.html#douanes-2026">Comparer janvier–août 2025 et 2026</a></p>';
      return;
    }
    const included=all.filter(i=>selected.has(i.key));
    const compatible=new Map(), excluded=[];
    for(const item of included) {
      const itemRows=allRows.get(item.key);
      const period=byId("period").value;
      const year=period.startsWith("year:")?period.slice(5):"";
      const options=itemRows.filter(r=>{
        if(!metricMatches(r,metric))return false;
        if(!year)return r.grain===byId("grain").value&&periodKey(r)===period;
        if(year!==todayParts.year)return isCivil(r)&&r.end.startsWith(year+"-");
        return (isCivil(r)||r.grain==="cumul"||r.grain==="trimestre")&&r.start===year+"-01-01"&&r.end<=today;
      });
      const row=options.sort((a,b)=>b.end.localeCompare(a.end))[0];
      const fiscal=year&&itemRows.some(r=>r.grain==="annee"&&!isCivil(r)&&r.end.startsWith(year+"-"));
      if(!row || !row.complete || (metric==="season"&&row.share==null) || !row.start) {
        excluded.push([item,row&&!row.complete?"Période couverte seulement en partie.":fiscal?"Exercice fiscal décalé · voir la fiche.":itemRows.length?"Donnée indisponible sur ces dates.":"Aucun chiffre individuel retenu."]);
        continue;
      }
      const key=metric==="season"?"Part du trimestre dans les ventes de son année civile · %":row.kind+" · "+unitLabel(row.unit)+(year===todayParts.year?" · "+periodLabel(row.start,row.end):"");
      if(!compatible.has(key)) compatible.set(key,[]);
      compatible.get(key).push({item,row});
    }
    byId("chosen").textContent=included.length+" entités sélectionnées";
    byId("comparison").innerHTML=(!included.length?"<p>Sélectionnez au moins deux entités pour commencer.</p>":"")+
      (compatible.size>1?"<p>Tableaux séparés par période, devise ou périmètre.</p>":"")+
      [...compatible].map(([key,items])=>{
        const value=row=>metric==="season"?row.share:row.value;
        const sorted=items.sort((a,b)=>value(b.row)-value(a.row));
        return '<section><h2>'+esc(key)+'</h2>'+(items.length<2?"<p>Une seule observation compatible pour cette sélection.</p>":"")+
          table(["Entité","Montant","Fin observée","Source"],sorted.map(({item,row})=>[item.name,number(value(row)),date(row.end),external(row.source,"Publication")+'<details class="row-scope"><summary>Périmètre</summary><p>'+esc(row.note)+'</p></details>']),key)+'</section>';
      }).join("")+(excluded.length?'<section><h2>Observations écartées</h2><ul>'+excluded.map(([item,reason])=>'<li>'+entityLink(item,item.type)+' · '+esc(reason)+'</li>').join("")+'</ul></section>':"");
    window.revealResult(byId("comparison"));
  }
  function renderPicks() {
    const sorted=all.slice().sort((a,b)=>Number(selected.has(b.key))-Number(selected.has(a.key)) || Number(Boolean(b.rows.length))-Number(Boolean(a.rows.length)) || a.name.localeCompare(b.name,"fr"));
    const options=sorted.filter(i=>selected.has(i.key)||textMatch(query.value,i));
    byId("picks").replaceChildren(...options.map(item=>{
      const label=document.createElement("label"), input=document.createElement("input");
      input.type="checkbox";input.value=item.key;input.checked=selected.has(item.key);
      label.append(input,document.createTextNode(item.name+" · "+(item.type==="groups"?"groupe":"marque")));
      return label;
    }));
    if(!options.length) byId("picks").textContent="Aucune entité trouvée. Essayez un nom de groupe ou de marque.";
  }
  byId("picks").addEventListener("change",event=>{
    const input=event.target;
    if(input.checked) selected.add(input.value);else selected.delete(input.value);
    history.replaceState(null,"",location.pathname+"#"+[...selected].join(","));
    renderResults();
  });
  byId("period").addEventListener("change",renderResults);
  byId("metric").addEventListener("change",updatePeriods);
  byId("grain").addEventListener("change",updatePeriods);
  query.addEventListener("input",renderPicks);
  byId("compare-clear").addEventListener("click",()=>{selected.clear();query.value="";history.replaceState(null,"",location.pathname);renderPicks();renderResults();});
  renderPicks();updatePeriods();
}
const view=document.body.dataset.view;
if(view==="market") initMarket();
if(view==="groups"||view==="brands") initEntities(view);
if(view==="compare") initComparison();
