FORTNITE TREASURE SQUAD • INICIO RÁPIDO

1) SERVIDOR EN TU COMPUTADOR
- Descomprime esta carpeta.
- Instala Python 3.10+ si no lo tienes (marca "Add Python to PATH").
- Doble clic en INICIAR.bat. La primera vez instala Flask y Flask-SocketIO.
- Permite Python en el Firewall de Windows para redes privadas.
- No cierres la ventana mientras juegan. La base se guarda en squad_data.json.

2) ENCONTRAR IP DEL PC (MISMA WI-FI)
- En PowerShell ejecuta: ipconfig
- Busca "Dirección IPv4" del adaptador Wi-Fi, por ejemplo 192.168.1.25.
- En la página de GitHub Pages, al seleccionar jugador, escribe:
  http://192.168.1.25:5000
  (reemplaza con TU IP real)
- Los cuatro celulares deben estar conectados a la misma Wi-Fi y abrir la misma web.

3) PUBLICAR LA INTERFAZ EN GITHUB
Sube index.html, style.css y app.js a tu repositorio GitHub Pages.
El servidor Python y squad_data.json NO se suben a GitHub: permanecen en tu PC.
La página utiliza Socket.IO desde CDN.

4) JUGAR DESDE OTRA RED (amigos lejos)
La IP 192.168.x.x solo funciona dentro de tu Wi-Fi. Para internet:
- Instala Cloudflare Tunnel (cloudflared) en tu PC y abre un túnel hacia localhost:5000.
- Usa la URL HTTPS/WSS que te entregue el túnel como servidor en la web.
- Mantén el PC encendido y el túnel activo durante la sesión.
No publiques tu IP doméstica ni abras el puerto 5000 directamente al internet.

5) TU MAPA PERSONALIZADO
Guarda la imagen del mapa Fortnite con ubicaciones de cofres como:
treasure-map.png
en la misma carpeta que index.html y súbela al repositorio. PNG/JPG recomendado.
No se encontró un archivo del mapa adjunto en esta conversación, por eso viene el espacio de mapa preparado.

FUNCIONAMIENTO
- Elegir Joshua, Julieth, Jaime o Ariel.
- +1/-1 modifica el contador personal, sincronizado en todos.
- Cronómetro de 10 minutos.
- Siguiente partida: todos los cuatro jugadores deben tocarlo; al completar los cuatro, se reinicia el contador de partida y comienza un cronómetro nuevo.
- La alarma usa sonido y vibración del navegador. El navegador requiere que el usuario haya interactuado y permitido vibración/sonido; algunos teléfonos bloquean sonido de fondo.
- Progreso del squad contra 137.500 y 13.750 cofres.
- Datos persistentes en squad_data.json.
