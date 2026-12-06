(function () {
  const HOME_PATHS = new Set(['/', '']);
  const SERVICES = [
    {
      title: 'Cloud XScale para reuniones críticas',
      highlight: 'infraestructura robusta',
      price: 'Servidores Cloud desde $7.990/mes',
      body: 'Videoconferencia corporativa apoyada en operación cloud, control por cuenta y servicios listos para ambientes productivos.',
      image: 'url("/static/xscale/hero-cloud.png")'
    },
    {
      title: 'Marketplace de infraestructura',
      highlight: 'automatización y servicios',
      price: 'Storage, respaldo, SaaS y LoadBalancer',
      body: 'Catálogo operativo para comprar, desplegar y administrar servicios XScale con foco en continuidad y trazabilidad.',
      image: 'url("/static/xscale/hero-marketplace.png")'
    },
    {
      title: 'Transformación digital segura',
      highlight: 'ciberseguridad 24/7',
      price: 'Hardening, monitoreo y soporte',
      body: 'Tecnología del futuro con ciberseguridad de clase mundial, respaldos y operación preparada para incidentes.',
      image: 'url("/static/xscale/hero-security.png")'
    }
  ];

  const dayFormatter = new Intl.DateTimeFormat('es-CL', {
    weekday: 'long',
    day: '2-digit',
    month: 'long'
  });

  function isHome() {
    const path = window.location.pathname.replace(/\/+/g, '/');
    return HOME_PATHS.has(path);
  }

  function isRoom() {
    return !isHome()
      && !window.location.pathname.startsWith('/static/')
      && !window.location.pathname.startsWith('/scheduler-api/');
  }

  function currentRoomName() {
    return safeRoom(decodeURIComponent(window.location.pathname.replace(/^\/+/, '').split('/')[0] || 'default'));
  }

  function safeRoom(value) {
    return value
      .trim()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9-_]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 80);
  }

  function renderSlide(root, index) {
    const item = SERVICES[index % SERVICES.length];
    root.querySelector('[data-x-title]').innerHTML = `${item.title}<br><strong>${item.highlight}</strong>`;
    root.querySelector('[data-x-card-title]').textContent = item.title;
    root.querySelector('[data-x-price]').textContent = item.price;
    root.querySelector('[data-x-body]').textContent = item.body;
    root.querySelector('[data-x-hero]').style.setProperty('--x-slide-image', item.image);
    root.querySelectorAll('.xscale-dot').forEach((dot, dotIndex) => {
      dot.classList.toggle('active', dotIndex === index);
    });
  }

  function buildHome() {
    if (!isHome()) {
      return;
    }

    document.body.classList.add('xscale-home-active');
    let root = document.querySelector('.xscale-home');
    if (!root) {
      root = document.createElement('main');
      root.className = 'xscale-home';
      root.innerHTML = `
      <header class="xscale-topbar">
        <div class="xscale-brand">
          <img src="static/xscale/xscale-mark.svg" alt="XScale">
          <div>
            <div class="xscale-logo-text">XScale Teams</div>
            <div class="xscale-kicker">Infraestructura que crece contigo</div>
          </div>
        </div>
        <div class="xscale-top-actions">
          <button class="xscale-btn secondary" type="button" data-x-open-calendar>Agendar reunión</button>
        </div>
      </header>
      <section class="xscale-hero" data-x-hero>
        <div class="xscale-hero-copy">
          <div class="xscale-eyebrow">UnifixSPA · Tecnología del Futuro</div>
          <h1 data-x-title></h1>
          <p>Impulsamos reuniones, infraestructura y continuidad operacional sobre servicios XScale preparados para empresas exigentes.</p>
          <form class="xscale-join" data-x-form>
            <input data-x-room type="text" autocomplete="off" placeholder="Nombre de la sala" aria-label="Nombre de la sala">
            <button class="xscale-btn" type="submit">Iniciar reunión</button>
          </form>
          <div class="xscale-audio">
            <button type="button" data-x-audio aria-label="Control de audio">♪</button>
            <span data-x-audio-label>Ambiente sonoro corporativo listo</span>
          </div>
        </div>
        <aside class="xscale-service-card">
          <div>
            <div class="xscale-eyebrow">Servicios XScale</div>
            <h2 data-x-card-title></h2>
            <p data-x-body></p>
            <div class="xscale-price" data-x-price></div>
          </div>
          <div class="xscale-slider-controls">
            ${SERVICES.map(() => '<span class="xscale-dot"></span>').join('')}
          </div>
        </aside>
      </section>
      <footer class="xscale-foot">
        <span>Si quieres agendar una reunión, revisemos la agenda aquí.</span>
        <button class="xscale-btn secondary" type="button" data-x-open-calendar>Ver calendario</button>
      </footer>
      <section class="xscale-modal-backdrop" data-x-modal aria-hidden="true">
        <div class="xscale-modal" role="dialog" aria-modal="true" aria-label="Agenda XScale">
          <header class="xscale-modal-head">
            <div>
              <div class="xscale-eyebrow">Agenda XScale</div>
              <h2>Si quieres agendar una reunión, revisemos la agenda aquí</h2>
              <p>Elige un día. Al hacer clic emerge la gestión de horarios disponibles para asegurar la videollamada.</p>
            </div>
            <button class="xscale-modal-close" type="button" data-x-close-calendar aria-label="Cerrar">X</button>
          </header>
          <div class="xscale-scheduler-grid">
            <nav class="xscale-days" data-x-days></nav>
            <section class="xscale-day-workspace" data-x-day-workspace>
              <h3>Selecciona un día</h3>
              <p>Los bloques ocupados aparecerán bloqueados.</p>
            </section>
          </div>
        </div>
      </section>
      <audio data-x-player src="static/xscale/black-in-back.mp3" loop preload="auto"></audio>
    `;
      document.body.appendChild(root);
    }

    let active = 0;
    let availability = [];
    let activeDay = null;
    let selected = null;

    renderSlide(root, active);
    window.setInterval(() => {
      active = (active + 1) % SERVICES.length;
      renderSlide(root, active);
    }, 5000);

    const audio = root.querySelector('[data-x-player]');
    const audioButton = root.querySelector('[data-x-audio]');
    const audioLabel = root.querySelector('[data-x-audio-label]');
    const modal = root.querySelector('[data-x-modal]');
    const daysRoot = root.querySelector('[data-x-days]');
    const workspace = root.querySelector('[data-x-day-workspace]');

    async function playAudio() {
      audio.volume = 0.22;
      try {
        await audio.play();
        audioLabel.textContent = 'Música de fondo activa';
        audioButton.textContent = 'Ⅱ';
      } catch (_) {
        audioLabel.textContent = 'Audio listo: presiona el control para activarlo';
        audioButton.textContent = '▶';
      }
    }

    function openCalendar() {
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      loadAvailability();
    }

    function closeCalendar() {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
    }

    function formatDay(day) {
      const parsed = new Date(`${day}T12:00:00`);
      return dayFormatter.format(parsed).replace(/^./, item => item.toUpperCase());
    }

    function renderDays() {
      daysRoot.innerHTML = availability.map(day => {
        const available = day.slots.filter(slot => slot.available).length;
        return `
          <button class="xscale-day-card ${activeDay?.day === day.day ? 'active' : ''}" type="button" data-x-day="${day.day}">
            <strong>${formatDay(day.day)}</strong>
            <span>${available} bloques disponibles</span>
          </button>
        `;
      }).join('');
    }

    function renderWorkspace() {
      if (!activeDay) {
        workspace.innerHTML = '<h3>Selecciona un día</h3><p>Los bloques ocupados aparecerán bloqueados.</p>';
        return;
      }

      workspace.innerHTML = `
        <h3>${formatDay(activeDay.day)}</h3>
        <p>Gestiona el bloque horario para asegurar la videollamada.</p>
        <div class="xscale-slots">
          ${activeDay.slots.map(slot => `<button class="xscale-slot" type="button" data-x-slot="${slot.time}" ${slot.available ? '' : 'disabled'}>${slot.available ? slot.time : 'Ocupado'}</button>`).join('')}
        </div>
        <form class="xscale-form" data-x-booking>
          <input name="full_name" required placeholder="Nombre completo">
          <input name="rut" required placeholder="RUT">
          <input name="email" type="email" required placeholder="Correo electrónico">
          <input name="phone" required placeholder="Número de teléfono">
          <textarea name="topic" required placeholder="Tema a tratar en la reunión"></textarea>
          <button class="xscale-btn" type="submit">Confirmar agendamiento</button>
          <div class="xscale-status" data-x-status>${selected ? `Horario seleccionado: ${selected.slot}` : 'Selecciona un bloque disponible.'}</div>
        </form>
      `;
    }

    async function loadAvailability() {
      daysRoot.textContent = 'Cargando agenda...';
      try {
        const response = await fetch('/scheduler-api/availability?days=21', { credentials: 'same-origin' });
        if (!response.ok) throw new Error('availability_failed');
        const data = await response.json();
        availability = data.days || [];
        if (!activeDay && availability.length) {
          activeDay = availability[0];
        } else if (activeDay) {
          activeDay = availability.find(day => day.day === activeDay.day) || availability[0] || null;
        }
        selected = null;
        renderDays();
        renderWorkspace();
      } catch (_) {
        daysRoot.textContent = 'No fue posible cargar la agenda.';
        workspace.innerHTML = '<h3>Agenda no disponible</h3><p>Intenta nuevamente en unos minutos.</p>';
      }
    }

    audioButton.addEventListener('click', async () => {
      if (audio.paused) {
        await playAudio();
      } else {
        audio.pause();
        audioButton.textContent = '▶';
        audioLabel.textContent = 'Música en pausa';
      }
    });

    root.querySelector('[data-x-form]').addEventListener('submit', (event) => {
      event.preventDefault();
      const room = safeRoom(root.querySelector('[data-x-room]').value);
      if (!room) {
        root.querySelector('[data-x-room]').focus();
        return;
      }
      window.location.href = `/${room}`;
    });

    root.querySelectorAll('[data-x-open-calendar]').forEach(button => {
      button.addEventListener('click', openCalendar);
    });
    root.querySelector('[data-x-close-calendar]').addEventListener('click', closeCalendar);
    modal.addEventListener('click', event => {
      if (event.target === modal) {
        closeCalendar();
      }
    });

    daysRoot.addEventListener('click', event => {
      const dayButton = event.target.closest('[data-x-day]');
      if (!dayButton) return;
      activeDay = availability.find(day => day.day === dayButton.dataset.xDay);
      selected = null;
      renderDays();
      renderWorkspace();
    });

    workspace.addEventListener('click', event => {
      const slotButton = event.target.closest('[data-x-slot]');
      if (!slotButton || slotButton.disabled || !activeDay) return;
      selected = { day: activeDay.day, slot: slotButton.dataset.xSlot };
      workspace.querySelectorAll('.xscale-slot').forEach(item => item.classList.remove('selected'));
      slotButton.classList.add('selected');
      const status = workspace.querySelector('[data-x-status]');
      if (status) status.textContent = `Horario seleccionado: ${selected.day} a las ${selected.slot}`;
    });

    workspace.addEventListener('submit', async event => {
      const form = event.target.closest('[data-x-booking]');
      if (!form) return;
      event.preventDefault();
      const status = workspace.querySelector('[data-x-status]');
      if (!selected) {
        status.textContent = 'Selecciona un bloque disponible antes de confirmar.';
        return;
      }
      const payload = Object.fromEntries(new FormData(form).entries());
      payload.day = selected.day;
      payload.slot = selected.slot;
      status.textContent = 'Registrando reunión...';
      try {
        const response = await fetch('/scheduler-api/book', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify(payload)
        });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) {
          status.textContent = data.detail === 'slot_unavailable'
            ? 'Ese horario ya fue tomado. Actualizando agenda.'
            : 'No fue posible agendar con los datos ingresados.';
          await loadAvailability();
          return;
        }
        status.textContent = `Reunión confirmada. Enlace: ${data.meeting_url}`;
        form.reset();
        await loadAvailability();
      } catch (_) {
        status.textContent = 'No fue posible conectar con el sistema de agenda.';
      }
    });

    playAudio();
    if (window.location.hash === '#agenda') {
      openCalendar();
    }
  }

  function localParticipantIsModerator() {
    try {
      if (window.APP?.conference?.isLocalParticipantModerator?.()) {
        return true;
      }
      const state = window.APP?.store?.getState?.();
      const local = state?.['features/base/participants']?.local;
      return Boolean(local?.role === 'moderator' || local?.isModerator);
    } catch (_) {
      return false;
    }
  }

  function buildHostPanel() {
    if (!isRoom() || document.querySelector('.xscale-winamp')) {
      return;
    }

    const timer = window.setInterval(() => {
      if (!localParticipantIsModerator()) {
        return;
      }

      window.clearInterval(timer);
      const panel = document.createElement('aside');
      panel.className = 'xscale-winamp minimized';
      panel.innerHTML = `
        <div class="xscale-winamp-title">
          <span>XScale Music Bot</span>
          <button type="button" data-host-toggle>ABRIR</button>
        </div>
        <div class="xscale-winamp-body">
          <p>Control del bot musical de esta sala. Sube MP3, reproduce, cambia pista y ajusta volumen para todos los asistentes conectados.</p>
          <input type="file" data-host-files accept="audio/mpeg,.mp3" multiple>
          <div class="xscale-winamp-display" data-host-display>00:00 · Sin pista cargada</div>
          <label class="xscale-winamp-volume">
            <span>Volumen <strong data-host-volume-label>20%</strong></span>
            <input type="range" data-host-volume min="0" max="100" value="20">
          </label>
          <div class="xscale-winamp-actions">
            <button type="button" data-host-prev>◀◀</button>
            <button type="button" data-host-play>▶</button>
            <button type="button" data-host-stop>■</button>
            <button type="button" data-host-next>▶▶</button>
          </div>
          <div class="xscale-tracklist" data-host-list>Sin archivos cargados.</div>
          <audio data-host-audio></audio>
        </div>
      `;
      document.body.appendChild(panel);

      const toggle = panel.querySelector('[data-host-toggle]');
      const filesInput = panel.querySelector('[data-host-files]');
      const list = panel.querySelector('[data-host-list]');
      const display = panel.querySelector('[data-host-display]');
      const audio = panel.querySelector('[data-host-audio]');
      const volume = panel.querySelector('[data-host-volume]');
      const volumeLabel = panel.querySelector('[data-host-volume-label]');
      const room = currentRoomName();
      let tracks = [];
      let index = 0;
      let refreshInFlight = false;
      let uploadInFlight = false;
      let eventSource = null;

      function currentVolume() {
        return Math.max(0, Math.min(100, Number(volume.value || 20))) / 100;
      }

      function updateList() {
        list.innerHTML = tracks.length
          ? tracks.map((track, idx) => `${idx === index ? '▶ ' : ''}${idx + 1}. ${track.name}`).join('<br>')
          : 'Sin archivos cargados.';
        const track = tracks[index] || null;
        display.textContent = track ? `LISTO · ${track.name}` : '00:00 · Sin pista cargada';
      }

      async function api(path, options) {
        const response = await fetch(path, { credentials: 'same-origin', ...options });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.detail || 'request_failed');
        return data;
      }

      async function refreshTracks() {
        if (refreshInFlight || uploadInFlight) {
          return;
        }
        refreshInFlight = true;
        try {
          const data = await api(`/scheduler-api/music/tracks?room=${encodeURIComponent(room)}`);
          tracks = data.tracks || [];
          const state = await api(`/scheduler-api/music/state?room=${encodeURIComponent(room)}`);
          const stateIndex = tracks.findIndex(track => track.id === state.track_id);
          index = stateIndex >= 0 ? stateIndex : 0;
          volume.value = state.volume ?? 20;
          volumeLabel.textContent = `${volume.value}%`;
          display.textContent = state.track ? `${state.status.toUpperCase()} · ${state.track.name}` : '00:00 · Sin pista cargada';
          updateList();
        } catch (_) {
          display.textContent = 'ERROR · Bot no disponible';
        } finally {
          refreshInFlight = false;
        }
      }

      function applyState(state) {
        const stateIndex = tracks.findIndex(track => track.id === state.track_id);
        if (stateIndex >= 0) index = stateIndex;
        if (typeof state.volume === 'number') {
          volume.value = state.volume;
          volumeLabel.textContent = `${state.volume}%`;
        }
        display.textContent = state.track ? `${state.status.toUpperCase()} · ${state.track.name}` : '00:00 · Sin pista cargada';
        updateList();
      }

      async function control(action, extra = {}) {
        const data = await api('/scheduler-api/music/control', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ room, action, ...extra })
        });
        applyState(data.state || {});
      }

      function connectEvents() {
        if (!window.EventSource || eventSource) {
          return;
        }
        eventSource = new EventSource(`/scheduler-api/music/events?room=${encodeURIComponent(room)}`);
        eventSource.onmessage = async event => {
          try {
            const state = JSON.parse(event.data);
            await refreshTracks();
            applyState(state);
          } catch (_) {}
        };
        eventSource.onerror = () => {
          try { eventSource.close(); } catch (_) {}
          eventSource = null;
        };
      }

      toggle.addEventListener('click', () => {
        panel.classList.toggle('minimized');
        toggle.textContent = panel.classList.contains('minimized') ? 'ABRIR' : 'MIN';
      });

      filesInput.addEventListener('change', async () => {
        const files = Array.from(filesInput.files || [])
          .filter(file => file.type === 'audio/mpeg' || file.name.toLowerCase().endsWith('.mp3'));
        if (!files.length) return;
        const form = new FormData();
        files.forEach(file => form.append('files', file));
        display.textContent = 'SUBIENDO · Enviando MP3 al bot...';
        uploadInFlight = true;
        try {
          await api(`/scheduler-api/music/upload?room=${encodeURIComponent(room)}`, {
            method: 'POST',
            body: form
          });
          filesInput.value = '';
          await refreshTracks();
        } catch (_) {
          display.textContent = 'ERROR · No fue posible subir MP3';
        } finally {
          uploadInFlight = false;
        }
      });

      panel.querySelector('[data-host-play]').addEventListener('click', () => {
        const track = tracks[index] || null;
        control('play', track ? { track_id: track.id } : {});
      });
      panel.querySelector('[data-host-stop]').addEventListener('click', () => control('stop'));
      volume.addEventListener('input', () => {
        volumeLabel.textContent = `${volume.value}%`;
        control('volume', { volume: Number(volume.value) });
      });
      panel.querySelector('[data-host-prev]').addEventListener('click', () => control('prev'));
      panel.querySelector('[data-host-next]').addEventListener('click', () => control('next'));
      refreshTracks();
      connectEvents();
      window.setInterval(() => {
        if (!eventSource) {
          connectEvents();
          refreshTracks();
        }
      }, 30000);
    }, 1600);
  }

  function buildRoomMusicReceiver() {
    if (!isRoom() || document.querySelector('[data-xscale-room-audio]')) {
      return;
    }

    const room = currentRoomName();
    const audio = document.createElement('audio');
    audio.dataset.xscaleRoomAudio = 'true';
    audio.preload = 'auto';
    audio.crossOrigin = 'anonymous';
    audio.style.display = 'none';
    document.body.appendChild(audio);

    const prompt = document.createElement('button');
    prompt.className = 'xscale-audio-unlock';
    prompt.type = 'button';
    prompt.textContent = 'Activar audio XScale';
    prompt.style.display = 'none';
    document.body.appendChild(prompt);

    let lastRevision = 0;
    let currentTrackId = null;
    let syncInFlight = false;
    let eventSource = null;

    async function syncMusic() {
      if (syncInFlight) {
        return;
      }
      syncInFlight = true;
      try {
        const response = await fetch(`/scheduler-api/music/state?room=${encodeURIComponent(room)}`, { credentials: 'same-origin' });
        if (!response.ok) return;
        const state = await response.json();
        audio.volume = Math.max(0, Math.min(100, Number(state.volume ?? 20))) / 100;

        if (state.status !== 'playing' || !state.track) {
          audio.pause();
          prompt.style.display = 'none';
          return;
        }

        if (state.revision !== lastRevision || currentTrackId !== state.track.id) {
          currentTrackId = state.track.id;
          lastRevision = state.revision;
          audio.src = `${state.track.url}?rev=${state.revision}`;
          audio.currentTime = 0;
        }

        if (audio.paused) {
          try {
            await audio.play();
            prompt.style.display = 'none';
          } catch (_) {
            prompt.style.display = 'block';
          }
        }
      } catch (_) {
      } finally {
        syncInFlight = false;
      }
    }

    function connectEvents() {
      if (!window.EventSource || eventSource) {
        return;
      }
      eventSource = new EventSource(`/scheduler-api/music/events?room=${encodeURIComponent(room)}`);
      eventSource.onmessage = async event => {
        try {
          const state = JSON.parse(event.data);
          audio.volume = Math.max(0, Math.min(100, Number(state.volume ?? 20))) / 100;
          if (state.status !== 'playing' || !state.track) {
            audio.pause();
            prompt.style.display = 'none';
            return;
          }
          if (state.revision !== lastRevision || currentTrackId !== state.track.id) {
            currentTrackId = state.track.id;
            lastRevision = state.revision;
            audio.src = `${state.track.url}?rev=${state.revision}`;
            audio.currentTime = 0;
          }
          if (audio.paused) {
            try {
              await audio.play();
              prompt.style.display = 'none';
            } catch (_) {
              prompt.style.display = 'block';
            }
          }
        } catch (_) {}
      };
      eventSource.onerror = () => {
        try { eventSource.close(); } catch (_) {}
        eventSource = null;
      };
    }

    prompt.addEventListener('click', async () => {
      try {
        await audio.play();
        prompt.style.display = 'none';
      } catch (_) {}
    });
    audio.addEventListener('ended', async () => {
      if (localParticipantIsModerator()) {
        await fetch('/scheduler-api/music/control', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'same-origin',
          body: JSON.stringify({ room, action: 'next' })
        }).catch(() => {});
      }
    });
    syncMusic();
    connectEvents();
    window.setInterval(() => {
      if (!eventSource) {
        connectEvents();
        syncMusic();
      }
    }, 30000);
  }

  function rewriteJitsiBranding() {
    const replacements = [
      [/Jitsi Meet/g, 'Unifix Teams'],
      [/Jitsi/g, 'Unifix'],
      [/jitsi\.org/g, 'www.unifix.cl'],
      [/Gracias por usar Jitsi Meet/gi, 'Gracias por usar Unifix Teams'],
      [/Thanks for using Jitsi Meet/gi, 'Gracias por usar Unifix Teams']
    ];

    function replaceValue(value) {
      if (!value) return value;
      return replacements.reduce((text, pair) => text.replace(pair[0], pair[1]), value);
    }

    document.title = replaceValue(document.title || 'Unifix Teams');
    document.querySelectorAll('a[href*="jitsi"], a[href*="8x8"]').forEach(anchor => {
      anchor.setAttribute('href', 'https://www.unifix.cl');
      anchor.setAttribute('target', '_blank');
      anchor.setAttribute('rel', 'noopener');
    });
    document.querySelectorAll('[title], [aria-label], [alt]').forEach(node => {
      ['title', 'aria-label', 'alt'].forEach(attr => {
        const value = node.getAttribute(attr);
        const next = replaceValue(value);
        if (next !== value) node.setAttribute(attr, next);
      });
    });

    if (!document.body) return;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (nodes.length < 250) {
      const node = walker.nextNode();
      if (!node) break;
      nodes.push(node);
    }
    nodes.forEach(node => {
      const next = replaceValue(node.nodeValue);
      if (next !== node.nodeValue) node.nodeValue = next;
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    buildHome();
    buildRoomMusicReceiver();
    buildHostPanel();
    rewriteJitsiBranding();
    window.setInterval(rewriteJitsiBranding, 2500);
  });
})();
