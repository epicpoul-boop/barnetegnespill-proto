// Heuristic skeleton finder for a single drawn figure (no ML, ~5 ms).
// Input: ink mask (Uint8Array, 1 = ink) of size w*h. Output: COCO-17 keypoints + tail + bbox.
// Pipeline: crop -> downscale -> dilate (close gaps) -> fill enclosed areas -> largest blob
//  -> distance transform -> Zhang-Suen thinning -> prune spurs -> head = thickest terminal
//  branch -> legs = lowest tips, arms = nearest tips (geodesic), extra tip = tail -> joints on paths.
(function (root) {
const N8 = [[1,0],[1,1],[0,1],[-1,1],[-1,0],[-1,-1],[0,-1],[1,-1]];
function detectSkeleton(ink, W, H, opts = {}) {
  const target = opts.grid || 140, dil = opts.dilate ?? 2;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (ink[y*W+x]) { if (x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y; }
  if (x1 < 0) return null;
  const bbox = [x0, y0, x1, y1];
  const s = Math.max(x1-x0+1, y1-y0+1) / target;           // original px per grid cell
  const pad = dil + 3;
  const w = Math.ceil((x1-x0+1)/s) + 2*pad, h = Math.ceil((y1-y0+1)/s) + 2*pad;
  let m = new Uint8Array(w*h);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (ink[y*W+x]) {
    m[(Math.floor((y-y0)/s)+pad)*w + Math.floor((x-x0)/s)+pad] = 1; }
  const toImg = (gx, gy) => [x0 + (gx - pad + 0.5)*s, y0 + (gy - pad + 0.5)*s];
  // dilate (square) to bridge small gaps between strokes
  for (let k = 0; k < dil; k++) { const n = m.slice(); for (let y=1;y<h-1;y++) for (let x=1;x<w-1;x++) if (!m[y*w+x]) { for (const [dx,dy] of N8) if (m[(y+dy)*w+x+dx]) { n[y*w+x]=1; break; } } m = n; }
  // fill: everything not reachable from the border through empty cells belongs to the figure
  const ext = new Uint8Array(w*h), st = [];
  for (let x=0;x<w;x++){ st.push(x, (h-1)*w+x); } for (let y=0;y<h;y++){ st.push(y*w, y*w+w-1); }
  while (st.length) { const i = st.pop(); if (ext[i] || m[i]) continue; ext[i]=1; const x=i%w, y=(i/w)|0;
    if (x>0) st.push(i-1); if (x<w-1) st.push(i+1); if (y>0) st.push(i-w); if (y<h-1) st.push(i+w); }
  for (let i=0;i<w*h;i++) m[i] = ext[i] ? 0 : 1;
  // erode back by the dilation amount on the outside only would thin sticks; keep as is.
  // largest 8-connected component
  const lab = new Int32Array(w*h); let best=0, bestN=0, L=0;
  for (let i=0;i<w*h;i++) if (m[i] && !lab[i]) { L++; let n=0; st.push(i); lab[i]=L;
    while (st.length) { const j=st.pop(); n++; const x=j%w,y=(j/w)|0; for (const [dx,dy] of N8){const xx=x+dx,yy=y+dy; if(xx<0||yy<0||xx>=w||yy>=h)continue; const k=yy*w+xx; if(m[k]&&!lab[k]){lab[k]=L;st.push(k);} } }
    if (n>bestN){bestN=n;best=L;} }
  // keep the main blob; bridge other sizeable blobs (e.g. a head drawn with a gap) to it
  const sizes = new Int32Array(L+1); for (let i=0;i<w*h;i++) if (lab[i]) sizes[lab[i]]++;
  const pts = l => { const r=[]; for (let i=0;i<w*h;i++) if (lab[i]===l) r.push(i); return r; };
  const keep = new Set([best]);
  const cand = []; for (let l=1;l<=L;l++) if (l!==best && sizes[l] > 0.01*bestN && sizes[l] > 6) cand.push(l);
  cand.sort((a,b)=>sizes[b]-sizes[a]);
  const bridges = [];
  for (const l of cand) { const A = pts(l), B = []; for (let i=0;i<w*h;i++) if (keep.has(lab[i])) B.push(i);
    const sa = A.filter((_,k)=>k%Math.max(1,(A.length/400)|0)===0), sb = B.filter((_,k)=>k%Math.max(1,(B.length/1500)|0)===0);
    let bd=1e9, ba=0, bb=0; for (const a of sa) for (const b of sb) { const d=(a%w-b%w)**2+(((a/w)|0)-((b/w)|0))**2; if (d<bd){bd=d;ba=a;bb=b;} }
    if (Math.sqrt(bd) > 0.35*Math.max(w,h)) continue;
    keep.add(l); bridges.push([ba,bb]); }
  for (let i=0;i<w*h;i++) m[i] = keep.has(lab[i]) ? 1 : 0;
  for (const [a,b] of bridges) { const ax=a%w, ay=(a/w)|0, bx=b%w, by=(b/w)|0, n=Math.max(Math.abs(ax-bx),Math.abs(ay-by),1);
    for (let k=0;k<=n;k++){ const x=Math.round(ax+(bx-ax)*k/n), y=Math.round(ay+(by-ay)*k/n); for (let dy=-1;dy<=1;dy++) for (let dx=-1;dx<=1;dx++) m[(y+dy)*w+x+dx]=1; } }
  const mask = m.slice();
  // chamfer distance transform (3-4)
  const D = new Float32Array(w*h); const INF=1e9;
  for (let i=0;i<w*h;i++) D[i] = m[i] ? INF : 0;
  for (let y=0;y<h;y++) for (let x=0;x<w;x++){ const i=y*w+x; if(!D[i])continue; let v=D[i];
    if(x>0)v=Math.min(v,D[i-1]+3); if(y>0){v=Math.min(v,D[i-w]+3); if(x>0)v=Math.min(v,D[i-w-1]+4); if(x<w-1)v=Math.min(v,D[i-w+1]+4);} D[i]=v; }
  for (let y=h-1;y>=0;y--) for (let x=w-1;x>=0;x--){ const i=y*w+x; if(!D[i])continue; let v=D[i];
    if(x<w-1)v=Math.min(v,D[i+1]+3); if(y<h-1){v=Math.min(v,D[i+w]+3); if(x<w-1)v=Math.min(v,D[i+w+1]+4); if(x>0)v=Math.min(v,D[i+w-1]+4);} D[i]=v; }
  for (let i=0;i<w*h;i++) D[i]/=3;
  // Zhang-Suen thinning
  const S = m.slice(); let changed = true;
  const P = (i,x,y)=>[S[i-w],S[i-w+1],S[i+1],S[i+w+1],S[i+w],S[i+w-1],S[i-1],S[i-w-1]];
  while (changed) { changed=false;
    for (let pass=0; pass<2; pass++) { const del=[];
      for (let y=1;y<h-1;y++) for (let x=1;x<w-1;x++){ const i=y*w+x; if(!S[i])continue; const p=P(i);
        const B=p.reduce((a,b)=>a+b,0); if(B<2||B>6)continue; let A=0; for(let k=0;k<8;k++) if(!p[k]&&p[(k+1)%8])A++; if(A!==1)continue;
        if(pass===0){ if(p[0]*p[2]*p[4]) continue; if(p[2]*p[4]*p[6]) continue; }
        else { if(p[0]*p[2]*p[6]) continue; if(p[0]*p[4]*p[6]) continue; }
        del.push(i); }
      for (const i of del) S[i]=0; if (del.length) changed=true; } }
  const nb = i => { const x=i%w,y=(i/w)|0,r=[]; for(const [dx,dy] of N8){const k=(y+dy)*w+x+dx; if(S[k])r.push(k);} return r; };
  // crossing number: 1 = end, 2 = line, >=3 = junction (robust to staircase pixels)
  const cn = i => { const p=P(i); let A=0; for(let k=0;k<8;k++) if(!p[k]&&p[(k+1)%8])A++; return A; };
  const ends = () => { const e=[]; for(let y=1;y<h-1;y++) for(let x=1;x<w-1;x++){const i=y*w+x; if(S[i]&&cn(i)===1&&nb(i).length<=2)e.push(i);} return e; };
  // walk from an endpoint until a junction or another end
  const walk = (e) => { const path=[e], seen=new Set([e]); let cur=e;
    for(;;){ let n=nb(cur).filter(k=>!seen.has(k)); if(!n.length) break;
      if (n.length>1) { const o=n.filter(k=>Math.abs(k-cur)===1||Math.abs(k-cur)===w); if(o.length) n=o; }
      cur=n[0]; path.push(cur); for (const k of nb(path[path.length-2])) seen.add(k); seen.add(cur);
      if (cn(cur)>=3) break; }
    return path; };
  // prune short spurs (ears, stroke ends, scribble hairs) relative to local thickness
  for (let it=0; it<3; it++) { let any=false;
    for (const e of ends()) { const p=walk(e); const j=p[p.length-1]; if (cn(j)<3) continue;
      let mxb=0; for (const k of p) mxb=Math.max(mxb,D[k]);
      if (p.length-1 < Math.max(4, 1.1*D[j]) && mxb <= D[j]*1.05+1) { for (let k=0;k<p.length-1;k++) S[p[k]]=0; any=true; } }
    if(!any) break; }
  let E = ends();
  if (E.length < 2) return { bbox, kp: null, mask, w, h };
  const Y = i => (i/w)|0, X = i => i%w;
  // head = terminal branch whose first blob (before a neck constriction) is the thickest
  const headBlob = p => { let mx=-1, mi=p[0];
    for (let k=0;k<p.length;k++){ const d=D[p[k]]; if (d>mx){mx=d;mi=p[k];} else if (d < 0.7*mx && mx>2) break; }
    return [mx, mi]; };
  const longWalk = e => { const path=[e], seen=new Set([e]); let cur=e;   // walk through junctions too, following the thickest way
    for (let it=0; it<4*Math.max(w,h); it++){ const n=nb(cur).filter(k=>!seen.has(k)); if(!n.length) break; n.sort((u,v)=>D[v]-D[u]); cur=n[0];
      for (const k of nb(path[path.length-1])) seen.add(k); path.push(cur); seen.add(cur); }
    return path; };
  // head = thick blob (distance-transform peak) that is 'terminal': a ring just outside it is mostly empty
  const peaks=[];
  for (let y=1;y<h-1;y++) for (let x=1;x<w-1;x++){ const i=y*w+x, d=D[i]; if (d<1.5) continue; let ok=true;
    for (const [dx,dy] of N8) if (D[i+dy*w+dx] > d) { ok=false; break; } if (ok) peaks.push(i); }
  peaks.sort((u,v)=>D[v]-D[u]); const acc=[];
  for (const p of peaks) { if (acc.every(q=>Math.hypot(X(p)-X(q),Y(p)-Y(q)) > Math.max(D[q],D[p]))) acc.push(p); if (acc.length>25) break; }
  let hpt=null, hs=-1, head=null;
  for (const p of acc) { const r=D[p]; let inside=0, n=48;
    for (let k=0;k<n;k++){ const a=2*Math.PI*k/n, xx=Math.round(X(p)+1.45*r*Math.cos(a)), yy=Math.round(Y(p)+1.45*r*Math.sin(a));
      if (xx>=0&&yy>=0&&xx<w&&yy<h&&mask[yy*w+xx]) inside++; }
    const frac=inside/n; if (frac > 0.6) continue;
    const sc = r * (1 - 0.35*Y(p)/h) * (1 - frac);
    if (sc > hs) { hs=sc; hpt=p; } }
  if (hpt===null) { hpt=E[0]; for (const e of E) if (Y(e)<Y(hpt)) hpt=e; }
  { let bd=1e9, bi=hpt; for (let i=0;i<w*h;i++) if (S[i]) { const d=(X(i)-X(hpt))**2+(Y(i)-Y(hpt))**2; if (d<bd){bd=d;bi=i;} } head=bi; }
  const R = Math.max(1, D[hpt]);
  // geodesic BFS from head
  const dist = new Int32Array(w*h).fill(-1), par = new Int32Array(w*h).fill(-1); const q=[head]; dist[head]=0;
  for (let qi=0; qi<q.length; qi++){ const i=q[qi]; for (const k of nb(i)) if(dist[k]<0){dist[k]=dist[i]+1;par[k]=i;q.push(k);} }
  const pathTo = e => { const p=[]; for(let c=e;c>=0;c=par[c]) p.push(c); return p; }; // tip -> head
  const pathHead = e => { const p=[]; for(let c=e;c>=0;c=par[c]) p.push(c); return p; };
  // ears / hair / antennae: short tips that branch off right next to the head centre
  const accessory = e => { const p = walk(e); const j = p[p.length-1];
    return Math.hypot(X(j)-X(hpt),Y(j)-Y(hpt)) <= R*1.4 && p.length < R*1.8; };
  let O = E.filter(e=>e!==head && dist[e]>0 && Math.hypot(X(e)-X(hpt),Y(e)-Y(hpt)) > R*1.3 && !accessory(e));
  O.sort((a,b)=>Y(b)-Y(a));
  const legs = O.slice(0,2); let rest = O.slice(2).sort((a,b)=>dist[a]-dist[b]);
  const arms = rest.slice(0,2); const extra = rest.slice(2);
  // pelvis = where the two leg paths meet; spine = head->pelvis
  const onPath = new Set(); let pelvis = head;
  if (legs.length===2) { const pa=pathTo(legs[0]); const sb=new Set(pathTo(legs[1])); pelvis = pa.find(k=>sb.has(k)); }
  else if (legs.length===1) pelvis = pathTo(legs[0])[Math.floor(pathTo(legs[0]).length*0.5)];
  const spine = pathTo(pelvis); for (const k of spine) onPath.add(k);
  // limb geometry along path from join->tip
  function limb(tip, joinSet) {
    const p = pathTo(tip); let j = p.findIndex(k=>joinSet.has(k)); if (j<0) j=p.length-1;
    const seg = p.slice(0, j+1).reverse(); // join ... tip
    const n = seg.length, J = seg[0];
    let r = 0; // root: leave the body blob, or a sharp corner near the start
    for (let k=1;k<n*0.6;k++) if (D[seg[k]] < 0.75*D[J]) { r=k; break; }
    const ang = k => { const a=seg[Math.max(0,k-4)], b=seg[k], c=seg[Math.min(n-1,k+4)];
      const v1=[X(b)-X(a),Y(b)-Y(a)], v2=[X(c)-X(b),Y(c)-Y(b)]; const d=Math.hypot(...v1)*Math.hypot(...v2)||1; return Math.acos(Math.max(-1,Math.min(1,(v1[0]*v2[0]+v1[1]*v2[1])/d))); };
    let bc=-1, bk=-1; for (let k=3;k<n*0.5;k++){ const a=ang(k); if(a>bc){bc=a;bk=k;} }
    if (bc > 0.6 && bk > r) r = bk;
    if (r===0) r = Math.min(n-1, Math.round(Math.max(2, 0.12*n)));
    let mid = Math.round((r + n-1)/2), mc=-1, mk=-1;
    for (let k=Math.round(r+(n-r)*0.3); k<r+(n-r)*0.7; k++){ const a=ang(k); if(a>mc){mc=a;mk=k;} }
    if (mc > 0.45) mid = mk;
    // tip: endpoint of medial axis sits ~D before the real stroke end; extend along direction
    const t = seg[n-1], tb = seg[Math.max(0,n-6)]; let dx=X(t)-X(tb), dy=Y(t)-Y(tb); const dl=Math.hypot(dx,dy)||1;
    const ext = Math.min(D[t], 3)*0.5;
    return { root: seg[r], mid: seg[mid], tip: [X(t)+dx/dl*ext, Y(t)+dy/dl*ext], join: J, len: n };
  }
  const g = i => toImg(X(i), Y(i)); const gp = p => toImg(p[0], p[1]);
  const kp = new Array(17).fill(null);
  const hc = g(hpt); const headR = R*s; for (const k of [0,1,2,3,4]) kp[k] = [...hc, 1];
  const ar = arms.map(a=>limb(a, onPath)).sort((a,b)=>X(b.tip[0]|0)-X(a.tip[0]|0));
  ar.sort((a,b)=>b.tip[0]-a.tip[0]);   // figure's left = image right
  const lg = legs.map(a=>limb(a, new Set(spine))).sort((a,b)=>b.tip[0]-a.tip[0]);
  const put = (L, ids) => { if(!L) return; kp[ids[0]]=[...g(L.root),1]; kp[ids[1]]=[...g(L.mid),1]; kp[ids[2]]=[...gp(L.tip),1]; };
  // neck = first spine point outside the head disk; shoulders sit just below it
  const spineDown = pathTo(pelvis).reverse(); let neckI = spineDown.findIndex(k=>Math.hypot(X(k)-X(hpt),Y(k)-Y(hpt))>R*1.05); if (neckI<0) neckI=0;
  const neckG = spineDown[neckI], torso = Math.max(1, Y(pelvis)-Y(neckG));
  for (const A of ar) { const ry = Math.min(Y(A.root), Y(neckG) + 0.2*torso); A.root = Math.round(ry)*w + X(A.root); }
  put(ar[0],[5,7,9]); put(ar[1],[6,8,10]); put(lg[0],[11,13,15]); put(lg[1],[12,14,16]);
  // fallbacks for missing limbs: place along spine
  const spPt = f => g(spine[Math.min(spine.length-1, Math.round(f*(spine.length-1)))]);
  for (const [a,b,c,f] of [[5,7,9,0.3],[6,8,10,0.3],[11,13,15,1],[12,14,16,1]]) if(!kp[a]) { const p=spPt(f); kp[a]=kp[b]=kp[c]=[...p,0]; }
  let tail = null;
  if (extra.length) { const t = extra.map(e=>limb(e,onPath)).sort((a,b)=>b.len-a.len)[0]; tail = { tip: gp(t.tip), base: g(t.root) }; }
  const tips = E.map(e => { const p = walk(e); return { tip: g(e), join: g(p[p.length-1]), len: p.length*s, thick: D[p[Math.floor(p.length/2)]]*s }; });
  return { bbox, tips, kp, headR, tail: tail && tail.tip, tailBase: tail && tail.base, neck: g(neckG), pelvis: g(pelvis),
           debug: { w, h, s, x0, y0, pad, skeleton: S, mask } };
}
// Hybrid: ML gives the 17 body joints; the skeleton gives extra limbs (tail) that ML has no slot for.
function findTail(heur, kp) {
  if (!heur || !heur.tips || !kp) return null;
  const ys = kp.map(p=>p[1]); const H = Math.max(...ys) - Math.min(...ys) + 1;
  const ends = [0,9,10,15,16].map(i=>kp[i]);
  const shY = (kp[5][1]+kp[6][1])/2, hipY = (kp[11][1]+kp[12][1])/2;
  const torsoX = (kp[5][0]+kp[6][0]+kp[11][0]+kp[12][0])/4;
  let best = null, bs = 0;
  for (const t of heur.tips) {
    const dmin = Math.min(...ends.map(p=>Math.hypot(p[0]-t.tip[0], p[1]-t.tip[1])));
    const nearElbowKnee = Math.min(...[7,8,13,14].map(i=>Math.hypot(kp[i][0]-t.tip[0], kp[i][1]-t.tip[1])));
    if (dmin < 0.08*H || nearElbowKnee < 0.05*H) continue;   // that tip is a hand, foot or the head
    if (t.tip[1] < shY) continue;                              // tails hang from the lower body
    if (t.len < 0.12*H) continue;
    const sc = t.len * (1 + Math.abs(t.tip[0]-torsoX)/H);
    if (sc > bs) { bs = sc; best = t; }
  }
  if (!best) return null;
  // base: point on the line hip-centre -> tip, at the body edge (approx. the join point)
  return { tip: best.tip, base: best.join };
}
root.detectSkeleton = detectSkeleton; root.findTail = findTail;
if (typeof module !== 'undefined') module.exports = { detectSkeleton, findTail };
})(typeof window !== 'undefined' ? window : globalThis);
