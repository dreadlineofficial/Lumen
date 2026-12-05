/* Lumen Chess engine.
   A complete chess engine written for Lumen: 0x88 board, legal move generation, Zobrist hashing,
   tapered piece-square evaluation (PeSTO values) with bishop pair and endgame mop-up,
   iterative deepening alpha-beta (PVS) with a transposition table, null-move pruning, late-move
   reductions, killer/history move ordering, check extensions and quiescence search.
   Used two ways: loaded on the page (rules, SAN, game state) and as a Web Worker (the bots think here,
   so the board never freezes). */
function ChessEngine(ttBits){
'use strict';
const P=1,N=2,B=3,R=4,Q=5,K=6;
const CAP=1,EPF=2,CAS=4,DBL=8;
const MATE=30000,INF=32000,MAXPLY=96;
const board=new Int8Array(128);
let side=0,castle=0,ep=-1,half=0,full=1,hLo=0,hHi=0,phase=0;
const kingSq=new Int32Array(2),mg=new Int32Array(2),eg=new Int32Array(2),cnt=new Int32Array(16);

/* ---------- Zobrist keys (fixed seed, so hashes match between page and worker) ---------- */
let seed=0x2545F491;const rnd=()=>{seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;return seed|0};
const ZL=new Int32Array(16*128),ZH=new Int32Array(16*128);for(let i=0;i<ZL.length;i++){ZL[i]=rnd();ZH[i]=rnd()}
const ZSL=rnd(),ZSH=rnd(),ZCL=new Int32Array(16),ZCH=new Int32Array(16),ZEL=new Int32Array(128),ZEH=new Int32Array(128);
for(let i=0;i<16;i++){ZCL[i]=rnd();ZCH[i]=rnd()}for(let i=0;i<128;i++){ZEL[i]=rnd();ZEH[i]=rnd()}

/* ---------- evaluation tables (PeSTO, a8 first) ---------- */
const MGV=[0,82,337,365,477,1025,0],EGV=[0,94,281,297,512,936,0],PHI=[0,0,1,1,2,4,0];
const MGT=[null,
[0,0,0,0,0,0,0,0,98,134,61,95,68,126,34,-11,-6,7,26,31,65,56,25,-20,-14,13,6,21,23,12,17,-23,-27,-2,-5,12,17,6,10,-25,-26,-4,-4,-10,3,3,33,-12,-35,-1,-20,-23,-15,24,38,-22,0,0,0,0,0,0,0,0],
[-167,-89,-34,-49,61,-97,-15,-107,-73,-41,72,36,23,62,7,-17,-47,60,37,65,84,129,73,44,-9,17,19,53,37,69,18,22,-13,4,16,13,28,19,21,-8,-23,-9,12,10,19,17,25,-16,-29,-53,-12,-3,-1,18,-14,-19,-105,-21,-58,-33,-17,-28,-19,-23],
[-29,4,-82,-37,-25,-42,7,-8,-26,16,-18,-13,30,59,18,-47,-16,37,43,40,35,50,37,-2,-4,5,19,50,37,37,7,-2,-6,13,13,26,34,12,10,4,0,15,15,15,14,27,18,10,4,15,16,0,7,21,33,1,-33,-3,-14,-21,-13,-12,-39,-21],
[32,42,32,51,63,9,31,43,27,32,58,62,80,67,26,44,-5,19,26,36,17,45,61,16,-24,-11,7,26,24,35,-8,-20,-36,-26,-12,-1,9,-7,6,-23,-45,-25,-16,-17,3,0,-5,-33,-44,-16,-20,-9,-1,11,-6,-71,-19,-13,1,17,16,7,-37,-26],
[-28,0,29,12,59,44,43,45,-24,-39,-5,1,-16,57,28,54,-13,-17,7,8,29,56,47,57,-27,-27,-16,-16,-1,17,-2,1,-9,-26,-9,-10,-2,-4,3,-3,-14,2,-11,-2,-5,2,14,5,-35,-8,11,2,8,15,-3,1,-1,-18,-9,10,-15,-25,-31,-50],
[-65,23,16,-15,-56,-34,2,13,29,-1,-20,-7,-8,-4,-38,-29,-9,24,2,-16,-20,6,22,-22,-17,-20,-12,-27,-30,-25,-14,-36,-49,-1,-27,-39,-46,-44,-33,-51,-14,-14,-22,-46,-44,-30,-15,-27,1,7,-8,-64,-43,-16,9,8,-15,36,12,-54,8,-28,24,14]];
const EGT=[null,
[0,0,0,0,0,0,0,0,178,173,158,134,147,132,165,187,94,100,85,67,56,53,82,84,32,24,13,5,-2,4,17,17,13,9,-3,-7,-7,-8,3,-1,4,7,-6,1,0,-5,-1,-8,13,8,8,10,13,0,2,-7,0,0,0,0,0,0,0,0],
[-58,-38,-13,-28,-31,-27,-63,-99,-25,-8,-25,-2,-9,-25,-24,-52,-24,-20,10,9,-1,-9,-19,-41,-17,3,22,22,22,11,8,-18,-18,-6,16,25,16,17,4,-18,-23,-3,-1,15,10,-3,-20,-22,-42,-20,-10,-5,-2,-20,-23,-44,-29,-51,-23,-15,-22,-18,-50,-64],
[-14,-21,-11,-8,-7,-9,-17,-24,-8,-4,7,-12,-3,-13,-4,-14,2,-8,0,-1,-2,6,0,4,-3,9,12,9,14,10,3,2,-6,3,13,19,7,10,-3,-9,-12,-3,8,10,13,3,-7,-15,-14,-18,-7,-1,4,-9,-15,-27,-23,-9,-23,-5,-9,-16,-5,-17],
[13,10,18,15,12,12,8,5,11,13,13,11,-3,3,8,3,7,7,7,5,4,-3,-5,-3,4,3,13,1,2,1,-1,2,3,5,8,4,-5,-6,-8,-11,-4,0,-5,-1,-7,-12,-8,-16,-6,-6,0,2,-9,-9,-11,-3,-9,2,3,-1,-5,-13,4,-20],
[-9,22,22,27,27,19,10,20,-17,20,32,41,58,25,30,0,-20,6,9,49,47,35,19,9,3,22,24,45,57,40,57,36,-18,28,19,47,31,34,39,23,-16,-27,15,6,9,17,10,5,-22,-23,-30,-16,-16,-23,-36,-32,-33,-28,-22,-43,-5,-32,-20,-41],
[-74,-35,-18,-18,-11,15,4,-17,-12,17,14,17,17,38,23,11,10,17,23,15,20,45,44,13,-8,22,24,27,26,33,26,3,-18,-4,21,24,27,23,9,-11,-19,-3,11,21,23,16,7,-9,-27,-11,4,13,14,4,-5,-17,-53,-34,-21,-11,-28,-14,-24,-43]];
const MG=new Int16Array(16*128),EG=new Int16Array(16*128);
for(let t=1;t<=6;t++)for(let r=0;r<8;r++)for(let f=0;f<8;f++){const sq=r*16+f;
  MG[t*128+sq]=MGV[t]+MGT[t][(7-r)*8+f];EG[t*128+sq]=EGV[t]+EGT[t][(7-r)*8+f];
  MG[(t|8)*128+sq]=MGV[t]+MGT[t][r*8+f];EG[(t|8)*128+sq]=EGV[t]+EGT[t][r*8+f]}

const NDIR=[33,31,18,14,-33,-31,-18,-14],KDIR=[16,-16,1,-1,17,15,-17,-15],BDIR=[17,15,-17,-15],RDIR=[16,-16,1,-1];
const CMASK=new Int8Array(128).fill(15);CMASK[4]=12;CMASK[0]=13;CMASK[7]=14;CMASK[0x74]=3;CMASK[0x70]=7;CMASK[0x77]=11;

function add(p,sq){board[sq]=p;const i=p*128+sq;hLo^=ZL[i];hHi^=ZH[i];const c=p>>3;mg[c]+=MG[i];eg[c]+=EG[i];phase+=PHI[p&7];cnt[p]++}
function del(sq){const p=board[sq],i=p*128+sq;board[sq]=0;hLo^=ZL[i];hHi^=ZH[i];const c=p>>3;mg[c]-=MG[i];eg[c]-=EG[i];phase-=PHI[p&7];cnt[p]--}

/* ---------- position setup ---------- */
const START='rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';
const hisL=new Int32Array(1200),hisH=new Int32Array(1200);let hp=0;
function setFen(fen){board.fill(0);mg.fill(0);eg.fill(0);cnt.fill(0);phase=0;hLo=0;hHi=0;
  const [pos,s,c,e,h,f]=fen.trim().split(/\s+/);let r=7,fl=0;
  for(const ch of pos){if(ch==='/'){r--;fl=0;continue}if(ch>='1'&&ch<='8'){fl+=+ch;continue}
    const t='pnbrqk'.indexOf(ch.toLowerCase())+1,p=t|(ch===ch.toLowerCase()?8:0);const sq=r*16+fl;add(p,sq);if(t===K)kingSq[p>>3]=sq;fl++}
  side=s==='b'?1:0;castle=0;if(c&&c!=='-'){if(c.includes('K'))castle|=1;if(c.includes('Q'))castle|=2;if(c.includes('k'))castle|=4;if(c.includes('q'))castle|=8}
  ep=e&&e!=='-'?(e.charCodeAt(0)-97)+(e.charCodeAt(1)-49)*16:-1;half=+h||0;full=+f||1;
  hLo^=ZCL[castle];hHi^=ZCH[castle];if(ep>=0){hLo^=ZEL[ep];hHi^=ZEH[ep]}if(side){hLo^=ZSL;hHi^=ZSH}
  hp=0;hisL[hp]=hLo;hisH[hp]=hHi;hp++;sp=0}
function getFen(){let s='';for(let r=7;r>=0;r--){let e=0;for(let f=0;f<8;f++){const p=board[r*16+f];if(!p){e++;continue}if(e){s+=e;e=0}const ch=' pnbrqk'[p&7];s+=p&8?ch:ch.toUpperCase()}if(e)s+=e;if(r)s+='/'}
  let c=(castle&1?'K':'')+(castle&2?'Q':'')+(castle&4?'k':'')+(castle&8?'q':'');return`${s} ${side?'b':'w'} ${c||'-'} ${ep>=0?sqName(ep):'-'} ${half} ${full}`}
const sqName=sq=>'abcdefgh'[sq&7]+((sq>>4)+1);

/* ---------- attacks ---------- */
function attacked(sq,by){
  if(by===0){let s=sq-15;if(!(s&0x88)&&board[s]===P)return true;s=sq-17;if(!(s&0x88)&&board[s]===P)return true}
  else{let s=sq+15;if(!(s&0x88)&&board[s]===(P|8))return true;s=sq+17;if(!(s&0x88)&&board[s]===(P|8))return true}
  const o=by<<3;
  for(let i=0;i<8;i++){let s=sq+NDIR[i];if(!(s&0x88)&&board[s]===(N|o))return true;s=sq+KDIR[i];if(!(s&0x88)&&board[s]===(K|o))return true}
  for(let i=0;i<4;i++){const d=BDIR[i];let s=sq+d;while(!(s&0x88)){const p=board[s];if(p){if(p===(B|o)||p===(Q|o))return true;break}s+=d}}
  for(let i=0;i<4;i++){const d=RDIR[i];let s=sq+d;while(!(s&0x88)){const p=board[s];if(p){if(p===(R|o)||p===(Q|o))return true;break}s+=d}}
  return false}
const inCheck=()=>attacked(kingSq[side],side^1);

/* ---------- move generation (pseudo-legal; legality checked after making) ---------- */
const enc=(f,t,pr,fl)=>f|(t<<7)|(pr<<14)|(fl<<17);
function gen(buf,n,caps){const us=side,o=us<<3,them=(us^1)<<3;
  for(let sq=0;sq<128;sq++){if(sq&0x88){sq+=7;continue}const p=board[sq];if(!p||(p&8)!==o)continue;const t=p&7;
    if(t===P){const d=us?-16:16,last=us?0:7,first=us?6:1,to=sq+d;
      if(!(to&0x88)&&!board[to]){if((to>>4)===last){buf[n++]=enc(sq,to,Q,0);if(!caps){buf[n++]=enc(sq,to,N,0);buf[n++]=enc(sq,to,R,0);buf[n++]=enc(sq,to,B,0)}}
        else if(!caps){buf[n++]=enc(sq,to,0,0);if((sq>>4)===first&&!board[to+d])buf[n++]=enc(sq,to+d,0,DBL)}}
      for(let k=0;k<2;k++){const x=sq+(k?d+1:d-1);if(x&0x88)continue;const q=board[x];
        if(q&&(q&8)===them){if((x>>4)===last){buf[n++]=enc(sq,x,Q,CAP);if(!caps){buf[n++]=enc(sq,x,N,CAP);buf[n++]=enc(sq,x,R,CAP);buf[n++]=enc(sq,x,B,CAP)}}else buf[n++]=enc(sq,x,0,CAP)}
        else if(x===ep)buf[n++]=enc(sq,x,0,CAP|EPF)}
      continue}
    if(t===N||t===K){const D=t===N?NDIR:KDIR;for(let i=0;i<8;i++){const x=sq+D[i];if(x&0x88)continue;const q=board[x];if(!q){if(!caps)buf[n++]=enc(sq,x,0,0)}else if((q&8)===them)buf[n++]=enc(sq,x,0,CAP)}
      if(t===K&&!caps){
        if(us===0&&sq===4){if(castle&1&&!board[5]&&!board[6]&&board[7]===R&&!attacked(4,1)&&!attacked(5,1)&&!attacked(6,1))buf[n++]=enc(4,6,0,CAS);
          if(castle&2&&!board[3]&&!board[2]&&!board[1]&&board[0]===R&&!attacked(4,1)&&!attacked(3,1)&&!attacked(2,1))buf[n++]=enc(4,2,0,CAS)}
        if(us===1&&sq===0x74){if(castle&4&&!board[0x75]&&!board[0x76]&&board[0x77]===(R|8)&&!attacked(0x74,0)&&!attacked(0x75,0)&&!attacked(0x76,0))buf[n++]=enc(0x74,0x76,0,CAS);
          if(castle&8&&!board[0x73]&&!board[0x72]&&!board[0x71]&&board[0x70]===(R|8)&&!attacked(0x74,0)&&!attacked(0x73,0)&&!attacked(0x72,0))buf[n++]=enc(0x74,0x72,0,CAS)}}
      continue}
    const D=t===B?BDIR:t===R?RDIR:KDIR,nd=t===Q?8:4;
    for(let i=0;i<nd;i++){const d=D[i];let x=sq+d;while(!(x&0x88)){const q=board[x];if(!q){if(!caps)buf[n++]=enc(sq,x,0,0)}else{if((q&8)===them)buf[n++]=enc(sq,x,0,CAP);break}x+=d}}}
  return n}

/* ---------- make / unmake ---------- */
const uCap=new Int8Array(1200),uCas=new Int8Array(1200),uEp=new Int16Array(1200),uHalf=new Int16Array(1200),uL=new Int32Array(1200),uH=new Int32Array(1200),uMov=new Int8Array(1200);let sp=0;
function make(m){const f=m&127,t=(m>>7)&127,pr=(m>>14)&7,fl=m>>17,us=side;const p=board[f];
  uCas[sp]=castle;uEp[sp]=ep;uHalf[sp]=half;uL[sp]=hLo;uH[sp]=hHi;uMov[sp]=p;
  if(ep>=0){hLo^=ZEL[ep];hHi^=ZEH[ep];ep=-1}hLo^=ZCL[castle];hHi^=ZCH[castle];
  let cap=0;if(fl&EPF){const cs=t+(us?16:-16);cap=board[cs];del(cs)}else if(board[t]){cap=board[t];del(t)}
  uCap[sp]=cap;sp++;
  del(f);add(pr?(pr|(us<<3)):p,t);
  if(fl&CAS){if(t>f){const rp=board[f+3];del(f+3);add(rp,f+1)}else{const rp=board[f-4];del(f-4);add(rp,f-1)}}
  if(fl&DBL){ep=f+(us?-16:16);hLo^=ZEL[ep];hHi^=ZEH[ep]}
  castle&=CMASK[f]&CMASK[t];hLo^=ZCL[castle];hHi^=ZCH[castle];
  if((p&7)===K)kingSq[us]=t;
  half=((p&7)===P||cap)?0:half+1;if(us)full++;
  side^=1;hLo^=ZSL;hHi^=ZSH;hisL[hp]=hLo;hisH[hp]=hHi;hp++}
function unmake(m){const f=m&127,t=(m>>7)&127,fl=m>>17;hp--;side^=1;const us=side;sp--;const p=uMov[sp];
  if(fl&CAS){if(t>f){const rp=board[f+1];del(f+1);add(rp,f+3)}else{const rp=board[f-1];del(f-1);add(rp,f-4)}}
  del(t);add(p,f);const cap=uCap[sp];if(cap){if(fl&EPF)add(cap,t+(us?16:-16));else add(cap,t)}
  if((p&7)===K)kingSq[us]=f;if(us)full--;
  castle=uCas[sp];ep=uEp[sp];half=uHalf[sp];hLo=uL[sp];hHi=uH[sp]}
function makeNull(){uCas[sp]=castle;uEp[sp]=ep;uHalf[sp]=half;uL[sp]=hLo;uH[sp]=hHi;sp++;if(ep>=0){hLo^=ZEL[ep];hHi^=ZEH[ep];ep=-1}side^=1;hLo^=ZSL;hHi^=ZSH;half++;hisL[hp]=hLo;hisH[hp]=hHi;hp++}
function unmakeNull(){hp--;sp--;side^=1;castle=uCas[sp];ep=uEp[sp];half=uHalf[sp];hLo=uL[sp];hHi=uH[sp]}

const tmp=new Int32Array(256);
function legal(){const n=gen(tmp,0,false),out=[];const us=side;for(let i=0;i<n;i++){const m=tmp[i];make(m);if(!attacked(kingSq[us],side))out.push(m);unmake(m)}return out}

/* ---------- evaluation ---------- */
function material(c){const o=c<<3;return cnt[N|o]*3+cnt[B|o]*3+cnt[R|o]*5+cnt[Q|o]*9}
function insufficient(){if(cnt[P]||cnt[P|8]||cnt[R]||cnt[R|8]||cnt[Q]||cnt[Q|8])return false;
  const w=cnt[N]+cnt[B],b=cnt[N|8]+cnt[B|8];return w<=1&&b<=1}
function evaluate(){const us=side,them=us^1;if(insufficient())return 0;
  const ph=phase>24?24:phase;let s=((mg[us]-mg[them])*ph+(eg[us]-eg[them])*(24-ph))/24|0;
  if(cnt[B|(us<<3)]>=2)s+=35;if(cnt[B|(them<<3)]>=2)s-=35;
  // mop-up: with a clear material edge and few pieces left, drive the lone king to the edge and walk ours closer
  if(ph<=8){const mu=material(us),mt=material(them);
    if(mu>=mt+4&&!cnt[P|(them<<3)])s+=mop(kingSq[us],kingSq[them]);else if(mt>=mu+4&&!cnt[P|(us<<3)])s-=mop(kingSq[them],kingSq[us])}
  return s+12}
function mop(win,lose){const lf=lose&7,lr=lose>>4,cd=Math.max(3-lf,lf-4)+Math.max(3-lr,lr-4),dist=Math.abs((win&7)-lf)+Math.abs((win>>4)-lr);return cd*12+(14-dist)*6}

/* ---------- search ---------- */
let TTB=ttBits||20,TTM=(1<<TTB)-1;
let ttK=new Int32Array(1<<TTB),ttM=new Int32Array(1<<TTB),ttS=new Int16Array(1<<TTB),ttD=new Int8Array(1<<TTB),ttF=new Int8Array(1<<TTB);
function ttResize(bits){if(bits===TTB)return;TTB=bits;TTM=(1<<TTB)-1;ttK=new Int32Array(1<<TTB);ttM=new Int32Array(1<<TTB);ttS=new Int16Array(1<<TTB);ttD=new Int8Array(1<<TTB);ttF=new Int8Array(1<<TTB)}
const EXACT=1,LOWER=2,UPPER=3;
const moveBuf=new Int32Array(256*MAXPLY),scoreBuf=new Int32Array(256*MAXPLY);
const killers=new Int32Array(MAXPLY*2),hist=new Int32Array(16*128);
const LMR=[];for(let d=0;d<64;d++){LMR.push(new Int8Array(64));for(let i=0;i<64;i++)LMR[d][i]=d&&i?Math.floor(0.6+Math.log(d)*Math.log(i)/2.2):0}
let nodes=0,stop=false,deadline=0,maxNodes=0;
const VAL=[0,100,320,330,500,900,2000];

function repetition(){for(let i=hp-3;i>=0&&i>=hp-1-half;i-=2)if(hisL[i]===hLo&&hisH[i]===hHi)return true;return false}
function timeUp(){if((nodes&2047)===0&&(Date.now()>=deadline||(maxNodes&&nodes>=maxNodes)))stop=true;return stop}

function quiesce(alpha,beta,ply){nodes++;if(timeUp())return 0;
  const chk=inCheck();let stand=-INF;
  if(!chk){stand=evaluate();if(stand>=beta)return stand;if(stand>alpha)alpha=stand;if(ply>=MAXPLY-1)return stand}
  else if(ply>=MAXPLY-1)return evaluate();
  const base=ply*256;const n=gen(moveBuf,base,!chk)-base;
  for(let i=0;i<n;i++){const m=moveBuf[base+i],t=(m>>7)&127;const v=(m>>17)&EPF?P:board[t]&7;scoreBuf[base+i]=VAL[v]*10-(board[m&127]&7)+((m>>14)&7?8000:0)}
  let best=stand,legalN=0;const us=side;
  for(let i=0;i<n;i++){let bi=i;for(let j=i+1;j<n;j++)if(scoreBuf[base+j]>scoreBuf[base+bi])bi=j;
    const m=moveBuf[base+bi];moveBuf[base+bi]=moveBuf[base+i];moveBuf[base+i]=m;const sc=scoreBuf[base+bi];scoreBuf[base+bi]=scoreBuf[base+i];scoreBuf[base+i]=sc;
    // delta pruning: even winning this piece can't lift us to alpha
    if(!chk&&!((m>>14)&7)&&stand+VAL[(m>>17)&EPF?P:board[(m>>7)&127]&7]+200<alpha)continue;
    make(m);if(attacked(kingSq[us],side)){unmake(m);continue}legalN++;
    const s=-quiesce(-beta,-alpha,ply+1);unmake(m);if(stop)return 0;
    if(s>best){best=s;if(s>alpha){alpha=s;if(s>=beta)return s}}}
  if(chk&&!legalN)return -MATE+ply;
  return best}

function search(depth,alpha,beta,ply,nullOk){
  if(ply&&(half>=100||repetition()||insufficient()))return 0;
  const chk=inCheck();if(chk)depth++;
  if(depth<=0)return quiesce(alpha,beta,ply);
  nodes++;if(timeUp())return 0;if(ply>=MAXPLY-2)return evaluate();
  const pv=beta-alpha>1;
  // mate distance pruning
  if(ply){const a=Math.max(alpha,-MATE+ply),b=Math.min(beta,MATE-ply-1);if(a>=b)return a}
  const ti=hLo&TTM;let ttMove=0;
  if(ttK[ti]===hHi){ttMove=ttM[ti];if(!pv&&ttD[ti]>=depth){let s=ttS[ti];if(s>MATE-200)s-=ply;else if(s<-MATE+200)s+=ply;
    const f=ttF[ti];if(f===EXACT||(f===LOWER&&s>=beta)||(f===UPPER&&s<=alpha))return s}}
  const us=side;let ev=0;
  if(!pv&&!chk){ev=evaluate();
    if(depth<=6&&ev-90*depth>=beta&&Math.abs(beta)<MATE-200)return ev; // reverse futility
    if(nullOk&&depth>=3&&ev>=beta&&material(us)>3){const r=3+(depth>>2);makeNull();const s=-search(depth-1-r,-beta,-beta+1,ply+1,false);unmakeNull();if(stop)return 0;if(s>=beta)return s>MATE-200?beta:s}}
  // internal iterative deepening when there's no hash move on a PV node
  if(pv&&!ttMove&&depth>=5){search(depth-3,alpha,beta,ply,true);if(ttK[ti]===hHi)ttMove=ttM[ti]}
  const base=ply*256;const n=gen(moveBuf,base,false)-base;const k1=killers[ply*2],k2=killers[ply*2+1];
  for(let i=0;i<n;i++){const m=moveBuf[base+i];let s;
    if(m===ttMove)s=1e8;else if((m>>17)&CAP){const v=(m>>17)&EPF?P:board[(m>>7)&127]&7;s=1e7+VAL[v]*10-(board[m&127]&7)}
    else if((m>>14)&7)s=9e6;else if(m===k1)s=8e6;else if(m===k2)s=7e6;else s=hist[board[m&127]*128+((m>>7)&127)];
    scoreBuf[base+i]=s}
  let best=-INF,bestMove=0,legalN=0,flag=UPPER;const a0=alpha;
  const futile=!pv&&!chk&&depth<=3&&ev+120*depth<=alpha;
  for(let i=0;i<n;i++){let bi=i;for(let j=i+1;j<n;j++)if(scoreBuf[base+j]>scoreBuf[base+bi])bi=j;
    const m=moveBuf[base+bi];moveBuf[base+bi]=moveBuf[base+i];moveBuf[base+i]=m;const ms=scoreBuf[base+bi];scoreBuf[base+bi]=scoreBuf[base+i];scoreBuf[base+i]=ms;
    const quiet=!((m>>17)&CAP)&&!((m>>14)&7);
    make(m);if(attacked(kingSq[us],side)){unmake(m);continue}legalN++;
    const gives=inCheck();
    if(futile&&quiet&&!gives&&legalN>1){unmake(m);continue}
    // late move pruning: at low depth, skip quiet moves sorted near the end
    if(!pv&&!chk&&quiet&&!gives&&depth<=3&&legalN>4+depth*depth*2&&best>-MATE+200){unmake(m);continue}
    let s;
    if(legalN===1)s=-search(depth-1,-beta,-alpha,ply+1,true);
    else{let r=0;if(depth>=3&&quiet&&!chk&&!gives&&legalN>3){r=LMR[Math.min(depth,63)][Math.min(legalN,63)];if(pv)r--;if(m===k1||m===k2)r--;if(r<0)r=0;if(r>depth-2)r=depth-2}
      s=-search(depth-1-r,-alpha-1,-alpha,ply+1,true);
      if(s>alpha&&r)s=-search(depth-1,-alpha-1,-alpha,ply+1,true);
      if(s>alpha&&s<beta)s=-search(depth-1,-beta,-alpha,ply+1,true)}
    unmake(m);if(stop)return 0;
    if(s>best){best=s;bestMove=m;if(s>alpha){alpha=s;flag=EXACT;
      if(s>=beta){flag=LOWER;if(quiet){if(killers[ply*2]!==m){killers[ply*2+1]=killers[ply*2];killers[ply*2]=m}const hi=board[m&127]*128+((m>>7)&127);hist[hi]+=depth*depth;if(hist[hi]>6e6)for(let x=0;x<hist.length;x++)hist[x]>>=1}break}}}}
  if(!legalN)return chk?-MATE+ply:0;
  let st=best;if(st>MATE-200)st+=ply;else if(st<-MATE+200)st-=ply;
  if(ttK[ti]!==hHi||depth>=ttD[ti]||flag===EXACT){ttK[ti]=hHi;ttM[ti]=bestMove;ttS[ti]=st;ttD[ti]=depth;ttF[ti]=flag}
  return best}

function pvLine(maxLen){const line=[];let n=0;const made=[];
  while(n<maxLen){const ti=hLo&TTM;if(ttK[ti]!==hHi)break;const m=ttM[ti];if(!m)break;const ok=legal().includes(m);if(!ok)break;line.push(m);make(m);made.push(m);n++;if(repetition())break}
  while(made.length)unmake(made.pop());return line}

/* think: iterative deepening. opts: {time ms, depth, nodes, onInfo} → {move, score, depth, nodes, pv} */
function think(opts={}){const t0=Date.now();deadline=t0+(opts.time||1000);maxNodes=opts.nodes||0;stop=false;nodes=0;
  killers.fill(0);for(let i=0;i<hist.length;i++)hist[i]>>=2;
  const roots=legal();if(!roots.length)return{move:0,score:inCheck()?-MATE:0,depth:0,nodes:0,pv:[]};
  let best=roots[0],bestScore=0,done=0;const maxD=Math.min(opts.depth||64,MAXPLY-10);
  for(let d=1;d<=maxD;d++){
    let s,a=-INF,b=INF;if(d>=5){a=bestScore-40;b=bestScore+40}
    for(;;){s=search(d,a,b,0,true);if(stop)break;if(s<=a){a=Math.max(-INF,a-200);if(a<-MATE+500)a=-INF}else if(s>=b){b=Math.min(INF,b+200);if(b>MATE-500)b=INF}else break}
    if(stop&&d>1)break;
    const ti=hLo&TTM;if(ttK[ti]===hHi&&ttM[ti]&&roots.includes(ttM[ti]))best=ttM[ti];bestScore=s;done=d;
    opts.onInfo?.({depth:d,score:s,nodes,time:Date.now()-t0,pv:pvLine(8).map(uci)});
    if(Math.abs(s)>MATE-200&&d>=6)break; // found a forced mate
    if(Date.now()-t0>(opts.time||1000)*0.55)break; // the next depth won't finish in time
  }
  return{move:best,score:bestScore,depth:done,nodes,pv:pvLine(10)}}

/* every legal move with an exact score at a small depth (the weaker bots pick from these) */
function scoreAll(depth){deadline=Date.now()+60000;maxNodes=0;stop=false;nodes=0;const out=[];const us=side;
  for(const m of legal()){make(m);const s=-search(depth-1,-INF,INF,1,true);unmake(m);out.push({move:m,score:s})}return out}

/* ---------- notation ---------- */
function uci(m){return sqName(m&127)+sqName((m>>7)&127)+(((m>>14)&7)?' nbrq'[(m>>14)&7]:'')}
function fromUci(s){for(const m of legal())if(uci(m)===s)return m;return 0}
function san(m){const f=m&127,t=(m>>7)&127,pr=(m>>14)&7,fl=m>>17,p=board[f]&7;let s='';
  if(fl&CAS)s=t>f?'O-O':'O-O-O';
  else{if(p===P){if(fl&CAP)s='abcdefgh'[f&7]+'x';s+=sqName(t);if(pr)s+='='+' NBRQ'[pr]}
    else{s=' PNBRQK'[p];const others=legal().filter(x=>x!==m&&((x>>7)&127)===t&&(board[x&127]&7)===p);
      if(others.length){const sf=others.some(x=>((x&127)&7)===(f&7)),sr=others.some(x=>((x&127)>>4)===(f>>4));
        if(!sf)s+='abcdefgh'[f&7];else if(!sr)s+=(f>>4)+1;else s+=sqName(f)}
      if(fl&CAP)s+='x';s+=sqName(t)}}
  make(m);const c=inCheck();const mate=c&&!legal().length;unmake(m);return s+(mate?'#':c?'+':'')}

function perft(d){if(!d)return 1;const n=gen(moveBuf,d*256,false)-d*256;let c=0;const us=side;
  for(let i=0;i<n;i++){const m=moveBuf[d*256+i];make(m);if(!attacked(kingSq[us],side))c+=perft(d-1);unmake(m)}return c}

setFen(START);
return{START,setFen,getFen,legal,make,unmake,inCheck,think,scoreAll,uci,fromUci,san,perft,evaluate,ttResize,insufficient,
  get side(){return side},get half(){return half},get hash(){return hLo+':'+hHi},repetition,
  board:()=>Array.from({length:64},(_,i)=>board[(i>>3)*16+(i&7)]),
  isCapture:m=>!!((m>>17)&CAP),isCastle:m=>!!((m>>17)&CAS),isEp:m=>!!((m>>17)&EPF),from:m=>{const s=m&127;return(s>>4)*8+(s&7)},to:m=>{const s=(m>>7)&127;return(s>>4)*8+(s&7)},promo:m=>(m>>14)&7,
  stop:()=>{stop=true},MATE}
}

/* ---------- worker mode: the bots ---------- */
if(typeof WorkerGlobalScope!=='undefined'&&self instanceof WorkerGlobalScope){
  const E=ChessEngine(20);
  // bots: depth/time limits plus a human-like amount of randomness at the lower levels
  const BOTS={
    1:{depth:1,noise:220,blunder:.22},
    2:{depth:2,noise:110,blunder:.08},
    3:{depth:3,noise:45,blunder:.02},
    4:{depth:5,time:900,noise:14},
    5:{depth:9,time:2200,noise:4},
    6:{depth:64,time:6500,tt:22}};
  // a few strong, well-known openings so stronger bots don't repeat the same game
  const BOOK=['e2e4 e7e5 g1f3 b8c6 f1b5 a7a6 b5a4 g8f6 e1g1 f8e7','e2e4 c7c5 g1f3 d7d6 d2d4 c5d4 f3d4 g8f6 b1c3 a7a6','e2e4 c7c5 g1f3 b8c6 d2d4 c5d4 f3d4 g8f6 b1c3 e7e5',
    'e2e4 e7e6 d2d4 d7d5 b1c3 g8f6 c1g5 f8e7','e2e4 c7c6 d2d4 d7d5 b1c3 d5e4 c3e4 c8f5','d2d4 d7d5 c2c4 e7e6 b1c3 g8f6 c1g5 f8e7','d2d4 g8f6 c2c4 e7e6 b1c3 f8b4 e2e3 e8g8',
    'd2d4 g8f6 c2c4 g7g6 b1c3 f8g7 e2e4 d7d6 g1f3 e8g8','c2c4 e7e5 b1c3 g8f6 g1f3 b8c6 g2g3 d7d5','g1f3 d7d5 g2g3 g8f6 f1g2 e7e6 e1g1 f8e7','e2e4 e7e5 g1f3 b8c6 f1c4 f8c5 c2c3 g8f6 d2d3 d7d6',
    'd2d4 d7d5 c2c4 c7c6 g1f3 g8f6 b1c3 d5c4 a2a4 c8f5','e2e4 d7d6 d2d4 g8f6 b1c3 g7g6 c1e3 f8g7','d2d4 g8f6 c2c4 c7c5 d4d5 e7e6 b1c3 e6d5 c4d5 d7d6'];
  function bookMove(moves){const played=moves.join(' ');const opts=BOOK.filter(l=>l.startsWith(played)&&l.length>played.length).map(l=>l.slice(played.length).trim().split(' ')[0]).filter(Boolean);
    return opts.length?opts[Math.floor(Math.random()*opts.length)]:null}
  const gauss=()=>{let u=0,v=0;while(!u)u=Math.random();while(!v)v=Math.random();return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v)};
  self.onmessage=e=>{const {id,cmd,start,moves=[],level=3,time}=e.data;
    E.setFen(start||E.START);for(const u of moves){const m=E.fromUci(u);if(!m)break;E.make(m)}
    if(cmd==='hint'){const r=E.think({time:time||1500,depth:12});self.postMessage({id,move:r.move?E.uci(r.move):null,score:r.score,depth:r.depth});return}
    const bot=BOTS[level]||BOTS[3];
    if(level>=4&&moves.length<12&&Math.random()<(level===6?.85:.7)){const b=bookMove(moves);if(b&&E.fromUci(b)){setTimeout(()=>self.postMessage({id,move:b,book:true}),350+Math.random()*500);return}}
    if(bot.depth<=3){const all=E.scoreAll(bot.depth);let pick;
      if(Math.random()<bot.blunder&&all.length>1){const sorted=all.slice().sort((a,b)=>b.score-a.score);pick=sorted[Math.min(sorted.length-1,1+Math.floor(Math.random()*Math.min(6,sorted.length-1)))]}
      else{let bs=-Infinity;for(const x of all){const mateIt=x.score>E.MATE-200;const s=x.score+(mateIt&&level>1?0:gauss()*bot.noise);if(s>bs){bs=s;pick=x}}}
      setTimeout(()=>self.postMessage({id,move:E.uci(pick.move),score:pick.score,depth:bot.depth}),300+Math.random()*500);return}
    E.ttResize(bot.tt||20);const t0=Date.now();
    const r=E.think({time:bot.time,depth:bot.depth,onInfo:i=>self.postMessage({id,info:i})});
    let move=r.move;
    if(bot.noise>4&&Math.abs(r.score)<E.MATE-200){const all=E.scoreAll(3);const top=Math.max(...all.map(x=>x.score));const near=all.filter(x=>x.score>=top-bot.noise&&x.score>-E.MATE+200);
      if(near.length>1&&Math.random()<.35)move=near[Math.floor(Math.random()*near.length)].move}
    const wait=Math.max(0,400-(Date.now()-t0));
    setTimeout(()=>self.postMessage({id,move:E.uci(move),score:r.score,depth:r.depth,nodes:r.nodes}),wait)};
}
if(typeof module!=='undefined')module.exports=ChessEngine;
