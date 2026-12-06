# Pokewalk 1.4 · guía de continuidad

## Arranque y publicación

El juego usa módulos ES, Canvas 2D y JSON sin compilación. Sirve la raíz del repositorio con `python -m http.server 8000` y abre `LOCAL_Pokewalk.html`. La entrada distribuida `PokeWalk.html` resuelve el último commit de `develop` e importa el mismo motor desde jsDelivr, con GitHack como alternativa para el mismo commit. `asset-url.js` resuelve los recursos respecto al módulo.
Los dos HTML muestran «Pokewalk» durante la carga. El motor actualiza el título de la pestaña en el arranque con `GAME_VERSION` de `js/main.js`.

Antes de publicar, parte del último commit remoto, conserva las ediciones manuales del autor, verifica datos y módulos y actualiza este documento. Sube a `develop` sin forzar y comprueba su referencia. Los WAV incluidos en la distribución se seleccionan en `.gitattributes`. El paquete del CDN excluye `sounds/music` para mantenerse por debajo de 50 MB. El reproductor remoto obtiene los OGG desde GitHub Raw en el mismo SHA. Para jugar en local con música, usa un clon completo.

## Ciclo de una aventura

1. Pommedew carga el guardado local y ofrece el tablón, la tienda, la colección y los ajustes.
2. Una aventura empieza como Ditto con las reliquias activadas, el beneficio inicial elegido y el progreso de nivel en 5. El tablón genera ofertas según las misiones completadas con éxito.
3. Una misión conserva su bioma, objetivo y contadores entre pisos. Cada piso genera mapa, entidades, objetos y salida. Las primeras ocho misiones tienen hasta cinco pisos.
4. Escaleras, teletransportadores y objetivos responden al contacto. Un dash atraviesa proyectiles, evita daño y suspende las recogidas y salidas mientras dura.
5. Completar la misión concede emblemas. La recompensa permite cambiar de forma, consumir esencias y adquirir el beneficio del donante o mejorar atributos. La nueva forma y el pago se confirman después de cargar el siguiente piso.
6. Cincuenta éxitos completan la aventura. Una derrota la termina. Recargar interrumpe la crónica y devuelve al gremio. El historial conserva las misiones y la última instantánea.

## Colección y persistencia

`collection.js` maneja el documento persistente en localStorage, la importación y la exportación. La versión 2 del guardado usa la misma clave que la versión de pruebas. Al migrar conserva emblemas, compras, crónicas, objetos, beneficios y premios especiales. Las reliquias ordinarias antes regaladas pasan a sus condiciones de desbloqueo. Los encuentros empiezan a registrarse con esta versión.

| Campo o método | Significado |
| --- | --- |
| `recordFloor`, `encounters` | Registra los salvajes y líderes presentes en cada bioma, excluyendo al jugador y al aliado de rescate. La Pokédex consulta el conjunto de todos los biomas. |
| `forms` | Formas adoptadas en aventuras. Son independientes de los encuentros de la Pokédex. |
| `items`, `discover` | Una recogida efectiva, incluidos los consumibles, descubre el objeto permanentemente. |
| `benefits` | Beneficios conocidos por transformación y disponibles para comprar en el gremio. |
| `starterBenefits`, `starterBenefit` | Cada compra ordinaria cuesta 50 emblemas, abre la ficha de colección y permite equipar ese beneficio al inicio de una aventura. |
| `relics`, `unreadRelics`, `enabled` | Reliquias ganadas, novedades pendientes de lectura y selección para la próxima aventura. |
| `checkRelicThresholds`, `unlockRelic` | Comprueban velocidad, nivel y esencias o registran premios por inicio, curación, cambio de color y objetos perdidos. Cada premio se añade una sola vez. |
| `settleMission`, `checkpoint` | Registran pagos, resultado, instantánea y permisos permanentes. Los seis objetos perdidos conservan su correspondencia individual al ganar. |

En colección y tienda, las fichas bloqueadas muestran siluetas. El requisito de una reliquia se consulta en su casilla. La marca de novedad de los menús dura hasta que se revisa la última reliquia pendiente. La ficha de especie indica biomas, franjas y condición especial de líder. La ficha de beneficio solo identifica a los donantes encontrados.

## Catálogos y recursos

| Archivo | Responsabilidad |
| --- | --- |
| `js/data/pokemon.json`, `encounters.js` | Número de Pokédex, especie, estadísticas, evolución, tipos, esencias y desplazamiento. |
| `js/data/biomes.json`, `biomes.js` | Encuentros separados por rol y por misiones 1–8, 9–16, 17–25, 26–36 y 37–50. El cargador convierte los nombres en números. Los biomas de nivel superior a cinco empiezan en la misión 26. |
| `js/data/biomeeditor.html` | Editor local del catálogo de biomas y exportación del JSON. |
| `js/data/benefits.json` | Cada especie donante pertenece a un único beneficio. Las estadísticas, activas, ataques alternativos y sus requisitos usan identificadores estables. |
| `js/data/items.json`, `synergies.json` | Equipo, consumibles, afinidades y combinaciones. Las sinergias aplican todos los requisitos y al menos una alternativa cuando se declara. |
| `js/data/pokemon-data.js` | Carga de sprites, animaciones y variantes shiny desde PMDCollab. Resuelve referencias CopyOf y conserva el nombre de la hoja real. |
| `assets/effects/effects.png`, `js/data/effect-atlas.js` | Hoja editable y coordenadas de las animaciones. Tras editarla, ejecuta `python tools/build_effects.py` con Pillow. Solo #FF00FF se vuelve transparente en `effects_transparent.png`, que carga el juego. |
| `css/pokewalk.css`, `interface-theme.js` | Tema del gremio, paneles, fondos y variables de Canvas. Los retratos descubiertos son de PMDCollab y las siluetas usan sprites de especie con transparencia. |

## Motor y reglas de combate

| Módulos de js/core | Responsabilidad |
| --- | --- |
| `state.js`, `clock.js`, `../main.js` | Estado compartido, reloj de simulación, bucle fijo, montaje, transiciones y limpieza de recursos. |
| `guild.js`, `missions.js` | Menús, compra, selección inicial, generación de ofertas, bajas, rescates y condiciones de salida. |
| `dungeon.js`, `terrain.js` | Generación del mapa, transitabilidad y renderizado de terreno por bioma. |
| `input.js`, `entities.js`, `enemy-ai.js` | Movimiento, dirección, dash, contacto, daño y decisiones de los salvajes. |
| `stats.js`, `modifiers.js`, `benefits.js` | Estadísticas efectivas, modificadores acumulados, afinidades, límites y proyección de recompensas. |
| `experience.js`, `evolution.js`, `rewards.js` | Experiencia, niveles de especie, coste de evolución y selección de forma. |
| `attack-choice.js`, `attack-motion.js`, `abilities.js` | Selección y animación de básicos, cargas, activas, trayectorias e impactos. |
| `items.js`, `inventory.js` | Generación, recogidas, equipo y selección manual del básico. |
| `renderer.js`, `hud.js`, `pokemon-panel.js`, `world-notices.js` | Dibujo del mundo, barras, retratos, cifras de daño, EXP y curación. |

El básico sigue la dirección de la forma. El jugador puede elegir entre modificadores compatibles cada 30 segundos. Las afinidades ofensivas de beneficios también habilitan alternativos. Los salvajes con un alternativo eligen ese ataque el 70 % de las veces y placaje el 30 %. El suelo anuncia su alcance y recibir daño retrasa su reacción.

Los básicos modificados usan Shoot y recurren a Charge. Ancestral mantiene Strike/Charge y Luchador mantiene Strike/Attack. Con Herencia de Tierra o Fuego, soltar antes de 300 ms hace placaje. Una carga incompleta se cancela. Las completas se liberan al soltar tras 1250 o 700 ms respectivamente.

Las habilidades y los alternativos salvajes alcanzan a otros salvajes en su trayectoria o área. El daño base salvaje parte del 55 %, sube tres puntos por misión exitosa y alcanza el 100 % en la misión 16. Fuera de los encargos de papel rojo, un básico salvaje puede quitar hasta el 65 % de los HP máximos y uno de líder hasta el 75 %. Las activas tienen un tope del 80 %. El rescate también protege al aliado y respeta el máximo del jugador.

## Ajustes de la 1.1

El alcance conserva su fórmula anterior hasta 25 de Rango. Por encima, el rendimiento de cada punto disminuye gradualmente hasta el 80 %, antes de aplicar tamaño y multiplicador del ataque. El mínimo de Rango es 15 y el de Velocidad de ataque es 10.

Una transformación calcula las estadísticas naturales con un nivel efectivo adicional. La experiencia, el nivel mostrado y los costes de subir de nivel siguen su progresión habitual. Al subir hasta nivel 16 inclusive, el crecimiento ordinario es de dos puntos en tamaño y atributos. Antes del nivel 16, la primera recompensa de mejora general también concede dos puntos. La segunda de Cambiacaras conserva su reparto normal. Ganar HP máximos recupera el mismo incremento de HP.

Las evoluciones de una sola rama pueden combinar saldos de sus tipos válidos. La oferta fija el desglose de pago una sola vez, de menor saldo a mayor con desempate aleatorio. Las especies con varias evoluciones pagan cada rama con un único tipo. Las barras y la confirmación de gasto leen esos mismos criterios.

Floreciente, Ígneo y Estático consumen las esencias de su elemento que hagan falta para sanar. Los sobrantes siguen su recogida normal. Al empezar con Dotado, Buscatesoros o Botín de Linoone, el primer piso garantiza equipo u objeto no baya. El icono selected marca el beneficio inicial en Colección.

El Colmillo de Mamoswine inmoviliza y protege durante el giro y mantiene la invulnerabilidad 100 ms después. Los líderes pueden esquivar o acortar distancia mediante dash desde reposo o marcha. Su recarga pasa de 10 a 5 y 3 s en los pisos acumulados 25 y 39 de la aventura. Tras un dash de aproximación esperan al menos 200 ms antes de atacar.

## Ajustes de la 1.2

El mando se consulta al comienzo del fotograma. El stick izquierdo y la cruceta mueven. Los botones 0, 1, 2 y 3 activan ataque, E, Q y R respectivamente. Se conservan la pulsación y liberación de los ataques cargados.

El inventario conserva copias individuales de boosts y tótems hasta 75 plazas. Los tótems afectan a los salvajes presentes y a los nuevos con los mínimos habituales. Las espadas consultan el resto del equipo para su bono secundario. El guante registra una vez cada enemigo atravesado por dash. Los discos levantan la restricción de tipo y el dorado reduce a la mitad la recarga de las tres teclas.

El Huevo de Manaphy se compra directamente por 500 emblemas. Cada huevo conserva posición, daño y tamaño al colocarse. Tras dos segundos alcanza un radio de 50 hasta tamaño 100, proporcional por encima de ese tamaño. La recarga inicial de tres segundos se reduce hasta uno con Velocidad de ataque. El atlas conserva sus 27 fotogramas y centra las cinco primeras celdas. La Esfera Aural y Umbrío usan impactos ligados al blanco.

Los filtros del sprite y de los efectos mezclan el 50 % del color filtrado con la imagen original. El atlas editable usa magenta y las siluetas de colección siguen siendo negras.

## Ajustes de la 1.3

Las misiones 25 y 50 ofrecen únicamente combates de líder. Las franjas 1–24, 25–49 y 50 sustituyen el antiguo multiplicador de HP del líder por ×6, ×11 y ×20. El ajuste rojo de nivel no adelanta el tramo. Desde la misión 37 todos los líderes son legendarios. Molón fija el tamaño en 100 al adquirirse y permite cambios posteriores.

Los 72 biomas definen su pista en el campo music. El menú y los tres tramos de combate de líder tienen pistas propias. El volumen musical es independiente y se conserva en la colección. Esc suspende la simulación hasta pulsar Continuar y la música sigue sonando. La derrota vuelve al gremio tras el mensaje de rescate.

Cada piso ordinario garantiza dos habitaciones como mínimo. Los avisos de área del jugador son azul claro. Los salvajes anuncian ataques ofensivos y parálisis. La cobertura por especie se resume en js/data/sin-encuentro.md.

Punzante y Cuerno de Rhyhorn recorren su alcance a tamaño completo. Doble Estocada usa media escala.
Ofidio proyecta sus dos colmillos desde el atacante hasta el alcance de su golpe, a media escala. Manglar Abisal combina especies de sotobosque y pantano en sus cinco franjas.
Los salvajes disponen de 1,5 s de movimiento antes de atacar al entrar en un piso. Los avisos azules del jugador se configuran en Ajustes.

En la 1.4 los pinchazos y Triple Puñetazo atraviesan enemigos y resuelven un impacto por blanco durante el recorrido. Tóxico añade Veneno y los ataques sin elemento lo heredan. Imantado admite Acero, Roca y Eléctrico.
