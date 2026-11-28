"use strict";

const { groups, series, forecast, events, keringRestated, fh, international, divisions, eventStudies, semesters, burberry, finance, financePanel, contributions, comext, cucinelli, tradeComparison } = window.observatoire;
const get = id => document.getElementById(id);
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;
const pct = new Intl.NumberFormat("fr-FR", { style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2 });
const decimal = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const integer = new Intl.NumberFormat("fr-FR");
const names = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat("fr-FR", { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, i, 1)))
);
const category = get("category");
const selectedSeries = () => series.find(item => item.id === category.value);
const availableYears = item => Object.keys(item.monthly).map(Number);
const groupYears = [...new Set(groups.map(row => row[0]))];
const referenceNames = ["LVMH", "Kering", "Hermès"];
const cohort = "LVMH, Kering et Hermès";
const extendedNames = [...referenceNames, "Richemont"];
const historicNames = [...extendedNames, "Moncler"];
const money = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 3 });

function options(element, entries, selected) {
  element.replaceChildren(...entries.map(([value, label]) => new Option(label, value, false, value === selected)));
}

function renderBars(target, rows, format, marker) {
  const peak = Math.max(...rows.map(row => row.value));
  const scale = Math.max(peak, marker || 0, Number.EPSILON) * 1.06;
  get(target).innerHTML = rows.map(row => `<div class="bar-row">
    <span>${row.label}</span><div class="track" aria-hidden="true"><span class="bar${row.value === peak ? " peak" : ""}" style="width:${row.value / scale * 100}%"></span>
    ${marker ? `<span class="marker" style="left:${marker / scale * 100}%"></span>` : ""}</div>
    <span class="bar-value">${format(row.value)}</span></div>`).join("");
}

function monthlyStats(item, start, end, excludeDisruption = false) {
  const rows = availableYears(item).filter(year => year >= start && year <= end && (!excludeDisruption || (year !== 2020 && year !== 2021))).map(year => item.monthly[year]);
  if (!rows.length) return null;
  const calendar = names.map((label, index) => ({
    label, month: index + 1,
    value: mean(rows.map(row => row[index])),
    wins: rows.filter(row => row[index] === Math.max(...row)).length
  }));
  const ranked = [...calendar].sort((a, b) => b.value - a.value);
  ranked.forEach((row, i) => { row.rank = i + 1; });
  return { calendar, ranked, size: rows.length };
}

const start = get("start");
const end = get("end");
const categories = series.map(item => [item.id, item.title]);
options(category, categories, series[0].id);
get("headline-index").textContent = decimal.format(monthlyStats(series[0], 2022, 2025).calendar[11].value);

function renderYearOptions(from = 2022, to = 2025) {
  const years = availableYears(selectedSeries());
  const yearOptions = years.map(year => [year, year]);
  options(start, yearOptions, years.includes(from) ? from : years[0]);
  options(end, yearOptions, years.includes(to) ? to : years.at(-1));
}
renderYearOptions();
category.addEventListener("change", () => {
  renderYearOptions(+start.value, +end.value);
  renderMonths();
});
function renderMonths(event) {
  if (+start.value > +end.value) {
    if (event.target === start) end.value = start.value;
    else start.value = end.value;
  }
  const item = selectedSeries();
  const { calendar, ranked, size } = monthlyStats(item, +start.value, +end.value);
  const best = ranked[0];
  const text = `${best.label[0].toUpperCase() + best.label.slice(1)} arrive en tête à ${decimal.format(best.value)}. Premier sur ${best.wins} des ${size} années de la sélection.`;
  get("month-summary").textContent = text;
  renderBars("months", get("order").value === "rank" ? ranked : calendar, value => decimal.format(value), 100);
  get("coverage").textContent = `${item.count} observations entre ${item.first} et ${item.last}. Série ${item.id} (NAF ${item.naf}), actualisée le ${item.updated.split("-").reverse().join("/")} par l’Insee. ${availableYears(item).length} années complètes sont disponibles pour le classement.`;
  const stable = monthlyStats(item, +start.value, +end.value, true);
  const sensitivityRow = (label, profile) => profile
    ? [label, profile.size, profile.ranked[0].label, decimal.format(profile.calendar[11].value)]
    : [label, 0, "—", "—"];
  table("sensitivity", ["Sélection", "Années", "Mois en tête", "Indice de décembre"], [
    sensitivityRow("Toutes les années choisies", { calendar, ranked, size }),
    sensitivityRow("Hors 2020–2021", stable)
  ]);
  table("market-table", ["Catégorie", "Mois en tête", "Indice", "Années"], series.map(entry => {
    const other = monthlyStats(entry, +start.value, +end.value);
    return [entry.title, other.ranked[0].label, decimal.format(other.ranked[0].value), other.size];
  }));
}
[start, end, get("order")].forEach(element => element.addEventListener("change", renderMonths));
function selectionCsv() {
  const result = monthlyStats(selectedSeries(), +start.value, +end.value);
  const rows = get("order").value === "rank" ? result.ranked : result.calendar;
  const lines = rows.map(row => [selectedSeries().id, start.value, end.value, row.rank, row.month, row.label, row.value.toFixed(6).replace(".", ","), row.wins, result.size].join(";"));
  return ["idbank;debut;fin;rang;mois_numero;mois;indice_moyen;premieres_places;nombre_annees", ...lines].join("\n");
}
function showExportStatus(message) {
  const status = get("export-status");
  status.hidden = false;
  status.textContent = message;
}
get("monthly-download").addEventListener("click", () => {
  const file = new Blob(["\uFEFF", selectionCsv()], { type: "text/csv;charset=utf-8" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(file);
  link.download = `classement-${selectedSeries().id}-${start.value}-${end.value}.csv`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
  showExportStatus("Export préparé. Safari peut te demander d’autoriser le téléchargement.");
});
get("monthly-copy").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(selectionCsv());
    showExportStatus("Les données CSV de la sélection sont dans le presse-papiers.");
  } catch {
    showExportStatus("La copie est indisponible dans ce navigateur. Utilise « Exporter la sélection » ou le fichier CSV fourni dans Données.");
  }
});

const groupYear = get("group-year");
const group = get("group");
const unit = get("unit");
options(groupYear, groupYears.map(year => [year, year]), 2024);

function resetGroupOptions() {
  const available = groups.filter(row => row[0] === +groupYear.value).map(row => row[1]);
  const choices = available.map(name => [name, name]);
  if (available.length > 1) choices.unshift(["all", `Groupes disponibles (${available.length})`]);
  if (historicNames.every(name => available.includes(name))) choices.push(["historic", "Panel historique (5 groupes)"]);
  if (extendedNames.every(name => available.includes(name))) choices.push(["four", "Panel à 4 groupes"]);
  if (referenceNames.every(name => available.includes(name))) choices.unshift(["reference", cohort]);
  options(group, choices, choices.some(([value]) => value === "reference") ? "reference" : choices[0][0]);
  renderGroups();
}

function renderGroups() {
  const panels = { reference: referenceNames, four: extendedNames, historic: historicNames };
  const names = panels[group.value] ?? [group.value];
  const selection = groups.filter(([year, name]) => year === +groupYear.value &&
    (group.value === "all" || names.includes(name)));

  unit.options[1].disabled = selection.length !== 1;
  if (unit.options[1].disabled) unit.value = "share";
  const shares = unit.value === "share";
  const values = Array.from({ length: 4 }, (_, i) =>
    mean(selection.map(([, , values]) => shares ? values[i] / values.reduce((a, b) => a + b, 0) : values[i]))
  );
  const peak = values.indexOf(Math.max(...values));
  const formatted = shares ? pct.format(values[peak]) : `${money.format(values[peak])} M€`;
  get("group-summary").textContent = `T${peak + 1} est le plus élevé à ${formatted}. ${selection.length > 1 ? "Moyenne à poids égal." : selection[0][4] + "."}`;
  renderBars("quarters", values.map((value, i) => ({ label: `T${i + 1}`, value })),
    shares ? value => pct.format(value) : value => money.format(value), shares ? .25 : null);
  get("group-table").innerHTML = `<div class="table-wrap" tabindex="0" aria-label="Ventes trimestrielles par groupe"><table>
  <thead><tr><th scope="col">Ventes (M€)</th><th scope="col">T1</th><th scope="col">T2</th><th scope="col">T3</th><th scope="col">T4</th><th scope="col">Total</th></tr></thead><tbody>
  ${selection.map(([, name, values, total, scope, ...sources]) => `<tr><th scope="row" title="${scope}">${name} ${sources.map((url, i) => `<a href="${url}" aria-label="Source ${i + 1} pour ${name}">[${i + 1}]</a>`).join(" ")}</th>${[...values, total].map(value => `<td>${money.format(value)}</td>`).join("")}</tr>`).join("")}
  </tbody></table></div>`;
}
groupYear.addEventListener("change", resetGroupOptions);
[group, unit].forEach(element => element.addEventListener("change", renderGroups));
function table(id, headers, rows) {
  get(id).innerHTML = `<div class="table-wrap" tabindex="0" role="region" aria-label="${headers[0]}"><table>
  <thead><tr>${headers.map(value => `<th scope="col">${value}</th>`).join("")}</tr></thead>
  <tbody>${rows.map(([label, ...cells]) => `<tr><th scope="row">${label}</th>${cells.map(value => `<td>${value}</td>`).join("")}</tr>`).join("")}</tbody>
  </table></div>`;
}

table("group-history", ["Année civile", "Panel constant", "T1", "T2", "T3", "T4"], groupYears.map(year => {
  const rows = groups.filter(row => row[0] === year && referenceNames.includes(row[1]));
  return [year, cohort, ...[0, 1, 2, 3].map(i => pct.format(mean(rows.map(([, , q]) => q[i] / q.reduce((a, b) => a + b, 0)))))];
}));
const kering2025 = groups.find(([year, name]) => year === 2025 && name === "Kering")[3];
const change = pct.format(kering2025 / keringRestated.total - 1);
get("kering-comparison").innerHTML = `Kering hors Beauté passe de ${integer.format(keringRestated.total)} M€ en 2024 retraité à ${integer.format(kering2025)} M€ en 2025, soit ${change} en données publiées. <a href="${keringRestated.source}">Document financier Kering</a>`;

function renderForecast() {
  const selected = get("forecast-year").value;
  table("forecast-table", ["Catégorie", "Mois", "Même mois N−1", "N−1 ajusté", "Ajusté avec retard"], forecast
    .filter(row => String(row[1]) === selected)
    .map(([id, , size, basic, adjusted, delayed]) => [
      series.find(item => item.id === id).title, size, decimal.format(basic), decimal.format(adjusted),
      decimal.format(delayed)
    ]));
}
get("forecast-year").addEventListener("change", renderForecast);

table("swatch-table", ["Année", "S1 (M CHF)", "S2 (M CHF)", "Exercice (M CHF)", "Part S2", "Publications"], semesters.map(
  ([year, , first, total, , scope, firstSource, totalSource]) => [
    year, money.format(first), money.format(total-first), money.format(total), pct.format((total-first)/total),
    `<a href="${firstSource}" aria-label="Premier semestre Swatch ${year}">S1</a> · <a href="${totalSource}" aria-label="Exercice Swatch ${year}">Année</a><br><small>${scope}</small>`
  ]));

table("burberry-table", ["Clôture de l’exercice", "T1", "T2", "T3", "T4", "Total", "Part du T3"], burberry.retail.map(
  ([closing, quarters, total]) => [
    closing.split("-").reverse().join("/"), ...quarters.map(money.format), money.format(total), pct.format(quarters[2] / total)
  ]));
get("burberry-sources").innerHTML = ["T1", "Semestre", "T3", "Total annuel"].map((label, index) =>
  `<a href="${burberry.sources[index]}">${label} Burberry</a>`).join(" · ");

const divisionYear = get("division-year");
const divisionName = get("division-name");
const divisionYears = [...new Set(divisions.map(row => row[0]))];
const divisionNames = [...new Set(divisions.map(row => row[2]))];
options(divisionYear, divisionYears.map(year => [year, year]), divisionYears.at(-1));
options(divisionName, divisionNames.map(name => [name, name]), "Montres et joaillerie");
function renderDivisions() {
  const rows = divisions.filter(([year]) => year === +divisionYear.value);
  const [, , name, values, total, source] = rows.find(row => row[2] === divisionName.value);
  const percent = quarters => quarters.map(value => value / quarters.reduce((sum, item) => sum + item, 0));
  const parts = percent(values);
  get("division-summary").textContent = `${name} · ${money.format(total)} M€ sur l’année publiée. T4 à ${pct.format(parts[3])}.`;
  renderBars("division-bars", parts.map((value, i) => ({ label: `T${i + 1}`, value })), pct.format, .25);
  table("division-table", ["Division", "T1", "T2", "T3", "T4", "Source"], rows.map(([, , label, quarters]) => [
    label, ...percent(quarters).map(value => pct.format(value)), `<a href="${source}">LVMH</a>`
  ]));
}
[divisionYear, divisionName].forEach(element => element.addEventListener("change", renderDivisions));

const financeGroup = get("finance-group");
const financeSegment = get("finance-segment");
const financeGroups = [...new Set(finance.map(row => row[0]))];
options(financeGroup, financeGroups.map(name => [name, name]), "LVMH");
const signed = new Intl.NumberFormat("fr-FR", {
  style: "percent", minimumFractionDigits: 2, maximumFractionDigits: 2, signDisplay: "exceptZero"
});
const optionalPercent = rate => rate === null ? "—" : signed.format(rate);
const marginDelta = rate => rate === null ? "—" : `${rate > 0 ? "+" : ""}${decimal.format(rate * 100)} pts`;

function setFinanceSegments() {
  const segments = [...new Set(finance.filter(row => row[0] === financeGroup.value).map(row => row[1]))];
  options(financeSegment, segments.map(segment => [segment, segment]), segments[0]);
  renderFinance();
}
function renderFinance() {
  const available = finance.filter(row => row[0] === financeGroup.value);
  const rows = available.filter(row => row[1] === financeSegment.value);
  const [group, segment, date, currency, metric, scope, revenue, , margin, growth] = rows.at(-1);
  get("finance-summary").textContent = `${group} · ${segment} · ${date.split("-").reverse().join("/")} · ${money.format(revenue)} ${currency}, marge de ${pct.format(margin)}${growth === null ? "" : `, ventes ${signed.format(growth)} sur un an`}. ${metric}. ${scope}`;
  table("finance-table", ["Clôture", `Ventes (${currency})`, `Résultat (${currency})`, "Marge", "Ventes sur un an", "Écart de marge", "Source"],
    rows.map(([, , closing, , , , sales, profit, rate, change, delta, source]) => [
      closing.split("-").reverse().join("/"), money.format(sales), money.format(profit), pct.format(rate),
      optionalPercent(change), marginDelta(delta), `<a href="${source}">Publication</a>`
    ]));
  const segments = available.filter(row => row[2] === date && row[1] !== "Groupe");
  get("finance-segments").hidden = !segments.length;
  if (segments.length) table("finance-segments", ["Division · " + date.slice(0, 4), "Ventes sur un an", "Marge", "Écart de marge"],
    segments.map(row => [row[1], optionalPercent(row[9]), pct.format(row[8]), marginDelta(row[10])]));
}
financeGroup.addEventListener("change", setFinanceSegments);
financeSegment.addEventListener("change", renderFinance);
table("finance-panel", ["Exercice", "Ventes du panel (M€)", "Marge équipondérée", "Marge pondérée par ventes"],
  financePanel.map(([closing, total, equal, weighted]) => [closing.slice(0, 4), money.format(total), pct.format(equal), pct.format(weighted)]));

const contributionYear = get("contribution-year");
function renderContributions() {
  table("contribution-table", ["Division", "Δ ventes (M€)", "Δ résultat (M€)", "Contribution aux ventes (pts)"],
    contributions.filter(row => row[1] === +contributionYear.value)
      .map(([, , label, sales, profit, rate]) => [label, money.format(sales), money.format(profit), marginDelta(rate)]));
}
contributionYear.addEventListener("change", renderContributions);
renderContributions();

const eventCategory = get("event-category");
const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
options(eventCategory, categories, series[0].id);
function renderEvents() {
  const item = series.find(entry => entry.id === eventCategory.value);
  const year = get("event-year").value;
  get("events").innerHTML = events.filter(([start]) => start.startsWith(year)).map(([start, end, title, place, type, url]) => {
    const from = Number(start.slice(5, 7));
    const to = Number(end.slice(5, 7));
    const months = names.slice(from - 1, to).map((month, i) => `${month} ${decimal.format(item.monthly[year][from - 1 + i])}`);
    return `<article><time datetime="${start}">${shortDate.format(new Date(start))}</time> au <time datetime="${end}">${shortDate.format(new Date(end))}</time><h3>${title}</h3><p>${place} · ${type}</p><p>Indice ${year} · ${months.join(" / ")}</p><a href="${url}">Source de l’événement</a></article>`;
  }).join("");
  const ref = get("event-reference").value;
  table("event-study", ["Événement et mois", "Indice observé", "Référence", "Écart (pts)", "Plage de référence"], eventStudies
    .filter(([start, , id, , period]) => start.startsWith(year) && id === item.id && period === ref)
    .map(([, title, , month, , , actual, average, gap, low, high]) => [
      `${title} · ${names[Number(month.slice(5)) - 1]}`, decimal.format(actual), decimal.format(average),
      `${gap > 0 ? "+" : ""}${decimal.format(gap)}`, `${decimal.format(low)}–${decimal.format(high)}`
    ]));
}
[eventCategory, get("event-year"), get("event-reference")].forEach(element => element.addEventListener("change", renderEvents));
get("series-links").innerHTML = `<ul>${series.map(item => `<li><a href="https://www.insee.fr/fr/statistiques/serie/${item.id}">Insee · ${item.title} (${item.id})</a> · <a href="data/insee-${item.id}.xml" download>SDMX archivé</a></li>`).join("")}</ul>`;

const fhFrequency = get("fh-frequency");
const fhPeriod = get("fh-period");
function setFhPeriods() {
  const keys = Object.keys(fh[fhFrequency.value]).reverse();
  options(fhPeriod, keys.map(key => [key, key]), keys[0]);
  renderFh();
}
function renderFh() {
  const values = fh[fhFrequency.value][fhPeriod.value];
  const rows = fh.markets.slice(1).map((label, index) => ({ label, value: values[index + 1] }))
    .sort((a, b) => b.value - a.value);
  get("fh-summary").textContent = `${money.format(values[0])} M CHF dans le monde. ${rows[0].label} en tête des dix destinations affichées.`;
  renderBars("fh-bars", rows, money.format);
}
fhFrequency.addEventListener("change", setFhPeriods);
fhPeriod.addEventListener("change", renderFh);

const intlRegion = get("intl-region");
const intlCategory = get("intl-category");
const intlWindow = get("intl-window");
const intlCountry = get("intl-country");
const intlLevelYear = get("intl-level-year");
const byRegion = () => international.filter(row => intlRegion.value === "EU"
  ? !["US", "JP"].includes(row.geo)
  : row.geo === intlRegion.value);
const byCategory = () => byRegion().filter(row => row.code === intlCategory.value);

function setIntlCategories() {
  const entries = [...new Map(byRegion().map(row => [row.code, row.label]))];
  options(intlCategory, entries, entries[0][0]);
  setIntlWindows();
}
function commonIntlYears() {
  const rows = byCategory();
  return Object.keys(rows[0].complete).map(Number).filter(year => rows.every(row => year in row.complete));
}
function setIntlWindows() {
  const years = commonIntlYears();
  const presets = [
    ["2022:2025", "2022–2025"], ["2015:2019", "2015–2019"],
    ["2020:2021", "2020–2021"], ["all-clean", "Toutes hors 2020–2021"], ["all", "Toutes les années communes"]
  ].filter(([value]) => {
    if (value.startsWith("all")) return true;
    const [start, end] = value.split(":").map(Number);
    return Array.from({ length: end-start+1 }, (_, index) => start + index).every(year => years.includes(year));
  });
  options(intlWindow, presets, presets[0][0]);
  const countries = byCategory().map(row => [row.geo, row.country]);
  options(intlCountry, countries, countries.find(([geo]) => geo === "FR")?.[0] ?? countries[0][0]);
  options(intlLevelYear, [...years].reverse().map(year => [year, year]), years.at(-1));
  renderInternational();
  renderInternationalLevels();
}
function renderInternationalLevels() {
  const year = +intlLevelYear.value;
  const rows = byCategory().map(row => {
    const value = row.annual[year];
    const previous = row.annual[year - 1];
    return { row, value, growth: previous === undefined ? null : value / previous - 1 };
  });
  table("intl-level-table", ["Marché", "Niveau annuel moyen", "Croissance sur un an"],
    rows.map(({ row, value, growth }) => [row.country, decimal.format(value), optionalPercent(growth)]));
  const changes = rows.map(row => row.growth).filter(value => value !== null).sort((a, b) => a - b);
  const center = changes.length % 2 ? changes[(changes.length-1)/2] : mean(changes.slice(changes.length/2-1, changes.length/2+1));
  get("intl-level-summary").textContent = changes.length > 1
    ? `Médiane des ${changes.length} marchés affichés à ${signed.format(center)}, de ${signed.format(changes[0])} à ${signed.format(changes.at(-1))}. Chaque pays pèse autant dans ce calcul.`
    : "";
}
function renderInternational() {
  const current = intlWindow.value;
  const [start, end] = current.split(":").map(Number);
  const years = commonIntlYears().filter(year => current === "all" ||
    (current === "all-clean" ? year !== 2020 && year !== 2021 : year >= start && year <= end));
  const profiles = byCategory().map(row => {
    const values = names.map((_, month) => mean(years.map(year => row.complete[year][month])));
    return { row, values, peak: values.indexOf(Math.max(...values)) };
  });
  get("intl-summary").textContent = `${profiles[0].row.measure}. ${years.length} années complètes communes dans la sélection, de ${years[0]} à ${years.at(-1)}.`;
  table("intl-table", ["Marché", "Mois en tête", "Indice au pic", "Décembre", "Dernier mois publié"],
    profiles.map(({ row, values, peak }) => [
      row.country, names[peak], decimal.format(values[peak]), decimal.format(values[11]), row.last
    ]));
  const selected = profiles.find(({ row }) => row.geo === intlCountry.value);
  renderBars("intl-bars", selected.values.map((value, i) => ({ label: names[i], value })), decimal.format, 100);
}
intlRegion.addEventListener("change", setIntlCategories);
intlCategory.addEventListener("change", setIntlWindows);
intlLevelYear.addEventListener("change", renderInternationalLevels);
[intlWindow, intlCountry].forEach(element => element.addEventListener("change", renderInternational));

const tradeControls = {
  product: get("trade-product"), reporter: get("trade-reporter"), partner: get("trade-partner"),
  flow: get("trade-flow"), year: get("trade-year")
};
const tradeOptions = {
  product: Object.entries(comext.products).map(([code, label]) => [code, `${code} · ${label}`]),
  reporter: Object.entries(comext.reporters), partner: Object.entries(comext.partners),
  flow: Object.entries(comext.flows), year: [2021,2022,2023,2024,2025].map(year => [year, year])
};
const tradeDefaults = { product: "7113", reporter: "FR", partner: "WORLD", flow: "2", year: 2025 };
for (const [name, element] of Object.entries(tradeControls)) {
  options(element, tradeOptions[name], tradeDefaults[name]);
  element.addEventListener("change", renderTrade);
}
function renderTrade() {
  const [geo, partner, product, flow, year] = ["reporter","partner","product","flow","year"].map(key => tradeControls[key].value);
  const key = [geo,partner,product,flow].join("|");
  const annual = comext.A[`${key}|${year}`];
  const prior = comext.A[`${key}|${Number(year)-1}`];
  const values = names.map((label, index) => {
    const period = `${year}-${String(index+1).padStart(2,"0")}`;
    return { label, value: comext.M[`${key}|${period}`] };
  });
  const available = values.filter(row => row.value !== undefined);
  const million = value => decimal.format(value/1e6);
  get("trade-summary").textContent = `${comext.reporters[geo]} · ${comext.flows[flow]} · ${year}. ${million(annual)} M€${prior > 0 ? ` (${signed.format(annual/prior-1)} sur un an)` : ""}.`;
  if (available.length) renderBars("trade-bars", available, million);
  else get("trade-bars").textContent = "Aucun mois publié dans la sélection.";
  table("trade-table", ["Mois", "Valeur (M€)"], values.map(row => [row.label, row.value === undefined ? "Indisponible" : million(row.value)]));
  get("trade-coverage").textContent = `${available.length} mois publiés sur 12. Le graphique montre les mois disponibles.`;
  table("trade-comparison", ["Déclarant", "Export. (M€)", "Import. (M€)", "Solde (M€)", "Croissance export.", "États-Unis", "Suisse", "Chine", "Hong Kong"],
    tradeComparison.filter(row => row[1] === product && row[2] === +year)
      .map(([reporter, , , exports, imports, balance, growth, ...shares]) => [
        comext.reporters[reporter], million(exports), million(imports), million(balance), optionalPercent(growth),
        ...shares.map(share => share === null ? "—" : pct.format(share))
      ]));

}
renderTrade();
table("cucinelli-table", ["Région","Ventes 2024 (M€)","Ventes 2025 (M€)","Variation","Part 2025"],
  cucinelli.regions.map(([name,prior,current]) => [
    name, money.format(prior), money.format(current), signed.format(current/prior-1), pct.format(current/cucinelli.totals[1])
  ]));

renderMonths();
resetGroupOptions();
setFinanceSegments();
renderDivisions();
renderForecast();
renderEvents();
setFhPeriods();
setIntlCategories();

const navigationMenus = [...document.querySelectorAll(".nav-menu")];
for (const menu of navigationMenus) {
  menu.addEventListener("toggle", () => {
    if (menu.open) navigationMenus.filter(other => other !== menu).forEach(other => { other.open = false; });
  });
  menu.addEventListener("click", event => {
    if (event.target.closest("a")) menu.open = false;
  });
  menu.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.open) {
      menu.open = false;
      menu.querySelector("summary").focus();
    }
  });
}
