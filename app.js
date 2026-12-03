const NAMES=["Joshua","Julieth","Santiago","Ariel"], TARGETS=[137500,13750];
let chosen=null,socket=null,state=null,server="",alarmDone=false,currentRoutes=[],currentParty=4;
const $=id=>document.getElementById(id);
NAMES.forEach(n=>{const b=document.createElement("button");b.className="player-choice";b.textContent=n;b.onclick=()=>{chosen=n;document.querySelectorAll(".player-choice").forEach(x=>x.classList.toggle("selected",x.textContent===n));};$("playerChoices").appendChild(b)});
$("serverUrl").value=localStorage.getItem("squadServer")||"";
function toast(t){$("toast").textContent=t;$("toast").style.display="block";setTimeout(()=>$("toast").style.display="none",3000)}
function formatDuration(seconds){const n=Math.max(0,Math.round(Number(seconds)||0));return `${Math.floor(n/60)}:${String(n%60).padStart(2,"0")}`}
function routeKey(party,index){return `p${party}-${index}`}
function parseRouteKey(key){const m=/^p([1-4])-(\d+)$/.exec(String(key||""));return m?{party:Number(m[1]),index:Number(m[2])}:null}
function routeDetails(route,index){return {id:routeKey(currentParty,index),name:`Ruta ${index+1}`,spots:Array.isArray(route.chestIds)?route.chestIds.length:0,hour:Number(route.chestsPerHour)||0,time:formatDuration(route.routeTimeS),drop:route.dropPoi||"Punto de descenso",heading:route.heading||"Recorrido",expected:Number(route.expectedChests)||0}}
function renderRoutes(party,routes){currentParty=Number(party)||4;currentRoutes=Array.isArray(routes)?routes:[];
 $("routeOptions").innerHTML=currentRoutes.map((route,i)=>{const r=routeDetails(route,i);return `<button class="route-option" data-route="${r.id}" data-spots="${r.spots}" data-party="${currentParty}">
  <span class="route-rank">${String(i+1).padStart(2,"0")}</span>
  <span class="route-copy"><b>${r.name}</b><small>Salida: ${r.drop} · ${r.heading}</small></span>
  <span class="route-metrics"><b>${Math.round(r.hour)}</b><small>cofres/h</small><em>${r.spots} cofres · ${r.time}</em></span>
  <span class="route-use">Usar</span>
 </button>`}).join("");
 $("routeOptions").querySelectorAll("[data-route]").forEach(b=>b.addEventListener("click",()=>{
   const payload={route_id:b.dataset.route,route_spots:Number(b.dataset.spots),party_size:Number(b.dataset.party)};
   socket?.emit("set_route",payload);
   window.TreasureMap?.setSelected(payload.route_id,0,payload.party_size);
 }));
 renderRouteState();
}
window.addEventListener("treasuremap:routes",e=>renderRoutes(e.detail.party,e.detail.routes));
window.addEventListener("treasuremap:error",e=>toast("Mapa: "+e.detail.message));
function connect(){
 server=$("serverUrl").value.trim().replace(/\/$/,"");
 if(!chosen)return toast("Primero selecciona tu jugador.");
 if(!server)return toast("Escribe la dirección del servidor de tu PC.");
 localStorage.setItem("squadServer",server);socket=io(server,{transports:["websocket","polling"]});
 socket.on("connect",()=>{$("connection").textContent="● Conectado";$("connection").className="pill online";socket.emit("join",{name:chosen});$("login").hidden=true;$("app").hidden=false;$("currentPlayer").textContent="JUGANDO COMO "+chosen.toUpperCase();$("playerHeading").textContent=chosen;if(!window.__treasureMapStarted){window.__treasureMapStarted=true;window.TreasureMap?.init().catch(()=>{});}});
 socket.on("connect_error",()=>{$("connection").textContent="● Sin conexión";$("connection").className="pill offline";toast("No conecta. Revisa que el servidor esté activo y la URL correcta.")});
 socket.on("state",s=>{state=s;render()});socket.on("notice",m=>toast(m));socket.on("alarm",()=>alarm());socket.on("all_ready",()=>toast("¡Squad completo! Nuevo cronómetro iniciado."));
}
$("connectBtn").onclick=connect;
$("plus").onclick=()=>socket?.emit("add",{delta:1});$("minus").onclick=()=>socket?.emit("add",{delta:-1});
$("next").onclick=()=>socket?.emit("ready");
$("leave").onclick=()=>{socket?.disconnect();location.reload()};
function render(){
 if(!state)return;
 const total=Object.values(state.players).reduce((a,p)=>a+p.total,0),game=Object.values(state.players).reduce((a,p)=>a+p.game,0),me=state.players[chosen]||{total:0,game:0};
 $("myCount").textContent=me.game;$("gameTotal").textContent=game.toLocaleString("es-CO");$("allTotal").textContent=total.toLocaleString("es-CO");
 $("votes").textContent=state.ready.length+" / 4 listos";$("next").classList.toggle("ready",state.ready.includes(chosen));$("next").textContent=state.ready.includes(chosen)?"ESPERANDO AL SQUAD…":"LISTO PARA LA SIGUIENTE PARTIDA";
 $("nextHint").textContent=state.ready.length===4?"Todos listos. Iniciando…":"Cada jugador debe tocar el botón. El contador solo reinicia cuando estén los cuatro.";
 $("squadList").innerHTML=NAMES.map(n=>`<div class="squad-row"><span>${n}${n===chosen?" · TÚ":""}</span><b>${state.players[n]?.game||0} esta partida / ${state.players[n]?.total||0} total</b></div>`).join("");
 const remaining=Math.max(0,state.deadline?Math.ceil((state.deadline-Date.now())/1000):600);$("clock").textContent=String(Math.floor(remaining/60)).padStart(2,"0")+":"+String(remaining%60).padStart(2,"0");$("timerStatus").textContent=state.deadline?(remaining?"Partida en curso":"¡TIEMPO TERMINADO!"):"Esperando a que todos estén listos";
 TARGETS.forEach((t,i)=>{const p=Math.min(100,total/t*100);$(i?"pBoost":"pNormal").textContent=p.toFixed(2)+"%";$(i?"barBoost":"barNormal").style.width=p+"%"});
 if(state.deadline&&remaining===0&&!alarmDone){alarmDone=true;alarm()}if(remaining>0)alarmDone=false;
 renderRouteState();
}
function renderRouteState(){
 const m=state?.map||{},parsed=parseRouteKey(m.route_id),route=parsed&&parsed.party===currentParty?currentRoutes[parsed.index]:null;
 document.querySelectorAll(".route-option").forEach(b=>b.classList.toggle("active",b.dataset.route===m.route_id));
 $("activeRouteStatus").textContent=parsed?`Ruta compartida · ${parsed.party} jugador(es)`:"Sin ruta activa";
 $("routeProgressPanel").hidden=!parsed;
 window.TreasureMap?.setSelected(m.route_id||null,m.route_progress||0,m.party_size||parsed?.party||4);
 if(!parsed)return;
 const spots=Math.max(1,Number(m.route_spots)||Number(route?.chestIds?.length)||1),progress=Math.max(0,Math.min(spots,Number(m.route_progress)||0));
 const name=route?`Ruta ${parsed.index+1}`:`Ruta ${parsed.index+1}`;
 $("activeRouteName").textContent=name;$("activeRouteMeta").textContent=`${spots} cofres · Equipo de ${parsed.party}`;
 $("routeCounter").textContent=`${progress} / ${spots}`;$("routeProgressBar").style.width=(progress/spots*100)+"%";
 $("routeNext").disabled=progress>=spots;$("routeBack").disabled=progress<=0;
}
$("routeNext").onclick=()=>socket?.emit("route_step",{delta:1});
$("routeBack").onclick=()=>socket?.emit("route_step",{delta:-1});
$("routeClear").onclick=()=>socket?.emit("clear_route");
function alarm(){try{navigator.vibrate?.([500,200,500,200,900,300,900]);const ctx=new(window.AudioContext||window.webkitAudioContext)(),start=ctx.currentTime;[0,.35,.7,1.05,1.4].forEach((d,i)=>{const o=ctx.createOscillator(),g=ctx.createGain();o.type="square";o.frequency.value=i%2?880:660;g.gain.setValueAtTime(.001,start+d);g.gain.exponentialRampToValueAtTime(.22,start+d+.03);g.gain.exponentialRampToValueAtTime(.001,start+d+.25);o.connect(g);g.connect(ctx.destination);o.start(start+d);o.stop(start+d+.27)})}catch(e){}toast("⏰ ¡TIEMPO! Pulsa siguiente partida cuando estés listo.")}
setInterval(()=>{if(state)render()},250);
