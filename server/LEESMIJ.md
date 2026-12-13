# Click op je eigen computer draaien

Deze map is alles wat je nodig hebt om Click op je eigen pc te zetten. Je hoeft niets van servers of programmeren te weten. Click draait daarna op jouw computer, en alleen jij kan erbij (nog niet de rest van het internet).

*English: see [README.md](README.md).*

## Wat je krijgt

- **De Click-app** op <http://localhost:4000/app/>: deze week, je cliques, hangouts, plannen en events.
- **De volledige Bonfire-site** op <http://localhost:4000>: de server waar de app op draait.
- Alles blijft op jouw computer. Click praat pas met de rest van de fediverse als jij dat later zelf aanzet.

## Eenmalig: voorbereiden

### 1. Maak het Click-pakket openbaar (alleen Fair, één keer)

Je computer haalt Click af als een kant-en-klaar "pakket" van GitHub. Zolang dat pakket privé staat, krijg je de fout **unauthorized**.

Open <https://github.com/Bronxbuddy/click/pkgs/container/click>, klik rechts op **Package settings**, scrol naar **Danger Zone**, kies **Change visibility**, kies **Public** en bevestig. De code was al openbaar; dit maakt alleen het afgewerkte programma downloadbaar.

### 2. Installeer Docker Desktop

Docker is het programma dat Click en zijn database in een afgeschermd hokje laat draaien, zodat er niets anders op je pc verandert.

- **Windows:** download Docker Desktop via <https://www.docker.com/products/docker-desktop/> en installeer het. Laat het vinkje bij **WSL 2** aan staan. Herstart je pc als het daarom vraagt.
- **Mac:** zelfde link. Kies de versie voor jouw chip (Apple of Intel; kijk bij  > Over deze Mac).
- **Linux:** installeer Docker Engine met het *compose*-pakket via <https://docs.docker.com/engine/install/>.

Open Docker Desktop en wacht tot linksonder **Engine running** staat. Zet in de instellingen **Start Docker Desktop when you sign in** aan, dan start Click voortaan vanzelf mee.

### 3. Haal deze map op je computer

Ga naar <https://github.com/Bronxbuddy/click>, druk op de groene knop **Code** en dan **Download ZIP**. Pak de ZIP uit en zet de map **`server`** op een vaste plek, bijvoorbeeld `C:\Click` (Windows) of je map Documenten (Mac).

## Installeren

### Windows

Dubbelklik in de map `server` op **`install.bat`**.

Als Windows zegt "Windows heeft uw pc beschermd": klik **Meer info** en dan **Toch uitvoeren**. Dat gebeurt omdat het bestand van internet komt.

### Mac en Linux

Open **Terminal**, sleep de map `server` in het venster na het woord `cd ` en druk Enter. Typ dan:

```
./click.sh install
```

### Wat er dan gebeurt

1. Click maakt je instellingenbestand `.env` met nieuwe, willekeurige wachtwoorden.
2. Het downloadt Click (de eerste keer een paar minuten, ongeveer 1 GB).
3. Het start Click en opent je browser op de aanmeldpagina.
4. **Maak je account.** Het eerste account wordt de beheerder.
5. **Open de app** op <http://localhost:4000/app/>. Je server staat al ingevuld: druk op **Continue** en daarna op **Allow**. Click ziet je wachtwoord nooit; je meldt je aan op de pagina van je eigen server.

Op je telefoon of in de browser kan je de app daarna installeren als icoontje (in Chrome: menu → *App installeren*).

## Elke dag

| Windows (dubbelklikken) | Mac en Linux (in Terminal) | Wat het doet |
| --- | --- | --- |
| `start.bat` | `./click.sh start` | Start Click en opent de app |
| `stop.bat` | `./click.sh stop` | Stopt Click |
| `update.bat` | `./click.sh update` | Maakt een back-up, haalt de nieuwste Click, herstart |
| `backup.bat` | `./click.sh backup` | Bewaart database en foto's in de map `backups` (de 14 nieuwste) |
| `schedule-backup.bat` | | Laat Windows elke nacht om 03:00 een back-up maken |
| | `./click.sh logs` | Toont wat de server doet (Ctrl+C om te stoppen) |

Je gegevens blijven bewaard als je Click stopt, je pc herstart of Click bijwerkt.

## Goed om te weten

- **Houd `.env` voor jezelf.** Daar staan de wachtwoorden van je server in. Bewaar er een kopie van op een veilige plek: zonder dat bestand kan je een back-up niet terugzetten.
- **Alleen jouw computer kan erbij.** Vrienden kunnen je server pas bereiken als we later een domeinnaam instellen. Tot dan is dit jouw testversie.
- **Nieuwe versies** worden automatisch gebouwd. Draai af en toe `update.bat` (of `./click.sh update`).
- **Eén versie vasthouden?** Zet `CLICK_VERSION=0.1` in `.env`. Haal die regel weg om weer de nieuwste te volgen.
- **Iets kapot?** Maak een schermafbeelding van het venster (of de uitvoer van `./click.sh logs`) en deel het in het Click-project.

## Voor wie het al kent

Dit is gewoon Docker Compose. Met een ingevulde `.env` (zie `.env.example`) volstaat in deze map:

```
docker compose up -d
```
