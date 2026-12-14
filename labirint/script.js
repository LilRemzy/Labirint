// verzija 3 (če te vrstice ni na vrhu, imaš staro datoteko)
// smeri so shranjene kot biti: 1 = gor, 2 = desno, 4 = dol, 8 = levo
var GOR = 1, DESNO = 2, DOL = 4, LEVO = 8;
var dx = {1: 0, 2: 1, 4: 0, 8: -1};
var dy = {1: -1, 2: 0, 4: 1, 8: 0};
var nasprotna = {1: DOL, 2: LEVO, 4: GOR, 8: DESNO};

var platno = document.getElementById("platno");
var ctx = platno.getContext("2d");

var sirina = 30;
var visina = 30;
var velikost = 24;       // velikost ene celice v pikslih

var labirint;            // labirint[y][x] = kam lahko greš iz te celice
var igralec = {x: 0, y: 0};   // trenutna pozicija
var pot = [{x: 0, y: 0}];     // seznam celic, po katerih smo šli
var preiskano = [];      // celice, ki jih je pregledal algoritem
var koraki = 0;
var konec = false;
var animacija = null;    // podatki o samodejnem reševanju


// ---------- ustvarjanje labirinta ----------

function ustvariLabirint() {
  labirint = [];
  var obiskano = [];
  for (var y = 0; y < visina; y++) {
    labirint.push([]);
    obiskano.push([]);
    for (var x = 0; x < sirina; x++) {
      labirint[y].push(0);
      obiskano[y].push(false);
    }
  }

  // iskanje v globino s skladom
  var sklad = [[0, 0]];
  obiskano[0][0] = true;

  while (sklad.length > 0) {
    var trenutna = sklad[sklad.length - 1];
    var x = trenutna[0];
    var y = trenutna[1];

    // poiščemo sosede, ki še niso obiskani
    var mozne = [];
    var smeri = [GOR, DESNO, DOL, LEVO];
    for (var i = 0; i < smeri.length; i++) {
      var s = smeri[i];
      var nx = x + dx[s];
      var ny = y + dy[s];
      if (nx >= 0 && ny >= 0 && nx < sirina && ny < visina && !obiskano[ny][nx]) {
        mozne.push(s);
      }
    }

    if (mozne.length == 0) {
      sklad.pop();
    } else {
      var smer = mozne[Math.floor(Math.random() * mozne.length)];
      var nx = x + dx[smer];
      var ny = y + dy[smer];
      labirint[y][x] = labirint[y][x] | smer;
      labirint[ny][nx] = labirint[ny][nx] | nasprotna[smer];
      obiskano[ny][nx] = true;
      sklad.push([nx, ny]);
    }
  }
}

function novaIgra() {
  sirina = parseInt(document.getElementById("sirina").value) || 30;
  visina = parseInt(document.getElementById("visina").value) || 30;
  // omejimo velikost
  sirina = Math.max(5, Math.min(80, sirina));
  visina = Math.max(5, Math.min(80, visina));
  document.getElementById("sirina").value = sirina;
  document.getElementById("visina").value = visina;

  ustvariLabirint();
  prilagodiVelikost();
  ponastavi();
}

// velikost labirinta prilagodimo oknu (da se prilega na telefon, tablico in veliki zaslon)
function prilagodiVelikost() {
  var prostorSirina = Math.min(window.innerWidth - 50, 1000);
  var prostorVisina = window.innerHeight - 240;
  var prostor = Math.max(150, Math.min(prostorSirina, prostorVisina));
  velikost = Math.max(3, Math.floor(prostor / Math.max(sirina, visina)));

  // za ostro sliko na zaslonih z visoko ločljivostjo
  var dpr = window.devicePixelRatio || 1;
  platno.width = sirina * velikost * dpr;
  platno.height = visina * velikost * dpr;
  platno.style.width = (sirina * velikost) + "px";
  platno.style.height = (visina * velikost) + "px";
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (igralec) narisi();   // ob prvem zagonu igralca še ni
}

function ponastavi() {
  igralec = {x: 0, y: 0};
  pot = [{x: 0, y: 0}];
  preiskano = [];
  koraki = 0;
  konec = false;
  animacija = null;
  document.getElementById("cilj-sporocilo").style.display = "none";
  narisi();
  izpisi();
}


// ---------- premikanje ----------

function premik(smer) {
  if (konec || animacija) return;
  if ((labirint[igralec.y][igralec.x] & smer) == 0) return;   // stena
  naCelico(igralec.x + dx[smer], igralec.y + dy[smer]);
}

function naCelico(x, y) {
  var n = pot.length;
  // če gremo nazaj na prejšnjo celico, pot izbrišemo
  if (n > 1 && pot[n - 2].x == x && pot[n - 2].y == y) {
    pot.pop();
  } else {
    pot.push({x: x, y: y});
  }
  igralec = {x: x, y: y};
  koraki++;

  if (x == sirina - 1 && y == visina - 1) {
    konec = true;
    animacija = null;
    var okno = document.getElementById("cilj-sporocilo");
    okno.innerHTML = "Cilj! Koraki: " + koraki;
    okno.style.display = "block";
  }
  narisi();
  izpisi();
}


// ---------- samodejno reševanje (BFS) ----------

function poisciPot(zacetek) {
  var prej = [];
  for (var y = 0; y < visina; y++) {
    prej.push([]);
    for (var x = 0; x < sirina; x++) prej[y].push(null);
  }

  var vrsta = [zacetek];
  var vrstniRed = [];
  prej[zacetek.y][zacetek.x] = zacetek;
  var i = 0;

  while (i < vrsta.length) {
    var c = vrsta[i];
    i++;
    vrstniRed.push(c);
    if (c.x == sirina - 1 && c.y == visina - 1) break;

    var smeri = [GOR, DESNO, DOL, LEVO];
    for (var j = 0; j < 4; j++) {
      var s = smeri[j];
      if ((labirint[c.y][c.x] & s) == 0) continue;
      var nx = c.x + dx[s];
      var ny = c.y + dy[s];
      if (prej[ny][nx] != null) continue;
      prej[ny][nx] = c;
      vrsta.push({x: nx, y: ny});
    }
  }

  // pot sestavimo od cilja nazaj do začetka
  var rezultat = [];
  var c = {x: sirina - 1, y: visina - 1};
  while (c.x != zacetek.x || c.y != zacetek.y) {
    rezultat.push(c);
    c = prej[c.y][c.x];
  }
  rezultat.reverse();
  return {pot: rezultat, pregledano: vrstniRed};
}

function resi() {
  if (konec) ponastavi();
  if (animacija) return;
  var r = poisciPot(igralec);
  preiskano = [];
  animacija = {pot: r.pot, pregledano: r.pregledano, i: 0, j: 0, zadnjiCas: Date.now(), ostanek: 0};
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

  for (var n = 0; n < k && animacija; n++) {
    if (animacija.j < animacija.pregledano.length) {
      // najprej pokažemo, katere celice je algoritem pregledal
      animacija.j += 3;
      preiskano = animacija.pregledano.slice(0, animacija.j);
    } else if (animacija.i < animacija.pot.length) {
      var c = animacija.pot[animacija.i];
      animacija.i++;
      var a = animacija;
      naCelico(c.x, c.y);
      if (a.i >= a.pot.length) animacija = null;
    } else {
      animacija = null;
    }
  }
  narisi();
  if (animacija) requestAnimationFrame(korakAnimacije);
}


// ---------- risanje ----------

function narisi() {
  // ozadje
  ctx.fillStyle = "#fbf8f1";
  ctx.fillRect(0, 0, platno.width, platno.height);

  // preiskane celice
  ctx.fillStyle = "#d9e8ff";
  for (var i = 0; i < preiskano.length; i++) {
    ctx.fillRect(preiskano[i].x * velikost, preiskano[i].y * velikost, velikost, velikost);
  }

  // začetek in cilj (z napisoma S in C, če je dovolj prostora)
  ctx.fillStyle = "#ffd966";
  ctx.fillRect(0, 0, velikost, velikost);
  ctx.fillStyle = "#7ed990";
  ctx.fillRect((sirina - 1) * velikost, (visina - 1) * velikost, velikost, velikost);
  if (velikost >= 14) {
    ctx.fillStyle = "#5c4a00";
    ctx.font = "bold " + Math.floor(velikost * 0.5) + "px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("S", velikost / 2, velikost / 2 + 1);
    ctx.fillStyle = "#14532d";
    ctx.fillText("C", (sirina - 0.5) * velikost, (visina - 0.5) * velikost + 1);
  }

  // pot (barva se počasi spreminja od oranžne prek zelene do modre)
  ctx.lineWidth = velikost * 0.38;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  var skupaj = Math.max(pot.length, sirina + visina);
  for (var i = 1; i < pot.length; i++) {
    ctx.strokeStyle = "hsl(" + (25 + i / skupaj * 200) + ", 75%, 55%)";
    ctx.beginPath();
    ctx.moveTo(pot[i - 1].x * velikost + velikost / 2, pot[i - 1].y * velikost + velikost / 2);
    ctx.lineTo(pot[i].x * velikost + velikost / 2, pot[i].y * velikost + velikost / 2);
    ctx.stroke();
  }

  // stene
  ctx.strokeStyle = "#1d2b53";
  ctx.lineWidth = Math.max(2, velikost / 9);
  ctx.lineCap = "round";
  ctx.beginPath();
  for (var y = 0; y < visina; y++) {
    for (var x = 0; x < sirina; x++) {
      var px = x * velikost;
      var py = y * velikost;
      var o = labirint[y][x];
      if ((o & GOR) == 0)  { ctx.moveTo(px, py); ctx.lineTo(px + velikost, py); }
      if ((o & LEVO) == 0) { ctx.moveTo(px, py); ctx.lineTo(px, py + velikost); }
      if (y == visina - 1) { ctx.moveTo(px, py + velikost); ctx.lineTo(px + velikost, py + velikost); }
      if (x == sirina - 1) { ctx.moveTo(px + velikost, py); ctx.lineTo(px + velikost, py + velikost); }
    }
  }
  ctx.stroke();

  // igralec (rdeča kroglica z belim robom in odsevom)
  var ix = igralec.x * velikost + velikost / 2;
  var iy = igralec.y * velikost + velikost / 2;
  var r = velikost * 0.3;
  ctx.fillStyle = "#e03131";
  ctx.strokeStyle = "white";
  ctx.lineWidth = Math.max(1.5, velikost / 14);
  ctx.beginPath();
  ctx.arc(ix, iy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "rgba(255, 255, 255, 0.6)";
  ctx.beginPath();
  ctx.arc(ix - r * 0.35, iy - r * 0.35, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
}

function izpisi() {
  document.getElementById("podatki").innerHTML =
    "Velikost: " + sirina + " x " + visina + " | Koraki: " + koraki + " | Dolžina poti: " + (pot.length - 1);
}


// ---------- gumbi in tipke ----------

document.addEventListener("keydown", function (e) {
  var tipke = {ArrowUp: GOR, w: GOR, ArrowRight: DESNO, d: DESNO,
               ArrowDown: DOL, s: DOL, ArrowLeft: LEVO, a: LEVO};
  if (e.target.tagName == "INPUT" && e.target.type == "number") return;
  if (tipke[e.key]) {
    e.preventDefault();
    premik(tipke[e.key]);
  }
});

document.getElementById("gumbNov").onclick = novaIgra;
document.getElementById("gumbResi").onclick = resi;
document.getElementById("gumbPonastavi").onclick = ponastavi;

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
  if (Math.abs(ax) > Math.abs(ay)) premik(ax > 0 ? DESNO : LEVO);
  else premik(ay > 0 ? DOL : GOR);
});

// ob spremembi velikosti okna labirint znova prilagodimo
window.addEventListener("resize", function () {
  if (labirint) prilagodiVelikost();
});

// če pride do napake, jo izpišemo na strani (da jo vidimo brez konzole)
window.onerror = function (sporocilo, datoteka, vrstica) {
  document.getElementById("podatki").innerHTML = "Napaka: " + sporocilo + " (vrstica " + vrstica + ")";
};

// labirint se nariše takoj ob odprtju strani
novaIgra();

// ko se stran povsem naloži, še enkrat prilagodimo velikost (okno je takrat že pravilne velikosti)
window.addEventListener("load", function () {
  prilagodiVelikost();
  izpisi();
});
