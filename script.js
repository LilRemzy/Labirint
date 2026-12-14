// Labirint nastane tako, da med nekaterimi sosedi porušimo steno (povezani).

var platno = document.getElementById("platno");
var ctx = platno.getContext("2d");

var oblika = "pravokotna";
var sirina = 30;
var visina = 30;

var cel = [];            // vse celice: {cx, cy, nb: [], poly ali sek}
var stene = [];          // vse stene: {a, b, ...}   (b = -1 pomeni zunanji rob)
var okvir = {x0: 0, y0: 0, x1: 1, y1: 1};   // meje labirinta
var povezani = {};       // povezani["a,b"] = true, če je med celicama a in b prehod
var otvor = [];          // otvor[i] = seznam sosedov, do katerih lahko greš
var zacetek = 0;
var cilj = 0;
var med = 1;             // tipična razdalja med sosednjima celicama

var S = 10;              // koliko pikslov je ena enota
var ROB = 4;             // prazen rob okoli labirinta v pikslih

var igralec = 0;         // indeks celice, kjer je igralec
var pot = [0];           // indeksi celic, po katerih smo šli
var preiskano = [];      // vrstni red celic, ki jih je pregledal algoritem
var stPreiskano = 0;     // koliko jih trenutno prikažemo
var koraki = 0;
var konec = false;
var animacija = null;
var igra = null;         // stanje igre (null = navaden labirint)
var nacin = "meni";     // "meni", "lab" ali "igra"


// ---------- gradnja oblik ----------

function kljuc(v) {
  return Math.round(v[0] * 1000) + "," + Math.round(v[1] * 1000);
}

// iz seznama poligonov naredi celice. Sosede najdemo tako, da poiščemo skupne robove.
function izPoligonov(poligoni) {
  var c = [];
  var st = [];
  var robovi = {};
  var x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;

  for (var i = 0; i < poligoni.length; i++) {
    var p = poligoni[i];
    var sx = 0, sy = 0;
    for (var k = 0; k < p.length; k++) {
      sx += p[k][0];
      sy += p[k][1];
      x0 = Math.min(x0, p[k][0]); x1 = Math.max(x1, p[k][0]);
      y0 = Math.min(y0, p[k][1]); y1 = Math.max(y1, p[k][1]);
    }
    c.push({cx: sx / p.length, cy: sy / p.length, poly: p, nb: []});

    for (var k = 0; k < p.length; k++) {
      var a = p[k];
      var b = p[(k + 1) % p.length];
      var ka = kljuc(a), kb = kljuc(b);
      var kl = ka < kb ? ka + "|" + kb : kb + "|" + ka;

      if (robovi[kl] !== undefined) {
        // ta rob je že pripadal drugi celici, torej sta sosedi
        var j = robovi[kl].celica;
        c[i].nb.push(j);
        c[j].nb.push(i);
        robovi[kl].stena.b = i;
      } else {
        var s = {t: "l", a: i, b: -1, x1: a[0], y1: a[1], x2: b[0], y2: b[1]};
        st.push(s);
        robovi[kl] = {celica: i, stena: s};
      }
    }
  }
  return {cel: c, stene: st, okvir: {x0: x0, y0: y0, x1: x1, y1: y1}};
}

function gradiPravokotnik(w, h) {
  var p = [];
  for (var y = 0; y < h; y++) {
    for (var x = 0; x < w; x++) {
      p.push([[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]]);
    }
  }
  var r = izPoligonov(p);
  r.zacetek = 0;
  r.cilj = w * h - 1;
  return r;
}

function gradiSestkotnik(w, h) {
  var p = [];
  var sq = Math.sqrt(3);
  for (var r = 0; r < h; r++) {
    for (var c = 0; c < w; c++) {
      var cx = sq * (c + 0.5 * (r % 2));
      var cy = 1.5 * r;
      var tocke = [];
      for (var k = 0; k < 6; k++) {
        var kot = (60 * k - 30) * Math.PI / 180;
        tocke.push([cx + Math.cos(kot), cy + Math.sin(kot)]);
      }
      p.push(tocke);
    }
  }
  var r2 = izPoligonov(p);
  r2.zacetek = 0;
  r2.cilj = w * h - 1;
  return r2;
}

// velik trikotnik, sestavljen iz majhnih trikotnikov (vrstica r ima 2r+1 trikotnikov)
function gradiTrikotnik(n) {
  var p = [];
  var h = Math.sqrt(3) / 2;
  for (var r = 0; r < n; r++) {
    for (var j = 0; j <= 2 * r; j++) {
      var k = Math.floor(j / 2);
      if (j % 2 == 0) {
        var x0 = -(r + 1) / 2 + k;
        p.push([[x0 + 0.5, r * h], [x0 + 1, (r + 1) * h], [x0, (r + 1) * h]]);
      } else {
        var x1 = -r / 2 + k;
        p.push([[x1, r * h], [x1 + 1, r * h], [x1 + 0.5, (r + 1) * h]]);
      }
    }
  }
  var r = izPoligonov(p);
  r.zacetek = 0;
  var zadnja = n - 1;
  r.cilj = zadnja * zadnja + 2 * Math.floor(zadnja / 2);   // sredina spodnje vrstice
  return r;
}

// krožni labirint: obroči, razdeljeni na izseke
function gradiKrog(R) {
  var c = [];
  var st = [];
  var prsteni = [{n: 1, zac: 0, razmerje: 1}];
  c.push({cx: 0, cy: 0, sek: {r1: 0, r2: 1, a1: 0, a2: 2 * Math.PI}, nb: []});

  for (var i = 1; i < R; i++) {
    var pred = prsteni[i - 1].n;
    var razmerje = Math.max(1, Math.round(2 * Math.PI * i / pred));
    var n = pred * razmerje;
    var zac = c.length;
    prsteni.push({n: n, zac: zac, razmerje: razmerje});

    for (var j = 0; j < n; j++) {
      var a1 = 2 * Math.PI * j / n;
      var a2 = 2 * Math.PI * (j + 1) / n;
      var am = (a1 + a2) / 2;
      c.push({cx: (i + 0.5) * Math.cos(am), cy: (i + 0.5) * Math.sin(am),
              sek: {r1: i, r2: i + 1, a1: a1, a2: a2}, nb: []});
    }

    // najprej naredimo vse celice obroča, šele nato povezave med njimi
    for (var j = 0; j < n; j++) {
      var a1 = 2 * Math.PI * j / n;
      var a2 = 2 * Math.PI * (j + 1) / n;
      var idx = zac + j;

      // sosed v istem obroču (stena je radialna črta)
      var naslednji = zac + (j + 1) % n;
      st.push({t: "l", a: idx, b: naslednji,
               x1: i * Math.cos(a2), y1: i * Math.sin(a2),
               x2: (i + 1) * Math.cos(a2), y2: (i + 1) * Math.sin(a2)});
      c[idx].nb.push(naslednji);
      c[naslednji].nb.push(idx);

      // sosed v notranjem obroču (stena je lok)
      var starsi = prsteni[i - 1].zac + Math.floor(j / razmerje);
      st.push({t: "a", a: idx, b: starsi, r: i, a1: a1, a2: a2});
      c[idx].nb.push(starsi);
      c[starsi].nb.push(idx);

      // zunanji rob
      if (i == R - 1) {
        st.push({t: "a", a: idx, b: -1, r: i + 1, a1: a1, a2: a2});
      }
    }
  }
  var zadnji = prsteni[R - 1];
  return {cel: c, stene: st, okvir: {x0: -R, y0: -R, x1: R, y1: R},
          zacetek: 0, cilj: zadnji.zac + Math.floor(zadnji.n / 4)};
}


// ---------- ustvarjanje labirinta ----------

function povezi(a, b) {
  povezani[Math.min(a, b) + "," + Math.max(a, b)] = true;
  otvor[a].push(b);
  otvor[b].push(a);
}

function jePovezan(a, b) {
  return povezani[Math.min(a, b) + "," + Math.max(a, b)] === true;
}

function ustvariLabirint() {
  var n = cel.length;
  povezani = {};
  otvor = [];
  var obiskano = [];
  for (var i = 0; i < n; i++) {
    otvor.push([]);
    obiskano.push(false);
  }

  // iskanje v globino s skladom
  var sklad = [0];
  obiskano[0] = true;
  while (sklad.length > 0) {
    var t = sklad[sklad.length - 1];
    var mozni = [];
    for (var i = 0; i < cel[t].nb.length; i++) {
      if (!obiskano[cel[t].nb[i]]) mozni.push(cel[t].nb[i]);
    }
    if (mozni.length == 0) {
      sklad.pop();
    } else {
      var naslednji = mozni[Math.floor(Math.random() * mozni.length)];
      povezi(t, naslednji);
      obiskano[naslednji] = true;
      sklad.push(naslednji);
    }
  }
}

function izracunajMed() {
  // mediana razdalj do najbližjega soseda (za velikost poti in kroglice)
  var r = [];
  for (var i = 0; i < cel.length; i++) {
    var najm = 1e9;
    for (var j = 0; j < cel[i].nb.length; j++) {
      var o = cel[cel[i].nb[j]];
      najm = Math.min(najm, Math.hypot(o.cx - cel[i].cx, o.cy - cel[i].cy));
    }
    if (najm < 1e9) r.push(najm);
  }
  r.sort(function (a, b) { return a - b; });
  med = r[Math.floor(r.length / 2)] || 1;
}

function novaIgra() {
  oblika = document.getElementById("oblika").value;
  sirina = parseInt(document.getElementById("sirina").value) || 30;
  visina = parseInt(document.getElementById("visina").value) || 30;
  sirina = Math.max(5, Math.min(80, sirina));
  visina = Math.max(5, Math.min(80, visina));
  if (oblika == "krozna") visina = Math.min(visina, 40);

  var r;
  if (oblika == "krozna") r = gradiKrog(visina);
  else if (oblika == "trikotna") r = gradiTrikotnik(visina);
  else if (oblika == "sestkotna") r = gradiSestkotnik(sirina, visina);
  else r = gradiPravokotnik(sirina, visina);

  cel = r.cel;
  stene = r.stene;
  okvir = r.okvir;
  zacetek = r.zacetek;
  cilj = r.cilj;

  document.getElementById("sirina").value = sirina;
  document.getElementById("visina").value = visina;
  prilagodiGumbe();

  izracunajMed();
  ustvariLabirint();
  // staro stanje igre ne ustreza novim celicam, zato ga najprej ponastavimo
  igralec = zacetek;
  pot = [zacetek];
  preiskano = [];
  stPreiskano = 0;
  animacija = null;
  prilagodiVelikost();
  ponastavi();
}

// pri krožnem in trikotnem labirintu širine ne potrebujemo
function prilagodiGumbe() {
  var brezSirine = (oblika == "krozna" || oblika == "trikotna");
  document.getElementById("sirina").disabled = brezSirine;
  document.getElementById("oznakaSirina").style.opacity = brezSirine ? 0.4 : 1;
  var ime = "Višina:";
  if (oblika == "krozna") ime = "Obroči:";
  if (oblika == "trikotna") ime = "Vrstice:";
  document.getElementById("oznakaVisina").innerHTML = ime;
}

function ponastavi() {
  igralec = zacetek;
  pot = [zacetek];
  preiskano = [];
  stPreiskano = 0;
  koraki = 0;
  konec = false;
  animacija = null;
  document.getElementById("cilj-sporocilo").style.display = "none";
  narisi();
  izpisi();
}

// velikost labirinta prilagodimo oknu (da se prilega na telefon, tablico in veliki zaslon)
function prilagodiVelikost() {
  // labirint se prilagodi prostoru, ki ostane pod menijem (da stran ni nikoli višja od okna)
  var pr = document.getElementById("prostor");
  var prostorSirina = Math.min(pr.clientWidth - 30, 1100);
  var prostorVisina = pr.clientHeight - 30;
  var bw = okvir.x1 - okvir.x0;
  var bh = okvir.y1 - okvir.y0;
  S = Math.min((Math.max(100, prostorSirina) - 2 * ROB) / bw,
               (Math.max(100, prostorVisina) - 2 * ROB) / bh);

  var w = Math.ceil(bw * S + 2 * ROB);
  var h = Math.ceil(bh * S + 2 * ROB);
  var dpr = window.devicePixelRatio || 1;
  platno.width = w * dpr;
  platno.height = h * dpr;
  platno.style.width = w + "px";
  platno.style.height = h + "px";
  if (cel.length > 0) narisi();
}


// ---------- premikanje ----------

// smer je vektor (dx, dy); izberemo soseda, ki je najbolj v tej smeri
function premik(dx, dy) {
  if (konec || animacija || (igra && igra.pavza)) return;
  var najboljsi = -1;
  var najDot = 0.3;
  var t = cel[igralec];
  for (var i = 0; i < otvor[igralec].length; i++) {
    var o = cel[otvor[igralec][i]];
    var d = Math.hypot(o.cx - t.cx, o.cy - t.cy);
    var dot = ((o.cx - t.cx) * dx + (o.cy - t.cy) * dy) / d;
    if (dot > najDot) {
      najDot = dot;
      najboljsi = otvor[igralec][i];
    }
  }
  if (najboljsi >= 0) naCelico(najboljsi);
}

function naCelico(i) {
  var n = pot.length;
  // če gremo nazaj na prejšnjo celico, pot izbrišemo
  if (n > 1 && pot[n - 2] == i) {
    pot.pop();
  } else {
    pot.push(i);
  }
  igralec = i;
  koraki++;

  if (igra) {
    igraKorak();
  } else if (i == cilj) {
    konec = true;
    animacija = null;
    sporocilo("Cilj! Koraki: " + koraki, 0);
  }
  narisi();
  izpisi();
}


// ---------- samodejno reševanje (BFS) ----------

function poisciPot(od) {
  var prej = new Array(cel.length).fill(-1);
  var vrsta = [od];
  var vrstniRed = [];
  prej[od] = od;
  var i = 0;

  while (i < vrsta.length) {
    var c = vrsta[i];
    i++;
    vrstniRed.push(c);
    if (c == cilj) break;
    for (var j = 0; j < otvor[c].length; j++) {
      var n = otvor[c][j];
      if (prej[n] != -1) continue;
      prej[n] = c;
      vrsta.push(n);
    }
  }

  // pot sestavimo od cilja nazaj do začetka
  var rezultat = [];
  var t = cilj;
  while (t != od) {
    rezultat.push(t);
    t = prej[t];
  }
  rezultat.reverse();
  return {pot: rezultat, pregledano: vrstniRed};
}

function resi() {
  if (igra) return;   // v igri ni pomoči
  if (konec) ponastavi();
  if (animacija) return;
  var r = poisciPot(igralec);
  preiskano = r.pregledano;
  stPreiskano = 0;
  animacija = {pot: r.pot, i: 0, zadnjiCas: Date.now(), ostanek: 0};
  requestAnimationFrame(korakAnimacije);
}

function korakAnimacije() {
  if (!animacija) return;
  var zdaj = Date.now();
  var hitrost = parseInt(document.getElementById("hitrost").value);
  animacija.ostanek += (zdaj - animacija.zadnjiCas) / 1000 * hitrost * 3;
  animacija.zadnjiCas = zdaj;
  var k = Math.floor(animacija.ostanek);
  animacija.ostanek -= k;
  var skok = Math.max(3, Math.ceil(cel.length / 200));   // pri velikih labirintih gre iskanje hitreje

  for (var n = 0; n < k && animacija; n++) {
    if (stPreiskano < preiskano.length) {
      // najprej pokažemo, katere celice je algoritem pregledal
      stPreiskano = Math.min(preiskano.length, stPreiskano + skok);
    } else if (animacija.i < animacija.pot.length) {
      var a = animacija;
      var c = a.pot[a.i];
      a.i++;
      naCelico(c);
      if (a.i >= a.pot.length) animacija = null;
    } else {
      animacija = null;
    }
  }
  narisi();
  if (animacija) requestAnimationFrame(korakAnimacije);
}


// ---------- risanje ----------

// pot ene celice (poligon ali izsek kroga) v enotah labirinta
function potCelice(c) {
  if (c.poly) {
    ctx.moveTo(c.poly[0][0], c.poly[0][1]);
    for (var k = 1; k < c.poly.length; k++) ctx.lineTo(c.poly[k][0], c.poly[k][1]);
    ctx.closePath();
  } else {
    var s = c.sek;
    ctx.moveTo(s.r2 * Math.cos(s.a1), s.r2 * Math.sin(s.a1));
    ctx.arc(0, 0, s.r2, s.a1, s.a2);
    ctx.arc(0, 0, s.r1, s.a2, s.a1, true);
    ctx.closePath();
  }
}

function pobarvaj(i, barva) {
  ctx.fillStyle = barva;
  ctx.beginPath();
  potCelice(cel[i]);
  ctx.fill();
}

// nariše stene, ki izpolnjujejo pogoj (narišemo samo tiste, kjer ni prehoda)
function narisiStene(pogoj, barva, alfa) {
  ctx.globalAlpha = alfa;
  ctx.strokeStyle = barva;
  ctx.lineWidth = Math.max(1.5, S * med * 0.09) / S;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (var i = 0; i < stene.length; i++) {
    var s = stene[i];
    if (s.b != -1 && jePovezan(s.a, s.b)) continue;
    if (!pogoj(s)) continue;
    if (s.t == "l") {
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
    } else {
      ctx.moveTo(s.r * Math.cos(s.a1), s.r * Math.sin(s.a1));
      ctx.arc(0, 0, s.r, s.a1, s.a2);
    }
  }
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function narisi() {
  var dpr = window.devicePixelRatio || 1;
  var zdaj = Date.now();

  // ozadje (v pikslih)
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = "#fbf8f1";
  ctx.fillRect(0, 0, platno.width, platno.height);

  // od tu naprej rišemo v enotah labirinta
  ctx.setTransform(dpr * S, 0, 0, dpr * S, dpr * (ROB - okvir.x0 * S), dpr * (ROB - okvir.y0 * S));

  // preiskane celice
  for (var i = 0; i < stPreiskano; i++) pobarvaj(preiskano[i], "#d9e8ff");

  // začetek in cilj (v igri je cilj siv, dokler nimaš ključa)
  pobarvaj(zacetek, "#ffd966");
  pobarvaj(cilj, (igra && !igra.imaKljuc) ? "#b8c2b8" : "#7ed990");

  // pot (barva se počasi spreminja od oranžne prek zelene do modre)
  ctx.lineWidth = med * 0.38;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  var skupaj = Math.max(pot.length, Math.sqrt(cel.length) * 2);
  for (var i = 1; i < pot.length; i++) {
    var a = cel[pot[i - 1]];
    var b = cel[pot[i]];
    ctx.strokeStyle = "hsl(" + (25 + i / skupaj * 200) + ", 75%, 55%)";
    ctx.beginPath();
    ctx.moveTo(a.cx, a.cy);
    ctx.lineTo(b.cx, b.cy);
    ctx.stroke();
  }

  // stene (v igri jih narišemo šele čez meglo)
  if (!igra) narisiStene(function () { return true; }, "#1d2b53", 1);

  if (!igra) {
    // napisa S in C (če je dovolj prostora)
    if (S * med >= 14) {
      ctx.fillStyle = "#5c4a00";
      ctx.font = "bold " + (med * 0.5) + "px Arial";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("S", cel[zacetek].cx, cel[zacetek].cy + med * 0.04);
      ctx.fillStyle = "#14532d";
      ctx.fillText("C", cel[cilj].cx, cel[cilj].cy + med * 0.04);
    }
  } else {
    narisiIgro(zdaj);
  }

  // igralec (rdeča kroglica z belim robom in odsevom); ob zadetku utripa
  if (!igra || zdaj > igra.nepremagljivDo || Math.floor(zdaj / 150) % 2 == 0) {
    var ix = cel[igralec].cx;
    var iy = cel[igralec].cy;
    var r = med * 0.3;
    ctx.fillStyle = "#e03131";
    ctx.strokeStyle = "white";
    ctx.lineWidth = Math.max(1.5, S * med / 14) / S;
    ctx.beginPath();
    ctx.arc(ix, iy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
    ctx.beginPath();
    ctx.arc(ix - r * 0.35, iy - r * 0.35, r * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// predmeti, duhci in megla (samo v igri)
function narisiIgro(zdaj) {
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  // kovanci
  ctx.fillStyle = "#f5b800";
  ctx.strokeStyle = "#a87800";
  ctx.lineWidth = Math.max(1, S * med / 20) / S;
  for (var k in igra.kovanci) {
    if (!igra.videno[k]) continue;
    ctx.beginPath();
    ctx.arc(cel[k].cx, cel[k].cy, med * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // posebni predmeti
  ctx.font = (med * 0.6) + "px Arial";
  var znaki = {led: ["❄", "#37a8e8"], luc: ["☀", "#ff9d00"], srce: ["♥", "#e0245e"]};
  for (var k in igra.moci) {
    if (!igra.videno[k]) continue;
    ctx.fillStyle = znaki[igra.moci[k]][1];
    ctx.fillText(znaki[igra.moci[k]][0], cel[k].cx, cel[k].cy);
  }

  // ključ
  if (!igra.imaKljuc && igra.videno[igra.kljuc]) {
    ctx.font = (med * 0.65) + "px Arial";
    ctx.fillStyle = "#222";
    ctx.fillText("🔑", cel[igra.kljuc].cx, cel[igra.kljuc].cy);
  }
  if (!igra.imaKljuc && igra.videno[cilj]) {
    ctx.font = (med * 0.5) + "px Arial";
    ctx.fillStyle = "#333";
    ctx.fillText("🔒", cel[cilj].cx, cel[cilj].cy);
  }

  // megla: neraziskano je črno, raziskano (a ne osvetljeno) je zatemnjeno
  ctx.fillStyle = "rgb(7, 9, 20)";
  ctx.strokeStyle = "rgb(7, 9, 20)";
  ctx.lineWidth = 1 / S;
  for (var i = 0; i < cel.length; i++) {
    if (igra.viden[i]) continue;
    ctx.globalAlpha = igra.videno[i] ? 0.55 : 1;
    ctx.beginPath();
    potCelice(cel[i]);
    ctx.fill();
    if (!igra.videno[i]) ctx.stroke();    // brez vidnih rež med črnimi celicami
  }
  ctx.globalAlpha = 1;

  // stene: osvetljene v polni barvi, zapomnjene bolj bledo
  var osvetljena = function (st) { return igra.viden[st.a] || (st.b != -1 && igra.viden[st.b]); };
  var zapomnjena = function (st) {
    return !osvetljena(st) && (igra.videno[st.a] || (st.b != -1 && igra.videno[st.b]));
  };
  narisiStene(zapomnjena, "#5a6aa8", 0.8);
  narisiStene(osvetljena, "#1d2b53", 1);

  // duhci so vidni samo v svetlobi
  var zamrznjeni = zdaj < igra.ledDo;
  for (var k = 0; k < igra.sovrazniki.length; k++) {
    var c = igra.sovrazniki[k];
    if (!igra.viden[c]) continue;
    var e = cel[c];
    ctx.fillStyle = zamrznjeni ? "#8fd3ff" : "#8e3fc9";
    ctx.beginPath();
    ctx.arc(e.cx, e.cy, med * 0.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "white";
    ctx.beginPath();
    ctx.arc(e.cx - med * 0.1, e.cy - med * 0.05, med * 0.07, 0, Math.PI * 2);
    ctx.arc(e.cx + med * 0.1, e.cy - med * 0.05, med * 0.07, 0, Math.PI * 2);
    ctx.fill();
  }
}

function izpisi() {
  var velikostTekst = sirina + " x " + visina;
  if (oblika == "krozna") velikostTekst = visina + " obročev";
  if (oblika == "trikotna") velikostTekst = visina + " vrstic";
  if (igra) {
    var zdaj = Date.now();
    var sek = igra.pavza ? igra.sekunde : Math.floor((zdaj - igra.t0) / 1000);
    var t = "Nivo " + igra.nivo + " | Točke: " + igra.tocke + " | ♥ " + igra.zivljenja +
            " | Ključ: " + (igra.imaKljuc ? "da" : "ne") + " | Čas: " + sek + " s";
    if (!igra.pavza) {
      if (zdaj < igra.gracaDo) t += " | Duhovi spijo še " + Math.ceil((igra.gracaDo - zdaj) / 1000) + " s";
      else if (zdaj < igra.ledDo) t += " | ❄ zamrznjeni " + Math.ceil((igra.ledDo - zdaj) / 1000) + " s";
      t += " | Potres čez " + Math.max(0, Math.ceil((igra.potresDo - zdaj) / 1000)) + " s";
    }
    t += " | Najboljši: " + najboljsi();
    document.getElementById("podatki").innerHTML = t;
    return;
  }
  document.getElementById("podatki").innerHTML =
    "Velikost: " + velikostTekst + " (" + cel.length + " celic) | Koraki: " + koraki +
    " | Dolžina poti: " + (pot.length - 1);
}


// ---------- igra ----------
// Beg iz labirinta: v megli poišči ključ, odpri izhod in ušesi duhcem.
// Labirint se občasno premakne (potres), zato si ne moreš zaupati zemljevida.

var casSporocila = null;

function sporocilo(besedilo, ms) {
  var okno = document.getElementById("cilj-sporocilo");
  okno.innerHTML = besedilo;
  okno.style.display = "block";
  clearTimeout(casSporocila);
  if (ms > 0) casSporocila = setTimeout(function () { okno.style.display = "none"; }, ms);
}

function najboljsi() {
  try { return parseInt(localStorage.getItem("labirintNajboljsi")) || 0; } catch (e) { return 0; }
}

function shraniNajboljsi(tocke) {
  try {
    if (tocke > najboljsi()) localStorage.setItem("labirintNajboljsi", tocke);
  } catch (e) {}
}

// razdalje (v korakih) od celice od do vseh ostalih
function razdalje(od) {
  var d = new Array(cel.length).fill(-1);
  var vrsta = [od];
  d[od] = 0;
  for (var i = 0; i < vrsta.length; i++) {
    var c = vrsta[i];
    for (var j = 0; j < otvor[c].length; j++) {
      var n = otvor[c][j];
      if (d[n] == -1) {
        d[n] = d[c] + 1;
        vrsta.push(n);
      }
    }
  }
  return d;
}

// najkrajša pot med dvema celicama (seznam celic)
function potMed(od, do_) {
  var prej = new Array(cel.length).fill(-1);
  var vrsta = [od];
  prej[od] = od;
  for (var i = 0; i < vrsta.length && prej[do_] == -1; i++) {
    for (var j = 0; j < otvor[vrsta[i]].length; j++) {
      var n = otvor[vrsta[i]][j];
      if (prej[n] == -1) {
        prej[n] = vrsta[i];
        vrsta.push(n);
      }
    }
  }
  var r = [do_];
  while (r[0] != od) r.unshift(prej[r[0]]);
  return r;
}

function nakljucno(seznam) {
  return seznam[Math.floor(Math.random() * seznam.length)];
}

// celica, ki še ni zasedena
function prostaCelica() {
  while (true) {
    var c = Math.floor(Math.random() * cel.length);
    if (c != zacetek && c != cilj && !igra.kovanci[c] && !igra.moci[c] && c != igra.kljuc) return c;
  }
}

// osvetljene so celice do določene globine po prehodih
function izracunajVidnost() {
  var r = Date.now() < igra.lucDo ? 7 : 3;
  var d = {};
  var vrsta = [igralec];
  d[igralec] = 0;
  igra.viden = {};
  for (var i = 0; i < vrsta.length; i++) {
    var c = vrsta[i];
    igra.viden[c] = true;
    igra.videno[c] = true;
    if (d[c] >= r) continue;
    for (var j = 0; j < otvor[c].length; j++) {
      var n = otvor[c][j];
      if (d[n] === undefined) {
        d[n] = d[c] + 1;
        vrsta.push(n);
      }
    }
  }
}

function postaviSovraznike() {
  var d = razdalje(zacetek);
  var najvec = Math.max.apply(null, d);
  var dalec = [];
  for (var i = 0; i < cel.length; i++) {
    if (d[i] >= najvec * 0.5 && i != cilj) dalec.push(i);
  }
  igra.sovrazniki = [];
  var stevilo = Math.min(1 + Math.floor((igra.nivo - 1) / 3), 3);
  for (var i = 0; i < stevilo; i++) igra.sovrazniki.push(nakljucno(dalec));
}

function zacniNivo() {
  // z vsakim nivojem je labirint večji
  var n = igra.nivo;
  if (oblika == "krozna") {
    document.getElementById("visina").value = Math.min(4 + n, 16);
  } else if (oblika == "trikotna") {
    document.getElementById("visina").value = Math.min(6 + n, 20);
  } else {
    document.getElementById("sirina").value = Math.min(7 + 2 * (n - 1), 24);
    document.getElementById("visina").value = Math.min(7 + 2 * (n - 1), 24);
  }
  // stanje prejšnjega nivoja ne ustreza novemu labirintu
  igra.kovanci = {};
  igra.moci = {};
  igra.kljuc = -1;
  igra.imaKljuc = false;
  igra.videno = {};
  igra.viden = {};
  igra.sovrazniki = [];
  igra.pavza = true;
  novaIgra();

  var zdaj = Date.now();
  igra.ledDo = 0;
  igra.lucDo = 0;
  igra.nepremagljivDo = zdaj + 1500;
  igra.gracaDo = zdaj + 6000;                       // na začetku duhovi še spijo
  igra.potresDo = zdaj + 15000;
  igra.t0 = zdaj;
  igra.zadnjiPremik = zdaj;
  igra.pavza = false;

  // ključ je daleč od začetka
  var d = razdalje(zacetek);
  var najvec = Math.max.apply(null, d);
  var dalec = [];
  for (var i = 0; i < cel.length; i++) {
    if (d[i] >= najvec * 0.5 && i != cilj) dalec.push(i);
  }
  igra.kljuc = nakljucno(dalec);

  igra.skupajKovancev = Math.max(5, Math.floor(cel.length / 25));
  for (var i = 0; i < igra.skupajKovancev; i++) igra.kovanci[prostaCelica()] = true;
  var tipi = ["led", "led", "luc", "luc", "srce"];
  for (var i = 0; i < 3; i++) igra.moci[prostaCelica()] = nakljucno(tipi);

  postaviSovraznike();
  izracunajVidnost();
  narisi();
  izpisi();
  sporocilo("Nivo " + n + "<br><small>poišči 🔑 in pobegni</small>", 1800);
}

function zacniIgro() {
  igra = {nivo: 1, tocke: 0, zivljenja: 3, kovanci: {}, skupajKovancev: 0, moci: {}, kljuc: -1,
          imaKljuc: false, videno: {}, viden: {}, sovrazniki: [], pavza: true, t0: Date.now(),
          sekunde: 0, zadnjiPremik: 0, ledDo: 0, lucDo: 0, nepremagljivDo: 0, gracaDo: 0, potresDo: 0};
  zacniNivo();
}

// vse, kar se zgodi, ko igralec stopi na novo celico
function igraKorak() {
  var i = igralec;
  var zdaj = Date.now();

  if (igra.kovanci[i]) {
    delete igra.kovanci[i];
    igra.tocke += 10;
  }
  if (i == igra.kljuc && !igra.imaKljuc) {
    igra.imaKljuc = true;
    igra.tocke += 25;
    sporocilo("Ključ je tvoj! 🔑<br><small>izhod je odprt</small>", 1500);
  }
  if (igra.moci[i]) {
    var m = igra.moci[i];
    delete igra.moci[i];
    if (m == "led") {
      igra.ledDo = zdaj + 6000;
      sporocilo("❄ Duhovi so zamrznjeni!<br><small>dotakni se jih in jih pojej</small>", 1500);
    } else if (m == "luc") {
      igra.lucDo = zdaj + 12000;
      sporocilo("☀ Močnejša svetloba", 1200);
    } else {
      igra.zivljenja = Math.min(5, igra.zivljenja + 1);
      sporocilo("♥ Dodatno življenje", 1200);
    }
  }

  trk();
  if (!igra || igra.pavza) return;
  izracunajVidnost();

  if (i == cilj && igralec == cilj) {
    if (igra.imaKljuc) konecNivoja();
    else sporocilo("Izhod je zaklenjen 🔒<br><small>najprej poišči ključ</small>", 1200);
  }
}

// trk z duhcem: zamrznjenega poješ, sicer izgubiš življenje
function trk() {
  if (!igra || igra.pavza) return;
  var zdaj = Date.now();
  for (var k = igra.sovrazniki.length - 1; k >= 0; k--) {
    if (igra.sovrazniki[k] != igralec) continue;
    if (zdaj < igra.ledDo) {
      igra.sovrazniki.splice(k, 1);
      igra.tocke += 50;
    } else if (zdaj > igra.nepremagljivDo) {
      izgubiZivljenje();
      return;
    }
  }
}

function izgubiZivljenje() {
  igra.zivljenja--;
  if (igra.zivljenja <= 0) {
    igra.pavza = true;
    igra.sekunde = Math.floor((Date.now() - igra.t0) / 1000);
    konec = true;
    shraniNajboljsi(igra.tocke);
    sporocilo("Konec igre!<br>Točke: " + igra.tocke + "<br><small>najboljši: " + najboljsi() +
              " · pritisni »Nova igra«</small>", 0);
    return;
  }
  igralec = zacetek;
  pot = [zacetek];
  postaviSovraznike();
  igra.nepremagljivDo = Date.now() + 2000;
  igra.gracaDo = Date.now() + 2000;
  izracunajVidnost();
  sporocilo("Življenje izgubljeno!", 1000);
}

function konecNivoja() {
  igra.pavza = true;
  igra.sekunde = Math.floor((Date.now() - igra.t0) / 1000);
  var bonus = Math.max(0, 120 - igra.sekunde);
  igra.tocke += 50 * igra.nivo + bonus;
  shraniNajboljsi(igra.tocke);
  sporocilo("Nivo " + igra.nivo + " končan!<br><small>bonus za čas: +" + bonus + "</small>", 0);
  var ta = igra;
  setTimeout(function () {
    if (igra === ta && nacin == "igra") {
      igra.nivo++;
      zacniNivo();
    }
  }, 1800);
}

function premakniSovraznike() {
  var d = razdalje(igralec);
  for (var k = 0; k < igra.sovrazniki.length; k++) {
    var c = igra.sovrazniki[k];
    var opcije = otvor[c];
    var izbran = nakljucno(opcije);
    // duh te zasleduje samo, če te je zaznal (do 9 korakov daleč)
    if (d[c] <= 9 && Math.random() < 0.8) {
      for (var j = 0; j < opcije.length; j++) {
        if (d[opcije[j]] < d[izbran]) izbran = opcije[j];
      }
    }
    igra.sovrazniki[k] = izbran;
  }
}

// potres: nekaj sten se prestavi, labirint pa ostane rešljiv
function odstrani(a, b) {
  delete povezani[Math.min(a, b) + "," + Math.max(a, b)];
  otvor[a].splice(otvor[a].indexOf(b), 1);
  otvor[b].splice(otvor[b].indexOf(a), 1);
}

function potres() {
  var stevilo = Math.max(2, Math.floor(cel.length / 50));
  for (var k = 0; k < stevilo; k++) {
    for (var poskus = 0; poskus < 60; poskus++) {
      var st = nakljucno(stene);
      if (st.b == -1 || jePovezan(st.a, st.b)) continue;
      // nova vrata a-b; da ostane labirint povezan, zapremo eno prehod na stari poti med njima
      var p = potMed(st.a, st.b);
      var j = Math.floor(Math.random() * (p.length - 1));
      odstrani(p[j], p[j + 1]);
      povezi(st.a, st.b);
      break;
    }
  }
  pot = [igralec];
  platno.classList.remove("potres");
  void platno.offsetWidth;
  platno.classList.add("potres");
}

// glavna zanka igre (10-krat na sekundo)
setInterval(function () {
  if (nacin != "igra" || !igra || igra.pavza || konec) return;
  var zdaj = Date.now();
  var interval = Math.max(450, 800 - 40 * igra.nivo);

  if (zdaj > igra.gracaDo && zdaj > igra.ledDo && zdaj - igra.zadnjiPremik >= interval) {
    igra.zadnjiPremik = zdaj;
    premakniSovraznike();
    trk();
  }
  if (igra.pavza) { narisi(); izpisi(); return; }

  if (zdaj >= igra.potresDo) {
    potres();
    igra.potresDo = zdaj + Math.max(9000, 16000 - 500 * igra.nivo);
  }
  izracunajVidnost();

  // opozorilo, če je duh blizu
  var d = razdalje(igralec);
  var blizu = false;
  for (var k = 0; k < igra.sovrazniki.length; k++) {
    if (d[igra.sovrazniki[k]] <= 5 && zdaj > igra.gracaDo) blizu = true;
  }
  platno.classList.toggle("nevarnost", blizu && zdaj > igra.ledDo);

  narisi();
  izpisi();
}, 100);


// ---------- začetni zaslon ----------

var izbNacin = "lab";
var izbOblika = "pravokotna";

// pokaže, kaj je izbrano na začetnem zaslonu
function osveziZacetek() {
  document.getElementById("izbiraLab").classList.toggle("izbrana", izbNacin == "lab");
  document.getElementById("izbiraIgra").classList.toggle("izbrana", izbNacin == "igra");
  var g = document.querySelectorAll(".oblika-gumb");
  for (var i = 0; i < g.length; i++) g[i].classList.toggle("izbrana", g[i].dataset.o == izbOblika);

  // velikost izbiramo samo pri labirintu; v igri se povečuje sama
  document.getElementById("zVelikost").style.display = izbNacin == "lab" ? "block" : "none";
  document.getElementById("zOpomba").style.display = izbNacin == "igra" ? "block" : "none";
  var brez = (izbOblika == "krozna" || izbOblika == "trikotna");
  document.getElementById("zSirina").disabled = brez;
  document.getElementById("zOznakaSirina").style.opacity = brez ? 0.4 : 1;
  document.getElementById("zOznakaVisina").innerHTML =
    izbOblika == "krozna" ? "Obroči:" : (izbOblika == "trikotna" ? "Vrstice:" : "Višina:");
}

// gumb »Začni« na začetnem zaslonu
function zacni() {
  document.getElementById("oblika").value = izbOblika;
  document.getElementById("sirina").value = document.getElementById("zSirina").value;
  document.getElementById("visina").value = document.getElementById("zVisina").value;
  if (izbNacin == "igra") zagonIgra(); else zagonLabirint();
}

function skrijZacetek() {
  document.getElementById("zacetek").style.display = "none";
}

function pokaziZacetek() {
  izbOblika = oblika;
  izbNacin = igra ? "igra" : "lab";
  osveziZacetek();
  nacin = "meni";
  if (igra) igra.pavza = true;
  platno.classList.remove("nevarnost");
  document.getElementById("zacetek").style.display = "flex";
}

function zagonLabirint() {
  nacin = "lab";
  igra = null;
  document.body.className = "";
  skrijZacetek();
  sporocilo("", 1);
  novaIgra();
}

function zagonIgra() {
  nacin = "igra";
  document.body.className = "nacin-igra";
  skrijZacetek();
  zacniIgro();
}


// ---------- gumbi in tipke ----------

document.addEventListener("keydown", function (e) {
  var tipke = {ArrowUp: [0, -1], w: [0, -1], ArrowRight: [1, 0], d: [1, 0],
               ArrowDown: [0, 1], s: [0, 1], ArrowLeft: [-1, 0], a: [-1, 0]};
  if (e.target.tagName == "INPUT" && e.target.type == "number") return;
  if (tipke[e.key]) {
    e.preventDefault();
    premik(tipke[e.key][0], tipke[e.key][1]);
  }
});

document.getElementById("gumbNov").onclick = function () { igra = null; novaIgra(); };
document.getElementById("gumbResi").onclick = resi;
document.getElementById("gumbPonastavi").onclick = ponastavi;
document.getElementById("gumbIgra").onclick = zacniIgro;
document.getElementById("gumbMeni").onclick = pokaziZacetek;
document.getElementById("izbiraLab").onclick = function () { izbNacin = "lab"; osveziZacetek(); };
document.getElementById("izbiraIgra").onclick = function () { izbNacin = "igra"; osveziZacetek(); };
document.getElementById("gumbZacni").onclick = zacni;
var gumbiOblik = document.querySelectorAll(".oblika-gumb");
for (var i = 0; i < gumbiOblik.length; i++) {
  gumbiOblik[i].onclick = function () {
    izbOblika = this.dataset.o;
    // primerna začetna velikost za vsako obliko
    var privzeto = {pravokotna: 30, krozna: 15, trikotna: 20, sestkotna: 20};
    document.getElementById("zVisina").value = privzeto[izbOblika];
    document.getElementById("zSirina").value = privzeto[izbOblika];
    osveziZacetek();
  };
}
document.getElementById("oblika").onchange = function () {
  if (nacin == "igra") zacniIgro(); else { igra = null; novaIgra(); }
};

// poteg s prstom po labirintu (za telefon)
var dotikX = 0, dotikY = 0;
platno.addEventListener("touchstart", function (e) {
  dotikX = e.touches[0].clientX;
  dotikY = e.touches[0].clientY;
}, {passive: true});
platno.addEventListener("touchmove", function (e) { e.preventDefault(); }, {passive: false});
platno.addEventListener("touchend", function (e) {
  var ax = e.changedTouches[0].clientX - dotikX;
  var ay = e.changedTouches[0].clientY - dotikY;
  if (Math.max(Math.abs(ax), Math.abs(ay)) < 20) return;
  premik(ax, ay);
});

// ob spremembi velikosti okna labirint znova prilagodimo
window.addEventListener("resize", function () {
  if (cel.length > 0) prilagodiVelikost();
});

osveziZacetek();

// če pride do napake, jo izpišemo na strani (da jo vidimo brez konzole)
window.onerror = function (sporocilo, datoteka, vrstica) {
  document.getElementById("podatki").innerHTML = "Napaka: " + sporocilo + " (vrstica " + vrstica + ")";
};

// labirint se nariše takoj ob odprtju strani
novaIgra();

// ko se stran povsem naloži, še enkrat prilagodimo velikost (okno je takrat že pravilne velikosti)
window.addEventListener("load", function () {
  prilagodiVelikost();
});
