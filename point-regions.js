"use strict";
(() => {
  const data=window.orvancePointRegions;
  const select=document.getElementById("region-company");
  const table=document.getElementById("region-rows");
  const scope=document.getElementById("region-scope");
  const official=document.getElementById("region-source");
  const number=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:3});
  const rate=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2,signDisplay:"exceptZero"});
  const parse=value=>Number(value.replace(",","."));
  function render(){
    const rows=data.filter(row=>row.entite===select.value);
    scope.textContent=rows[0].perimetre+" · janvier à septembre 2025 et 2026.";
    official.href=rows[0].source;
    table.replaceChildren(...rows.map(row=>{
      const tr=document.createElement("tr");
      [
        row.region, number.format(parse(row.ventes_2025_m_eur))+" M€",number.format(parse(row.ventes_2026_m_eur))+" M€",
        rate.format(parse(row.variation_publiee_pct))+" %",rate.format(parse(row.variation_changes_constants_pct))+" %"
      ].forEach((value,index)=>{
        const cell=document.createElement(index?"td":"th");
        if(!index)cell.scope="row";
        cell.textContent=value;tr.append(cell);
      });
      return tr;
    }));
  }
  select.addEventListener("change",render);
  render();
})();
