# Labirint

Spletna stran z labirintom, narejena v HTML5, CSS in JavaScriptu (brez knjižnic).
Labirint se generira sam, po njem pa lahko potuješ ročno ali pa ga reši računalnik.

## Funkcije

- Štiri oblike labirinta: pravokotni, krožni, trikotni in šesterokotni
- Poljubna velikost (širina in višina od 5 do 80, privzeto 30 × 30). Pri krožnem labirintu višina pomeni število obročev (največ 40), pri trikotnem število vrstic, širina pa se ne uporablja
- Naključno generiranje labirinta (iskanje v globino)
- Ročno potovanje objekta od začetka (zgoraj levo) do cilja (spodaj desno)
- Samodejno reševanje z iskanjem v širino (BFS), z animacijo preiskanih celic
- Barvanje poti od začetka do trenutnega položaja, če greš nazaj, se pot izbriše
- Nastavljiva hitrost reševanja
- Števec korakov in dolžine poti

## Zagon

Ni namestitve. Prenesi projekt in odpri `index.html` v brskalniku.

```
git clone <povezava-do-repozitorija>
cd labirint
# odpri index.html v brskalniku
```

## Upravljanje

| Tipka / gumb | Opis |
| --- | --- |
| Puščice ali W, A, S, D | Premik objekta |
| Oblika | Izbira oblike labirinta (labirint se takoj ustvari na novo) |
| Nov labirint | Ustvari nov labirint z izbrano širino in višino |
| Reši | Samodejno poišče pot do cilja |
| Ponastavi | Vrne objekt na začetek in izbriše pot |
| Hitrost | Hitrost animacije pri samodejnem reševanju |

## Struktura projekta

```
labirint/
├── index.html    # struktura strani
├── style.css     # videz
├── script.js     # generiranje labirinta, premikanje, reševanje, risanje
├── favicon.svg   # ikona strani
└── README.md
```

## Kako deluje

- **Generiranje:** algoritem iskanja v globino iz začetne celice naključno podira stene med sosednjimi celicami. Tako nastane labirint z natanko eno potjo med vsakima dvema celicama.
- **Shranjevanje:** za vsako celico je v bitni maski zapisano, v katere smeri je prehod odprt.
- **Reševanje:** BFS poišče najkrajšo pot od trenutnega položaja do cilja, objekt pa se nato premakne po njej.
- **Risanje:** vse se riše na `<canvas>`.


link do spleta:
https://lilremzy.github.io/Labirint/
