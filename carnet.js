"use strict";
(() => {
  const storage=window.orvanceCarnet;
  const byId=id=>document.getElementById(id);
  const text=(tag,value)=>{
    const node=document.createElement(tag);
    if(value!==undefined)node.textContent=value;
    return node;
  };
  const link=(label,url)=>{
    const a=text("a",label);
    a.href=url;
    return a;
  };
  const status=byId("carnet-status"), list=byId("carnet-list");
  const query=byId("carnet-search"), starred=byId("carnet-stars"), sort=byId("carnet-sort");
  const version=byId("carnet-version"), undo=byId("carnet-undo");
  const number=new Intl.NumberFormat("fr-FR",{maximumFractionDigits:2});
  const date=new Intl.DateTimeFormat("fr-FR",{dateStyle:"medium"});
  let removed=null;
  function tryAction(action){
    try{action();}
    catch(error){status.textContent=error.message||"Impossible d’accéder au carnet.";}
  }
  function displayResult(entry){
    const details=text("details");
    details.append(text("summary","Lire la réponse enregistrée"));
    const highlights=text("ul");
    entry.highlights.forEach(item=>highlights.append(text("li",item)));
    details.append(highlights);
    entry.blocks.forEach(block=>{
      details.append(text("h3",block.title),text("p",block.unit));
      if(block.rows.length){
        const wrap=text("div");
        wrap.className="table-wrap";
        wrap.tabIndex=0;
        const table=text("table"),head=text("thead"),body=text("tbody"),heading=text("tr");
        block.columns.forEach(col=>{const th=text("th",col);th.scope="col";heading.append(th);});
        head.append(heading);
        for(const values of block.rows){
          const row=text("tr");
          values.forEach((value,index)=>{
            const cell=text(index?"td":"th",typeof value==="number"?number.format(value):value);
            if(!index)cell.scope="row";
            row.append(cell);
          });
          body.append(row);
        }
        table.append(head,body);
        wrap.append(table);
        details.append(wrap);
      }
      const links=text("ul");
      block.sources.forEach((url,index)=>{const item=text("li");item.append(link("Source "+(index+1),url));links.append(item);});
      details.append(links);
    });
    if(entry.limits.length){
      const limits=text("ul");
      entry.limits.forEach(item=>limits.append(text("li",item)));
      details.append(text("h3","Limites"),limits);
    }
    return details;
  }
  function update(entry,change){
    const entries=storage.read();
    if(!entries.some(item=>item.id===entry.id))throw Error("Analyse introuvable dans ce carnet.");
    storage.write(entries.map(item=>item.id===entry.id?{...item,...change}:item));
  }
  function button(label,action){
    const btn=text("button",label);
    btn.type="button";
    btn.addEventListener("click",()=>tryAction(action));
    return btn;
  }
  function downloadEntries(entries,name){
    const blob=new Blob([JSON.stringify({format:"orvance-carnet-1",entries},null,2)],{type:"application/json"});
    const url=URL.createObjectURL(blob);
    const download=link("",url);
    download.download=name;
    download.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  }
  function card(entry){
    const article=text("article");
    article.className="panel carnet-card";
    article.append(text("h2",entry.title),text("p","Enregistré le "+date.format(new Date(entry.savedAt))+" · version "+entry.version.slice(0,12)));
    article.append(link("Relancer dans AVA",entry.permalink)," · ");
    const mark=button("Favori",()=>{
      update(entry,{star:!entry.star});
      entry.star=!entry.star;
      if(starred.checked)render();
      else mark.setAttribute("aria-pressed",String(entry.star));
    });
    mark.setAttribute("aria-pressed",String(entry.star));
    const remove=button("Retirer",()=>{
      storage.write(storage.read().filter(item=>item.id!==entry.id));
      removed=entry;
      undo.hidden=false;
      render();
      undo.focus();
    });
    const editor=text("details");
    editor.append(text("summary","Titre et note"));
    const title=text("input"); title.value=entry.title; title.maxLength=120;
    const note=text("textarea"); note.value=entry.note; note.maxLength=1600; note.rows=3;
    const titleLabel=text("label","Titre "), noteLabel=text("label","Note personnelle ");
    titleLabel.append(title);noteLabel.append(note);
    const save=button("Enregistrer le titre et la note",()=>{
      update(entry,{title:title.value.trim()||entry.title,note:note.value});
      article.querySelector("h2").textContent=title.value.trim()||entry.title;
      entry.title=article.querySelector("h2").textContent;
      status.textContent="Titre et note enregistrés.";
    });
    editor.append(titleLabel,noteLabel,save);
    const archive=button("Exporter cette analyse",()=>downloadEntries([entry],"orvance-analyse-"+entry.version.slice(0,12)+".json"));
    article.append(mark,remove,archive,editor,displayResult(entry));
    return article;
  }
  const normalize=s=>s.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
  function render(){
    const entries=storage.read();
    const selected=version.value;
    version.replaceChildren(new Option("Toutes les versions",""));
    for(const key of [...new Set(entries.map(item=>item.version))])version.append(new Option(key.slice(0,12),key));
    version.value=[...version.options].some(option=>option.value===selected)?selected:"";
    const term=normalize(query.value.trim());
    const found=entries.filter(item=>(!starred.checked||item.star)&&(!version.value||item.version===version.value)&&
      normalize([item.title,item.question,item.note,...item.blocks.map(block=>block.title)].join(" ")).includes(term));
    if(sort.value==="title")found.sort((a,b)=>a.title.localeCompare(b.title,"fr"));
    else found.sort((a,b)=>b.savedAt.localeCompare(a.savedAt));
    list.replaceChildren(...found.map(card));
    status.textContent=entries.length?found.length+" analyse(s) affichée(s) sur "+entries.length+".":"Le carnet est vide. Enregistre une analyse depuis AVA.";
  }
  for(const field of [query,starred,sort,version])field.addEventListener("input",()=>tryAction(render));
  undo.addEventListener("click",()=>tryAction(()=>{
    if(!removed)return;
    storage.write([...storage.read(),removed]);
    removed=null;
    undo.hidden=true;
    render();
    query.focus();
  }));
  byId("carnet-export").addEventListener("click",()=>tryAction(()=>downloadEntries(storage.read(),"orvance-carnet.json")));
  byId("carnet-import").addEventListener("change",async event=>{
    const file=event.target.files[0];
    if(!file)return;
    try{
      if(file.size>3_000_000)throw Error("Le fichier dépasse 3 Mo.");
      const added=storage.merge(await file.text());
      render();
      status.textContent=added+" analyse(s) importée(s).";
    }catch(error){status.textContent=error.message;}
    finally{event.target.value="";}
  });
  window.addEventListener("storage",()=>tryAction(render));
  tryAction(render);
})();
