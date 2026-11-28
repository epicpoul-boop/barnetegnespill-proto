# Barnetegnespill — prototype

Enkel nettprototype av et barnetegnespill for 3–6 år: tegn en figur på ett ark (med svakt synlige ledd), og se den gå gjennom et håndtegnet papirlandskap.

## Åpne

Åpne på telefonen:

**https://epicpoul-boop.github.io/barnetegnespill-proto/**

Kilde: [github.com/epicpoul-boop/barnetegnespill-proto](https://github.com/epicpoul-boop/barnetegnespill-proto). Du kan også åpne `index.html` direkte i nettleseren.

Laget for stående mobil (iPhone Safari). Fungerer også på datamaskin med mus.

## Slik virker det

1. **Tegn** på ett sammenhengende ark. Skjelettet er bare svake ledd (hode, skuldre, hofter, hale) med proporsjoner som en stående tegneseriehund. Ingen synlige bokser.
2. Velg farge. Én tynn tusjstrek. Angre og visk ut finnes nederst.
3. Trykk **Gå!** — figuren går av seg selv mot høyre gjennom et papirlandskap (kullhills, krusedulle-gress, trær og blomster).
4. Trykk **Tegn** øverst til venstre for å tegne helten på nytt (strekene huskes).

Hvis du ikke tegner noe, vises en enkel standardfigur så det likevel går an å gå.

Strekene fordeles usynlig til nærmeste ledd, med overlapping ved leddene, slik at tegningen ser ut som ett bilde og kan animeres uten harde kutt.

## Kode

Alt ligger i én fil, `index.html` (ingen byggetrinn). Strukturen er laget for å kunne vokse senere (f.eks. tegnede klosser med fysikk som i Trine, og følelser).

## Utvikling

```bash
# lokal server
python3 -m http.server 8080 --directory .
```
