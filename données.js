/* MODE DUEL DE CARTES contre l'IA. Utilise donnees.js (POOL, ATT, MATRICE, LIB, SPEC, RARETES, POSTES...) */
const SC=v=>v<=10?v*10:v;            // accepte les stats 1-10 (donnees.js) ou 0-100 (nouveau barème)
const FAT=.12, ALEA=10, SHOW0=true;  // perte par point de fatigue ; hasard +/- ; stats visibles au départ
const POSTURES={pl:'Plaquage',mo:'Mobilité',an:'Anticipation',co:'Contest'};
const CONTRE={Percussion:'pl',Duel:'mo',Passe:'an',Conservation:'co',PiedTactique:'mo',PiedPression:'an'}; // posture qui contre chaque action
const rnd=(a,b)=>a+Math.random()*(b-a), pick=l=>l[Math.floor(Math.random()*l.length)], $=id=>document.getElementById(id);
const JOUEURS=()=>POOL; // à remplacer plus tard par les joueurs Supabase / Excel
let G=null, sel=null, SHOW=SHOW0;

/* ---------- calculs ---------- */
const val=(c,k)=>SC(c.st[k])*(1-FAT*c.f);
const spec=(c,k)=>(SPEC[c.sp]||[]).includes(k)?SPEC_BONUS:0;
const pwr=(c,a)=>val(c,ATT[a].s)+spec(c,a);
const best=c=>Math.max(...Object.keys(ATT).map(a=>pwr(c,a)));
const mk=j=>({...j,f:0});

/* ---------- IA ---------- */
function iaAttaque(){ // choisit une carte fraîche et forte, puis une action (cachée au joueur)
  const c=pick(G.ia.slice().sort((x,y)=>best(y)-best(x)).slice(0,3));
  const ks=Object.keys(ATT), dist=G.pos;
  const w=ks.map(a=>{let x=Math.pow(pwr(c,a),3);if(ATT[a].kick)x*=dist>60?2:dist<30?.1:.6;return x});
  let t=Math.random()*w.reduce((x,y)=>x+y,0),i=0;while((t-=w[i])>0&&i<ks.length-1)i++;
  G.iaCard=c;G.iaAct=ks[i];
}
function iaDefend(aC){ // l'IA voit la carte, pas l'action : elle devine l'action probable
  const probable=Object.keys(ATT).sort((x,y)=>pwr(aC,y)-pwr(aC,x))[0];
  const p=Math.random()<.55?CONTRE[probable]:pick(Object.keys(POSTURES));
  return [pick(G.ia.slice().sort((x,y)=>val(y,p)-val(x,p)).slice(0,3)),p];
}

/* ---------- déroulement ---------- */
function setup(){
  const sels=POSTES.map(([n,p])=>`<label>${n} · ${p}<br><select id="s${n}">${JOUEURS().filter(j=>j.num===n).map(j=>`<option value="${j.id}">${j.nom} (${RARETES[j.rar].n})</option>`).join('')}</select></label>`).join('');
  $('app').innerHTML=`<h1>Rugby Cards · Duel</h1><div class="pn"><h2>Compose ton XV de départ</h2><div class="row">${sels}</div><p class="row"><button class="sec" onclick="alea()">Tirage aléatoire</button><button onclick="lancer()">Lancer le match</button></p></div>`;
}
function alea(){POSTES.forEach(([n])=>{const s=$('s'+n);s.selectedIndex=Math.floor(Math.random()*s.options.length)})}
function lancer(){
  const me=POSTES.map(([n])=>mk(JOUEURS().find(j=>j.id===$('s'+n).value)));
  const ia=POSTES.map(([n])=>mk(pick(JOUEURS().filter(j=>j.num===n))));
  G={me,ia,score:[0,0],tour:1,pos:50,poss:'me',last:"Coup d'envoi : tu as le ballon au milieu du terrain.",mt:0};
  debut();
}
function debut(){
  if(G.tour>2*PAR_MI_TEMPS)return fin();
  if(G.tour===PAR_MI_TEMPS+1&&!G.mt){G.mt=1;G.pos=50;G.poss='ia';G.last="Mi-temps : l'IA donne le coup d'envoi."}
  sel=null;if(G.poss==='ia')iaAttaque();
  render();
}
function choisir(id){sel=G.me.find(c=>c.id===id);render()}
function jouer(k){
  if(!sel)return;
  const me=G.poss==='me';
  if(me){const [dC,dP]=iaDefend(sel);resoudre(true,sel,k,dC,dP)}
  else resoudre(false,G.iaCard,G.iaAct,sel,k);
}
function resoudre(me,aC,aA,dC,dP){
  const a=ATT[aA],A=pwr(aC,aA)+MATRICE[a.s][dP]+rnd(-ALEA,ALEA),D=val(dC,dP)+spec(dC,dP),d=A-D;
  let m=0,res,garde,essai=false;
  if(d>0){m=Math.round(a.g[0]+(a.g[1]-a.g[0])*Math.min(1,d/40));res="réussi"}
  else if(d>-15){m=a.kick?Math.round(a.g[0]/2):Math.round(rnd(0,2));res="raté de peu"}
  else res="ballon perdu";
  garde=a.kick?(d>0&&!!a.press&&Math.random()<.4):d>-15;
  const sens=me?1:-1;let pos=G.pos+sens*m;
  if(a.kick)pos=Math.max(3,Math.min(97,pos));else if(me?pos>=100:pos<=0)essai=true;
  const att=me?"Tu attaques":"L'IA attaque";
  let txt=`${att} : ${aC.nom} (${LIB[aA]}) contre ${dC.nom} (${POSTURES[dP]}) → ${res}${m?`, +${m} m`:""}.${garde||essai?"":" Possession perdue."}`;
  if(essai){
    const xv=me?G.me:G.ia,b=xv.reduce((x,y)=>SC(y.st.tb)>SC(x.st.tb)?y:x),ok=Math.random()*100<Math.min(95,TIR_BASE+TIR_K*SC(b.st.tb)/10);
    G.score[me?0:1]+=5+(ok?2:0);G.pos=50;G.poss=me?'ia':'me';
    txt+=` ESSAI ! ${b.nom} ${ok?"transforme":"manque la transformation"}.`;
  }else{G.pos=pos;if(!garde)G.poss=me?'ia':'me'}
  [...G.me,...G.ia].forEach(c=>c.f=Math.max(0,c.f-.5));
  [aC,dC].forEach(c=>c.f=Math.min(3,c.f+1));
  G.last=txt;G.tour++;debut();
}
function fin(){
  const [a,b]=G.score;
  $('app').innerHTML=`<h1>Fin du match</h1><div class="pn"><div class="score"><b>Toi ${a}</b><b>IA ${b}</b></div><p class="res">${a>b?"Victoire !":a<b?"Défaite.":"Match nul."}</p><p>${G.last}</p><button onclick="setup()">Rejouer</button></div>`;
}

/* ---------- affichage ---------- */
function carte(c,o={}){
  const st=SHOW?`<small>${['pu','vi','te','pi','pl','mo','an','co'].map(k=>k+' '+Math.round(SC(c.st[k]))).join(' ')}</small>`:'';
  return `<div class="card${o.sel?' sel':''}${o.click?'':' fixe'}" style="--c:${RARETES[c.rar].c}" ${o.click?`tabindex="0" onclick="choisir('${c.id}')" onkeydown="if(event.key==='Enter')choisir('${c.id}')"`:''}><b>${c.nom}</b><small>${c.num} · ${c.poste}</small><small>${c.sp}</small>${st}<div class="fat"><i style="width:${c.f/3*100}%"></i></div></div>`;
}
function render(){
  const me=G.poss==='me',dist=Math.round(me?100-G.pos:G.pos),mt=G.tour>PAR_MI_TEMPS?2:1,n=G.tour-(mt-1)*PAR_MI_TEMPS;
  const btns=me?Object.keys(LIB).map(a=>`<button ${sel?'':'disabled'} onclick="jouer('${a}')">${LIB[a]}</button>`)
    :Object.entries(POSTURES).map(([k,v])=>`<button ${sel?'':'disabled'} onclick="jouer('${k}')">${v}</button>`);
  $('app').innerHTML=`<h1>Rugby Cards · Duel</h1>
  <div class="pn"><div class="score"><b>Toi ${G.score[0]}</b><span>Mi-temps ${mt} · action ${n}/${PAR_MI_TEMPS} · ${me?"tu attaques":"tu défends"} · ${dist} m de l'en-but</span><b>IA ${G.score[1]}</b></div>
  <div class="terrain"><i style="left:${G.pos}%"></i></div><p class="res">${G.last}</p></div>
  <div class="pn"><div class="duel"><div>${sel?carte(sel):'<div class="vide">Choisis une carte ci-dessous</div>'}</div><div class="vs">VS</div>
  <div>${me?'<div class="vide">Défenseur adverse : choix caché</div>':carte(G.iaCard)+'<small>Action de l\'IA : cachée</small>'}</div></div>
  <h2 style="margin-top:12px">${me?"Choisis ton action":"Choisis ta posture de défense"}</h2><div class="row">${btns.join('')}</div></div>
  <div class="pn"><div class="row" style="justify-content:space-between"><h2>Ton effectif (la fatigue baisse les stats)</h2><button class="sec" onclick="SHOW=!SHOW;render()">${SHOW?"Masquer":"Afficher"} les stats</button></div>
  <div class="hand">${G.me.map(c=>carte(c,{click:1,sel:c===sel})).join('')}</div></div>`;
}
setup();
