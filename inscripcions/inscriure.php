<?php
$nomFitxer = 'alumnes.json';

// Llegir dades actuals
$contingut = file_get_contents($nomFitxer);
$dades = json_decode($contingut, true);

if ($_SERVER["REQUEST_METHOD"] == "POST") {
    
    // ACCIÓ: AFEGIR
    if (isset($_POST['accio']) && $_POST['accio'] == 'afegir' && !empty($_POST['nom'])) {
        $nouNom = htmlspecialchars($_POST['nom']);
        $dades['alumnes'][] = array("nom" => $nouNom);
    }

    // ACCIÓ: ELIMINAR
    if (isset($_POST['accio']) && $_POST['accio'] == 'eliminar') {
        $indexAEliminar = $_POST['index'];
        // Reindexem l'array per no deixar forats
        array_splice($dades['alumnes'], $indexAEliminar, 1);
    }

    // Desar canvis
    file_put_contents($nomFitxer, json_encode($dades, JSON_PRETTY_PRINT));
}

// Redirigim de nou al formulari per veure els canvis
header("Location: formulari.html");
exit();
?>