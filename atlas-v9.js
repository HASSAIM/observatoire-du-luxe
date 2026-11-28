"use strict";
const data = window.atlasData;
const ids = {vue:"view",activite:"activity",annee:"year",reference:"base",exclure:"exclude"};
const defaults = {vue:"europe",activite:"G47",annee:"2025",reference:"2019",exclure:"aucun"};
const get = id => document.getElementById(id);
const pct = new Intl.NumberFormat("fr-FR",{style:"percent",minimumFractionDigits:2,maximumFractionDigits:2});
const signed = new Intl.NumberFormat("fr-FR",{style:"percent",minimumFractionDigits:2,maximumFractionDigits:2,signDisplay:"exceptZero"});
const number = new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
const change = value => `${value>0 ? "+" : ""}${number.format(value*100)} pt`;
const selected = Object.keys(ids);
function stateFromHash() {
  const params = new URLSearchParams(location.hash.slice(1));
  return Object.fromEntries(selected.map(key => {
    const given = params.get(key);
    const allowed = Array.from(get(ids[key]).options).some(option => option.value === given);
    return [key,allowed ? given : defaults[key]];
  }));
}
function hashFromState(state) {
  const keys = state.vue === "marges" ? ["vue","exclure"] : ["vue","annee","activite","reference"];
  return "#" + new URLSearchParams(keys.map(key => [key,state[key]])).toString();
}
function updateFromControls() {
  const state = Object.fromEntries(selected.map(key => [key,get(ids[key]).value]));
  const hash = hashFromState(state);
  if (location.hash === hash) render(state);
  else location.hash = hash;
}
function row(parent, items, header) {
  const tr = document.createElement("tr");
  items.forEach((item,i) => {
    const cell = document.createElement(header || i === 0 ? "th" : "td");
    if (header || i === 0) cell.scope = header ? "col" : "row";
    cell.textContent = item;
    tr.append(cell);
  });
  parent.append(tr);
}
function table(columns, rows, target="atlas-table") {
  const root = document.createElement("table");
  const head = document.createElement("thead");
  const body = document.createElement("tbody");
  row(head,columns,true);
  rows.forEach(items => row(body,items,false));
  root.append(head,body);
  get(target).replaceChildren(root);
}
function bars(items) {
  const max = Math.max(.001,...items.map(([,value])=>Math.abs(value)));
  get("chart").innerHTML = items.map(([label,value,formatted]) => {
    const width = Math.abs(value)/max*49;
    const start = value < 0 ? 50-width : 50;
    return `<div class="atlas-bar"><span>${label}</span><span class="track" aria-hidden="true"><i class="origin"></i><i class="fill${value<0?" negative":""}" style="left:${start}%;width:${width}%"></i></span><strong>${formatted}</strong></div>`;
  }).join("");
}
function renderEurope(state) {
  const from2019 = state.reference === "2019";
  const metric = from2019 ? 8 : 7;
  const rows = data.markets.filter(row => row[2]===state.activite && row[3]===Number(state.annee)).sort((a,b)=>b[metric]-a[metric]);
  const first = rows[0];
  const last = rows.at(-1);
  get("view-title").textContent = `${data.categories[state.activite]} · ${state.annee}`;
  get("finding").textContent = `${first[1]} ${signed.format(first[metric])} · ${last[1]} ${signed.format(last[metric])}. Écart de ${number.format((first[metric]-last[metric])*100)} points, ${from2019 ? "par rapport à 2019" : "sur un an"}.`;
  bars(rows.map(row => [row[1],row[metric],signed.format(row[metric])]));
  table(["Pays","Niveau 2019","Niveau N−1","Niveau","Sur un an","Depuis 2019"],
    rows.map(row => [row[1],...row.slice(4,7).map(number.format),signed.format(row[7]),signed.format(row[8])]));
  get("study-source").innerHTML = '<a href="https://doi.org/10.2908/sts_trtu_m">Eurostat STS_TRTU_M</a> · <a href="data/etude-europe-ecarts.csv" download>Données détaillées (CSV)</a>';
}
function renderMargins(state) {
  const filter = state.exclure === "aucun" ? "Aucun" : state.exclure;
  const rows = data.panels.filter(row => row[0]===filter);
  const [a,b] = rows;
  const simple = b[6]-a[6];
  const weighted = b[7]-a[7];
  get("view-title").textContent = `Marge opérationnelle courante · ${filter==="Aucun"?"panel complet":"hors "+filter}`;
  get("finding").textContent = `De 2024 à 2025, variation de ${change(simple)} en moyenne simple et de ${change(weighted)} après pondération par les ventes. Panel : ${b[2]}.`;
  bars([["Moyenne simple",simple,change(simple)],["Pondérée",weighted,change(weighted)]]);
  table(["Année","Groupes","Ventes (M€)","Résultat (M€)","Moyenne simple","Pondérée"],
    rows.map(row => [row[1],row[3],number.format(row[4]),number.format(row[5]),pct.format(row[6]),pct.format(row[7])]));
  get("study-source").innerHTML = '<a href="index.html#finance">Périmètres et publications des groupes</a> · <a href="data/etude-panel-marges.csv" download>Scénarios du panel (CSV)</a>';
}
function render(state) {
  selected.forEach(key => { get(ids[key]).value = state[key]; });
  const finance = state.vue === "marges";
  ["activity","year","base"].forEach(name => { get(name+"-control").hidden = finance; });
  get("exclude-control").hidden = !finance;
  if (finance) renderMargins(state);
  else renderEurope(state);
}
selected.forEach(key => get(ids[key]).addEventListener("change",updateFromControls));
window.addEventListener("hashchange",() => render(stateFromHash()));
get("copy").addEventListener("click", async () => {
  const link = location.href.split("#")[0] + hashFromState(stateFromHash());
  try {
    await navigator.clipboard.writeText(link);
    get("action").textContent = "Lien local de cette vue copié.";
  } catch {
    get("action").textContent = "La copie est indisponible. Utilise l’adresse affichée dans la barre du navigateur.";
  }
});
get("print").addEventListener("click",() => window.print());
render(stateFromHash());

table(["Groupe","Effet marge","Effet poids","Contribution totale"],
  data.changes.map(row => [row[0],...row.slice(5).map(change)]), "decomposition");
