'use strict';
window.FFBZones = (() => {
    const threshold = FFBConfig.localZoom, langs = window.FFB.langs, empty = () => ({ type: 'FeatureCollection', features: [] });
    const zooms = FFBConfig.territoryZooms;
    const levelAtZoom = zoom => zoom >= zooms[3] ? 4 : zoom >= zooms[2] ? 3 : zoom >= zooms[1] ? 2 : 1;
    const start = { center: FFBConfig.regionalCenter, zoom: FFBConfig.regionalZoom };
    function openView(map) { const size = map.getSize(); const zoom = (size.x < 650 || size.y < 440) ? FFBConfig.compactZoom : start.zoom; map.setView(start.center, zoom); }
    function splitName(value) { const [title, ...rest] = String(value || '').trim().split(/\s+\/\s+/); return [title.replace(/^FFB\s*[—–-]\s*/i, 'FFB ').trim(), rest.join(' / ').trim()]; }
    function validate(data) {
        if (data?.type !== 'FeatureCollection' || !Array.isArray(data.features))
            throw Error('FeatureCollection');
        const ids = new Set();
        return { type: 'FeatureCollection', features: data.features.map(f => {
                const p = f?.properties, r = f?.geometry?.coordinates?.[0];
                if (f?.type !== 'Feature' || f.geometry?.type !== 'Polygon' || f.geometry.coordinates.length !== 1 || !Array.isArray(r) || r.length < 4 || !p || typeof p.id !== 'string' || !p.id || ids.has(p.id))
                    throw Error('Invalid polygon');
                ids.add(p.id);
                const level = p.level === undefined ? 2 : p.level;
                if (!Number.isInteger(level) || level < 1 || level > 3) throw Error('Invalid territory level');
                if (!r.every(FFBData.coordsOK) || r[0][0] !== r.at(-1)[0] || r[0][1] !== r.at(-1)[1] || new Set(r.slice(0, -1).map(c => c.join(','))).size < 3)
                    throw Error('Invalid coordinates');
                const area = r.slice(0, -1).reduce((s, c, i) => s + c[0] * r[i + 1][1] - r[i + 1][0] * c[1], 0);
                if (Math.abs(area) < 1e-12)
                    throw Error('Zero area');
                const name = {}, subtitle = {};
                for (const l of langs) {
                    const [title, sub] = splitName(p.name?.[l]);
                    name[l] = title;
                    subtitle[l] = String(p.subtitle?.[l] ?? sub).trim();
                    if (l === 'uk' && /^табір(?:\s|$)/iu.test(subtitle[l]))
                        subtitle[l] = 'Т' + subtitle[l].slice(1);
                }
                if (!name.uk && !name.de && !name.en)
                    throw Error('Missing name');
                return { type: 'Feature', properties: { id: p.id, level, name, subtitle, color: FFBData.colorOK(p.color) ? p.color : '#315B91', opacity: Number.isFinite(p.opacity) ? Math.max(.05, Math.min(.6, p.opacity)) : .23 }, geometry: { type: 'Polygon', coordinates: [r.map(c => [...c])] } };
            }) };
    }
    // Geographic hierarchy: missing parents are allowed; never invent their boundaries.
    function containsPoint(ring, lon, lat) {
        let inside = false;
        for (let i=0,j=ring.length-2;i<ring.length-1;j=i++) {
            const [ax,ay]=ring[j], [bx,by]=ring[i];
            const cross=(lon-ax)*(by-ay)-(lat-ay)*(bx-ax);
            if (Math.abs(cross)<=1e-12 && lon>=Math.min(ax,bx)-1e-9 && lon<=Math.max(ax,bx)+1e-9 && lat>=Math.min(ay,by)-1e-9 && lat<=Math.max(ay,by)+1e-9) return true;
            if ((ay>lat)!==(by>lat) && lon<(bx-ax)*(lat-ay)/(by-ay)+ax) inside=!inside;
        }
        return inside;
    }
    const cross = (a,b) => a[0]*b[1]-a[1]*b[0];
    const sub = (a,b) => [a[0]-b[0],a[1]-b[1]];
    function containsRing(outer, inner) {
        if (!inner.every(p=>containsPoint(outer,p[0],p[1]))) return false;
        for (let i=0;i<inner.length-1;i++) {
            const a=inner[i], r=sub(inner[i+1],a), cuts=[0,1];
            for (let j=0;j<outer.length-1;j++) {
                const b=outer[j], s=sub(outer[j+1],b), delta=sub(b,a), den=cross(r,s);
                if (Math.abs(den)<1e-15) continue;
                const t=cross(delta,s)/den,u=cross(delta,r)/den;
                if(t>0&&t<1&&u>=0&&u<=1) cuts.push(t);
            }
            cuts.sort((a,b)=>a-b);
            for(let k=1;k<cuts.length;k++){
                const t=(cuts[k-1]+cuts[k])/2;
                if(!containsPoint(outer,a[0]+r[0]*t,a[1]+r[1]*t)) return false;
            }
        }
        return true;
    }
    // For small local polygons, the common lon/lat projection cancels in the area ratio.
    // Integrate the exact planar intersection of simple rings with a vertical sweep.
    // Vertex x coordinates and edge intersections split the sweep into slabs;
    // between them, the overlap length is linear, so its midpoint gives the slab area.
    function coverageRatio(outer, inner) {
        const edges = ring => ring.slice(0,-1).map((a,i)=>[a,ring[i+1]]);
        const xs = ring => ring.map(p=>p[0]);
        const xmin=Math.max(Math.min(...xs(outer)),Math.min(...xs(inner)));
        const xmax=Math.min(Math.max(...xs(outer)),Math.max(...xs(inner)));
        if(xmax<=xmin) return 0;
        if(containsRing(outer,inner)) return 1;
        const origin=inner[0], child=inner.slice(0,-1).reduce((area,p,i)=>area+cross(sub(p,origin),sub(inner[i+1],origin)),0);
        const area=Math.abs(child)/2;
        if(!area) return 0;
        const aEdges=edges(outer), bEdges=edges(inner);
        const cuts=[xmin,xmax,...xs(outer).filter(x=>x>xmin&&x<xmax),...xs(inner).filter(x=>x>xmin&&x<xmax)];
        for(const [a,b] of aEdges) for(const [c,d] of bEdges) {
            const r=sub(b,a), s=sub(d,c), den=cross(r,s);
            if(!den) continue;
            const delta=sub(c,a), t=cross(delta,s)/den,u=cross(delta,r)/den;
            if(t>0&&t<1&&u>0&&u<1) {
                const x=a[0]+t*r[0];
                if(x>xmin&&x<xmax) cuts.push(x);
            }
        }
        cuts.sort((a,b)=>a-b);
        const intervals=(es,x)=>{
            const ys=[];
            for(const [a,b] of es) if((a[0]<x&&x<b[0])||(b[0]<x&&x<a[0])) ys.push(a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]));
            ys.sort((a,b)=>a-b);
            const out=[];
            for(let i=0;i+1<ys.length;i+=2) out.push([ys[i],ys[i+1]]);
            return out;
        };
        let overlap=0;
        for(let i=1;i<cuts.length;i++){
            const width=cuts[i]-cuts[i-1];
            if(width<=1e-13) continue;
            const x=cuts[i-1]+width/2, a=intervals(aEdges,x), b=intervals(bEdges,x);
            let j=0,k=0,length=0;
            while(j<a.length&&k<b.length){
                length+=Math.max(0,Math.min(a[j][1],b[k][1])-Math.max(a[j][0],b[k][0]));
                if(a[j][1]<b[k][1]) j++; else k++;
            }
            overlap+=width*length;
        }
        return Math.max(0,Math.min(1,overlap/area));
    }
    const parentCovers=(outer,inner)=>coverageRatio(outer,inner)+1e-10>=FFBConfig.territoryCoverage;
    function hierarchy(data, places=[]) {
        const features=data.features, ring=f=>f.geometry.coordinates[0];
        const parents=new Map(features.map(f=>[f.properties.id,features.filter(p=>p.properties.level<f.properties.level&&parentCovers(ring(p),ring(f))).map(p=>p.properties.level)]));
        const pointParents=new Map(places.map(p=>[p.id,features.filter(f=>containsPoint(ring(f),p.lon,p.lat)).map(f=>f.properties.level)]));
        const hiddenBy=(levels,level)=>levels.some(parent=>parent>=level);
        const zoneVisible=(f,level)=>level<=f.properties.level&&!hiddenBy(parents.get(f.properties.id)||[],level);
        const pointVisible=(p,level)=>!hiddenBy(pointParents.get(typeof p==='string'?p:p.id)||[],level);
        const pointZoom=p=>{const levels=pointParents.get(typeof p==='string'?p:p.id)||[];return levels.length?zooms[Math.max(...levels)]:zooms[0];};
        return {zoneVisible,pointVisible,pointZoom};
    }
    async function load() { return validate(await FFBData.getJSON('./data/zones.geojson')); }
    function name(f, l = 'uk') { return f.properties.name[l] || f.properties.name.uk || f.properties.name.de || f.properties.name.en; }
    function subtitle(f, l = 'uk') { return f.properties.subtitle?.[l] || ''; }
    function artworkFor(f) {
        const assets=FFBConfig.territoryArtwork;
        return f.properties.level === 1 && assets && Object.hasOwn(assets,f.properties.id) ? assets[f.properties.id] : '';
    }
    function label(f, l = 'uk', activate = null) {
        const box = document.createElement('span');
        box.className = 'zone-label-content zone-level-' + f.properties.level;
        // The public city marker is a single illustration and official place name.
        // Editors continue to use normal text labels and visible editable polygons.
        if (f.properties.level === 1 && activate) {
            const button = document.createElement('button');
            button.className = 'zone-city-button';
            button.type = 'button';
            button.setAttribute('aria-label', name(f,l));
            button.title = name(f,l);
            button.addEventListener('click', event=>{event.preventDefault();event.stopPropagation();activate();});
            button.addEventListener('dblclick', event=>event.stopPropagation());
            const path = artworkFor(f);
            if (path) {
                const img = document.createElement('img');
                img.className = 'zone-city-art';
                img.alt = '';
                img.width = img.height = 80;
                img.decoding = 'async';
                img.draggable = false;
                img.addEventListener('error',()=>img.remove());
                img.src = (typeof location !== 'undefined' && location.pathname.startsWith('/studio/') ? '/' : './') + path;
                button.append(img);
            }
            const title = document.createElement('span');
            title.className = 'zone-city-name';
            title.textContent = name(f,'de');
            button.append(title);
            box.append(button);
            return box;
        }
        const caption = document.createElement('span');
        caption.className = 'zone-caption';
        const title = document.createElement('span');
        title.className = 'zone-title';
        title.textContent = name(f,l);
        caption.append(title);
        const sub = subtitle(f,l);
        if (sub) {
            const el = document.createElement('span');
            el.className = 'zone-subtitle';
            el.textContent = sub;
            caption.append(el);
        }
        box.append(caption);
        return box;
    }
    function latlngs(f) { return f.geometry.coordinates[0].slice(0, -1).map(([lon, lat]) => [lat, lon]); }
    function style(f) { return { color: f.properties.color, weight: 2, fillColor: f.properties.color, fillOpacity: f.properties.opacity, bubblingMouseEvents: false }; }
    // Smaller city artwork at the widest view, interpolated for pinch/fly zoom.
    function cityArtScale(zoom) {
        const scales=FFBConfig.cityArtScales;
        const index=Math.max(0,Math.min(scales.length-1,zoom-zooms[0]));
        const lo=Math.floor(index),hi=Math.min(lo+1,scales.length-1);
        return scales[lo]+(scales[hi]-scales[lo])*(index-lo);
    }
    function updateCityArtScale(map,zoom=map.getZoom()) {
        map.getContainer().style.setProperty('--city-art-scale',String(cityArtScale(zoom)));
    }
    function cityIcon(f, l, activate) {
        return L.divIcon({
            className:'zone-city-marker',
            html:label(f,l,activate),
            iconSize:[180,86],
            iconAnchor:[90,43]
        });
    }
    // Hide fading tooltips immediately before a layer leaves its display level.
    // Leaflet may keep the tooltip's DOM element for a 200ms fade-out.
    function removeHiddenLayers(entries) {
        for (const [group,layer,visible] of entries) {
            if (visible || !group.hasLayer(layer)) continue;
            const tooltip=layer.getTooltip?.()?.getElement();
            if (tooltip) tooltip.style.visibility='hidden';
            group.removeLayer(layer);
        }
    }
    function syncVisibleLayers(entries) {
        removeHiddenLayers(entries);
        for (const [group,layer,visible] of entries) {
            if (visible && !group.hasLayer(layer)) group.addLayer(layer);
        }
    }
    // City markers are always shown while their hierarchy level is visible.
    // Other territories retain the original text-label collision rules.
    function declutter(map, group) {
        let frame = 0;
        const run = () => {
            frame = 0;
            const occupied = [];
            const layers = [];
            const overlaps = (r,q) => r.left < q.right + 4 && r.right + 4 > q.left && r.top < q.bottom + 4 && r.bottom + 4 > q.top;
            const viewport = map.getContainer().getBoundingClientRect();
            const onScreen = r => !(r.right < viewport.left || r.left > viewport.right || r.bottom < viewport.top || r.top > viewport.bottom);
            group.eachLayer(p => {
                const marker=p.getElement?.();
                if (marker?.classList.contains('zone-city-marker')) {
                    const r=(marker.querySelector('.zone-city-button') || marker).getBoundingClientRect();
                    if(onScreen(r)) occupied.push(r);
                    return;
                }
                const tip = p.getTooltip?.(), el = tip?.getElement();
                if (!el) return;
                el.style.visibility = 'hidden';
                tip.update();
                layers.push([p,el]);
            });
            layers.sort((a,b) => {
                const size=p=>{const bounds=p.getBounds(),ne=map.latLngToContainerPoint(bounds.getNorthEast()),sw=map.latLngToContainerPoint(bounds.getSouthWest());return Math.abs((ne.x-sw.x)*(ne.y-sw.y));};
                return size(b[0])-size(a[0]);
            });
            for (const [p,el] of layers) {
                const r=el.getBoundingClientRect();
                const b=p.getBounds(), ne=map.latLngToContainerPoint(b.getNorthEast()), sw=map.latLngToContainerPoint(b.getSouthWest());
                const fits=map.getZoom()>=13 || (r.width<=Math.abs(ne.x-sw.x)+8 && r.height<=Math.abs(ne.y-sw.y)+8);
                if(fits && onScreen(r) && !occupied.some(q=>overlaps(r,q))) {
                    el.style.visibility='visible';
                    occupied.push(r);
                }
            }
        };
        const refresh = () => {
            if (frame)
                cancelAnimationFrame(frame);
            frame = requestAnimationFrame(run);
        };
        map.on('zoomend moveend resize layeradd', refresh);
        group.on('layeradd layerremove', refresh);
        refresh();
        return refresh;
    }
    return { threshold, zooms, levelAtZoom, hierarchy, containsPoint, containsRing, coverageRatio, parentCovers, langs, empty, validate, load, name, subtitle, artworkFor, label, latlngs, style, cityIcon, cityArtScale, updateCityArtScale, removeHiddenLayers, syncVisibleLayers, openView, declutter };
})();
