const NAMES=["Joshua","Julieth","Jaime","Ariel"], TARGETS=[137500,13750];
let chosen=null,socket=null,state=null,server="",alarmDone=false;
const $=id=>document.getElementById(id);
NAMES.forEach(n=>{let b=document.createElement("button");b.className="player-choice";b.textContent=n;b.onclick=()=>{chosen=n;document.querySelectorAll(".player-choice").forEach(x=>x.classList.toggle("selected",x.textContent===n));};$("playerChoices").appendChild(b)});
$("serverUrl").value=localStorage.getItem("squadServer")||"";
function toast(t){$("toast").textContent=t;$("toast").style.display="block";setTimeout(()=>$("toast").style.display="none",3000)}
function connect(){server=$("serverUrl").value.trim().replace(/\/$/,"");if(!chosen)return toast("Primero selecciona tu jugador.");if(!server)return toast("Escribe la dirección del servidor de tu PC.");localStorage.setItem("squadServer",server);socket=io(server,{transports:["websocket","polling"]});
socket.on("connect",()=>{ $("connection").textContent="● Conectado";$("connection").className="pill online";socket.emit("join",{name:chosen});$("login").hidden=true;$("app").hidden=false;$("currentPlayer").textContent="JUGANDO COMO "+chosen.toUpperCase();$("playerHeading").textContent=chosen;});
socket.on("connect_error",()=>{$("connection").textContent="● Sin conexión";$("connection").className="pill offline";toast("No conecta. Revisa que el servidor esté activo y la URL correcta.");});
socket.on("state",s=>{state=s;render()});socket.on("notice",m=>toast(m));socket.on("alarm",()=>alarm());socket.on("all_ready",()=>toast("¡Squad completo! Nuevo cronómetro iniciado."));}
$("connectBtn").onclick=connect;
$("plus").onclick=()=>socket?.emit("add",{delta:1});$("minus").onclick=()=>socket?.emit("add",{delta:-1});
$("next").onclick=()=>socket?.emit("ready");
$("leave").onclick=()=>{socket?.disconnect();location.reload()};
function render(){if(!state)return;const total=Object.values(state.players).reduce((a,p)=>a+p.total,0),game=Object.values(state.players).reduce((a,p)=>a+p.game,0),me=state.players[chosen]||{total:0,game:0};
$("myCount").textContent=me.game;$("gameTotal").textContent=game.toLocaleString("es-CO");$("allTotal").textContent=total.toLocaleString("es-CO");
$("votes").textContent=state.ready.length+" / 4 listos";$("next").classList.toggle("ready",state.ready.includes(chosen));$("next").textContent=state.ready.includes(chosen)?"ESPERANDO AL SQUAD…":"LISTO PARA LA SIGUIENTE PARTIDA";
$("nextHint").textContent=state.ready.length===4?"Todos listos. Iniciando…":"Cada jugador debe tocar el botón. El contador solo reinicia cuando estén los cuatro.";
$("squadList").innerHTML=NAMES.map(n=>`<div class="squad-row"><span>${n}${n===chosen?" · TÚ":""}</span><b>${state.players[n]?.game||0} esta partida / ${state.players[n]?.total||0} total</b></div>`).join("");
const remaining=Math.max(0,state.deadline?Math.ceil((state.deadline-Date.now())/1000):600);$("clock").textContent=String(Math.floor(remaining/60)).padStart(2,"0")+":"+String(remaining%60).padStart(2,"0");$("timerStatus").textContent=state.deadline?(remaining?"Partida en curso":"¡TIEMPO TERMINADO!"):"Esperando a que todos estén listos";
TARGETS.forEach((t,i)=>{let p=Math.min(100,total/t*100);$(i?"pBoost":"pNormal").textContent=p.toFixed(2)+"%";$(i?"barBoost":"barNormal").style.width=p+"%";});
if(state.deadline&&remaining===0&&!alarmDone){alarmDone=true;alarm()}if(remaining>0)alarmDone=false;}
setInterval(()=>{if(state)render()},250);
function alarm(){try{navigator.vibrate?.([500,200,500,200,900,300,900]);let ctx=new (window.AudioContext||window.webkitAudioContext)();let start=ctx.currentTime;[0,.35,.7,1.05,1.4].forEach((d,i)=>{let o=ctx.createOscillator(),g=ctx.createGain();o.type="square";o.frequency.value=i%2?880:660;g.gain.setValueAtTime(.001,start+d);g.gain.exponentialRampToValueAtTime(.22,start+d+.03);g.gain.exponentialRampToValueAtTime(.001,start+d+.25);o.connect(g);g.connect(ctx.destination);o.start(start+d);o.stop(start+d+.27)});}catch(e){}toast("⏰ ¡TIEMPO! Vibra y suena la alarma. Pulsa siguiente partida cuando estés listo.");}
