// @ts-nocheck
/* Tema 11: CH[11] = {intro, sections, init}. Moved verbatim from src/legacy/chapters.js in F5;
   the 11.2 practice chart was replaced by src/chart/practice.ts in C1.
   Shared helpers come from window.PER (src/core/per.ts). */
import { sg } from "../tema-10-teoria/index.js";
import { initPractice, practiceHTML } from "../../chart/practice.ts";
const {$,$$,CH,boatTop,r,n360,deg,pm,rad}=PER;

/* ================= TEMA 11 · CARTA ================= */
const dc=x=>String(x).replace(".",",");
const hhNorm=v=>{const m=v.trim().replace(/[.,h ]/,":").match(/^(\d{1,2}):(\d{2})$/);return m?m[1].padStart(2,"0")+":"+m[2]:v.trim()};
const DRILLS={
 rarv:{name:"Ra → Rv (de aguja a verdadero)",gen(){const ra=r(0,359),dm=r(-6,4)||-2,dv=r(-5,5);const ct=dm+dv;return{q:`Gobiernas Ra = ${deg(ra)}. dm = ${sg(dm)}, Δ = ${pm(dv)}. ¿Rv?`,ans:n360(ra+ct),unit:"°",steps:`Ct = dm + Δ = ${pm(dm)} ${pm(dv)} = ${pm(ct)}\nRv = Ra + Ct = ${deg(ra)} ${pm(ct)} = ${deg(ra+ct)}`}}},
 rvra:{name:"Rv → Ra (de verdadero a aguja)",gen(){const rv=r(0,359),dm=r(-6,4)||-3,dv=r(-5,5);const ct=dm+dv;return{q:`Necesitas Rv = ${deg(rv)}. dm = ${sg(dm)}, Δ = ${pm(dv)}. ¿Ra a gobernar?`,ans:n360(rv-ct),unit:"°",steps:`Ct = ${pm(dm)} ${pm(dv)} = ${pm(ct)}\nRa = Rv − Ct = ${deg(rv)} − (${pm(ct)}) = ${deg(rv-ct)}`}}},
 enf:{name:"Ct y Δ por enfilación",gen(){const dvv=r(0,359),dm=r(-5,3)||-2,dv=r(-6,6)||3;const ct=dm+dv;const da=n360(dvv-ct);return{q:`Una enfilación tiene Dv = ${deg(dvv)} en la carta. La observas a Da = ${deg(da)}. dm = ${sg(dm)}. ¿Desvío Δ?`,ans:dv,unit:"°",signed:true,steps:`Ct = Dv − Da = ${deg(dvv)} − ${deg(da)} = ${pm(ct)}\nΔ = Ct − dm = ${pm(ct)} − (${pm(dm)}) = ${pm(dv)}`}}},
 marc:{name:"Marcación → Dv",gen(){const rv=r(0,359),m=r(10,170),br=Math.random()<.5;const M=br?-m:m;return{q:`Navegas a Rv = ${deg(rv)} y ves un faro por la marcación ${m}° ${br?"Br":"Er"}. ¿Dv del faro?`,ans:n360(rv+M),unit:"°",steps:`M = ${pm(M)} (${br?"babor, negativa":"estribor, positiva"})\nDv = Rv + M = ${deg(rv)} ${pm(M)} = ${deg(rv+M)}`}}},
 da2dv:{name:"Da (aguja) → Dv",gen(){const da=r(0,359),dm=r(-6,4)||-1,dv=r(-5,5);const ct=dm+dv;return{q:`Tomas Da = ${deg(da)} con la aguja. dm = ${sg(dm)}, Δ (para tu Ra) = ${pm(dv)}. ¿Dv para trazar?`,ans:n360(da+ct),unit:"°",steps:`Ct = ${pm(dm)} ${pm(dv)} = ${pm(ct)}\nDv = Da + Ct = ${deg(da)} ${pm(ct)} = ${deg(da+ct)}`}}},
 eta:{name:"Hora de llegada (D = V·t)",gen(){const v=r(5,16),d=+(r(30,240)/10).toFixed(1),h=r(7*60,16*60);const t=d/v*60;const hh=m=>{m=((Math.round(m)%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0")};return{q:`A las ${hh(h)} estás a ${String(d).replace(".",",")} mn del destino, navegando a ${v} nudos. ¿Hora de llegada? (hh:mm)`,ans:hh(h+t),unit:"",time:true,steps:`t = D / V = ${dc(d)} / ${v} = ${dc((d/v).toFixed(3))} h = ${Math.round(t)} min\nHora = ${hh(h)} + ${Math.round(t)} min = ${hh(h+t)}`}}},
 dm:{name:"Actualizar la dm a 2026",gen(){const y=r(1995,2015),dm0=r(-180,120),ch=r(5,9)*(Math.random()<.7?1:-1);const yrs=2026-y,tot=dm0+ch*yrs;const f=m=>`${Math.floor(Math.abs(m)/60)}°${String(Math.abs(m)%60).padStart(2,"0")}′ ${m>=0?"E":"W"}`;return{q:`La rosa indica dm ${y} = ${f(dm0)}, variación anual ${Math.abs(ch)}′ ${ch>0?"E":"W"}. ¿dm en 2026? (grados decimales, W negativo)`,ans:+(tot/60).toFixed(2),unit:"°",signed:true,tol:.1,steps:`Años = 2026 − ${y} = ${yrs}\nCambio = ${yrs} × ${ch>0?"+":"−"}${Math.abs(ch)}′ = ${ch*yrs>0?"+":"−"}${Math.abs(ch*yrs)}′\ndm = ${dm0>=0?"+":"−"}${Math.abs(dm0)}′ ${ch*yrs>0?"+":"−"} ${Math.abs(ch*yrs)}′ = ${tot<0?"−":""}${Math.abs(tot)}′ = ${f(tot)}  (${tot<0?"−":""}${dc(Math.abs(tot/60).toFixed(2))}°)`}}},
 sonda:{name:"Sonda en el momento (marea + presión)",gen(){const sc=+(r(10,80)/10).toFixed(1),hm=+(r(20,320)/100).toFixed(2),p=r(990,1030);const corr=(1013-p)/100;const res=sc+hm+corr;return{q:`Sonda en carta ${String(sc).replace(".",",")} m, altura de marea ${String(hm).replace(".",",")} m, presión ${p} hPa. ¿Sonda en el momento? (m)`,ans:+res.toFixed(2),unit:" m",tol:.03,steps:`Corrección por presión ≈ (1013 − ${p}) cm = ${corr>=0?"+":"−"}${dc(Math.abs(corr).toFixed(2))} m\nSonda = ${dc(sc)} + ${dc(hm)} ${corr>=0?"+":"−"} ${dc(Math.abs(corr).toFixed(2))} = ${dc(res.toFixed(2))} m`}}},
 abt:{name:"Abatimiento → Rs",gen(){const rv=r(0,359),a=r(3,10),er=Math.random()<.5;const A=er?-a:a;return{q:`Rv = ${deg(rv)}, viento por ${er?"estribor":"babor"} que produce ${a}° de abatimiento. ¿Rumbo de superficie (Rs)?`,ans:n360(rv+A),unit:"°",steps:`Viento por ${er?"Er → abatimiento negativo":"Br → abatimiento positivo"}: Abt = ${pm(A)}\nRs = Rv + Abt = ${deg(rv)} ${pm(A)} = ${deg(rv+A)}`}}},
 cor:{name:"Corriente → rumbo efectivo",gen(){const rv=r(0,359),v=r(5,12),rc=r(0,359),ic=+(r(10,30)/10).toFixed(1);const x=v*Math.sin(rad(rv))+ic*Math.sin(rad(rc)),y=v*Math.cos(rad(rv))+ic*Math.cos(rad(rc));const ref=n360(Math.atan2(x,y)*180/Math.PI),vef=Math.hypot(x,y);return{q:`Rv = ${deg(rv)}, velocidad ${v} nudos. Corriente Rc = ${deg(rc)}, Ihc = ${String(ic).replace(".",",")} nudos. ¿Rumbo efectivo?`,ans:Math.round(ref),unit:"°",tol:1.5,steps:`Traza tu vector de ${v} mn al ${deg(rv)} y, desde su extremo, ${dc(ic)} mn al ${deg(rc)}.\nCálculo: E = ${dc(x.toFixed(2)).replace("-","−")}, N = ${dc(y.toFixed(2)).replace("-","−")}\nRef = ${deg(ref)}   ·   Vef = ${dc(vef.toFixed(1))} nudos`}}}
};
CH[11]={
intro:"Cuatro preguntas sobre la carta 25-C del Estrecho y hace falta acertar dos. Son siempre del mismo tipo y se resuelven con un método fijo: aquí practicarlas rinde más que en ningún otro tema. El trazado de verdad hay que hacerlo a mano, con instrumentos.",
sections:[
["instr","Instrumentos y método",`
<div class="grid3">
<div class="panel"><h4>Compás de puntas</h4><p>Medir distancias: abres sobre los dos puntos y lo llevas a la <b>escala de latitudes</b> (lateral), a la misma altura. 1′ = 1 mn.</p></div>
<div class="panel"><h4>Transportador</h4><p>Medir y trazar rumbos y demoras. Se alinea con un meridiano o un paralelo.</p></div>
<div class="panel"><h4>Regla paralela / cartabón</h4><p>Trasladar una dirección desde la rosa o un meridiano hasta tu punto.</p></div>
<div class="panel"><h4>Lápiz y goma</h4><p>Blando (2B) y fino. Traza solo lo necesario y borra al terminar cada ejercicio.</p></div>
<div class="panel"><h4>Calculadora</h4><p>No programable, para D = V·t y las horas.</p></div>
<div class="panel"><h4>La dm</h4><p>Si el enunciado da la dm (o la «variación local»), usa esa. Si no la da, o dice «la dm de la carta», actualízala al año del enunciado con los datos de la rosa: en 2026 sale ≈ <b>0° 23′ W</b>.</p></div>
</div>`],
["practica","Carta de práctica interactiva",practiceHTML()],
["trazado","Trazado paso a paso",`
<ul>
<li>En la carta los <b>meridianos</b> son rectas verticales con su longitud en los bordes de arriba y abajo; los <b>paralelos</b>, rectas horizontales con la latitud en los bordes laterales. En el hemisferio norte la latitud crece hacia arriba; la longitud W crece de derecha a izquierda (la E, al revés).</li>
<li>En las escalas, cada celda es <b>1′</b>, dividida en cinco de <b>0,2′</b>.</li>
<li><b>Transportador rectangular</b>: ángulos de 0° a 360° en el borde y líneas N-S y E-W dentro. Su centro se pone en el barco o en el faro, <b>orientado al norte</b> (alguna línea paralela o encima de un meridiano o paralelo).</li>
</ul>
<div class="tablewrap"><table>
<tr><th>Tarea</th><th>Cómo</th></tr>
<tr><td>Coordenadas de un punto (opción A)</td><td>Borde superior o inferior del transportador tangente al punto, bien orientado; donde corta la escala lateral, la latitud. Con el borde lateral, la longitud en la escala de arriba o abajo.</td></tr>
<tr><td>Coordenadas de un punto (opción B)</td><td>Con el compás, distancia del punto al paralelo (o meridiano) más próximo; se lleva a la escala y se lee.</td></tr>
<tr><td>Situar unas coordenadas</td><td>Al revés: transportador en la latitud exacta de la escala lateral y se traza el paralelo; en la longitud exacta de la escala de abajo, el meridiano. El cruce es el punto.</td></tr>
<tr><td>Medir una distancia</td><td>Compás sobre los dos puntos y a la escala de latitudes a esa altura. Si es larga, toma 10 millas en la escala y ve marcándolas sobre la línea, midiendo luego el resto.</td></tr>
<tr><td>Medir un rumbo</td><td>Centro del transportador en el punto de salida, orientado al norte; el rumbo se lee donde la línea corta el borde.</td></tr>
<tr><td>Trazar un rumbo</td><td>Centro en el punto, orientado; marca el valor en el borde y une. Traza en el sentido de avance del barco.</td></tr>
</table></div>
<div class="grid2">
<div class="panel"><h4>Punta Paloma → Punta Malabata</h4><p>Salida HRB 09:15, 6 nudos, dm 1° W, Δ 2° W. Rv medido ≈ <b>185°</b>; Ct = −1° − 2° = −3°; Ra = 185° − (−3°) = <b>188°</b>. Distancia 14,9 mn; t = 14,9 / 6 = 2,48 h = 2 h 29 min; llegada <b>11:44</b>.</p></div>
<div class="panel"><h4>Pasar a 3 millas de Cabo Espartel</h4><p>Desde l 36° 00,0′ N, L 006° 05,0′ W, dejándolo por babor, Ct +2°. Arco de 3 mn con centro en el faro y tangente desde la situación por su lado de fuera: Rv <b>160°</b> → Ra = 160° − 2° = <b>158°</b>. La otra tangente (≈ 137°) dejaría el faro por estribor, al contrario de lo que pide el enunciado.</p></div>
<div class="panel"><h4>Fórmula del tiempo</h4><p><span class="formula">t = D / V</span> · <span class="formula">D = V · t</span> · <span class="formula">V = D / t</span>. Hora de llegada = hora de salida + t.</p></div>
</div>`],
["situar","Situarse y mareas paso a paso",`
<ul>
<li><b>Trazar una demora</b>: igual que un rumbo, pero el centro del transportador va en la estrellita del <b>faro</b>, orientado al norte, y la marca queda en el lado contrario al que vas a trazar. Con la regla unes la marca con el faro y trazas desde el faro <b>hacia el mar</b> (el ángulo opuesto).</li>
<li><b>Trazar una enfilación u oposición</b>: el borde de la regla sobre las estrellitas de los dos faros.</li>
<li><b>Trazar una distancia</b>: con el compás, la distancia en la escala de latitudes a la altura del faro, y un arco con centro en el faro.</li>
</ul>
<div class="grid2">
<div class="panel"><h4>Estima desde Punta Cires</h4><p>HRB 16:00 a 2 mn al N verdadero de Pta. Cires (l 35° 56,6′ N, L 005° 28,9′ W). Ra 284°, Ct −4° → Rv <b>280°</b>, 7 nudos. En 1 h 30 min navegas 10,5 mn sobre el Rv: a las 17:30, s/e <b>l 35° 58,4′ N, L 005° 41,7′ W</b>.</p></div>
<div class="panel"><h4>Dos demoras: Pta. Europa y Pta. Almina</h4><p>Ct −4°. Da Europa 013° → Dv <b>009°</b>; Da Almina 150° → Dv <b>146°</b>. Desde cada faro se traza la opuesta (189° y 326°): situación observada <b>l 36° 00,0′ N, L 005° 22,0′ W</b>.</p></div>
<div class="panel"><h4>Ct por una oposición</h4><p>Entre Isla de Tarifa y Pta. Cires, con los dos faros en línea, uno por la proa y otro por la popa. En la carta, la Dv de Tarifa desde esa línea es 311°; la aguja da 315°. Ct = Dv − Da = 311° − 315° = <b>−4°</b>.</p></div>
<div class="panel"><h4>Ct con la dm de la carta</h4><p>Rosa: 2° 50′ W en 2005, 7′ E por año. Año 2026: 21 × 7′ = 147′ = 2° 27′ E; dm = −2° 50′ + 2° 27′ = <b>−0° 23′</b> (0° 23′ W). Con Δ 3° NE: Ct = −0° 23′ + 3° = <b>+2° 37′</b> (en la práctica, +3°).</p></div>
<div class="panel"><h4>Dos distancias: Tarifa y Pta. Paloma</h4><p>3,5 mn al faro de Tarifa y 6,4 mn al de Paloma. Los dos arcos se cortan en dos puntos: uno cae en tierra (l 36° 03,4′ N), así que la situación es el otro, situación observada <b>l 35° 58,0′ N, L 005° 40,0′ W</b>.</p></div>
<div class="panel"><h4>Demora y distancia al mismo faro</h4><p>4 mn al S verdadero de Pta. Carnero: desde el faro se traza el <b>180°</b> y se miden 4 millas sobre él: situación observada <b>l 36° 00,6′ N, L 005° 25,6′ W</b>.</p></div>
<div class="panel"><h4>Marcaciones simultáneas</h4><p>Rv 260°. Isla de Tarifa 57° Er → Dv = 260° + 57° = <b>317°</b>; Pta. Carnero 138° Er → Dv = 260° + 138° = 398° − 360° = <b>038°</b>. situación observada <b>l 35° 57,0′ N, L 005° 33,0′ W</b>.</p></div>
<div class="panel"><h4>Faro por el través</h4><p>Desde esa situación sigues al Rv 260° a 6 nudos. Tarifa queda por el través de estribor cuando su Dv = 260° + 90° = 350°: traza desde el faro la opuesta, 170°, hasta cortar tu derrota. Distancia hasta el corte 2,3 mn → t = 2,3 / 6 = 23 min.</p></div>
<div class="panel"><h4>Demora y veril</h4><p>Con una demora y la sonda: la situación es el corte de la línea de demora con el veril (isóbata) de esa profundidad. Es una situación <b>observada aproximada</b>, poco fiable si el fondo es tendido; no la confundas con la de estima (s/e).</p></div>
<div class="panel"><h4>Agua bajo la quilla (tabla de Cádiz)</h4><p>Es lo que pregunta el examen. Agua bajo la quilla: <span class="formula">Sc + marea − calado</span>. Ejemplo: Sc 2,5 m, 1ª pleamar del día 3,05 m, calado 1,4 m → 2,5 + 3,05 − 1,4 = <b>4,15 m</b>. Mira bien si piden la 1ª o la 2ª pleamar, y si el enunciado no da la sonda en carta, toma Sc = 0. La corrección por presión (≈ 1 cm por hPa respecto de 1013: con 1003 hPa, +0,10 m) solo se aplica si te dan la presión.</p></div>
</div>
<p class="small muted">En el examen, las respuestas de situación difieren a veces en décimas de minuto: los resultados de arriba están calculados sobre las posiciones reales de los faros, y tu trazado sobre papel puede variar un poco.</p>`],
["tipos","Los ejercicios del examen",`
<ol>
<li><b>Coordenadas</b> de un faro o un punto: latitud en las escalas laterales, longitud en las de arriba y abajo.</li>
<li><b>Rumbo y distancia</b> entre dos puntos. El rumbo que mides es verdadero; si te piden el de aguja, réstale la Ct.</li>
<li><b>Situación por dos demoras</b> simultáneas: pasa las Da a Dv (suma la Ct) o las marcaciones a Dv (Dv = Rv + M), y traza desde cada faro la opuesta. El corte es tu posición. La marcación puede venir también <b>circular</b>, de 0° a 360° desde la proa hacia estribor: entonces Dv = Rv + M sin más (M 269° = 91° Br; M 180° = por la popa).</li>
<li><b>Demora y distancia</b> a un mismo faro: traza la demora y mide la distancia sobre ella.</li>
<li><b>Estima</b>: desde una situación, navegar el Rv durante t a V. D = V·t sobre la línea del rumbo.</li>
<li><b>Ct por enfilación</b>: Ct = Dv (carta) − Da (aguja). Y Δ = Ct − dm.</li>
<li><b>Corriente</b>: rumbo y velocidad efectivos, o qué Rv hay que hacer para seguir un rumbo efectivo dado (el problema inverso). En las convocatorias recogidas en esta app (de noviembre de 2019 a 2026) no ha salido ninguno en la carta: domina antes los demás tipos.</li>
<li><b>Mareas</b>: con la tabla de Cádiz, el agua bajo la quilla en una pleamar o bajamar: <span class="formula">Sc + marea − calado</span>. Fíjate en si piden la 1ª o la 2ª pleamar.</li>
<li><b>Pasar a X millas de un faro</b>: círculo de radio X con centro en el faro y tangente desde tu posición. Salen dos tangentes: elige la que deja el faro por el costado lógico, no corta tierra y lleva hacia el destino.</li>
<li><b>Faro por el través</b>: ¿a qué hora lo tendrás por el través? Dv del faro = Rv ± 90° (+90° por estribor, −90° por babor). Traza desde el faro la opuesta hasta cortar tu derrota, mide la distancia hasta ese punto y aplica t = D / V. Suma las paradas, si las hay.</li>
</ol>
<div class="note"><b>Vocabulario del enunciado.</b> HRB = hora del reloj de bitácora. Levante = E y poniente = W («a 5 millas al levante verdadero del faro»). S/v, N/v o Nv = al sur o norte verdadero del faro (no «situación verdadera»). Veril o isóbata = línea de igual profundidad. 1 braza ≈ 1,83 m: 275 brazas ≈ 500 m, el veril de 500 m.</div>
<div class="note"><b>Truco de velocidad.</b> Las cuatro respuestas suelen diferir en pocos grados o décimas de minuto. Traza con cuidado una sola vez, no redondees hasta el final y descarta primero las opciones absurdas (rumbos al revés, latitudes fuera de la carta).</div>`],
["generador","Generador de ejercicios de cálculo",`
<div class="widget"><div class="eyebrow">Interactivo · ejercicios infinitos</div>
<div class="row"><select id="drillType" aria-label="Tipo de ejercicio">${Object.entries(DRILLS).map(([k,d])=>`<option value="${k}">${d.name}</option>`).join("")}</select><button class="btn" id="newDrill">Nuevo ejercicio</button></div>
<div id="drill" style="margin-top:14px"></div></div>
<div class="tablewrap"><table><tr><th>Magnitud</th><th>Positivo (+)</th><th>Negativo (−)</th></tr>
<tr><td><b>dm</b> (variación local)</td><td>Este (NE)</td><td>Oeste (NW)</td></tr><tr><td><b>Δ</b> desvío</td><td>NE / E / «+»</td><td>NW / W / «−» («4° negativos»)</td></tr><tr><td><b>Ct</b></td><td>NE / E / «+»</td><td>NW / W / «−»</td></tr><tr><td><b>M</b> marcación</td><td>Estribor</td><td>Babor</td></tr><tr><td><b>Abt</b></td><td>Viento por babor</td><td>Viento por estribor</td></tr></table></div>
<div class="note"><b>Trampa:</b> si el enunciado da el desvío o la dm sin signo ni letra («desvío 2°», «dm 1°»), tómalo como <b>positivo</b>.</div>`],
["chuleta","Chuleta de fórmulas",`
<p>Todas las fórmulas del examen en una página. Para imprimirla, usa la impresión del navegador.</p>
<div class="tablewrap"><table>
<tr><th colspan="2">Aguja y rumbos (signos: NE/E +, NW/W −)</th></tr>
<tr><td>Corrección total</td><td><span class="formula">Ct = dm + Δ</span></td></tr>
<tr><td>Rumbo: aguja ↔ verdadero</td><td><span class="formula">Rv = Ra + Ct</span> · <span class="formula">Ra = Rv − Ct</span></td></tr>
<tr><td>Demora: aguja ↔ verdadera</td><td><span class="formula">Dv = Da + Ct</span> · <span class="formula">Da = Dv − Ct</span></td></tr>
<tr><td>Sin signo ni letra</td><td>«desvío 2°», «dm 1°»: tómalo como <b>positivo</b></td></tr>
<tr><td>Paso a paso</td><td><span class="formula">Rm = Ra + Δ</span> · <span class="formula">Rv = Rm + dm</span></td></tr>
<tr><td>Ct y desvío por enfilación</td><td><span class="formula">Ct = Dv − Da</span> (Dv medida en la carta) · <span class="formula">Δ = Ct − dm</span></td></tr>
<tr><td>dm al año del examen</td><td>dm de la carta + variación anual × años (variación E suma, W resta)</td></tr>
<tr><th colspan="2">Marcaciones</th></tr>
<tr><td>Marcación → demora</td><td><span class="formula">Dv = Rv + M</span> (M por estribor +, por babor −)</td></tr>
<tr><td>Por el través</td><td>M = 90° por estribor (Dv = Rv + 90°) o por babor (Dv = Rv − 90°): el punto del rumbo más cercano al faro</td></tr>
<tr><th colspan="2">Viento y corriente</th></tr>
<tr><td>Abatimiento</td><td><span class="formula">Rs = Rv + Abt</span> · <span class="formula">Rv = Rs − Abt</span> (viento por babor: Abt +; por estribor: Abt −)</td></tr>
<tr><td>Corriente a favor / en contra</td><td><span class="formula">Vef = Vm + Ihc</span> · <span class="formula">Vef = Vm − Ihc</span></td></tr>
<tr><th colspan="2">Distancia, velocidad y tiempo</th></tr>
<tr><td>Unidades</td><td>1 milla = 1′ de latitud = 1852 m · 1 nudo = 1 milla por hora</td></tr>
<tr><td>Medir distancias</td><td>Siempre en la <b>escala de latitudes</b> (lateral), a la altura del trayecto. Nunca en la de longitudes.</td></tr>
<tr><td>Tiempo, distancia, velocidad</td><td><span class="formula">t = D / V</span> (en horas; × 60 = minutos) · <span class="formula">D = V · t</span> · <span class="formula">V = D / t</span></td></tr>
<tr><td>Horas decimales</td><td>1,5 h = 1 h 30 min (no 1 h 50). Hora de llegada = hora de salida + t</td></tr>
<tr><td>Corredera</td><td><span class="formula">K = Vv / Vc = Dv / Dc</span></td></tr>
<tr><th colspan="2">Mareas y sonda</th></tr>
<tr><td>Sonda en el momento</td><td><span class="formula">Sonda = Sc + altura de marea</span></td></tr>
<tr><td>Agua bajo la quilla</td><td><span class="formula">Sc + marea − calado</span></td></tr>
<tr><td>Corrección por presión</td><td>(1013 − P) cm: 1 hPa ≈ 1 cm. Presión baja, más agua. Solo si dan la presión</td></tr>
<tr><th colspan="2">El examen</th></tr>
<tr><td>PER</td><td>45 preguntas, 90 min, aprobado con <b>32</b>. Mínimos: carta 2 de 4, RIPA 5 de 10, balizamiento 3 de 5. Los fallos no restan</td></tr>
<tr><td>PNB con el mismo examen</td><td>Temas 1–6: 17 de 27, con los mismos mínimos de RIPA y balizamiento</td></tr>
</table></div>`]
],
init(root){
  initPractice(root);
  /* drills */
  const box=$("#drill",root);
  const newDrill=()=>{const p=DRILLS[$("#drillType",root).value].gen();
    box.innerHTML=`<p style="font-weight:600">${p.q}</p><div class="row"><input id="drillIn" type="${p.time?"text":"number"}" step="any" aria-label="Respuesta" placeholder="${p.time?"hh:mm":"respuesta"}"><button class="btn" id="chk">Comprobar</button><button class="btn ghost" id="sol">Ver solución</button><span class="fb" id="fb"></span></div><div class="steps" id="steps" hidden></div>`;
    const show=()=>{const s=$("#steps",box);s.hidden=false;s.textContent=p.steps};
    $("#chk",box).addEventListener("click",()=>{const v=$("#drillIn",box).value.trim();let ok=false;
      if(p.time)ok=hhNorm(v)===p.ans;else{const x=parseFloat(v.replace(",","."));if(!isNaN(x)){const tol=p.tol??1;if(p.unit==="°"&&!p.signed){const d=Math.abs(n360(x)-n360(p.ans));ok=Math.min(d,360-d)<=tol}else ok=Math.abs(x-p.ans)<=tol}}
      const fb=$("#fb",box);fb.textContent=ok?"✓ Correcto":"✗ No es correcto";fb.className="fb "+(ok?"pass":"fail");show()});
    $("#drillIn",box).addEventListener("keydown",e=>{if(e.key==="Enter")$("#chk",box).click()});$("#sol",box).addEventListener("click",show)};
  $("#newDrill",root).addEventListener("click",newDrill);$("#drillType",root).addEventListener("change",newDrill);newDrill();
}};
