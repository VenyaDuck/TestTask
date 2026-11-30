import {sync} from '../sync.js';
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  if(req.method!=='GET')return res.status(405).json({error:'Method not allowed'});
  try{return res.status(200).json(await sync());}catch(e){console.error(e.message);return res.status(502).json({error:'Upstream sync failed'});}
}
