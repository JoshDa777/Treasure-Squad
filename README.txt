FORTNITE TREASURE SQUAD · EDICIÓN NATIVA
========================================

CAMBIOS DE ESTA VERSIÓN
-----------------------
- Jaime fue reemplazado por Santiago en la lista de jugadores.
- El servidor migra los contadores antiguos de Jaime a Santiago sin borrar los de los demás.
- Se eliminó el iframe de ChestRoute.
- La aplicación ahora dibuja su propio mapa con Leaflet y coordenadas locales CRS.Simple (2048 x 2048), siguiendo el sistema que se observa en el bundle público analizado.
- Los marcadores de cofres se construyen a partir de los objetos públicos de chests v43.10.
- Las rutas se cargan de los módulos públicos party-1 a party-4 y se dibujan conectando el punto de descenso con los chestIds en su orden original.
- El usuario puede seleccionar el tamaño del equipo, activar/desactivar categorías de cofres y seleccionar una ruta.
- La ruta activa y su progreso se sincronizan entre los cuatro jugadores.

IMPORTANTE SOBRE LOS RECURSOS
-----------------------------
El archivo chestroute.com.zip aportado contenía el HTML, CSS y el bundle principal del navegador, pero no incluía los módulos de datos dinámicos ni los mosaicos del mapa.

Al analizar el bundle se identificaron los nombres exactos de los módulos públicos v43.10:
- chests-Do83gf4R.js
- tiles-D2DWDItq.js
- meta-Ag38Y316.js
- party-1-qQKz3dUr.js
- party-2-B6I4JC2V.js
- party-3-DXqsXpLo.js
- party-4-DvP3b2R8.js

La aplicación solicita esos módulos y mosaicos mediante un proxy limitado en el servidor Python (/proxy/asset y /proxy/tile). El servidor añade cabeceras CORS globales (incluyendo errores y OPTIONS), necesarias para los imports dinámicos ES Modules incluso si la página se abre desde un origen null. El servidor consulta ChestRoute y devuelve los recursos desde el mismo origen del servidor de la escuadra, evitando el bloqueo NotSameOrigin del navegador.
El mapa y la interfaz son propios de Treasure Squad: NO se ejecuta el bundle completo de ChestRoute ni se incrusta su página. Se reutilizan sus recursos estáticos públicos para que las coordenadas y rutas procedan de los datos originales.

LIMITACIÓN DE RED
-----------------
El proxy necesita que el PC servidor tenga conexión a Internet y que ChestRoute mantenga disponibles los recursos v43.10. El navegador ya no solicita tiles ni módulos directamente a chestroute.com. Si ChestRoute cambia los nombres de sus módulos o bloquea las solicitudes del servidor, el mapa mostrará un error; los contadores y la sincronización seguirán funcionando.

INSTALACIÓN
-----------
1. Descomprime el ZIP.
2. En tu repositorio de GitHub Pages reemplaza y sube juntos:
   - index.html
   - style.css
   - app.js
   - map.js
3. En la carpeta del servidor de tu PC reemplaza server.py.
4. Reinicia el servidor Python después de reemplazar server.py para que las nuevas cabeceras CORS entren en vigor.
5. NO borres squad_data.json. El servidor conserva los contadores y migra Jaime a Santiago.
6. Ejecuta INICIAR.bat de nuevo.
7. Reinicia Cloudflare Tunnel si lo habías cerrado.
8. Usa la URL actual del túnel en cada dispositivo y vuelve a entrar a la sala.

JUGADORES
---------
Joshua · Julieth · Santiago · Ariel

FUNCIONES QUE SE CONSERVAN
--------------------------
- Contadores personales +1 / -1.
- Total de cofres por partida y acumulado.
- Cronómetro de 10 minutos.
- Votación de los cuatro jugadores para iniciar la siguiente partida.
- Alarma de sonido/vibración del navegador.
- Objetivos de 137.500 y 13.750 cofres.
- Persistencia de datos en squad_data.json.

NOTAS
-----
- Los puntos de aparición son posibilidades, no garantías de que el cofre aparezca en todas las partidas.
- El avance de la ruta se marca manualmente con los botones de la aplicación; no detecta automáticamente cofres abiertos dentro de Fortnite.
- El mapa usa Leaflet como biblioteca cartográfica. Los mosaicos y los datos siguen alojados en ChestRoute, pero se descargan a través del proxy del servidor de la escuadra.
