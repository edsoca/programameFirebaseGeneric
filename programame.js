let dataComencament = null;
let numProblemesMax = 8;
let mapaColorsGlobal = {};
let jocAcabat = false;
let audioCtx = null;
let ultimSegonSonat = -1;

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

// 2. CRONÒMETRE I CONTROL DE FINAL DE JOC
setInterval(() => {
    if (!dataComencament || jocAcabat) return;
    
    const ara = new Date().getTime();
    const transcorregut = ara - dataComencament;
    
    if (transcorregut < 0) {
        document.getElementById("game-clock").innerText = "00:00:00";
        return;
    }

    const segonsTotals = Math.floor(transcorregut / 1000);
    const minutsTotals = Math.floor(segonsTotals / 60);

    // Comprovar si s'ha esgotat el temps (Final de Joc)
    if (duradaConcurs > 0 && minutsTotals >= duradaConcurs) {
        finalitzarConcurs();
        return;
    }

    // Actualitzar rellotge visual
    const h = Math.floor(transcorregut / 3600000);
    const m = Math.floor((transcorregut % 3600000) / 60000);
    const s = Math.floor((transcorregut % 60000) / 1000);
    
    document.getElementById("game-clock").innerText = 
        `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}, 1000);

// 3. REGISTRE DE PROBLEMES (Comprova paràmetre ?admin=true a la URL)
$(document).on("click", ".problema", function() {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('admin') !== 'true') return; // Bloquejat si no és admin per URL
    
    if (jocAcabat) return;

    const ara = new Date().getTime();
    const transcorregut = ara - dataComencament;
    if (transcorregut < 0) {
        Swal.fire("BLOQUEJAT", "El concurs encara no ha començat", "info");
        return;
    }

    let pDiv = $(this);
    let competidorNom = pDiv.closest('.competidor').find('.alias').text().trim();
    let indexProblema = pDiv.data('index');
    const segonsTotals = Math.floor(transcorregut / 1000);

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
            db.ref('estatProgramame/' + competidorNom + '/' + indexProblema).set(segonsTotals);
        }
    });
});

// 4. APLICAR ESTAT DELS GLOBUS
function aplicarEstat(estat) {
    if (jocAcabat) return; 

    $('.competidor').each(function() {
        let nom = $(this).find('.alias').text().trim();
        let dades = estat[nom];
        if (dades) {
            $(this).find('.problema').each(function() {
                let idx = $(this).data('index');
                if (dades[idx] !== undefined && $(this).find('img').length === 0) {
                    let imgId = mapaColorsGlobal[idx] || (idx + 1);
                    $(this).addClass('nou-globus te-globus').append(`<img src="img/${imgId}.png"><div class="centered" data-segons="${dades[idx]}">${Math.floor(dades[idx]/60)}</div>`);
                    setTimeout(() => $(this).removeClass('nou-globus'), 1000);
                }
            });
        }
    });
    ordenarLlistaFLIP();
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
    $('.competidor').each(function(i) { $(this).find('.posicio').text(i + 1); });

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

// 6. FINAL DE FESTA I PÒDIUM
function finalitzarConcurs() {
    if (jocAcabat) return;
    jocAcabat = true;
    
    document.getElementById("game-clock").innerText = "FINAL!";
    document.getElementById("game-clock").style.color = "#ff4444";
    ferSoRetro(220, 0.5);

    const guanyadors = [];
    $('.competidor').slice(0, 3).each(function() {
        const nom = $(this).find('.alias').text().trim();
        const globusHTML = $(this).find('.problemes').html();
        
        let segonsTotals = 0;
        $(this).find('.centered').each(function() {
            segonsTotals += parseInt($(this).attr('data-segons')) || 0;
        });

        const h = Math.floor(segonsTotals / 3600);
        const m = Math.floor((segonsTotals % 3600) / 60);
        const s = segonsTotals % 60;
        const tempsFormatat = `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;

        guanyadors.push({ nom, globusHTML, temps: tempsFormatat });
    });

    setTimeout(() => {
        $('.problema img').css({
            'transition': 'all 3s cubic-bezier(0.4, 0, 1, 1)',
            'transform': 'translateY(-1500px) rotate(20deg)',
            'opacity': '0'
        });

        setTimeout(() => {
            const renderSpot = (pos, data, rankLabel) => `
                <div class="podium-spot spot-${pos}">
                    <div style="color:inherit; font-size:1.8rem">${rankLabel}</div>
                    <div class="winner-name">${data?.nom || '---'}</div>
                    <div class="winner-time">${data?.temps || ''}</div>
                    <div class="podium-balloons">${data?.globusHTML || ''}</div>
                </div>
            `;

            const podiumHTML = 
                renderSpot(2, guanyadors[1], '#2') +
                renderSpot(1, guanyadors[0], '#1') +
                renderSpot(3, guanyadors[2], '#3');
            
            $('#winners-list').html(podiumHTML);
            
            // Neteja per al "pop"
            $('.podium-balloons .problema').css({'border':'none', 'background':'none'});
            $('.podium-balloons .centered').hide();
            $('.podium-balloons img').css({'transition': '', 'transform': '', 'opacity': ''});

            $('#podium-overlay').css('display', 'flex').hide().fadeIn(1000, animarGlobusPodium);
        }, 2500);
    }, 1000);
}

function tocarMelodiaVictoria() {
    const notes = [659, 659, 659, 523, 659, 783, 392]; // Melodia estil "triomf"
    notes.forEach((n, i) => {
        setTimeout(() => ferSoRetro(n, 0.15, 'square'), i * 150);
    });
}

function animarGlobusPodium() {
    // Busquem tots els globus que hem copiat al pòdium
    const totsElsGlobus = $('.podium-balloons img').toArray();
    const retardEntreGlobus = 200; // ms
    
    totsElsGlobus.forEach((img, index) => {
        setTimeout(() => {
            // Afegim la classe visual del pop
            $(img).addClass('pop-in');
            
            // DISPARAR EL SO DE POP
            // Freqüència 880Hz (aguda), durada 0.1s, tipus 'sine' per a un pop més net
            ferSoRetro(880 + (index * 20), 0.1, 'sine'); 
            
        }, index * 200); // 200ms de retard entre cada globus perquè s'escoltin un rere l'altre
    });

    // CÀLCUL DEL FINAL:
    // El temps total és (nombre de globus * retard) + una petita pausa final
    const tempsTotalAnimacio = totsElsGlobus.length * retardEntreGlobus;

    setTimeout(() => {
        tocarMelodiaVictoria();
    }, tempsTotalAnimacio + 300); // 300ms de silenci dramàtic després de l'últim pop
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

setInterval(() => {
    if (!dataComencament || jocAcabat) return;
    
    const ara = new Date().getTime();
    const tempsRestantMs = (dataComencament + (duradaConcurs * 60000)) - ara;
    const segonsRestants = Math.floor(tempsRestantMs / 1000);

    // 1. LÒGICA DE SONS DELS ÚLTIMS 10 SEGONS
    if (segonsRestants <= 10 && segonsRestants > 0) {
        if (segonsRestants !== ultimSegonSonat) {
            ferSoRetro(440, 0.1, 'square'); // So de "beep" (La 440Hz)
            ultimSegonSonat = segonsRestants;
            // Efecte visual de parpelleig en vermell
            document.getElementById("game-clock").style.color = (segonsRestants % 2 === 0) ? "#ff0000" : "#fff";
        }
    }

    // 2. FINAL DE JOC
    if (tempsRestantMs <= 0) {
        ferSoRetro(220, 0.5, 'square'); // So més greu de final
        setTimeout(() => ferSoRetro(110, 1, 'square'), 200);
        finalitzarConcurs();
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