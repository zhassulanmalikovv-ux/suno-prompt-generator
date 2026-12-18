export default function ({data, parentElement, setTriggerValue}) {
  const key = "suno.studio.library.v1";
  const tr = (kk, ru, en) => ({kk,ru,en})[data.lang] || kk;
  const prior = parentElement.querySelector("section");
  const same = prior && data.item && prior.dataset.id === data.item.id;
  const buffered = same ? [...prior.querySelectorAll("textarea")].map(e=>e.value) : [];
  const root = document.createElement("section");
  root.dataset.id = data.item?.id || "";
  parentElement.querySelector("section")?.remove();
  parentElement.append(root);
  const add = (tag, text, parent = root, cls = "") => {
    const node = document.createElement(tag);
    node.textContent = text;
    node.className = cls;
    parent.append(node);
    return node;
  };
  const action = (label, fn, parent, style = "") => {
    const el = add("button", label, parent, style);
    el.type = "button";
    el.onclick = fn;
    return el;
  };
  const alert = add("small", "");
  alert.setAttribute("role", "status");
  let rows = [], enabled = true;
  const warn = () => alert.textContent = tr("Сақталмады. TXT жүктеңіз.", "Не сохранено. Скачайте TXT.", "Not saved. Download TXT.");
  try {
    enabled = localStorage.getItem(key+".off") !== "1";
    const list = JSON.parse(localStorage.getItem(key) || "[]");
    rows = list.filter(x => x && typeof x.style === "string" && typeof x.lyrics === "string").slice(0,60);
  } catch { warn(); enabled = false; }
  function persist() {
    try { localStorage.setItem(key, JSON.stringify(rows)); return true; }
    catch { warn(); return false; }
  }
  function save(item) {
    const next = [item, ...rows.filter(x => x.id !== item.id)];
    let recent = 0;
    rows = next.filter(x => x.star || ++recent <= 30);
    return persist();
  }
  let item = data.item;
  if (item) {
    const existing = rows.find(x => x.id === item.id);
    if (existing) item = existing;
    else if (!data.love && enabled && data.fresh) save(item);
  }
  function download(x) {
    const blob = new Blob(["\ufeffStyle of Music\n",x.style,"\n\nLyrics\n",x.lyrics,x.extra ? "\n\n"+x.extra : ""],{type:"text/plain;charset=utf-8"});
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "Suno-"+x.id+".txt";
    a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);
  }
  const bar = add("div","",root,"bar");
  const status = add("small","");
  const panel = add("div","");
  const editor = add("div","");
  function edit(x) {
    editor.replaceChildren();
    const row = add("div","",editor,"grid");
    const tools = add("div","",editor,"bar");
    const feedback = add("small","",editor);
    feedback.setAttribute("role","status");
    const inputs = {};
    for (const [field,label] of [["style","Style of Music"],["lyrics","Lyrics"]]) {
      const box = add("div","",row);
      const head = add("div","",box,"bar");
      const title = add("strong",label,head);
      const area = add("textarea","",box);
      area.setAttribute("aria-label",label);
      area.value = buffered[field === "style" ? 0 : 1] ?? x[field];
      inputs[field] = area;
      area.oninput = () => {
        title.textContent = label + " · " + area.value.length + (field==="style" ? " / 900" : "");
        feedback.textContent = "";
      };
      area.oninput();
      action(tr("Көшіру","Копировать","Copy"),async()=>{
        try { await navigator.clipboard.writeText(area.value); }
        catch { area.select(); if (!document.execCommand("copy")) { feedback.textContent=tr("Мәтінді көшіріңіз","Скопируйте выделенное","Copy the selection"); return; } }
        feedback.textContent=tr("Көшірілді","Скопировано","Copied");
      },head);
      action("↕",()=>area.classList.toggle("tall"),head).setAttribute("aria-label",tr("Кеңейту","Развернуть","Expand")+" "+label);
    }
    const draft = () => ({...x,style:inputs.style.value.trim(),lyrics:inputs.lyrics.value.trim()});
    action(tr("Нұсқаны сақтау","Сохранить версию","Save version"),()=>{
      const v = draft();
      if(!v.style || v.style.length>900 || v.lyrics.length>24000) {
        feedback.textContent=tr("Стиль 1–900, мәтін 24 000 таңбаға дейін","Стиль 1–900, текст до 24 000 знаков","Style 1–900, lyrics up to 24,000 characters");return;
      }
      if(save({...v,id:crypto.randomUUID(),time:Date.now(),star:false,provider:tr("Өңделген","Изменено","Edited")})) {
        feedback.textContent=tr("Тарихқа сақталды","Сохранено в историю","Saved in history");
        if(!data.item) list();
      }
    },tools,"accent");
    action("↓ TXT",()=>download(draft()),tools);
    if (data.love) {
      action(tr("Қайырманы өзгерту","Изменить припев","Change chorus"),()=>{
        const v = draft();
        if (!v.style || v.style.length>900 || v.lyrics.length>12000) {
          feedback.textContent=tr("Стиль 1–900, мәтін ≤ 12 000","Стиль 1–900, текст ≤ 12 000","Style 1–900, lyrics ≤ 12,000");return;
        }
        setTriggerValue("open",{chorus:true,style:v.style,lyrics:v.lyrics});
      },tools);
    }
    const changes = add("div","",editor,"bar");
    const request = add("input","",changes,"request");
    request.placeholder=tr("Қалай өзгертеміз?", "Что изменить?", "What should change?");
    request.setAttribute("aria-label",request.placeholder);
    request.maxLength=100;
    for (const text of [tr("Домбыра қос","Добавь домбру","Add dombra"),
                        tr("Темпті көтер","Ускорь темп","Raise tempo"),
                        tr("Қайырманы өзгерт","Измени припев","Rewrite chorus"),
                        tr("Мұңдырақ жаса","Сделай грустнее","Make it sadder")]) {
      action(text,()=>{request.value=text;request.focus();},changes);
    }
    action(tr("Студияға көшіру","В студию","Use in Studio"),()=>{
      const v=draft();
      if(v.lyrics.length>12000 || v.style.length>900){feedback.textContent=tr("Стиль ≤ 900, мәтін ≤ 12 000","Стиль ≤ 900, текст ≤ 12 000","Style ≤ 900, lyrics ≤ 12,000");return;}
      setTriggerValue("open",{style:v.style,lyrics:v.lyrics,change:request.value.trim()});
    },changes,"accent");
    const select = add("select","",tools);
    select.setAttribute("aria-label",tr("Музыка платформасы","Музыкальная платформа","Music platform"));
    for(const site of data.platforms) add("option",site.name,select).value=site.url;
    const go = add("a",tr("Ашу ↗","Открыть ↗","Open ↗"),tools);
    go.target="_blank"; go.rel="noopener noreferrer";
    go.href=select.value;
    select.onchange=()=>{go.href=select.value;};
    add("small",tr("Стиль мен мәтінді көшіріп, таңдаған сайтқа қойыңыз.",
                   "Скопируйте стиль и текст и вставьте на выбранном сайте.",
                   "Copy your style and lyrics, then paste them on the selected site."),editor);
    add("small",tr("Басқа бетке өтпес бұрын түзетулерді сақтаңыз.","Сохраните правки перед переходом.","Save edits before leaving."),editor);
  }
  function star(x,btn) {
    if(!x.star && rows.filter(r=>r.star).length>=30){alert.textContent=tr("30 таңдаулы сақталған","Сохранено 30 избранных","30 favorites saved");return;}
    x.star=!x.star;
    if(save(x))btn.textContent=x.star?"★":"☆";
    if(!data.item) list();
  }
  function favorite(x,parent) {
    const btn=action(x.star?"★":"☆",()=>star(x,btn),parent);
    btn.setAttribute("aria-label",tr("Таңдаулы","Избранное","Favorite"));
  }
  const compare = new Set();
  function list() {
    panel.replaceChildren();
    const visible = rows.filter(x=>!data.favorites || x.star);
    if(!visible.length) add("p",tr("Әзірге бос","Пока пусто","Nothing here yet"),panel);
    for(const x of visible) {
      const line=add("div","",panel,"bar entry");
      favorite(x,line);
      const info=add("div","",line,"info");
      add("strong",x.style.slice(0,78),info);
      if(x.extra){
        const detail=add("details","",info);
        add("summary","Love Story",detail);
        add("pre",x.extra,detail);
      }
      add("small",new Date(x.time).toLocaleString()+" · "+x.provider,info);
      action(tr("Өңдеу","Изменить","Edit"),()=>{edit(x);editor.scrollIntoView({block:"center"});},line);
      action("TXT",()=>download(x),line);
      action(compare.has(x.id)?"✓":tr("Салыстыру","Сравнить","Compare"),()=>{
        if(compare.has(x.id))compare.delete(x.id);
        else {if(compare.size>=2)compare.clear();compare.add(x.id);}
        list();
        editor.replaceChildren();
        if(compare.size===2) {
          const grid=add("div","",editor,"grid");
          for(const r of rows.filter(y=>compare.has(y.id)))add("pre",r.style+"\n\n"+r.lyrics,grid);
          editor.scrollIntoView({block:"start"});
        }
      },line);
      const del=action("×",()=>{
        if(del.dataset.ask!=="yes"){del.dataset.ask="yes";del.textContent=tr("Өшіру?","Удалить?","Delete?");return;}
        rows=rows.filter(y=>x.id!==y.id);compare.delete(x.id);persist();editor.replaceChildren();list();
      },line);
      del.setAttribute("aria-label",tr("Өшіру","Удалить","Delete"));
    }
  }
  if (item) {
    favorite(item,bar);
    add("strong",item.provider,bar);
    edit(item);
  } else {
    const label=add("label","",bar);
    const check=add("input","",label);check.type="checkbox";check.checked=enabled;
    label.append(tr(" Осы браузерде автосақтау"," Автосохранение в браузере"," Autosave in this browser"));
    check.onchange=()=>{try{localStorage.setItem(key+".off",check.checked?"0":"1");}catch{warn();}};
    list();
  }
  status.textContent=data.love ? tr("Тек «Сақтау» немесе ☆ бассаңыз, осы браузерге сақталады.","Сохранение в браузере только по кнопке сохранения или ☆.","Saved to this browser only with Save version or ☆.") : tr("Бұл браузерде 30 нұсқа және 30 таңдаулыға дейін сақталады.","В этом браузере хранится до 30 версий и 30 избранных.","This browser stores up to 30 recent versions and 30 favorites.");
}
