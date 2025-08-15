import express from "express";
import helmet from "helmet";
import compression from "compression";
import { createServer } from "http";
import { WebSocketServer } from "ws";
import { v4 as uuid } from "uuid";

/* ---------- App shell ---------- */
const app = express();
app.use(helmet({ contentSecurityPolicy: false }));
app.use(compression());
app.get("/", (_,res)=>res.status(200).send("Orbit Bots server up"));
const server = createServer(app);
const wss = new WebSocketServer({ server });

/* ---------- Game Config ---------- */
const TICK = 30;                        // logic Hz
const SNAP = 15;                        // broadcast Hz
const MAP = 3000;
const PLAYER_R = 20;
const BULLET_SPEED_BASE = 10;
const BULLET_LIFE = 1.6;
const TRAP_LIFE = 30;
const DRONE_LIFE = 20;
const RESPAWN = 3;
const DASH_CD = 4;

/* ---------- Robot defs (server copy; must match client keys) ---------- */
const ROBOTS = {
  basic:{hp:100, spd:3.5, rof:5, dmg:10, bspd:10, spr:.03},
  sniper:{hp:80, spd:3.3, rof:2, dmg:30, bspd:15, spr:.01},
  machine:{hp:90, spd:3.6, rof:10, dmg:7, bspd:8, spr:.07},
  smasher:{hp:160, spd:3.0, rof:0, dmg:28, bspd:0, spr:0, special:{melee:true,dash:true}},
  trapper:{hp:100, spd:3.5, rof:3, dmg:10, bspd:7, spr:.04, special:{trap:true}},
  overseer:{hp:90, spd:3.4, rof:3, dmg:7, bspd:9, spr:.03, special:{drones:3}},
  twin:{hp:95, spd:3.6, rof:6, dmg:8, bspd:10, spr:.04, special:{multi:2}},
  destroyer:{hp:120, spd:3.2, rof:1.8, dmg:36, bspd:12, spr:.02},

  marksman:{hp:85, spd:3.4, rof:2.4, dmg:28, bspd:15, spr:.015},
  hunter:{hp:85, spd:3.4, rof:2.1, dmg:34, bspd:14, spr:.008},
  minigun:{hp:95, spd:3.5, rof:13, dmg:6, bspd:8, spr:.08},
  spray:{hp:90, spd:3.6, rof:12, dmg:6, bspd:9, spr:.11},
  megasmasher:{hp:220, spd:3.0, rof:0, dmg:36, bspd:0, spr:0, special:{melee:true,dash:true}},
  spiker:{hp:180, spd:3.0, rof:0, dmg:42, bspd:0, spr:0, special:{melee:true}},
  trapperpro:{hp:110, spd:3.5, rof:3, dmg:12, bspd:7, spr:.04, special:{trap:true, trapBurst:true}},
  launcher:{hp:105, spd:3.3, rof:1.8, dmg:26, bspd:9, spr:.03, special:{arc:true}},
  swarmer:{hp:95, spd:3.4, rof:3.3, dmg:6, bspd:9, spr:.03, special:{drones:5}},
  carrier:{hp:100, spd:3.3, rof:2.8, dmg:6, bspd:8, spr:.03, special:{drones:8}},
  triple:{hp:95, spd:3.6, rof:6, dmg:8, bspd:10, spr:.05, special:{multi:3}},
  quad:{hp:95, spd:3.5, rof:6, dmg:7, bspd:9, spr:.06, special:{multi:4}},
  artillery:{hp:120, spd:3.0, rof:1.6, dmg:34, bspd:8, spr:.02, special:{artillery:true}},
  rail:{hp:90, spd:3.2, rof:1.2, dmg:55, bspd:18, spr:0.0, special:{rail:true}},

  assassin:{hp:85, spd:3.8, rof:2.2, dmg:36, bspd:15, spr:.01},
  ranger:{hp:80, spd:3.4, rof:1.8, dmg:42, bspd:16, spr:.008},
  heat:{hp:95, spd:3.6, rof:15, dmg:5, bspd:9, spr:.12},
  vulcan:{hp:100, spd:3.5, rof:14, dmg:6, bspd:9, spr:.08},
  juggernaut:{hp:280, spd:2.9, rof:0, dmg:44, bspd:0, spr:0, special:{melee:true,dash:true,knock:true}},
  bomber:{hp:115, spd:3.2, rof:1.4, dmg:38, bspd:8, spr:.03, special:{arc:true, blast:true}},
  hivekeeper:{hp:95, spd:3.4, rof:3.2, dmg:6, bspd:9, spr:.03, special:{drones:10}},
  sentinel:{hp:110, spd:3.3, rof:3.0, dmg:7, bspd:8, spr:.03, special:{drones:6, shield:true}},
  healer:{hp:100, spd:3.6, rof:4, dmg:0, bspd:10, spr:.02, special:{heal:"projectile"}},
  cleric:{hp:105, spd:3.5, rof:0.6, dmg:0, bspd:0, spr:0.0, special:{heal:"pulse"}},
  autotwin:{hp:100, spd:3.6, rof:7, dmg:7, bspd:10, spr:.05, special:{multi:2, auto:true}},
  quadauto:{hp:100, spd:3.5, rof:7, dmg:6, bspd:9, spr:.06, special:{multi:4, auto:true}},
  pounder:{hp:140, spd:3.1, rof:1.4, dmg:40, bspd:9, spr:.02},
  annihilator:{hp:100, spd:3.1, rof:1.0, dmg:70, bspd:20, spr:0.0, special:{rail:true}},
  burst:{hp:95, spd:3.7, rof:3.2, dmg:14, bspd:12, spr:.02, special:{burst:true}},
  flanker:{hp:95, spd:3.8, rof:5.5, dmg:9, bspd:10, spr:.04, special:{rear:true}},
  autogun:{hp:95, spd:3.6, rof:9, dmg:7, bspd:9, spr:.07, special:{auto:true}},
  quadtrap:{hp:115, spd:3.4, rof:2.5, dmg:10, bspd:7, spr:.04, special:{trap:true, multi:4}},
  protector:{hp:120, spd:3.3, rof:2.8, dmg:7, bspd:8, spr:.03, special:{drones:6, guard:true}},
  lancer:{hp:160, spd:3.2, rof:0, dmg:50, bspd:0, spr:0, special:{melee:true, dash:true}},
  mortar:{hp:125, spd:3.0, rof:1.2, dmg:44, bspd:7, spr:.02, special:{arc:true, blast:true}},
  stalker:{hp:85, spd:3.9, rof:2.0, dmg:34, bspd:14, spr:.01, special:{stealth:true}},
  shredder:{hp:100, spd:3.5, rof:14, dmg:6, bspd:9, spr:.09},
  warder:{hp:110, spd:3.3, rof:2.8, dmg:7, bspd:8, spr:.03, special:{drones:4, shield:true}}
};

/* ---------- Rooms ---------- */
const rooms = new Map(); // room -> { players:Map, bullets:[], traps:[], drones:[] }
function getRoom(room){
  if(!rooms.has(room)) rooms.set(room, { players:new Map(), bullets:[], traps:[], drones:[], events:[] });
  return rooms.get(room);
}

/* ---------- Helpers ---------- */
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const dist2=(ax,ay,bx,by)=>{const dx=ax-bx,dy=ay-by;return dx*dx+dy*dy;};
const rnd=(a,b)=>Math.random()*(b-a)+a;

/* ---------- WS Handling ---------- */
wss.on("connection", (ws, req)=>{
  ws.id = uuid();
  ws.room = null;
  ws.playerId = null;
  ws.autofire = false;
  ws.ip = (req.headers["x-forwarded-for"]||"").split(",")[0] || req.socket.remoteAddress;

  ws.on("message", (data)=>{
    let msg; try{ msg=JSON.parse(data);}catch{ return; }

    if(msg.t==='join'){
      const {room,name} = msg;
      if(ws.room){ return send(ws,{t:'error', message:'Already in a room'}); }
      ws.room = room;
      const R = getRoom(room);

      // Prevent same connection controlling multiple robots
      for(const p of R.players.values()){
        if(p.conn === ws){ return send(ws,{t:'error', message:'Already playing'}); }
      }

      // assign team (alternate)
      const team = (R.players.size%2===0)?'blue':'red';

      const pid = uuid();
      const player = {
        id: pid, conn: ws, name: (name||'Player').slice(0,16), team,
        x: rnd(-400,400), y: rnd(-400,400), vx:0, vy:0, dir:0,
        hp: 100, hpMax:100, robotKey:null, alive:false, respawn:0,
        fireCd:0, abilityCd:0, dashCd:0, input:{},
        score:0, stealth:false
      };
      R.players.set(pid, player);
      ws.playerId = pid;
      send(ws,{t:'init', id:pid, team});

    }else if(msg.t==='pick'){
      const R = getRoom(ws.room); const p = R.players.get(ws.playerId);
      if(!p || p.robotKey){ send(ws,{t:'error', message:'Class already selected'}); return; }
      const key = msg.key;
      const def = ROBOTS[key];
      if(!def){ send(ws,{t:'error', message:'Unknown class'}); return; }
      p.robotKey = key;
      // apply stats
      p.hpMax = def.hp; p.hp = def.hp; p.alive = true; p.respawn = 0;
      send(ws,{t:'ack-class', key});
      pushEvent(R, `${p.name} spawned as ${key}`);
    }else if(msg.t==='autofire'){
      ws.autofire = !!msg.on;
    }else if(msg.t==='input'){
      const R = getRoom(ws.room); const p = R.players.get(ws.playerId);
      if(!p) return;
      p.input = msg;
    }
  });

  ws.on("close", ()=>{
    if(ws.room){
      const R = getRoom(ws.room);
      if(ws.playerId) R.players.delete(ws.playerId);
    }
  });
});

/* ---------- Tick & Broadcast ---------- */
setInterval(()=>{ for(const R of rooms.values()) integrate(R, 1/TICK); }, 1000/TICK);
setInterval(()=>{ for(const [room,R] of rooms) broadcastRoom(room,R); }, 1000/SNAP);

function integrate(R, dt){
  // players
  for(const p of R.players.values()){
    // respawn
    if(!p.alive){
      p.respawn -= dt;
      if(p.respawn<=0 && p.robotKey){ p.alive=true; p.hp=p.hpMax; p.x=rnd(-600,600); p.y=rnd(-600,600); }
      continue;
    }
    const def = ROBOTS[p.robotKey]; if(!def) continue;
    const inpt = p.input||{};
    const keys = (inpt.keys)||{};
    // movement
    let ax=0, ay=0;
    if(keys.KeyW) ay-=1; if(keys.KeyS) ay+=1; if(keys.KeyA) ax-=1; if(keys.KeyD) ax+=1;
    const L = Math.hypot(ax,ay)||1; ax/=L; ay/=L;
    let spd = def.spd;
    // dash (melee)
    if(keys.ShiftLeft && def.special?.dash && p.dashCd<=0){
      spd *= 2.2; p.dashCd = DASH_CD;
    }
    p.dashCd = Math.max(0, p.dashCd - dt);

    p.vx = ax*spd; p.vy = ay*spd;
    p.x += p.vx*dt*60*0.5; p.y += p.vy*dt*60*0.5;
    p.x = clamp(p.x, -MAP/2+20, MAP/2-20);
    p.y = clamp(p.y, -MAP/2+20, MAP/2-20);

    // aim
    if(inpt.mouse){
      const aimx = inpt.mouse.xw ?? (p.x+1);
      const aimy = inpt.mouse.yw ?? (p.y);
      p.dir = Math.atan2(aimy-p.y, aimx-p.x);
    }

    // cooldowns
    p.fireCd = Math.max(0, p.fireCd - dt);
    p.abilityCd = Math.max(0, p.abilityCd - dt);

    // firing
    const auto = (inpt.fire || false) || (p.conn.autofire===true) || def.special?.auto;
    if(def.rof>0 && auto && p.fireCd<=0){
      fireWeapon(R,p,def);
      p.fireCd = 1/def.rof;
    }

    // abilities
    if(keys.KeyQ && p.abilityCd<=0){
      triggerAbility(R,p,def);
    }
  }

  // bullets
  for(let i=R.bullets.length-1;i>=0;i--){
    const b=R.bullets[i];
    b.x += b.vx; b.y += b.vy;
    b.life -= dt;
    if(b.arc){
      b.vy += 0.08; // gravity-ish
    }
    if(b.life<=0){ R.bullets.splice(i,1); continue; }

    // hit players
    for(const p of R.players.values()){
      if(!p.alive) continue;
      if(p.id===b.owner) continue;
      if(dist2(b.x,b.y,p.x,p.y) < (p.r||PLAYER_R + (b.r||5))*(p.r||PLAYER_R + (b.r||5))){
        if(b.heal){
          if(p.team===b.team){
            p.hp = clamp(p.hp + b.healAmt, 0, p.hpMax);
          }
        }else if(b.melee){
          // handled elsewhere
        }else{
          if(p.team!==b.team){ // damage enemies only
            p.hp -= b.dmg;
            if(p.knock) { p.x += Math.cos(b.ang)*10; p.y += Math.sin(b.ang)*10; }
          }
        }
        R.bullets.splice(i,1);
        if(p.hp<=0){ killPlayer(R, b.owner, p); }
        break;
      }
    }
  }

  // traps proximity
  for(let i=R.traps.length-1;i>=0;i--){
    const tr=R.traps[i]; tr.ttl-=dt; if(tr.ttl<=0){ R.traps.splice(i,1); continue; }
    for(const p of R.players.values()){
      if(!p.alive || p.team===tr.team) continue;
      if(dist2(tr.x,tr.y,p.x,p.y) < 26*26){
        p.hp -= tr.dmg||28; R.traps.splice(i,1);
        if(p.hp<=0) killPlayer(R,tr.owner,p);
        break;
      }
    }
  }

  // drones seek
  for(let i=R.drones.length-1;i>=0;i--){
    const dr=R.drones[i]; dr.ttl-=dt; if(dr.ttl<=0){ R.drones.splice(i,1); continue; }
    // pick nearest enemy
    let target=null, best=1e12;
    for(const p of R.players.values()){
      if(!p.alive || p.team===dr.team) continue;
      const d2=dist2(dr.x,dr.y,p.x,p.y); if(d2<best){ best=d2; target=p; }
    }
    if(target){
      const ang=Math.atan2(target.y-dr.y, target.x-dr.x);
      dr.x += Math.cos(ang)*(dr.spd||6);
      dr.y += Math.sin(ang)*(dr.spd||6);
      if(dist2(dr.x,dr.y,target.x,target.y) < (7+PLAYER_R)*(7+PLAYER_R)){
        target.hp -= dr.dmg||10;
        if(target.hp<=0) killPlayer(R,dr.owner,target);
        R.drones.splice(i,1);
      }
    }
  }
}

function fireWeapon(R,p,def){
  const multi = def.special?.multi || 1;
  const baseAng = p.dir||0;
  for(let i=0;i<multi;i++){
    const ang = baseAng + (def.spr||0)*(Math.random()*2-1);
    const spd = def.bspd||BULLET_SPEED_BASE;
    const b = {
      x: p.x + Math.cos(ang)*22,
      y: p.y + Math.sin(ang)*22,
      vx: Math.cos(ang)*spd, vy: Math.sin(ang)*spd,
      life: BULLET_LIFE, dmg: def.dmg, owner:p.id, team:p.team, r: (def.special?.artillery?10:5),
      heal: false, rail: !!def.special?.rail, ang, knock: !!def.special?.knock
    };
    if(def.special?.rail){ b.r=6; b.dmg=def.dmg; b.life=0.2; b.vx=Math.cos(ang)* (def.bspd||18); b.vy=Math.sin(ang)* (def.bspd||18); }
    if(def.special?.artillery){ b.vy *= 0.7; b.arc = true; }
    if(def.special?.heal){ /* handled by ability, not primary fire */ }
    R.bullets.push(b);
  }
}

function triggerAbility(R,p,def){
  // Heals, traps, drones, melee dash smash
  if(def.special?.heal==="pulse"){
    if(p.abilityCd>0) return; p.abilityCd=10;
    // heal teammates in radius
    for(const q of R.players.values()){
      if(q.team===p.team && dist2(q.x,q.y,p.x,p.y) < 140*140){
        q.hp = clamp(q.hp+25, 0, q.hpMax);
      }
    }
  }else if(def.special?.heal==="projectile"){
    if(p.abilityCd>0) return; p.abilityCd=2.5;
    const ang = p.dir||0, spd=12;
    R.bullets.push({x:p.x+Math.cos(ang)*22,y:p.y+Math.sin(ang)*22,vx:Math.cos(ang)*spd,vy:Math.sin(ang)*spd,life:0.9,owner:p.id,team:p.team,heal:true,healAmt:22,r:5});
  }else if(def.special?.trap){
    if(p.abilityCd>0) return; p.abilityCd=3;
    const count = def.special?.multi || 1;
    for(let i=0;i<count;i++){
      R.traps.push({x:p.x+rnd(-8,8), y:p.y+rnd(-8,8), ttl:TRAP_LIFE, owner:p.id, team:p.team, dmg:28});
    }
    if(def.special?.trapBurst){
      // burst of mini traps
      for(let i=0;i<3;i++){
        R.traps.push({x:p.x+rnd(-20,20), y:p.y+rnd(-20,20), ttl:TRAP_LIFE*0.7, owner:p.id, team:p.team, dmg:20});
      }
    }
  }else if(def.special?.drones){
    if(p.abilityCd>0) return; p.abilityCd=10;
    const n = def.special.drones;
    for(let i=0;i<n;i++){
      R.drones.push({x:p.x+rnd(-12,12), y:p.y+rnd(-12,12), ttl:DRONE_LIFE, owner:p.id, team:p.team, spd:6, dmg:10});
    }
  }else if(def.special?.melee){
    // melee smash: create a short-lived melee hitbox in front
    if(p.abilityCd>0) return; p.abilityCd=0.6;
    const ang=p.dir||0; const reach=24;
    const mx=p.x+Math.cos(ang)*reach, my=p.y+Math.sin(ang)*reach;
    // treat as instant hit (simple)
    for(const q of R.players.values()){
      if(q.id===p.id || !q.alive || q.team===p.team) continue;
      if(dist2(mx,my,q.x,q.y) < (PLAYER_R+12)*(PLAYER_R+12)){
        q.hp -= def.dmg||30;
        if(q.hp<=0) killPlayer(R,p.id,q);
      }
    }
  }else if(def.special?.burst){
    if(p.abilityCd>0) return; p.abilityCd=5;
    // shoot 6 quick shots
    for(let i=0;i<6;i++){
      const ang = p.dir + (def.spr||0)*(Math.random()*2-1);
      R.bullets.push({x:p.x+Math.cos(ang)*22,y:p.y+Math.sin(ang)*22,vx:Math.cos(ang)*12,vy:Math.sin(ang)*12,life:BULLET_LIFE,owner:p.id,team:p.team,dmg:def.dmg,r:5});
    }
  }
}

function killPlayer(R, killerId, victim){
  victim.alive=false; victim.respawn=RESPAWN; victim.hp=0;
  const killer = R.players.get(killerId);
  if(killer) killer.score=(killer.score||0)+1;
  pushEvent(R, `${killer?.name||'?' } ▶ ${victim.name}`);
}

function pushEvent(R, text){
  R.events.push({t:Date.now(), text}); if(R.events.length>30) R.events.shift();
}

function broadcastRoom(room, R){
  const payload = {
    players: [...R.players.values()].map(p=>({
      id:p.id, name:p.name, team:p.team, x:p.x, y:p.y, dir:p.dir||0,
      hp:p.hp, hpMax:p.hpMax, robot:p.robotKey, alive:p.alive
    })),
    bullets: R.bullets.map(b=>({x:b.x,y:b.y,r:b.r,team:b.team,heal:!!b.heal,rail:!!b.rail})),
    traps: R.traps.map(t=>({x:t.x,y:t.y})),
    drones: R.drones.map(d=>({x:d.x,y:d.y,team:d.team}))
  };
  for(const p of R.players.values()){
    if(p.conn.readyState===1){
      p.conn.send(JSON.stringify({t:'snap', d:payload}));
    }
  }
  // cleanup events delivery (optional targeted)
  for(const p of R.players.values()){
    while(R.events.length){
      const e=R.events.shift();
      p.conn.readyState===1 && p.conn.send(JSON.stringify({t:'event', text:e.text}));
    }
  }
}

/* ---------- Start ---------- */
const PORT = process.env.PORT || 3000;
server.listen(PORT, ()=>console.log("Orbit Bots server on :"+PORT));
