(() => {
  const byId = id => document.getElementById(id);
  const measure = byId("mesure");
  const first = byId("premiere");
  const second = byId("seconde");
  const filters = byId("filtres");
  const {ca, marge} = window.orvanceTrajectoires;
  const format = new Intl.NumberFormat("fr-FR", {maximumFractionDigits: 2});
  const names = rows => [...new Set(rows.map(row => row[0]))].sort((a, b) => a.localeCompare(b, "fr"));
  const modes = new Set(["ca", "indice", "marge"]);
  const colors = ["#9affeb", "#ffae91"];
  const query = new URLSearchParams(location.search);
  measure.value = modes.has(query.get("mesure")) ? query.get("mesure") : "indice";

  function populate(control, choices, preferred, fallback) {
    control.replaceChildren(...choices.map(choice => new Option(choice, choice)));
    control.value = choices.includes(preferred) ? preferred : fallback;
  }

  function chart(a, b, years, value, mode) {
    const hasSharedBase = mode !== "indice" || years.some(year => a.has(year) && b.has(year));
    byId("figure").hidden = !hasSharedBase;
    if (!hasSharedBase) return;
    const series = [a, b].map(rows => years.map(year => value(rows, year)));
    const values = series.flat().filter(Number.isFinite);
    const min = mode === "ca" ? 0 : Math.min(...values);
    const max = Math.max(...values);
    const x = index => 76 + index * 444 / Math.max(1, years.length - 1);
    const y = number => 170 - (number - min) * 132 / (max - min || 1);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 560 205");
    svg.setAttribute("aria-hidden", "true");
    svg.style.cssText = "width:100%;max-width:50rem;display:block";
    const draw = (tag, attrs, label = "") => {
      const node = document.createElementNS(svg.namespaceURI, tag);
      Object.entries(attrs).forEach(([key, val]) => node.setAttribute(key, val));
      node.textContent = label;
      svg.append(node);
    };
    const ticks = min === max ? [min] : [min, (min + max) / 2, max];
    ticks.forEach(tick => {
      draw("line", {x1:76, x2:520, y1:y(tick), y2:y(tick), stroke:"currentColor", opacity:".2"});
      draw("text", {x:68, y:y(tick) + 4, fill:"currentColor", "text-anchor":"end", "font-size":13},
        format.format(tick) + (mode === "marge" ? " %" : ""));
    });
    years.forEach((year, index) => {
      draw("line", {x1:x(index), x2:x(index), y1:30, y2:172, stroke:"currentColor", opacity:".2"});
      draw("text", {x:x(index), y:195, fill:"currentColor", "text-anchor":"middle", "font-size":15}, year);
    });
    series.forEach((line, index) => line.forEach((point, position) => {
      if (!Number.isFinite(point)) return;
      if (Number.isFinite(line[position - 1])) {
        draw("line", {x1:x(position - 1), y1:y(line[position - 1]), x2:x(position), y2:y(point),
          stroke:colors[index], "stroke-width":3, "stroke-dasharray":index ? "7 4" : "none"});
      }
      draw(index ? "rect" : "circle", index
        ? {x:x(position)-4, y:y(point)-4, width:8, height:8, fill:colors[index]}
        : {cx:x(position), cy:y(point), r:4, fill:colors[index]});
    }));
    byId("graphique").replaceChildren(svg);
    byId("legende").textContent = `● ${first.value} · ■ ${second.value}. Valeurs et sources dans le tableau.`;
  }

  function render() {
    const mode = measure.value;
    const rows = mode === "marge" ? marge : ca;
    const choices = names(rows);
    populate(first, choices, first.value || query.get("premiere"), "Gucci");
    const others = choices.filter(name => name !== first.value);
    populate(second, others, second.value || query.get("seconde"),
      others.includes("Bottega Veneta") ? "Bottega Veneta" : others[0]);
    const forBrand = name => new Map(rows.filter(row => row[0] === name).map(row => [row[1], row]));
    const a = forBrand(first.value);
    const b = forBrand(second.value);
    const years = [...new Set([...a.keys(), ...b.keys()])].sort((x, y) => x - y);
    const shared = years.filter(year => a.has(year) && b.has(year));
    const base = shared[0];
    const value = (series, year) => {
      if (!series.has(year)) return undefined;
      const amount = series.get(year)[2];
      if (mode !== "indice") return amount;
      return base !== undefined && year >= base ? amount / series.get(base)[2] * 100 : undefined;
    };
    const suffix = mode === "ca" ? " M€" : mode === "marge" ? " %" : "";
    byId("bilan").textContent = mode === "indice" && base === undefined
      ? "Aucune année commune pour établir la base 100."
      : `${shared.length} année(s) commune(s)${mode === "indice" ? ` · Base 100 en ${base}` : ""}.`;
    byId("nom-a").textContent = first.value;
    byId("nom-b").textContent = second.value;
    byId("csv").href = mode === "marge" ? "data/marques-marges.csv" : "data/marques-ventes.csv";
    byId("valeurs").replaceChildren(...years.map(year => {
      const tr = document.createElement("tr");
      const heading = document.createElement("th");
      heading.scope = "row";
      heading.textContent = year;
      tr.append(heading);
      [a, b].forEach(series => {
        const td = tr.insertCell();
        const amount = value(series, year);
        if (!Number.isFinite(amount)) {
          td.textContent = series.has(year) ? "Hors période de l’indice" : "Non disponible";
          return;
        }
        const link = document.createElement("a");
        link.href = series.get(year)[3];
        link.textContent = format.format(amount) + suffix;
        link.setAttribute("aria-label", `${link.textContent}, source ${series.get(year)[0]} ${year}`);
        td.append(link);
      });
      return tr;
    }));
    chart(a, b, years, value, mode);
    const params = new URLSearchParams(new FormData(filters));
    if (location.protocol !== "file:") history.replaceState(null, "", "?" + params);
  }
  filters.addEventListener("change", render);
  filters.addEventListener("submit", event => event.preventDefault());
  render();
})();
