// Smoke-test the actual server-side ECG generator and PNG encoder with Node 22.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {webcrypto} from "node:crypto";
import {inflateSync} from "node:zlib";
import vm from "node:vm";
const source=readFileSync("secure-test/supabase/functions/glemfri-training/index.ts","utf8");
const start=source.indexOf("const ECGFS =");
const end=source.indexOf("async function takeQuota(",start);
assert(start>=0&&end>start,"Server EKG source boundaries are missing");
const snippet=source.slice(start,end);
assert(snippet.includes("async function renderEcgPng("));
assert(!snippet.includes("function waveform("),"Raw SVG waveform API must not exist");
const rhythms=Object.fromEntries(["sinus","staky","sbrady","af","flutter","svt","vt","vf","asys","av1","av2a","av2b","av3","ves"].map(s=>[s,true]));
const render=vm.runInNewContext(
  "(async()=>{const rhythms="+JSON.stringify(rhythms)+";\n"+snippet+"\nreturn {sinus:await renderEcgPng('sinus'),stemi:await renderEcgPng('stemi')};})()",
  {Uint8Array,Uint32Array,Float32Array,DataView,Math,Map,TextEncoder,crypto:webcrypto,Response,Blob,CompressionStream,btoa},
  {timeout:10000}
);
const imgs=await render;
function check(id,uri){
 assert.match(uri,/^data:image\/png;base64,/);
 const img=Buffer.from(uri.slice("data:image/png;base64,".length),"base64");
 assert.equal(img.subarray(0,8).toString("hex"),"89504e470d0a1a0a");
 let p=8,w=0,h=0,compressed=[];
 while(p<img.length){
   const len=img.readUInt32BE(p),type=img.toString("ascii",p+4,p+8);
   const body=img.subarray(p+8,p+8+len);
   const crc=img.readUInt32BE(p+8+len);
   assert(p+12+len<=img.length, "truncated PNG");
   if(type==="IHDR"){w=body.readUInt32BE(0);h=body.readUInt32BE(4);assert.equal(body[8],8);assert.equal(body[9],6);}
   if(type==="IDAT")compressed.push(body);
   p+=12+len;
   if(type==="IEND")break;
 }
 assert.equal(w,900);assert.equal(h,156);
 const pixels=inflateSync(Buffer.concat(compressed));
 assert.equal(pixels.length,(w*4+1)*h);
 const noise=pixels.subarray(0,Math.min(300,pixels.length));
 assert(noise.some(v=>v!==0),"The PNG must contain nonzero pixel data");
 console.log("Validated server EKG image",id,img.length,"bytes");
}
for(const [id,uri] of Object.entries(imgs))check(id,uri);
const client=readFileSync("secure-test/site/app.js","utf8");
assert(!client.includes("createElementNS("),"Client must not contain SVG plotting engine");
assert(!client.includes("function ecgData("),"ECG generator must remain on server");
assert(client.includes("data:image")&&client.includes("png;base64"),"Client must expect server PNG");
console.log("Server-only EKG generation and client isolation validated.");
