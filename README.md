# 🏆 Sistema de Gestió i Visualització per a Concursos de Programació

Una solució completa, visual i en temps real per a la gestió de concursos de programació (estil *Programame* o *ICPC*). L'aplicació permet registrar els enviaments correctes dels equips i mostrar-los de forma interactiva a l'audiència mitjançant un sistema clàssic de globus de colors.

Està dissenyada per funcionar de manera autònoma en pantalles gegants o projectors, sincronitzant les dades a l'instant mitjançant **Firebase Realtime Database**.

---

## 🏗️ Arquitectura i Vistes de l'Aplicació

El sistema es divideix en diferents mòduls segons l'usuari final. Cada mòdul té un propòsit específic durant el desenvolupament del concurs:

### 1. 📊 Pantalla Pública / Rànquing (URL: `index.html`)
És el tauler principal o *Scoreboard*. Està pensat per ser projectat a la sala del concurs o perquè els participants el tinguin obert als seus equips.
* **Sincronització en temps real:** La taula s'actualitza instantàniament sense necessitat de recarregar la pàgina quan un equip resol un problema.
* **Sistema Visual de Globus:** Cada problema de l'1 al X té un color assignat. Quan un equip encerta, el globus corresponent apareix a la seva fila juntament amb el minut de resolució.
* **Ordenació Automàtica:** Els equips es reordenen automàticament segons les regles clàssiques (més problemes resolts primer; en cas d'empat, menys temps penalitzat). Transicions CSS suaus acompanyen els canvis de posició.
* **Accessibilitat (Mode Clar/Fosc):** Un commutador permet adaptar la interfície a la il·luminació de la sala, mantenint el contrast i la llegibilitat en tot moment.

### 2. 🎛️ Panell d'Administració (URL: `admin.html`)
El centre de comandament per als jutges i organitzadors. Des d'aquí es controla tot el flux de l'esdeveniment.
* **Registre d'Enviaments Vàlids:** Formulari àgil per introduir nous problemes resolts. Inclou camps per:
  * Seleccionar l'àlies de l'equip o alumne.
  * Indicar quin problema s'ha resolt.
  * Registrar el temps o minut en què s'ha enviat la solució correcta.
* **Control d'Estat del Concurs:** Botó mestre de **"Finalitzar Concurs"**. En prémer-lo, es bloqueja l'entrada de noves dades i s'envia un senyal a tots els `index.html` connectats perquè iniciïn la cerimònia de cloenda.
* **Gestió de la Base de Dades (Reset):** Eina per netejar completament les dades de Firebase. Ideal per fer proves abans de l'esdeveniment o per preparar el sistema per a una nova edició del concurs.

### 3. 🏆 Cerimònia i Pòdium (Esdeveniment Integrat)
No és una URL diferent, sinó una seqüència d'espectacle que es dispara a `index.html` quan l'administrador finalitza el concurs.
* **Animació de Transició:** Els globus de la taula de classificació s'enlairen cap al sostre de la pantalla per donar pas a la pantalla de resultats.
* **Revelació Escalonada:** Mostra els tres primers classificats de forma progressiva (3r, 2n i 1r lloc).
* **Disseny Sonor Generatiu:** Fa ús de la *Web Audio API* per generar efectes de so retro (pops quan apareixen els globus dels guanyadors) i una melodia de victòria generada per codi exclusivament per al campió.

---

## 🛠️ Stack Tecnològic i Configuració

El projecte manté una arquitectura lleugera (*Vanilla/jQuery*) per maximitzar la compatibilitat i el rendiment en qualsevol navegador.

* **Frontend:** HTML5 semàntic, CSS3 (organitzat a `estils.css` fent ús de variables i Flexbox per al disseny compondre) i JavaScript amb suport de jQuery per a la manipulació del DOM.
* **Backend / BaaS:** Integració directa amb *Firebase Realtime Database* mitjançant l'SDK web.
* **Àudio:** Generació d'ones (sine, square, triangle, sawtooth) nativa del navegador sense necessitat de fitxers `.mp3` o `.wav` externs.

### Passos per a la instal·lació:
1. Clonar el repositori o descarregar els fitxers.
2. Crear un projecte a [Firebase Console](https://console.firebase.google.com/).
3. Habilitar *Realtime Database* en mode prova (o configurar regles d'autenticació).
4. Substituir les credencials al fitxer pertinent de configuració (`firebase-config.js` o integrat al codi).
5. Obrir `index.html` en un navegador per veure el rànquing i `admin.html` en un altre per gestionar les dades. Recomanat utilitzar un servidor local (ex: *Live Server* de VSCode).
