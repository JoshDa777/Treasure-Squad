/* Treasure Squad native map engine.
 * Recreates the map and route presentation using Leaflet and the public static
 * ChestRoute v43.10 data modules identified in its delivered browser bundle.
 * The ChestRoute application bundle itself is not embedded or executed here.
 */
(() => {
  'use strict';
  const PATCH = '43.10';
  const serverBase = () => (document.getElementById('serverUrl')?.value || '').trim().replace(/\/$/, '');
  const proxyBase = () => serverBase() ? `${serverBase()}/proxy` : '';
  const FILES = {
    chests: 'chests-Do83gf4R.js',
    tiles: 'tiles-D2DWDItq.js',
    meta: 'meta-Ag38Y316.js',
    party: {
      1: 'party-1-qQKz3dUr.js',
      2: 'party-2-B6I4JC2V.js',
      3: 'party-3-DXqsXpLo.js',
      4: 'party-4-DvP3b2R8.js'
    }
  };
  const $ = id => document.getElementById(id);
  const COLORS = ['#ffc53d', '#4fd1a1', '#65a9ff', '#ff7894', '#c49aff', '#f39b54'];
  let map, chestLayers = {}, routeLayer, poiLayer, chestData = [], tileManifest = null;
  let partyRoutes = {1:null,2:null,3:null,4:null};
  let currentParty = 4, selectedRouteId = null, sharedProgress = 0, initialized = false;
  let lastRouteList = [];

  const status = (message, count) => {
    if ($('mapStatus')) $('mapStatus').textContent = message;
    if (count && $('mapDataCount')) $('mapDataCount').textContent = count;
  };
  const loadModule = async file => {
    const base = proxyBase();
    if (!base) throw new Error('Primero conecta con el servidor del escuadrón para cargar el mapa.');
    const mod = await import(`${base}/asset/${file}`);
    return mod.default ?? mod;
  };
  const asRoutes = value => Array.isArray(value?.routes) ? value.routes : [];
  const coords = (x, y) => [Number(y), Number(x)];
  const routeKey = (party, index) => `p${party}-${index}`;
  const parseRouteKey = key => {
    const m = /^p([1-4])-(\d+)$/.exec(String(key || ''));
    return m ? {party:Number(m[1]), index:Number(m[2])} : null;
  };

  function initMap() {
    if (map || !window.L) return;
    const crs = L.extend({}, L.CRS.Simple, {
      transformation: new L.Transformation(1 / 8, 0, 1 / 8, 0)
    });
    map = L.map('squadMap', {
      crs, minZoom:0, maxZoom:7, zoomSnap:0, zoomDelta:0.5,
      wheelPxPerZoomLevel:38, attributionControl:false,
      maxBounds:L.latLngBounds([[0,0],[2048,2048]]).pad(0.08),
      maxBoundsViscosity:0.8
    });
    map.fitBounds([[0,0],[2048,2048]]);
    L.control.zoom({position:'topright'}).addTo(map);
    chestLayers = {normal:L.layerGroup().addTo(map),rare:L.layerGroup().addTo(map),buried:L.layerGroup().addTo(map)};
    routeLayer = L.layerGroup().addTo(map);
    poiLayer = L.layerGroup().addTo(map);
  }

  function installTiles() {
    if (!tileManifest || !map) throw new Error('No se encontró el manifiesto de mosaicos.');
    const ext = tileManifest.ext;
    const base = proxyBase();
    if (!base) throw new Error('No se encontró la dirección del servidor para cargar el mapa.');
    const url = `${base}/tile/{z}/{x}/{y}.${ext}`;
    const nativeZoom = Number(tileManifest.maxNativeZoom ?? 0);
    L.tileLayer(url, {
      minZoom:0,
      maxZoom:7,
      // ChestRoute reports maxNativeZoom: 0. Preserve zero: using `|| 5`
      // incorrectly makes Leaflet request nonexistent higher-resolution tiles.
      maxNativeZoom:nativeZoom,
      tileSize:Number(tileManifest.tileSize ?? 256),
      bounds:[[0,0],[2048,2048]], noWrap:true,
      updateWhenZooming:false, keepBuffer:3
    }).addTo(map);
  }

  function chestKind(chest) {
    const t = String(chest.type || 'normal').toLowerCase();
    if (t === 'buried') return 'buried';
    if (t === 'rare' || t === 'locked') return 'rare';
    return 'normal';
  }

  function drawChests() {
    Object.values(chestLayers).forEach(layer=>layer.clearLayers());
    const counts = {normal:0,rare:0,buried:0};
    for (const chest of chestData) {
      if (!Number.isFinite(Number(chest.x)) || !Number.isFinite(Number(chest.y))) continue;
      const kind = chestKind(chest);
      counts[kind]++;
      const color = kind === 'rare' ? '#a78bfa' : kind === 'buried' ? '#f59e0b' : '#f3ead2';
      const marker = L.circleMarker(coords(chest.x,chest.y), {
        radius:3.1, color:'#101820', weight:1,
        fillColor:color, fillOpacity:0.95, interactive:true
      });
      const label = kind === 'rare' ? 'Cofre raro / cerrado' : kind === 'buried' ? 'Tesoro enterrado' : 'Cofre normal';
      marker._chestKind = kind;
      marker.bindTooltip(`${label}<br><small>ID: ${String(chest.id)}</small>`);
      marker.addTo(chestLayers[kind]);
    }
    $('normalCount').textContent = counts.normal.toLocaleString('es-CO');
    $('rareCount').textContent = counts.rare.toLocaleString('es-CO');
    $('buriedCount').textContent = counts.buried.toLocaleString('es-CO');
    $('totalChestCount').textContent = chestData.length.toLocaleString('es-CO');
    status('Mapa de cofres cargado. Los puntos son posibles apariciones.',
      `${counts.normal.toLocaleString('es-CO')} normales · ${counts.rare.toLocaleString('es-CO')} raros · ${counts.buried.toLocaleString('es-CO')} enterrados`);
    applyChestFilters();
    applyFilters();
  }

  function applyChestFilters() {
    if (!map) return;
    const allowed = {normal:!!$('showNormal')?.checked,rare:!!$('showRare')?.checked,buried:!!$('showBuried')?.checked};
    Object.entries(chestLayers).forEach(([kind,layer])=>{
      if (allowed[kind] && !map.hasLayer(layer)) map.addLayer(layer);
      if (!allowed[kind] && map.hasLayer(layer)) map.removeLayer(layer);
    });
  }

  function getRouteData(party, index) {
    const routes = partyRoutes[party]?.routes || [];
    return routes[index] || null;
  }

  function routePoints(route) {
    if (!route || !route.drop || !Array.isArray(route.chestIds)) return [];
    const byId = new Map(chestData.map(c => [String(c.id),c]));
    const stops = route.chestIds.map(id => byId.get(String(id))).filter(Boolean);
    return [route.drop, ...stops];
  }

  function addRoute(route, party, index, focused) {
    const points = routePoints(route);
    if (points.length < 2) return;
    const color = route.color && /^#[0-9a-f]{3,8}$/i.test(route.color) ? route.color : COLORS[index % COLORS.length];
    const latlngs = points.map(p => coords(p.x,p.y));
    if (Array.isArray(route.polygon) && route.polygon.length > 2) {
      L.polygon(route.polygon.map(p => coords(p[0],p[1])), {
        color, weight:1, dashArray:'5 6', opacity:focused?0.5:0.18,
        fillOpacity:focused?0.045:0.012, interactive:false
      }).addTo(routeLayer);
    }
    L.polyline(latlngs, {
      color:focused ? color : '#8c9aa8',
      weight:focused ? 4.5 : 2.2,
      opacity:focused ? 0.98 : 0.32,
      lineCap:'round', lineJoin:'round'
    }).addTo(routeLayer);

    if (focused) {
      const stopCount = points.length - 1;
      const completed = Math.max(0, Math.min(stopCount, sharedProgress));
      for (let n=1; n<points.length; n++) {
        const visited = n <= completed;
        const isCurrent = n === completed + 1;
        const icon = L.divIcon({
          className:'route-stop-marker',
          html:`<span class="route-stop ${visited?'visited':''} ${isCurrent?'current':''}" style="--route-color:${color}">${n}</span>`,
          iconSize:[25,25], iconAnchor:[12.5,12.5]
        });
        L.marker(latlngs[n],{icon,keyboard:false}).addTo(routeLayer);
      }
      const flag = L.divIcon({className:'route-drop-marker',html:'<span>✦</span>',iconSize:[28,28],iconAnchor:[14,14]});
      const drop = L.marker(latlngs[0],{icon:flag,keyboard:false}).addTo(routeLayer);
      drop.bindTooltip(`Descenso: ${route.dropPoi || 'punto de inicio'} · ${route.heading || ''}`);
    }
  }

  function drawRoutes() {
    if (!routeLayer) return;
    routeLayer.clearLayers();
    const routes = asRoutes(partyRoutes[currentParty]);
    const selected = parseRouteKey(selectedRouteId);
    routes.forEach((route,index) => {
      const focused = selected && selected.party === currentParty && selected.index === index;
      addRoute(route,currentParty,index,!!focused);
    });
    applyFilters();
  }

  function applyFilters() {
    if (!map) return;
    const show = $('showRoutes')?.checked;
    if (show && !map.hasLayer(routeLayer)) map.addLayer(routeLayer);
    if (!show && map.hasLayer(routeLayer)) map.removeLayer(routeLayer);
  }

  async function loadParty(party) {
    if (partyRoutes[party]) return partyRoutes[party];
    const module = await loadModule(FILES.party[party]);
    if (!Array.isArray(module?.routes)) throw new Error(`El módulo de rutas para ${party} jugadores no contiene routes[].`);
    partyRoutes[party] = module;
    return module;
  }

  function publishRoutes() {
    const routes = asRoutes(partyRoutes[currentParty]);
    lastRouteList = routes;
    window.dispatchEvent(new CustomEvent('treasuremap:routes', {
      detail:{party:currentParty,routes}
    }));
    drawRoutes();
  }

  async function changeParty(value) {
    const party = Math.max(1,Math.min(4,Number(value)||4));
    currentParty = party;
    status(`Cargando recorridos para ${party} jugador(es)…`);
    try {
      await loadParty(party);
      publishRoutes();
      status(`Rutas de ${party} jugador(es) cargadas.`);
    } catch (error) {
      status(`No se pudieron cargar las rutas: ${error.message}`);
      window.dispatchEvent(new CustomEvent('treasuremap:error',{detail:{message:error.message}}));
    }
  }

  window.TreasureMap = {
    async init() {
      if (initialized) return;
      initialized = true;
      initMap();
      $('mapPartySize')?.addEventListener('change',e=>changeParty(e.target.value));
      ['showNormal','showRare','showBuried'].forEach(id => $(id)?.addEventListener('change',applyChestFilters));
      $('showRoutes')?.addEventListener('change',applyFilters);
      try {
        status('Cargando los datos públicos v43.10…');
        const [chests,tiles,meta] = await Promise.all([
          loadModule(FILES.chests), loadModule(FILES.tiles), loadModule(FILES.meta)
        ]);
        if (!Array.isArray(chests)) throw new Error('El módulo de cofres no contiene una lista.');
        chestData = chests;
        tileManifest = tiles;
        installTiles();
        drawChests();
        await changeParty(Number($('mapPartySize')?.value || 4));
        $('mapLoading')?.classList.add('hidden');
        return {chests:chestData.length,meta};
      } catch (error) {
        console.error('Treasure map load error:',error);
        status(`Error al cargar los datos: ${error.message}`);
        if ($('mapLoading')) {
          $('mapLoading').querySelector('b').textContent = 'No se pudo cargar el mapa';
          $('mapLoading').querySelector('small').textContent = `${error.message}. Comprueba la conexión y vuelve a cargar.`;
        }
        throw error;
      }
    },
    setSelected(routeId, progress=0, party=null) {
      selectedRouteId = routeId || null;
      sharedProgress = Math.max(0,Number(progress)||0);
      const parsed = parseRouteKey(selectedRouteId);
      if (parsed && parsed.party !== currentParty) {
        currentParty = parsed.party;
        if ($('mapPartySize')) $('mapPartySize').value = String(currentParty);
        loadParty(currentParty).then(publishRoutes).catch(console.error);
      } else drawRoutes();
    },
    getRoutes() { return lastRouteList; },
    getChestCount() { return chestData.length; }
  };
})();
