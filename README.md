# Barnetegnespill — prototype

Enkel nettprototype av et barnetegnespill for 3–6 år: tegn på et skjelett (som i Draw Something), og se figuren gå automatisk gjennom et koselig, sidescrollende trolllandskap inspirert av Romsdalen.

## Åpne

Åpne på telefonen:

**https://epicpoul-boop.github.io/barnetegnespill-proto/**

Kilde: [github.com/epicpoul-boop/barnetegnespill-proto](https://github.com/epicpoul-boop/barnetegnespill-proto). Du kan også åpne `index.html` direkte i nettleseren.

Laget for stående mobil (iPhone Safari). Fungerer også på datamaskin med mus.

## Slik virker det

1. **Tegn** i feltene for hode, kropp, armer og bein. Streker klippes til feltet de starter i.
2. Velg farge, tynn eller tykk pensel. Angre og visk ut finnes nederst.
3. Trykk **Gå!** — figuren går av seg selv mot høyre. Bakgrunnen ruller forbi.
4. Trykk **Tegn** øverst til venstre for å tegne helten på nytt (strekene huskes).

Hvis et felt er tomt, vises en enkel standardfigur der, så helten alltid kan gå.

## Kode

Alt ligger i én fil, `index.html` (ingen byggetrinn). Strukturen er laget for å kunne vokse senere (f.eks. tegnede klosser med fysikk som i Trine, og følelser).

## Utvikling

```bash
# lokal server
python3 -m http.server 8080 --directory .
```
