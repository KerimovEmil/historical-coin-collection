import { geoNaturalEarth1, geoPath, geoGraticule10, type GeoPermissibleObjects } from 'd3-geo';
import { feature } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import worldAtlas from 'world-atlas/countries-110m.json';
import type { ClientSpecimen } from '../lib/taxonomy';

interface CountryFeature {
  type: 'Feature';
  id?: string | number;
  properties: { name?: string };
  geometry: GeoJSON.Geometry;
}

interface PinCluster {
  key: string;
  lat: number;
  lon: number;
  x: number;
  y: number;
  label: string;
  country: string;
  specimens: ClientSpecimen[];
}

const WIDTH = 1000;
const HEIGHT = 520;

const REGION_VIEWS: Record<string, { x: number; y: number; w: number; h: number }> = {
  ALL: { x: 0, y: 0, w: WIDTH, h: HEIGHT },
  Europe: { x: 420, y: 55, w: 230, h: 165 },
  Americas: { x: 110, y: 50, w: 320, h: 410 },
  Asia: { x: 630, y: 95, w: 290, h: 240 },
  'Middle East & Caucasus': { x: 525, y: 120, w: 185, h: 145 },
  Africa: { x: 425, y: 190, w: 230, h: 255 },
  Oceania: { x: 740, y: 270, w: 230, h: 200 },
};

export function initAtlasMap(specimens: ClientSpecimen[], catalogueBaseHref: string) {
  const svg = document.getElementById('atlas-svg') as SVGSVGElement | null;
  const tooltip = document.getElementById('atlas-tooltip');
  const drawerHeader = document.getElementById('atlas-drawer-header');
  const drawerSub = document.getElementById('atlas-drawer-sub');
  const drawerBody = document.getElementById('atlas-drawer-body');
  const drawerBackBtn = document.getElementById('atlas-drawer-back');
  const statsSummary = document.getElementById('atlas-stats-summary');

  const typeSelect = document.getElementById('atlas-filter-type') as HTMLSelectElement | null;
  const metalSelect = document.getElementById('atlas-filter-metal') as HTMLSelectElement | null;
  const eraSelect = document.getElementById('atlas-filter-era') as HTMLSelectElement | null;
  const regionBtns = Array.from(document.querySelectorAll<HTMLButtonElement>('.atlas-region-btn'));
  const zoomInBtn = document.getElementById('atlas-zoom-in');
  const zoomOutBtn = document.getElementById('atlas-zoom-out');
  const zoomResetBtn = document.getElementById('atlas-zoom-reset');

  if (!svg) return;

  const projection = geoNaturalEarth1().fitExtent(
    [
      [18, 18],
      [WIDTH - 18, HEIGHT - 18],
    ],
    { type: 'Sphere' }
  );
  const pathGen = geoPath(projection);

  const topo = worldAtlas as unknown as Topology<{ countries: GeometryCollection<{ name?: string }> }>;
  const countriesGeo = feature(topo, topo.objects.countries) as unknown as {
    type: 'FeatureCollection';
    features: CountryFeature[];
  };

  // SVG layers
  const ns = 'http://www.w3.org/2000/svg';
  const createSvgEl = (tag: string) => document.createElementNS(ns, tag);

  svg.innerHTML = '';

  // Sphere background
  const spherePath = createSvgEl('path');
  spherePath.setAttribute('d', pathGen({ type: 'Sphere' }) || '');
  spherePath.setAttribute('class', 'atlas-sphere');
  svg.appendChild(spherePath);

  // Graticule
  const gratPath = createSvgEl('path');
  gratPath.setAttribute('d', pathGen(geoGraticule10()) || '');
  gratPath.setAttribute('class', 'atlas-graticule');
  svg.appendChild(gratPath);

  const countriesLayer = createSvgEl('g');
  countriesLayer.setAttribute('id', 'atlas-countries-layer');
  svg.appendChild(countriesLayer);

  const pinsLayer = createSvgEl('g');
  pinsLayer.setAttribute('id', 'atlas-pins-layer');
  svg.appendChild(pinsLayer);

  // Build country path elements once + name-to-ISO fallback for newly added countries
  const normalizeMapName = (raw: string) =>
    raw
      .trim()
      .toLowerCase()
      .replace(/^the\s+/, '')
      .replace(/[^a-z0-9]+/g, ' ')
      .trim();

  const countryPaths = new Map<string, { el: SVGPathElement; name: string }>();
  const nameToIso = new Map<string, string>();
  for (const feat of countriesGeo.features) {
    const isoId = String(feat.id ?? '').padStart(3, '0');
    // Skip Antarctica (010) for cleaner editorial framing
    if (isoId === '010') continue;
    const d = pathGen(feat as unknown as GeoPermissibleObjects);
    if (!d) continue;
    const pathEl = createSvgEl('path') as SVGPathElement;
    pathEl.setAttribute('d', d);
    pathEl.setAttribute('data-iso', isoId);
    pathEl.setAttribute('class', 'atlas-country');
    countriesLayer.appendChild(pathEl);
    const featName = feat.properties?.name || '';
    countryPaths.set(isoId, { el: pathEl, name: featName });
    if (featName) {
      nameToIso.set(normalizeMapName(featName), isoId);
    }
  }

  // Pan & Zoom state
  let vb = { x: 0, y: 0, w: WIDTH, h: HEIGHT };
  const applyViewBox = () => {
    svg.setAttribute('viewBox', `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
  };
  applyViewBox();

  const zoomAt = (factor: number, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2) => {
    const newW = Math.min(WIDTH, Math.max(120, vb.w * factor));
    const newH = (newW / WIDTH) * HEIGHT;
    const rx = (cx - vb.x) / vb.w;
    const ry = (cy - vb.y) / vb.h;
    vb.x = Math.max(-40, Math.min(WIDTH - newW + 40, cx - rx * newW));
    vb.y = Math.max(-40, Math.min(HEIGHT - newH + 40, cy - ry * newH));
    vb.w = newW;
    vb.h = newH;
    applyViewBox();
    updatePinScales();
  };

  let isDragging = false;
  let dragMoved = false;
  let dragStart = { x: 0, y: 0, vbx: 0, vby: 0 };

  svg.addEventListener('pointerdown', (e) => {
    if ((e.target as Element)?.closest('.atlas-pin')) return;
    isDragging = true;
    dragMoved = false;
    dragStart = { x: e.clientX, y: e.clientY, vbx: vb.x, vby: vb.y };
    svg.setPointerCapture(e.pointerId);
  });

  svg.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    const rect = svg.getBoundingClientRect();
    const dx = ((e.clientX - dragStart.x) / rect.width) * vb.w;
    const dy = ((e.clientY - dragStart.y) / rect.height) * vb.h;
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) dragMoved = true;
    vb.x = Math.max(-40, Math.min(WIDTH - vb.w + 40, dragStart.vbx - dx));
    vb.y = Math.max(-40, Math.min(HEIGHT - vb.h + 40, dragStart.vby - dy));
    applyViewBox();
  });

  svg.addEventListener('pointerup', (e) => {
    if (isDragging) {
      isDragging = false;
      svg.releasePointerCapture(e.pointerId);
    }
  });

  svg.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const cx = vb.x + ((e.clientX - rect.left) / rect.width) * vb.w;
      const cy = vb.y + ((e.clientY - rect.top) / rect.height) * vb.h;
      zoomAt(e.deltaY > 0 ? 1.2 : 0.82, cx, cy);
    },
    { passive: false }
  );

  // State
  let activeRegion = 'ALL';
  let selectedCountry: string | null = null;
  let selectedClusterKey: string | null = null;

  const updatePinScales = () => {
    const scale = Math.max(0.32, Math.min(1, vb.w / WIDTH));
    pinsLayer.querySelectorAll<SVGGElement>('.atlas-pin').forEach((g) => {
      const x = g.getAttribute('data-x');
      const y = g.getAttribute('data-y');
      g.setAttribute('transform', `translate(${x}, ${y}) scale(${scale})`);
    });
  };

  const getFilteredSpecimens = (): ClientSpecimen[] => {
    const itemType = typeSelect?.value || '';
    const metal = metalSelect?.value || '';
    const era = eraSelect?.value || '';
    return specimens.filter((s) => {
      if (activeRegion !== 'ALL' && s.macroRegion !== activeRegion) return false;
      if (itemType === 'misc') {
        if (!s.isMisc) return false;
      } else if (itemType && s.itemType !== itemType) {
        return false;
      }
      if (metal && s.metalCategory !== metal) return false;
      if (era === 'pre-1970' && s.year >= 1970) return false;
      if (era === '1970-1989' && (s.year < 1970 || s.year > 1989)) return false;
      if (era === '1990-1999' && (s.year < 1990 || s.year > 1999)) return false;
      if (era === '2000-plus' && s.year < 2000) return false;
      return true;
    });
  };

  const showTooltip = (e: MouseEvent, title: string, subtitle: string) => {
    if (!tooltip) return;
    tooltip.innerHTML = `<div class="font-editorial text-sm leading-tight">${title}</div><div class="font-catalogue text-[10px] opacity-75 mt-0.5">${subtitle}</div>`;
    tooltip.classList.remove('hidden');
    const wrapRect = svg.parentElement?.getBoundingClientRect();
    if (!wrapRect) return;
    const left = Math.min(wrapRect.width - 190, Math.max(12, e.clientX - wrapRect.left + 14));
    const top = Math.max(12, e.clientY - wrapRect.top - 48);
    tooltip.style.left = `${left}px`;
    tooltip.style.top = `${top}px`;
  };

  const hideTooltip = () => {
    tooltip?.classList.add('hidden');
  };

  const renderSpecimenList = (title: string, subtitle: string, items: ClientSpecimen[], countryForCatalogue?: string) => {
    if (!drawerHeader || !drawerSub || !drawerBody) return;
    drawerHeader.textContent = title;
    drawerSub.textContent = subtitle;
    drawerBackBtn?.classList.remove('hidden');

    const sorted = [...items].sort((a, b) => a.year - b.year);
    const catalogueLinkHtml = countryForCatalogue
      ? `<div class="pb-3 mb-3 hairline-b flex items-center justify-between text-[11px] font-catalogue">
           <span class="opacity-70">${sorted.length} SPECIMEN${sorted.length === 1 ? '' : 'S'}</span>
           <a href="${catalogueBaseHref}?country=${encodeURIComponent(countryForCatalogue)}#catalogue" class="hover:opacity-65 underline underline-offset-4">Filter in Catalogue →</a>
         </div>`
      : '';

    drawerBody.innerHTML =
      catalogueLinkHtml +
      `<div class="space-y-2.5">` +
      sorted
        .map(
          (c) => `
        <a href="${c.href}" class="group flex items-center gap-3 p-2.5 hairline-all transition-colors hover:opacity-90" style="background-color: var(--bg);">
          <img
            src="${c.obverse}"
            alt="${c.title.replace(/"/g, '&quot;')}"
            loading="lazy"
            class="w-12 h-12 object-contain shrink-0 ${c.itemType !== 'coin' ? 'rounded-xs' : 'rounded-full'}"
          />
          <div class="min-w-0 flex-1">
            <div class="font-catalogue text-[10px] opacity-65 truncate">${c.yearDisplay} · ${c.historicalEntity}</div>
            <div class="font-editorial text-base leading-snug truncate">${c.title}</div>
            <div class="text-[11px] opacity-70 truncate">${c.denomination} · ${c.metalCategory}</div>
          </div>
          <span class="font-catalogue text-[10px] opacity-60 group-hover:translate-x-0.5 transition-transform shrink-0">[+]</span>
        </a>`
        )
        .join('') +
      `</div>`;
  };

  const renderCountryIndex = (filtered: ClientSpecimen[]) => {
    if (!drawerHeader || !drawerSub || !drawerBody) return;
    drawerBackBtn?.classList.add('hidden');
    drawerHeader.textContent = activeRegion === 'ALL' ? 'World Index' : activeRegion;

    const byCountry = new Map<string, ClientSpecimen[]>();
    for (const s of filtered) {
      const list = byCountry.get(s.country) || [];
      list.push(s);
      byCountry.set(s.country, list);
    }
    const entries = Array.from(byCountry.entries()).sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]));
    drawerSub.textContent = `${entries.length} countries · ${filtered.length} specimens`;

    if (entries.length === 0) {
      drawerBody.innerHTML = `<div class="py-12 text-center font-catalogue text-xs opacity-60">[ NO SPECIMENS MATCH FILTERS ]</div>`;
      return;
    }

    drawerBody.innerHTML =
      `<div class="divide-y" style="border-color: var(--rule);">` +
      entries
        .map(([country, list]) => {
          const years = list.map((i) => i.year);
          const minY = Math.min(...years);
          const maxY = Math.max(...years);
          const span = minY === maxY ? `${minY}` : `${minY}–${maxY}`;
          return `
            <button
              type="button"
              data-select-country="${country.replace(/"/g, '&quot;')}"
              class="atlas-index-row w-full py-2.5 px-1 flex items-center justify-between gap-3 text-left hover:opacity-75 transition-opacity cursor-pointer hairline-b"
            >
              <div class="min-w-0">
                <div class="font-editorial text-lg leading-tight truncate">${country}</div>
                <div class="font-catalogue text-[10px] opacity-60">${span}</div>
              </div>
              <span class="font-catalogue text-xs px-2 py-0.5 hairline-all shrink-0">${String(list.length).padStart(2, '0')}</span>
            </button>`;
        })
        .join('') +
      `</div>`;

    drawerBody.querySelectorAll<HTMLButtonElement>('.atlas-index-row').forEach((btn) => {
      btn.addEventListener('click', () => {
        const c = btn.getAttribute('data-select-country');
        if (c) selectCountry(c);
      });
    });
  };

  const selectCountry = (country: string) => {
    selectedCountry = country;
    selectedClusterKey = null;
    const filtered = getFilteredSpecimens();
    const matches = filtered.filter((s) => s.country === country);
    if (matches.length > 0) {
      const entities = Array.from(new Set(matches.map((m) => m.historicalEntity)));
      renderSpecimenList(country, entities.slice(0, 2).join(' · '), matches, country);
    } else {
      renderCountryIndex(filtered);
    }
    highlightSelection();
  };

  const highlightSelection = () => {
    pinsLayer.querySelectorAll<SVGGElement>('.atlas-pin').forEach((g) => {
      const isSelected =
        (selectedCountry && g.getAttribute('data-country') === selectedCountry) ||
        (selectedClusterKey && g.getAttribute('data-key') === selectedClusterKey);
      g.classList.toggle('is-selected', Boolean(isSelected));
    });
  };

  const render = () => {
    const filtered = getFilteredSpecimens();
    const uniqueCountries = new Set(filtered.map((s) => s.country));
    if (statsSummary) {
      statsSummary.textContent = `${filtered.length} SPECIMENS · ${uniqueCountries.size} COUNTRIES IN VIEW`;
    }

    // Count per ISO numeric code (with automatic name-matching fallback for newly added countries)
    const isoCounts = new Map<string, { count: number; countries: Set<string> }>();
    for (const s of filtered) {
      const resolvedIso = s.isoNumeric || nameToIso.get(normalizeMapName(s.country));
      if (!resolvedIso) continue;
      const entry = isoCounts.get(resolvedIso) || { count: 0, countries: new Set<string>() };
      entry.count += 1;
      entry.countries.add(s.country);
      isoCounts.set(resolvedIso, entry);
    }

    // Update choropleth country fill
    countryPaths.forEach(({ el, name }, isoId) => {
      const info = isoCounts.get(isoId);
      el.classList.toggle('has-specimens', Boolean(info));
      if (info) {
        const intensity = Math.min(1, 0.22 + Math.log1p(info.count) / Math.log1p(15) * 0.65);
        el.style.setProperty('--fill-alpha', `${Math.round(intensity * 100)}%`);
        el.onmouseenter = (e) => {
          const countryNames = Array.from(info.countries).join(', ');
          showTooltip(e, countryNames || name, `${info.count} SPECIMEN${info.count === 1 ? '' : 'S'}`);
        };
        el.onmousemove = (e) => {
          const countryNames = Array.from(info.countries).join(', ');
          showTooltip(e, countryNames || name, `${info.count} SPECIMEN${info.count === 1 ? '' : 'S'}`);
        };
        el.onmouseleave = hideTooltip;
        el.onclick = () => {
          if (dragMoved) return;
          const primaryCountry = Array.from(info.countries)[0];
          if (primaryCountry) selectCountry(primaryCountry);
        };
      } else {
        el.style.removeProperty('--fill-alpha');
        el.onmouseenter = null;
        el.onmousemove = null;
        el.onmouseleave = null;
        el.onclick = null;
      }
    });

    // Cluster coordinate pins (skip Special & Exonumia at [0,0] if any)
    const clusterMap = new Map<string, PinCluster>();
    for (const s of filtered) {
      if (!s.coordinates || s.macroRegion === 'Special & Exonumia') continue;
      const [lat, lon] = s.coordinates;
      const projected = projection([lon, lat]);
      if (!projected) continue;
      const key = `${s.country}:${lat.toFixed(1)},${lon.toFixed(1)}`;
      const existing = clusterMap.get(key);
      if (existing) {
        existing.specimens.push(s);
      } else {
        clusterMap.set(key, {
          key,
          lat,
          lon,
          x: projected[0],
          y: projected[1],
          label: s.country,
          country: s.country,
          specimens: [s],
        });
      }
    }

    pinsLayer.innerHTML = '';
    const clusters = Array.from(clusterMap.values()).sort((a, b) => a.specimens.length - b.specimens.length);

    for (const cl of clusters) {
      const g = createSvgEl('g') as SVGGElement;
      g.setAttribute('class', 'atlas-pin');
      g.setAttribute('data-x', cl.x.toFixed(2));
      g.setAttribute('data-y', cl.y.toFixed(2));
      g.setAttribute('data-country', cl.country);
      g.setAttribute('data-key', cl.key);

      const radius = cl.specimens.length === 1 ? 4.2 : Math.min(11, 5.2 + Math.sqrt(cl.specimens.length) * 1.65);

      const circle = createSvgEl('circle');
      circle.setAttribute('r', radius.toFixed(1));
      circle.setAttribute('class', 'atlas-pin-dot');
      g.appendChild(circle);

      if (cl.specimens.length > 1) {
        const text = createSvgEl('text');
        text.setAttribute('text-anchor', 'middle');
        text.setAttribute('dominant-baseline', 'central');
        text.setAttribute('class', 'atlas-pin-label');
        text.textContent = String(cl.specimens.length);
        g.appendChild(text);
      }

      g.addEventListener('mouseenter', (e) => {
        showTooltip(
          e,
          cl.label,
          `${cl.specimens.length} SPECIMEN${cl.specimens.length === 1 ? '' : 'S'} · CLICK TO INSPECT`
        );
      });
      g.addEventListener('mousemove', (e) => {
        showTooltip(
          e,
          cl.label,
          `${cl.specimens.length} SPECIMEN${cl.specimens.length === 1 ? '' : 'S'} · CLICK TO INSPECT`
        );
      });
      g.addEventListener('mouseleave', hideTooltip);
      g.addEventListener('click', (e) => {
        e.stopPropagation();
        selectedCountry = cl.country;
        selectedClusterKey = cl.key;
        const mints = Array.from(new Set(cl.specimens.map((s) => s.mint).filter(Boolean)));
        const sub = mints.length > 0 ? mints[0]! : cl.specimens[0].region;
        renderSpecimenList(cl.country, sub, cl.specimens, cl.country);
        highlightSelection();
      });

      pinsLayer.appendChild(g);
    }

    updatePinScales();

    if (selectedCountry) {
      const stillMatches = filtered.filter((s) => s.country === selectedCountry);
      if (stillMatches.length > 0) {
        renderSpecimenList(selectedCountry, stillMatches[0].region, stillMatches, selectedCountry);
      } else {
        selectedCountry = null;
        renderCountryIndex(filtered);
      }
    } else {
      renderCountryIndex(filtered);
    }
    highlightSelection();
  };

  // Wire controls
  regionBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeRegion = btn.getAttribute('data-region') || 'ALL';
      selectedCountry = null;
      selectedClusterKey = null;
      regionBtns.forEach((b) => b.setAttribute('data-active', String(b === btn)));
      const preset = REGION_VIEWS[activeRegion] || REGION_VIEWS.ALL;
      vb = { ...preset };
      applyViewBox();
      render();
    });
  });

  typeSelect?.addEventListener('change', render);
  metalSelect?.addEventListener('change', render);
  eraSelect?.addEventListener('change', render);

  zoomInBtn?.addEventListener('click', () => zoomAt(0.75));
  zoomOutBtn?.addEventListener('click', () => zoomAt(1.33));
  zoomResetBtn?.addEventListener('click', () => {
    vb = { ...REGION_VIEWS.ALL };
    applyViewBox();
    updatePinScales();
  });

  drawerBackBtn?.addEventListener('click', () => {
    selectedCountry = null;
    selectedClusterKey = null;
    renderCountryIndex(getFilteredSpecimens());
    highlightSelection();
  });

  // Hydrate from URL params (?country=... or ?region=...)
  const params = new URLSearchParams(window.location.search);
  const initRegion = params.get('region');
  const initCountry = params.get('country');
  if (initRegion && REGION_VIEWS[initRegion]) {
    activeRegion = initRegion;
    vb = { ...REGION_VIEWS[initRegion] };
    applyViewBox();
    regionBtns.forEach((b) => b.setAttribute('data-active', String(b.getAttribute('data-region') === initRegion)));
  }

  render();

  if (initCountry) {
    selectCountry(initCountry);
  }
}
