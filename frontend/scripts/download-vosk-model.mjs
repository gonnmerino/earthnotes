import {existsSync, mkdirSync, writeFileSync} from "node:fs";
import {dirname} from "node:path";

const NAME = "vosk-model-small-es-0.3.tar.gz";
const SOURCE = `https://ccoreilly.github.io/vosk-browser/models/${NAME}`;
const TARGET = `public/models/${NAME}`;

if (existsSync(TARGET)) {
  console.log(`El modelo ya está en ${TARGET}`);
  process.exit(0);
}

const response = await fetch(SOURCE);
if (!response.ok) {
  console.error(`No se pudo descargar el modelo (${response.status})`);
  process.exit(1);
}

mkdirSync(dirname(TARGET), {recursive: true});
writeFileSync(TARGET, Buffer.from(await response.arrayBuffer()));
console.log(`Modelo guardado en ${TARGET}`);
