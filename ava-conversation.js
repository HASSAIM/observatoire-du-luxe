"use strict";
(() => {
  const key="orvance.ava.thread.v1";
  let turns=[];
  try {
    const saved=JSON.parse(sessionStorage.getItem(key)||"[]");
    if(Array.isArray(saved))turns=saved.filter(t=>typeof t?.question==="string"&&typeof t.effective==="string"&&typeof t.answer==="string").slice(-8);
  } catch {}
  const history=document.getElementById("ava-thread");
  const clear=document.getElementById("ava-clear-thread");
  const exportThread=document.getElementById("ava-export-thread");
  const node=(tag,text)=>{
    const el=document.createElement(tag);el.textContent=text;return el;
  };
  function render(){
    history.replaceChildren(...turns.map(turn=>{
      const item=node("li","");
      item.append(node("strong","Toi"),node("p",turn.question),node("strong","AVA"),node("p",turn.answer));
      for(const source of Array.isArray(turn.links)?turn.links:[]){
        try{
          const url=new URL(source);
          if(url.protocol!=="https:")continue;
          const link=node("a",url.hostname.replace(/^www\./,""));
          link.href=url.href;
          item.append(link," ");
        }catch{}
      }
      return item;
    }));
    clear.hidden=!turns.length;
    exportThread.hidden=!turns.length;
    history.hidden=!turns.length;
  }
  exportThread.addEventListener("click",()=>{
    if(!turns.length)return;
    const blocks=turns.map((turn,index)=>{
      const sources=[...(Array.isArray(turn.links)?turn.links:[]),...(Array.isArray(turn.reportContext?.sources)?turn.reportContext.sources:[])];
      const links=[...new Set(sources.filter(url=>typeof url==="string"&&/^https:\/\//.test(url)))];
      return [
        "Échange "+(index+1),"Toi : "+turn.question,
        ...(turn.question!==turn.effective?["Question utilisée pour l’analyse : "+turn.effective]:[]),
        "AVA : "+turn.answer,
        ...(links.length?["Sources :",...links]:[])
      ].join("\n");
    });
    const text=["ORVANCE · Conversation AVA","Échanges conservés dans cet onglet.",...blocks].join("\n\n")+"\n";
    const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"}));
    const a=node("a","");
    a.href=url;
    a.download="orvance-conversation.txt";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  });
  clear.addEventListener("click",()=>{
    turns=[];
    try{sessionStorage.removeItem(key);}catch{}
    document.getElementById("query").value="";
    document.getElementById("ava-form").reset();
    document.getElementById("orvance-ai-report").replaceChildren();
    document.getElementById("ava-followup").hidden=true;
    document.getElementById("ava-share").hidden=true;
    window.dispatchEvent(new Event("ava-thread-clear"));
    render();
  });
  const clean=text=>text.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
  const names=["LVMH","Hermès","Kering","Richemont","Burberry","Swatch","Ferragamo","Brunello Cucinelli","Moncler Group","Prada Group","Gucci","Saint Laurent","Bottega Veneta","Miu Miu","Stone Island","Prada"];
  const named=text=>names.find(n=>clean(n)===clean(text.trim()));
  const entityPattern=new RegExp(names.join("|"),"giu");
  function resolve(question){
    const previous=turns.at(-1);
    const text=question.trim();
    if(!previous)return {question:text};
    const action=clean(text).replace(/[?.!]+$/,"").trim();
    if(/^(?:resume(?: le resultat)?|en bref|tes sources|sources|quelles sources|quelles limites|les limites|limites)$/.test(action)){
      if(/sources/.test(action)){
        const links=previous.reportContext?.sources||[];
        return {local:true,previous,answer:links.length?"Voici les sources de la dernière analyse.":"Aucun lien source enregistré pour cet échange.",links};
      }
      if(/limites/.test(action)){
        const limits=previous.reportContext?.limits;
        return {local:true,previous,answer:limits?.length?limits.join(" "):limits?"Aucune limite supplémentaire signalée par le calcul.":"Les limites n’ont pas été enregistrées pour cet échange."};
      }
      return {local:true,previous,answer:previous.reportContext?.brief||previous.answer};
    }
    const year=action.match(/^(?:et\s+)?(?:en|pour)\s+(20\d\d)$/);
    const range=action.match(/^(?:et\s+)?(?:de|entre)\s+(20\d\d)\s+(?:a|et|–|-)\s+(20\d\d)$/);
    if(year||range){
      const start=Number((year||range)[1]),end=Number(range?.[2]||start);
      if(end<start)return {clarification:"Indique la période dans l’ordre, par exemple « De 2022 à 2025 »."};
      const base=previous.effective.replace(/\b(?:de |entre )?20\d\d\s*(?:à|et|–|-)\s*20\d\d\b/giu,"")
        .replace(/\b(?:en |pour |depuis )?20\d\d\b/giu,"").replace(/\s{2,}/g," ").replace(/[ ?.]+$/u,"");
      const date=start===end?" en "+start:" de "+start+" à "+end;
      return {question:base+date+".",filters:{...previous.filters,start,end}};
    }
    const entity=text.match(/^et\s+(?:pour\s+)?(.+?)\s*[?.!]*$/iu);
    const requested=entity&&named(entity[1]);
    if(requested){
      const match=[...previous.effective.matchAll(entityPattern)];
      if(match.length===1)return {question:previous.effective.replace(entityPattern,requested),filters:previous.filters};
      return {clarification:"J’ai plusieurs entreprises dans la question précédente. Indique la mesure et l’entreprise que tu veux comparer."};
    }
    if(/^(?:pourquoi|comment|et|pareil|idem)\s*[?.!]*$/iu.test(text))
      return {clarification:"Précise ce que tu veux approfondir, par exemple « Et en 2025 ? » ou « Et Hermès ? »."};
    return {question:text};
  }
  function retain(question,effective,answer,filters,reportContext,links){
    turns=[...turns,{question,effective,answer,filters,reportContext,links}].slice(-8);
    try{sessionStorage.setItem(key,JSON.stringify(turns));}catch{}
    render();
  }
  window.avaConversation={resolve,retain};
  render();
})();
