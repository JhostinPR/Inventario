// ===============================
// INVENTARIO WEB (conectado a Firebase Firestore)
// ===============================

import { db } from "./firebase-config.js";
import {
    collection,
    addDoc,
    updateDoc,
    deleteDoc,
    doc,
    onSnapshot,
    query,
    orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

// Colección de Firestore donde viven los productos
const productosRef = collection(db, "productos");

// Placeholder propio (no depende de internet)
const SIN_IMAGEN =
    "data:image/svg+xml;utf8," +
    encodeURIComponent(`
    <svg xmlns="http://www.w3.org/2000/svg" width="400" height="250">
        <rect width="400" height="250" fill="#EFEFEA"/>
        <text x="50%" y="50%" font-family="Inter, sans-serif" font-size="16"
            fill="#9CA3AF" text-anchor="middle" dominant-baseline="middle">
            Sin imagen
        </text>
    </svg>
    `);

// Elementos principales

const modal = document.getElementById("modal");
const btnAgregar = document.getElementById("btnAgregar");
const cerrar = document.querySelector(".cerrar");
const tituloModal = document.getElementById("tituloModal");

const btnMenu = document.getElementById("btnMenu");
const dropdownMenu = document.getElementById("dropdownMenu");
const btnModoEdicion = document.getElementById("btnModoEdicion");
const textoModoEdicion = document.getElementById("textoModoEdicion");

const formulario = document.getElementById("formProducto");

const nombre = document.getElementById("nombre");
const precio = document.getElementById("precio");
const cantidad = document.getElementById("cantidad");
const descripcion = document.getElementById("descripcion");
const imagen = document.getElementById("imagen");
const preview = document.getElementById("preview");

const contenedor = document.getElementById("contenedorProductos");

const buscar = document.getElementById("buscar");

const totalProductos = document.getElementById("totalProductos");
const valorInventario = document.getElementById("valorInventario");

// ===============================

// Copia local de lo que hay en Firestore (se llena sola con onSnapshot)
let productos = [];

// Guarda el id del documento que se está editando (null = producto nuevo)
let idEditar = null;

// Evita que al picar varias veces "Guardar" se creen productos repetidos
let guardando = false;
const btnGuardar = formulario.querySelector('button[type="submit"]');

// ===============================

btnAgregar.onclick = function () {
    cerrarMenu();
    abrirModal();
};

cerrar.onclick = cerrarModal;

window.onclick = function (e) {
    if (e.target === modal) {
        cerrarModal();
    }

    // Si el clic fue fuera del menú, lo cerramos
    if (!menuAcciones.contains(e.target)) {
        cerrarMenu();
    }
};

// ===============================
// MENU SUPERIOR (agregar producto / modo edición)
// ===============================

const menuAcciones = document.querySelector(".menu-acciones");

btnMenu.onclick = function (e) {
    e.stopPropagation();
    dropdownMenu.classList.toggle("abierto");
    btnMenu.classList.toggle("activo");
};

function cerrarMenu() {
    dropdownMenu.classList.remove("abierto");
    btnMenu.classList.remove("activo");
}

// El "modo edición" muestra/oculta los botones de Editar y Eliminar
// en las tarjetas. Al entrar a la página, esos botones están ocultos
// para que solo se vea el catálogo.
btnModoEdicion.onclick = function () {
    const activo = document.body.classList.toggle("modo-edicion");

    btnModoEdicion.classList.toggle("activo", activo);
    textoModoEdicion.textContent = activo ? "Desactivar edición" : "Activar edición";

    cerrarMenu();
};

// ===============================

function abrirModal() {
    tituloModal.textContent =
        idEditar === null ? "Agregar Producto" : "Editar Producto";
    modal.style.display = "flex";
}

// ===============================

function cerrarModal() {
    modal.style.display = "none";
    formulario.reset();
    preview.style.display = "none";
    preview.src = "";
    idEditar = null;
}

// ===============================
// Al elegir una foto: la redimensionamos y comprimimos antes de
// guardarla, porque Firestore solo acepta ~1MB por producto y una
// foto de celular sin comprimir se pasa fácil de ese límite.
// ===============================

imagen.addEventListener("change", function () {
    const archivo = this.files[0];

    if (!archivo) {
        return;
    }

    const lector = new FileReader();

    lector.onload = function (e) {
        const img = new Image();

        img.onload = function () {
            const MAX_LADO = 800;
            let ancho = img.width;
            let alto = img.height;

            if (ancho > alto && ancho > MAX_LADO) {
                alto = Math.round((alto * MAX_LADO) / ancho);
                ancho = MAX_LADO;
            } else if (alto > MAX_LADO) {
                ancho = Math.round((ancho * MAX_LADO) / alto);
                alto = MAX_LADO;
            }

            const canvas = document.createElement("canvas");
            canvas.width = ancho;
            canvas.height = alto;

            const ctx = canvas.getContext("2d");
            ctx.drawImage(img, 0, 0, ancho, alto);

            // 0.7 de calidad JPEG: buen balance entre tamaño y nitidez
            const comprimida = canvas.toDataURL("image/jpeg", 0.7);

            preview.src = comprimida;
            preview.style.display = "block";
        };

        img.src = e.target.result;
    };

    lector.readAsDataURL(archivo);
});

// ===============================

formulario.addEventListener("submit", guardarProducto);

// En celular, cuando el teclado se abre tapa el campo que estás
// llenando. Esto hace que el campo se desplace a la vista solita.
const camposFormulario = formulario.querySelectorAll("input, textarea");

camposFormulario.forEach(function (campo) {
    campo.addEventListener("focus", function () {
        setTimeout(() => {
            campo.scrollIntoView({ behavior: "smooth", block: "center" });
        }, 100);
    });
});

// ===============================

async function guardarProducto(e) {
    e.preventDefault();

    // Si ya se está guardando, ignoramos clics extra
    if (guardando) {
        return;
    }

    if (nombre.value.trim() === "") {
        alert("Escribe un nombre.");
        return;
    }

    if (precio.value === "") {
        alert("Escribe un precio.");
        return;
    }

    if (cantidad.value === "") {
        alert("Escribe una cantidad.");
        return;
    }

    let imagenBase64 = "";

    if (preview.src !== "" && preview.style.display !== "none") {
        imagenBase64 = preview.src;
    }

    const producto = {
        nombre: nombre.value.trim(),
        precio: Number(precio.value),
        cantidad: Number(cantidad.value),
        descripcion: descripcion.value.trim(),
        imagen: imagenBase64,
        fecha: new Date().toLocaleDateString()
    };

    guardando = true;
    btnGuardar.disabled = true;
    btnGuardar.textContent = "Guardando...";

    try {
        if (idEditar === null) {
            producto.creado = Date.now();
            await addDoc(productosRef, producto);
        } else {
            await updateDoc(doc(db, "productos", idEditar), producto);
        }

        cerrarModal();
    } catch (error) {
        console.error("Error al guardar en Firestore:", error);
        alert("No se pudo guardar el producto. Revisa tu conexión o las reglas de Firestore.");
    } finally {
        guardando = false;
        btnGuardar.disabled = false;
        btnGuardar.textContent = "Guardar Producto";
    }
}

// ===============================

function estadoStock(cant) {
    if (cant <= 0) return "agotado";
    if (cant <= 5) return "bajo";
    return "ok";
}

function etiquetaStock(cant) {
    if (cant <= 0) return "Agotado";
    if (cant <= 5) return "Stock bajo";
    return "Disponible";
}

// ===============================

function mostrarProductos() {
    contenedor.innerHTML = "";

    if (productos.length === 0) {
        contenedor.innerHTML = `
        <div class="sinProductos">
            <h2>No hay productos todavía</h2>
            <p>Presiona "Agregar Producto" para empezar.</p>
        </div>
        `;
        return;
    }

    productos.forEach((producto) => {
        const tarjeta = document.createElement("div");
        const estado = estadoStock(producto.cantidad);

        tarjeta.className = "producto" + (estado !== "ok" ? " " + estado : "");

        const foto = producto.imagen !== "" ? producto.imagen : SIN_IMAGEN;

        tarjeta.innerHTML = `
        <div class="foto">
            <img src="${foto}">
            <span class="estado ${estado !== "ok" ? estado : ""}">${etiquetaStock(producto.cantidad)}</span>
        </div>
        <div class="info">
            <h3>${producto.nombre}</h3>
            <p class="precio-tag">$${producto.precio.toLocaleString()}</p>
            <p><b>Cantidad:</b> ${producto.cantidad}</p>
            ${producto.descripcion ? `<p>${producto.descripcion}</p>` : ""}
            <div class="botones">
                <button class="editar">Editar</button>
                <button class="eliminar">Eliminar</button>
            </div>
        </div>
        `;

        const btnEditar = tarjeta.querySelector(".editar");
        const btnEliminar = tarjeta.querySelector(".eliminar");

        btnEditar.onclick = function () {
            editarProducto(producto.id);
        };

        btnEliminar.onclick = function () {
            eliminarProducto(producto.id);
        };

        contenedor.appendChild(tarjeta);
    });
}

// ===============================

function editarProducto(id) {
    const producto = productos.find((p) => p.id === id);
    if (!producto) return;

    idEditar = id;

    nombre.value = producto.nombre;
    precio.value = producto.precio;
    cantidad.value = producto.cantidad;
    descripcion.value = producto.descripcion;

    if (producto.imagen !== "") {
        preview.src = producto.imagen;
        preview.style.display = "block";
    } else {
        preview.style.display = "none";
        preview.src = "";
    }

    abrirModal();
}

// ===============================

async function eliminarProducto(id) {
    const producto = productos.find((p) => p.id === id);
    if (!producto) return;

    const confirmar = confirm(
        `¿Eliminar "${producto.nombre}"? Esta acción no se puede deshacer.`
    );

    if (!confirmar) {
        return;
    }

    try {
        await deleteDoc(doc(db, "productos", id));
    } catch (error) {
        console.error("Error al eliminar en Firestore:", error);
        alert("No se pudo eliminar el producto. Revisa tu conexión.");
    }
}

// ===============================

function actualizarDashboard() {
    let valor = 0;
    let disponibles = 0;

    productos.forEach((producto) => {
        valor += producto.precio * producto.cantidad;

        if (producto.cantidad > 0) {
            disponibles++;
        }
    });

    totalProductos.textContent = disponibles;
    valorInventario.textContent = "$" + valor.toLocaleString();
}

// ===============================

buscar.addEventListener("input", function () {
    const texto = this.value.toLowerCase().trim();
    const tarjetas = document.querySelectorAll(".producto");

    tarjetas.forEach((tarjeta) => {
        const nombreProd = tarjeta.querySelector("h3").textContent.toLowerCase();

        if (nombreProd.includes(texto)) {
            tarjeta.style.display = "block";
        } else {
            tarjeta.style.display = "none";
        }
    });
});

// ===============================

function cerrarConEscape(e) {
    if (e.key === "Escape") {
        cerrarModal();
    }
}

document.addEventListener("keydown", cerrarConEscape);

// ===============================
// INICIO: nos suscribimos a Firestore. Cada vez que algo cambia
// (agregas, editas o borras un producto, desde cualquier dispositivo),
// esta función se dispara sola y refresca la pantalla.
// ===============================

const q = query(productosRef, orderBy("creado"));

onSnapshot(
    q,
    (snapshot) => {
        productos = snapshot.docs.map((d) => ({ id: d.id, ...d.data() }));
        mostrarProductos();
        actualizarDashboard();
    },
    (error) => {
        console.error("Error al leer Firestore:", error);
        contenedor.innerHTML = `
        <div class="sinProductos">
            <h2>No se pudo conectar a la base de datos</h2>
            <p>Revisa tu conexión a internet o las reglas de Firestore.</p>
        </div>
        `;
    }
);