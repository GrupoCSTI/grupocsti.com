const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- EFECTO FONDO DE FIBRA ÓPTICA HORIZONTAL Y DESTELLOS ESPACIADOS ---------- */
(function initFiberBackground() {
  const canvas = document.getElementById('fiberBgCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');

  let width = canvas.width = window.innerWidth;
  let height = canvas.height = window.innerHeight;

  window.addEventListener('resize', () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
  });

  const numStrands = 12;
  const strands = [];

  for (let i = 0; i < numStrands; i++) {
    strands.push({
      y: (i / numStrands) * height + Math.random() * 30 - 15,
      cp1y: Math.random() * 40 - 20,
      cp2y: Math.random() * 40 - 20
    });
  }

  const numPhotons = 14;
  const photons = [];

  for (let i = 0; i < numPhotons; i++) {
    photons.push({
      strandIndex: Math.floor(Math.random() * numStrands),
      progress: Math.random() * -1,
      speed: 0.0012 + Math.random() * 0.002,
      length: 30 + Math.random() * 50,
      color: Math.random() > 0.3 ? '53, 224, 207' : '255, 255, 255',
      active: true
    });
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);

    strands.forEach((s) => {
      ctx.beginPath();
      ctx.moveTo(0, s.y);
      ctx.bezierCurveTo(
        width * 0.33, s.y + s.cp1y,
        width * 0.66, s.y + s.cp2y,
        width, s.y
      );
      ctx.strokeStyle = 'rgba(53, 224, 207, 0.05)';
      ctx.lineWidth = 1;
      ctx.stroke();
    });

    photons.forEach((p) => {
      if (!reduceMotion) {
        p.progress += p.speed;

        if (p.progress > 1) {
          p.progress = -Math.random() * 0.6;
          p.strandIndex = Math.floor(Math.random() * numStrands);
          p.speed = 0.0012 + Math.random() * 0.002;
        }
      }

      if (p.progress >= 0 && p.progress <= 1) {
        const s = strands[p.strandIndex];
        const x = p.progress * width;

        const t = p.progress;
        const cy1 = s.y + s.cp1y;
        const cy2 = s.y + s.cp2y;
        const y = Math.pow(1 - t, 3) * s.y +
                  3 * Math.pow(1 - t, 2) * t * cy1 +
                  3 * (1 - t) * Math.pow(t, 2) * cy2 +
                  Math.pow(t, 3) * s.y;

        const grad = ctx.createLinearGradient(x - p.length, y, x, y);
        grad.addColorStop(0, `rgba(${p.color}, 0)`);
        grad.addColorStop(0.7, `rgba(${p.color}, 0.5)`);
        grad.addColorStop(1, `rgba(${p.color}, 0.85)`);

        ctx.beginPath();
        ctx.moveTo(x - p.length, y);
        ctx.lineTo(x, y);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(x, y, 2, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${p.color}, 0.95)`;
        ctx.shadowColor = `rgba(${p.color}, 0.8)`;
        ctx.shadowBlur = 8;
        ctx.fill();
        ctx.shadowBlur = 0;
      }
    });

    requestAnimationFrame(draw);
  }

  draw();
})();

/* ---------- ANIMACIÓN SECUENCIAL PALABRA POR PALABRA PARA EL HERO ---------- */
function initHeroSequence() {
  const eyebrow = document.getElementById('heroEyebrow');
  const h1 = document.getElementById('heroH1');
  const lead = document.getElementById('heroLead');
  const btnBtns = document.querySelectorAll('.hero-btn-anim');

  if (reduceMotion || !eyebrow || !h1 || !lead) return;

  function buildWordSpans(element) {
    const nodes = Array.from(element.childNodes);
    element.innerHTML = '';
    const spans = [];

    nodes.forEach(node => {
      if (node.nodeType === Node.TEXT_NODE) {
        const words = node.textContent.split(' ');
        words.forEach((word, index) => {
          if (word.trim() !== '') {
            const span = document.createElement('span');
            span.className = 'hero-word';
            span.textContent = word;
            element.appendChild(span);
            spans.push(span);
          } else if (index < words.length - 1) {
            element.appendChild(document.createTextNode(' '));
          }
        });
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        const wrapper = document.createElement(node.tagName);
        Array.from(node.attributes).forEach(attr => wrapper.setAttribute(attr.name, attr.value));
        
        const words = node.textContent.split(' ');
        words.forEach((word, index) => {
          if (word.trim() !== '') {
            const span = document.createElement('span');
            span.className = 'hero-word';
            span.textContent = word;
            wrapper.appendChild(span);
            spans.push(span);
          } else if (index < words.length - 1) {
            wrapper.appendChild(document.createTextNode(' '));
          }
        });
        element.appendChild(wrapper);
      }
    });
    return spans;
  }

  const eyebrowSpans = buildWordSpans(eyebrow);
  const h1Spans = buildWordSpans(h1);
  const leadSpans = buildWordSpans(lead);

  let delay = 150;
  const speed = 70;

  eyebrowSpans.forEach(span => {
    setTimeout(() => span.classList.add('visible'), delay);
    delay += speed;
  });

  delay += 100;

  h1Spans.forEach(span => {
    setTimeout(() => span.classList.add('visible'), delay);
    delay += speed;
  });

  delay += 100;

  leadSpans.forEach(span => {
    setTimeout(() => span.classList.add('visible'), delay);
    delay += (speed - 20);
  });

  delay += 150;

  btnBtns.forEach(btn => {
    setTimeout(() => btn.classList.add('visible'), delay);
    delay += 250;
  });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initHeroSequence);
} else {
  initHeroSequence();
}

/* MOTOR CANVAS 3D RADIAL BASADO EN LA GEOMETRÍA EXACTA DE TU LOGO + VIBRA PS2 */
(function initLogoNetwork3D() {
  const canvas = document.getElementById('networkCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const tooltip = document.getElementById('netTooltip');

  const dpr = window.devicePixelRatio || 1;
  const width = 480;
  const height = 480;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);

  const cx = width / 2;
  const cy = height / 2;

  const primaryServices = [
    "Infraestructura y Soporte TI",
    "Cableado Estructurado y Redes",
    "Instalación de Hardware",
    "Desarrollo de Software",
    "Imagen Corporativa",
    "Soporte y Mesa de Ayuda"
  ];

  const nodes = [];

  primaryServices.forEach((label, i) => {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2;
    nodes.push({
      label: label,
      isPrimary: true,
      ringLevel: 2,
      angle: angle,
      baseR: 140,
      z0: 0
    });
  });

  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 - Math.PI / 2 + (Math.PI / 12);
    nodes.push({
      label: null,
      isPrimary: false,
      ringLevel: 1,
      angle: angle,
      baseR: 75,
      z0: (i % 2 === 0 ? 30 : -30)
    });
  }

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    nodes.push({
      label: null,
      isPrimary: false,
      ringLevel: 3,
      angle: angle,
      baseR: 185,
      z0: (i % 2 === 0 ? -40 : 40)
    });
  }

  let rotY = 0;
  let rotX = 0.15;
  let pulseTime = 0;
  let hoveredNode = null;

  function render() {
    ctx.clearRect(0, 0, width, height);

    if (!reduceMotion) {
      rotY += 0.01;
      rotX += 0.003;
      pulseTime += 0.035;
    }

    const stretchFactor = 1 + Math.sin(pulseTime) * 0.08;

    const projected = nodes.map(node => {
      const currentR = node.baseR * stretchFactor;
      const currentAngle = node.angle + rotY;

      let x0 = Math.cos(currentAngle) * currentR;
      let y0 = Math.sin(node.angle) * 12 + Math.sin(pulseTime + node.baseR) * 6;
      let z0 = Math.sin(currentAngle) * currentR + node.z0;

      let cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      let y1 = y0 * cosX - z0 * sinX;
      let z1 = y0 * sinX + z0 * cosX;

      const fov = 320;
      const scale = fov / (fov + z1);
      const x2d = cx + x0 * scale;
      const y2d = cy + y1 * scale;

      return {
        ...node,
        x2d,
        y2d,
        scale,
        z3d: z1
      };
    });

    projected.sort((a, b) => a.z3d - b.z3d);

    projected.forEach(node => {
      const alpha = Math.max(0.15, (node.scale - 0.4) / 0.8);
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(node.x2d, node.y2d);
      ctx.strokeStyle = node.isPrimary
        ? `rgba(53, 224, 207, ${alpha * 0.75})`
        : `rgba(42, 66, 102, ${alpha * 0.4})`;
      ctx.lineWidth = (node.isPrimary ? 1.8 : 0.9) * node.scale;
      ctx.stroke();
    });

    for (let i = 0; i < projected.length; i++) {
      for (let j = i + 1; j < projected.length; j++) {
        const n1 = projected[i];
        const n2 = projected[j];

        const dist = Math.hypot(n1.x2d - n2.x2d, n1.y2d - n2.y2d);
        if (dist < 90 && Math.abs(n1.ringLevel - n2.ringLevel) <= 1) {
          const alpha = (1 - dist / 90) * 0.3 * Math.min(n1.scale, n2.scale);
          ctx.beginPath();
          ctx.moveTo(n1.x2d, n1.y2d);
          ctx.lineTo(n2.x2d, n2.y2d);
          ctx.strokeStyle = `rgba(53, 224, 207, ${alpha})`;
          ctx.lineWidth = 0.8 * n1.scale;
          ctx.stroke();
        }
      }
    }

    ctx.beginPath();
    ctx.arc(cx, cy, 12, 0, Math.PI * 2);
    ctx.fillStyle = '#35E0CF';
    ctx.shadowColor = 'rgba(53, 224, 207, 0.9)';
    ctx.shadowBlur = 22;
    ctx.fill();
    ctx.shadowBlur = 0;

    projected.forEach(node => {
      const isHovered = hoveredNode === node;

      if (node.isPrimary) {
        const radius = 6.5 * node.scale;

        ctx.beginPath();
        ctx.arc(node.x2d, node.y2d, (radius + 5) * (isHovered ? 1.7 : 1), 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? 'rgba(53, 224, 207, 0.5)' : `rgba(53, 224, 207, ${0.25 * node.scale})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(node.x2d, node.y2d, radius, 0, Math.PI * 2);
        ctx.fillStyle = isHovered ? '#35E0CF' : '#FFFFFF';
        ctx.fill();
      } else {
        const radius = 3 * node.scale;
        ctx.beginPath();
        ctx.arc(node.x2d, node.y2d, radius, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(234, 246, 244, ${0.6 * node.scale})`;
        ctx.fill();
      }
    });

    requestAnimationFrame(render);
  }

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left);
    const my = (e.clientY - rect.top);

    let found = null;
    const stretchFactor = 1 + Math.sin(pulseTime) * 0.08;

    nodes.forEach(node => {
      if (!node.isPrimary) return;

      const currentR = node.baseR * stretchFactor;
      const currentAngle = node.angle + rotY;

      let x0 = Math.cos(currentAngle) * currentR;
      let y0 = Math.sin(node.angle) * 12 + Math.sin(pulseTime + node.baseR) * 6;
      let z0 = Math.sin(currentAngle) * currentR + node.z0;

      let cosX = Math.cos(rotX), sinX = Math.sin(rotX);
      let y1 = y0 * cosX - z0 * sinX;
      let z1 = y0 * sinX + z0 * cosX;

      const scale = 320 / (320 + z1);
      const x2d = cx + x0 * scale;
      const y2d = cy + y1 * scale;

      const dist = Math.hypot(mx - x2d, my - y2d);
      if (dist < 20) {
        found = { ...node, x2d, y2d };
      }
    });

    hoveredNode = found;

    if (found && tooltip) {
      tooltip.textContent = found.label;
      tooltip.classList.add('show');
      tooltip.style.left = mx + 'px';
      tooltip.style.top = (my - 14) + 'px';
    } else if (tooltip) {
      tooltip.classList.remove('show');
    }
  });

  canvas.addEventListener('mouseleave', () => {
    hoveredNode = null;
    if (tooltip) tooltip.classList.remove('show');
  });

  render();
})();

/* Reveal on scroll */
const revealEls = document.querySelectorAll('.reveal');
if('IntersectionObserver' in window){
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(e=>{
      if(e.isIntersecting){ e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.15 });
  revealEls.forEach(el=>io.observe(el));
} else {
  revealEls.forEach(el=>el.classList.add('in'));
}

/* Mobile menu toggle */
const navToggle = document.getElementById('navToggle');
const siteNav = document.getElementById('siteNav');
navToggle.addEventListener('click', ()=>{
  const open = siteNav.classList.toggle('open');
  navToggle.classList.toggle('open', open);
  navToggle.setAttribute('aria-expanded', open);
});
siteNav.querySelectorAll('a').forEach(a=>{
  a.addEventListener('click', ()=>{
    siteNav.classList.remove('open');
    navToggle.classList.remove('open');
    navToggle.setAttribute('aria-expanded', false);
  });
});

/* Modal & Submodal logic */
const modal = document.getElementById('contactModal');
const closeModalBtn = document.getElementById('closeModal');
const openModalBtns = document.querySelectorAll('.open-contact-modal');
const mainModalView = document.getElementById('mainModalView');
const emailModalView = document.getElementById('emailModalView');
const btnShowEmailSubmodal = document.getElementById('btnShowEmailSubmodal');
const btnBackToMainModal = document.getElementById('btnBackToMainModal');

function openModal() {
  mainModalView.classList.remove('hidden');
  emailModalView.classList.add('hidden');
  modal.classList.add('open');
  modal.setAttribute('aria-hidden', 'false');
  siteNav.classList.remove('open');
  navToggle.classList.remove('open');
  navToggle.setAttribute('aria-expanded', false);
}

function closeModal() {
  modal.classList.remove('open');
  modal.setAttribute('aria-hidden', 'true');
}

btnShowEmailSubmodal.addEventListener('click', () => {
  mainModalView.classList.add('hidden');
  emailModalView.classList.remove('hidden');
});

btnBackToMainModal.addEventListener('click', () => {
  emailModalView.classList.add('hidden');
  mainModalView.classList.remove('hidden');
});

openModalBtns.forEach(btn => btn.addEventListener('click', openModal));
closeModalBtn.addEventListener('click', closeModal);
modal.addEventListener('click', (e) => {
  if (e.target === modal) closeModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && modal.classList.contains('open')) closeModal();
});

/* ---------- Lógica de Terminal / CMD ---------- */
const chatbotTrigger = document.getElementById('chatbotTrigger');
const chatbotPanel = document.getElementById('chatbotPanel');
const cmdTerminalText = document.getElementById('cmdTerminalText');
const cmdWaBtn = document.getElementById('cmdWaBtn');

const cmdMessage = "> INICIANDO ASISTENCIA CONECTA_TI...\n> ESTADO: CONEXION ESTABLECIDA.\n\nHola, bienvenido. Te brindaremos asistencia de cortesía. Haz clic abajo para iniciar la sesión:";

let typingTimer = null;

function typeText(text, index) {
  if (index < text.length) {
    cmdTerminalText.innerHTML = text.substring(0, index + 1) + '<span class="cmd-cursor"></span>';
    typingTimer = setTimeout(() => typeText(text, index + 1), 28);
  } else {
    cmdTerminalText.innerHTML = text + '<span class="cmd-cursor"></span>';
    cmdWaBtn.classList.add('visible');
  }
}

function startCmdTyping() {
  clearTimeout(typingTimer);
  cmdTerminalText.innerHTML = '<span class="cmd-cursor"></span>';
  cmdWaBtn.classList.remove('visible');
  setTimeout(() => typeText(cmdMessage, 0), 180);
}

if (chatbotTrigger && chatbotPanel) {
  chatbotTrigger.addEventListener('click', () => {
    const isOpen = chatbotPanel.classList.toggle('open');
    if (isOpen) {
      startCmdTyping();
    } else {
      clearTimeout(typingTimer);
    }
  });

  document.addEventListener('click', (e) => {
    if (!chatbotPanel.contains(e.target) && !chatbotTrigger.contains(e.target)) {
      chatbotPanel.classList.remove('open');
      clearTimeout(typingTimer);
    }
  });
}

/* Scroll-spy active nav link */
const navLinks = document.querySelectorAll('[data-nav]');
const trackedSections = Array.from(navLinks)
  .map(a => document.getElementById(a.getAttribute('href').slice(1)))
  .filter(Boolean);
if('IntersectionObserver' in window && trackedSections.length){
  const spy = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(entry.isIntersecting){
        navLinks.forEach(l=>l.classList.remove('active'));
        const match = document.querySelector(`[data-nav][href="#${entry.target.id}"]`);
        if(match) match.classList.add('active');
      }
    });
  }, { rootMargin: '-45% 0px -50% 0px' });
  trackedSections.forEach(s=>spy.observe(s));
}

/* Animated counter for the "+5 años" stat */
document.querySelectorAll('[data-count]').forEach(el=>{
  const target = parseInt(el.getAttribute('data-count'), 10);
  const prefix = el.getAttribute('data-prefix') || '';
  if(reduceMotion){ el.textContent = prefix + target; return; }
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(entry=>{
      if(!entry.isIntersecting) return;
      io.unobserve(el);
      let current = 0;
      const duration = 1100;
      const start = performance.now();
      function step(now){
        const progress = Math.min((now - start) / duration, 1);
        current = Math.round(progress * target);
        el.textContent = prefix + current;
        if(progress < 1) requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  io.observe(el);
});

/* Live "tablero de seguimiento" simulation */
const board = document.getElementById('boardTable');
if(board){
  const stages = ['pendiente','proceso','instalado','validado'];
  const stageLabel = { pendiente:'Pendiente', proceso:'En proceso', instalado:'Instalado', validado:'Validado' };
  const branches = [
    { name:'Sucursal Centro', city:'CDMX' },
    { name:'Sucursal Norte', city:'Monterrey' },
    { name:'Sucursal Sur', city:'Puebla' },
    { name:'Sucursal Bajío', city:'León' },
    { name:'Sucursal Pacífico', city:'Guadalajara' },
    { name:'Sucursal Golfo', city:'Veracruz' },
  ];
  const state = branches.map((b, i) => ({ ...b, stageIndex: i % 2 === 0 ? 0 : 1 }));

  state.forEach((b, i) => {
    const row = document.createElement('div');
    row.className = 'board-row';
    row.innerHTML = `<span>${b.name}</span><span>${b.city}</span><span><span class="badge ${stages[b.stageIndex]}" id="badge-${i}">${stageLabel[stages[b.stageIndex]]}</span></span>`;
    board.appendChild(row);
  });

  function renderSummary(){
    const validated = state.filter(b => b.stageIndex === 3).length;
    const pct = Math.round((validated / state.length) * 100);
    document.getElementById('boardProgressBar').style.width = pct + '%';
    document.getElementById('boardPercent').textContent = pct + '%';
    document.getElementById('boardCount').textContent = `${validated}/${state.length}`;
  }
  renderSummary();

  if(!reduceMotion){
    function tick(){
      const i = Math.floor(Math.random() * state.length);
      const b = state[i];
      if(b.stageIndex < 3){
        b.stageIndex += 1;
        const badge = document.getElementById(`badge-${i}`);
        if(badge){
          badge.className = `badge ${stages[b.stageIndex]}`;
          badge.textContent = stageLabel[stages[b.stageIndex]];
        }
        renderSummary();
      } else {
        b.stageIndex = 0;
        const badge = document.getElementById(`badge-${i}`);
        if(badge){
          badge.className = `badge ${stages[0]}`;
          badge.textContent = stageLabel[stages[0]];
        }
        renderSummary();
      }
    }
    setInterval(tick, 1800);
  }
}

/* Galería de pantallas del sistema POS */
(function(){
  var tabs = document.getElementById('posTabs'), img = document.getElementById('posImg'), link = document.getElementById('posImgLink');
  if (!tabs || !img) return;
  tabs.addEventListener('click', function(e){
    var b = e.target.closest('button[data-img]'); if (!b) return;
    tabs.querySelectorAll('button').forEach(function(x){ x.setAttribute('aria-selected', x === b ? 'true' : 'false'); });
    var src = 'assets/img/pos-' + b.dataset.img + '.webp';
    img.src = src; img.alt = b.dataset.alt || ''; if (link) link.href = src;
  });
})();

/* Galería de signage con ampliación */
(function(){
  var g = document.querySelector('.sig-gallery'), lb = document.getElementById('sigLightbox');
  if (!g || !lb || !lb.showModal) return;
  var im = lb.querySelector('img'), cap = lb.querySelector('p');
  g.addEventListener('click', function(e){
    var b = e.target.closest('button[data-full]'); if (!b) return;
    im.src = b.dataset.full; im.alt = b.dataset.cap || ''; cap.textContent = b.dataset.cap || ''; lb.showModal();
  });
  lb.addEventListener('click', function(e){ if (e.target === lb || e.target.closest('.sig-lb-close')) lb.close(); });
})();

/* Comparador antes / después */
(function(){
  document.querySelectorAll('.ba').forEach(function(ba){
    var r = ba.querySelector('input[type=range]'), b = ba.querySelector('.ba-before'), h = ba.querySelector('.ba-handle');
    if (!r || !b) return;
    function set(v){ b.style.clipPath = 'inset(0 ' + (100 - v) + '% 0 0)'; if (h) h.style.left = v + '%'; }
    r.addEventListener('input', function(){ set(r.value); });
    set(r.value);
  });
})();
