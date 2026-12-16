/* FFBMap navigation arrows — shared rendering and public display. */
(() => {
    'use strict';
    const context = window.FFBMapContext;
    if (!context || typeof L === 'undefined') return;
    const m = context.map, el = window.FFB.el;
    const ll = c => L.latLng(c[1], c[0]);
    const currentLang = () => context.getLang();
    const label = f => f.properties.name[currentLang()] || f.properties.name.uk || f.properties.name.de || f.properties.name.en;
    const svgNS = 'http://www.w3.org/2000/svg';
    function graphic(f) {
        const [a, b] = f.geometry.coordinates.map(ll), v = m.project(b).subtract(m.project(a));
        const magnitude = Math.hypot(v.x, v.y);
        if (!magnitude)
            return null;
        // Geographical direction, limited screen length to keep local signs compact.
        const len = Math.max(30, Math.min(96, magnitude)), dx = v.x / magnitude, dy = v.y / magnitude;
        const tip = [dx * len, dy * len], base = [dx * (len - 10), dy * (len - 10)], n = [-dy, dx];
        const body = el('div', null, 'ffb-arrow-body'), svg = document.createElementNS(svgNS, 'svg');
        svg.setAttribute('class', 'ffb-arrow-svg');
        svg.setAttribute('width', '1');
        svg.setAttribute('height', '1');
        svg.setAttribute('aria-hidden', 'true');
        const color = f.properties.color;
        const d = `M0 0 L${base[0]} ${base[1]}`;
        for (const [stroke, width] of [['#fff', 8], [color, 4]]) {
            const path = document.createElementNS(svgNS, 'path');
            path.setAttribute('d', d);
            path.setAttribute('stroke', stroke);
            path.setAttribute('stroke-width', width);
            path.setAttribute('stroke-linecap', 'round');
            svg.append(path);
        }
        const head = document.createElementNS(svgNS, 'polygon');
        head.setAttribute('points', `${tip[0]},${tip[1]} ${base[0] + n[0] * 6},${base[1] + n[1] * 6} ${base[0] - n[0] * 6},${base[1] - n[1] * 6}`);
        head.setAttribute('fill', color);
        head.setAttribute('stroke', '#fff');
        head.setAttribute('stroke-width', '1.2');
        head.setAttribute('stroke-linejoin', 'round');
        svg.append(head);
        body.append(svg);
        const caption = el('span', label(f), 'ffb-arrow-label');
        caption.style.color = color;
        // Text stays horizontal and away from the shaft; never rotate letters.
        const side = dy === 0 ? 1 : Math.sign(-dy);
        const nx = -dy * side;
        if (Math.abs(dy) > .72) {
            caption.style.left = `${tip[0] / 2 + Math.sign(nx || 1) * 13}px`;
            caption.style.top = `${tip[1] / 2 - 9}px`;
            caption.style.transform = nx >= 0 ? 'none' : 'translateX(-100%)';
        }
        else {
            caption.style.left = `${tip[0] / 2}px`;
            caption.style.top = `${Math.max(0, tip[1]) + 7}px`;
        }
        body.append(caption);
        return body;
    }
    // The local editor reuses the same rendering function.
    window.FFBArrowGraphic = graphic;
    if (context.editor) return;
    const pane = m.createPane('ffbArrows');
    pane.style.zIndex = '610';
    const arrowLayer = L.layerGroup();
    let data = { type: 'FeatureCollection', features: [] };
    function draw() {
        arrowLayer.clearLayers();
        if (m.getZoom() < FFBConfig.localZoom) {
            if (m.hasLayer(arrowLayer)) m.removeLayer(arrowLayer);
            return;
        }
        if (!m.hasLayer(arrowLayer)) arrowLayer.addTo(m);
        for (const f of data.features) {
            const [lon,lat]=f.geometry.coordinates[0];
            if(context.coordinateVisible&&!context.coordinateVisible(lon,lat)) continue;
            const html = graphic(f);
            if (!html) continue;
            L.marker(ll(f.geometry.coordinates[0]), { pane: 'ffbArrows', icon: L.divIcon({ className: 'ffb-arrow-marker', html, iconSize: [1, 1], iconAnchor: [0, 0] }), interactive: false, keyboard: false, bubblingMouseEvents: false, zIndexOffset: 100 }).addTo(arrowLayer);
        }
    }
    m.on('zoomend ffb:hierarchy', draw);
    new MutationObserver(draw).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    FFBData.getJSON('./data/arrows.geojson').then(FFBData.validateArrows).then(d => { data = d; draw(); }).catch(e => console.warn('FFBMap arrows:', e));
})();
