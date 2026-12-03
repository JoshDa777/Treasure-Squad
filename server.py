from flask import Flask, request, Response, abort
from flask_socketio import SocketIO, emit
from threading import Lock
import json, os, time, urllib.request, urllib.error, re

ROOT=os.path.dirname(os.path.abspath(__file__))
DB=os.path.join(ROOT,"squad_data.json")
NAMES=["Joshua","Julieth","Santiago","Ariel"]
import re
ROUTE_ID=re.compile(r"^p([1-4])-(\d{1,2})$")
lock=Lock()
app=Flask(__name__)
app.config["SECRET_KEY"]="change-this-local-squad-key"
socketio=SocketIO(app,cors_allowed_origins="*",async_mode="threading")

# CORS global: los módulos ES importados dinámicamente requieren CORS.
# Se aplica también a respuestas 404/502 y a peticiones OPTIONS del navegador.
@app.after_request
def add_cors_headers(response):
 response.headers["Access-Control-Allow-Origin"] = "*"
 response.headers["Access-Control-Allow-Methods"] = "GET, OPTIONS"
 response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization, Range"
 response.headers["Access-Control-Max-Age"] = "86400"
 response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
 return response

def blank():
 return {
  "players":{n:{"total":0,"game":0} for n in NAMES},
  "ready":[],"deadline":None,"game_no":1,
  "map":{"route_id":None,"route_progress":0,"route_spots":0,"party_size":4}
 }

def load():
 try:
  with open(DB,"r",encoding="utf-8") as f:
   s=json.load(f)
  s.setdefault("players",{})
  # Rename the former squad member without losing their accumulated counters.
  old_player=s["players"].pop("Jaime",None)
  if old_player:
   current=s["players"].get("Santiago",{"total":0,"game":0})
   s["players"]["Santiago"]={
    "total":int(current.get("total",0))+int(old_player.get("total",0)),
    "game":int(current.get("game",0))+int(old_player.get("game",0))
   }
  for n in NAMES:
   s["players"].setdefault(n,{"total":0,"game":0})
  s.setdefault("ready",[])
  s["ready"]=["Santiago" if n=="Jaime" else n for n in s["ready"]]
  s.setdefault("deadline",None)
  s.setdefault("game_no",1)
  # Backwards-compatible migration for existing squad_data.json files.
  s.setdefault("map",{"route_id":None,"route_progress":0,"route_spots":0,"party_size":4})
  s["map"].setdefault("route_id",None)
  s["map"].setdefault("route_progress",0)
  s["map"].setdefault("route_spots",0)
  s["map"].setdefault("party_size",4)
  # Old route identifiers referred to approximate cards, not real ChestRoute routes.
  # Reset only that obsolete route selection; player chest totals remain untouched.
  if not ROUTE_ID.match(str(s["map"].get("route_id") or "")):
   s["map"]={"route_id":None,"route_progress":0,"route_spots":0,"party_size":4}
  return s
 except Exception:
  return blank()

state=load()
connected={}

def save():
 with open(DB,"w",encoding="utf-8") as f:
  json.dump(state,f,ensure_ascii=False,indent=2)

def broadcast():
 socketio.emit("state",state)


# Proxy limitado para recursos públicos de ChestRoute.
# Evita que el navegador bloquee tiles/JS por Cross-Origin-Resource-Policy.
CHESTROUTE_HOST="https://chestroute.com"
ALLOWED_ASSETS={
 "chests-Do83gf4R.js","tiles-D2DWDItq.js","meta-Ag38Y316.js",
 "party-1-qQKz3dUr.js","party-2-B6I4JC2V.js",
 "party-3-DXqsXpLo.js","party-4-DvP3b2R8.js"
}
TILE_RE=re.compile(r"^(0|1|2|3|4|5|6|7)/(\\d{1,2})/(\\d{1,2})\\.(webp|png|jpg)$")

def fetch_chestroute(path, content_type):
 url=CHESTROUTE_HOST+path
 req=urllib.request.Request(url,headers={
  "User-Agent":"Mozilla/5.0 Fortnite-Treasure-Squad/1.0",
  "Accept":"*/*",
  "Referer":"https://chestroute.com/"
 })
 try:
  with urllib.request.urlopen(req,timeout=20) as upstream:
   body=upstream.read()
   response=Response(body,status=upstream.status,content_type=content_type or upstream.headers.get("Content-Type","application/octet-stream"))
 except urllib.error.HTTPError as exc:
  response=Response(exc.read(),status=exc.code,content_type="text/plain; charset=utf-8")
 except Exception as exc:
  response=Response(("ChestRoute proxy error: "+str(exc)).encode("utf-8"),status=502,content_type="text/plain; charset=utf-8")
 response.headers["Access-Control-Allow-Origin"]="*"
 response.headers["Cache-Control"]="public, max-age=3600"
 response.headers["X-Content-Type-Options"]="nosniff"
 return response

@app.route("/proxy/asset/<path:filename>", methods=["GET", "OPTIONS"])
def proxy_asset(filename):
 if request.method == "OPTIONS":
  return Response(status=204)
 if filename not in ALLOWED_ASSETS:
  abort(404)
 return fetch_chestroute("/assets/"+filename,"text/javascript; charset=utf-8")

@app.route("/proxy/tile/<int:zoom>/<int:x>/<int:y>.<ext>", methods=["GET", "OPTIONS"])
def proxy_tile(zoom,x,y,ext):
 if request.method == "OPTIONS":
  return Response(status=204)
 if zoom<0 or zoom>7 or x<0 or x>99 or y<0 or y>99 or ext not in ("webp","png","jpg"):
  abort(404)
 return fetch_chestroute(f"/tiles/43.10/{zoom}/{x}/{y}.{ext}","image/"+("jpeg" if ext=="jpg" else ext))

@app.route("/")
def home():
 return "Fortnite Treasure Squad server online. Keep this window open."

@socketio.on("add")
def add(data):
 name=connected.get(request.sid)
 if not name:return
 try:delta=max(-1,min(1,int((data or {}).get("delta",0))))
 except (TypeError,ValueError):return
 with lock:
  p=state["players"][name]
  p["game"]=max(0,p["game"]+delta)
  p["total"]=max(0,p["total"]+delta)
  save()
 broadcast()

@socketio.on("ready")
def ready():
 name=connected.get(request.sid)
 if not name:return
 with lock:
  if name in state["ready"]:state["ready"].remove(name)
  else:state["ready"].append(name)
  if len(state["ready"])==4:
   state["game_no"]+=1
   for p in state["players"].values():p["game"]=0
   state["ready"]=[]
   state["deadline"]=int(time.time()*1000)+10*60*1000
   save()
   socketio.emit("all_ready")
  else:save()
 broadcast()

@socketio.on("set_route")
def set_route(data):
 if request.sid not in connected:return
 data=data or {}
 route_id=str(data.get("route_id") or "")
 match=ROUTE_ID.match(route_id)
 try:
  spots=max(1,min(200,int(data.get("route_spots",0))))
  party_size=int(data.get("party_size",0))
 except (TypeError,ValueError):
  emit("notice","Datos de ruta no válidos.")
  return
 if not match or int(match.group(1)) != party_size or int(match.group(2)) > 99:
  emit("notice","Ruta no válida.")
  return
 with lock:
  state["map"]={"route_id":route_id,"route_progress":0,"route_spots":spots,"party_size":party_size}
  save()
 broadcast()
 emit("notice","Ruta real compartida con todo el escuadrón.")

@socketio.on("route_step")
def route_step(data):
 if request.sid not in connected:return
 try:delta=max(-1,min(1,int((data or {}).get("delta",0))))
 except (TypeError,ValueError):return
 with lock:
  m=state["map"]
  if not ROUTE_ID.match(str(m.get("route_id") or "")):return
  max_steps=max(1,min(200,int(m.get("route_spots",1))))
  m["route_progress"]=max(0,min(max_steps,int(m.get("route_progress",0))+delta))
  save()
 broadcast()

@socketio.on("clear_route")
def clear_route():
 if request.sid not in connected:return
 with lock:
  state["map"]={"route_id":None,"route_progress":0,"route_spots":0,"party_size":4}
  save()
 broadcast()
 emit("notice","Ruta finalizada.")

@socketio.on("disconnect")
def disconnect():
 connected.pop(request.sid,None)

@socketio.on("join")
def join_bind(data):
 name=(data or {}).get("name")
 if name not in NAMES:
  emit("notice","Nombre no válido")
  return
 connected[request.sid]=name
 with lock:
  if name in state["ready"]:state["ready"].remove(name)
  save()
 emit("state",state)

if __name__=="__main__":
 print("\\nTREASURE SQUAD: server running on port 5000")
 print("Local: http://127.0.0.1:5000")
 print("Find your PC IPv4 with: ipconfig")
 socketio.run(app,host="0.0.0.0",port=5000,allow_unsafe_werkzeug=True)
