from flask import Flask, request
from flask_socketio import SocketIO, emit
from threading import Lock
import json, os, time

ROOT=os.path.dirname(os.path.abspath(__file__))
DB=os.path.join(ROOT,"squad_data.json")
NAMES=["Joshua","Julieth","Jaime","Ariel"]
lock=Lock()
app=Flask(__name__)
app.config["SECRET_KEY"]="change-this-local-squad-key"
socketio=SocketIO(app,cors_allowed_origins="*",async_mode="threading")
def blank(): return {"players":{n:{"total":0,"game":0} for n in NAMES},"ready":[],"deadline":None,"game_no":1}
def load():
 try:
  with open(DB,"r",encoding="utf-8") as f: s=json.load(f)
  for n in NAMES:s["players"].setdefault(n,{"total":0,"game":0})
  return s
 except: return blank()
state=load()
def save():
 with open(DB,"w",encoding="utf-8") as f:json.dump(state,f,ensure_ascii=False,indent=2)
def broadcast():socketio.emit("state",state)
@app.route("/")
def home():return "Fortnite Treasure Squad server online. Keep this window open."
@socketio.on("add")
def add(data):
 n=request.sid
 # socket-to-player association stored per connection
 name=connected.get(n)
 if not name:return
 delta=max(-1,min(1,int((data or {}).get("delta",0))))
 with lock:
  p=state["players"][name];p["game"]=max(0,p["game"]+delta);p["total"]=max(0,p["total"]+delta);save()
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
   state["ready"]=[];state["deadline"]=int(time.time()*1000)+10*60*1000
   save();socketio.emit("all_ready")
  else:save()
 broadcast()
@socketio.on("disconnect")
def disconnect():connected.pop(request.sid,None)
connected={}
# Set identity after join; bind safely to current socket session
@socketio.on("join")
def join_bind(data):
 n=(data or {}).get("name")
 if n not in NAMES:emit("notice","Nombre no válido");return
 connected[request.sid]=n
 with lock:
  if n in state["ready"]:state["ready"].remove(n)
  save()
 emit("state",state)
if __name__=="__main__":
 print("\\nTREASURE SQUAD: server running on port 5000")
 print("Local: http://127.0.0.1:5000")
 print("Find your PC IPv4 with: ipconfig")
 socketio.run(app,host="0.0.0.0",port=5000,allow_unsafe_werkzeug=True)
