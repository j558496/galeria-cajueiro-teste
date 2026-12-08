#!/usr/bin/env node
/* Confere os JSON antes de publicar. Erro nos arquivos centrais (ou JSON quebrado) bloqueia a publicação;
   problema numa loja só gera aviso, e o gerador já ignora lojas com arquivo ausente. */
const fs = require('fs'), path = require('path');
let erros = 0;
const falha = m => { console.error('::error::' + m); erros++; };
const aviso = m => console.warn('::warning::' + m);
const ler = f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { falha(`${f}: JSON inválido (${e.message})`); return null; } };

for (const f of fs.readdirSync('dados')) if (f.endsWith('.json')) ler(path.join('dados', f));
const est = ler('dados/estabelecimentos.json');
const ids = est && Array.isArray(est.lojas) ? est.lojas : (falha('estabelecimentos.json: faltou a lista "lojas"'), []);
if (new Set(ids).size !== ids.length) falha('estabelecimentos.json: há ids repetidos');

for (const id of ids) {
  const f = `dados/lojas/${id}.json`;
  if (!fs.existsSync(f)) { aviso(`${id}: está na lista, mas ${f} não existe (será ignorada)`); continue; }
  const l = ler(f); if (!l) continue;
  if (l.slug !== id) aviso(`${id}: o campo "slug" (${l.slug}) difere do nome do arquivo`);
  if (!l.nome) aviso(`${id}: sem "nome"`);
}
for (const f of fs.readdirSync('dados/lojas')) {
  const id = f.replace(/\.json$/, '');
  if (!ids.includes(id)) aviso(`${f}: existe, mas não está em estabelecimentos.json (não aparece no site)`);
}
console.log(erros ? `${erros} erro(s).` : 'Dados ok.');
process.exit(erros ? 1 : 0);
