let dataComencament = null;
let duradaConcurs = 0;
let numProblemesMax = 8;
let mapaColorsGlobal = {};
let jocAcabat = false;
let tempsEsgotat = false; // temps acabat però encara en pròrroga de registre (abans del pòdium)
let audioCtx = null;
let ultimSegonSonat = -1;

// HORA DEL SERVIDOR: tots els dispositius compten amb el rellotge de Firebase,
// no amb el de cada ordinador (que pot anar avançat o endarrerit)
let desfasServidor = 0;
db.ref('.info/serverTimeOffset').on('value', (s) => { desfasServidor = s.val() || 0; });
function araServidor() { return Date.now() + desfasServidor; }

// CONNEXIÓ: si es perd, avisem (el jutge sabrà que els globus queden en cua,
// i el públic que el tauler pot no estar al dia). En carregar no avisem fins
// que hi hagi hagut una primera connexió, per no fer un flaix d'avís.
let jaConnectat = false;
db.ref('.info/connected').on('value', (s) => {
    const connectat = s.val() === true;
    if (connectat) jaConnectat = true;
    let avis = document.getElementById('avis-connexio');
    if (!avis) {
        avis = document.createElement('div');
        avis.id = 'avis-connexio';
        avis.setAttribute('role', 'status');
        document.body.appendChild(avis);
    }
    avis.textContent = urlAdmin
        ? 'SENSE CONNEXIÓ: els globus s\'enviaran quan torni'
        : 'SENSE CONNEXIÓ: el tauler pot no estar al dia';
    avis.classList.toggle('visible', jaConnectat && !connectat);
});

// MODE JUTGE: ?admin=true només demana iniciar sessió. Qui pot escriure de veritat
// ho decideixen les regles de Firebase (/admins/<uid>).
const urlAdmin = new URLSearchParams(window.location.search).get('admin') === 'true';
let esJutge = false;
if (urlAdmin) {
    iniciarSessioAdmin().then(user => {
        esJutge = !!user;
        if (esJutge && jocAcabat) $('#btn-replay').show();
        // Si el temps ja s'havia esgotat abans d'entrar, mostrem ara el botó del pòdium
        if (esJutge && tempsEsgotat && !jocAcabat) {
            tempsEsgotat = false;
            entrarEnProrroga();
        }
    });
}

// 1. SINCRONITZACIÓ AMB FIREBASE (Configuració i Estats)
db.ref('config').on('value', (snapshot) => {
    const config = snapshot.val();
    if (config) {
        dataComencament = new Date(config.dataFinal).getTime();
        duradaConcurs = config.durada || 0;
        numProblemesMax = config.numProblemes || 8;
        // ACTUALITZEM LA VARIABLE CSS AL DOCUMENT
        document.documentElement.style.setProperty('--num-problemes', numProblemesMax);
        mapaColorsGlobal = config.mapaColors || {};
    }
});

// 2. CRONÒMETRE: hi ha un únic bucle al final del fitxer (compte enrere + sons + final).

// 3. REGISTRE DE PROBLEMES (Comprova paràmetre ?admin=true a la URL)
//    Indexem l'estat per la ID de l'alumne (no pel nom) per evitar col·lisions
//    de noms repetits i errors de path amb caràcters especials.
$(document).on("click", ".problema", function() {
    if (!esJutge) return; // Només jutges amb sessió iniciada

    if (jocAcabat) return;

    let pDiv = $(this);
    let card = pDiv.closest('.competidor');
    let alumneId = card.data('alumne-id');
    let competidorNom = card.find('.alias').text().trim();
    let indexProblema = pDiv.data('index');

    // Si la casella ja té globus → oferir treure'l (desfer una assignació errònia)
    if (pDiv.hasClass('te-globus')) {
        Swal.fire({
            title: 'TREURE GLOBUS?',
            text: `Desfer el problema ${indexProblema + 1} de ${competidorNom}`,
            icon: 'warning',
            showCancelButton: true,
            confirmButtonText: 'SÍ, TREU',
            confirmButtonColor: '#ff4444',
            background: '#050505',
            color: '#fff'
        }).then((result) => {
            if (result.isConfirmed) {
                db.ref('estatProgramame/' + alumneId + '/' + indexProblema).remove();
            }
        });
        return;
    }

    const ara = araServidor();
    const transcorregut = ara - dataComencament;
    if (transcorregut < 0) {
        Swal.fire("BLOQUEJAT", "El concurs encara no ha començat", "info");
        return;
    }
    // Limitem el temps al final del concurs: un globus registrat durant la pròrroga
    // compta com si s'hagués resolt just al límit, no amb penalització extra.
    const segonsMax = duradaConcurs * 60;
    const segonsTotals = Math.min(Math.floor(transcorregut / 1000), segonsMax);

    Swal.fire({
        title: 'REGISTRAR GLOBUS?',
        text: `Problema ${indexProblema + 1} per a ${competidorNom}`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'SÍ',
        background: '#050505',
        color: '#fff'
    }).then((result) => {
        if (result.isConfirmed) {
            db.ref('estatProgramame/' + alumneId + '/' + indexProblema).set(segonsTotals);
        }
    });
});

// 4. APLICAR ESTAT DELS GLOBUS (indexat per ID d'alumne)
function aplicarEstat(estat) {
    if (jocAcabat) return;

    const globusNous = []; // caselles que han rebut un globus en directe (per als efectes)

    $('.competidor').each(function() {
        const card = $(this);
        const jaPintada = card.data('pintada') === true; // la primera vegada no fem flaix
        let id = card.data('alumne-id');
        let dades = (estat && estat[id]) ? estat[id] : {};
        $(this).find('.problema').each(function() {
            let idx = $(this).data('index');
            let teDada = dades[idx] !== undefined && dades[idx] !== null;
            let teImg = $(this).find('img').length > 0;

            if (teDada && !teImg) {
                // Nou globus
                let imgId = mapaColorsGlobal[idx] || (idx + 1);
                $(this).addClass('nou-globus te-globus').append(`<img src="img/${imgId}.png"><div class="centered" data-segons="${dades[idx]}">${Math.floor(dades[idx]/60)}</div>`);
                setTimeout(() => $(this).removeClass('nou-globus'), 1300);
                // Flaix a tota la fila perquè es vegi qui acaba de resoldre
                if (jaPintada) {
                    globusNous.push(this);
                    card.removeClass('flaix');
                    void card[0].offsetWidth; // reinicia l'animació si ja hi era
                    card.addClass('flaix');
                    setTimeout(() => card.removeClass('flaix'), 1600);
                }
            } else if (!teDada && teImg) {
                // Globus desfet des del mode jutge → netegem la casella
                $(this).removeClass('nou-globus te-globus').find('img, .centered').remove();
            }
        });
        // Només a partir del moment que ja tenim els resultats de Firebase els globus
        // nous són "en directe" (si no, en carregar la pàgina tots farien l'efecte)
        if (window.estatRebut) card.data('pintada', true);
    });
    ordenarLlistaFLIP();

    // Efectes després de reordenar, perquè no es reiniciïn en moure les files
    globusNous.forEach(efecteGlobusNou);
    if (globusNous.length) soMoneda();
}

// ─────────────────────────────────────────────────────────────────────────────
// EFECTES: globus nou (ona + espurnes de píxels + "+1")
// ─────────────────────────────────────────────────────────────────────────────
const COLORS_ARCADE = ['#ff00ff', '#00ffff', '#ffd700', '#ffffff', '#39ff14'];

function efecteGlobusNou(casella) {

    // Ona de neó que s'expandeix des de la casella
    const ona = document.createElement('div');
    ona.className = 'ona-globus';
    casella.appendChild(ona);
    ona.animate(
        [{ transform: 'scale(0.6)', opacity: 1 }, { transform: 'scale(2.4)', opacity: 0 }],
        { duration: 700, easing: 'cubic-bezier(.2,.7,.3,1)' }
    ).onfinish = () => ona.remove();

    // Espurnes quadrades (píxels) en totes direccions
    const numEspurnes = 12;
    for (let i = 0; i < numEspurnes; i++) {
        const e = document.createElement('div');
        e.className = 'espurna';
        e.style.setProperty('--c', COLORS_ARCADE[i % COLORS_ARCADE.length]);
        casella.appendChild(e);
        const angle = (i / numEspurnes) * Math.PI * 2 + Math.random() * 0.4;
        const dist = 38 + Math.random() * 30;
        const dx = Math.cos(angle) * dist, dy = Math.sin(angle) * dist;
        e.animate([
            { transform: 'translate(-50%, -50%) scale(1)', opacity: 1 },
            { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(0.4)`, opacity: 0 }
        ], { duration: 600 + Math.random() * 300, delay: 120, easing: 'cubic-bezier(.15,.8,.3,1)', fill: 'backwards' })
          .onfinish = () => e.remove();
    }

    // "+1" daurat que puja
    const mesU = document.createElement('div');
    mesU.className = 'mes-u';
    mesU.textContent = '+1';
    casella.appendChild(mesU);
    mesU.animate([
        { transform: 'translate(-50%, 10px) scale(0.6)', opacity: 0 },
        { transform: 'translate(-50%, -12px) scale(1.15)', opacity: 1, offset: 0.25 },
        { transform: 'translate(-50%, -42px) scale(1)', opacity: 0 }
    ], { duration: 1300, delay: 150, easing: 'ease-out', fill: 'backwards' })
      .onfinish = () => mesU.remove();
}

// So de "moneda" d'arcade (dues notes ràpides)
function soMoneda() {
    ferSoRetro(988, 0.08, 'square');
    setTimeout(() => ferSoRetro(1319, 0.25, 'square'), 80);
}

// 5. MOVIMENT SUAU DE FILERES (FLIP)
function ordenarLlistaFLIP() {
    if (jocAcabat) return;
    
    const container = $("#alumnes-container");
    const competidors = container.children('.competidor').get();

    const initialPositions = competidors.map(el => ({
        el, top: el.getBoundingClientRect().top
    }));

    competidors.sort((a, b) => {
        let m1 = $(a).find('img').length, m2 = $(b).find('img').length;
        if (m1 !== m2) return m2 - m1;
        let s1 = 0, s2 = 0;
        $(a).find(".centered").each(function() { s1 += parseInt($(this).attr('data-segons')) || 0; });
        $(b).find(".centered").each(function() { s2 += parseInt($(this).attr('data-segons')) || 0; });
        return s1 - s2;
    });

    container.append(competidors);
    // Posició amb empats: mateixos problemes i mateix temps → mateixa posició (1, 2, 2, 4...)
    let clauAnterior = null, rangAnterior = 0;
    $('.competidor').each(function(i) {
        const card = $(this);
        const resolts = card.find('.problema img').length;
        let segons = 0;
        card.find('.centered').each(function() { segons += parseInt($(this).attr('data-segons')) || 0; });

        const clau = resolts + '|' + segons;
        const rang = (clau === clauAnterior) ? rangAnterior : i + 1;
        clauAnterior = clau;
        rangAnterior = rang;
        card.data('rang', rang);

        card.find('.posicio').text(rang);
        card.find('.marcador .resolts').text(resolts);
        card.find('.marcador .temps').text(Math.floor(segons / 60));

        // Or, plata i bronze segons la posició (només si ja han resolt algun problema)
        card.removeClass('rang-1 rang-2 rang-3 sense-res');
        if (resolts === 0) card.addClass('sense-res');
        else if (rang <= 3) card.addClass('rang-' + rang);
    });

    initialPositions.forEach(item => {
        const newTop = item.el.getBoundingClientRect().top;
        const delta = item.top - newTop;
        if (delta !== 0) {
            item.el.style.transition = 'none';
            item.el.style.transform = `translateY(${delta}px)`;
            requestAnimationFrame(() => {
                item.el.style.transition = 'transform 0.6s cubic-bezier(0.4, 0, 0.2, 1)';
                item.el.style.transform = 'translateY(0)';
            });
        }
    });
}

// 5b. PRÒRROGA DE REGISTRE (entre el final del temps i el pòdium)
//     El tauler es congela però el jutge encara pot posar/treure globus d'última hora.
function entrarEnProrroga() {
    if (tempsEsgotat || jocAcabat) return;
    tempsEsgotat = true;

    const clock = document.getElementById("game-clock");
    clock.innerText = "TEMPS!";
    clock.style.color = "#ff4444";
    ferSoRetro(220, 0.5, 'square');
    setTimeout(() => ferSoRetro(110, 1, 'square'), 200);

    const esAdmin = esJutge;
    const label = document.getElementById("timer-label");
    const btn = document.getElementById("btn-mostrar-podium");

    if (esAdmin) {
        // El jutge encara pot registrar els últims globus i tanca ell manualment
        if (label) label.innerText = "REGISTRE FINAL — POSA ELS ÚLTIMS GLOBUS";
        if (btn) btn.style.display = "block";
    } else {
        // La pantalla pública espera que el jutge premi el botó
        if (label) label.innerText = "TEMPS ESGOTAT — ESPERANT EL JUTGE";
    }
}

// Botó del jutge per tancar el registre i mostrar el pòdium (sincronitzat via Firebase)
$(document).on("click", "#btn-mostrar-podium", function() {
    Swal.fire({
        title: 'MOSTRAR PÒDIUM?',
        text: 'Es tancarà el registre i es mostraran els finalistes a totes les pantalles.',
        icon: 'question',
        showCancelButton: true,
        confirmButtonText: 'SÍ, FINALITZA',
        confirmButtonColor: '#ffd700',
        background: '#050505',
        color: '#fff'
    }).then((result) => {
        if (result.isConfirmed) {
            db.ref('config/podiumConfirmat').set(true);
        }
    });
});

// Reinicia l'estat (memòria + pantalla) per poder fer un concurs nou SENSE recarregar
function reiniciarEstatVisual() {
    jocAcabat = false;
    tempsEsgotat = false;
    ultimSegonSonat = -1;

    const overlay = document.getElementById("podium-overlay");
    if (overlay) overlay.style.display = "none";

    const btn = document.getElementById("btn-mostrar-podium");
    if (btn) btn.style.display = "none";

    const label = document.getElementById("timer-label");
    if (label) label.innerText = "TEMPS RESTANT";

    const clock = document.getElementById("game-clock");
    if (clock) clock.style.color = ""; // torna al color del tema (CSS)

    // Desfem l'animació final: tornen els globus i els números
    $('#capa-volant').remove();
    $('.competidor .problema img').css('visibility', '').show();
    $('.competidor .centered').show();
    $('.competidor').removeClass('apagat');
    $('#podium-overlay .confeti').remove();
    $('#btn-replay').hide();
}

// Sincronitzat via Firebase:
//  - true  → totes les pantalles mostren el pòdium alhora
//  - false → concurs nou / registre reobert → reiniciem l'estat (sense recarregar)
db.ref('config/podiumConfirmat').on('value', (snapshot) => {
    if (snapshot.val() === true) {
        const btn = document.getElementById("btn-mostrar-podium");
        if (btn) btn.style.display = "none";
        finalitzarConcurs();
    } else {
        reiniciarEstatVisual();
    }
});

// 6. FINAL DE FESTA I PÒDIUM
function finalitzarConcurs() {
    if (jocAcabat) return;
    // Si es recarrega la pàgina amb el pòdium ja confirmat, esperem que el tauler
    // tingui totes les dades; si no, el pòdium sortiria buit
    if (!window.taulerLlest) {
        setTimeout(finalitzarConcurs, 300);
        return;
    }
    jocAcabat = true;
    
    document.getElementById("game-clock").innerText = "FINAL!";
    document.getElementById("game-clock").style.color = "#ff4444";
    ferSoRetro(220, 0.5);

    const guanyadors = [];
    $('.competidor').slice(0, 3).each(function() {
        const nom = $(this).find('.alias').text().trim();
        // Còpia neta de les caselles: sense efectes a mig fer (anells, espurnes, "+1")
        const copia = $(this).find('.problemes').clone();
        copia.find('.ona-globus, .espurna, .mes-u').remove();
        copia.find('.nou-globus').removeClass('nou-globus');
        const globusHTML = copia.html();
        
        let segonsTotals = 0;
        $(this).find('.centered').each(function() {
            segonsTotals += parseInt($(this).attr('data-segons')) || 0;
        });

        const h = Math.floor(segonsTotals / 3600);
        const m = Math.floor((segonsTotals % 3600) / 60);
        const s = segonsTotals % 60;
        const tempsFormatat = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

        guanyadors.push({ nom, globusHTML, temps: tempsFormatat, rang: $(this).data('rang') });
    });

    setTimeout(() => {
        ferVolarGlobus();

        setTimeout(() => {
            const renderSpot = (pos, data, rankLabel) => `
                <div class="podium-spot spot-${pos}">
                    <div style="color:inherit; font-size:1.8rem">${rankLabel}</div>
                    <div class="winner-name">${data ? escHTML(data.nom) : '---'}</div>
                    <div class="winner-time">${data?.temps || ''}</div>
                    <div class="podium-balloons">${data?.globusHTML || ''}</div>
                </div>
            `;

            const podiumHTML = 
                renderSpot(2, guanyadors[1], '#' + (guanyadors[1]?.rang || 2)) +
                renderSpot(1, guanyadors[0], '#' + (guanyadors[0]?.rang || 1)) +
                renderSpot(3, guanyadors[2], '#' + (guanyadors[2]?.rang || 3));
            
            $('#winners-list').html(podiumHTML);
            
            // Neteja per al "pop"
            $('.podium-balloons .problema').css({'border':'none', 'background':'none'});
            $('.podium-balloons .centered').hide();
            $('.podium-balloons img').css({'transition': '', 'transform': '', 'opacity': ''});

            $('.podium-spot').addClass('per-pujar');
            $('#btn-replay').toggle(esJutge);
            $('#podium-overlay').css('display', 'flex').hide().fadeIn(700, pujarGraons);
        }, 4200);
    }, 600);
}

// Els globus es deslliguen un a un i pugen balancejant-se, sense fil.
// Es clonen en una capa fixa perquè puguin creuar tota la pantalla.
function ferVolarGlobus() {
    $('.competidor .centered').fadeOut(400);
    $('.competidor').addClass('apagat');

    const imgs = $('.competidor .problema img').toArray();

    const capa = document.createElement('div');
    capa.id = 'capa-volant';
    document.body.appendChild(capa);

    // Escombrada ascendent, com si s'alliberessin
    [262, 330, 392, 523, 659, 784].forEach((f, i) => setTimeout(() => ferSoRetro(f, 0.09, 'sine'), i * 70));

    let fiMaxim = 0;
    imgs.forEach(img => {
        const r = img.getBoundingClientRect();
        const copia = img.cloneNode(); // abans d'amagar l'original
        img.style.visibility = 'hidden';
        // Els que queden fora de la pantalla no cal animar-los
        if (r.bottom < -60 || r.top > window.innerHeight + 60 || r.width === 0) return;

        const g = document.createElement('div');
        g.className = 'globus-volador';
        g.style.cssText = `left:${r.left}px; top:${r.top}px; width:${r.width}px; height:${r.height}px;`;
        copia.removeAttribute('style');
        g.appendChild(copia);
        capa.appendChild(g);

        const retard = Math.random() * 1500;
        const durada = 2400 + Math.random() * 1200;
        const pujada = r.bottom + 120;                 // fins a sortir per dalt
        const amplitud = 12 + Math.random() * 22;      // balanceig lateral
        const fase = Math.random() * Math.PI * 2;
        const deriva = (Math.random() - 0.5) * 120;    // el vent l'empeny una mica

        // Estrebada: tremola just abans de deslligar-se
        g.animate([
            { transform: 'rotate(0deg)' },
            { transform: 'translateX(-2px) rotate(-6deg)' },
            { transform: 'translateX(2px) rotate(6deg)' },
            { transform: 'rotate(0deg)' }
        ], { duration: 110, iterations: 3, delay: retard });

        // Vol: accelera cap amunt amb un balanceig sinusoidal
        const frames = [];
        for (let i = 0; i <= 16; i++) {
            const t = i / 16;
            const y = -pujada * Math.pow(t, 1.6);
            const x = amplitud * (Math.sin(fase + t * Math.PI * 3) - Math.sin(fase)) + deriva * t;
            const gir = 10 * Math.cos(fase + t * Math.PI * 3);
            frames.push({ transform: `translate(${x}px, ${y}px) rotate(${gir}deg) scale(${1 + t * 0.15})`, offset: t });
        }
        g.animate(frames, { duration: durada, delay: retard + 330, easing: 'linear', fill: 'forwards' });
        fiMaxim = Math.max(fiMaxim, retard + 330 + durada);
    });

    setTimeout(() => capa.remove(), fiMaxim + 200);
}

// Revelació per torns: 3r graó, els seus globus i el seu nom; després el 2n i, finalment, el 1r.
// Abans del 1r hi ha un petit redoble per crear expectació.
function pujarGraons() {
    const ordre = [3, 2, 1];
    const notes = [392, 494, 659];
    const PUJADA = 750;      // temps perquè el graó acabi de pujar
    const ENTRE_GLOBUS = 260;
    const PAUSA = 700;       // silenci entre un finalista i el següent
    let t = 0;

    ordre.forEach((pos, i) => {
        if (pos === 1) {
            // Redoble abans del guanyador
            for (let k = 0; k < 8; k++) setTimeout(() => ferSoRetro(196, 0.05, 'square'), t + k * 70);
            t += 8 * 70 + 250;
        }
        setTimeout(() => {
            $(`.podium-spot.spot-${pos}`).removeClass('per-pujar');
            ferSoRetro(notes[i], 0.18, 'square');
        }, t);
        t += PUJADA;

        const globus = $(`.podium-spot.spot-${pos} .podium-balloons img`).toArray();
        globus.forEach((img, k) => {
            setTimeout(() => {
                // Mateixa animació que un globus nou durant el concurs
                $(img).addClass('pop-in');
                efecteGlobusNou(img.parentElement);
                ferSoRetro(988 + k * 60, 0.06, 'square');
                setTimeout(() => ferSoRetro(1319 + k * 60, 0.14, 'square'), 60);
            }, t + k * ENTRE_GLOBUS);
        });
        t += globus.length * ENTRE_GLOBUS + 350;

        // I finalment, el nom (i el temps) del finalista
        setTimeout(() => {
            $(`.podium-spot.spot-${pos}`).addClass('nom-visible');
            ferSoRetro(notes[i] * 2, 0.12, 'square');
            setTimeout(() => ferSoRetro(notes[i] * 3, 0.2, 'square'), 90);
        }, t);
        t += 500 + PAUSA;
    });

    // Melodia i confeti quan ja s'ha vist el nom del guanyador
    setTimeout(() => {
        tocarMelodiaVictoria();
        llancarConfeti();
    }, t - PAUSA + 300);
}

// REPLAY (només jutge): torna a reproduir la revelació del pòdium en aquesta pantalla
function repetirPodium() {
    $('#podium-overlay .confeti').remove();
    $('#podium-overlay .ona-globus, #podium-overlay .espurna, #podium-overlay .mes-u').remove();
    $('.podium-balloons img').removeClass('pop-in');
    $('.podium-spot').removeClass('nom-visible').addClass('per-pujar');
    setTimeout(pujarGraons, 600);
}

// Pluja de confeti de píxels sobre el pòdium
function llancarConfeti() {
    const overlay = document.getElementById('podium-overlay');
    const alt = window.innerHeight;
    for (let i = 0; i < 140; i++) {
        const c = document.createElement('div');
        c.className = 'confeti';
        const mida = 5 + Math.random() * 6;
        c.style.cssText = `left:${Math.random() * 100}vw; width:${mida}px; height:${mida}px; background:${COLORS_ARCADE[i % COLORS_ARCADE.length]};`;
        overlay.appendChild(c);
        const deriva = (Math.random() - 0.5) * 200;
        const gir = (Math.random() - 0.5) * 1080;
        c.animate([
            { transform: 'translate(0, 0) rotate(0deg)' },
            { transform: `translate(${deriva * 0.6}px, ${alt * 0.5}px) rotate(${gir * 0.5}deg)`, offset: 0.5 },
            { transform: `translate(${deriva}px, ${alt + 60}px) rotate(${gir}deg)` }
        ], { duration: 2600 + Math.random() * 2200, delay: Math.random() * 700, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'backwards' })
          .onfinish = () => c.remove();
    }
}

function tocarMelodiaVictoria() {
    const notes = [659, 659, 659, 523, 659, 783, 392]; // Melodia estil "triomf"
    notes.forEach((n, i) => {
        setTimeout(() => ferSoRetro(n, 0.15, 'square'), i * 150);
    });
}

function toggleTheme() {
    document.body.classList.toggle('light-mode');
    const isLight = document.body.classList.contains('light-mode');
    localStorage.setItem('theme', isLight ? 'light' : 'dark');
}

// En carregar la pàgina
if (localStorage.getItem('theme') === 'light') document.body.classList.add('light-mode');

function unlockAudio() {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioCtx.state === 'suspended') {
        audioCtx.resume();
    }
    // Amaguem el botó un cop activat
    document.getElementById('audio-unlocker').style.display = 'none';
    
    // Fem un so de prova per confirmar
    ferSoRetro(660, 0.1, 'sine');
}

function ferSoRetro(frequencia, durada, tipus = 'square') {
    // Si no hi ha context o no s'ha activat, no fem res per evitar l'error
    if (!audioCtx || audioCtx.state !== 'running') {
        console.warn("L'àudio encara no ha estat activat per l'usuari.");
        return;
    }

    const oscillator = audioCtx.createOscillator();
    const gainNode = audioCtx.createGain();

    oscillator.type = tipus;
    oscillator.frequency.setValueAtTime(frequencia, audioCtx.currentTime);
    
    gainNode.gain.setValueAtTime(0.1, audioCtx.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + durada);

    oscillator.connect(gainNode);
    gainNode.connect(audioCtx.destination);

    oscillator.start();
    oscillator.stop(audioCtx.currentTime + durada);
}

// Barra de progrés sota el rellotge (fracció del concurs ja transcorreguda)
function actualitzarBarraTemps(ara) {
    const ple = document.getElementById('barra-temps-ple');
    if (!ple || !dataComencament || !duradaConcurs) return;
    const total = duradaConcurs * 60000;
    const fraccio = Math.min(Math.max((ara - dataComencament) / total, 0), 1);
    ple.style.width = (fraccio * 100) + '%';
    const restant = dataComencament + total - ara;
    document.getElementById('timer-header').classList.toggle('urgent', restant > 0 && restant <= 5 * 60000);
}

setInterval(() => {
    if (!dataComencament || jocAcabat) return;

    const ara = araServidor();
    actualitzarBarraTemps(ara);
    if (tempsEsgotat) return;

    // Abans de començar: mostrem la durada completa (rellotge "congelat")
    if (ara < dataComencament) {
        const msDurada = duradaConcurs * 60000;
        const hh = Math.floor(msDurada / 3600000);
        const mm = Math.floor((msDurada % 3600000) / 60000);
        const ss = Math.floor((msDurada % 60000) / 1000);
        document.getElementById("game-clock").innerText =
            `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}:${ss.toString().padStart(2, '0')}`;
        return;
    }

    const tempsRestantMs = (dataComencament + (duradaConcurs * 60000)) - ara;
    const segonsRestants = Math.floor(tempsRestantMs / 1000);

    // 1. LÒGICA DE SONS DELS ÚLTIMS 10 SEGONS
    if (segonsRestants <= 10 && segonsRestants > 0) {
        if (segonsRestants !== ultimSegonSonat) {
            ferSoRetro(440, 0.1, 'square'); // So de "beep" (La 440Hz)
            ultimSegonSonat = segonsRestants;
            // Efecte visual de parpelleig en vermell.
            // El color "no-vermell" s'adapta al tema perquè no es perdi sobre el fons.
            const colorBase = document.body.classList.contains('light-mode') ? "#333" : "#fff";
            document.getElementById("game-clock").style.color = (segonsRestants % 2 === 0) ? "#ff0000" : colorBase;
        }
    }

    // 2. TEMPS ESGOTAT → entrem en pròrroga de registre (no anem directes al pòdium)
    if (tempsRestantMs <= 0) {
        entrarEnProrroga();
        return;
    }

    // 3. ACTUALITZACIÓ VISUAL DEL RELLOTGE (Compte enrere)
    // Nota: Si vols que el rellotge mostri el temps que queda en lloc del que ha passat:
    const h = Math.floor(tempsRestantMs / 3600000);
    const m = Math.floor((tempsRestantMs % 3600000) / 60000);
    const s = Math.floor((tempsRestantMs % 60000) / 1000);
    
    document.getElementById("game-clock").innerText = 
        `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}, 100); // Executem cada 100ms per a més precisió amb el so