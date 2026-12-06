import { mkdir, appendFile, readdir, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { meter } from '../shared/telemetry.mjs';

// One bounded asynchronous sink. Never wait for disk on a simulation tick.
export function createLog({directory=process.env.ARENA_LOG_DIR??'logs/karczmageddon',maxBytes=5*1024*1024,keep=20,maxQueue=256,write=appendFile}={}) {
  let queue=[],running=null,file=null,bytes=0,index=0,stopped=false;
  const health={dropped:0,writeErrors:0};
  const prefix=`arena-${new Date().toISOString().replaceAll(':','-')}-${randomUUID().slice(0,8)}`;
  async function drain(){
    try {
      await mkdir(directory,{recursive:true});
      while(queue.length){
        const line=queue.shift();
        if(!file||bytes+Buffer.byteLength(line)>maxBytes){file=path.join(directory,`${prefix}-${String(index++).padStart(4,'0')}.jsonl`);bytes=0;
          const files=await readdir(directory);const old=await Promise.all(files.filter(f=>/^arena-.*\.jsonl$/.test(f)).map(async name=>({name,mtime:(await stat(path.join(directory,name))).mtimeMs})));
          old.sort((a,b)=>b.mtime-a.mtime);for(const item of old.slice(Math.max(0,keep-1)))await unlink(path.join(directory,item.name));
        }
        await write(file,line,'utf8');bytes+=Buffer.byteLength(line);
      }
    } catch {health.writeErrors++;health.dropped+=queue.length+1;queue=[];}
  }
  function flush(){if(!running){running=drain().finally(()=>{running=null;});}return running;}
  return {health,record(value){if(stopped)return;if(queue.length>=maxQueue){health.dropped++;return;}queue.push(JSON.stringify(value)+'\n');void flush();},async close(){stopped=true;while(running||queue.length)await (running??flush());}};
}
export function createTelemetry(options={}) {
  const sink=options.sink??createLog(options),instance=randomUUID(),build=process.env.ARENA_BUILD??'development';
  const totals=meter(),peers=new Map(),loop=monitorEventLoopDelay({resolution:20});loop.enable();
  let start=performance.now(),cpu=process.cpuUsage(),lastCpuAt=start;
  const context=(room,p)=>({...(room?{roomId:room.id,matchId:room.matchId??null,round:room.round??0,phase:room.phase,practice:Boolean(room.practice)}:{}),...(p?{playerId:p.id,sessionId:p.sessionId}:{})});
  const record=(type,data={},room,p)=>sink.record({schema:1,type,at:new Date().toISOString(),instance,build,transport:'websocket',...context(room,p),...data});
  function drainPeer(item,partial=false){const now=performance.now();record('player-window',{durationMs:now-item.started,partial,...item.context,...item.stats.take()});item.started=now;}
  const peer=(p,room)=>{
    const ctx={...context(room,p),connected:p.connected};let item=peers.get(p.id);
    if(!item){item={stats:meter(),context:ctx,started:performance.now()};peers.set(p.id,item);}
    else if(JSON.stringify(item.context)!==JSON.stringify(ctx)){drainPeer(item,true);item.context=ctx;}
    return item.stats;
  };
  function flush(rooms){const now=performance.now(),elapsed=now-start;start=now;
    const usage=process.cpuUsage(cpu);cpu=process.cpuUsage();const cpuMs=(usage.user+usage.system)/1000;
    record('server-window',{durationMs:elapsed,...totals.take(),eventLoop:{p95Ms:loop.percentile(95)/1e6,maxMs:loop.max/1e6},cpuMs,cpuPercent:cpuMs/(now-lastCpuAt)*100,memory:process.memoryUsage(),rooms:rooms.size,players:[...rooms.values()].reduce((s,r)=>s+r.players.length,0),logger:{...sink.health}});lastCpuAt=now;loop.reset();
    for(const r of rooms.values())for(const p of r.players){const stats=peer(p);record('player-window',{durationMs:elapsed,connected:p.connected,...stats.take()},r,p);}
    const active=new Set([...rooms.values()].flatMap(r=>r.players.map(p=>p.id)));for(const id of peers.keys())if(!active.has(id))peers.delete(id);
  }
  function retire(room,p){const item=peers.get(p.id);if(item){drainPeer(item,true);peers.delete(p.id);}}
  return {record,peer,totals,flush,retire,async close(rooms){flush(rooms);loop.disable();record('server-stop');await sink.close();}};
}
