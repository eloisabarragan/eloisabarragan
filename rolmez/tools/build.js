#!/usr/bin/env node
/* Arma los archivos generados a partir de tools/seed.js:
     js/seed.js             → datos de demostración para la web
     apps-script/Codigo.gs  → el archivo único que se pega en Google Apps Script  */
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const seed = require('./seed.js');
const core = require('../js/core.js');

const tablas = {};
seed.forEach((h) => { tablas[core.norm(h.nombre)] = [h.encabezados, ...h.filas]; });
fs.writeFileSync(path.join(root, 'js', 'seed.js'),
  '/* GENERADO por tools/build.js — datos de demostración (se usan solo si la web no está conectada a la planilla) */\n' +
  'window.ROLMEZ_SEED = ' + JSON.stringify(tablas) + ';\n');

const coreSrc = fs.readFileSync(path.join(root, 'js', 'core.js'), 'utf8').replace(/\nif \(typeof module[^\n]*\n?$/, '\n');
const main = fs.readFileSync(path.join(root, 'apps-script', 'src', 'principal.gs'), 'utf8');
fs.writeFileSync(path.join(root, 'apps-script', 'Codigo.gs'),
  '/* Rolmez · Pegar TODO este archivo en Extensiones → Apps Script (reemplazando lo que haya). Ver GUIA.md */\n\n' +
  main + '\n\n/* ======================= LÓGICA COMPARTIDA CON LA WEB ======================= */\n' + coreSrc +
  '\n/* ======================= CONTENIDO INICIAL DE LAS HOJAS ======================= */\nvar SEED = ' + JSON.stringify(seed) + ';\n');

console.log('OK → js/seed.js, apps-script/Codigo.gs');
