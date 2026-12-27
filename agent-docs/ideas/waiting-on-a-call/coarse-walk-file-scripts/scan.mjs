import { CUT_PRESETS, WalkFile, walksKept } from '/home/cdiesh/src/gmod/ggtubemap/node_modules/@gmod/gfa-tabix/esm/index.js'
import { RemoteFile, LocalFile } from '/home/cdiesh/src/gmod/tabix-js/node_modules/generic-filehandle2/esm/index.js'
import { writeFileSync } from 'fs'
import { comp, key } from './ce.mjs'
const U='https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz'
const H=(process.env.H||'CHM13#0,HG002#1,HG002#2,HG00097#1,HG00097#2,HG00099#1,HG00099#2,HG00126#1').split(',')
export const wf = f => { const F = f.startsWith('http')?RemoteFile:LocalFile; return new WalkFile({walksFilehandle:new F(f), idxFilehandle:new F(f+'.idx')}) }
export async function cut(r, ref, s, e, H, preset=CUT_PRESETS.figure){
  const anchor = await r.getSequenceName('GRCh38', ref)
  const c = await r.getCutForRange(anchor, s, e, {...preset, keep: H&&walksKept(H, anchor), unabridged:'auto', links:'none'})
  const {nodes,walks,revisited} = c.graph.tables(c.kept, c.fragments, [])
  const tracks=[]
  for(let p=0;p<walks.names.length;p++){const q=[];for(let i=walks.offsets[p];i<walks.offsets[p+1];i++){const n=String(nodes.names[walks.steps[i]]);q.push(walks.reversed[i]?'-'+n:n)}
    tracks.push({name:walks.names[p],haplotype:walks.names[p].split('#',2).join('#'),sequence:q,indexOfFirstBase:walks.starts[p]})}
  tracks.sort((a,b)=>(b.name===anchor)-(a.name===anchor))
  return {nodes:[...nodes.names].map((n,i)=>({name:String(n),sequenceLength:nodes.lengths[i],...(nodes.placeholders?.[i]===1?{lengthOnly:true}:{})})), tracks, revisited, departures:c.departures}
}
if (process.argv[1].endsWith('scan.mjs')) {
const r=wf(U)
for (const q of process.argv.slice(2)) {
  const [ref,a,b]=q.replace(/,/g,'').split(/[:-]/)
  try{
  const t=Date.now(); const {nodes,tracks,revisited}=await cut(r,ref,+a,+b,H)
  const lo=nodes.filter(n=>n.lengthOnly).length
  console.log(`== ${q} ${nodes.length} nodes ${tracks.length} walks lengthOnly ${lo} ${((Date.now()-t)/1000).toFixed(1)}s`)
  for (const N of [1000,2000,3000,5000,7500,10000,15000,20000,50000]) {
    const {d,f2}=comp(nodes,tracks,N)
    if(!d.folded||!f2.folded){console.log(N,'UNFOLDED',d.reason,f2.reason);continue}
    const kd=key(d),kf=key(f2); const od=kd.filter(k=>!kf.includes(k)), of=kf.filter(k=>!kd.includes(k))
    if(od.length||of.length) console.log(` N=${N} direct ${kd.length} via1k ${kf.length}\n   only direct: ${od.join(' | ')}\n   only via1k : ${of.join(' | ')}`); else console.log(` N=${N} same ${kd.length}`)
  }}catch(x){console.log(q,'ERR',x.message)}
}}
