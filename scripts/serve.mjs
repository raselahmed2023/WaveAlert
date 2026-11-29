import http from "node:http";
import worker from "../dist/server/index.js";
const option=name=>{const i=process.argv.indexOf(name);return i<0?undefined:process.argv[i+1];};
const port=Number(option("--port") || process.env.PORT || 8080);
const host=option("--host") || "127.0.0.1";
http.createServer(async(req,res)=>{
  try{
    const result=await worker.fetch(new Request(new URL(req.url,"http://localhost"),{method:req.method}));
    res.writeHead(result.status,Object.fromEntries(result.headers));
    res.end(Buffer.from(await result.arrayBuffer()));
  }catch{res.writeHead(500);res.end();}
}).listen(port,host,()=>console.log(`WaveAlert listening on http://localhost:${port}`));
