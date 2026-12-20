# Elevgennemgang

Elevgennemgang er et Windows-program til AspIT Sønderjyllands elevgennemgange. Én person skriver i programmet på projektoren, mens I taler om eleverne. Programmet gemmer hver gennemgang, så I kan se, hvordan hver elev har udviklet sig over tid.

![Gennemgangen af en elev: de medarbejdere, der har fokus på eleven, elevens farver for trivsel og parathed fra de seneste gennemgange, den forrige vurdering og den nye vurdering med farve og opsummering for trivsel og parathed og handlinger med deres ansvarlige.](docs/billeder/gennemgang.png)

## Det kan programmet

- **Gennemgang:** Programmet viser eleverne én ad gangen med den forrige vurdering ved siden af. Hver elev får en farve (grøn, gul eller rød) og en kort opsummering for to ting: **trivsel**, altså hvordan eleven har det, og **parathed**, altså hvor klar eleven er til det næste skridt, for eksempel praktik eller job. Parathed kan I springe over for en elev. Til sidst tilføjer du handlinger, og hver handling kan få én eller flere **ansvarlige** medarbejdere, som har sagt ja til at gøre den. Ved elevens navn står de medarbejdere, der har **fokus** på eleven, og dem kan du også ændre her. Du kan gøre det hele fra tastaturet, og programmet gemmer selv.
- **Overblik:** Alle nuværende elever, delt op efter semester, med deres farver fra de seneste seks gennemgange. Øverst vælger du, om du vil se trivsel eller parathed. En elev, hvis seneste farve er dårligere end farven før, er markeret med "Faldet".
- **Historik:** Én elevs farver, opsummeringer og handlinger fra alle gennemgange, både for trivsel og parathed. Du åbner den fra gennemgangen, overblikket, handlingerne eller elevlisten.
- **Handlinger:** Alle handlinger fra den seneste gennemgang på én liste, elev for elev med de ansvarlige efter hver handling. Under **Vis efter** kan du vælge **Medarbejder** og få handlingerne medarbejder for medarbejder, så hver person hører, hvad de har sagt ja til. Handlinger uden ansvarlige står til sidst under "Uden ansvarlig".
- **Elever:** Du tilføjer elever med navn og startmåned (januar eller august), og programmet regner selv elevens semester ud. En elev, der er stoppet, flytter du til tidligere elever. Historikken bliver bevaret. Med knappen **Fokus** i elevens række vælger du, hvilke medarbejdere der har fokus på eleven.
- **Medarbejdere:** Under **Indstillinger** og **Medarbejdere** fører I listen over afdelingens medarbejdere med navn og initialer, for eksempel "KASØ". Hver medarbejder kan få et billede, som du vælger som en JPG- eller PNG-fil. Billedet vises som en lille rund figur ved initialerne, og programmet gemmer kun en lille kopi af det.

![Overblikket: eleverne delt op efter semester med farverne fra de seneste seks gennemgange. Elever, der er faldet, er markeret.](docs/billeder/overblik.png)

![Historikken for en elev: de medarbejdere, der har fokus på eleven, og hver gennemgang med farve og opsummering for trivsel og parathed og handlinger med deres ansvarlige, den nyeste først.](docs/billeder/historik.png)

![Handlingerne fra den seneste gennemgang, medarbejder for medarbejder, med handlingerne uden ansvarlige til sidst.](docs/billeder/handlinger.png)

## Installér programmet

Programmet kører på Windows 11.

1. Gå til [den seneste udgivelse](https://github.com/JOGR-aspit/aspit-soenderjylland-elevgennemgang/releases/latest), og hent filen `Elevgennemgang_…_x64-setup.exe` under **Assets**.
2. Åbn filen. Programmet er ikke kodesigneret, så Windows viser advarslen "Windows beskyttede din pc". Vælg **Flere oplysninger** og derefter **Kør alligevel**.
3. Følg installationen. Den kræver ikke administratorrettigheder.

## Prøv programmet med eksempeldata

Vil du se programmet med data i, før I skriver jeres egne elever ind, så [hent eksempelfilen](https://github.com/JOGR-aspit/aspit-soenderjylland-elevgennemgang/raw/main/docs/elevgennemgang-eksempel.sqlite). Den indeholder 50 elever, 30 gennemgange fra februar 2022 til december 2026 og 8 medarbejdere uden billeder. Alle navne og tekster er opdigtede.

1. Gem filen, for eksempel i mappen Overførsler.
2. Start Elevgennemgang. Vælg **Åbn en fil, I allerede har**, og vælg `elevgennemgang-eksempel.sqlite`. Har programmet allerede en fil åben, vælger du først **Indstillinger** og **Brug en anden fil**.
3. Prøv alt det, du vil. Filen er kun til at øve på.

Programmet åbner den fil, der sidst var åben. Skift tilbage til jeres egen fil på samme måde. Skriv ikke rigtige elever ind i eksempelfilen.

## Kom i gang med jeres egne elever

1. Start Elevgennemgang, og vælg **Opret en ny fil**. Vælg, hvor filen skal ligge (se [Jeres data](#jeres-data)). Programmet åbner den selv næste gang.
2. Gå til **Elever**, og vælg **Tilføj elev** for hver elev.
3. Vælg **Indstillinger** og **Medarbejdere**, og vælg **Tilføj medarbejder** for hver medarbejder.
4. Gå til **Gennemgang**, og vælg **Start ny gennemgang**. Datoen er på forhånd sat til i dag.

## Under mødet

Brug venstre Alt-tast. AltGr virker ikke, fordi AltGr+2 skriver @ og AltGr+4 skriver $.

| Tast | Det sker |
| --- | --- |
| Alt+1, Alt+2, Alt+3 | Vælger grøn, gul eller rød for trivsel. Tryk igen for at fjerne farven. |
| Alt+4, Alt+5, Alt+6 | Vælger grøn, gul eller rød for parathed. Tryk igen for at fjerne farven. |
| Alt+↓ og Alt+↑ | Går til næste eller forrige elev. |
| Alt+H | Åbner elevens historik. Esc lukker den igen. |
| Alt+F | Vælger, hvilke medarbejdere der har fokus på eleven. Mellemrum sætter og fjerner et flueben, og Esc lukker. |
| Alt+A i en handling | Vælger, hvem der er ansvarlig for handlingen. Elevens fokus står øverst. Esc lukker, og markøren er tilbage i handlingen. |
| Tab og Shift+Tab | Går mellem trivsel, parathed og handlinger. |
| Enter i en handling | Går til feltet til den næste handling. |
| Backspace i en tom handling | Fjerner handlingen. |

Programmet gemmer hver ændring med det samme, og øverst står der "Gemt". Kan programmet ikke gemme, viser det en besked øverst. Det, du har skrevet, bliver stående, og programmet spørger, før du lukker vinduet.

## Jeres data

- **Én fil:** Alt ligger i den fil, I har valgt. Programmet bruger ikke internettet og sender ingenting nogen steder hen.
- **Hvor filen skal ligge:** Læg filen i en mappe på computeren, som OneDrive og SharePoint ikke synkroniserer. Ellers kan to computere komme til at åbne filen på samme tid, og SharePoint gemmer gamle udgaver, som en sletning ikke når. På mange skolecomputere synkroniserer OneDrive mappen Dokumenter.
- **Sikkerhedskopier:** Hver gang programmet er startet, tager det en kopi af filen, før det ændrer den første gang. Kopierne ligger i en mappe ved siden af filen, for eksempel `elevgennemgang-sikkerhedskopier`, og programmet beholder de 10 nyeste.
- **Indsigt:** Vælg **Gem som PDF** i elevens historik for at få én PDF med alt, programmet har om eleven.
- **Medarbejdere:** Medarbejderne og deres billeder ligger i den samme fil og kommer med i sikkerhedskopierne. Sletter du en medarbejder under **Redigér**, forsvinder navnet fra alle elever og handlinger, også i tidligere gennemgange. Handlingerne bliver stående. Programmet fortæller først, hvilke elever og handlinger det drejer sig om.
- **Sletning:** Vælg **Slet eleven helt** i elevens historik. Programmet fjerner eleven fra filen og fra sine sikkerhedskopier, og det kan ikke fortrydes. Kopier uden for programmet, for eksempel PDF'er, I har gemt, skal I selv slette.
