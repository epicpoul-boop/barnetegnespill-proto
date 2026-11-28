# Barnetegnespill — prototype

Enkel nettprototype av et barnetegnespill for 3–6 år: tegn en figur fritt på et blankt ark, og se den gå gjennom et håndtegnet papirlandskap.

## Åpne

Åpne på telefonen:

**https://epicpoul-boop.github.io/barnetegnespill-proto/**

Kilde: [github.com/epicpoul-boop/barnetegnespill-proto](https://github.com/epicpoul-boop/barnetegnespill-proto). Du kan også åpne `index.html` direkte i nettleseren.

Laget for stående mobil (iPhone Safari). Fungerer også på datamaskin med mus.

## Slik virker det

1. **Tegn** hva du vil på et blankt ark: en figur med hode, kropp, armer, bein og gjerne hale. Ingen skjelett eller hjelpelinjer.
2. Velg farge. Én tynn tusjstrek. Angre og visk ut finnes nederst.
3. Trykk **Gå!** Spillet finner selv hode, armer, bein (og hale). Tegningen blir et enkelt bilde som wagger, hopper og svaier bortover, uten å dele seg opp.
4. Trykk **Tegn** øverst til venstre for å tegne helten på nytt (strekene huskes).
5. Den lille 🦴-knappen oppe til høyre (eller `?debug` i adressen) viser leddene som ble funnet.

Hvis du ikke tegner noe, vises en enkel standardfigur. Hvis spillet ikke finner noen kropp (f.eks. bare en krusedull), hopper hele tegningen av gårde i ett stykke.

### Automatisk gjenkjenning (alt skjer i nettleseren, gratis, ingen server)

- **AI-modell** (`models/pose.onnx`, 45 MB): leddmodellen fra Metas [Animated Drawings](https://github.com/facebookresearch/AnimatedDrawings) (MIT-lisens), trent på barnetegninger, gjort om til ONNX og komprimert (int8). Kjøres med onnxruntime-web. Den lastes ned i bakgrunnen når barnet begynner å tegne, og bruker ca. 0,25–0,3 s per tegning.
- **Regelbasert reserve** (`heuristic.js`, ingen nedlasting): tegningen gjøres om til en maske, lukkede former fylles, maska tynnes til et «skjelett», og hode (tykkeste ende), bein (nederste ender), armer og hale finnes fra endene. Brukes hvis modellen ikke er lastet ennå eller er offline, og til å finne halen (AI-modellen har ikke noe halepunkt).
- Hele tegningen ligger på et finmasket rutenett og bøyes mykt etter leddene (f.eks. armer og bein som svaier litt), med wagg, hopp og squash. Ingenting klippes opp, så det blir ingen sprekker. Hvis ingen kropp blir funnet, wagger og humper hele bildet likevel.

## Kode

Spillet ligger i `index.html`, gjenkjenningen i `heuristic.js` og `models/pose.onnx` (ingen byggetrinn). Strukturen er laget for å kunne vokse senere (f.eks. tegnede klosser med fysikk som i Trine, og følelser).

## Utvikling

```bash
# lokal server
python3 -m http.server 8080 --directory .
```
