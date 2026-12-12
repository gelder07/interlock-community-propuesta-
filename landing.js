// Comportamiento común de las landings.
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const raiz = document.documentElement;
  const quieto = new URLSearchParams(location.search).has('quieto');
  const sinMovimiento = matchMedia('(prefers-reduced-motion: reduce)');
  const punteroFino = matchMedia('(hover: hover) and (pointer: fine)');
  if (!quieto) raiz.classList.add('js');

  // Menú
  const hoja = $('.hoja');
  $('.menu')?.addEventListener('click', () => hoja.showModal());
  $('.hoja button')?.addEventListener('click', () => hoja.close());
  $$('.hoja a').forEach((a) => a.addEventListener('click', () => hoja.close()));

  // Palabras que suben
  $$('[data-palabras]').forEach((el) => {
    const texto = el.textContent.trim();
    el.setAttribute('aria-label', texto);
    let i = 0;
    const partir = (nodo) => {
      [...nodo.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((t) => {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.append(' '); return; }
            const pal = document.createElement('span');
            pal.className = 'pal'; pal.setAttribute('aria-hidden', 'true');
            const dentro = document.createElement('span');
            dentro.textContent = t; dentro.style.setProperty('--i', i++);
            pal.append(dentro); frag.append(pal);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) partir(n);
      });
    };
    partir(el);
  });

  // Entradas
  const observador = new IntersectionObserver((entradas) => {
    entradas.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('si'); observador.unobserve(e.target); } });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  $$('[data-r], [data-palabras], [data-ver]').forEach((el) => observador.observe(el));

  // Progreso de scroll: --p de 0 a 1 mientras el elemento cruza la pantalla
  const conProgreso = $$('[data-progreso]');
  const carriles = $$('[data-carril]');
  let pendiente = false;
  const medir = () => {
    pendiente = false;
    const alto = innerHeight;
    raiz.classList.toggle('bajada', scrollY > 40);
    // Lo que quedó por encima tras un salto (menú, enlace) se muestra igual
    document.querySelectorAll('[data-r]:not(.si), [data-palabras]:not(.si)').forEach((el) => {
      if (el.getBoundingClientRect().top < alto) { el.classList.add('si'); observador.unobserve(el); }
    });
    conProgreso.forEach((el) => {
      const r = el.getBoundingClientRect();
      const modo = el.dataset.progreso;
      let p = modo === 'fijo' ? -r.top / Math.max(1, r.height - alto) : (alto - r.top) / (alto + r.height);
      p = Math.min(1, Math.max(0, p));
      el.style.setProperty('--p', p.toFixed(4));
    });
    carriles.forEach((caja) => {
      const pista = $('[data-pista]', caja);
      if (!pista || innerWidth < 761) { if (pista) pista.style.transform = ''; return; }
      const r = caja.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - alto)));
      const recorrido = pista.scrollWidth - pista.clientWidth;
      pista.style.transform = `translate3d(${(-recorrido * p).toFixed(1)}px,0,0)`;
    });
  };
  const pedir = () => { if (!pendiente) { pendiente = true; requestAnimationFrame(medir); } };
  addEventListener('scroll', pedir, { passive: true });
  addEventListener('resize', pedir);
  medir();
  // Altura del carril según su recorrido horizontal
  const ajustarCarriles = () => carriles.forEach((caja) => {
    const pista = $('[data-pista]', caja);
    caja.style.height = innerWidth < 761 ? '' : `${innerHeight + (pista.scrollWidth - pista.clientWidth)}px`;
  });
  ajustarCarriles(); addEventListener('resize', ajustarCarriles); addEventListener('load', () => { ajustarCarriles(); medir(); });

  // Navegación activa
  const enlaces = $$('.cab nav a');
  const secciones = enlaces.map((a) => $(a.getAttribute('href'))).filter(Boolean);
  const obsNav = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) enlaces.forEach((a) => a.setAttribute('aria-current', String(a.getAttribute('href') === `#${e.target.id}`)));
  }), { rootMargin: '-45% 0px -50% 0px' });
  secciones.forEach((s) => obsNav.observe(s));

  // Videos: botón de pausa, pausa fuera de pantalla y con movimiento reducido
  const icono = (pausado) => pausado
    ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>'
    : '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
  $$('.vid').forEach((caja) => {
    const v = $('video', caja);
    if (!v) return;
    v.muted = true;
    const boton = document.createElement('button');
    boton.type = 'button'; boton.className = 'vid-pausa';
    caja.append(boton);
    const pintar = () => { boton.innerHTML = icono(v.paused); boton.setAttribute('aria-label', v.paused ? 'Reproducir video' : 'Pausar video'); };
    if (sinMovimiento.matches || quieto) { v.removeAttribute('autoplay'); v.pause(); caja.dataset.usuario = 'pausa'; }
    boton.addEventListener('click', () => {
      if (v.paused) { caja.dataset.usuario = ''; v.play(); } else { caja.dataset.usuario = 'pausa'; v.pause(); }
    });
    v.addEventListener('play', pintar); v.addEventListener('pause', pintar);
    new IntersectionObserver(([e]) => {
      if (e.isIntersecting && caja.dataset.usuario !== 'pausa') v.play().catch(() => {});
      else if (!e.isIntersecting) v.pause();
    }, { threshold: 0.15 }).observe(caja);
    pintar();
  });

  // Inclinación al pasar el ratón
  if (punteroFino.matches && !sinMovimiento.matches) {
    $$('[data-tilt]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`);
        el.style.setProperty('--rx', `${(-y * 10).toFixed(2)}deg`);
        el.style.setProperty('--mx', `${((x + 0.5) * 100).toFixed(1)}%`);
        el.style.setProperty('--my', `${((y + 0.5) * 100).toFixed(1)}%`);
      });
      el.addEventListener('pointerleave', () => { el.style.setProperty('--rx', '0deg'); el.style.setProperty('--ry', '0deg'); });
    });
    // Brillo que sigue al cursor
    $$('[data-brillo]').forEach((el) => el.addEventListener('pointermove', (e) => {
      const r = el.getBoundingClientRect();
      el.style.setProperty('--bx', `${e.clientX - r.left}px`);
      el.style.setProperty('--by', `${e.clientY - r.top}px`);
    }));
    // Vista previa que sigue al cursor en listas
    $$('[data-vista]').forEach((lista) => {
      const vista = $('.vista', lista);
      lista.addEventListener('pointermove', (e) => {
        const r = lista.getBoundingClientRect();
        vista.style.translate = `${e.clientX - r.left}px ${e.clientY - r.top}px`;
      });
      $$('[data-img]', lista).forEach((fila) => fila.addEventListener('pointerenter', () => {
        $$('img', vista).forEach((im) => im.classList.toggle('activa', im.dataset.clave === fila.dataset.img));
        lista.classList.add('mirando');
      }));
      lista.addEventListener('pointerleave', () => lista.classList.remove('mirando'));
    });
  }

  // Tarjetas que giran
  $$('.giro').forEach((g) => g.addEventListener('click', () => g.setAttribute('aria-pressed', String(g.getAttribute('aria-pressed') !== 'true'))));

  // Temas que pasan al formulario
  $$('[data-temas]').forEach((caja) => {
    $$('button[aria-pressed]', caja).forEach((b) => b.addEventListener('click', () => b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true'))));
    $('.continuar', caja)?.addEventListener('click', () => {
      const elegidos = $$('button[aria-pressed="true"]', caja).map((b) => b.textContent.trim());
      const mensaje = $('#formulario [name="mensaje"]');
      if (elegidos.length && mensaje && !mensaje.value.trim()) mensaje.value = `Me interesa: ${elegidos.join(', ')}.`;
    });
  });

  // Ruta: tú, yo, especialista
  $$('[data-ruta]').forEach((caja) => {
    const botones = $$('button[data-para]', caja);
    botones.forEach((b) => b.addEventListener('click', () => {
      botones.forEach((o) => o.setAttribute('aria-pressed', String(o === b)));
      $$('.especialistas li', caja).forEach((li) => li.classList.toggle('activo', li.dataset.id === b.dataset.para));
      caja.classList.remove('pulso'); void caja.offsetWidth; caja.classList.add('pulso');
    }));
  });

  // Formulario (todavía sin servicio de envío)
  const formulario = $('#formulario');
  const estado = $('#estado');
  formulario?.addEventListener('submit', (evento) => {
    evento.preventDefault();
    const campos = $$('input, textarea', formulario);
    campos.forEach((c) => c.setAttribute('aria-invalid', String(!c.checkValidity())));
    const primero = campos.find((c) => !c.checkValidity());
    if (primero) { estado.textContent = 'Revisa los campos marcados en rojo: faltan datos o el correo no es válido.'; primero.focus(); return; }
    // Pendiente: conectar un servicio de formularios antes de publicar.
    estado.textContent = 'El envío todavía no está conectado, así que tu solicitud no se ha enviado.';
  });
})();
