"use strict";
(() => {
  const styles=`
    :root{color-scheme:light;background:#fff;color:#17141c;font:15px/1.5 system-ui,sans-serif}
    body{margin:0}
    main{max-width:52rem;margin:auto;padding:clamp(1rem,5vw,3rem)}
    h1{font-size:2rem;line-height:1.15;margin:.15rem 0 .75rem}
    h2,h3{line-height:1.25;margin:1.35rem 0 .4rem}
    p{margin:.45rem 0}
    .report-brand{font-size:.82rem;font-weight:800;letter-spacing:.14em;color:#56305f}
    .report-meta{font-size:.83rem;color:#3f3944;overflow-wrap:anywhere}
    .report-question{padding:.6rem .8rem;border-left:3px solid #794688;overflow-wrap:anywhere}
    .ava-coverage{border-block:1px solid #c8becb;padding:0 0 .65rem;margin:1rem 0}
    .table-wrap{overflow:auto;margin:1rem 0}
    table{width:100%;border-collapse:collapse;font-size:.85rem;font-variant-numeric:tabular-nums}
    th,td{padding:.4rem .5rem;text-align:left;vertical-align:top;border-bottom:1px solid #d3cbd5;overflow-wrap:anywhere}
    th{font-weight:650}
    thead th{border-bottom:2px solid #56305f}
    svg{display:block;width:100%;max-height:26rem;height:auto;border:1px solid #c8becb}
    svg text{fill:#242128}
    svg path,svg polyline{stroke-width:3}
    .ava-legend{display:flex;flex-wrap:wrap;gap:.2rem 1.4rem;padding-left:1.3rem}
    a{color:#58306e;overflow-wrap:anywhere}
    @page{size:A4;margin:16mm}
    @media print{
      :root{font-size:10pt}
      main{max-width:none;padding:0}
      h1,h2,h3,.report-meta{break-after:avoid}
      tr,svg{break-inside:avoid}
      thead{display:table-header-group}
      .table-wrap{overflow:visible}
    }
  `;
  const ink=["#813376","#215783","#9b411c","#65459b","#58621b","#21675c","#952c40","#564975"];
  const screen=["#f4a6df","#91c9ff","#ffb18b","#c9adff","#dbe187","#98ddd3","#fba9ac","#e8e0ff"];
  function text(doc,tag,value,className){
    const node=doc.createElement(tag);
    node.textContent=value;
    if(className)node.className=className;
    return node;
  }
  function snapshot(result,report,request,date){
    const doc=document.implementation.createHTMLDocument("Rapport AVA · ORVANCE");
    doc.documentElement.lang="fr";
    const charset=doc.createElement("meta");
    charset.setAttribute("charset","utf-8");
    const viewport=doc.createElement("meta");
    viewport.name="viewport";
    viewport.content="width=device-width, initial-scale=1";
    doc.head.prepend(charset,viewport);
    doc.head.append(text(doc,"style",styles));
    const main=doc.createElement("main");
    const timestamp=new Intl.DateTimeFormat("fr-FR",{dateStyle:"long",timeStyle:"short",timeZone:"Europe/Paris"}).format(date);
    main.append(
      text(doc,"p","ORVANCE · AVA","report-brand"),
      text(doc,"h1","Rapport d’analyse"),
      text(doc,"p",request.question,"report-question"),
      text(doc,"p","Analyse du "+timestamp+" (Paris)","report-meta")
    );
    if(report.version)main.append(text(doc,"p","Version des données "+report.version,"report-meta"));
    const copy=doc.importNode(result,true);
    copy.removeAttribute("id");
    copy.removeAttribute("aria-live");
    copy.removeAttribute("aria-busy");
    copy.querySelectorAll("button,.ava-report-actions,.ava-carnet-actions,.ava-chart-controls,.ava-plot-hit,[hidden]").forEach(node=>node.remove());
    copy.querySelectorAll("[tabindex],[aria-live]").forEach(node=>{
      node.removeAttribute("tabindex");
      node.removeAttribute("aria-live");
    });
    copy.querySelectorAll("svg").forEach(svg=>{
      svg.removeAttribute("aria-hidden");
      svg.setAttribute("role","img");
      if(!svg.hasAttribute("aria-label"))svg.setAttribute("aria-label",
        svg.closest("section")?.querySelector("h3")?.textContent+" · valeurs dans le tableau");
      svg.querySelectorAll("[stroke],[fill]").forEach(node=>{
        for(const attr of ["stroke","fill"]){
          const index=screen.indexOf(node.getAttribute(attr));
          if(index>=0)node.setAttribute(attr,ink[index]);
          if(node.getAttribute(attr)==="#ede5ef")node.setAttribute(attr,"#7a727e");
        }
      });
    });
    copy.querySelectorAll(".ava-legend li").forEach((node,index)=>{node.style.color=ink[index%ink.length];});
    main.append(copy);
    doc.body.append(main);
    return "<!doctype html>\n"+doc.documentElement.outerHTML;
  }
  window.avaRapport={
    attach(output,report,request){
      if(!report.blocks.length)return;
      const date=new Date();
      const actions=text(document,"div","","ava-report-actions");
      const preview=text(document,"button","Aperçu imprimable");
      const download=text(document,"button","Télécharger la fiche (HTML)");
      preview.type=download.type="button";
      actions.append(preview,download);
      output.firstElementChild.after(actions);
      const file=()=>new Blob([snapshot(output,report,request,date)],{type:"text/html;charset=utf-8"});
      preview.addEventListener("click",()=>{
        const url=URL.createObjectURL(file());
        window.open(url,"_blank","noopener");
        setTimeout(()=>URL.revokeObjectURL(url),60000);
      });
      download.addEventListener("click",()=>{
        const url=URL.createObjectURL(file());
        const a=document.createElement("a");
        a.href=url;
        a.download="orvance-rapport-"+(report.version?.slice(0,12)||"ava")+".html";
        a.click();
        setTimeout(()=>URL.revokeObjectURL(url),1000);
      });
    }
  };
})();
