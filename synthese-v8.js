"use strict";
const { concentration, scopes, insee, lvmh } = window.synthese;
const get = id => document.getElementById(id);
const picks = ["country","product","year","panel"].map(get);
const [country,product,year,panel] = picks;
const pct = new Intl.NumberFormat("fr-FR",{style:"percent",minimumFractionDigits:2,maximumFractionDigits:2});
const decimal = new Intl.NumberFormat("fr-FR",{minimumFractionDigits:2,maximumFractionDigits:2});
const integer = new Intl.NumberFormat("fr-FR",{maximumFractionDigits:0});
const money = euros => decimal.format(euros/1e6);
function setOptions(element, entries, selected) {
  element.replaceChildren(...entries.map(([key,label]) => new Option(label,key,false,String(key)===String(selected))));
}
setOptions(country,Object.entries(scopes.reporters),"FR");
setOptions(product,Object.entries(scopes.products).map(([code,label]) => [code,`${code} · ${label}`]),"7113");
setOptions(year,[2021,2022,2023,2024,2025].map(value => [value,value]),2025);

function rowWithHeading(label, values) {
  const tr = document.createElement("tr");
  const title = document.createElement("th");
  title.scope = "row";
  title.textContent = label;
  tr.append(title);
  for (const text of values) {
    const td = document.createElement("td");
    td.textContent = text;
    tr.append(td);
  }
  return tr;
}

function render() {
  const geo = country.value;
  const code = product.value;
  const selectedYear = Number(year.value);
  const key = panel.value;
  const pairs = concentration.groups.filter(row => row.geo===geo && row.code===code && row.year===selectedYear);
  const row = pairs.find(item => item.panel===key);
  const [narrow,wide] = pairs;
  get("selection").textContent = `${scopes.reporters[geo]} · ${code} ${scopes.products[code]} · ${selectedYear} · ${row.count}/${row.expected} destinations publiées`;
  get("world").textContent = `${money(row.world)} M€`;
  get("coverage").textContent = pct.format(row.coverage);
  get("scope").textContent = `Le résidu représente ${pct.format(row.remainder)} du monde. Le pays déclarant est écarté de la liste des destinations attendues. Une ligne absente est laissée hors des parts observées.`;
  get("destinations").replaceChildren(...row.destinations.slice(0,4).map(([dest,value,share]) =>
    rowWithHeading(concentration.labels[dest],[money(value),pct.format(share)])));
  const history = concentration.groups.filter(item => item.geo===geo && item.code===code);
  get("history").replaceChildren(...history.filter(item => item.panel==="12").map(item => {
    const earlier = history.find(candidate => candidate.year===item.year && candidate.panel==="4");
    const top = item.destinations[0];
    return rowWithHeading(item.year,[pct.format(earlier.coverage),pct.format(item.coverage),
      top ? `${concentration.labels[top[0]]} · ${pct.format(top[2])}` : "Indisponible"]);
  }));
  get("bounds").textContent = `Indice HHI mondial encadré entre ${integer.format(Math.floor(row.lower))} et ${integer.format(Math.ceil(row.upper))} sur 10 000. La borne basse retient les seules parts observées. La borne haute concentre le résidu dans une destination extérieure unique. Ce sont des bornes, pas un HHI mesuré sur toutes les destinations.`;
  get("sensitivity").textContent = `Avec quatre destinations, les trois premières observées représentent ${pct.format(narrow.top3)} du monde. Avec le panel élargi, elles représentent ${pct.format(wide.top3)}. Les destinations hors panel peuvent modifier le classement mondial.`;
  get("compare-trade").textContent = `${money(row.world)} M€ · ${scopes.reporters[geo]} · HS ${code}`;
  const retail = insee[selectedYear]?.[11];
  get("compare-insee").textContent = retail === undefined ? "Année complète indisponible." : `Indice de décembre ${decimal.format(retail)} · France`;
  const division = lvmh.find(item => item[2].startsWith(String(selectedYear)));
  get("compare-lvmh").textContent = division ? `${integer.format(division[6])} M€ · marge ${pct.format(division[8])}` : "Année hors de la couverture du module financier.";
}
picks.forEach(element => element.addEventListener("change",render));
get("print").addEventListener("click",() => window.print());
render();
