/**
 * Colegio Español Cervantes · CVs de "Trabajá con nosotros" a Google Drive.
 *
 * Gratis: corre en la cuenta de Google del colegio (Google Apps Script).
 * WordPress le envía el PDF; este script lo guarda en la carpeta de Drive y
 * devuelve el enlace, que llega por email junto con los datos del formulario.
 *
 * Completá las dos líneas de abajo, guardá y publicá como "Aplicación web"
 * (instrucciones paso a paso en el LEEME del tema, sección "CVs a Google Drive").
 */

// ID de la carpeta: la parte final del enlace de Drive,
// https://drive.google.com/drive/folders/ESTE_TEXTO
const CARPETA_ID = 'PEGAR_AQUI_EL_ID_DE_LA_CARPETA';

// Una clave inventada (ej.: 20 letras y números). Se copia igual en WordPress:
// Apariencia > Personalizar > Datos del colegio > "Google Drive: clave del script".
const CLAVE = 'PEGAR_AQUI_UNA_CLAVE';

const MAXIMO = 5 * 1024 * 1024; // 5 MB, igual que el formulario.

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (!d || d.clave !== CLAVE) return responder({ ok: false, error: 'Clave incorrecta.' });

    const bytes = Utilities.base64Decode(d.pdf || '');
    if (!bytes.length || bytes.length > MAXIMO) return responder({ ok: false, error: 'Tamaño de archivo no válido.' });
    // Un PDF siempre empieza con "%PDF".
    if (String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) !== '%PDF') {
      return responder({ ok: false, error: 'El archivo no es un PDF.' });
    }

    const nombre = String(d.archivo || 'CV.pdf').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 150);
    const archivo = DriveApp.getFolderById(CARPETA_ID)
      .createFile(Utilities.newBlob(bytes, 'application/pdf', nombre));
    if (d.descripcion) archivo.setDescription(String(d.descripcion).slice(0, 500));

    return responder({ ok: true, url: archivo.getUrl() });
  } catch (err) {
    return responder({ ok: false, error: String(err) });
  }
}

// Ejecutar UNA vez desde el editor (botón "Ejecutar") para dar permiso a Drive
// y comprobar que la carpeta es correcta.
function probar() {
  Logger.log('Carpeta encontrada: ' + DriveApp.getFolderById(CARPETA_ID).getName());
}

function responder(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
