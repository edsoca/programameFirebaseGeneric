// ─────────────────────────────────────────────────────────────────────────────
// Autenticació de jutges/administradors (Firebase Auth amb correu + contrasenya)
//
// La seguretat real la donen les regles de la base de dades (database.rules.json):
// només els comptes amb /admins/<uid> = true poden escriure. Aquest fitxer només
// s'encarrega de demanar l'accés i d'avisar si una escriptura és rebutjada.
// Requereix: firebase-app-compat, firebase-auth-compat, firebase-database-compat i SweetAlert2.
// ─────────────────────────────────────────────────────────────────────────────

// Escapa text per inserir-lo dins d'HTML (noms d'alumnes, etc.)
function escHTML(text) {
    return String(text ?? '').replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

function esAdminUid(uid) {
    return firebase.database().ref('admins/' + uid).get()
        .then(s => s.val() === true)
        .catch(() => false);
}

function demanarCredencials(missatgeError, potCancel) {
    return Swal.fire({
        title: 'ACCÉS JUTGE',
        html: (missatgeError ? `<div style="color:#ff4444; font-size:0.8rem; margin-bottom:10px">${escHTML(missatgeError)}</div>` : '') +
              '<input id="login-email" type="email" class="swal2-input" placeholder="Correu" autocomplete="username">' +
              '<input id="login-pass" type="password" class="swal2-input" placeholder="Contrasenya" autocomplete="current-password">',
        focusConfirm: false,
        showCancelButton: potCancel,
        confirmButtonText: 'ENTRA',
        cancelButtonText: 'NOMÉS MIRAR',
        allowOutsideClick: false,
        allowEscapeKey: potCancel,
        background: '#050505',
        color: '#fff',
        didOpen: () => document.getElementById('login-email').focus(),
        preConfirm: () => {
            const email = document.getElementById('login-email').value.trim();
            const pass = document.getElementById('login-pass').value;
            if (!email || !pass) {
                Swal.showValidationMessage('Cal el correu i la contrasenya');
                return false;
            }
            return firebase.auth().signInWithEmailAndPassword(email, pass)
                .then(cred => cred.user)
                .catch(() => {
                    Swal.showValidationMessage('Correu o contrasenya incorrectes');
                    return false;
                });
        }
    });
}

// Resol amb l'usuari si és jutge, o amb null si es cancel·la.
// opcions.potCancel: permet tancar el diàleg i seguir en mode només lectura.
function iniciarSessioAdmin(opcions = {}) {
    const potCancel = opcions.potCancel !== false;
    return new Promise(resolve => {
        const unsub = firebase.auth().onAuthStateChanged(async user => {
            unsub();
            // Sessió ja guardada en aquest dispositiu
            if (user && await esAdminUid(user.uid)) {
                mostrarBadgeAdmin(user);
                return resolve(user);
            }
            let error = '';
            if (user) {
                error = 'Aquest compte no té permís de jutge.';
                await firebase.auth().signOut();
            }
            while (true) {
                const r = await demanarCredencials(error, potCancel);
                if (!r.isConfirmed) return resolve(null);
                if (await esAdminUid(r.value.uid)) {
                    mostrarBadgeAdmin(r.value);
                    return resolve(r.value);
                }
                await firebase.auth().signOut();
                error = 'Aquest compte no té permís de jutge.';
            }
        });
    });
}

function tancarSessioAdmin() {
    firebase.auth().signOut().then(() => location.reload());
}

// Petita etiqueta fixa amb el compte actiu i el botó per sortir
function mostrarBadgeAdmin(user) {
    if (document.getElementById('admin-badge')) return;
    const badge = document.createElement('div');
    badge.id = 'admin-badge';
    badge.style.cssText = "position:fixed; bottom:20px; left:20px; z-index:1000; background:#050505; border:1px solid #00ffff; color:#00ffff; font-family:'Orbitron',sans-serif; font-size:0.7rem; padding:6px 10px; display:flex; gap:10px; align-items:center;";
    const text = document.createElement('span');
    text.textContent = 'JUTGE: ' + (user.email || user.uid);
    const btn = document.createElement('button');
    btn.textContent = 'SURT';
    btn.style.cssText = "background:none; border:1px solid #ff4444; color:#ff4444; cursor:pointer; font-family:inherit; font-size:inherit; padding:2px 6px;";
    btn.onclick = tancarSessioAdmin;
    badge.append(text, btn);
    document.body.appendChild(badge);
}

// Si Firebase rebutja una escriptura (sessió caducada, compte sense permís...), avisem
window.addEventListener('unhandledrejection', (e) => {
    const msg = String(e.reason && (e.reason.code || e.reason.message || e.reason));
    if (/permission.denied/i.test(msg)) {
        Swal.fire({
            title: 'SENSE PERMÍS',
            text: "Firebase ha rebutjat el canvi. Torna a iniciar sessió amb un compte de jutge.",
            icon: 'error',
            background: '#050505',
            color: '#fff'
        });
    }
});
