# Elevgennemgang

Elevgennemgang er et Windows-program til AspIT Sønderjyllands elevgennemgange. Én person skriver i programmet på projektoren, mens I taler om eleverne, og I kan også vurdere en enkelt elev, når der sker noget. Programmet gemmer hver elevs vurderinger med deres dato, så I kan se, hvordan hver elev har udviklet sig over tid.

![Gennemgang under et møde: eleverne med farverne fra dagens vurderinger, og for den valgte elev de medarbejdere, der har fokus på eleven, en graf over elevens farver for trivsel og en for parathed det seneste år med den nye vurdering yderst, den forrige vurdering og den nye vurdering med farve og opsummering for trivsel og parathed og handlinger med deres ansvarlige.](docs/billeder/gennemgang.png)

## Det kan programmet

- **Gennemgang:** Programmet viser alle nuværende elever, og for den valgte elev den seneste vurdering. Med **Start ny vurdering** skriver du en ny vurdering med dagens dato og har den forrige ved siden af. En elev kan få én vurdering om dagen. Hver vurdering giver eleven en farve (grøn, gul eller rød) og en kort opsummering for to ting: **trivsel**, altså hvordan eleven har det, og **parathed**, altså hvor klar eleven er til det næste skridt, for eksempel praktik eller job. Parathed kan I springe over for en elev. Til sidst tilføjer du handlinger, og hver handling kan få én eller flere **ansvarlige** medarbejdere, som har sagt ja til at gøre den. Ved elevens navn står de medarbejdere, der har **fokus** på eleven, og dem kan du også ændre her. Under navnet viser to grafer elevens farver for trivsel og parathed det seneste år, og den nye vurdering kommer med, så snart du vælger en farve. Du kan gøre det hele fra tastaturet, og programmet gemmer selv. Elevens seneste vurdering kan du rette med **Redigér vurdering**, og datoen med **Ret dato**.
- **Overblik:** Alle nuværende elever, delt op efter semester, med en graf over hver elevs farver det seneste år og datoen for den seneste vurdering. I grafen er hver vurdering et punkt på sin dato. Grøn står øverst, gul i midten og rød nederst, og linjen holder farven til næste vurdering. Den stiplede linje går fra elevens seneste vurdering til i dag, så en lang stiplet linje viser, at det er længe siden. Peg på et punkt for at se farven og datoen. Øverst vælger du, om du vil se trivsel eller parathed. En elev, hvis seneste farve er dårligere end farven før, er markeret med "Faldet". Under **Fokus** efter navnet står de medarbejdere, der har fokus på eleven, og under **Handlinger** til sidst i rækken står handlingerne fra elevens seneste vurdering med de ansvarlige efter hver handling. En medarbejder med et billede vises kun med billedet, og en uden billede med initialerne. Peg på en medarbejder for at se navnet.
- **Historik:** Alle én elevs vurderinger med farver, opsummeringer og handlinger, både for trivsel og parathed. Øverst viser to grafer alle elevens vurderinger, og vælger du et punkt, går du til den vurdering. Du åbner historikken fra gennemgangen, overblikket, handlingerne eller elevlisten.
- **Handlinger:** Handlingerne fra hver nuværende elevs seneste vurdering på én liste, elev for elev med vurderingens dato og de ansvarlige efter hver handling. Under **Vis efter** kan du vælge **Medarbejder** og få handlingerne medarbejder for medarbejder, så hver person hører, hvad de har sagt ja til. Handlinger uden ansvarlige står til sidst under "Uden ansvarlig".
- **Elever:** Du tilføjer elever med navn og startmåned (januar eller august), og programmet regner selv elevens semester ud. En elev, der er stoppet, flytter du til tidligere elever. Historikken bliver bevaret. Med knappen **Fokus** i elevens række vælger du, hvilke medarbejdere der har fokus på eleven.
- **Medarbejdere:** Under **Indstillinger** og **Medarbejdere** fører I listen over afdelingens medarbejdere med navn og initialer, for eksempel "KASØ". Hver medarbejder kan få et billede, som du vælger som en JPG- eller PNG-fil. Billedet vises som en lille rund figur ved initialerne, og programmet gemmer kun en lille kopi af det.

![Overblikket: eleverne delt op efter semester med de medarbejdere, der har fokus på eleven, en graf over hver elevs farver for trivsel det seneste år under månederne og "i dag", datoen for den seneste vurdering og handlingerne fra den seneste vurdering med de ansvarlige. Elever, der er faldet, er markeret.](docs/billeder/overblik.png)

![Historikken for en elev: de medarbejdere, der har fokus på eleven, en graf for trivsel og en for parathed over alle elevens vurderinger, og hver vurdering med farve og opsummering for trivsel og parathed og handlinger med deres ansvarlige, den nyeste først.](docs/billeder/historik.png)

![Handlingerne fra hver elevs seneste vurdering, elev for elev med vurderingens dato og de ansvarlige.](docs/billeder/handlinger.png)

## Installér programmet

Programmet kører på Windows 11.

1. Gå til [den seneste udgivelse](https://github.com/JOGR-aspit/aspit-soenderjylland-elevgennemgang/releases/latest), og hent filen `Elevgennemgang_…_x64-setup.exe` under **Assets**.
2. Åbn filen. Programmet er ikke kodesigneret, så Windows viser advarslen "Windows beskyttede din pc". Vælg **Flere oplysninger** og derefter **Kør alligevel**.
3. Følg installationen. Den kræver ikke administratorrettigheder.

Det skal I kun gøre én gang på hver computer. Bagefter holder programmet sig selv opdateret.

## Nye udgaver

Hver gang programmet starter, ser det efter en ny udgave på GitHub. Er der en, henter og installerer programmet den, før det åbner jeres fil. Det lukker og åbner igen af sig selv, og I skal ikke gøre noget. Installationen rører ikke filen med jeres elever og vurderinger. Uden internet åbner programmet i den udgave, I har, og ser efter igen, næste gang det starter.

- **Har I 0.1.0 eller 0.2.0?** De kan ikke opdatere sig selv. Installér den nyeste udgave én sidste gang på hver computer, som beskrevet under [Installér programmet](#installér-programmet). I installerer den oven på den gamle.
- **Åbner programmet ikke igen?** Så start det selv. Kan det slet ikke åbne, for eksempel fordi computeren gik ud midt i en installation, så installér den nyeste udgave på samme måde. Jeres fil er der stadig.
- **Hvilken udgave har I?** Den står nederst under **Indstillinger**.

## Prøv programmet med eksempeldata

Vil du se programmet med data i, før I skriver jeres egne elever ind, så [hent eksempelfilen](https://github.com/JOGR-aspit/aspit-soenderjylland-elevgennemgang/raw/main/docs/elevgennemgang-eksempel.sqlite). Den indeholder 50 elever med vurderingerne fra 30 gennemgange fra februar 2022 til december 2026 og nogle imellem dem, og 8 medarbejdere uden billeder. Alle navne og tekster er opdigtede.

1. Gem filen, for eksempel i mappen Overførsler.
2. Start Elevgennemgang. Vælg **Åbn en fil, I allerede har**, og vælg `elevgennemgang-eksempel.sqlite`. Har programmet allerede en fil åben, vælger du først **Indstillinger** og **Brug en anden fil**.
3. Prøv alt det, du vil. Filen er kun til at øve på.

Programmet åbner den fil, der sidst var åben. Skift tilbage til jeres egen fil på samme måde. Skriv ikke rigtige elever ind i eksempelfilen.

## Kom i gang med jeres egne elever

1. Start Elevgennemgang, og vælg **Opret en ny fil**. Vælg, hvor filen skal ligge (se [Jeres data](#jeres-data)). Programmet åbner den selv næste gang.
2. Gå til **Elever**, og vælg **Tilføj elev** for hver elev.
3. Vælg **Indstillinger** og **Medarbejdere**, og vælg **Tilføj medarbejder** for hver medarbejder.
4. Gå til **Gennemgang**. Vælg en elev, og vælg **Start ny vurdering**, eller tryk Alt+N. Vurderingen får dagens dato.

## Under mødet

Brug venstre Alt-tast. AltGr virker ikke, fordi AltGr+2 skriver @ og AltGr+4 skriver $.

| Tast | Det sker |
| --- | --- |
| Alt+N | Starter en ny vurdering af eleven med dagens dato. |
| Alt+1, Alt+2, Alt+3 | Vælger grøn, gul eller rød for trivsel. Tryk igen for at fjerne farven. |
| Alt+4, Alt+5, Alt+6 | Vælger grøn, gul eller rød for parathed. Tryk igen for at fjerne farven. |
| Alt+↓ og Alt+↑ | Går til næste eller forrige elev. Springer du en elev over, gemmer programmet ingenting for eleven. |
| Alt+H | Åbner elevens historik. Esc lukker den igen. |
| Alt+F | Vælger, hvilke medarbejdere der har fokus på eleven. Mellemrum sætter og fjerner et flueben, og Esc lukker. |
| Alt+A i en handling | Vælger, hvem der er ansvarlig for handlingen. Elevens fokus står øverst. Esc lukker, og markøren er tilbage i handlingen. |
| Tab og Shift+Tab | Går mellem trivsel, parathed og handlinger. |
| Enter i en handling | Går til feltet til den næste handling. |
| Backspace i en tom handling | Fjerner handlingen. |

Alt+1 til Alt+6 og Alt+A virker, når en vurdering er åben til at skrive i. Programmet gemmer hver ændring med det samme, og øverst står der "Gemt". Kan programmet ikke gemme, viser det en besked øverst. Det, du har skrevet, bliver stående, og programmet spørger, før du lukker vinduet.

## Jeres data

- **Én fil:** Alt ligger i den fil, I har valgt, og bliver på computeren.
- **Internettet:** Programmet bruger kun internettet, når det starter, til at finde og hente nye udgaver af sig selv på GitHub. Det sender intet om jeres elever, medarbejdere eller filen. GitHub kan se skolens IP-adresse og tidspunktet, som når man henter en fil i browseren.
- **Hvor filen skal ligge:** Læg filen i en mappe på computeren, som OneDrive og SharePoint ikke synkroniserer. Ellers kan to computere komme til at åbne filen på samme tid, og SharePoint gemmer gamle udgaver, som en sletning ikke når. På mange skolecomputere synkroniserer OneDrive mappen Dokumenter.
- **Sikkerhedskopier:** Hver gang programmet er startet, tager det en kopi af filen, før det ændrer den første gang. Kopierne ligger i en mappe ved siden af filen, for eksempel `elevgennemgang-sikkerhedskopier`, og programmet beholder de 10 nyeste.
- **Indsigt:** Vælg **Gem som PDF** i elevens historik for at få én PDF med alt, programmet har om eleven.
- **Medarbejdere:** Medarbejderne og deres billeder ligger i den samme fil og kommer med i sikkerhedskopierne. Sletter du en medarbejder under **Redigér**, forsvinder navnet fra alle elever og handlinger, også i tidligere vurderinger. Handlingerne bliver stående. Programmet fortæller først, hvilke elever og handlinger det drejer sig om.
- **Sletning:** Vælg **Slet eleven helt** i elevens historik. Programmet fjerner eleven fra filen og fra sine sikkerhedskopier, og det kan ikke fortrydes. Kopier uden for programmet, for eksempel PDF'er, I har gemt, skal I selv slette.
