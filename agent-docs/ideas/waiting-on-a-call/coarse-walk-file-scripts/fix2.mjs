// coarse walk that keeps, piece by piece, any cluster of changes (<50 bp of reference between them) whose inserted or
// skipped bp together reach 1 kb, and replaces every other small same-direction detour by the reference it skips
import { cut, wf } from './scan.mjs'
import { foldGraph } from '/home/cdiesh/src/gmod/graph-fold/esm/index.js'
import { key } from './ce.mjs'
const T=1000, bare=s=>s.replace(/^-/,'')
export function coarse(nodes,tracks){
  const L=new Map(nodes.map(n=>[n.name,n.sequenceLength])), ref=tracks[0].sequence, at=new Map(ref.map((n,i)=>[n,i])), off=[0]
  for(const n of ref) off.push(off.at(-1)+L.get(n))
  let kept=0, dropped=0
  const out=tracks.map((t,ti)=>{ if(!ti) return t
    const s=t.sequence, A=[]
    s.forEach((x,i)=>{const p=at.get(bare(x)); if(p!==undefined)A.push({i,p,r:x[0]==='-'})})
    if(!A.length) return t
    const gaps=[]; for(let k=1;k<A.length;k++){const a=A[k-1],b=A[k]; const same=a.r===b.r&&(a.r?b.p<a.p:b.p>a.p)
      const ins=s.slice(a.i+1,b.i).reduce((q,x)=>q+L.get(x),0), lo=Math.min(a.p,b.p)+1, hi=Math.max(a.p,b.p), del=same?off[hi]-off[lo]:0
      gaps.push({k,same,ins,del,lo,hi,r:a.r,bp:L.get(bare(s[a.i]))})}
    // clusters
    let cl=[],m=0; const keep=new Set(); const flush=()=>{ if(cl.length&&(cl.reduce((q,g)=>q+g.ins,0)>=T||cl.reduce((q,g)=>q+g.del,0)>=T)) cl.forEach(g=>keep.add(g.k)); cl=[]; m=0 }
    for(const g of gaps){ m+=g.bp; if(!g.same){flush();keep.add(g.k);continue}
      if(g.ins||g.del){ if(m>=50) flush(); cl.push(g); m=0 } }
    flush()
    // a turn or step back keeps every change within 1 kb of it, and a skip of reference read elsewhere is kept
    const read=new Set(A.map(a=>a.p))
    gaps.forEach((g,x)=>{ for(let p=g.lo;p<g.hi&&g.same;p++) if(read.has(p)) keep.add(g.k)
      if(!g.same) for(const d of [-1,1]) for(let y=x,z=0; gaps[y]&&z<T; y+=d){ keep.add(gaps[y].k); z+=gaps[y].bp } })
    const q=s.slice(0,A[0].i+1)
    for(const g of gaps){const a=A[g.k-1],b=A[g.k]; if(g.ins||g.del||!g.same){ if(keep.has(g.k)){kept++;q.push(...s.slice(a.i+1,b.i))} else {dropped++; const r=ref.slice(g.lo,g.hi); q.push(...(g.r?r.reverse().map(x=>'-'+x):r))} } q.push(s[b.i])}
    q.push(...s.slice(A.at(-1).i+1)); return {...t,sequence:q} })
  return {tracks:out,kept,dropped}
}
const H='CHM13#0,HG002#1,HG002#2,HG00097#1,HG00097#2,HG00099#1,HG00099#2,HG00126#1'.split(',')
const r=wf('https://jbrowse.org/demos/hprc/hprc-v2.1-mc-grch38-f8.GRCh38.walks.gz')
const S={now:[0,0,0],fix:[0,0,0]}; let K=0,D=0,big=0
for(const q of process.argv.slice(2)){const [c,a,b]=q.split(/[:-]/); const {nodes,tracks}=await cut(r,c,+a,+b,H)
  const f1=foldGraph(nodes,tracks,{threshold:T,referenceRevisits:0}); big+=f1.walks.reduce((s,w)=>s+f1.tracks[w.track].sequence.length,0)
  const now=[f1.nodes.map(n=>({name:n.name,sequenceLength:n.sequenceLength})),tracks.map((t,i)=>({...t,sequence:f1.tracks[f1.walks[i].track].sequence}))]
  const c2=coarse(nodes,tracks); K+=c2.kept; D+=c2.dropped
  for(const N of [1000,2000,3000,5000,7500,10000,15000,20000,50000]){const o={threshold:N,referenceRevisits:0}; const d=key(foldGraph(nodes,tracks,o))
    for(const [n,g] of [['now',now],['fix',[nodes,c2.tracks]]]){const k=key(foldGraph(g[0],g[1],o)); const miss=d.filter(x=>!k.includes(x)),ex=k.filter(x=>!d.includes(x)); S[n][0]+=d.length;S[n][1]+=miss.length;S[n][2]+=ex.length; if(n==='fix'&&(miss.length||ex.length))console.log(q,N,'miss',miss.slice(0,3),'extra',ex.slice(0,3))}}}
console.log('[direct, miss, extra]',S,'detours kept',K,'dropped',D,'steps of 1kb fold',big)
