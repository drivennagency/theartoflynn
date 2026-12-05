/* ==========================================================================
   The Art of Lynn — 3D "liquid silk" element
   Lichtgewicht WebGL-shader (geen libraries). Rendert een vloeiend,
   belicht satijn-oppervlak in de huisstijlkleuren (#38312b, beige, goud).
   Gebruik: <canvas class="silk-canvas" data-silk="dark|light"></canvas>
   - Pauzeert automatisch buiten beeld en bij prefers-reduced-motion.
   - Reageert subtiel op muis / scroll (parallax van het licht).
   ========================================================================== */
(function () {
  'use strict';

  var VERT = 'attribute vec2 p;void main(){gl_Position=vec4(p,0.,1.);}';

  // Heightfield via domain-warped noise -> normalen -> licht (diffuus + specular + fresnel)
  var FRAG = [
    'precision highp float;',
    'uniform vec2 r;uniform float t;uniform vec2 m;uniform float mode;uniform float seed;',
    'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}',
    'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
    ' return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}',
    'float fbm(vec2 p){float v=0.,a=.5;mat2 R=mat2(.8,.6,-.6,.8);for(int i=0;i<5;i++){v+=a*n(p);p=R*p*2.02;a*=.5;}return v;}',
    'float fbm3(vec2 p){float v=0.,a=.5;mat2 R=mat2(.8,.6,-.6,.8);for(int i=0;i<3;i++){v+=a*n(p);p=R*p*2.03;a*=.5;}return v;}',
    'float H(vec2 p){',
    ' vec2 q=vec2(fbm3(p*.32+vec2(0.,t*.03)+seed),fbm3(p*.32+vec2(5.2,1.3)-t*.025+seed));',
    ' float s1=sin(p.x*1.05+p.y*.42+2.6*q.x+t*.08);',
    ' float s2=sin(p.y*.8-p.x*.3+2.2*q.y-t*.05);',
    ' return .75*s1+.25*s2;}',
    'void main(){',
    ' vec2 uv=gl_FragCoord.xy/r.y;uv*=8.;uv+=m*.08;',
    ' float e=.0035;',
    ' float h=H(uv);',
    ' vec3 N=normalize(vec3(H(uv-vec2(e,0.))-H(uv+vec2(e,0.)),H(uv-vec2(0.,e))-H(uv+vec2(0.,e)),e*1.6));',
    ' vec3 L=normalize(vec3(-.45+m.x*.4,.55+m.y*.3,.75));',
    ' vec3 V=vec3(0.,0.,1.);',
    ' float dif=clamp(dot(N,L),0.,1.);',
    ' float spec=pow(clamp(dot(reflect(-L,N),V),0.,1.),22.);',
    ' float sheen=pow(clamp(dot(reflect(-L,N),V),0.,1.),6.);',
    ' float fres=pow(1.-clamp(N.z,0.,1.),2.2);',
    ' vec3 base,mid,hi,gold;',
    ' if(mode<.5){', // dark: espresso satijn met goudglans
    '  base=vec3(.105,.086,.075);mid=vec3(.22,.192,.169);hi=vec3(.62,.53,.44);gold=vec3(.86,.70,.45);',
    ' }else{', // light: ivoor/beige satijn
    '  base=vec3(.70,.62,.54);mid=vec3(.86,.80,.73);hi=vec3(.98,.96,.93);gold=vec3(.80,.66,.46);',
    ' }',
    ' vec3 c=mix(base,mid,smoothstep(.0,.9,dif));',
    ' c=mix(c,hi,sheen*.7);',
    ' c+=gold*spec*(mode<.5?.9:.45);',
    ' c+=gold*fres*.12;',
    ' vec2 q=gl_FragCoord.xy/r;float vg=smoothstep(1.25,.35,length(q-.5));',
    ' c*=mix(.82,1.,vg);',
    ' c+=(h21(gl_FragCoord.xy+t)-.5)*.018;',
    ' gl_FragColor=vec4(c,1.);',
    '}'
  ].join('\n');

  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function Silk(canvas) {
    var gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: canvas.hasAttribute('data-silk-static') });
    if (!gl) { canvas.classList.add('silk-fallback'); return; }
    this.c = canvas; this.gl = gl;
    this.mode = canvas.getAttribute('data-silk') === 'light' ? 1 : 0;
    this.seed = parseFloat(canvas.getAttribute('data-seed') || (Math.random() * 10).toFixed(2));
    this.time = parseFloat(canvas.getAttribute('data-time') || '12');
    this.mouse = [0, 0]; this.target = [0, 0];
    this.visible = true; this.running = false;

    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]].forEach(function (s) {
      var sh = gl.createShader(s[0]); gl.shaderSource(sh, s[1]); gl.compileShader(sh); gl.attachShader(p, sh);
    });
    gl.linkProgram(p); gl.useProgram(p);
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    var loc = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    this.u = { r: gl.getUniformLocation(p, 'r'), t: gl.getUniformLocation(p, 't'), m: gl.getUniformLocation(p, 'm'), mode: gl.getUniformLocation(p, 'mode'), seed: gl.getUniformLocation(p, 'seed') };

    var self = this;
    this.resize = function () {
      var dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      var w = Math.max(1, Math.round(canvas.clientWidth * dpr * 0.75));
      var h = Math.max(1, Math.round(canvas.clientHeight * dpr * 0.75));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); }
      if (!self.running) self.draw();
    };
    window.addEventListener('resize', this.resize, { passive: true });
    this.resize();

    if (!reduce && !canvas.hasAttribute('data-silk-static')) {
      var host = canvas.parentElement || canvas;
      host.addEventListener('pointermove', function (e) {
        var rc = canvas.getBoundingClientRect();
        self.target = [((e.clientX - rc.left) / rc.width - 0.5) * 2, -((e.clientY - rc.top) / rc.height - 0.5) * 2];
      }, { passive: true });
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) {
          self.visible = en[0].isIntersecting;
          if (self.visible) self.start();
        }, { threshold: 0 }).observe(canvas);
      }
      document.addEventListener('visibilitychange', function () { if (!document.hidden) self.start(); });
      this.start();
    } else {
      this.draw();
    }
    canvas.classList.add('is-ready');
  }

  Silk.prototype.draw = function () {
    var gl = this.gl, u = this.u;
    this.mouse[0] += (this.target[0] - this.mouse[0]) * 0.04;
    this.mouse[1] += (this.target[1] - this.mouse[1]) * 0.04;
    gl.uniform2f(u.r, this.c.width, this.c.height);
    gl.uniform1f(u.t, this.time);
    gl.uniform2f(u.m, this.mouse[0], this.mouse[1]);
    gl.uniform1f(u.mode, this.mode);
    gl.uniform1f(u.seed, this.seed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };

  Silk.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    var self = this, last = performance.now();
    function loop(now) {
      if (!self.visible || document.hidden) { self.running = false; return; }
      self.time += Math.min((now - last) / 1000, 0.05) * 0.9; last = now;
      self.draw();
      requestAnimationFrame(loop);
    }
    requestAnimationFrame(loop);
  };

  function init() {
    var list = document.querySelectorAll('canvas.silk-canvas:not(.is-ready)');
    for (var i = 0; i < list.length; i++) new Silk(list[i]);
  }
  window.TAOLSilk = { init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
