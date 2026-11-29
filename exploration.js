"use strict";
const {brands, groups, markets, divisions} = window.exploration;
const byId = id => document.getElementById(id);
const clean = s => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const french = new Intl.NumberFormat("fr-FR", {maximumFractionDigits: 2});
const unitLabel = unit => ({"M EUR":"M€","M USD":"M USD","M GBP":"M GBP","M CHF":"M CHF","pts":"points"})[unit];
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
function spark(values) {
  const amplitudes=values.map(([,value])=>value);
  const min=Math.min(...amplitudes), max=Math.max(...amplitudes), pad=(max-min || 1)*.08;
  const points=amplitudes.map((v,i)=>[20+i*560/Math.max(1,amplitudes.length-1),128-(v-min+pad)*108/(max-min+2*pad)]);
  return '<svg class="trend" viewBox="0 0 600 150" role="img" aria-label="Courbe des valeurs dans l’ordre des périodes. Valeurs exactes dans le tableau."><path d="M20 128H580" fill="none" stroke="#d1d6e1"/><polyline fill="none" stroke="#254dcc" stroke-width="3" vector-effect="non-scaling-stroke" points="'+points.map(p=>p.join(",")).join(" ")+'"/>'+
    points.map(([x,y])=>'<circle cx="'+x+'" cy="'+y+'" r="2.4" fill="#254dcc"/>').join("")+'</svg>';
}
function initMarket() {
  select("category",unique(markets.map(m=>m.category)),"Horlogerie et joaillerie");
  const order=["France","Europe","Monde et destinations","Autres pays"];
  select("zone",order,"France");
  function render() {
    const subset=markets.filter(m=>m.category===byId("category").value && m.zone===byId("zone").value);
    const countries=unique(subset.map(m=>m.geo));
    const country=select("country",countries.sort((a,b)=>Number(b==="Monde")-Number(a==="Monde") || a.localeCompare(b,"fr")));
    const choices=subset.filter(m=>m.geo===country);
    const series=select("series",unique(choices.map(row=>row.series)));
    const m=choices.find(row=>row.series===series);
    for (const id of ["country","series"]) byId(id).disabled=!subset.length;
    if(!m) {
      byId("market-result").innerHTML="<p>Aucune série vérifiée pour cette combinaison. Essayez une autre géographie ou catégorie. Les flux mondiaux disponibles concernent les exportations suisses d’horlogerie.</p>";
      return;
    }
    const calendar=m.values[0][0].length===2;
    const label=p=>calendar ? months.format(new Date(Date.UTC(2024, Number(p)-1,1))) : date(p);
    const latest=calendar?m.values.reduce((a,b)=>a[1]>b[1]?a:b):m.values.at(-1);
    byId("market-result").innerHTML='<p class="eyebrow">'+esc(m.geo)+' · '+esc(m.series)+'</p><h3>'+esc(m.measure)+'</h3>'+
      '<p class="reading"><strong>'+number(latest[1])+' '+esc(unitLabel(m.unit))+'</strong> <span>'+esc(label(latest[0]))+(calendar?" · mois le plus haut du profil":" · dernière observation affichée")+'</span></p>'+
      '<p class="note">'+esc(m.note)+'</p>'+spark(m.values)+
      '<details><summary>Voir les '+m.values.length+' valeurs</summary>'+table(["Période",unitLabel(m.unit)],m.values.map(([p,v])=>[label(p),number(v)]),"Valeurs de la série")+'</details>'+
      '<p>'+external(m.source)+' · <a href="'+esc(m.link)+'">Étude et téléchargements</a></p>';
  }
  for(const id of ["category","zone","country","series"]) byId(id).addEventListener("change",render);
  byId("divisions").innerHTML=table(["Division LVMH","2025, M€","Source"],divisions.filter(d=>d.name==="Distribution sélective").map(d=>[d.name,number(d.value),external(d.source)]),"Distribution sélective LVMH");
  render();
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
    const headers=["Clôture","Chiffre d’affaires","Périmètre","Source"];
    if(type==="groups") headers.splice(2,0,"Marge et indicateur");
    const values=rows.map(r=>[date(r.period),number(r.value)+" "+esc(unitLabel(r.unit)),...(type==="groups"?[number(r.margin)+" % · "+esc(r.profit)]:[]),esc(r.note),external(r.source)]);
    const members=type==="groups"?brands.filter(b=>clean(b.group).replaceAll(" ","-")===item.id):[];
    byId("entity-result").innerHTML='<h2>'+esc(item.name)+'</h2>'+meta+
      (rows.length?table(headers,values,"Chiffres publiés pour "+item.name):'<p>Aucun chiffre d’affaires individuel retenu dans les publications consultées. Les totaux de groupe et de division restent sur leurs fiches.</p>')+
      (members.length?'<h3>Marques documentées</h3><ul class="related">'+members.map(b=>'<li>'+entityLink(b,"brands")+'</li>').join("")+'</ul>':"")+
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
  select("period",unique(all.flatMap(i=>i.rows.map(r=>r.period))).sort().reverse().map(d=>[d,date(d)]),"2025-12-31");
  const query=byId("compare-query");
  function renderResults() {
    const included=all.filter(i=>selected.has(i.key));
    const compatible=new Map(), excluded=[];
    for(const item of included) {
      const row=item.rows.find(r=>r.period===byId("period").value);
      if(!row || !row.complete) {
        excluded.push([item,row?"Clôture couverte seulement en partie.":item.rows.length?"Aucun chiffre pour la clôture choisie.":"Aucun chiffre individuel retenu."]);
        continue;
      }
      const key=row.kind+" · "+unitLabel(row.unit);
      if(!compatible.has(key)) compatible.set(key,[]);
      compatible.get(key).push({item,row});
    }
    byId("chosen").textContent=included.length+" entités sélectionnées";
    byId("comparison").innerHTML=(!included.length?"<p>Sélectionnez au moins deux entités pour commencer.</p>":"")+
      (compatible.size>1?"<p>Les montants sont présentés dans des tableaux distincts selon la devise et le niveau de consolidation. Les chiffres d’un groupe peuvent inclure ceux d’une marque sélectionnée.</p>":"")+
      [...compatible].map(([key,items])=>{
        const sorted=items.sort((a,b)=>b.row.value-a.row.value);
        return '<section><h2>'+esc(key)+'</h2>'+(items.length<2?"<p>Une seule observation compatible pour cette sélection.</p>":"")+
          table(["Entité","Montant","Périmètre","Source"],sorted.map(({item,row})=>[item.name,number(row.value),esc(row.note),external(row.source)]),key)+'</section>';
      }).join("")+(excluded.length?'<section><h2>Observations écartées</h2><ul>'+excluded.map(([item,reason])=>'<li>'+entityLink(item,item.type)+' · '+esc(reason)+'</li>').join("")+'</ul></section>':"");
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
  query.addEventListener("input",renderPicks);
  byId("compare-clear").addEventListener("click",()=>{selected.clear();query.value="";history.replaceState(null,"",location.pathname);renderPicks();renderResults();});
  renderPicks();renderResults();
}
const view=document.body.dataset.view;
if(view==="market") initMarket();
if(view==="groups"||view==="brands") initEntities(view);
if(view==="compare") initComparison();
