# 🎈 Rànquing Programame (Live Scoreboard)

Aquesta és una aplicació web dissenyada per gestionar i visualitzar en temps real concursos de programació competitiu. Utilitza **Firebase Realtime Database** per sincronitzar els dispositius instantàniament, permetent tenir pantalles de visualització per al públic i tauletes de control per als jutges.

---

## 🚀 URLs i Rols d'Usuari

El sistema té tres modes d'accés principals depenent de qui l'utilitzi i què hagi de fer:

### 1. 📊 Tauler Públic (Rànquing)
**URL:** `index.html`
És la vista principal. S'ha d'obrir a la pantalla gegant de la sala o als ordinadors dels participants.
* **Sincronització instantània:** Rep els globus i actualitza la posició dels jugadors sense recarregar la pàgina (amb animacions FLIP suaus).
* **Compte enrere:** Mostra el temps restant i parpelleja en vermell els últims 10 segons, acompanyat de sons retro (Web Audio API).
* **Mode Fosc/Clar:** Botó inferior dret (🌓) per adaptar l'estètica a la sala. Guarda la preferència al navegador.
* **Pòdium Final:** Quan s'esgota el temps (o l'admin ho força), els globus s'enlairen i es mostren els 3 finalistes amb una melodia de victòria.

### 2. 👩‍⚖️ Mode Jutge (Repartidor de Globus)
**URL:** `index.html?admin=true`
Aquesta és la "URL secreta" per als jutges que passegen per l'aula. 
* **Assignació Ràpida:** Quan un alumne resol un problema, el jutge fa clic directament a la casella buida (la línia de punts) d'aquell alumne.
* **Confirmació Segura:** Apareix un quadre de diàleg (SweetAlert2) demanant confirmació abans de registrar el globus i el temps a Firebase.

### 3. 🎛️ Panell de Configuració Global
**URL:** `formulari.html`
El centre de control de l'esdeveniment (recomanat utilitzar-lo abans de començar el concurs).
* **Definir Temps:** Permet fixar la data/hora d'inici i la durada en minuts.
* **Configuració de Problemes:** Pots triar entre 3 i 12 problemes.
* **Assignació de Colors:** Un panell visual per enllaçar cada problema amb la seva imatge de globus corresponent (ex: P1 = globus vermell, P2 = globus blau).
* **Gestió d'Alumnes:** Formulari per afegir el "Nickname" dels participants i botons per eliminar-los.
* **Zona de Perill (Resets):** Botons per netejar només els globus (per començar una segona ronda) o fer un *Hard Reset* que esborra tant els jugadors com les puntuacions.

---

## 🛠️ Detalls Tècnics

* **Frontend:** HTML5, CSS3, JavaScript (Vanilla + jQuery).
* **Backend en Temps Real:** Firebase Realtime Database.
* **Llibreries Addicionals:** `SweetAlert2` per a les finestres de confirmació elegants.
* **Sistema d'Àudio Natiu:** No s'utilitzen fitxers MP3. Tots els sons (pops dels globus, alarmes, melodia de victòria) es generen per codi matemàtic utilitzant la *Web Audio API* (`audioCtx.createOscillator()`).

---

## ⚙️ Primers Passos i Configuració

1. Obre el fitxer `index.html` i `formulari.html` i assegura't que l'objecte `firebaseConfig` té les dades del teu projecte de Firebase.
2. Obre `formulari.html` al navegador, afegeix els teus jugadors, defineix els colors dels globus i fixa la data d'inici.
3. Reparteix l'enllaç `index.html` al públic.
4. Obre `index.html?admin=true` al teu mòbil o tauleta per començar a repartir globus!

<<<<<<< HEAD
> **Nota sobre codi heretat:** El fitxer `inscriure.php` és un script de llegat que escrivia en un JSON local. Actualment, el sistema funciona de manera integral amb Firebase, per la qual cosa ja no és necessari per al flux principal del concurs.
=======
> **Nota sobre codi heretat:** El fitxer `inscriure.php` és un script de llegat que escrivia en un JSON local. Actualment, el sistema funciona de manera integral amb Firebase, per la qual cosa ja no és necessari per al flux principal del concurs.
>>>>>>> 25015e7d550ea39fe1a69c2776a439f3dc032227
