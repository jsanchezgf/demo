'use strict';

// ── BASE DE DATOS (simulada) ──
const bd = [
    {
        dni: '1111', password: 'pass1', email: 'juan@demo.com', nombre: 'Juan', apellidos: 'García López', disponibilidad: 8500,
        solicitudes: [
            // { id: '#001', importe: 8000, plazo: 18, cuota: 519.20, estado: 'activo', fecha: '14 mar 2026' },
        ]
    },
    {
        dni: '2222', password: 'pass2', nombre: 'María', apellidos: 'Martínez Ruiz', disponibilidad: 5200,
        solicitudes: [
            // { id: '#002', importe: 5000, plazo: 12, cuota: 458.41, estado: 'activo', fecha: '01 may 2026' },
        ]
    },
    {
        dni: '3333', password: 'pass3', nombre: 'Pedro', apellidos: 'Castillo Mora', disponibilidad: 3800,
        solicitudes: [
            // { id: '#003', importe: 3000, plazo: 6, cuota: 524.10, estado: 'pendiente', fecha: '10 may 2026' },
        ]
    },
];

const TASA_ANUAL   = 0.24;
const MIN_DISPONIB = 3000;

let usuarioActivo  = null;
let destinoLogin   = 'solicitud'; // 'solicitud' | 'dashboard'

const $ = id => document.getElementById(id);

function fmt(n) {
    return 'L ' + Number(n).toLocaleString('es-HN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function calcularCuota(importe, meses) {
    const r = TASA_ANUAL / 12;
    return importe * r * Math.pow(1 + r, meses) / (Math.pow(1 + r, meses) - 1);
}

function mostrarPagina(id) {
    document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
    $(id).classList.add('active');
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

// ── SIMULADOR ──
function actualizarSimulador() {
    const importe   = parseInt($('sim_import').value, 10);
    const plazo     = parseInt($('sim_plazo').value,  10);
    const cuota     = calcularCuota(importe, plazo);
    const total     = cuota * plazo;
    const intereses = total - importe;

    $('sim_import_total').textContent = fmt(importe);
    $('sim_plazo_total').textContent  = plazo + ' meses';
    $('sim_cuota').textContent        = fmt(cuota);
    $('sim_total').textContent        = fmt(total);
    $('sim_intereses').textContent    = fmt(intereses);
}

// destino: a qué página ir tras el login
function irALogin(destino) {
    destinoLogin = destino;
    const titulo = destino === 'dashboard'
        ? 'Accede a tu área privada'
        : 'Identifícate para continuar';
    $('login-title').textContent = titulo;
    mostrarPagina('page-index');
}

// ── LOGIN ──
// ── LOGIN ──
function login() {
    const dni      = $('log_iden').value.trim();
    const password = $('log_password').value;
    const usuario  = bd.find(u => u.dni === dni && u.password === password);

    if (usuario) {
        if (usuario.disponibilidad < MIN_DISPONIB) {
            mostrarErrorLogin('Disponibilidad insuficiente en nómina (mín. L 3,000.00).');
            return;
        }
        usuarioActivo = usuario;
        limpiarLogin();
        if (destinoLogin === 'dashboard') {
            iniciarDashboard();
            mostrarPagina('page-dashboard');
        } else {
            iniciarPaginaConfirmar();
            mostrarPagina('page-credito');
        }

    } else {
        limpiarLogin();
        const card = $('card-login');
        card.classList.remove('shake');
        void card.offsetWidth;
        card.classList.add('shake');
        card.addEventListener('animationend', () => card.classList.remove('shake'), { once: true });
    }
}

function limpiarLogin() {
    $('log_iden').value     = '';
    $('log_password').value = '';
}

function mostrarErrorLogin(msg) {
    let banner = $('login-error');
    if (!banner) {
        banner = document.createElement('p');
        banner.id = 'login-error';
        banner.style.cssText = 'font-size:.8rem;color:#F87171;margin-top:.5rem;text-align:center;';
        $('card-login').appendChild(banner);
    }
    banner.textContent = msg;
    setTimeout(() => { if (banner) banner.textContent = ''; }, 5000);
}

// ── DASHBOARD ──
function iniciarDashboard() {
    const u = usuarioActivo;
    // name_user en el banner de bienvenida
    const nameEl = document.getElementById('name_user');
    if (nameEl) nameEl.textContent = u.nombre;

    // Barra de progreso mensual (suma solo la cuota mensual de cada préstamo activo)
    const usadasValidas = u.solicitudes.filter(s => s.estado !== 'rechazado' && s.estado !== 'pendiente');
    const usado = usadasValidas.reduce((sum, s) => sum + (s.cuota || 0), 0);
    const limite = u.disponibilidad || 0;
    const porcentaje = limite ? Math.min((usado / limite) * 100, 100) : 0;
    const usedEl = document.getElementById('monthly_used');
    const limitEl = document.getElementById('monthly_limit');
    const fillEl = document.getElementById('monthly_progress_fill');
    if (usedEl) usedEl.textContent = fmt(usado);
    if (limitEl) limitEl.textContent = fmt(limite);
    if (fillEl) fillEl.style.width = porcentaje + '%';

    // KPIs — reactivos al estado real de las solicitudes
    const activos = u.solicitudes.filter(s => s.estado === 'activo');
    $('kpi_activos').textContent = activos.length || '0';
    if (activos.length) {
        const cuotaTotal = activos.reduce((sum, s) => sum + s.cuota, 0);
        $('kpi_cuota').textContent = fmt(cuotaTotal);
    } else {
        $('kpi_cuota').textContent = '—';
    }
    // Desembolsado este mes
    const desembolsado = calcularDesembolsadoMes(u.solicitudes);
    $('kpi_desembolsado').textContent = desembolsado > 0 ? fmt(desembolsado) : '—';

    // Lista de solicitudes — las rechazadas se muestran como "Pendiente de revisión"
    const lista = $('solicitudes-list');
    if (u.solicitudes.length === 0) {
        lista.innerHTML = '<p class="dash-empty">Aún no tienes solicitudes.</p>';
        return;
    }
    lista.innerHTML = u.solicitudes.map((s, idx) => {
        const esRechazado = s.estado === 'rechazado';
        const estadoClass = esRechazado
            ? 'badge-soft-red'
            : ({ activo: 'badge-approved', completado: 'badge-neutral', pendiente: 'badge-soft-red' }[s.estado] || 'badge-neutral');
        const estadoLabel = esRechazado
            ? 'Pendiente'
            : ({ activo: 'Activo', completado: 'Completado', pendiente: 'Pendiente' }[s.estado] || s.estado);
        return `
        <div class="solicitud-item" onclick="abrirModalSolicitud(usuarioActivo.solicitudes[${idx}])" title="Ver detalle">
            <div class="solicitud-left">
                <div class="solicitud-id">${s.id}</div>
                <div class="solicitud-fecha">${s.fecha}</div>
            </div>
            <div class="solicitud-mid">
                <div class="solicitud-importe">${fmt(s.importe)}</div>
                <div class="solicitud-plazo">${s.plazo} meses · cuota ${fmt(s.cuota)}</div>
            </div>
            <div class="solicitud-right">
                <span class="doc-badge ${estadoClass}">${estadoLabel}</span>
                <svg style="margin-left:.4rem;flex-shrink:0;opacity:.35" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
            </div>
        </div>`;
    }).join('');
}

function cerrarSesion() {
    usuarioActivo = null;
    mostrarPagina('page-simulador');
}

// Desde el dashboard, el botón "Nuevo préstamo" va directo a confirmar solicitud
function irASimuladorDesdePanel() {
    iniciarPaginaConfirmar();
    mostrarPagina('page-credito');
}

// ── CONFIRMAR ──
function iniciarPaginaConfirmar() {
    const u = usuarioActivo;
    $('name_user').textContent      = u.nombre;
    $('avatar_initial').textContent = u.nombre.charAt(0).toUpperCase();

    // Sincronizar los sliders de la página confirmar con los del simulador principal
    const importeVal = $('sim_import').value;
    const plazoVal   = $('sim_plazo').value;
    $('conf_sim_import').value = importeVal;
    $('conf_sim_plazo').value  = plazoVal;
    actualizarSimuladorConfirmar();

    $('check-condiciones').checked = false;
    $('btn-solicitar').disabled    = true;
}

function actualizarSimuladorConfirmar() {
    const importe = parseInt($('conf_sim_import').value, 10);
    const plazo   = parseInt($('conf_sim_plazo').value,  10);
    const cuota   = calcularCuota(importe, plazo);
    const total   = cuota * plazo;

    $('conf_sim_import_total').textContent = fmt(importe);
    $('conf_sim_plazo_total').textContent  = plazo + ' meses';

    $('conf_importe').textContent = fmt(importe);
    $('conf_plazo').textContent   = plazo + ' meses';
    $('conf_cuota').textContent   = fmt(cuota);
    $('conf_total').textContent   = fmt(total);
}

// Si venía del dashboard, volver al dashboard; si venía del simulador, volver al simulador
function volverDesdeConfirmar() {
    if (usuarioActivo) {
        mostrarPagina('page-dashboard');
    } else {
        mostrarPagina('page-simulador');
    }
}

function irABanco() {
    if (!$('check-condiciones').checked) return;
    // Poblar el resumen en la página de datos bancarios
    const importe = parseInt($('conf_sim_import').value, 10);
    const plazo   = parseInt($('conf_sim_plazo').value,  10);
    const cuota   = calcularCuota(importe, plazo);
    const total   = cuota * plazo;
    $('banco_importe').textContent = fmt(importe);
    $('banco_plazo').textContent   = plazo + ' meses';
    $('banco_cuota').textContent   = fmt(cuota);
    $('banco_total').textContent   = fmt(total);
    mostrarPagina('page-banco');
}

// ── BANCO ──
function enviarBanco() {
    const cuentaValida = /^\d{4}$/.test($('cuenta').value.trim());
    if (!cuentaValida) {
        mostrarResultado('error');
        return;
    }
    // Verificar si supera el límite
    const importe = parseInt($('conf_sim_import').value, 10);
    const plazo   = parseInt($('conf_sim_plazo').value,  10);
    const cuota   = calcularCuota(importe, plazo);
    const usadoActual = usuarioActivo
        ? usuarioActivo.solicitudes
            .filter(s => s.estado !== 'rechazado' && s.estado !== 'pendiente')
            .reduce((sum, s) => sum + (s.cuota * s.plazo || 0), 0)
        : 0;
    const totalADevolver = cuota * plazo;
    const superaLimite = usuarioActivo
        ? (usadoActual + totalADevolver) > usuarioActivo.disponibilidad
        : false;

    mostrarResultado(superaLimite ? 'rechazado' : 'exito');
}

// ── RESULTADO ──
function mostrarResultado(estado) {
    const icon  = $('res-icon');
    const title = $('res-title');
    const desc  = $('res-desc');
    const btnVolver = $('btn-resultado-volver');

    if (estado === 'exito') {
        icon.textContent  = '✓';
        icon.className    = 'result-icon success';
        title.textContent = 'Solicitud enviada';
        title.className   = 'result-title success';
        desc.textContent  = 'Tu solicitud ha sido registrada. Recibirás una notificación en 24-48 h. La cuota se descontará de tu nómina una vez aprobada.';
        btnVolver.textContent = usuarioActivo ? 'Ir a mi área →' : 'Nueva solicitud';
    } else if (estado === 'rechazado') {
        icon.textContent  = '!';
        icon.className    = 'result-icon failure';
        title.textContent = 'Solicitud rechazada';
        title.className   = 'result-title failure';
        desc.textContent  = 'Tu solicitud será revisada por nuestro equipo. Nos pondremos en contacto contigo a la mayor brevedad posible.';
        btnVolver.textContent = usuarioActivo ? 'Ir a mi área →' : 'Nueva solicitud';
    } else {
        icon.textContent  = '!';
        icon.className    = 'result-icon failure';
        title.textContent = 'Datos incorrectos';
        title.className   = 'result-title failure';
        desc.textContent  = 'El número de cuenta no es válido. Verifica e inténtalo de nuevo.';
        btnVolver.textContent = '← Volver';
    }
    mostrarPagina('page-resultado');
}

function volverDesdeResultado() {
    $('cuenta').value = '';
    if (usuarioActivo) {
        // Añadir solicitud simulada al historial
        const importe = parseInt($('conf_sim_import').value, 10);
        const plazo   = parseInt($('conf_sim_plazo').value,  10);
        const cuota   = calcularCuota(importe, plazo);
        const resTitle = $('res-title').textContent;
        const estadoFinal = resTitle === 'Datos incorrectos' ? 'pendiente'
            : resTitle === 'Solicitud rechazada' ? 'rechazado'
            : 'activo';

        const nueva = {
            id: '#' + String(usuarioActivo.solicitudes.length + 1).padStart(3, '0'),
            importe, plazo,
            cuota: parseFloat(cuota.toFixed(2)),
            estado: estadoFinal,
            fecha: (() => { const d = new Date(); return d.getDate().toString().padStart(2,'0') + ' ' + d.toLocaleDateString('es-HN', { month: 'short' }) + ' ' + d.getFullYear(); })()
        };
        usuarioActivo.solicitudes.unshift(nueva);
        iniciarDashboard();
        mostrarPagina('page-dashboard');
    } else {
        $('sim_import').value = 3000;
        $('sim_plazo').value  = 12;
        actualizarSimulador();
        mostrarPagina('page-simulador');
    }
}

// ── OVERRIDE: cuando el usuario ya está logueado y pulsa "Solicitar" en el simulador ──
function irALogin(destino) {
    destinoLogin = destino;
    if (usuarioActivo) {
        // Ya hay sesión activa: saltar el login
        if (destino === 'dashboard') {
            iniciarDashboard();
            mostrarPagina('page-dashboard');
        } else {
            iniciarPaginaConfirmar();
            mostrarPagina('page-credito');
        }
        return;
    }
    const titulo = destino === 'dashboard'
        ? 'Accede a tu área privada'
        : 'Identifícate para continuar';
    $('login-title').textContent = titulo;
    mostrarPagina('page-index');
}

// ── EVENTOS ──
document.addEventListener('DOMContentLoaded', () => {
    actualizarSimulador();
    $('sim_import').addEventListener('input', actualizarSimulador);
    $('sim_plazo').addEventListener('input',  actualizarSimulador);
    $('conf_sim_import').addEventListener('input', actualizarSimuladorConfirmar);
    $('conf_sim_plazo').addEventListener('input',  actualizarSimuladorConfirmar);
    $('check-condiciones').addEventListener('change', () => {
        $('btn-solicitar').disabled = !$('check-condiciones').checked;
    });
    document.addEventListener('keydown', e => {
        if (e.key === 'Enter' && $('page-index').classList.contains('active')) login();
    });
});


// ── HEADER: botón de sesión / menú de usuario ──
function actualizarHeaderBtn() {
    const btn  = document.getElementById('header-session-btn');
    const menu = document.getElementById('header-user-menu');
    if (!btn || !menu) return;
    if (usuarioActivo) {
        btn.style.display  = 'none';
        menu.style.display = 'block';
        document.getElementById('header-avatar-initial').textContent = usuarioActivo.nombre.charAt(0).toUpperCase();
        document.getElementById('header-user-name-text').textContent = usuarioActivo.nombre + ' ' + usuarioActivo.apellidos;
    } else {
        btn.style.display  = '';
        menu.style.display = 'none';
    }
}

function headerSessionAction() {
    if (usuarioActivo) {
        cerrarSesion();
    } else {
        irALogin('dashboard');
    }
}

// Parchear cerrarSesion para que actualice el botón
const _cerrarSesionOrig = cerrarSesion;
cerrarSesion = function() {
    usuarioActivo = null;
    actualizarHeaderBtn();
    mostrarPagina('page-simulador');
};

// Parchear mostrarPagina para que actualice el botón en cada navegación
const _mostrarPaginaOrig = mostrarPagina;
mostrarPagina = function(id) {
    _mostrarPaginaOrig(id);
    actualizarHeaderBtn();
};

// ── KPI: DESEMBOLSADO ESTE MES ──
function calcularDesembolsadoMes(solicitudes) {
    const ahora = new Date();
    const mes   = ahora.getMonth();
    const anyo  = ahora.getFullYear();
    return solicitudes
        .filter(s => s.estado === 'activo')
        .reduce((sum, s) => {
            // Intentamos parsear la fecha almacenada "DD MMM YYYY"
            const d = parseFechaHN(s.fecha);
            if (d && d.getMonth() === mes && d.getFullYear() === anyo) {
                return sum + s.importe;
            }
            return sum;
        }, 0);
}

const MESES_ES = { ene:0, feb:1, mar:2, abr:3, may:4, jun:5,
                   jul:6, ago:7, sep:8, oct:9, nov:10, dic:11 };
function parseFechaHN(str) {
    if (!str) return null;
    const parts = str.trim().split(' ');
    if (parts.length < 3) return null;
    const d = parseInt(parts[0], 10);
    const m = MESES_ES[parts[1].toLowerCase().slice(0,3)];
    const y = parseInt(parts[2], 10);
    if (isNaN(d) || m === undefined || isNaN(y)) return null;
    return new Date(y, m, d);
}

function añadirMeses(fecha, n) {
    const d = new Date(fecha);
    d.setMonth(d.getMonth() + n);
    return d;
}

function formatFechaLarga(d) {
    if (!d) return '—';
    return d.getDate().toString().padStart(2,'0') + ' ' +
        d.toLocaleDateString('es-HN', { month: 'short' }) + ' ' +
        d.getFullYear();
}

// ── MODAL ──
function abrirModalSolicitud(s) {
    const cuota     = s.cuota;
    const total     = cuota * s.plazo;
    const intereses = total - s.importe;
    const tasaMens  = (2).toFixed(2); // 24% anual / 12

    const esRechazadoModal = s.estado === 'rechazado';
    const estadoClass = esRechazadoModal
        ? 'badge-soft-red'
        : ({ activo:'badge-approved', completado:'badge-neutral', pendiente:'badge-soft-red' }[s.estado] || 'badge-neutral');
    const estadoLabel = esRechazadoModal
        ? 'Pendiente'
        : ({ activo:'Activo', completado:'Completado', pendiente:'Pendiente' }[s.estado] || s.estado);

    document.getElementById('modal-badge').className     = 'doc-badge ' + estadoClass;
    document.getElementById('modal-badge').textContent   = estadoLabel;
    document.getElementById('modal-id').textContent      = s.id;
    document.getElementById('modal-fecha').textContent   = s.fecha;
    document.getElementById('modal-importe').textContent = fmt(s.importe);
    document.getElementById('modal-plazo').textContent   = s.plazo + ' meses';
    document.getElementById('modal-cuota').textContent   = fmt(cuota);
    document.getElementById('modal-total').textContent   = fmt(total);
    document.getElementById('modal-tae').textContent     = '24 % anual';
    document.getElementById('modal-tasa-mensual').textContent = '2 % mensual';
    document.getElementById('modal-intereses').textContent    = fmt(intereses);

    const inicio = parseFechaHN(s.fecha);
    const fin    = inicio ? añadirMeses(inicio, s.plazo) : null;
    document.getElementById('modal-inicio').textContent = formatFechaLarga(inicio);
    document.getElementById('modal-fin').textContent    = formatFechaLarga(fin);

    document.getElementById('modal-solicitud').classList.add('open');
    document.body.style.overflow = 'hidden';
}

function cerrarModalBtn() {
    document.getElementById('modal-solicitud').classList.remove('open');
    document.body.style.overflow = '';
}

function cerrarModal(e) {
    if (e.target === document.getElementById('modal-solicitud')) cerrarModalBtn();
}

document.addEventListener('keydown', e => {
    if (e.key === 'Escape') cerrarModalBtn();
});
