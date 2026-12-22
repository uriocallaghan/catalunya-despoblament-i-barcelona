fetch("../data/diners.json").then(r=>r.json()).then(function(D){
"use strict";
const {RM,$,$$,fmt,pct,C,cap,kParse,OZ,sizeOf,pw,drawOn,crosshair,yGrid,xAxis,nearest,endLabels,seg,CLEARS}=Comu;
const S=Comu.series(D), {R,RED,INK,MUTED,LINE,LAND}=C;
const YL=+D.sal[D.sal.length-1][0];
const ipcY=S.yAvg(S.ipc), gE=S.yAvg(S.goldEur);
const price=y=>S.habY(y,2), sal=y=>S.salY.get(y).ct;
const rentY=new Map(D.rent.map(r=>[r[0],r[1]]));
const cagr=(a,b,n)=>Math.pow(b/a,1/n)-1;
// Ritmes dels últims deu anys, que fem servir com a hipòtesi de futur
const Y10=YL-10;
const INF=cagr(ipcY(Y10),ipcY(YL),10), HAB=cagr(price(Y10),price(YL),10), SALG=cagr(sal(Y10),sal(YL),10);
const k1=v=>v>=1e6?fmt(v/1e6,1)+' M':fmt(Math.round(v));
const eur=v=>k1(v)+' €';
$('#upd').textContent=`L’últim any complet que comparteixen les sèries és el ${YL}. Les simulacions parteixen d’aquest any`;

/* ---------- el teu ingrés ---------- */
let NET=2000, SAV=50000, RET=.05;
const RR=()=>(1+RET)/(1+INF)-1;   // rendiment real dels estalvis
const redraw=[];
function bindAmount(selector, min, max, initial, update){
  const field=$(selector);
  let current=initial;
  field.addEventListener('input',()=>{
    const raw=field.value.trim();
    if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(raw)) return;
    const value=Number(raw.replace(/\./g,'').replace(',','.'));
    if(value<min || value>max) return;
    current=value;
    update(value);
    redraw.forEach(f=>f());
  });
  field.addEventListener('change',()=>{ field.value=fmt(current,Number.isInteger(current)?0:2); });
}
bindAmount('#net',300,50000,NET,value=>{ NET=value; });
bindAmount('#sav',0,1e8,SAV,value=>{ SAV=value; });
$('#ret').addEventListener('input',e=>{ RET=+e.target.value/100; $('#retV').textContent=fmt(RET*100,1).replace(',0','')+'%'; $('[data-sg="mine"]').textContent=`el meu ${$('#retV').textContent}`; redraw.forEach(f=>f()); });

/* =========== 1. EL TEU SOU EN ALTRES UNITATS =========== */
// El mateix poder de compra (descomptant l'IPC) l'any 2000 i avui
function units(){
  const N=NET*12, then=N*ipcY(2000)/ipcY(YL), R0=D.rent[0][0], thenR=N*ipcY(R0)/ipcY(YL);
  return [
    {n:'metres quadrats de pis',s:'a l’any, sense gastar res',a:then/price(2000),b:N/price(YL),y0:2000,d:1},
    {n:'grams d’or',s:'a l’any',a:then/(gE(2000)/OZ),b:N/(gE(YL)/OZ),y0:2000,d:0},
    {n:'mesos de lloguer',s:'mitjà a Barcelona, amb un any d’ingressos',a:thenR/rentY.get(R0),b:N/rentY.get(YL),y0:R0,d:1},
    {n:'poder de compra',s:'segons la cistella de consum de l’IPC',a:1,b:1,y0:2000,d:1,ipc:true},
  ];
}
function drawUnits(){
  const U=units(), box=$('#units'); box.innerHTML='';
  U.forEach(u=>{ const m=Math.max(u.a,u.b), el=document.createElement('div'); el.className='u';
    el.innerHTML=`<div class="uh"><b>${u.ipc?'=':fmt(u.b,u.d)}</b> ${u.n}</div><div class="us">${u.s}</div>
      <div class="ub"><span style="width:${100*u.a/m}%;background:${LAND}"></span><em>${u.y0}: ${u.ipc?'igual':fmt(u.a,u.d)}</em></div>
      <div class="ub"><span style="width:${100*u.b/m}%;background:${u.ipc?MUTED:RED}"></span><em>${YL}: ${u.ipc?'igual':fmt(u.b,u.d)}</em></div>`;
    box.appendChild(el); });
  const m2=U[0];
  $('#leadExample').textContent=`Per comparar els dos anys, ajustem els ingressos amb l’índex de preus de consum (IPC) de Catalunya. Així, ${fmt(NET)} € del ${YL} compren la mateixa cistella de béns i serveis que ${fmt(NET*ipcY(2000)/ipcY(YL))} € del 2000. Amb aquests mateixos diners pots comprar un ${pct(1-m2.b/m2.a,0)} menys de superfície i un ${pct(1-U[1].b/U[1].a,0)} menys d’or. Per al lloguer, la sèrie comença el ${U[2].y0}.`;
  $('#h1').textContent=`Quants metres quadrats pots pagar amb un any d’ingressos?`;
  $('#lead').textContent=`Imagina que dediques a comprar un pis tot el que guanyes en un any. Amb ${fmt(NET)} € nets al mes, el ${YL} podries pagar ${fmt(m2.b,1)} m² al preu mitjà de taxació de la província de Barcelona. El 2000, amb uns ingressos equivalents, n’hauries pogut pagar ${fmt(m2.a,1)}.`;
}
redraw.push(drawUnits);

/* =========== 2. APUJAR PREUS =========== */
let fy=2019;
function drawFreeze(shown){
  const svg=d3.select('#freeze'); const [W,H]=sizeOf(svg,697,.45,230,320); const t=18,b=24;
  const pts=d3.range(fy,YL+1).map(y=>[y,NET*ipcY(fy)/ipcY(y)]);
  const x=d3.scaleLinear().domain([2010,YL]).range([0,W-8]); const y=d3.scaleLinear().domain([0,NET*1.1]).range([H-b,t]);
  const tk=[0,.25,.5,.75,1].map(f=>f*NET);
  yGrid(svg,y,0,W,tk,v=>fmt(Math.round(v))+(v===NET?' €':''));
  xAxis(svg,x,H-b,W<500?[2010,2015,2020,2025]:d3.range(2010,YL+1,2));
  const ar=svg.append('path').attr('d',d3.area().x(d=>x(d[0])).y0(y(NET)).y1(d=>y(d[1]))(pts)).attr('fill',R[1]);
  svg.append('line').attr('x1',x(fy)).attr('x2',x(YL)).attr('y1',y(NET)).attr('y2',y(NET)).attr('stroke',MUTED).attr('stroke-dasharray','3 3');
  const ln=svg.append('path').attr('class','line').attr('d',d3.line().x(d=>x(d[0])).y(d=>y(d[1]))(pts)).attr('stroke',RED).attr('stroke-width',2.6);
  const e=pts[pts.length-1];
  svg.append('text').attr('class','lab').attr('x',x(YL)).attr('y',y(e[1])+16).attr('text-anchor','end').text(fmt(Math.round(e[1]))+' € del '+fy);
  if(!shown.freeze){ ln.attr('opacity',0); ar.attr('opacity',0); svg.node()._rv=()=>{ ln.attr('opacity',1); drawOn(ln,1200); ar.transition().delay(RM?0:900).duration(500).attr('opacity',1); }; }
  const loss=1-e[1]/NET, need=NET*ipcY(YL)/ipcY(fy);
  $('#freezeExample').textContent=`Del ${fy} al ${YL}, els preus a Catalunya han pujat un ${pct(need/NET-1,1)}. Per comprar el que compraves amb ${fmt(NET)} € al principi, al final del període necessitaries ${eur(need)} al mes. Si treballes pel teu compte, compara aquesta xifra amb el que et queda després de pagar les despeses del negoci.`;
  $('#rFreeze').innerHTML=`El ${YL}, ${fmt(NET)} € equivalen a <b>${eur(e[1])} del ${fy}</b>. Has perdut un <b>${pct(loss,1)}</b> de poder de compra.`;
}
$('#fY').addEventListener('input',e=>{ fy=+e.target.value; $('#fYr').textContent=fy; drawFreeze({freeze:true}); });
$('#fY').max=YL-1; $('#fYr').textContent=fy;
$('#freezeLede').textContent=`Tria l’any a partir del qual els teus ingressos nets es mantenen fixos. La ratlla discontínua marca l’import que cobres cada mes. La línia vermella mostra el poder de compra d’aquest import en euros de l’any que has triat.`;
redraw.push(()=>drawFreeze({freeze:true}));

/* =========== 2b. EL TEU COIXÍ =========== */
function drawCush(shown){
  const svg=d3.select('#cush'); const [W,H]=sizeOf(svg,697,.5,250,360); const t=18,b=24,rp=W<500?115:165;
  const pts=d3.range(0,11).map(i=>[YL+i,SAV*Math.pow(1+RR(),i),SAV/Math.pow(1+INF,i)]);
  const x=d3.scaleLinear().domain([YL,YL+10]).range([0,W-rp]); const ymax=Math.max(1,d3.max(pts,p=>Math.max(p[1],p[2])));
  const step=Math.max(1,d3.tickStep(0,ymax,5)); const y=d3.scaleLinear().domain([0,Math.ceil(ymax/step)*step]).range([H-b,t]);
  yGrid(svg,y,0,W-rp,d3.range(0,y.domain()[1]+1,step),v=>v?k1(v)+(v===y.domain()[1]?' €':''):'0');
  xAxis(svg,x,H-b,d3.range(YL,YL+11,W<500?5:2));
  const ar=svg.append('path').attr('d',d3.area().x(p=>x(p[0])).y0(p=>y(p[2])).y1(p=>y(p[1]))(pts)).attr('fill',R[0]);
  const ln=k=>d3.line().x(p=>x(p[0])).y(p=>y(p[k]));
  const p2=svg.append('path').attr('class','line').attr('d',ln(2)(pts)).attr('stroke',MUTED).attr('stroke-dasharray','4 3');
  const p1=svg.append('path').attr('class','line').attr('d',ln(1)(pts)).attr('stroke',RED).attr('stroke-width',2.8);
  const e=pts[10], rl=$('#retV').textContent;
  const L=endLabels(svg,[{y:y(e[1]),c:RED,n:W<500?'al '+rl:`invertits al ${rl}`,v:k1(e[1])},{y:y(e[2]),c:MUTED,n:W<500?'compte':'al compte (0%)',v:k1(e[2])}],W-rp+8,15,shown.cush);
  if(!shown.cush){ [p1,p2,ar].forEach(p=>p.attr('opacity',0)); svg.node()._rv=()=>{ p1.attr('opacity',1); p2.attr('opacity',1); drawOn(p1,1400); drawOn(p2,1400,150); ar.transition().delay(RM?0:1300).duration(600).attr('opacity',1); L.forEach(l=>l.transition().delay(RM?0:1500).attr('opacity',1)); }; }
  const d1=svg.append('circle').attr('r',4).attr('fill',RED).style('display','none'), d2=svg.append('circle').attr('r',4).attr('fill',MUTED).style('display','none');
  const expenses=NET*(1-sRate), runway=expenses?SAV/expenses:0;
  $('#cushExample').textContent=SAV
    ? `Ara imagina que durant deu anys no toques aquests diners ni hi afegeixes res. Si els preus pugen un ${pct(INF,1)} anual, com van fer de mitjana del ${Y10} al ${YL}, un rendiment del ${rl} equival a un ${pct(RR(),1)} anual després de la inflació. Les dues línies comparen què podries comprar en euros del ${YL}.`
    : `Aquí només comptem els diners que ja tens. Si comences amb zero euros, les dues línies coincideixen a zero perquè no hi ha cap saldo que generi interessos. El gràfic següent incorpora els ${eur(sRate*NET)} que estalviaries el primer mes.`;
  const R0=`El ${YL+10}, el poder de compra dels estalvis seria de <b>${eur(e[1])}</b> amb el rendiment triat i de <b>${eur(e[2])}</b> sense interessos. <span class="m">Toca el gràfic per consultar cada any.</span>`;
  crosshair(svg,x,t,H-b,xv=>{ const p=nearest(pts,xv); d1.style('display',null).attr('cx',x(p[0])).attr('cy',y(p[1])); d2.style('display',null).attr('cx',x(p[0])).attr('cy',y(p[2]));
    $('#rCush').innerHTML=`<b>${p[0]}</b>, en euros del ${YL}: amb el rendiment triat, <b>${eur(p[1])}</b>; al compte, ${eur(p[2])}. <span class="m">Diferència: ${eur(p[1]-p[2])}.</span>`; return p[0]; },
    ()=>{ d1.style('display','none'); d2.style('display','none'); $('#rCush').innerHTML=R0; });
  $('#rCush').innerHTML=R0;
  $('#cushTitle').textContent=SAV?`Els teus ${eur(SAV)} equivalen a ${fmt(runway,1)} mesos de despeses`:'Què passa si comences sense estalvis?';
  $('#cushLede').textContent=`Si estalvies el ${pct(sRate,0)} dels ingressos, gastes ${eur(expenses)} al mes. Dividint els estalvis per aquesta despesa obtenim quants mesos podries passar sense facturar si els preus es mantinguessin iguals. Pots canviar el percentatge d’estalvi al gràfic següent.`;
}
redraw.push(()=>drawCush({cush:true}));

/* =========== 3. LA CURSA DE L'ENTRADA =========== */
let sRate=.2, m2=70, hMode='hab', sMode='mine';
const HMODES={hab:{g:HAB,n:`com els últims deu anys (+${fmt(HAB*100,1)}% l’any)`},ipc:{g:INF,n:`com la inflació (+${fmt(INF*100,1)}% l’any)`},flat:{g:0,n:'congelats'}};
const SMODES={cash:{r:()=>0},inf:{r:()=>INF},mine:{r:()=>RET}};
const RACE_Y=15;
function race(){
  const g=HMODES[hMode].g, r=SMODES[sMode].r(), mo=RACE_Y*12;
  let sv=SAV; const pts=[[YL,sv,.3*price(YL)*m2]];
  let hit=sv>=pts[0][2]?{t:YL,v:pts[0][2]}:null;
  for(let i=1;i<=mo;i++){ const t=i/12; sv=sv*Math.pow(1+r,1/12)+sRate*NET*Math.pow(1+SALG,Math.floor((i-1)/12));
    const target=.3*price(YL)*m2*Math.pow(1+g,t); pts.push([YL+t,sv,target]); if(hit==null&&sv>=target) hit={t:YL+t,v:target}; }
  return {pts,hit};
}
function drawRace(shown){
  const svg=d3.select('#race'); const [W,H]=sizeOf(svg,697,.56,280,400); const t=18,b=24,rp=W<500?120:135;
  const {pts,hit}=race();
  const x=d3.scaleLinear().domain([YL,YL+RACE_Y]).range([0,W-rp]); const ymax=d3.max(pts,p=>Math.max(p[1],p[2]));
  const step=d3.tickStep(0,ymax,6); const y=d3.scaleLinear().domain([0,Math.ceil(ymax/step)*step]).range([H-b,t]);
  yGrid(svg,y,0,W-rp,d3.range(0,y.domain()[1]+1,step*(W<500?2:1)),v=>v?k1(v)+(v===y.domain()[1]||v+step*(W<500?2:1)>y.domain()[1]?' €':''):'0');
  xAxis(svg,x,H-b,d3.range(YL,YL+RACE_Y+1,W<500?5:3));
  const ln=k=>d3.line().x(p=>x(p[0])).y(p=>y(p[k]));
  const pT=svg.append('path').attr('class','line').attr('d',ln(2)(pts)).attr('stroke',INK).attr('stroke-dasharray','5 3');
  const pS=svg.append('path').attr('class','line').attr('d',ln(1)(pts)).attr('stroke',RED).attr('stroke-width',2.8);
  const e=pts[pts.length-1];
  const L=endLabels(svg,[{y:y(e[1]),c:RED,n:'estalvi',v:k1(e[1])},{y:y(e[2]),c:INK,n:'objectiu',v:k1(e[2])}],W-rp+8,15,true);
  if(hit){ svg.append('circle').attr('cx',x(hit.t)).attr('cy',y(hit.v)).attr('r',6).attr('fill',RED).attr('stroke','#fff').attr('stroke-width',2);
    svg.append('text').attr('class','lab').attr('x',x(hit.t)).attr('y',y(hit.v)-12).attr('text-anchor',x(hit.t)<18?'start':'middle').text(Math.floor(hit.t)); }
  if(!shown.race){ [pT,pS].forEach(p=>p.attr('opacity',0)); L.forEach(l=>l.attr('opacity',0)); svg.node()._rv=()=>{ pT.attr('opacity',1); pS.attr('opacity',1); drawOn(pT,1500); drawOn(pS,1500,200); L.forEach(l=>l.transition().delay(RM?0:1600).attr('opacity',1)); }; }
  const d1=svg.append('circle').attr('r',4).attr('fill',RED).style('display','none'), d2=svg.append('circle').attr('r',4).attr('fill',INK).style('display','none');
  const yrs=hit?hit.t-YL:null;
  const months=hit?Math.round(yrs*12):null;
  const R0=hit
    ? `Amb aquestes condicions, cobreixes l’entrada i les despeses <b>${months===0?'des del primer dia':months===1?'al cap d’un mes':'al cap de '+months+' mesos'}</b>. L’import necessari és de ${eur(hit.v)}.`
    : `Al cap de ${RACE_Y} anys et faltarien <b>${eur(e[2]-e[1])}</b> per cobrir l’entrada i les despeses.`;
  crosshair(svg,x,t,H-b,xv=>{ const p=nearest(pts,xv); d1.style('display',null).attr('cx',x(p[0])).attr('cy',y(p[1])); d2.style('display',null).attr('cx',x(p[0])).attr('cy',y(p[2]));
    const month=Math.round((p[0]-YL)*12);
    $('#rRace').innerHTML=`<b>${month===0?'Inici de la simulació':'Mes '+month+' · '+Math.floor(p[0])}</b>: tens ${eur(p[1])}; l’entrada i les despeses sumen ${eur(p[2])}. <span class="m">${p[1]>=p[2]?'Ja hi ets.':`Et falten ${eur(p[2]-p[1])}.`}</span>`; return p[0]; },
    ()=>{ d1.style('display','none'); d2.style('display','none'); $('#rRace').innerHTML=R0; });
  $('#rRace').innerHTML=R0;
  $('#raceTitle').textContent=yrs===0 ? 'Ja tens prou estalvis per a l’entrada i les despeses' : hit ? `Podries reunir els diners per a un pis de ${m2} m² el ${Math.floor(hit.t)}` : `En ${RACE_Y} anys encara et faltarien diners per a l’entrada`;
  $('#raceLede').textContent=`Un pis de ${m2} m² al valor mitjà de taxació de la província de Barcelona costava ${eur(price(YL)*m2)} el ${YL}. Suposem que la hipoteca cobreix el 80% del preu i que els impostos i les despeses hi afegeixen un 10%. Per començar et caldria, doncs, el 30% del preu, uns ${eur(pts[0][2])}.`;
  $('#raceExample').textContent=`La línia vermella suma els estalvis inicials, els rendiments i les aportacions mensuals. Comences aportant ${eur(sRate*NET)} al mes i cada any augmentes l’aportació un ${pct(SALG,1)}, al ritme dels salaris catalans del ${Y10} al ${YL}. La línia negra segueix els diners que et caldrien per comprar el pis si el preu ${hMode==='flat'?'es mantingués estable':'pugés un '+pct(HMODES[hMode].g,1)+' anual'}.`;
  $('#planRace').textContent=`La simulació compta amb tots els estalvis disponibles. Si en reserves una part per a imprevistos, resta-la de l’import inicial i comprova com canvia el resultat per al pis de ${m2} m². Calcula també si podries pagar la quota cada mes.`;
}

seg('sr',v=>{ sRate=+v; drawCush({cush:true}); drawRace({race:true}); drawLev({lev:true}); drawLives({lives:true}); closing(); });
seg('m2',v=>{ m2=+v; drawRace({race:true}); });
seg('hg',v=>{ hMode=v; drawRace({race:true}); });
seg('sg',v=>{ sMode=v; drawRace({race:true}); });
redraw.push(()=>drawRace({race:true}));

/* =========== 4. PALANQUES =========== */
// Patrimoni real d'aquí a deu anys (euros d'avui): estalvi anual que creix amb l'ingrés real i rendeix r real
const wealth=({inc=NET*12,s=sRate,gi=0,r=RR(),extra=0,from=0})=>{ let w=SAV; for(let t=1;t<=10;t++){ const i=inc*Math.pow(1+gi,t-1)+(t>from?extra*12:0); w=w*(1+r)+i*s; } return w; };
function drawLev(shown){
  const svg=d3.select('#lev'); const W=pw(svg,697);
  const base=wealth({});
  const L=[
    {n:'Rendiment real d’un punt més',d:wealth({r:RR()+.01})-base},
    {n:'Estalviar cinc punts més dels ingressos',d:wealth({s:sRate+.05})-base},
    {n:'Guanyar un 25% més des de l’inici',d:wealth({inc:NET*12*1.25})-base},
    {n:'Ingressos reals un 5% més alts cada any',d:wealth({gi:.05})-base},
    {n:'Producte de 500 €/mes a partir del 3r any',d:wealth({extra:500,from:2})-base},
    {n:'Un segon sou a partir del 5è any',d:wealth({extra:NET,from:4})-base},
  ].sort((a,b)=>b.d-a.d);
  const rh=W<500?54:44, lw=W<500?0:260, H=L.length*rh+10;
  svg.attr('viewBox',`0 0 ${W} ${H}`).attr('width',W).attr('height',H); svg.selectAll('*').remove();
  const x=d3.scaleLinear().domain([0,d3.max(L,d=>d.d)]).range([lw,W-70]);
  L.forEach((d,i)=>{ const y0=i*rh+(W<500?18:10);
    svg.append('text').attr('class','ax').attr('x',W<500?0:lw-10).attr('y',W<500?y0-5:y0+11).attr('text-anchor',W<500?'start':'end').style('font-size',W<500?'11.5px':'12.5px').style('fill',INK).text(d.n);
    const r=svg.append('rect').attr('x',x(0)).attr('y',y0+(W<500?0:2)).attr('height',16).attr('rx',2).attr('fill',i===0?RED:R[2]).attr('width',shown.lev?x(d.d)-x(0):0);
    r.datum(d); const tx=svg.append('text').attr('class','lab').attr('x',x(d.d)+6).attr('y',y0+(W<500?13:15)).text('+'+eur(d.d)).attr('opacity',shown.lev?1:0);
    (svg.node()._q||(svg.node()._q=[])).push(()=>{ r.transition().delay(RM?0:i*120).duration(700).ease(d3.easeCubicOut).attr('width',x(d.d)-x(0)); tx.transition().delay(RM?0:500+i*120).attr('opacity',1); }); });
  svg.node()._rv=()=>(svg.node()._q||[]).forEach(f=>f());
  const r1=L.find(d=>d.n.startsWith('Rendiment')), iBest=L.find(d=>d.n.startsWith('Guanyar un 25%'));
  $('#levExample').textContent=`Guanyar un 25% més des del primer any hi afegiria ${eur(iBest.d)}. Si el rendiment real passés del ${pct(RR(),1)} al ${pct(RR()+.01,1)}, hi afegiries ${eur(r1.d)}. El primer canvi augmenta el que pots estalviar cada mes. El segon s’aplica a tot el capital acumulat i té més efecte com més diners tens al principi.`;
  $('#levTitle').textContent=`Què faria créixer més els estalvis en deu anys?`;
  $('#levLede').textContent=`Si mantens el poder de compra dels teus ingressos i n’estalvies el ${pct(sRate,0)}, acabaries amb ${eur(base)} en euros del ${YL}. Partim de ${eur(SAV)} i apliquem un rendiment anual del ${pct(RR(),1)} després de la inflació. Les barres mostren quant afegiria cada canvi a aquest resultat.`;
}
redraw.push(()=>drawLev({lev:true}));

/* =========== 5. CLIENTS O HORES =========== */
let keep=.6, rateH=40;
const PRICES=[{p:4,n:'App de consum',s:'4 € al mes'},{p:15,n:'Eina per a professionals',s:'15 € al mes'},{p:49,n:'Eina de nínxol per a empreses',s:'49 € al mes'},{p:250,n:'Servei a preu tancat',s:'250 € al mes'},{p:1500,n:'Servei mensual de disseny',s:'1.500 € al mes'}];
function drawDots(shown){
  const svg=d3.select('#dots'); const W=pw(svg,697); const target=NET;
  // En cèntims, una divisió exacta no s’arrodoneix cap al client següent.
  const targetCents=Math.round(target*100);
  const rows=PRICES.map(o=>({...o,n0:Math.ceil(targetCents/Math.round(keep*100*o.p))}));
  const per=rows[0].n0>6000?100:rows[0].n0>600?10:1, s=W<500?7:8, cols=Math.floor((W)/(s+2)), lh=40;
  let yy=0; const layout=rows.map(r=>{ const dots=Math.ceil(r.n0/per), h=Math.ceil(dots/cols)*(s+2); const o={...r,dots,y:yy+lh}; yy+=lh+h+18; return o; });
  const H=yy; svg.attr('viewBox',`0 0 ${W} ${H}`).attr('width',W).attr('height',H); svg.selectAll('*').remove();
  layout.forEach((r,j)=>{ svg.append('text').attr('x',0).attr('y',r.y-22).style('font-size','14px').style('font-weight',600).style('fill',INK).text(`${fmt(r.n0)} ${r.n0===1?'client':'clients'}`);
    svg.append('text').attr('class','ax').attr('x',0).attr('y',r.y-7).style('font-size','12px').text(`${r.n} · ${r.s}`);
    const g=svg.append('g').selectAll('rect').data(d3.range(r.dots)).join('rect').attr('x',i=>(i%cols)*(s+2)).attr('y',i=>r.y+Math.floor(i/cols)*(s+2)).attr('width',i=>s*Math.min(1,(r.n0-i*per)/per)).attr('height',s).attr('rx',1.5).attr('fill',j<2?R[3]:RED).attr('opacity',shown.dots?1:0);
    (svg.node()._q||(svg.node()._q=[])).push(()=>g.transition().delay(i=>RM?0:j*200+i*3).duration(200).attr('opacity',1)); });
  svg.node()._rv=()=>(svg.node()._q||[]).forEach(f=>f());
  $('#dotsKey').textContent=per>1?`Cada quadrat complet són ${per} clients; l’últim de cada grup és proporcional als que queden.`:'Cada quadrat és un client.';
  const hrs=target/keep/rateH;
  $('#dotsExample').textContent=`Perquè et quedin ${eur(target)} nets si conserves el ${pct(keep,0)} del que factures, has de facturar uns ${eur(target/keep)} al mes. A ${rows[1].s} per subscripció, això són ${fmt(rows[1].n0)} clients. Arrodonim sempre cap amunt. Un preu més alt redueix el nombre de clients necessaris, però pot fer més difícil trobar-los.`;
  $('#rDots').innerHTML=`Per tenir ${fmt(target)} € nets al mes cobrant per hores a ${fmt(rateH)} €/h, has de facturar <b>${fmt(hrs,1)} hores al mes</b>${hrs>120?': més de 120 hores, abans de reservar temps per a feina comercial, administració i vacances':''}. Amb un producte, el repte passa també per aconseguir clients i mantenir-los.`;
}
$('#dotsLede').textContent=`Si cobres per hores, el límit és el temps que pots facturar. Si vens una subscripció, pots oferir el mateix producte a molts clients. Cada fila mostra quants clients de pagament et caldrien per igualar els teus ingressos nets mensuals.`;
$('#keep').addEventListener('input',e=>{ keep=+e.target.value/100; $('#keepV').textContent=pct(keep,0); drawDots({dots:true}); });
$('#rateH').addEventListener('input',e=>{ rateH=+e.target.value; $('#rateHV').textContent=fmt(rateH)+' €/h'; drawDots({dots:true}); });
redraw.push(()=>drawDots({dots:true}));

/* =========== 6. QUÈ HA PUJAT MÉS QUE EL SOU =========== */
const B=D.rent[0][0];
const m3Y=S.yAvg(k=>S.m3.get(k));
const RANK=[
  {n:'Or',v:gE(YL)/gE(B)},
  {n:'Diners (M3)',v:m3Y(YL)/m3Y(B)},
  {n:'Lloguer a Barcelona',v:rentY.get(YL)/rentY.get(B)},
  {n:'Preus de consum',v:ipcY(YL)/ipcY(B)},
  {n:'Sou mitjà',v:sal(YL)/sal(B),hot:true},
  {n:'Pis (taxació)',v:price(YL)/price(B)},
].sort((a,b)=>b.v-a.v);
$('#rankTitle').textContent=`Què ha pujat més que el sou mitjà des del ${B}?`;
$('#rankLede').textContent=`Comparem cada valor del ${YL} amb el del ${B}, el primer any amb dades de lloguer. La marca ×1 indica que el valor es manté i ×2 vol dir que s’ha duplicat. L’escala és logarítmica, de manera que passar d’1 a 2 ocupa el mateix espai que passar de 2 a 4.`;
$('#rankExample').textContent=`En aquest període, el lloguer mitjà dels contractes nous a Barcelona ha pujat un ${pct(rentY.get(YL)/rentY.get(B)-1,0)} i el sou brut mitjà a Catalunya, un ${pct(sal(YL)/sal(B)-1,0)}. El preu de compra ja era alt el ${B}, cosa que en redueix el creixement aparent. L’M3 mesura la quantitat de diners de la zona euro, inclosos l’efectiu, els dipòsits i altres actius líquids.`;
function drawRank(shown){
  const svg=d3.select('#rank'); const W=pw(svg,697), rh=36, lw=W<500?130:200, H=RANK.length*rh+24;
  svg.attr('viewBox',`0 0 ${W} ${H}`).attr('width',W).attr('height',H); svg.selectAll('*').remove();
  const x=d3.scaleLog().domain([.8,d3.max(RANK,d=>d.v)*1.15]).range([lw,W-60]);
  svg.append('line').attr('x1',x(1)).attr('x2',x(1)).attr('y1',0).attr('y2',H-20).attr('stroke',MUTED).attr('stroke-dasharray','2 3');
  svg.append('text').attr('class','ax').attr('x',x(1)).attr('y',H-4).attr('text-anchor','middle').text(`${B} = igual`);
  RANK.forEach((d,i)=>{ const y0=i*rh+rh/2; const hot=d.hot;
    svg.append('text').attr('class','ax').attr('x',lw-12).attr('y',y0).attr('dy','.35em').attr('text-anchor','end').style('font-size','12.5px').style('fill',hot?RED:INK).style('font-weight',hot?600:null).text(d.n);
    svg.append('line').attr('x1',x(1)).attr('x2',x(d.v)).attr('y1',y0).attr('y2',y0).attr('stroke',hot?RED:R[2]).attr('stroke-width',2);
    const c=svg.append('circle').attr('cy',y0).attr('r',hot?7:5.5).attr('fill',hot?RED:R[4]).attr('cx',shown.rank?x(d.v):x(1));
    const tx=svg.append('text').attr('class','lab').attr('x',x(d.v)+(d.v>=1?11:-11)).attr('text-anchor',d.v>=1?'start':'end').attr('y',y0).attr('dy','.35em').text('×'+fmt(d.v,2)).attr('opacity',shown.rank?1:0);
    (svg.node()._q||(svg.node()._q=[])).push(()=>{ c.transition().delay(RM?0:i*120).duration(900).ease(d3.easeCubicOut).attr('cx',x(d.v)); tx.transition().delay(RM?0:700+i*120).attr('opacity',1); }); });
  svg.node()._rv=()=>(svg.node()._q||[]).forEach(f=>f());
}

/* =========== 7. MIL VIDES POSSIBLES =========== */
// Model de joc: cada any dediques una part del temps a apostes de producte. Cada aposta té una probabilitat p
// de convertir-se en un producte que et deixa M € nets al mes la resta de la dècada. El temps que no hi dediques, factures serveis.
let pWin=.1, share=.3;
const STRATS=[{k:0,n:'Només serveis'},{k:.3,n:'70% serveis, 30% producte'},{k:1,n:'Només productes'}];
function rng(seed){ return ()=>{ seed|=0; seed=seed+0x6D2B79F5|0; let t=Math.imul(seed^seed>>>15,1|seed); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
const LIVES=400;
function simulate(sh){
  const rnd=rng(12345), M=NET, out=[];
  let quit=0;
  // Comptem dècimes de llançament perquè el 30% doni exactament sis intents en deu anys.
  for(let l=0;l<LIVES;l++){ let tot=0, prod=0, acc=0, cush=SAV, s2=sh, q=false; const sv=.85+.3*rnd();   // cada vida factura una mica més o menys
    for(let yr=1;yr<=10;yr++){ const sh=s2; acc+=sh*20; while(acc>=10){ acc-=10; const u=rnd(), m=Math.exp(Math.log(.3)+rnd()*Math.log(2/.3)); if(u<pWin) prod+=M*m; }   // dues apostes l'any a temps complet; l'èxit paga entre 0,3 i 2 sous
      const inc=12*(NET*sv*(1-sh)+prod); tot+=inc;
      // Gastes el que gastes ara (el que no estalvies); si el coixí s'esgota, tornes a fer només serveis
      cush+=inc-12*NET*(1-sRate); if(cush<0&&s2>0){ s2=0; q=true; } }
    if(q) quit++; out.push(tot); }
  out.sort((a,b)=>a-b); out.quit=quit/LIVES; return out;
}
function drawLives(shown){
  const svg=d3.select('#lives'); const W=pw(svg,697), bandH=W<500?130:120, t=10, H=t+STRATS.length*bandH+26;
  svg.attr('viewBox',`0 0 ${W} ${H}`).attr('width',W).attr('height',H); svg.selectAll('*').remove();
  const base=NET*120, sims=STRATS.map(s=>simulate(s.k));
  const xmax=d3.max(sims,a=>a[a.length-1]);
  const x=d3.scaleSymlog().constant(base/4).domain([0,xmax*1.05]).range([6,W-30]);
  const ticks=[0,base/2,base,base*2,base*4,base*8].filter(v=>W>=500||![base/2,base*2,base*8].includes(v)).filter(v=>v<=xmax*1.05);
  ticks.forEach(v=>{ svg.append('line').attr('x1',x(v)).attr('x2',x(v)).attr('y1',t).attr('y2',H-22).attr('stroke',v===base?MUTED:LINE).attr('stroke-dasharray',v===base?'3 3':null);
    svg.append('text').attr('class','ax').attr('x',x(v)).attr('y',H-6).attr('text-anchor',v===0?'start':'middle').text(eur(v)); });
  const stats=[];
  STRATS.forEach((s,j)=>{ const a=sims[j], y0=t+j*bandH, cy=y0+bandH/2+18;
    const med=d3.median(a), below=a.filter(v=>v<base).length/a.length;
    stats.push({s,med,below,quit:a.quit});
    svg.append('text').attr('x',0).attr('y',y0+14).style('font-size','13px').style('font-weight',600).style('fill',s.k===share?RED:INK).text(s.n);
    svg.append('text').attr('class','ax').attr('x',0).attr('y',y0+29).text(`Mediana de deu anys · ${eur(med)}`);
    // Eixam: cada punt és una vida; s'apilen verticalment dins la franja
    const bins=new Map(), bw=4; const pts=a.map(v=>{ const bx=Math.round(x(v)/bw); const n=bins.get(bx)||0; bins.set(bx,n+1); return {v,px:x(v),n}; });
    const maxN=d3.max([...bins.values()]), sp=Math.min(4.2,(bandH-34)/maxN);
    const c=svg.append('g').selectAll('circle').data(pts).join('circle').attr('cx',d=>d.px).attr('cy',d=>cy+((d.n%2?1:-1)*Math.ceil(d.n/2))*sp).attr('r',1.9)
      .attr('fill',d=>d.v<base?MUTED:s.k===share?RED:R[3]).attr('opacity',shown.lives?1:0);
    (svg.node()._q||(svg.node()._q=[])).push(()=>c.transition().delay((d,i)=>RM?0:j*300+i*2).duration(250).attr('opacity',1));
  });
  svg.node()._rv=()=>(svg.node()._q||[]).forEach(f=>f());
  const st=stats.find(o=>o.s.k===share);
  $('#rLives').innerHTML=`<b>${st.s.n}</b> · La mediana és de ${eur(st.med)} en deu anys. És el valor central quan ordenem els resultats de menor a major. En un <b>${pct(st.below,1)}</b> dels casos guanyes menys que si mantinguessis els ingressos actuals (${eur(base)}).`+(st.quit?` <span class="m">En un ${pct(st.quit,1)} dels casos, les despeses superen els diners disponibles i deixes de llançar productes.</span>`:'');
}
$('#pWin').addEventListener('input',e=>{ pWin=+e.target.value/100; $('#pWinV').textContent=pct(pWin,0); drawLives({lives:true}); });
seg('sh',v=>{ share=+v; drawLives({lives:true}); });
redraw.push(()=>drawLives({lives:true}));

/* ---------- tancament ---------- */
function closing(){
  const U=units();
  $('#close1').textContent=`Amb ${eur(NET)} nets al mes, un any d’ingressos equival a ${fmt(U[0].b,1)} m² de pis el ${YL}. És una manera de comparar preus i ingressos. Per saber quan podries comprar, en canvi, compta la part que pots reservar després de pagar les despeses.`;
  const ent50=.3*price(YL)*50;
  $('#close2').textContent=`Si estalvies el ${pct(sRate,0)}, el primer any apartes ${eur(NET*sRate*12)}. Per veure què depèn de tu i què depèn del mercat, prova primer de canviar el percentatge que estalvies. Després torna a la xifra inicial i canvia només el ritme al qual pugen els pisos.`;
}
redraw.push(closing);

Comu.boot([drawUnits,drawFreeze,drawCush,drawRace,drawLev,drawDots,drawRank,drawLives,closing],[['freeze'],['cush'],['race'],['lev'],['dots',.15],['rank'],['lives',.2]]);
}).catch(e=>{ console.error(e); document.body.insertAdjacentHTML("beforeend","<p style=\"padding:2rem\">No s’han pogut carregar les dades.</p>"); });
