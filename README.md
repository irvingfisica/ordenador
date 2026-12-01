# Ordenador de recursos para PNDA

Herramienta para revisar y cambiar el orden en que se muestran los recursos de un conjunto de datos en la PNDA (datos.gob.mx). Funciona como aplicación independiente construida en Rust con Tauri, igual que `diccionarios` y `validador`.

## Versiones instalables
Todas las versiones serán detectadas como inseguras por el sistema operativo pues no están firmadas.

### Windows:

- [x64-nsis](https://github.com/irvingfisica/ordenador/releases/download/v1.0.1/ordenador_1.0.1_x64-setup.exe)

- [x64-msi](https://github.com/irvingfisica/ordenador/releases/download/v1.0.1/ordenador_1.0.1_x64_en-US.msi)

### Mac:

- [x64-dmg](https://github.com/irvingfisica/ordenador/releases/download/v1.0.1/ordenador_1.0.1_x64.dmg)

### Linux:

- [x86_64-rpm](https://github.com/irvingfisica/ordenador/releases/download/v1.0.1/ordenador-1.0.1-1.x86_64.rpm)

- [amd64-AppImage](https://github.com/irvingfisica/ordenador/releases/download/v1.0.1/ordenador_1.0.1_amd64.AppImage)

- [amd64-deb](https://github.com/irvingfisica/ordenador/releases/download/v1.0.1/ordenador_1.0.1_amd64.deb)

## Qué hace

1. Se busca una institución y se elige uno de sus conjuntos.
2. Se muestran los recursos del conjunto en el mismo orden que en la plataforma (se leen con `package_show`).
3. Cada recurso indica con un ícono:
   - **Diccionario**: configurado, incompleto, sin diccionario o fuera del datastore. Se consulta `datastore_info` y se revisa si las columnas tienen `info.label` / `info.notes`, que son los campos que envía la herramienta de diccionarios con `datastore_create`.
   - **Visualización**: el recurso se considera visualizado si su campo `dashboard` tiene cualquier valor distinto de `none` (puede haber varios tipos de visualizador). Si el campo no existe se toma como sin visualización.
4. Los recursos con diccionario (completo o parcial) tienen un botón para **descargarlo** como CSV, listo para arrastrarlo en la herramienta de diccionarios. Las primeras 4 columnas son: nombre de columna, tipo de datos, etiqueta y descripción. La descarga hace una sola consulta a `datastore_info` y también actualiza la caché.
5. Los recursos se reordenan arrastrándolos (o con las flechas), o automáticamente por **fragmentos del título**:
   - Con **Seleccionar fragmentos** se marca con el mouse una parte del título de cualquier recurso (por ejemplo, el trimestre o el estado). La herramienta infiere el patrón —el texto fijo que rodea al fragmento— y resalta la parte equivalente en todos los títulos.
   - Se pueden elegir de 1 a 4 fragmentos, cada uno con su color. Se ordena primero por el fragmento 1, luego por el 2, etc. Cada fragmento se puede quitar, subir de prioridad o cambiar a orden descendente.
   - Los valores se comparan en orden natural (los números como números: 1er < 2do < 10mo); si todos son meses, se ordenan como meses. Los recursos donde no aparece el fragmento quedan al final, en su orden actual.
   - Ordenar solo cambia la lista en pantalla; el orden se envía con **Guardar orden en la PNDA**.
6. Con la APIkey, el nuevo orden se envía con `package_resource_reorder`, que solo cambia el orden. Antes de enviarlo, la app vuelve a leer el conjunto y aborta si sus recursos cambiaron.

### Cuidado con la API
- Revisar el diccionario cuesta una consulta `datastore_info` por recurso. Se hacen de una en una, con una pausa de 250 ms entre ellas, y solo para el conjunto elegido.
- El resultado se guarda en disco (`<caché del sistema>/validador_app/diccionarios.json`) y se reutiliza entre sesiones sin volver a consultar la API.
- Al abrir un conjunto, los recursos que ya están en la caché no se consultan. Si quedan 20 o menos sin revisar, se revisan automáticamente; si son más, se muestra el botón **Revisar pendientes**.
- Para actualizar los datos de la caché se usa **Volver a revisar todos** (pide confirmación si son más de 20) o se da clic en el ícono de diccionario de un recurso. La revisión se puede detener.
- Los recursos que no están en el datastore no se consultan.
- Si la API responde 403 o 429 se detiene la revisión.
- Se reutiliza la caché de instituciones de `validador`/`diccionarios`.

## Compilar

Los prerrequisitos son los mismos que en `diccionarios` (Tauri CLI, Rust y Node).

```shell
npm install
npm run tauri dev
npm run tauri build
```

Los ejecutables quedan en `./src-tauri/target/release/bundle`.
