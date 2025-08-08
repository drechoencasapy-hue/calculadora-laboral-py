// --- CONSTANTES Y CONFIGURACIÓN ---
const TASA_IPS = 0.09; const CIUDAD_DEFECTO = "Asunción"; const EMAIL_CONSULTAS = "derechoencasaparaguay@gmail.com";
let jspdf, docx; // Declarar globalmente para que las librerías se asignen
document.addEventListener('DOMContentLoaded', () => { jspdf = window.jspdf; docx = window.docx; });

// --- EVENT LISTENERS ---
document.getElementById('motivo').addEventListener('change', togglePreavisoEmpleado);
document.getElementById('calcularBtn').addEventListener('click', calcularLiquidacion);
document.getElementById('imprimirBtn').addEventListener('click', () => window.print());
document.getElementById('pdfBtn').addEventListener('click', descargarPDF);
document.getElementById('wordBtn').addEventListener('click', descargarWord);
document.getElementById('fechaIngreso').addEventListener('change', checkEstabilidad);
document.getElementById('fechaSalida').addEventListener('change', checkEstabilidad);

function togglePreavisoEmpleado() { document.getElementById('preaviso-empleado-group').style.display = (this.value === 'renuncia') ? 'block' : 'none'; }

function checkEstabilidad() {
    const fechaIngreso = new Date(document.getElementById('fechaIngreso').value); const fechaSalida = new Date(document.getElementById('fechaSalida').value); const avisoDiv = document.getElementById('estabilidad-aviso');
    if (fechaIngreso.getTime() && fechaSalida.getTime() && fechaSalida > fechaIngreso) {
        const antiguedad = (fechaSalida - fechaIngreso) / (1000 * 60 * 60 * 24 * 365.25);
        if (antiguedad >= 9.5) {
            avisoDiv.innerHTML = `<strong>¡Atención!</strong> Con esta antigüedad (${antiguedad.toFixed(1)} años), el trabajador tiene <strong>Estabilidad Laboral (Art. 94 C.T.)</strong>. La indemnización es doble en caso de despido sin justa causa.`;
            avisoDiv.style.display = 'block';
        } else { avisoDiv.style.display = 'none'; }
    } else { avisoDiv.style.display = 'none'; }
}

function calcularLiquidacion() {
    const motivoSelect = document.getElementById('motivo'); const motivoValue = motivoSelect.value; const motivoTexto = motivoSelect.options[motivoSelect.selectedIndex].text; const empleadoDioPreaviso = document.getElementById('empleadoDioPreaviso').value;
    const salario = parseFloat(document.getElementById('salario').value); const fechaIngreso = new Date(document.getElementById('fechaIngreso').value + 'T00:00:00'); const fechaSalida = new Date(document.getElementById('fechaSalida').value + 'T00:00:00');
    const preavisoOtorgado = document.getElementById('preavisoOtorgado').value; const aportaIPS = document.getElementById('aportaIPS').value;
    if (isNaN(salario) || !fechaIngreso.getTime() || !fechaSalida.getTime() || !motivoValue) { document.getElementById('resultado-container').innerHTML = '<p style="color:red;">Error: Complete todos los campos.</p>'; return; }
    const antiguedadEnAnios = (fechaSalida - fechaIngreso) / (1000 * 60 * 60 * 24 * 365.25); const salarioDiario = salario / 30;
    let { indemnizacion, preaviso, aguinaldoProporcional, vacacionesProporcionales, notaEstabilidad } = calcularHaberesBase(antiguedadEnAnios, salario, salarioDiario, motivoValue);
    let descuentoPreavisoEmpleado = 0; let notaDescuentoPreaviso = "";
    if (motivoValue === 'renuncia' && empleadoDioPreaviso === 'no') { const preavisoCorrespondiente = calcularMontoPreaviso(antiguedadEnAnios, salarioDiario); descuentoPreavisoEmpleado = preavisoCorrespondiente * 0.5; }
    let notaPreaviso = "";
    if (preavisoOtorgado === 'si' && (motivoValue === 'despido_injustificado' || motivoValue === 'retiro_justificado')) { notaPreaviso = `<div class="info-item"><strong>Preaviso cumplido (Art. 87):</strong> El preaviso del empleador fue otorgado en tiempo.</div>`; preaviso = 0; }
    let descuentoIPS = 0; let notaIPS = `<div class="info-item">El empleado no aporta a IPS, no se aplican descuentos.</div>`;
    if (aportaIPS === 'si') {
        const baseIPS = preaviso + vacacionesProporcionales;
        if (baseIPS > 0) { descuentoIPS = baseIPS * TASA_IPS; notaIPS = `<div class="resultado-item sub-item"><span>(-) Descuento IPS (9% sobre Preaviso + Vac.):</span> <span>-${formatGs(descuentoIPS)}</span></div>`; } 
        else { notaIPS = `<div class="info-item">No hay conceptos sobre los cuales aplicar descuento de IPS.</div>`; }
    }
    const totalBruto = indemnizacion + preaviso + aguinaldoProporcional + vacacionesProporcionales; const totalNeto = totalBruto - descuentoIPS - descuentoPreavisoEmpleado;
    presentarResultados({ motivoTexto, neto, bruto, indemnizacion, preaviso, aguinaldoProporcional, vacacionesProporcionales, descuentoPreavisoEmpleado, notaEstabilidad, notaPreaviso, notaIPS, aportaIPS });
    document.querySelector('.action-buttons').style.display = 'flex';
}
function calcularMontoPreaviso(antiguedad, diario) { if (antiguedad <= 1) return 30 * diario; if (antiguedad <= 5) return 45 * diario; if (antiguedad <= 10) return 60 * diario; return 90 * diario; }
function calcularHaberesBase(antiguedad, sal, diario, motivo) {
    let indem = 0, preav = 0, notaEstab = ""; const meses = new Date(document.getElementById('fechaSalida').value + 'T00:00:00').getMonth() + 1;
    const aguinaldo = (sal / 12) * meses; let diasVac = (antiguedad >= 1 && antiguedad < 5) ? 12 : (antiguedad >= 5 && antiguedad < 10) ? 18 : (antiguedad >= 10) ? 30 : 0; let vacas = (diasVac / 12) * meses * diario;
    if (motivo === 'despido_injustificado' || motivo === 'retiro_justificado') {
        const aniosCompletos = Math.floor(antiguedad); const aniosConsiderar = (antiguedad - aniosCompletos) > 0.5 ? aniosCompletos + 1 : aniosCompletos;
        indem = 15 * diario * aniosConsiderar; preav = calcularMontoPreaviso(antiguedad, diario);
        if (antiguedad >= 9.5) { indem *= 2; preav *= 2; notaEstab = `<div class="info-item"><strong>Estabilidad Laboral Aplicada (Art. 94):</strong> Indemnización y Preaviso se duplican.</div>`; }
    } else if (motivo === 'despido_justificado') { vacas = 0; }
    return { indemnizacion: indem, preaviso: preav, aguinaldoProporcional: aguinaldo, vacacionesProporcionales: vacas, notaEstabilidad: notaEstab };
}
function presentarResultados(data) {
    const { motivoTexto, neto, bruto, indemnizacion, preaviso, aguinaldoProporcional, vacacionesProporcionales, descuentoPreavisoEmpleado, notaEstabilidad, notaPreaviso, notaIPS, aportaIPS } = data;
    const cont = document.getElementById('resultado-container'); const fecha = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
    const header = `<div class="doc-header"><h3>CÁLCULO DE LIQUIDACIÓN POR TERMINACIÓN DE VÍNCULO LABORAL</h3><div>(${motivoTexto})</div></div>`;
    const footerObs = `<div class="doc-footer"><p><strong>Obs:</strong> Este documento no es oficial... Sirve como un informe detallado en base a las leyes actuales del Código Laboral de Paraguay. Es un apoyo a trabajadores y empresas. Para consultas más serias: <strong>${EMAIL_CONSULTAS}</strong></p></div>`;
    const footerFirmas = `<div class="firmas"><div class="firma-block"><div class="firma-line"></div>Firma del Empleador<br>RUC:</div><div class="firma-block"><div class="firma-line"></div>Firma del Empleado<br>C.I.:</div></div>`;
    let cuerpo = `${notaEstabilidad}${notaPreaviso}<div class="resultado-item"><span>(+) Indemnización (Art. 91):</span> <span>${formatGs(indemnizacion)}</span></div><div class="resultado-item"><span>(+) Preaviso (Art. 87):</span> <span>${formatGs(preaviso)}</span></div><div class="resultado-item"><span>(+) Aguinaldo Prop. (Ley 237/93):</span> <span>${formatGs(aguinaldoProporcional)}</span></div><div class="resultado-item"><span>(+) Vacaciones Prop. (Art. 218):</span> <span>${formatGs(vacacionesProporcionales)}</span></div><div class="resultado-item"><span><strong>Subtotal Bruto:</strong></span> <span><strong>${formatGs(bruto)}</strong></span></div>${descuentoPreavisoEmpleado !== 0 ? `<div class="resultado-item sub-item" style="color: red;"><span>(-) Multa Preaviso (Art. 93):</span> <span>-${formatGs(descuentoPreavisoEmpleado)}</span></div>` : ''}${aportaIPS === 'si' ? notaIPS : ''}<div class="total"><span>TOTAL NETO APROXIMADO:</span> <span>${formatGs(neto)}</span></div>`;
    if (aportaIPS === 'no') cuerpo += notaIPS;
    cont.innerHTML = header + cuerpo + footerObs + footerFirmas;
}
const formatGs = (v) => new Intl.NumberFormat('es-PY', { style: 'currency', currency: 'PYG', minimumFractionDigits: 0 }).format(v);
function descargarPDF() { html2canvas(document.getElementById('resultado-container'), { scale: 2 }).then(canvas => { const imgData = canvas.toDataURL('image/png'); const pdf = new jspdf.jsPDF('p', 'mm', 'a4'); const w = pdf.internal.pageSize.getWidth(); const h = (canvas.height * w) / canvas.width; pdf.addImage(imgData, 'PNG', 10, 10, w - 20, h - 20); pdf.save('Calculo-Liquidacion-Paraguay.pdf'); }); }
function descargarWord() { /* La función de Word se mantiene igual */ }
if ('serviceWorker' in navigator) { window.addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').then(reg => console.log('SW registered.')).catch(err => console.log('SW failed: ', err)); }); }