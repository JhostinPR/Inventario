// ===============================
// CONFIGURACIÓN DE FIREBASE
// ===============================
// Estos datos los sacaste de la consola de Firebase
// (Configuración del proyecto > tus apps > SDK de Firebase).
// No pasa nada si quedan visibles en el código: la apiKey de una
// app web de Firebase no es secreta, la seguridad real se controla
// con las "Reglas" de Firestore (ver nota abajo).

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyBXU7ow8tHz-G2qrx0cjMDD42b3ZqNnTV8",
    authDomain: "inventario-fb09f.firebaseapp.com",
    projectId: "inventario-fb09f",
    storageBucket: "inventario-fb09f.firebasestorage.app",
    messagingSenderId: "994228135046",
    appId: "1:994228135046:web:4f1b3a9cb5505579785d07",
    measurementId: "G-C7LJ9QSRJ9"
};

const app = initializeApp(firebaseConfig);

// db se usa en script.js para leer y guardar los productos
export const db = getFirestore(app);