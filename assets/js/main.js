/* Waterwal — gedrag van de startpagina. Leaflet wordt pas geladen als er een kaart nodig is.
   Indeling: hulpjes · adres zoeken · resultaat · kaart · pagina-algemeen */
(function () {
  'use strict';

  var C = window.WATERWAL;
  document.documentElement.classList.add('js');

  /* ───────── hulpjes ───────── */
  function $(sel, el) { return (el || document).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || document).querySelectorAll(sel)); }
  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function fmtDepth(m) {
    var cm = Math.round(m * 100);
    if (cm < 100) return cm + ' cm';
    return (cm / 100).toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + ' m';
  }
  function fetchJSON(url, opts, timeoutMs) {
    var ctrl = new AbortController();
    var timer = setTimeout(function () { ctrl.abort(); }, timeoutMs || 15000);
    opts = opts || {};
    opts.signal = ctrl.signal;
    return fetch(url, opts).then(function (res) {
      clearTimeout(timer);
      return res.json().catch(function () { return {}; }).then(function (body) {
        if (!res.ok) { var e = new Error(body.error || ('HTTP ' + res.status)); e.status = res.status; e.body = body; throw e; }
        return body;
      });
    }, function (err) { clearTimeout(timer); throw err; });
  }
  var state = {
    address: null,
    coords: null,
    depth: null,         // waterdiepte tegen de gevel in meter, null = droog
    klasse: 1,           // FCAB-klasse 1..7 (zie KLASSEN in config.js)
    fcabOfficial: false, // true = de klasse komt uit de FCAB-kaart zelf
    national: false,     // true = buiten Utrecht: alleen de landelijke gebouwscore
    profile: null,       // { kind, wet } woningtype en aantal natte gevelkanten
  };

  /* ───────── adres zoeken (PDOK Locatieserver) ───────── */
  var form = $('#checkForm');
  var input = $('#addr');
  var list = $('#addrList');
  var msg = $('#checkMsg');
  var btn = $('#checkBtn');
  var DEFAULT_MSG = msg.textContent;
  var suggestions = [];
  var active = -1;
  var chosen = null;     // {id, name}
  var suggestSeq = 0;
  var debounce;

  function setMsg(text, isError) {
    msg.textContent = text || DEFAULT_MSG;
    form.classList.toggle('is-error', !!isError);
    if (isError) input.setAttribute('aria-invalid', 'true'); else input.removeAttribute('aria-invalid');
  }
  function closeList() {
    list.hidden = true;
    input.setAttribute('aria-expanded', 'false');
    input.removeAttribute('aria-activedescendant');
    active = -1;
  }
  function setActive(i) {
    active = i;
    $$('li', list).forEach(function (li, n) { li.setAttribute('aria-selected', n === i ? 'true' : 'false'); });
    if (i >= 0) { input.setAttribute('aria-activedescendant', 'addrOpt' + i); $('#addrOpt' + i).scrollIntoView({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  }
  function renderList() {
    while (list.firstChild) list.removeChild(list.firstChild);
    suggestions.forEach(function (s, i) {
      var li = el('li', { role: 'option', id: 'addrOpt' + i, 'aria-selected': 'false' }, s.weergavenaam);
      li.addEventListener('mousedown', function (e) { e.preventDefault(); choose(i); });
      list.appendChild(li);
    });
    list.hidden = suggestions.length === 0;
    input.setAttribute('aria-expanded', suggestions.length ? 'true' : 'false');
    active = -1;
  }
  function suggest(q) {
    var seq = ++suggestSeq;
    fetchJSON(C.PDOK_SEARCH + '/suggest?q=' + encodeURIComponent(q) + '&fq=type:adres&rows=6', null, 8000).then(function (data) {
      if (seq !== suggestSeq) return;
      suggestions = (data.response && data.response.docs) || [];
      renderList();
    }).catch(function () { /* suggesties zijn een extraatje; zoeken werkt ook zonder */ });
  }
  function choose(i) {
    var s = suggestions[i];
    if (!s) return;
    chosen = { id: s.id, name: s.weergavenaam };
    input.value = s.weergavenaam;
    closeList();
    runCheck();
  }
  input.addEventListener('input', function () {
    chosen = null;
    suggestSeq++;
    closeList();
    setMsg('');
    clearTimeout(debounce);
    var q = input.value.trim();
    if (q.length < 3) { suggestSeq++; suggestions = []; renderList(); return; }
    debounce = setTimeout(function () { suggest(q); }, 200);
  });
  input.addEventListener('keydown', function (e) {
    if (list.hidden) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((active + 1) % suggestions.length); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive(active <= 0 ? suggestions.length - 1 : active - 1); }
    else if (e.key === 'Enter' && active >= 0) { e.preventDefault(); choose(active); }
    else if (e.key === 'Escape') closeList();
  });
  input.addEventListener('blur', function () { setTimeout(closeList, 120); });
  form.addEventListener('submit', function (e) { e.preventDefault(); clearTimeout(debounce); suggestSeq++; closeList(); runCheck(); });

  function parsePoint(wkt) {
    var m = /POINT\(([-\d.]+) ([-\d.]+)\)/.exec(wkt || '');
    return m ? { lon: parseFloat(m[1]), lat: parseFloat(m[2]) } : null;
  }
  function geocode() {
    const query=input.value.trim();
    const selected=chosen;
    var fl = '&fl=id,weergavenaam,centroide_ll,centroide_rd,straatnaam,huis_nlt,woonplaatsnaam,postcode,type,adresseerbaarobject_id,gemeentecode';
    var url = chosen
      ? C.PDOK_SEARCH + '/lookup?id=' + encodeURIComponent(chosen.id) + fl
      : C.PDOK_SEARCH + '/free?q=' + encodeURIComponent(input.value.trim()) + '&fq=type:adres&rows=15' + fl;
    return fetchJSON(url, null, 10000).then(function (data) {
      const docs = (data.response && data.response.docs) || [];
      if (!docs.length) throw fail('notFound');
      const key = value => String(value).toLowerCase().replace(/[\s,.-]+/g, '');
      const matches = selected ? docs.filter(d => d.id === selected.id) : docs.filter(d => {
        const street = d.straatnaam + d.huis_nlt;
        const forms = [d.weergavenaam, street + d.woonplaatsnaam, d.woonplaatsnaam + street];
        if (d.postcode) forms.push(d.postcode + d.huis_nlt, street + d.postcode);
        return forms.some(value => key(value) === key(query));
      });
      if (matches.length !== 1) {
        input.focus();
        suggest(query);
        throw fail('confirmAddress');
      }
      const doc = matches[0];
      const pt = parsePoint(doc.centroide_ll);
      if (!pt) throw fail('noData');
      return { name: doc.weergavenaam, postcode: doc.postcode || null, coords: pt, rd: parsePoint(doc.centroide_rd),
               vbo: doc.type === 'adres' ? doc.adresseerbaarobject_id || null : null, gemeente: doc.gemeentecode || null };
    });
  }

  // Adresdata: per postcodegebied één .js-bestand dat WATERWAL_ADRES(pc4, {...}) aanroept.
  // Een <script> (geen fetch) zodat het ook werkt als index.html direct van schijf wordt geopend.
  var shards = {};
  window.WATERWAL_ADRES = function (pc4, recs) {
    if (shards[pc4] && shards[pc4].resolve) shards[pc4].resolve(recs);
  };
  function loadShard(pc4) {
    if (shards[pc4]) return shards[pc4].promise;
    var entry = {};
    entry.promise = new Promise(function (resolve, reject) {
      entry.resolve = resolve;
      var s = el('script', { src: C.ADRES_URL.replace('{pc4}', pc4) + '?v=profiles1' });
      s.onerror = function () {
        delete shards[pc4];
        var e = new Error('nodata'); e.noData = true; reject(e);
      };
      document.head.appendChild(s);
    });
    shards[pc4] = entry;
    return entry.promise;
  }
  function fail(flag) { var e = new Error(flag); e[flag] = true; return e; }

  const localPostcodes = new Set(["3401", "3402", "3403", "3404", "3405", "3412", "3417", "3431", "3432", "3433", "3434", "3435", "3436", "3437", "3438", "3439", "3451", "3452", "3453", "3454", "3455", "3481", "3511", "3512", "3513", "3514", "3515", "3521", "3522", "3523", "3524", "3525", "3526", "3527", "3528", "3531", "3532", "3533", "3534", "3541", "3542", "3543", "3544", "3545", "3546", "3551", "3552", "3553", "3554", "3555", "3561", "3562", "3563", "3564", "3565", "3566", "3571", "3572", "3573", "3581", "3582", "3583", "3584", "3585", "3601", "3602", "3603", "3604", "3605", "3606", "3607", "3608", "3611", "3612", "3615", "3621", "3625", "3628", "3701", "3702", "3703", "3704", "3705", "3706", "3708", "3709", "3721", "3722", "3723", "3731", "3732", "3735", "3737", "3738", "3981", "3984", "3985", "3992", "3993", "3994", "4132"]);
  const atlas='https://cas.cloud.sogelink.com/public/data/org/gws/YWFMLMWERURF/kea_public/wms';
  const layerName='nl_fcab_omgevingsscore_wateroverlast_v20260806';

  // Check the actual footprint as WMS can also return nearby buildings.
  function containsPoint(geometry,x,y){
    function inRing(points){
      let inside=false;
      for(let i=0,j=points.length-1;i<points.length;j=i++){
        const [a,b]=points[i], [c,d]=points[j];
        if((b>y)!==(d>y) && x<(c-a)*(y-b)/(d-b)+a) inside=!inside;
      }
      return inside;
    }
    const polygons=geometry.type==='Polygon'?[geometry.coordinates]:geometry.type==='MultiPolygon'?geometry.coordinates:[];
    return polygons.some(([outer,...holes])=>inRing(outer)&&!holes.some(inRing));
  }

  async function getRecord(place) {
    const pc=(place.postcode || '').slice(0,4);
    if(localPostcodes.has(pc)){
      const records=await loadShard(pc);
      if(records[place.vbo])return {value:records[place.vbo],national:false};
    }
    if(!place.rd || !/^\d{16}$/.test(place.vbo))throw fail('noData');
    const x=Math.round(place.rd.lon), y=Math.round(place.rd.lat);
    const url='https://service.pdok.nl/lv/bag/wfs/v2_0?service=WFS&version=2.0.0&request=GetFeature&typeNames=bag:verblijfsobject&outputFormat=application/json&bbox='+[x-2,y-2,x+2,y+2,'EPSG:28992'].join(',');
    const bag=await fetchJSON(url,null,10000);
    if(!Array.isArray(bag.features))throw fail('unavailable');
    const ids=[...new Set(bag.features.map(f=>f.properties).filter(p=>p.identificatie===place.vbo).map(p=>p.pandidentificatie))];
    if(!ids.length || ids.some(id=>!/^\d{16}$/.test(id)))throw fail('noData');
    if(ids.length!==1)throw fail('noData');
    const query=new URLSearchParams({
      service:'WMS', version:'1.3.0', request:'GetFeatureInfo',
      layers:layerName, query_layers:layerName, styles:'', crs:'EPSG:28992',
      bbox:[x-5.05,y-5.05,x+5.05,y+5.05].join(','),width:101,height:101,
      format:'image/png',info_format:'application/json',i:50,j:50,feature_count:10
    });
    const data=await fetchJSON(atlas+'?'+query,{referrerPolicy:'no-referrer'},10000);
    if(!Array.isArray(data.features))throw fail('unavailable');
    const hits=data.features.filter(f=>f.geometry && containsPoint(f.geometry,x,y));
    if(hits.length!==1 || hits[0].properties.identificatie_bag!==ids[0])throw fail('noData');
    const p=hits[0].properties;
    const k=Number(Object.keys(C.KLASSEN).find(key=>C.KLASSEN[key].range===p.waterdiepte_klasse));
    if((!k && p.waterdiepte_klasse !== 'Onbekend') || !Number.isFinite(p.waterdiepte_p99) || p.waterdiepte_p99<0)throw fail('noData');
    const cm=Math.round(p.waterdiepte_p99*100);
    return {value:[k || 1,1,cm,-1,1].join(','),national:true};
  }
  function coverage(national){
    state.national=national;
    $('#mapWater').closest('label').hidden=national;
    $('#legendWater').hidden=national;
    $('#legendWater').previousElementSibling.hidden=national;
    $('#mapExplanation').textContent=national?'Gebouwen zonder score zijn niet ingekleurd. De straatkaart is hier niet beschikbaar.':'';
  }
  var checking = false;
  function runCheck() {
    var q = input.value.trim();
    if (checking) return;
    stopAlign();
    resultEl.hidden = true;
    $('#uitkomst').hidden = true;
    if (q.length >= 3 && !chosen && !/\d/.test(q)) {
      setMsg('Vul ook je straat en huisnummer in, of gebruik je postcode en huisnummer.', true);
      input.focus();
      return;
    }
    if (q.length < 3) { setMsg('Vul eerst je adres in, bijvoorbeeld postcode en huisnummer.', true); input.focus(); return; }
    checking = true;
    btn.classList.add('is-loading'); btn.disabled = true;
    setMsg('We zoeken je gebouw op…');

    geocode().then(function (place) {
      if (!place.vbo) throw fail('noAddr');
      state.address = place.name; state.coords = place.coords;
      input.value = place.name;
      showResultLoading();
      // An address match is enough for general advice, even without a building score.
      return getRecord(place).catch(err => ({
        value: '1,1,-1,-1,0',
        national: !localPostcodes.has((place.postcode || '').slice(0,4)),
        unavailable: !err.noData
      }));
    }).then(function (rec) {
      // "k70,k90,d70,d90,f,type,nat70,nat90"; de site gebruikt alleen de bui van 70 mm.
      const [k, , cm, , official, kind, wet] = rec.value.split(',').map(Number);
      state.profile = { kind, wet };
      $('#estimateWhy').open = false;
      coverage(rec.national);
      state.klasse = C.KLASSEN[k] && (k < 3 || (Number.isFinite(cm) && cm >= 2)) ? k : 1;
      state.indication = state.klasse === 1 && Number.isFinite(cm) && cm >= 0 ? cm : null;
      state.depth = cm >= 2 && !(rec.national && k === 2) ? cm / 100 : null;
      state.fcabOfficial = official === 1;
      setMsg('');
      showResult();
    }).catch(function (err) {
      resultEl.hidden = true;
      $('#uitkomst').hidden = true;
      if(err && err.confirmAddress) setMsg('Kies het juiste adres uit de lijst of vul postcode en huisnummer in.',true);
      else if (err && err.notFound) setMsg('We vinden dit adres niet. Probeer postcode en huisnummer, bijvoorbeeld 3512 JE 29.', true);
      else if (err && err.noAddr) setMsg('Kies een adres met huisnummer, dan zoeken we je gebouw op.', true);
      else if (err && err.noData) setMsg('Voor dit adres is geen betrouwbare gebouwscore beschikbaar. Dat betekent niet dat het er droog blijft.', true);
      else setMsg('De adrescheck is tijdelijk niet beschikbaar. Probeer het later opnieuw.', true);
    }).then(function () {
      checking = false;
      btn.classList.remove('is-loading'); btn.disabled = false;
    });
  }

  /* ───────── resultaat ───────── */
  var resultEl = $('#result');
  function showResultLoading() {
    optionsButton.setAttribute('aria-expanded', 'false');
    $$('.mapFooter details').forEach(item => { item.open = false; });
    $('#mapGebouwen').checked = true;
    $('#mapWater').checked = true;
    $('#mapCard').hidden=true;
    resultEl.classList.remove('noDepth');
    $('#resAddr').textContent = state.address;
    $('#resPre').textContent = ''; $('#resValue').textContent = '00 cm'; $('#resPost').textContent = '';
    $('#resSub').textContent = 'We zoeken je gebouw op…';
    $('#resRisk').hidden = true;
    resultEl.hidden = false;
    $('#uitkomst').hidden = false;
    resultEl.classList.add('is-loading');
  }

  const optionsButton = $('.mapOptions');
  optionsButton.addEventListener('click', () => {
    optionsButton.setAttribute('aria-expanded', optionsButton.getAttribute('aria-expanded') !== 'true');
  });
  const panel = $('#estimate');
  function renderHomeAdvice({kind, wet}) {
    // Same door assumptions as the profile model. Shared / unknown: one entrance only.
    const risk = C.KLASSEN[state.klasse];
    const scored = state.klasse >= 3;
    const known = scored && [1,2,3].includes(kind) && (kind !== 1 || Number.isFinite(wet));
    const doors = !known ? 1 : kind === 1 && wet >= 3 ? 3 : 2;
    const total = doors * 5;
    const shape = ['', 'een mogelijk vrijstaand pand', 'een aangebouwd pand', 'een pand in een rij'][kind];
    const label = $('#estimateLabel');
    label.textContent = known ? 'Ons advies bij ' : 'Algemeen advies';
    if (scored) {
      const badge = document.createElement('span');
      badge.className = 'riskWord';
      badge.style.setProperty('--risk-color', risk.color);
      badge.style.color = state.klasse >= 6 ? risk.color : '#923131';
      badge.textContent = (state.klasse === 5 ? 'gemiddeld' : risk.name.toLowerCase()) + ' risico';
      if (!known) label.append(' bij ');
      label.append(badge);
    }
    $('#estimateTitle').textContent = total + (known ? ' waterzakken' : ' waterzakken per deur');
    $('#estimateLink').href = 'zakken.html?aantal=' + total;
    $('#estimateBasis').textContent = known
      ? 'De BAG-gegevens wijzen op ' + shape + '. ' +
        (doors === 3 ? 'De kaart toont water aan minstens drie kanten. ' : '') +
        'We schatten ' + doors + ' buitendeuren. Het werkelijke aantal staat niet in de BAG.'
      : !scored ? 'Er is geen betrouwbare risicoklasse voor dit pand. De kleuren van omliggende huizen geven alleen informatie over die huizen. Het advies geldt per deur.'
      : (kind === 4 ? 'Dit pand heeft meerdere adressen.' : 'We kunnen het aantal buitendeuren niet bepalen.') +
        ' Het advies geldt per ingang op straatniveau.';
  }

  function renderVerdict() {
    var k = state.klasse;
    var K = C.KLASSEN[k];
    var box = $('#resRisk');
    box.setAttribute('data-level', K.level);
    var bron = state.fcabOfficial ? 'FCAB-omgevingsscore van de Klimaateffectatlas'
      : 'berekend volgens de FCAB-methode (dit gebouw staat niet in de FCAB-kaart)';
    $('#resBron').textContent = 'Kleur van je gebouw: ' + bron + '.';

    $('#resRiskLabel').textContent = k < 3 ? K.name === 'Geen' ? 'Geen hinder verwacht' : 'Onbekend' : 'Risico: ' + K.name.toLowerCase();
    if (k === 1) $('#resBron').textContent = 'Voor dit gebouw is geen betrouwbare risicoklasse beschikbaar.';
    $('#mapKey').style.setProperty('--swatch',K.color);
    $('#mapKey').textContent = k===1 ? 'Geen gegevens voor dit gebouw' : 'Jouw gebouw · ' + K.range + ' tegen de gevel';
    const low = k === 2;
    panel.hidden = low;
    $('.recommend').hidden = !low;
    if (!low) renderHomeAdvice(state.profile);
    $('#nextTitle').textContent = low ? 'Goed nieuws voor jouw adres' : 'Onvoldoende gegevens';
    $('#nextText').textContent = low ? 'Volgens de kaart blijft het water bij deze bui onder de 2 cm.' : 'Voor dit gebouw kunnen we het risico niet bepalen.';
    $('#buyBags').textContent = 'Ontdek onze waterzakken →';
    $('#buyBags').hidden = !low;
    box.hidden = k === 1;
  }

  const compact = window.matchMedia('(max-width: 760px)');
  const outcome = $('#uitkomst');
  function fitMobileMap() {
    if (!compact.matches || outcome.hidden) return;
    const used = $('.location').offsetHeight + $('.waterSummary').offsetHeight + panel.offsetHeight;
    outcome.style.setProperty('--summary-height', used + 'px');
  }
  if ('ResizeObserver' in window) {
    const fit = new ResizeObserver(fitMobileMap);
    fit.observe($('.location'));
    fit.observe($('.waterSummary'));
    fit.observe(panel);
    new ResizeObserver(() => {
      if (map && !outcome.hidden) map.invalidateSize({animate:false});
    }).observe($('#map'));
  }
  compact.addEventListener('change', () => {
    if (map) {
      if (compact.matches) map.dragging.disable();
      else map.dragging.enable();
    }
    fitMobileMap();
  });

  // Let the keyboard close before aligning the result. Stop on manual input.
  let stopAlign = () => {};
  function alignMobile() {
    stopAlign();
    const viewport = window.visualViewport;
    let timer;
    function align() {
      if (!outcome.hidden && compact.matches) {
        fitMobileMap();
        window.scrollTo({top: window.scrollY + outcome.getBoundingClientRect().top, behavior:'instant'});
      }
    }
    function settle() {
      clearTimeout(timer);
      timer = setTimeout(() => { align(); stopAlign(); }, 320);
    }
    stopAlign = () => {
      clearTimeout(timer);
      viewport?.removeEventListener('resize', settle);
      window.removeEventListener('touchstart', stopAlign);
      window.removeEventListener('wheel', stopAlign);
    };
    viewport?.addEventListener('resize', settle);
    window.addEventListener('touchstart', stopAlign, {passive:true});
    window.addEventListener('wheel', stopAlign, {passive:true});
    align();
    settle();
  }

  function showResult() {
    resultEl.classList.remove('is-loading');
    resultEl.hidden = false;
    renderVerdict();
    renderHeadline();
    initMap();
    input.blur();
    if (compact.matches) return alignMobile();
    requestAnimationFrame(function () {
      $('#uitkomst').scrollIntoView({
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
        block: 'start'
      });
    });
  }

  function renderHeadline() {
    var d = state.depth;
    $('#resAddr').textContent = state.address;
    const approximate = state.indication != null;
    resultEl.classList.toggle('noDepth', state.klasse === 1 && !approximate);
    if (state.klasse === 1) {
      $('#resPre').textContent = approximate && state.indication >= 2 ? 'Circa' : '';
      $('#resValue').textContent = approximate
        ? (state.indication < 2 ? '< 2 cm' : fmtDepth(state.indication / 100))
        : 'Risico onbekend';
      $('#resPost').textContent = approximate ? 'water' : '';
      $('#resSub').textContent = approximate
        ? 'Indicatie bij extreme regen. Nieuwbouw kan nog ontbreken in het hoogtemodel.'
        : 'Voor dit huis is geen score beschikbaar. Bekijk de kleuren van de huizen in de buurt op de kaart.';
    } else if (d == null) {
      $('#resPre').textContent = ''; $('#resValue').textContent = state.national ? '< 2 cm' : 'Droog'; $('#resPost').textContent = '';
      $('#resSub').textContent = 'Bij extreme regen verwachten we hier minder dan 2 cm water.';
    } else {
      $('#resPre').textContent = 'Tot'; $('#resValue').textContent = fmtDepth(d); $('#resPost').textContent = 'water';
      $('#resSub').textContent = 'Tegen je gevel bij extreme regen.';
    }
  }

  $('#resChange').addEventListener('click', function () { input.focus(); input.select(); });

  /* ───────── kaart (Leaflet, pas geladen na een adrescheck) ───────── */
  // Lagen: water op straat (blauw) en de panden in FCAB-kleur (rood). Beide zijn eigen
  // tegels uit de Klimaateffectatlas-data; lege tegels bestaan niet, Leaflet toont daar niets.
  var map, pin, leafletPromise, waterLayer, gebouwLayer, gebouwUrl;
  var BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  function loadLeaflet() {
    if (leafletPromise) return leafletPromise;
    leafletPromise = new Promise(function (resolve, reject) {
      var css = el('link', { rel: 'stylesheet', href: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css' });
      document.head.appendChild(css);
      var js = el('script', { src: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js' });
      js.onload = resolve; js.onerror = function () { leafletPromise = null; reject(); };
      document.head.appendChild(js);
    });
    return leafletPromise;
  }
  function dataLayer(url, z) {
    var T = C.TILES;
    return window.L.tileLayer(url, { minZoom: 8, maxZoom: 19, minNativeZoom: T.minNative, maxNativeZoom: T.maxNative,
      bounds: T.bounds, zIndex: z, errorTileUrl: BLANK });
  }
  $('.locate').addEventListener('click', function () {
    if (map && pin) map.setView(pin.getLatLng(), 17);
  });
  function initMap() {
    if (!state.coords) return;
    $('#mapCard').hidden = false;
    loadLeaflet().then(function () {
      var L = window.L;
      var ll = [state.coords.lat, state.coords.lon];
      if (!map) {
        map = L.map('map', { scrollWheelZoom: false, dragging: !compact.matches, touchZoom: true, doubleClickZoom: true, zoomControl: false, attributionControl: false }).setView(ll, 17);
        // Leaflet handles the pinch and midpoint movement. Leave single touches to the page.
        $('#map').addEventListener('touchstart', e => {
          if (compact.matches && e.touches.length === 2 && e.cancelable) e.preventDefault();
        }, {passive:false});
        L.control.zoom({ position: 'topright' }).addTo(map);
        L.tileLayer(C.BASEMAP, { minZoom: 8, maxZoom: 19, maxNativeZoom: 18 }).addTo(map);
        pin = L.marker(ll, { icon: L.divIcon({ className: '', html: '<div class="map__pin"></div>', iconSize: [18, 18], iconAnchor: [9, 9] }), keyboard: false, zIndexOffset: 1000 }).addTo(map);

      } else {
        map.setView(ll, 17);
        pin.setLatLng(ll);
      }
      map.setMinZoom(state.national ? 16 : 8);
      updateMapLayer();
      $('.locate').hidden = false;
      setTimeout(function () { map.invalidateSize(); }, 60);
    }).catch(function () { $('#map').textContent='Kaart tijdelijk niet beschikbaar.';
      if (resultEl.classList.contains('noDepth')) $('#resSub').textContent='Voor dit huis is geen score beschikbaar. Probeer het later opnieuw.'; });
  }
  function updateMapLayer() {
    if (!map) return;
    var buildingUrl = state.national ? atlas : C.TILES.gebouwen;
    var wantWater = !state.national && $('#mapWater').checked, wantGeb = $('#mapGebouwen').checked;
    if (waterLayer && !wantWater) { map.removeLayer(waterLayer); waterLayer = null; }
    if (gebouwLayer && (gebouwUrl !== buildingUrl || !wantGeb)) { map.removeLayer(gebouwLayer); gebouwLayer = null; }
    if (wantWater && !waterLayer) { waterLayer = dataLayer(C.TILES.water, 2).setOpacity(0.85).addTo(map); }
    if(wantGeb && !gebouwLayer){
      gebouwLayer=state.national ? window.L.tileLayer.wms(atlas,{layers:layerName,format:'image/png',transparent:true,tileSize:512,version:'1.1.1',minZoom:16,maxZoom:19,maxNativeZoom:18,keepBuffer:1,updateWhenIdle:true,bounds:[[50.72,3.2],[53.55,7.3]]}) : dataLayer(C.TILES.gebouwen,3);
      if(state.national)gebouwLayer.on('tileerror',function(){
        if(this===gebouwLayer)$('#mapExplanation').textContent='Niet alle gebouwkleuren konden worden geladen.';
      });
      gebouwLayer.addTo(map);
      gebouwUrl=buildingUrl;
    }
  }
  $('#mapWater').addEventListener('change', updateMapLayer);
  $('#mapGebouwen').addEventListener('change', updateMapLayer);
  (function buildLegends() {
    var g = $('#legendGebouwen'), w = $('#legendWater');
    [2, 3, 4, 5, 6, 7].forEach(function (k) {
      var K = C.KLASSEN[k], li = el('li');
      var sw = el('i'); sw.style.background = K.color; li.appendChild(sw);
      li.appendChild(document.createTextNode(K.range.replace(' tot ', '–').replace('meer dan ', '> ')));
      g.appendChild(li);
    });
    C.WATER_LEGEND.forEach(function (x) {
      var li = el('li'), sw = el('i'); sw.style.background = x.color; li.appendChild(sw);
      li.appendChild(document.createTextNode(x.label));
      w.appendChild(li);
    });
  })();

  /* ───────── pagina-algemeen ───────── */
  var header = $('#siteHeader');
  function onScroll() { header.classList.toggle('is-stuck', window.scrollY > 8); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  var reveals = $$('.reveal');
  if ('IntersectionObserver' in window && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px' });
    reveals.forEach(function (r, i) { r.style.transitionDelay = (i % 3) * 80 + 'ms'; io.observe(r); });
  } else {
    reveals.forEach(function (r) { r.classList.add('in'); });
  }

  // Eén vraag tegelijk open.
  $$('.faq details').forEach(function (d) {
    d.addEventListener('toggle', function () {
      if (d.open) $$('.faq details').forEach(function (o) { if (o !== d) o.open = false; });
    });
  });

  var address = new URLSearchParams(location.search).get('adres');
  if (address) { input.value = address; runCheck(); }
})();
