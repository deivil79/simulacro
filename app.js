const TOPICS={
  1:"Funcionamiento, mecanismos, limpieza y seguridad",
  2:"Categorías, semiautomáticas, repetición y prohibidas",
  3:"Circulación, revista y transferencias",
  4:"Documentación, licencias y solicitudes",
  5:"Régimen sancionador y retirada",
  6:"Reparación, prueba y depósito",
  7:"Colección, definiciones, historia y munición"
};
const STORAGE="simulacroDE.profile.v2", THEME="simulacroDE.theme", SESSION="simulacroDE.session.v2";
const app=document.getElementById("app"), toastEl=document.getElementById("toast");
let bank=[],meta={},profile=loadProfile(),session=null,timerHandle=null,deferredInstall=null,browserPage=0;
const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>[...r.querySelectorAll(s)];
const shuffle=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
const esc=s=>String(s??"").replace(/[&<>"']/g,m=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#039;"}[m]));
function loadProfile(){try{return JSON.parse(localStorage.getItem(STORAGE))||{v:2,answered:{},exams:[],favorites:[]}}catch{return{v:2,answered:{},exams:[],favorites:[]}}}
function saveProfile(){localStorage.setItem(STORAGE,JSON.stringify(profile))}
function saveSession(){session?localStorage.setItem(SESSION,JSON.stringify(session)):localStorage.removeItem(SESSION)}
function getSavedSession(){try{return JSON.parse(localStorage.getItem(SESSION))}catch{return null}}
function toast(msg){toastEl.textContent=msg;toastEl.classList.add("show");setTimeout(()=>toastEl.classList.remove("show"),1800)}
function setTheme(t){document.documentElement.dataset.theme=t;localStorage.setItem(THEME,t);$("#themeBtn").textContent=t==="dark"?"☀️":"🌙"}
function initTheme(){const saved=localStorage.getItem(THEME), t=saved||(matchMedia("(prefers-color-scheme:dark)").matches?"dark":"light");setTheme(t)}
function qById(id){return bank.find(q=>q.id===id)}
function markFavorite(id){const s=new Set(profile.favorites||[]);s.has(id)?s.delete(id):s.add(id);profile.favorites=[...s];saveProfile()}
function topicStats(){
  const out={};for(let t=1;t<=7;t++)out[t]={c:0,w:0};
  for(const [id,v] of Object.entries(profile.answered||{})){const q=qById(Number(id));if(q){out[q.topic].c+=v.correct||0;out[q.topic].w+=v.wrong||0}}
  return out;
}
function answeredTotals(){let c=0,w=0;for(const v of Object.values(profile.answered||{})){c+=v.correct||0;w+=v.wrong||0}return{c,w,total:c+w}}
function recordAnswer(qid,ok){const x=profile.answered[qid]||{correct:0,wrong:0};ok?x.correct++:x.wrong++;x.last=Date.now();profile.answered[qid]=x}
function examQuotas(n=20){
  const counts={};bank.forEach(q=>counts[q.topic]=(counts[q.topic]||0)+1);
  const raw=Object.entries(counts).map(([t,c])=>({t:+t,raw:c/bank.length*n,base:Math.floor(c/bank.length*n)}));
  let used=raw.reduce((a,x)=>a+x.base,0);raw.sort((a,b)=>(b.raw-b.base)-(a.raw-a.base));
  for(let i=0;i<n-used;i++)raw[i].base++;
  return Object.fromEntries(raw.map(x=>[x.t,x.base]));
}
function makeExam(strategy="proportional"){
  let picked=[];
  if(strategy==="random")picked=shuffle(bank).slice(0,20);
  else{
    const quotas=examQuotas(20);
    for(let t=1;t<=7;t++)picked.push(...shuffle(bank.filter(q=>q.topic===t)).slice(0,quotas[t]||0));
    picked=shuffle(picked);
  }
  session={kind:"exam",strategy,qids:picked.map(q=>q.id),answers:{},index:0,startedAt:Date.now(),duration:20*60,submitted:false};
  saveSession();renderExam();
}
function makeStudy(topic,count=20,source="topic"){
  let pool;
  if(source==="errors"){
    pool=bank.filter(q=>(profile.answered[q.id]?.wrong||0)>0).sort((a,b)=>(profile.answered[b.id]?.wrong||0)-(profile.answered[a.id]?.wrong||0));
  }else if(source==="favorites"){
    const fav=new Set(profile.favorites||[]);pool=bank.filter(q=>fav.has(q.id));
  }else pool=bank.filter(q=>q.topic===topic);
  if(count!=="all")pool=shuffle(pool).slice(0,Math.min(Number(count),pool.length));
  session={kind:"study",source,topic,qids:pool.map(q=>q.id),answers:{},checked:{},index:0,startedAt:Date.now()};
  saveSession();renderStudy();
}
function headerActions(){
  $("#homeBtn").onclick=()=>{clearInterval(timerHandle);renderHome()};
  $("#themeBtn").onclick=()=>setTheme(document.documentElement.dataset.theme==="dark"?"light":"dark");
}
function renderHome(){
  clearInterval(timerHandle);session=getSavedSession();
  const totals=answeredTotals(),exams=profile.exams||[],best=exams.length?Math.max(...exams.map(e=>e.score)):0,avg=exams.length?(exams.reduce((a,e)=>a+e.score,0)/exams.length).toFixed(1):"—";
  const pass=exams.length?Math.round(exams.filter(e=>e.score>=16).length/exams.length*100):0;
  const ts=topicStats();
  app.innerHTML=`
    <section class="card hero">
      <h1>Simulacro Licencia E · D</h1>
      <p>Entrenamiento móvil con el banco de preguntas publicado por la Guardia Civil y seguimiento local de tu progreso.</p>
      <div class="badges"><span class="badge">423 preguntas cargadas</span><span class="badge">20 preguntas · 20 min</span><span class="badge">Apto: 16/20</span></div>
      <div class="notice"><b>Nota sobre el banco:</b> la página oficial indica “400 preguntas”, pero los siete PDFs oficiales enlazados contienen actualmente 423 entradas. El simulador conserva esas 423 y enlaza siempre a la fuente oficial.</div>
      ${session&&session.qids?.length?'<div style="margin-top:12px"><button class="btn primary" id="continueBtn">▶ Continuar sesión guardada</button></div>':""}
    </section>
    <div class="grid">
      <button class="action" id="examBtn"><span class="emoji">⏱️</span><strong>Simulacro de examen</strong><small>20 preguntas, temporizador, navegación y corrección final.</small></button>
      <button class="action" id="studyBtn"><span class="emoji">📚</span><strong>Estudiar por tema</strong><small>Feedback inmediato y sesiones de 10, 20 o todas las preguntas.</small></button>
      <button class="action" id="errorsBtn"><span class="emoji">🎯</span><strong>Repasar fallos</strong><small>Prioriza las preguntas en las que has cometido errores.</small></button>
      <button class="action" id="bankBtn"><span class="emoji">🔎</span><strong>Banco completo</strong><small>Busca por palabras y filtra cualquiera de las 423 preguntas.</small></button>
    </div>
    <section class="section"><h2>Tu progreso en este dispositivo</h2>
      <div class="statsgrid">
        <div class="stat"><b>${exams.length}</b><span>simulacros</span></div>
        <div class="stat"><b>${avg}</b><span>media /20</span></div>
        <div class="stat"><b>${best||"—"}</b><span>mejor /20</span></div>
        <div class="stat"><b>${pass}%</b><span>aptos</span></div>
      </div>
      <div class="card" style="padding:14px;margin-top:10px">
        <div class="topicbars">${[1,2,3,4,5,6,7].map(t=>{const x=ts[t],n=x.c+x.w,p=n?Math.round(x.c/n*100):0;return '<div class="topicrow"><span>Tema '+t+'</span><div class="bar"><i style="width:'+p+'%"></i></div><b>'+p+'%</b></div>'}).join("")}</div>
      </div>
      <div class="toolbar" style="margin-top:10px">
        <button class="btn small" id="favBtn">★ Favoritas (${profile.favorites?.length||0})</button>
        <button class="btn small install" id="installBtn">⬇ Instalar app</button>
        <button class="btn small danger" id="resetStatsBtn">Borrar estadísticas</button>
      </div>
    </section>
    <div class="footer">Los datos de progreso se guardan únicamente en el almacenamiento local de tu navegador. No es una aplicación oficial ni sustituye la normativa vigente.</div>`;
  $("#examBtn").onclick=renderExamConfig;$("#studyBtn").onclick=renderStudyConfig;$("#bankBtn").onclick=()=>renderBank();
  $("#errorsBtn").onclick=()=>{const n=bank.filter(q=>(profile.answered[q.id]?.wrong||0)>0).length;n?makeStudy(null,"all","errors"):toast("Aún no tienes fallos registrados")};
  $("#favBtn").onclick=()=>{profile.favorites?.length?makeStudy(null,"all","favorites"):toast("Aún no has marcado favoritas")};
  $("#resetStatsBtn").onclick=()=>{if(confirm("¿Borrar todo tu progreso, fallos y favoritos en este dispositivo?")){profile={v:2,answered:{},exams:[],favorites:[]};saveProfile();renderHome()}};
  if($("#continueBtn"))$("#continueBtn").onclick=()=>session.kind==="exam"?renderExam():renderStudy();
  const install=$("#installBtn");if(deferredInstall)install.classList.add("show");install.onclick=async()=>{if(!deferredInstall)return;deferredInstall.prompt();await deferredInstall.userChoice;deferredInstall=null;install.classList.remove("show")};
}
function renderExamConfig(){
  app.innerHTML=`<section class="card config"><h2>Configurar simulacro</h2>
    <p style="color:var(--muted)">El BOE fija 20 preguntas y exige 16 aciertos. La web de Guardia Civil publica una distribución temática que actualmente suma 24, por lo que aquí puedes elegir un muestreo proporcional al banco o totalmente aleatorio.</p>
    <div class="field"><label>Estrategia de selección</label><select class="select" id="strategy">
      <option value="proportional">Proporcional al banco completo (recomendado)</option><option value="random">20 completamente aleatorias</option>
    </select></div>
    <div class="toolbar"><button class="btn" id="cancel">Cancelar</button><button class="btn primary" id="start">Empezar · 20 min</button></div></section>`;
  $("#cancel").onclick=renderHome;$("#start").onclick=()=>makeExam($("#strategy").value);
}
function renderStudyConfig(){
  app.innerHTML=`<section class="card config"><h2>Estudiar por tema</h2>
    <div class="field"><label>Tema</label><select class="select" id="topic">${Object.entries(TOPICS).map(([k,v])=>'<option value="'+k+'">Tema '+k+' · '+esc(v)+'</option>').join("")}</select></div>
    <div class="field"><label>Número de preguntas</label><select class="select" id="count"><option>10</option><option selected>20</option><option value="all">Todas las del tema</option></select></div>
    <div class="toolbar"><button class="btn" id="cancel">Cancelar</button><button class="btn primary" id="start">Empezar estudio</button></div></section>`;
  $("#cancel").onclick=renderHome;$("#start").onclick=()=>makeStudy(Number($("#topic").value),$("#count").value,"topic");
}
function examRemaining(){
  if(!session?.startedAt)return 0;
  return Math.max(0,session.duration-Math.floor((Date.now()-session.startedAt)/1000));
}
function renderExam(){
  clearInterval(timerHandle);
  if(!session||session.kind!=="exam"){renderHome();return}
  const qs=session.qids.map(qById).filter(Boolean);if(!qs.length){session=null;saveSession();renderHome();return}
  const idx=Math.min(session.index||0,qs.length-1),q=qs[idx],ans=session.answers[q.id];
  app.innerHTML=`<div class="examhead"><div class="progresswrap"><div class="progressmeta"><span>Pregunta ${idx+1} de ${qs.length}</span><span>${Object.keys(session.answers).length} respondidas</span></div><div class="progress"><i style="width:${(idx+1)/qs.length*100}%"></i></div></div><div class="timer" id="timer">20:00</div></div>
    <div class="qnav">${qs.map((x,i)=>'<button class="qdot '+(i===idx?'current ':'')+(session.answers[x.id]!==undefined?'done':'')+'" data-i="'+i+'">'+(i+1)+'</button>').join("")}</div>
    <section class="card questioncard"><div class="qmeta"><span>Tema ${q.topic}</span><button class="btn small" id="starBtn">${(profile.favorites||[]).includes(q.id)?"★":"☆"} Favorita</button></div>
      <h2 class="question">${esc(q.question)}</h2><div class="options">${q.options.map((o,i)=>'<label class="option"><input type="radio" name="ans" value="'+i+'" '+(ans===i?'checked':'')+'><span><b>'+String.fromCharCode(65+i)+')</b> '+esc(o)+'</span></label>').join("")}</div></section>
    <div class="navrow"><button class="btn" id="prev" ${idx===0?"disabled":""}>← Anterior</button><button class="btn primary" id="next">${idx===qs.length-1?"Revisar / entregar":"Siguiente →"}</button></div>
    <div class="toolbar" style="margin-top:12px"><button class="btn" id="saveExit">Guardar y salir</button><button class="btn danger" id="submitExam">Entregar ahora</button></div>`;
  $$('input[name="ans"]').forEach(r=>r.onchange=()=>{session.answers[q.id]=Number(r.value);saveSession();$$(".qdot")[idx].classList.add("done")});
  $$(".qdot").forEach(b=>b.onclick=()=>{session.index=Number(b.dataset.i);saveSession();renderExam()});
  $("#prev").onclick=()=>{session.index=Math.max(0,idx-1);saveSession();renderExam()};
  $("#next").onclick=()=>{if(idx<qs.length-1){session.index=idx+1;saveSession();renderExam()}else showExamReview()};
  $("#saveExit").onclick=renderHome;$("#submitExam").onclick=submitExam;$("#starBtn").onclick=()=>{markFavorite(q.id);renderExam()};
  updateTimer();timerHandle=setInterval(updateTimer,1000);
}
function updateTimer(){
  const el=$("#timer");if(!el)return;
  const r=examRemaining(),m=Math.floor(r/60),s=r%60;el.textContent=String(m).padStart(2,"0")+":"+String(s).padStart(2,"0");el.classList.toggle("warn",r<=300);
  if(r<=0){clearInterval(timerHandle);submitExam(true)}
}
function showExamReview(){
  const unanswered=session.qids.filter(id=>session.answers[id]===undefined).length;
  app.innerHTML=`<section class="card config"><h2>Revisión antes de entregar</h2><p>Has respondido <b>${session.qids.length-unanswered}/${session.qids.length}</b>. ${unanswered?'<span style="color:var(--warn)">Quedan '+unanswered+' sin responder.</span>':"Todas están respondidas."}</p>
  <div class="qnav">${session.qids.map((id,i)=>'<button class="qdot '+(session.answers[id]!==undefined?'done':'')+'" data-i="'+i+'">'+(i+1)+'</button>').join("")}</div>
  <div class="toolbar"><button class="btn" id="backExam">Volver al examen</button><button class="btn primary" id="deliver">Entregar</button></div></section>`;
  $$(".qdot").forEach(b=>b.onclick=()=>{session.index=Number(b.dataset.i);saveSession();renderExam()});$("#backExam").onclick=renderExam;$("#deliver").onclick=()=>submitExam(false);
}
function submitExam(auto=false){
  if(!session||session.kind!=="exam")return;clearInterval(timerHandle);
  if(!auto){const un=session.qids.filter(id=>session.answers[id]===undefined).length;if(un&& !confirm("Quedan "+un+" preguntas sin responder. ¿Entregar igualmente?"))return}
  const qs=session.qids.map(qById).filter(Boolean);let score=0;const by={};const missed=[];
  for(const q of qs){const a=session.answers[q.id],ok=a===q.correct;if(ok)score++;if(a!==undefined)recordAnswer(q.id,ok);by[q.topic]??={c:0,n:0};by[q.topic].n++;if(ok)by[q.topic].c++;if(!ok)missed.push({q,a})}
  profile.exams??=[];profile.exams.push({ts:Date.now(),score,total:qs.length,duration:Math.min(session.duration,Math.floor((Date.now()-session.startedAt)/1000)),strategy:session.strategy});profile.exams=profile.exams.slice(-100);saveProfile();
  session=null;saveSession();renderResults(score,qs.length,by,missed,auto);
}
function renderResults(score,total,by,missed,auto){
  const pass=score>=16;
  app.innerHTML=`<section class="card result"><div class="score ${pass?"pass":"fail"}">${score}/${total}</div><h2>${pass?"APTO":"NO APTO"}</h2><p>${auto?"Tiempo agotado. El examen se entregó automáticamente.":pass?"Has superado el umbral de 16 aciertos.":"Necesitas al menos 16 aciertos."}</p>
    <div class="breakdown">${Object.entries(by).sort().map(([t,x])=>'<div class="topicrow"><span>Tema '+t+'</span><div class="bar"><i style="width:'+(x.c/x.n*100)+'%"></i></div><b>'+x.c+'/'+x.n+'</b></div>').join("")}</div>
    <div class="toolbar" style="margin-top:14px"><button class="btn" id="homeRes">Inicio</button><button class="btn primary" id="again">Otro simulacro</button><button class="btn" id="reviewMistakes">Repasar estos fallos</button></div></section>
    <section class="missed"><h2>Corrección</h2>${missed.length?missed.map(x=>'<div class="reviewitem"><strong>Tema '+x.q.topic+' · '+esc(x.q.question)+'</strong>'+(x.a===undefined?'<span class="wrongtext">Sin responder</span>':'<span class="wrongtext">Tu respuesta: '+String.fromCharCode(65+x.a)+') '+esc(x.q.options[x.a])+'</span>')+'<br><span class="correcttext">Correcta: '+String.fromCharCode(65+x.q.correct)+') '+esc(x.q.options[x.q.correct])+'</span></div>').join(""):'<div class="card empty">¡20/20! No hay errores que revisar.</div>'}</section>`;
  $("#homeRes").onclick=renderHome;$("#again").onclick=renderExamConfig;$("#reviewMistakes").onclick=()=>missed.length?startSpecificStudy(missed.map(x=>x.q.id)):toast("No hay fallos");
}
function startSpecificStudy(ids){session={kind:"study",source:"specific",qids:ids,answers:{},checked:{},index:0,startedAt:Date.now()};saveSession();renderStudy()}
function renderStudy(){
  if(!session||session.kind!=="study"){renderHome();return}
  const qs=session.qids.map(qById).filter(Boolean);if(!qs.length){session=null;saveSession();app.innerHTML='<div class="card empty">No hay preguntas para esta sesión.</div><div class="toolbar"><button class="btn primary" id="back">Volver</button></div>';$("#back").onclick=renderHome;return}
  const idx=Math.min(session.index||0,qs.length-1),q=qs[idx],a=session.answers[q.id],checked=!!session.checked[q.id];
  app.innerHTML=`<div class="examhead"><div class="progresswrap"><div class="progressmeta"><span>Estudio · ${idx+1}/${qs.length}</span><span>Tema ${q.topic}</span></div><div class="progress"><i style="width:${(idx+1)/qs.length*100}%"></i></div></div></div>
  <section class="card questioncard"><div class="qmeta"><span>${esc(TOPICS[q.topic])}</span><button class="btn small" id="starBtn">${(profile.favorites||[]).includes(q.id)?"★":"☆"} Favorita</button></div><h2 class="question">${esc(q.question)}</h2>
    <div class="options">${q.options.map((o,i)=>'<label class="option '+(checked?(i===q.correct?"correct":(a===i?"wrong":"")):"")+'"><input type="radio" name="ans" value="'+i+'" '+(a===i?'checked':'')+' '+(checked?'disabled':'')+'><span><b>'+String.fromCharCode(65+i)+')</b> '+esc(o)+'</span></label>').join("")}</div>
    <div class="feedback ${checked?"show":""}">${checked?(a===q.correct?'<b class="correcttext">Correcto.</b>':'<b class="wrongtext">Incorrecto.</b> Correcta: <span class="correcttext">'+String.fromCharCode(65+q.correct)+') '+esc(q.options[q.correct])+'</span>'):"Selecciona una respuesta y pulsa Comprobar."}</div>
  </section>
  <div class="navrow"><button class="btn" id="exitStudy">Guardar y salir</button><button class="btn primary" id="checkNext">${checked?(idx===qs.length-1?"Finalizar":"Siguiente →"):"Comprobar"}</button></div>`;
  if(!checked)$$('input[name="ans"]').forEach(r=>r.onchange=()=>{session.answers[q.id]=Number(r.value);saveSession()});
  $("#starBtn").onclick=()=>{markFavorite(q.id);renderStudy()};$("#exitStudy").onclick=renderHome;
  $("#checkNext").onclick=()=>{
    if(!checked){if(session.answers[q.id]===undefined){toast("Selecciona una respuesta");return}const ok=session.answers[q.id]===q.correct;recordAnswer(q.id,ok);saveProfile();session.checked[q.id]=true;saveSession();renderStudy()}
    else if(idx===qs.length-1){session=null;saveSession();toast("Sesión completada");renderHome()}else{session.index=idx+1;saveSession();renderStudy()}
  };
}
function renderBank(page=0){
  browserPage=page;app.innerHTML=`<section class="card config"><h2>Banco completo</h2><div class="toolbar"><select class="select" id="bankTopic"><option value="0">Todos los temas</option>${Object.entries(TOPICS).map(([k,v])=>'<option value="'+k+'">Tema '+k+'</option>').join("")}</select><div class="grow"></div><button class="btn" id="homeBank">Inicio</button></div><input class="search" id="bankSearch" placeholder="Buscar: licencia E, guía de pertenencia, seguridad…"><div id="bankResults" style="margin-top:12px"></div></section>`;
  $("#homeBank").onclick=renderHome;$("#bankTopic").onchange=()=>{browserPage=0;drawBank()};$("#bankSearch").oninput=()=>{browserPage=0;drawBank()};drawBank();
}
function drawBank(){
  const host=$("#bankResults");if(!host)return;const t=Number($("#bankTopic").value),term=$("#bankSearch").value.trim().toLowerCase();
  let list=bank.filter(q=>(!t||q.topic===t)&&(!term||(q.question+" "+q.options.join(" ")).toLowerCase().includes(term)));
  const size=25,pages=Math.max(1,Math.ceil(list.length/size));browserPage=Math.min(browserPage,pages-1);const chunk=list.slice(browserPage*size,browserPage*size+size);
  host.innerHTML='<div style="color:var(--muted);font-size:.82rem;margin-bottom:8px">'+list.length+' resultados · página '+(browserPage+1)+'/'+pages+'</div><div class="browserlist">'+chunk.map(q=>'<details class="card browserq"><summary>Tema '+q.topic+' · '+esc(q.question)+'</summary>'+q.options.map((o,i)=>'<p class="'+(i===q.correct?'correcttext':'')+'">'+String.fromCharCode(65+i)+') '+esc(o)+'</p>').join("")+'</details>').join("")+'</div><div class="navrow"><button class="btn" id="bp" '+(browserPage===0?'disabled':'')+'>← Anterior</button><button class="btn" id="bn" '+(browserPage>=pages-1?'disabled':'')+'>Siguiente →</button></div>';
  if($("#bp"))$("#bp").onclick=()=>{browserPage--;drawBank();scrollTo({top:0,behavior:"smooth"})};if($("#bn"))$("#bn").onclick=()=>{browserPage++;drawBank();scrollTo({top:0,behavior:"smooth"})};
}
async function init(){
  initTheme();headerActions();
  try{const r=await fetch("./questions.json",{cache:"no-cache"});const data=await r.json();bank=data.questions;meta=data.meta;renderHome()}catch(e){app.innerHTML='<div class="card empty"><b>No se pudo cargar el banco de preguntas.</b><br>Recarga la página cuando tengas conexión.</div>'}
  if("serviceWorker"in navigator)navigator.serviceWorker.register("./sw.js").catch(()=>{});
}
window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();deferredInstall=e;if($("#installBtn"))$("#installBtn").classList.add("show")});
window.addEventListener("appinstalled",()=>{deferredInstall=null;toast("Aplicación instalada")});
init();