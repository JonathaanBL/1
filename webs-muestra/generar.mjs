// Builds one sample site per business file in negocios/ into sitios/<slug>/.
// Usage: node generar.mjs            (all businesses)
//        node generar.mjs mi-local   (only negocios/mi-local.json)
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pagina } from "./plantilla/pagina.mjs";

const raiz = new URL(".", import.meta.url).pathname;
const autor = JSON.parse(readFileSync(join(raiz, "config.json"), "utf8"));
const soloEste = process.argv[2];

// Sites made by hand in hechas/<slug>/ are copied as they are.
const hechas = existsSync(join(raiz, "hechas"))
  ? readdirSync(join(raiz, "hechas")).filter((s) => !soloEste || s === soloEste)
  : [];
for (const slug of hechas) {
  cpSync(join(raiz, "hechas", slug), join(raiz, "sitios", slug), { recursive: true });
  console.log(`✓ sitios/${slug}/  (${autor.enlace}m/${slug}/)`);
}

const archivos = readdirSync(join(raiz, "negocios"))
  .filter((f) => f.endsWith(".json"))
  .filter((f) => !soloEste || f === `${soloEste}.json`);

if (!archivos.length && !hechas.length) {
  console.error(soloEste ? `No existe negocios/${soloEste}.json` : "No hay negocios en negocios/");
  process.exit(1);
}

for (const archivo of archivos) {
  const slug = archivo.replace(/\.json$/, "");
  const negocio = JSON.parse(readFileSync(join(raiz, "negocios", archivo), "utf8"));
  if (!negocio.nombre) {
    console.error(`negocios/${archivo}: falta "nombre", lo salto`);
    continue;
  }
  const destino = join(raiz, "sitios", slug);
  mkdirSync(destino, { recursive: true });
  writeFileSync(join(destino, "index.html"), pagina(negocio, autor));
  console.log(`✓ ${negocio.nombre} → sitios/${slug}/index.html  (${autor.enlace}m/${slug}/)`);
}
