(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var loadedAt = Date.now();
  var BARS = 30;

  var state = { tracks: [], mood: 'All', playing: null, shortlist: [] };
  var audio = $('audio');

  /* ---------- helpers ---------- */
  function hash(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 100000;
    return h;
  }
  function barHeights(seed, n, min, span) {
    var out = [];
    for (var i = 0; i < n; i++) {
      var v = Math.abs(Math.sin(i * 0.7 + seed) * 0.6 + Math.sin(i * 0.23 + seed * 2.1) * 0.4);
      out.push(Math.round(min + v * span));
    }
    return out;
  }
  function fmt(t) {
    if (!isFinite(t)) return '0:00';
    var m = Math.floor(t / 60), s = Math.floor(t % 60);
    return m + ':' + (s < 10 ? '0' : '') + s;
  }
  function el(tag, props, children) {
    var n = document.createElement(tag);
    if (props) Object.keys(props).forEach(function (k) {
      if (k === 'text') n.textContent = props[k];
      else if (k === 'class') n.className = props[k];
      else n.setAttribute(k, props[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  function svgPlayPause() {
    var wrap = document.createElement('span');
    wrap.style.display = 'contents';
    wrap.innerHTML =
      '<svg class="i-play" width="14" height="14" viewBox="0 0 18 18" aria-hidden="true"><path d="M4 2.5v13l11-6.5z"/></svg>' +
      '<svg class="i-pause" width="14" height="14" viewBox="0 0 18 18" aria-hidden="true"><rect x="3" y="2" width="4" height="14" rx="1"/><rect x="11" y="2" width="4" height="14" rx="1"/></svg>';
    return wrap;
  }
  function trackById(id) {
    for (var i = 0; i < state.tracks.length; i++) if (state.tracks[i].id === id) return state.tracks[i];
    return null;
  }

  /* ---------- hero bars ---------- */
  (function heroBars() {
    var host = $('hero-bars');
    var hs = [];
    for (var i = 0; i < 36; i++) {
      var v = Math.abs(Math.sin(i * 0.37) * 0.55 + Math.sin(i * 0.11 + 1) * 0.45);
      hs.push(Math.round(14 + v * 90));
    }
    hs.forEach(function (h, i) {
      var b = document.createElement('i');
      b.style.height = h + 'px';
      if (i % 7 === 0) b.className = 'hot';
      host.appendChild(b);
    });
  })();
  $('yr').textContent = new Date().getFullYear();

  /* ---------- shortlist ---------- */
  function saveShortlist() {
    try { sessionStorage.setItem('dbz-quote', JSON.stringify(state.shortlist)); } catch (e) {}
  }
  function loadShortlist() {
    try {
      var raw = JSON.parse(sessionStorage.getItem('dbz-quote') || '[]');
      state.shortlist = raw.filter(function (id) { return trackById(id); });
    } catch (e) { state.shortlist = []; }
  }
  function toggleShortlist(id) {
    var i = state.shortlist.indexOf(id);
    if (i >= 0) state.shortlist.splice(i, 1); else state.shortlist.push(id);
    saveShortlist();
    renderRows();
    renderShortlist();
  }
  function renderShortlist() {
    var list = $('sl-list'), empty = $('sl-empty'), n = state.shortlist.length;
    $('sl-heading').textContent = n ? 'Tracks in this quote (' + n + ')' : 'Tracks in this quote';
    list.textContent = '';
    state.shortlist.forEach(function (id) {
      var t = trackById(id);
      if (!t) return;
      var btn = el('button', { type: 'button', 'aria-label': 'Remove ' + t.title, text: 'Remove' });
      btn.addEventListener('click', function () { toggleShortlist(id); });
      list.appendChild(el('li', null, [el('span', { text: t.title }), btn]));
    });
    list.hidden = !n;
    empty.hidden = !!n;
    var q = $('quote-btn');
    q.hidden = !n;
    q.textContent = 'Quote · ' + n + (n === 1 ? ' track' : ' tracks');
  }

  /* ---------- track list ---------- */
  function moods() {
    var seen = {}, out = ['All'];
    state.tracks.forEach(function (t) { if (t.mood && !seen[t.mood]) { seen[t.mood] = 1; out.push(t.mood); } });
    return out;
  }
  function renderChips() {
    var host = $('chips');
    host.textContent = '';
    var list = moods();
    if (list.length < 3) return; // filtering is pointless with one mood
    list.forEach(function (m) {
      var b = el('button', { type: 'button', class: 'chip', 'aria-pressed': String(state.mood === m), text: m });
      b.addEventListener('click', function () { state.mood = m; renderChips(); renderRows(); });
      host.appendChild(b);
    });
  }
  function renderRows() {
    var shown = state.tracks.filter(function (t) { return state.mood === 'All' || t.mood === state.mood; });
    $('count').textContent = shown.length + (shown.length === 1 ? ' track' : ' tracks') + (state.mood === 'All' ? '' : ' · ' + state.mood);
    var body = $('rows');
    body.textContent = '';
    shown.forEach(function (t) {
      var playing = state.playing === t.id;
      var added = state.shortlist.indexOf(t.id) >= 0;

      var play = el('button', { type: 'button', class: 'play', 'aria-label': (playing && !audio.paused ? 'Pause ' : 'Play ') + t.title });
      play.appendChild(svgPlayPause());
      if (!t.file) { play.disabled = true; play.title = 'Preview not uploaded yet'; }
      play.addEventListener('click', function () { playTrack(t.id); });

      var wave = el('div', { class: 'wave', 'aria-hidden': 'true' });
      barHeights(hash(t.id), BARS, 5, 24).forEach(function (h) {
        var b = document.createElement('i'); b.style.height = h + 'px'; wave.appendChild(b);
      });
      wave.addEventListener('click', function (e) {
        if (state.playing !== t.id || !audio.duration) return;
        var r = wave.getBoundingClientRect();
        audio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * audio.duration;
      });

      var add = el('button', { type: 'button', class: 'add', 'aria-pressed': String(added), 'aria-label': (added ? 'Remove from quote: ' : 'Add to quote: ') + t.title, text: added ? '✓ Added' : 'Add to quote' });
      add.addEventListener('click', function () { toggleShortlist(t.id); });

      var tr = el('tr', { 'data-id': t.id, class: playing && !audio.paused ? 'is-playing' : '' }, [
        el('td', null, [play]),
        el('th', { scope: 'row' }, [
          document.createTextNode(t.title),
          el('span', { class: 'sub', text: [t.mood, t.bpm ? t.bpm + ' BPM' : ''].filter(Boolean).join(' · ') })
        ]),
        el('td', { class: 'wave-cell' }, [wave]),
        el('td', { class: 'bpm', text: t.bpm ? String(t.bpm) : '' }),
        el('td', { class: 'mood-cell' }, [t.mood ? el('span', { class: 'tag', text: t.mood }) : null]),
        el('td', { class: 'c-add' }, [add])
      ]);
      body.appendChild(tr);
    });
    updateProgress();
  }

  /* ---------- player ---------- */
  function playTrack(id) {
    var t = trackById(id);
    if (!t || !t.file) return;
    if (state.playing === id) {
      if (audio.paused) audio.play().catch(function () {}); else audio.pause();
      return;
    }
    state.playing = id;
    audio.src = t.file;
    audio.play().catch(function () {});
    $('p-title').textContent = t.title;
    $('p-btn').disabled = false;
    renderRows();
  }
  function syncPlayerUI() {
    var on = !audio.paused && state.playing;
    $('p-btn').classList.toggle('on', !!on);
    $('p-btn').setAttribute('aria-label', on ? 'Pause' : 'Play');
    var tr = document.querySelector('#rows tr[data-id="' + state.playing + '"]');
    document.querySelectorAll('#rows tr.is-playing').forEach(function (r) { if (r !== tr) r.classList.remove('is-playing'); });
    if (tr) tr.classList.toggle('is-playing', !!on);
    if (tr) {
      var b = tr.querySelector('.play');
      var t = trackById(state.playing);
      if (b && t) b.setAttribute('aria-label', (on ? 'Pause ' : 'Play ') + t.title);
    }
  }
  function updateProgress() {
    var d = audio.duration, c = audio.currentTime;
    var pct = d ? c / d : 0;
    $('p-bar').style.width = (pct * 100) + '%';
    if (state.playing) $('p-sub').textContent = 'Preview · ' + fmt(c) + ' / ' + fmt(d);
    var tr = document.querySelector('#rows tr[data-id="' + state.playing + '"]');
    if (tr) {
      var bars = tr.querySelectorAll('.wave i');
      var lit = Math.round(pct * bars.length);
      for (var i = 0; i < bars.length; i++) bars[i].classList.toggle('on', i < lit);
    }
  }
  audio.addEventListener('play', syncPlayerUI);
  audio.addEventListener('pause', syncPlayerUI);
  audio.addEventListener('ended', function () { audio.currentTime = 0; syncPlayerUI(); updateProgress(); });
  audio.addEventListener('timeupdate', updateProgress);
  audio.addEventListener('loadedmetadata', updateProgress);
  audio.addEventListener('error', function () {
    $('p-sub').textContent = 'Preview unavailable';
  });
  $('p-btn').addEventListener('click', function () {
    if (!state.playing) return;
    if (audio.paused) audio.play().catch(function () {}); else audio.pause();
  });
  $('p-rail').addEventListener('click', function (e) {
    if (!audio.duration) return;
    var r = this.getBoundingClientRect();
    audio.currentTime = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * audio.duration;
  });

  /* ---------- load tracks ---------- */
  function init(tracks) {
    state.tracks = Array.isArray(tracks) ? tracks.filter(function (t) { return t && t.id && t.title; }) : [];
    loadShortlist();
    var has = state.tracks.length > 0;
    $('table-wrap').hidden = !has;
    $('empty').hidden = has;
    $('count').hidden = !has;
    if (has) { renderChips(); renderRows(); }
    renderShortlist();
  }
  var isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  var src = isLocal && /[?&]sample=1/.test(location.search) ? '/tracks.sample.json' : '/tracks.json';
  fetch(src, { cache: 'no-cache' })
    .then(function (r) { return r.ok ? r.json() : []; })
    .catch(function () { return []; })
    .then(init);

  /* ---------- inquiry form ---------- */
  var form = $('inq'), status = $('form-status'), send = $('send');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    status.className = ''; status.textContent = '';
    var fd = new FormData(form);
    var name = String(fd.get('name') || '').trim();
    var email = String(fd.get('email') || '').trim();
    if (!name) { status.className = 'err'; status.textContent = 'Please add your name.'; form.elements.name.focus(); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { status.className = 'err'; status.textContent = 'Please add a valid email so I can reply.'; form.elements.email.focus(); return; }
    var payload = {
      name: name, email: email,
      company: String(fd.get('company') || '').trim(),
      project: String(fd.get('project') || ''),
      term: String(fd.get('term') || '').trim(),
      territory: String(fd.get('territory') || '').trim(),
      budget: String(fd.get('budget') || '').trim(),
      usage: String(fd.get('usage') || '').trim(),
      website: String(fd.get('website') || ''),
      tracks: state.shortlist.map(function (id) { var t = trackById(id); return t ? t.title : id; }),
      t: Date.now() - loadedAt
    };
    send.disabled = true; send.textContent = 'Sending…';
    fetch('/api/inquiry', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, body: j }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.body && res.body.error ? res.body.error : 'Something went wrong.');
        status.className = 'ok';
        status.textContent = 'Thanks. Your inquiry is in and I will reply by email.';
        form.reset();
        state.shortlist = []; saveShortlist(); renderRows(); renderShortlist();
      })
      .catch(function (err) {
        status.className = 'err';
        status.textContent = (err && err.message ? err.message : 'Something went wrong.') + ' Please try again in a moment.';
      })
      .then(function () { send.disabled = false; send.textContent = 'Request quote'; });
  });
})();
