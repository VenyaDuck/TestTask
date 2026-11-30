import http from 'node:http';
import {sync} from './sync.js';
http.createServer(async(req,res)=>{
  res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET'){res.statusCode=405;return res.end(JSON.stringify({error:'Method not allowed'}));}
  try{res.end(JSON.stringify(await sync()));}catch(e){console.error(e.message);res.statusCode=502;res.end(JSON.stringify({error:'Upstream sync failed'}));}
}).listen(process.env.PORT||3000,'0.0.0.0');
