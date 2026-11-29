"use strict";
const data = window.rythmes;
const get = id => document.getElementById(id);
const mode = get("mode"), country = get("country"), activity = get("activity"), cutoff = get("cutoff");
const months = Array.from({length:12},(_,i) => new Intl.DateTimeFormat("fr",{month:"long",timeZone:"UTC"}).format(new Date(Date.UTC(2025,i,1))));
const shortMonths = ["janv.","févr.","mars","avr.","mai","juin","juil.","août","sept.","oct.","nov.","déc."];
const pct = new Intl.NumberFormat("fr-FR",{style:"percent",minimumFractionDigits:2,maximumFractionDigits:2,signDisplay:"exceptZero"});
const decimal = new Intl.NumberFormat("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2});
const colors = ["#f4a6df","#efb49d","#bba8ef"];
const dashes = [[],[8,4],[2,3]];
let plotted, csv;
function options(select,items,selected) {
  select.replaceChildren(...items.map(([value,label]) => new Option(label,value,false,String(value)===String(selected))));
}
options(country,Object.entries(data.countries),"FR");
options(activity,Object.entries(data.activities),"G47");
options(cutoff,months.slice(0,data.latest).map((month,i) => [i+1,month]),data.latest);
const keys = {vue:mode,pays:country,activite:activity,borne:cutoff};
function loadState() {
  const state = new URLSearchParams(location.hash.slice(1));
  const defaults = {vue:"profils",pays:"FR",activite:"G47",borne:String(data.latest)};
  for (const [key,select] of Object.entries(keys)) {
    const value = state.get(key);
    select.value = Array.from(select.options).some(option => option.value===value) ? value : defaults[key];
  }
  render();
}
function saveState() {
  const pairs = Object.entries(keys).filter(([key])=>key!=="borne" || mode.value==="2026").map(([key,select])=>[key,select.value]);
  const hash = "#"+new URLSearchParams(pairs).toString();
  if (location.hash===hash) render();
  else location.hash=hash;
}
function table(header,rows,target="output") {
  const buildRow = (values,heading) => {
    const tr = document.createElement("tr");
    values.forEach((value,i)=>{
      const cell = document.createElement(heading||i===0?"th":"td");
      if (heading||i===0) cell.scope=heading?"col":"row";
      cell.textContent=value;
      tr.append(cell);
    });
    return tr;
  };
  const table = document.createElement("table"), head = document.createElement("thead"), body = document.createElement("tbody");
  head.append(buildRow(header,true));
  for (const row of rows) body.append(buildRow(row,false));
  table.append(head,body);
  get(target).replaceChildren(table);
  if (target==="output") csv = [header,...rows].map(row=>row.join(";")).join("\n");
}
function setPlot(labels,lines,anchor) {
  plotted={labels,lines,anchor};
  get("legend").replaceChildren(...lines.map(({title},i) => {
    const li=document.createElement("li"), mark=document.createElement("span");
    mark.className="legend-line";
    mark.style.color=colors[i];
    if (i) mark.style.borderTopStyle=i===1?"dashed":"dotted";
    mark.setAttribute("aria-hidden","true");
    li.append(mark,document.createTextNode(title));
    return li;
  }));
  draw();
}
function draw() {
  if (!plotted) return;
  const canvas = get("plot"), {width,height} = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const ratio = window.devicePixelRatio || 1;
  canvas.width=Math.round(width*ratio); canvas.height=Math.round(height*ratio);
  const ctx=canvas.getContext("2d");
  ctx.scale(ratio,ratio);
  const {labels,lines,anchor}=plotted;
  const values=lines.flatMap(line=>line.values);
  const min=Math.min(anchor,...values), max=Math.max(anchor,...values);
  const pad=Math.max((max-min)*.1,1);
  const left=width<350?33:45, top=12, bottom=height-26, right=width-14;
  const y=value=>bottom-(value-min+pad)/(max-min+2*pad)*(bottom-top);
  const x=i=>left+(labels.length===1 ? (right-left)/2 : i/(labels.length-1)*(right-left));
  ctx.font="12px -apple-system, sans-serif";
  const printing=window.matchMedia("print").matches;
  const palette=printing?["#254dcc","#a24834","#333347"]:colors;
  ctx.fillStyle=printing?"#333347":"#d6cddb";
  ctx.textAlign="right";
  [min,anchor,max].filter((a,i,all)=>all.indexOf(a)===i).forEach(value=>{
    ctx.strokeStyle=value===anchor?"#a7a0ad":printing?"#ddd9e3":"#3c3842";
    ctx.beginPath();ctx.moveTo(left,y(value));ctx.lineTo(right,y(value));ctx.stroke();
    ctx.fillText(String(Math.round(value)),left-5,y(value)+4);
  });
  ctx.textAlign="center";
  labels.forEach((label,i)=>{ if (width>440 || i%2===0) ctx.fillText(shortMonths[i],x(i),height-7); });
  lines.forEach(({values:series},i)=>{
    ctx.strokeStyle=palette[i];ctx.fillStyle=palette[i];ctx.lineWidth=2.5;ctx.setLineDash(dashes[i]);
    ctx.beginPath();
    series.forEach((value,j)=>{ if(j)ctx.lineTo(x(j),y(value));else ctx.moveTo(x(j),y(value)); });
    ctx.stroke();
    series.forEach((value,j)=>{ ctx.beginPath();ctx.arc(x(j),y(value),2.5,0,Math.PI*2);ctx.fill(); });
  });
}
function renderProfiles() {
  const rows=data.profiles.filter(row=>row[0]===country.value && row[1]===activity.value);
  const extents=rows.map(row=>Math.max(...row[4])-Math.min(...row[4]));
  get("finding").textContent=`Amplitude du profil de ${decimal.format(extents[0])} points avant 2020, ${decimal.format(extents[1])} en 2020–2021, puis ${decimal.format(extents[2])} en 2022–2025. Moyenne de chaque année = 100.`;
  table(["Mois",...rows.map(row=>row[2])],months.map((name,i)=>[name,...rows.map(row=>decimal.format(row[4][i]))]));
  setPlot(months,rows.map(row=>({title:`${row[2]} · ${row[3]} ans`,values:row[4]})),100);
  get("data-source").innerHTML='<a href="https://doi.org/10.2908/sts_trtu_m">Eurostat STS_TRTU_M</a> · <a href="data/europe-profils-mensuels.csv" download>Profils mensuels (CSV)</a>';
}
function render2026() {
  const through=Number(cutoff.value);
  const rows=data.monthly.filter(row=>row[0]===country.value && row[2]===activity.value && row[3]<=through);
  const result=data.comparisons.find(row=>row[0]===country.value && row[2]===activity.value && row[3]===through);
  get("finding").textContent=`De janvier à ${months[through-1]} 2026, le volume moyen varie de ${pct.format(result[6])} par rapport aux mêmes mois de 2025. ${result[7]} mois sur ${through} sont en hausse sur un an.`;
  table(["Mois","2025 · indice brut","2026 · indice brut","Variation sur un an","Statuts 2025 / 2026"],
        rows.map(row=>[months[row[3]-1],decimal.format(row[4]),decimal.format(row[5]),pct.format(row[6]),`${row[7]||"—"} / ${row[8]||"—"}`]));
  setPlot(months.slice(0,through),[{title:"Variation sur un an (%)",values:rows.map(row=>row[6]*100)}],0);
  get("data-source").innerHTML='<a href="https://doi.org/10.2908/sts_trtu_m">Eurostat STS_TRTU_M</a> · <a href="data/europe-2026-mois.csv" download>Mois appariés (CSV)</a> · <a href="data/europe-2026-cumuls.csv" download>Fenêtres cumulées (CSV)</a>';
}
function compareCountries() {
  if (mode.value==="2026") {
    const through = Number(cutoff.value);
    const rows = data.comparisons.filter(row=>row[2]===activity.value && row[3]===through).sort((a,b)=>b[6]-a[6]);
    table(["Pays","Moyenne 2025","Moyenne 2026","Variation","Mois en hausse"],
      rows.map(row=>[row[1],decimal.format(row[4]),decimal.format(row[5]),pct.format(row[6]),`${row[7]}/${through}`]),"countries");
  } else {
    const amplitude = values=>decimal.format(Math.max(...values)-Math.min(...values));
    table(["Pays","Amplitude 2015–2019","Amplitude 2020–2021","Amplitude 2022–2025"],
      Object.entries(data.countries).map(([key,label])=>[
        label,...data.profiles.filter(row=>row[0]===key && row[1]===activity.value).map(row=>amplitude(row[4]))
      ]),"countries");
  }
}
function renderCalendar() {
  const rows=data.calendarSensitivity.filter(row=>row[2]===activity.value && row[3]===Number(cutoff.value));
  table(["Pays","Brut","Corrigé des jours ouvrables","Écart (points)"],rows.map(row=>[
    row[1],pct.format(row[4]),row[5]===null?"Indisponible":pct.format(row[5]),
    row[6]===null?"—":decimal.format(row[6]*100)
  ]),"calendar-table");
}
function render() {
  for (const id of ["cutoff-wrap","calendar-wrap","flag-help"]) get(id).hidden=mode.value!=="2026";
  get("heading").textContent=`${data.countries[country.value]} · ${data.activities[activity.value]}`;
  if (mode.value==="2026") { render2026(); renderCalendar(); }
  else renderProfiles();
  compareCountries();
}
Object.values(keys).forEach(select=>select.addEventListener("change",saveState));
window.addEventListener("hashchange",loadState);
window.addEventListener("beforeprint",draw);
window.addEventListener("afterprint",draw);
new ResizeObserver(draw).observe(get("plot"));
get("copy").addEventListener("click",async()=>{
  try { await navigator.clipboard.writeText(csv);get("action").textContent="Tableau de la sélection copié."; }
  catch { get("action").textContent="La copie est indisponible. Le lien CSV est sous le tableau."; }
});
get("print").addEventListener("click",()=>window.print());
loadState();

const companyInteger = new Intl.NumberFormat("fr-FR");
get("company-rows")?.replaceChildren(...data.groupUpdates.map(([group,scope,prior,current,reported,comparable,method,...sources])=>{
  const tr=document.createElement("tr");
  const title=document.createElement("th");
  title.scope="row";title.textContent=`${group} · ${scope}`;tr.append(title);
  for(const value of [companyInteger.format(prior),companyInteger.format(current),pct.format(reported/100),pct.format(comparable/100)]) {
    const cell=document.createElement("td");cell.textContent=value;tr.append(cell);
  }
  const source=document.createElement("td");
  source.append(document.createTextNode(method+" "));
  sources.forEach((url,i)=>{
    const link=document.createElement("a");link.href=url;link.textContent=`Publication ${i+1}`;
    if(i) source.append(document.createTextNode(" · "));
    source.append(link);
  });
  tr.append(source);
  return tr;
}));

const tradeProduct = get("trade-point-product");
options(tradeProduct,Object.entries(window.productLabels).map(([code,label])=>[code,`${label}`]),"7113");
function renderTradePoint() {
  const rows=data.tradePoint.rows.filter(row=>row[2]===tradeProduct.value);
  const bound=rows[0][3];
  get("trade-point-scope").textContent=`Janvier–${months[bound-1]} en 2025 et 2026, soit ${bound} mois communs. Valeurs nominales déclarées à l’export vers le monde. Le point douanier suit sa propre disponibilité et ne mesure pas les volumes vendus au détail.`;
  table(["Déclarant","2025 (M€)","2026 (M€)","Variation"],rows.map(row=>[
    row[1],decimal.format(row[4]/1e6),decimal.format(row[5]/1e6),pct.format(row[6])]),"trade-point");
}
tradeProduct.addEventListener("change",renderTradePoint);
renderTradePoint();
