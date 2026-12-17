/* Recorrido 360° tipo Street View · IMS. WebGL propio, sin dependencias. Lee window.__panoConfig. */
(function () {
  'use strict';
  var cfg = window.__panoConfig, raiz = document.getElementById('pano');
  if (!cfg || !raiz) return;
  var D2R = Math.PI / 180, reducido = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var nodos = {}; cfg.nodos.forEach(function (n) { nodos[n.id] = n; });
  var lienzo = raiz.querySelector('.pano-gl'), capaHS = raiz.querySelector('.pano-hs'), rotulo = raiz.querySelector('.pano-rotulo'),
      mini = raiz.querySelector('.pano-mini'), miniImg = mini.querySelector('img'), miniC = mini.querySelector('canvas'),
      carga = raiz.querySelector('.pano-carga'), aviso = raiz.querySelector('.pano-aviso');
  var gl = lienzo.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: false });
  if (!gl) { carga.hidden = false; carga.textContent = 'Tu navegador no puede mostrar el recorrido 360°. Usa la maqueta 3D más abajo.'; return; }
  var vs = 'attribute vec2 p;varying vec2 q;void main(){q=p;gl_Position=vec4(p,0.,1.);}';
  var fs = 'precision highp float;varying vec2 q;uniform sampler2D a,b;uniform float m,th,tv;uniform vec3 f,r,u;' +
    'vec2 uv(vec3 d){float lon=atan(-d.x,d.z);float lat=asin(clamp(d.y,-1.,1.));return vec2(lon/6.2831853+.5,.5-lat/3.1415927);}' +
    'void main(){vec3 d=normalize(f+r*q.x*th+u*q.y*tv);vec2 c=uv(d);vec3 A=texture2D(a,c).rgb;vec3 B=texture2D(b,c).rgb;gl_FragColor=vec4(mix(A,B,m),1.);}';
  function sh(t, s) { var o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }
  var pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, vs)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, fs)); gl.linkProgram(pr); gl.useProgram(pr);
  var bf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  var lp = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(lp); gl.vertexAttribPointer(lp, 2, gl.FLOAT, false, 0, 0);
  var U = {}; ['a', 'b', 'm', 'th', 'tv', 'f', 'r', 'u'].forEach(function (k) { U[k] = gl.getUniformLocation(pr, k); });
  gl.uniform1i(U.a, 0); gl.uniform1i(U.b, 1);
  function textura() { var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; }
  var cache = {}, texA = textura(), texB = textura();
  function cargar(id) { // devuelve promesa con la imagen
    if (cache[id]) return cache[id];
    cache[id] = new Promise(function (ok, ko) { var im = new Image(); im.onload = function () { ok(im); }; im.onerror = ko; im.src = nodos[id].img; });
    return cache[id];
  }
  function subir(tex, unidad, im) { gl.activeTexture(gl.TEXTURE0 + unidad); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, im); }
  // estado de la cámara
  var yaw = 0, pitch = 0, fov = 75, mezcla = 0, actual = null, ocupado = false, sucio = true, auto = 0;
  var FOV0 = 75, FMIN = 30, FMAX = 100;
  function base() { var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    var f = [-sy * cp, sp, cy * cp], r = [-cy, 0, -sy]; // r = f x up
    var u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]];
    // u = r x f debe apuntar hacia arriba
    if (u[1] < 0) u = [-u[0], -u[1], -u[2]]; return { f: f, r: r, u: u }; }
  function tam() { var d = Math.min(window.devicePixelRatio || 1, 2), w = lienzo.clientWidth, h = lienzo.clientHeight;
    if (lienzo.width !== Math.round(w * d) || lienzo.height !== Math.round(h * d)) { lienzo.width = Math.round(w * d); lienzo.height = Math.round(h * d); gl.viewport(0, 0, lienzo.width, lienzo.height); } return [w, h]; }
  function dibujar() {
    var s = tam(), asp = s[0] / s[1], tv = Math.tan(fov * D2R / 2), th = tv * asp, b = base();
    gl.uniform1f(U.m, mezcla); gl.uniform1f(U.th, th); gl.uniform1f(U.tv, tv); gl.uniform3fv(U.f, b.f); gl.uniform3fv(U.r, b.r); gl.uniform3fv(U.u, b.u);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); posicionarPuntos(th, tv, b); dibujarMini();
  }
  // puntos de salto
  function proyectar(yw, pt, th, tv, b) { var cp = Math.cos(pt), t = [-Math.sin(yw) * cp, Math.sin(pt), Math.cos(yw) * cp];
    var df = t[0] * b.f[0] + t[1] * b.f[1] + t[2] * b.f[2]; if (df <= 0.05) return null;
    return [(t[0] * b.r[0] + t[1] * b.r[1] + t[2] * b.r[2]) / df / th, (t[0] * b.u[0] + t[1] * b.u[1] + t[2] * b.u[2]) / df / tv]; }
  function crearPuntos() { capaHS.innerHTML = ''; (actual.enlaces || []).forEach(function (e) {
    var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'pano-hp'; bt.dataset.a = e.a;
    bt.setAttribute('aria-label', 'Ir a: ' + nodos[e.a].titulo); bt.innerHTML = '<span class="pano-flecha" aria-hidden="true"></span><span class="pano-nombre">' + nodos[e.a].titulo + '</span>';
    bt.addEventListener('click', function (ev) { ev.stopPropagation(); ir(e.a, e); }); capaHS.appendChild(bt); e.el = bt; }); }
  function posicionarPuntos(th, tv, b) { (actual.enlaces || []).forEach(function (e) { var p = proyectar(e.yaw * D2R, e.pitch * D2R, th, tv, b);
    if (!p || Math.abs(p[0]) > 1.1 || Math.abs(p[1]) > 1.1) { e.el.style.display = 'none'; return; }
    e.el.style.display = ''; e.el.style.left = ((p[0] + 1) / 2 * 100) + '%'; e.el.style.top = ((1 - p[1]) / 2 * 100) + '%';
    var esc = Math.max(.55, Math.min(1.4, 1.2 - e.dist * .08)); e.el.style.setProperty('--e', esc.toFixed(2)); }); }
  // minimapa
  function dibujarMini() { var c = miniC.getContext('2d'), w = miniC.width, h = miniC.height; c.clearRect(0, 0, w, h);
    var k = w / cfg.plano.ancho; // px por metro
    function P(n) { return [(n.x - cfg.plano.x0) * k, (n.z - cfg.plano.z0) * k]; }
    Object.keys(nodos).forEach(function (id) { var n = nodos[id]; if (n.nivel !== actual.nivel) return; var p = P(n);
      c.beginPath(); c.arc(p[0], p[1], id === actual.id ? 5 : 3.2, 0, 7); c.fillStyle = id === actual.id ? '#252522' : 'rgba(37,37,34,.45)'; c.fill(); });
    var p = P(actual), a = -yaw + Math.PI / 2 * 0; // yaw 0 = +z (abajo en el plano)
    var dirx = -Math.sin(yaw), dirz = Math.cos(yaw), semi = fov * D2R / 2, L = 34;
    c.beginPath(); c.moveTo(p[0], p[1]);
    [-semi, semi].forEach(function (d) { var ang = Math.atan2(dirz, dirx) + d; c.lineTo(p[0] + Math.cos(ang) * L, p[1] + Math.sin(ang) * L); });
    c.closePath(); c.fillStyle = 'rgba(37,37,34,.18)'; c.fill();
  }
  function ponerMini() { miniImg.src = cfg.plano[actual.nivel]; }
  // navegación
  function mostrar(id, yaw0) { actual = nodos[id]; if (yaw0 !== undefined) yaw = yaw0; rotulo.textContent = actual.titulo; crearPuntos(); ponerMini(); sucio = true;
    raiz.dataset.nodo = id; (actual.enlaces || []).forEach(function (e) { cargar(e.a).catch(function () {}); }); }
  function animar(dur, paso) { return new Promise(function (ok) { if (reducido) { paso(1); ok(); return; } var t0 = performance.now();
    (function tic(t) { var k = Math.min(1, (t - t0) / dur); paso(k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2); sucio = true; k < 1 ? requestAnimationFrame(tic) : ok(); })(t0); }); }
  function ir(id, enlace) {
    if (ocupado || id === (actual && actual.id)) return; ocupado = true; raiz.classList.add('pano-ocupado');
    cargar(id).then(function (im) {
      subir(texB, 1, im); var y0 = yaw, p0 = pitch, f0 = fov, giro = 0;
      if (enlace) { var d = enlace.yaw * D2R - y0; d = Math.atan2(Math.sin(d), Math.cos(d)); giro = d; }
      return animar(520, function (k) { yaw = y0 + giro * Math.min(1, k * 1.6); pitch = p0 + (0 - p0) * .3 * k; fov = f0 - (f0 - Math.max(FMIN, f0 * .62)) * k; mezcla = Math.max(0, (k - .45) / .55); })
        .then(function () { subir(texA, 0, im); mezcla = 0; mostrar(id); fov = Math.max(FMIN, f0 * .62); sucio = true;
          var fi = Math.max(FMIN, f0 * .62), yi = yaw, dg = 0;
          if (nodos[id].llegada !== undefined) { dg = nodos[id].llegada * D2R - yi; dg = Math.atan2(Math.sin(dg), Math.cos(dg)); }
          return animar(dg ? 700 : 380, function (k) { fov = fi + (f0 - fi) * Math.min(1, k * (dg ? 1.2 : 1)); yaw = yi + dg * k; }); });
    }).catch(function () { aviso.textContent = 'No se ha podido cargar ese punto.'; }).then(function () { ocupado = false; raiz.classList.remove('pano-ocupado'); });
  }
  function inicio() { cargar(cfg.inicio).then(function (im) { subir(texA, 0, im); subir(texB, 1, im); carga.hidden = true; fov = FOV0; pitch = 0;
    mostrar(cfg.inicio, nodos[cfg.inicio].yaw0 * D2R); }).catch(function () { carga.hidden = false; carga.textContent = 'No se ha podido cargar el panorama.'; }); }
  // interacción
  var arr = null;
  lienzo.addEventListener('pointerdown', function (e) { arr = { x: e.clientX, y: e.clientY, mov: false }; lienzo.setPointerCapture(e.pointerId); raiz.classList.add('pano-arrastra'); });
  lienzo.addEventListener('pointermove', function (e) { if (!arr || ocupado) return; var dx = e.clientX - arr.x, dy = e.clientY - arr.y; arr.x = e.clientX; arr.y = e.clientY;
    var s = fov * D2R / lienzo.clientHeight; yaw -= dx * s; pitch = Math.max(-1.45, Math.min(1.45, pitch + dy * s)); sucio = true; });
  function soltar() { arr = null; raiz.classList.remove('pano-arrastra'); }
  lienzo.addEventListener('pointerup', soltar); lienzo.addEventListener('pointercancel', soltar);
  lienzo.addEventListener('wheel', function (e) { e.preventDefault(); fov = Math.max(FMIN, Math.min(FMAX, fov + e.deltaY * .04)); sucio = true; }, { passive: false });
  var tocs = {}; lienzo.addEventListener('touchstart', function (e) { if (e.touches.length === 2) tocs.d = dist(e); }, { passive: true });
  function dist(e) { return Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY); }
  lienzo.addEventListener('touchmove', function (e) { if (e.touches.length === 2 && tocs.d) { var d = dist(e); fov = Math.max(FMIN, Math.min(FMAX, fov * tocs.d / d)); tocs.d = d; sucio = true; } }, { passive: true });
  raiz.addEventListener('keydown', function (e) { var paso = 6 * D2R, h = true;
    if (e.key === 'ArrowLeft') yaw -= paso; else if (e.key === 'ArrowRight') yaw += paso; else if (e.key === 'ArrowUp') pitch = Math.min(1.45, pitch + paso);
    else if (e.key === 'ArrowDown') pitch = Math.max(-1.45, pitch - paso); else if (e.key === '+' || e.key === '=') fov = Math.max(FMIN, fov - 5);
    else if (e.key === '-') fov = Math.min(FMAX, fov + 5); else h = false; if (h) { e.preventDefault(); sucio = true; } });
  raiz.querySelector('[data-pano="inicio"]').addEventListener('click', function () { if (!ocupado) { if (actual.id !== cfg.inicio) { cargar(cfg.inicio).then(function (im) { subir(texA, 0, im); mezcla = 0; mostrar(cfg.inicio, nodos[cfg.inicio].yaw0 * D2R); fov = FOV0; pitch = 0; }); } else { yaw = actual.yaw0 * D2R; pitch = 0; fov = FOV0; sucio = true; } } });
  raiz.querySelector('[data-pano="mas"]').addEventListener('click', function () { fov = Math.max(FMIN, fov - 8); sucio = true; });
  raiz.querySelector('[data-pano="menos"]').addEventListener('click', function () { fov = Math.min(FMAX, fov + 8); sucio = true; });
  var pant = raiz.querySelector('[data-pano="pantalla"]');
  if (pant) { if (!raiz.requestFullscreen) pant.hidden = true; else pant.addEventListener('click', function () { document.fullscreenElement ? document.exitFullscreen() : raiz.requestFullscreen(); }); }
  window.addEventListener('resize', function () { sucio = true; });
  (function bucle() { if (sucio && actual) { sucio = false; dibujar(); } requestAnimationFrame(bucle); })();
  // carga diferida: solo al acercarse a la sección
  var iniciado = false; function arrancar() { if (iniciado) return; iniciado = true; carga.hidden = false; carga.textContent = 'Cargando recorrido…'; inicio(); }
  if ('IntersectionObserver' in window) { new IntersectionObserver(function (es, o) { if (es[0].isIntersecting) { o.disconnect(); arrancar(); } }, { rootMargin: '600px' }).observe(raiz); } else arrancar();
  raiz.__pano = { ir: ir, mostrar: mostrar, arrancar: arrancar, estado: function () { return { id: actual && actual.id, yaw: yaw / D2R, pitch: pitch / D2R, fov: fov, ocupado: ocupado }; } };
  window.__pano = raiz.__pano;
})();
