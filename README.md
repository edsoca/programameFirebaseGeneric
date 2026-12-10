# 🎈 Rànquing Programame (Live Scoreboard)

Aquesta és una aplicació web dissenyada per gestionar i visualitzar en temps real concursos de programació competitiu. Utilitza **Firebase Realtime Database** per sincronitzar els dispositius instantàniament, permetent tenir pantalles de visualització per al públic i tauletes de control per als jutges.

---

## 🚀 URLs i Rols d'Usuari

El sistema té quatre pantalles depenent de qui l'utilitzi i què hagi de fer:

### 1. 📊 Tauler Públic (Rànquing)
**URL:** `index.html`
És la vista principal. S'ha d'obrir a la pantalla gegant de la sala o als ordinadors dels participants.
* **Sincronització instantània:** Rep els globus i actualitza la posició dels jugadors sense recarregar la pàgina (amb animacions FLIP suaus).
* **Marcador:** Capçalera amb el color de globus de cada problema, i a cada fila els problemes resolts i els minuts acumulats. Or, plata i bronze per als tres primers; els empats (mateixos problemes i mateix temps) comparteixen posició.
* **Globus en directe:** Quan un jugador aconsegueix un globus, aquest s'infla amb rebot, surten espurnes, un "+1" i sona una moneda d'arcade.
* **Compte enrere:** Mostra el temps restant amb una barra de progrés; els últims 5 minuts el rellotge passa a magenta i els últims 10 segons fa sons retro (Web Audio API).
* **Hora del servidor:** Totes les pantalles compten amb l'hora de Firebase, no amb la de cada ordinador.
* **Avís de connexió:** Si es perd la connexió amb Firebase, apareix un avís a dalt de la pantalla.
* **Mode Fosc/Clar:** Botó inferior dret (🌓) per adaptar l'estètica a la sala. Guarda la preferència al navegador.
* **Pòdium Final:** Quan el jutge el confirma, els globus s'envolen i els finalistes es revelen per torns (3r, 2n i 1r): primer el graó, després els globus i finalment el nom. Les animacions es mostren sempre, encara que l'ordinador les tingui desactivades.

### 2. 👩‍⚖️ Mode Jutge (Repartidor de Globus)
**URL:** `index.html?admin=true`
Per als jutges que passegen per l'aula. Demana iniciar sessió amb un compte de jutge (Firebase Auth); la sessió queda guardada al dispositiu. Qui no tingui compte pot prémer "NOMÉS MIRAR".
* **Assignació Ràpida:** Quan un alumne resol un problema, el jutge fa clic directament a la casella buida (la línia de punts) d'aquell alumne.
* **Confirmació Segura:** Apareix un quadre de diàleg (SweetAlert2) demanant confirmació abans de registrar el globus i el temps a Firebase.
* **Desfer:** Clicant un globus ja posat, es pot treure si ha estat un error.
* **Pòdium:** Quan s'acaba el temps, el jutge encara pot posar els últims globus i després prem "MOSTRAR PÒDIUM". Només el jutge veu el botó "REPLAY", que torna a reproduir la revelació del pòdium a la seva pantalla.

### 3. 🎛️ Panell de Configuració Global
**URL:** `inscripcions/formulari.html`
El centre de control de l'esdeveniment (recomanat utilitzar-lo abans de començar el concurs). També demana iniciar sessió amb un compte de jutge.

* **Definir Temps:** Permet fixar la data/hora d'inici i la durada en minuts.
* **Configuració de Problemes:** Pots triar entre 3 i 12 problemes.
* **Assignació de Colors:** Un panell visual per enllaçar cada problema amb la seva imatge de globus corresponent (ex: P1 = globus vermell, P2 = globus blau).
* **Gestió d'Alumnes:** Formulari per afegir el "Nickname" dels participants i botons per eliminar-los.
* **Zona de Perill (Resets):** Botons per netejar només els globus (per començar una segona ronda) o fer un *Hard Reset* que esborra tant els jugadors com les puntuacions.

### 4. ⏳ Compte enrere (Lobby)
**URL:** `inscripcions/index.html`
Mostra el temps que falta i els inscrits. Quan arriba l'hora, redirigeix al tauler públic.

---

## 🛠️ Detalls Tècnics

* **Frontend:** HTML5, CSS3, JavaScript (Vanilla + jQuery).
* **Backend en Temps Real:** Firebase Realtime Database.
* **Llibreries Addicionals:** `SweetAlert2` per a les finestres de confirmació elegants.
* **Sistema d'Àudio Natiu:** No s'utilitzen fitxers MP3. Tots els sons (pops dels globus, alarmes, melodia de victòria) es generen per codi matemàtic utilitzant la *Web Audio API* (`audioCtx.createOscillator()`).

---

## ⚙️ Primers Passos i Configuració

1. Assegura't que l'objecte `firebaseConfig` d'`index.html`, `inscripcions/index.html` i `inscripcions/formulari.html` té les dades del teu projecte de Firebase.
2. **Seguretat (només la primera vegada):**
   1. A la consola de Firebase → *Authentication* → *Sign-in method*, activa **Correu electrònic/contrasenya**.
   2. A *Authentication* → *Users*, crea un usuari per a cada jutge i copia'n l'**UID**.
   3. A *Realtime Database* → *Dades*, crea el node `admins` amb una entrada per jutge: `admins/<UID>: true`.
   4. A *Realtime Database* → *Regles*, enganxa el contingut de `database.rules.json` i publica-les.
   5. Si encara hi és, esborra el node antic `adminKey`: ja no s'utilitza.
3. Obre `inscripcions/formulari.html`, inicia sessió, afegeix els jugadors, defineix els colors dels globus i fixa la data d'inici.
4. Reparteix l'enllaç `index.html` (o el compte enrere `inscripcions/index.html`) al públic.
5. Obre `index.html?admin=true` al teu mòbil o tauleta, inicia sessió i comença a repartir globus!

> 🔒 La seguretat la donen les regles de Firebase: tothom pot **llegir** `alumnes`, `config` i `estatProgramame`, però només els comptes que són a `admins` hi poden **escriure**. El paràmetre `?admin=true` només fa aparèixer el diàleg d'inici de sessió.