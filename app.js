// =======================================================
// UNDERGROUND — Optimized App JS (Assignment 7)
// Single module, no global $ conflicts, safe guards
// =======================================================

(() => {
  'use strict';

  // ---------- Small utils ----------
  const qs  = (sel, root = document) => root.querySelector(sel);
  const qsa = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  function createEl(tag, attrs = {}, children = []) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') el.className = v;
      else if (k === 'style' && v && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v);
    }
    for (const child of [].concat(children)) {
      if (child == null) continue;
      el.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
    }
    return el;
  }

  // ---------- Visual micro-feedback ----------
  function microPulse(el) {
    if (!el) return;
    el.classList.remove('pulse'); // restart animation
    void el.offsetWidth;
    el.classList.add('pulse');
    setTimeout(() => el.classList.remove('pulse'), 180);
  }

 // ===== Beep: WebAudio + HTMLAudio fallback (глобально доступен) =====
let __ugAudioCtx = null;
let __ugBeepEl = null; // fallback <audio>

/* маленький 200мс WAV 880 Гц (base64) */
const __UG_BEEP_WAV = "data:audio/wav;base64,UklGRlQAAABXQVZFZm10IBAAAAABAAEAESsAACJWAAACABYAAAACAAACAAACAAAAPwAAAP//AACAgICAgP///wD///8AAICAgID///8A////AICAgICAgICAgICAgICAgICAgICAgICAf39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/f39/fw==";

function __ugEnsureCtx() {
  if (!__ugAudioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) __ugAudioCtx = new Ctx();
  }
  if (__ugAudioCtx && __ugAudioCtx.state === "suspended") {
    // разрешаем после первого жеста
    __ugAudioCtx.resume().catch(() => {});
  }
  return __ugAudioCtx;
}

// Праймим аудио по первому жесту
["pointerdown","keydown","touchstart"].forEach(ev=>{
  window.addEventListener(ev, () => { try { __ugEnsureCtx(); } catch {} }, { once:true, passive:true });
});

/** Проиграть короткий сигнал.
 *  duration(ms)=180, freq(Hz)=880, volume=0.20, type='sine'
 */
function beep(duration=180, freq=880, volume=0.20, type='sine') {
  try {
    const ctx = __ugEnsureCtx();
    if (ctx) {
      const osc  = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.value = volume;

      osc.connect(gain); gain.connect(ctx.destination);

      const start = () => {
        try {
          osc.start();
          setTimeout(() => { try { osc.stop(); } catch {} }, duration);
        } catch {}
      };
      if (ctx.state === "suspended") { ctx.resume().finally(start); } else { start(); }
      return;
    }
  } catch {}

  // === Fallback через <audio> (если WebAudio не сработал)
  try {
    if (!__ugBeepEl) {
      __ugBeepEl = new Audio(__UG_BEEP_WAV);
      __ugBeepEl.preload = "auto";
      __ugBeepEl.volume = 0.5;
    }
    __ugBeepEl.currentTime = 0;
    __ugBeepEl.play().catch(()=>{});
  } catch {}
}

// Делаем доступным из консоли
window.beep = beep;


  // ---------- Clock in navbar ----------
  function initClock() {
    const container = qs('.navbar .navbar-collapse') || qs('.navbar .container') || qs('.navbar');
    if (!container || qs('#liveClock')) return;

    const clock = createEl('span', { id: 'liveClock', class: 'small text-white-50 ms-lg-3 d-none d-lg-inline' });
    container.appendChild(clock);

    const fmt = new Intl.DateTimeFormat('ru-RU', {
      year: 'numeric', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit'
    });

    const tick = () => { clock.textContent = fmt.format(new Date()); };
    tick();
    setInterval(tick, 1000);
  }

  // ---------- Theme cycler (floating button) ----------
function initThemeCycler() {
  // Унифицированное применение темы
  const applyTheme = (mode) => {
    const isDark = mode === 'dark';
    document.documentElement.classList.toggle('theme-dark', isDark);
    try { localStorage.setItem('theme', isDark ? 'dark' : 'light'); } catch {}
    // синхронизация текста кнопки, если есть
    const btn = document.getElementById('themeToggle');
    if (btn) btn.textContent = isDark ? '☀️ Light' : '🌙 Dark';
  };

  // Применяем сохранённое
  const saved = (() => { try { return localStorage.getItem('theme'); } catch { return null; }})();
  if (saved === 'dark') applyTheme('dark'); else applyTheme('light');

  // Если на странице есть статичная кнопка — навешиваем на неё
  const toggleBtn = document.getElementById('themeToggle');
  if (toggleBtn) {
    // не создаём плавающую кнопку, просто навешиваем хендлер
    toggleBtn.addEventListener('click', () => {
      const nowDark = document.documentElement.classList.contains('theme-dark');
      applyTheme(nowDark ? 'light' : 'dark');
      microPulse(toggleBtn);
    });
    return;
  }

  // ИНАЧЕ (если статичной нет) — создаём маленькую плавающую
  if (!document.getElementById('themeCycler')) {
    const btn = createEl('button', {
      id: 'themeCycler',
      class: 'btn btn-dark btn-sm',
      style: { position: 'fixed', right: '16px', bottom: '16px', zIndex: 1050 },
      title: 'Сменить тему'
    }, [document.documentElement.classList.contains('theme-dark') ? '☀️ Light' : '🌙 Dark']);
    btn.addEventListener('click', () => {
      const nowDark = document.documentElement.classList.contains('theme-dark');
      applyTheme(nowDark ? 'light' : 'dark');
      microPulse(btn);
    });
    document.body.appendChild(btn);
  }
}

  // ---------- Subscribe popup (and button in navbar) ----------
  function initPopup() {
    if (qs('#popupOverlay')) return;

    const overlay = createEl('div', {
      id: 'popupOverlay',
      style: {
        position: 'fixed', inset: '0', background: 'rgba(0,0,0,0.5)',
        display: 'none', alignItems: 'center', justifyContent: 'center', zIndex: 1040
      }
    });

    const modal = createEl('div', { class: 'bg-white rounded shadow p-3', style: { width: 'min(480px, 92vw)' } });
    const closeBtn = createEl('button', { class: 'btn-close float-end', type: 'button', title: 'Закрыть' });
    closeBtn.addEventListener('click', () => overlay.style.display = 'none');

    const form = createEl('form', {}, [
      createEl('h5', { class: 'mb-3' }, ['Подписка на новости']),
      createEl('div', { class: 'mb-2' }, [
        createEl('label', { for: 'subEmail', class: 'form-label' }, ['Email']),
        createEl('input', { id: 'subEmail', type: 'email', class: 'form-control', placeholder: 'you@example.com', required: true })
      ]),
      createEl('div', { class: 'mb-2' }, [
        createEl('label', { for: 'subName', class: 'form-label' }, ['Имя']),
        createEl('input', { id: 'subName', type: 'text', class: 'form-control', placeholder: 'Ваше имя', required: true })
      ]),
      createEl('div', { class: 'd-flex gap-2 justify-content-end' }, [
        createEl('button', { type: 'button', class: 'btn btn-outline-secondary' }, ['Отмена']),
        createEl('button', { type: 'submit', class: 'btn btn-primary' }, ['Подписаться'])
      ])
    ]);

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const email = qs('#subEmail', form).value.trim();
      const name  = qs('#subName',  form).value.trim();
      if (!email || !name) return;
      overlay.style.display = 'none';
      const toast = createEl('div', {
        class: 'position-fixed top-0 start-50 translate-middle-x bg-success text-white px-3 py-2 rounded shadow',
        style: { zIndex: 2000, marginTop: '12px' }
      }, ['Спасибо! Подписка оформлена.']);
      document.body.appendChild(toast);
      setTimeout(() => toast.remove(), 1800);
      form.reset();
      beep(160, 880, 0.16);
    });

    modal.append(closeBtn, form);
    overlay.appendChild(modal);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) overlay.style.display = 'none'; });
    document.body.appendChild(overlay);

    // Button inside navbar-collapse (appears in burger menu too)
    const collapse = qs('.navbar .navbar-collapse');
    const openBtn = createEl('button', { id: 'openPopup', class: 'btn btn-outline-light ms-lg-2 mt-2 mt-lg-0', type: 'button' }, ['Subscribe']);
    openBtn.addEventListener('click', () => { overlay.style.display = 'flex'; microPulse(openBtn); });
    if (collapse) collapse.appendChild(openBtn);
    else {
      // Fallback floating button (if no collapse on page)
      const floatBtn = createEl('button', {
        class: 'btn btn-primary btn-sm',
        style: { position: 'fixed', right: '16px', bottom: '60px', zIndex: 1050 }
      }, ['Subscribe']);
      floatBtn.addEventListener('click', () => overlay.style.display = 'flex');
      document.body.appendChild(floatBtn);
    }
  }

  // ---------- FAQ accordion (simple CSS max-height) ----------
  function initFAQAccordion() {
    const isFAQ = /faq\.html$/i.test(location.pathname) || /faq/i.test(document.title);
    if (!isFAQ) return;

    const cards = qsa('.row .col-md-6, .row .col-lg-3, .row [class*="col-"]');
    if (!cards.length) return;

    cards.forEach(card => {
      const title = qs('h5', card);
      const answer = qs('p', card);
      if (!title || !answer) return;

      answer.style.overflow = 'hidden';
      answer.style.transition = 'max-height 0.28s ease';
      answer.style.maxHeight = '0';
      answer.setAttribute('aria-hidden', 'true');

      const caret = createEl('span', { class: 'text-primary ms-2' }, ['▸']);
      title.appendChild(caret);
      title.style.cursor = 'pointer';

      title.addEventListener('click', () => {
        const collapsed = answer.getAttribute('aria-hidden') === 'true';
        answer.style.maxHeight = collapsed ? answer.scrollHeight + 'px' : '0';
        answer.setAttribute('aria-hidden', String(!collapsed));
        caret.textContent = collapsed ? '▾' : '▸';
      });
    });
  }

  // ---------- Contact form validation (light, no backend) ----------
  function initContactFormValidation() {
    const form = qs('main form');
    const nameInput = qs('#name');
    const telInput  = qs('#tel');
    if (!form || !nameInput || !telInput) return;
    const emailInput = qs('#email');

    const clearError = (input) => {
      input.classList.remove('is-invalid');
      while (input.nextElementSibling && input.nextElementSibling.classList?.contains('invalid-feedback')) {
        input.nextElementSibling.remove();
      }
    };
    const setError = (input, message) => {
      clearError(input);
      input.classList.add('is-invalid');
      input.insertAdjacentElement('afterend', createEl('div', { class: 'invalid-feedback d-block' }, [message]));
    };
    const validateEmail = (v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
    const validatePhone = (v) => /^\+?\d[\d\s\-()]{7,}$/.test(v);

    form.addEventListener('submit', (e) => {
      let ok = true;
      clearError(nameInput); clearError(telInput); if (emailInput) clearError(emailInput);

      const name  = nameInput.value.trim();
      const tel   = telInput.value.trim();
      const email = (emailInput && emailInput.value.trim()) || '';

      if (name.length < 2)         { setError(nameInput, 'Имя должно быть не короче 2 символов.'); ok = false; }
      if (!validatePhone(tel))     { setError(telInput,  'Введите корректный телефон.');           ok = false; }
      if (!validateEmail(email))   { setError(emailInput,'Введите корректный email.');              ok = false; }

      e.preventDefault();
      if (!ok) return;

      const okAlert = createEl('div', { class: 'alert alert-success mt-3', role: 'alert' }, ['Заявка отправлена! Мы свяжемся с вами.']);
      form.appendChild(okAlert);
      form.reset();
      setTimeout(() => okAlert.remove(), 2600);
      beep(180, 880, 0.16);
    });
  }

  // ---------- Read more toggle ----------
  function initReadMore() {
    const btn = qs('#readMoreBtn');
    const box = qs('#readMoreText');
    if (!btn || !box) return;
    btn.addEventListener('click', () => {
      const visible = box.style.display !== 'none';
      box.style.display = visible ? 'none' : 'block';
      btn.textContent  = visible ? 'Read more' : 'Hide';
      microPulse(btn);
    });
  }

  // ---------- Rating stars (delegation) ----------
  function initRatings() {
    // Delegation: one handler for all stars
    document.addEventListener('click', (e) => {
      const star = e.target.closest('.rating .star');
      if (!star) return;
      const block = star.closest('.rating');
      const stars = qsa('.star', block);
      const val = Number(star.dataset.value || 0);
      stars.forEach(s => s.classList.toggle('active', Number(s.dataset.value || 0) <= val));
      block.setAttribute('aria-valuenow', String(val));
      const msg = qs('.rating-msg', block);
      if (msg) msg.textContent = `Ваша оценка: ${val}/5`;
      microPulse(star);
      beep(120, 1200, 0.15);
    });
  }

  // ---------- Font size / Tilt / Theme class toggle ----------
  function initStyleControls() {
    const htmlEl = document.documentElement;
    const getRootFont = () => parseFloat(getComputedStyle(htmlEl).fontSize) || 16;
    const setRootFont = (px) => { htmlEl.style.fontSize = Math.min(22, Math.max(12, px)) + 'px'; };

    const incBtn = qs('#incFont') || qs('#biggerBtn');
    const decBtn = qs('#decFont') || qs('#smallerBtn');
    if (incBtn) incBtn.addEventListener('click', () => setRootFont(getRootFont() + 1));
    if (decBtn) decBtn.addEventListener('click', () => setRootFont(getRootFont() - 1));

    const themeBtn = qs('#themeToggle') || qs('#themeBtn');
    if (themeBtn) themeBtn.addEventListener('click', () => {
      document.body.classList.toggle('theme-dark');
      microPulse(themeBtn);
    });

    const tiltBtn = qs('#tiltHero') || qs('#tiltBtn');
    const heroImg = qs('#heroImg');
    if (tiltBtn && heroImg) {
      tiltBtn.addEventListener('click', () => { heroImg.classList.toggle('tilt'); microPulse(tiltBtn); });
    }
  }

// ---------- Navbar keyboard nav ----------
function initNavbarKeys() {
  const nav = qs('.navbar-nav');
  if (!nav) return;
  const links = qsa('.nav-link', nav);
  if (!links.length) return;

  document.addEventListener('keydown', (e) => {
    // текущий индекс сфокусированной ссылки
    const idx = links.indexOf(document.activeElement);

    if (e.key === 'ArrowRight') {
      e.preventDefault();
      const next = links[( (idx === -1 ? 0 : idx + 1) ) % links.length];
      next.focus();
    }
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      const prev = links[( (idx === -1 ? links.length - 1 : idx - 1 + links.length) ) % links.length];
      prev.focus();
    }
    if (e.key === 'Home') {
      e.preventDefault();
      links[0].focus();
    }
    if (e.key === 'End') {
      e.preventDefault();
      links[links.length - 1].focus();
    }
  });
}

  // ---------- Simple "show time" button (optional) ----------
  function initShowTimeBtn() {
    const btn = qs('#showTimeBtn');
    const out = qs('#timeBox');
    if (!btn) return;
    btn.addEventListener('click', () => {
      const now = new Date().toLocaleTimeString();
      out ? (out.textContent = now) : alert(now);
    });
  }

  // ---------- Reviews (static array + render) ----------
  // function initReviews() {
  //   const container = qs('#reviews');
  //   if (!container) return;

  //   const reviews = [
  //     { name: 'Айгерим', text: 'Машина чистая и удобная.' },
  //     { name: 'Максат',  text: 'Все быстро, без лишней волокиты.' },
  //     { name: 'Данияр',  text: 'Комфортно и недорого.' }
  //   ];
  //   const makeCard = (r) => `
  //     <article class="p-3 border rounded fade-in">
  //       <strong>${r.name}</strong>
  //       <p class="mb-0">${r.text}</p>
  //     </article>`;
  //   const render = (list) => { container.innerHTML = list.map(makeCard).join(''); };
  //   render(reviews);

  //   const addBtn = qs('#addReviewDemo');
  //   if (addBtn) addBtn.addEventListener('click', () => {
  //     reviews.push({ name: 'Гость', text: 'Спасибо, всё отлично!' });
  //     render(reviews);
  //     microPulse(addBtn); beep(120, 1100, 0.12);
  //   });

  //   // jQuery live filter if jQuery exists
  //   if (window.jQuery) {
  //     $('#reviewSearch').on('keyup', function () {
  //       const value = $(this).val().toLowerCase();
  //       $('#reviews article').each(function () {
  //         $(this).toggle($(this).text().toLowerCase().indexOf(value) > -1);
  //       });
  //     });
  //   }
  // }

  // ---------- Scroll progress bar (auto-create if missing) ----------
  function initScrollProgress() {
    if (!qs('#scrollProgress')) {
      const bar = createEl('div', { id: 'scrollProgress', style: `
        position:fixed; left:0; top:0; height:4px; width:0; background:linear-gradient(90deg,#0d6efd,#20c997);
        z-index:2000; transition:width .1s linear;` });
      document.body.appendChild(bar);
    }
    const onScroll = () => {
      const st = window.scrollY;
      const h  = document.documentElement.scrollHeight - innerHeight;
      const pct = h > 0 ? (st / h) * 100 : 0;
      qs('#scrollProgress').style.width = pct + '%';
    };
    document.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  // ---------- Counter animation (on first reveal) ----------
  function initCounters() {
    const nodes = qsa('.counter');
    if (!nodes.length) return;
    let done = false;
    function animate() {
      if (done) return;
      const top = nodes[0].getBoundingClientRect().top;
      if (top < innerHeight - 50) {
        nodes.forEach(n => {
          const target = +n.dataset.count || 0;
          const start = performance.now();
          const dur = 1800;
          function step(t) {
            const p = Math.min(1, (t - start) / dur);
            n.textContent = Math.floor(target * p);
            if (p < 1) requestAnimationFrame(step);
            else n.textContent = target + '+';
          }
          requestAnimationFrame(step);
        });
        done = true;
      }
    }
    document.addEventListener('scroll', animate, { passive: true });
    animate();
  }

  // ---------- Toast overlay (auto-create) ----------
function showFullToast(message, type = "info") {
  let overlay = document.getElementById("toastOverlay");
  if (!overlay) {
    overlay = document.createElement("div");
    overlay.id = "toastOverlay";
    overlay.className = "d-none";
    overlay.innerHTML = `
      <div class="toast-box text-white rounded shadow p-2 small"
           style="background: #333; position: fixed; top: 12px; left: 50%;
           transform: translateX(-50%); z-index: 2000;">
        <span id="toastMessage"></span>
      </div>`;
    document.body.appendChild(overlay);
  }

  const box = overlay.querySelector(".toast-box");
  const msg = document.getElementById("toastMessage");
  if (!box || !msg) return; // <-- защита

  // Цвета под тип уведомления
  const colors = {
    success: "linear-gradient(135deg, #198754, #0f5132)",
    error: "linear-gradient(135deg, #dc3545, #7b1422)",
    warning: "linear-gradient(135deg, #ffc107, #c69500)",
    info: "linear-gradient(135deg, #0d6efd, #004cff)",
  };

  box.style.background = colors[type] || colors.info;
  msg.textContent = message;

  overlay.classList.remove("d-none");
  requestAnimationFrame(() => overlay.classList.add("active"));
  setTimeout(() => {
    overlay.classList.remove("active");
    setTimeout(() => overlay.classList.add("d-none"), 500);
  }, 2500);
}

  // ---------- Copy to clipboard ----------
  function initCopyButton() {
    const btn = qs('#copyBtn');
    const src = qs('#copyText');
    if (!btn || !src) return;
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(src.textContent || '');
        btn.innerHTML = '<i class="bi bi-check-circle-fill text-success"></i> Скопировано!';
        showFullToast('✅ Текст скопирован в буфер обмена!', 'success');
        setTimeout(() => { btn.innerHTML = '<i class="bi bi-clipboard"></i> Копировать'; }, 1600);
      } catch {
        showFullToast('❌ Ошибка копирования!', 'error');
      }
    });
  }

  window.showFullToast = showFullToast;

// ---------- Submit spinner demo (robust IIFE version) ----------



  // ---------- Init everything ----------
  document.addEventListener('DOMContentLoaded', () => {
    initClock();
    initThemeCycler();
    initPopup();                 // создаст кнопку Subscribe в .navbar-collapse
    initFAQAccordion();
    initContactFormValidation();
    initReadMore();
    initRatings();
    initStyleControls();
    initNavbarKeys();
    initShowTimeBtn();
    // initReviews();
    initScrollProgress();
    initCounters();
    initCopyButton();
    // initLazyImages();
    // initSubmitSpinner();
  });

  // ---------- jQuery-only blocks (keep tiny & isolated) ----------
  // if (window.jQuery) {
  //   $(function () {
  //     // Live search list highlight (if liveSearch/searchList exist)
  //     $('#liveSearch').on('input', function () {
  //       const kw = $(this).val().trim();
  //       $('#searchList li').each(function () {
  //         const text = $(this).text();
  //         $(this).html(text); // reset
  //         if (kw) {
  //           const re = new RegExp(`(${kw})`, 'gi');
  //           $(this).html(text.replace(re, '<span class="highlight">$1</span>'));
  //         }
  //       });
  //     });

  //     // Autocomplete suggestions (if #suggestions present)
  //     const carNames = ['Hyundai Elantra', 'Toyota Camry', 'Kia Sportage', 'Tesla Model 3', 'BMW X5', 'Mercedes C-Class'];
  //     $('#liveSearch').on('input', function () {
  //       const value = $(this).val().toLowerCase();
  //       const sugg = $('#suggestions');
  //       if (!sugg.length) return;
  //       const list = carNames.filter(n => n.toLowerCase().includes(value));
  //       sugg.empty();
  //       if (value && list.length) {
  //         list.forEach(n => sugg.append(
  //           `<button type="button" class="list-group-item list-group-item-action suggestion-item">
  //              <i class="bi bi-car-front me-2 text-primary"></i>${n}
  //            </button>`
  //         ));
  //         sugg.fadeIn(120);
  //       } else sugg.fadeOut(100);
  //     });
  //     $(document).on('click', '.suggestion-item', function () {
  //       $('#liveSearch').val($(this).text().trim());
  //       $('#suggestions').fadeOut(120);
  //     });
  //     $(document).on('click', (e) => {
  //       if (!$(e.target).closest('#liveSearch, #suggestions').length) $('#suggestions').fadeOut(120);
  //     });
  //   });
  // }


  $(document).ready(function() {
  showFullToast("Добро пожаловать в UNDERGROUND!", "info");
});
})();

  // ---------- Lazy images (IntersectionObserver fallback) ----------
   
$(document).ready(function () {
  const lazyImages = $(".lazy-img");

  function lazyLoad() {
    const windowBottom = $(window).scrollTop() + $(window).height();

    lazyImages.each(function () {
      const img = $(this);
      const imgTop = img.offset().top;

      if (imgTop < windowBottom + 200 && !img.attr("src")) {
        img.attr("src", img.data("src"));
        img.hide().fadeIn(600); // плавное появление
      }
    });
  }

  // Загружаем при скролле и при открытии
  $(window).on("scroll", lazyLoad);
  lazyLoad();
});



// ===== SUBMIT SPINNER (plain JS, вне IIFE, надёжный) =====
(function SafeInitSubmitSpinner() {
  // запускаем только на странице контактов
  if (!/contact\.html$/i.test(location.pathname)) return;

  window.addEventListener('DOMContentLoaded', function () {
    const form = document.querySelector('#contactForm');
    if (!form || form.dataset.boundSubmit === '1') return;
    form.dataset.boundSubmit = '1';

    // найдём кнопку (поддерживает и <button>, и <input type="submit">)
    let btn = document.querySelector('#submitBtn') ||
              form.querySelector('button[type="submit"], input[type="submit"]');
    if (!btn) return;

    const isInput = btn.matches('input[type="submit"]');
    const originalHTML = isInput ? (btn.value ?? '') : (btn.innerHTML ?? '');
    const btnTextEl = btn.querySelector?.('.btn-text');
    const originalLabel = btnTextEl ? btnTextEl.textContent : (isInput ? originalHTML : originalHTML);

    const showToast = (msg) => {
      if (typeof window.showFullToast === 'function') {
        window.showFullToast(msg, 'success');
        return;
      }
      // маленький fallback, если showFullToast отсутствует
      const div = document.createElement('div');
      div.className = 'position-fixed top-0 start-50 translate-middle-x mt-3 alert alert-success shadow fade show';
      div.setAttribute('role', 'alert');
      div.style.zIndex = '2000';
      div.textContent = msg;
      document.body.appendChild(div);
      setTimeout(() => { div.classList.remove('show'); setTimeout(() => div.remove(), 180); }, 2200);
    };

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (btn.disabled) return; // защита от дабл-клика

      // включаем спиннер
      btn.disabled = true;
      if (isInput) {
        btn.value = 'Пожалуйста, подождите...';
      } else {
        btn.innerHTML = '<span class="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>Пожалуйста, подождите...';
      }

      // имитация запроса
      setTimeout(function () {
        // восстановить кнопку
        btn.disabled = false;
        if (isInput) {
          btn.value = originalLabel;
        } else {
          if (btnTextEl) btn.innerHTML = `<span class="btn-text">${originalLabel}</span>`;
          else btn.innerHTML = originalHTML;
        }

        // показать тост
        showToast('✅ Форма успешно отправлена!');
        // показать #formMsg, если есть
        const msg = document.querySelector('#formMsg');
        if (msg) {
          msg.classList.remove('d-none');
          setTimeout(() => msg.classList.add('d-none'), 2500);
        }
        // сброс формы
        form.reset();
      }, 1800);
    });

    // обработчик для reset
    const reset = document.querySelector('#resetBtn');
    if (reset) {
      reset.addEventListener('click', function () {
        form.reset();
        if (isInput) btn.value = originalLabel;
        else {
          if (btnTextEl) btn.innerHTML = `<span class="btn-text">${originalLabel}</span>`;
          else btn.innerHTML = originalHTML;
        }
        const msg = document.querySelector('#formMsg');
        if (msg) msg.classList.add('d-none');
      });
    }
  });
})();

  
// === AUTH CHECK (простая проверка авторизации на всех страницах) ===
document.addEventListener('DOMContentLoaded', () => {
  function getCurrentUser() {
    const data = localStorage.getItem('currentUser');
    if (!data) return null;
    try {
      return JSON.parse(data);
    } catch {
      return null;
    }
  }

  const user = getCurrentUser();

  // Выводим сообщение в консоль (для отладки)
  if (user && user.email) {
    console.log(`✅ Авторизован: ${user.email}`);
  } else {
    console.log('⛔ Пользователь не авторизован');
  }

  // Показываем кнопку входа (только для теста)
  if (!user) {
    const btn = document.createElement('button');
    btn.textContent = 'Войти как demo@example.com';
    btn.className = 'btn btn-outline-primary d-block mx-auto mt-3';
    btn.style.maxWidth = '300px';
    document.body.prepend(btn);

    btn.addEventListener('click', () => {
      localStorage.setItem('currentUser', JSON.stringify({ email: 'demo@example.com' }));
      alert('✅ Пользователь сохранён! Перезагрузи страницу.');
    });
  }
});

  // Если пользователь не авторизован — редирект на login.html
document.addEventListener('DOMContentLoaded', () => {
  const currentPage = location.pathname.split('/').pop();
  const user = JSON.parse(localStorage.getItem('currentUser') || 'null');

  if (!user && currentPage !== 'login.html') {
    window.location.href = 'login.html';
  }
});

// === LOGOUT / PROFILE BLOCK (имя пользователя) ===
document.addEventListener('DOMContentLoaded', () => {
  const user = JSON.parse(localStorage.getItem('currentUser') || 'null');
  const nav = document.querySelector('.navbar .container');
  if (!nav) return;

  const profileDiv = document.createElement('div');
  profileDiv.className = 'd-flex align-items-center gap-2 ms-3 text-white-50';

  if (user && user.name) {
    // Если вошёл
    profileDiv.innerHTML = `
      <span class="small">👤 ${user.name}</span>
      <button id="logoutBtn" class="btn btn-outline-light btn-sm">Выйти</button>
    `;
  } else {
    // Если не вошёл
    profileDiv.innerHTML = `
      <button id="loginBtn" class="btn btn-outline-primary btn-sm">Войти</button>
    `;
  }

  nav.appendChild(profileDiv);

  // Поведение кнопок
  const logoutBtn = document.getElementById('logoutBtn');
  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => {
      localStorage.removeItem('currentUser');
      alert('Вы вышли из аккаунта.');
      location.reload();
    });
  }

  const loginBtn = document.getElementById('loginBtn');
  if (loginBtn) {
    loginBtn.addEventListener('click', () => {
      window.location.href = 'login.html';
    });
  }
});


// Автоматический выход через 2 минуты бездействия
document.addEventListener('DOMContentLoaded', () => {
  const user = JSON.parse(localStorage.getItem('currentUser') || 'null');
  if (!user) return;

  let timer;
  const logoutAfterInactivity = () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      localStorage.removeItem('currentUser');
      alert('⏱ Сессия истекла. Авторизуйтесь снова.');
      location.reload();
    }, 120000); // 120000 мс = 2 минуты
  };

  ['click', 'mousemove', 'keydown', 'scroll'].forEach(evt =>
    document.addEventListener(evt, logoutAfterInactivity)
  );

  logoutAfterInactivity();
});

// === Приветственное уведомление после входа ===
document.addEventListener('DOMContentLoaded', () => {
  const user = JSON.parse(localStorage.getItem('currentUser') || 'null');
  if (!user || !user.name) return;

  // Проверяем, откуда пришёл пользователь (если с login.html)
  const ref = document.referrer || "";
  if (ref.includes('login.html')) {
    showWelcomeToast(user.name);
  }
});

// --- Функция показа приветственного тоста ---
function showWelcomeToast(name) {
  // Контейнер тостов
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container position-fixed top-0 end-0 p-3';
    container.style.zIndex = '2000';
    document.body.appendChild(container);
  }

  // Сам тост
  const toastEl = document.createElement('div');
  toastEl.className = 'toast align-items-center text-bg-success border-0 show shadow';
  toastEl.role = 'alert';
  toastEl.innerHTML = `
    <div class="d-flex">
      <div class="toast-body fw-semibold">
        👋 Добро пожаловать, ${name}!
      </div>
      <button type="button" class="btn-close btn-close-white me-2 m-auto" data-bs-dismiss="toast"></button>
    </div>
  `;
  container.appendChild(toastEl);

  // Удалить через 4 секунды
  setTimeout(() => toastEl.remove(), 4000);
}
document.addEventListener('DOMContentLoaded', () => {
  const protectedPages = ['cars.html', 'gallery.html', 'prices.html'];
  const current = location.pathname.split('/').pop();
  const user = JSON.parse(localStorage.getItem('currentUser') || 'null');

  if (protectedPages.includes(current) && !user) {
    alert('⛔ Вам нужно войти, чтобы просматривать эту страницу.');
    window.location.href = 'login.html';
  }
});
document.addEventListener('DOMContentLoaded', () => {
  const protectedPages = ['cars.html', 'gallery.html', 'prices.html'];
  const current = location.pathname.split('/').pop();
  const user = JSON.parse(localStorage.getItem('currentUser') || 'null');

  if (protectedPages.includes(current) && !user) {
    alert('⛔ Вам нужно войти, чтобы просматривать эту страницу.');
    window.location.href = 'login.html';
  }
});

  // === REVIEWS SYSTEM ===
(function initReviewsSystem() {
  document.addEventListener("DOMContentLoaded", () => {
    const reviewList = document.getElementById("reviewList");
    if (!reviewList) return;

    const filterLinks = document.querySelectorAll(".g-sidebar a");
    const resetBtn = document.getElementById("resetFilter");
    const sortBtns = document.querySelectorAll(".btn-outline-secondary");
    const loadMoreBtn = document.getElementById("loadMore");

    // === Загружаем отзывы из localStorage ===
    const savedReviews = JSON.parse(localStorage.getItem("userReviews") || "[]");

    // === Базовые отзывы ===
    const baseReviews = [
      { name: "Айбек", daysAgo: 2, rating: 4, topic: "обслуживание", text: "Быстрое оформление, чистая машина. Hyundai Elantra — без сюрпризов, всё честно.", model: "Elantra", tariff: "Комфорт", photo: true },
      { name: "Диана", daysAgo: 7, rating: 4, topic: "доставка", text: "Просила доставку в аэропорт — привезли вовремя. Хотелось бы мультимедиа поновее.", model: "Camry", tariff: "Бизнес", photo: true },
      { name: "Руслан", daysAgo: 21, rating: 5, topic: "состояние авто", text: "Брал Tucson для поездки за город. Отличная резина, расход нормальный.", model: "Tucson", tariff: "Кроссовер", photo: false },
      { name: "Алиса", daysAgo: 3, rating: 5, topic: "цена", text: "Цена приятно удивила. Машина в идеальном состоянии!", model: "Civic", tariff: "Эконом", photo: true },
      { name: "Данияр", daysAgo: 10, rating: 3, topic: "обслуживание", text: "Ожидал чуть быстрее обслуживание, но в целом всё нормально.", model: "Corolla", tariff: "Стандарт", photo: false },
      { name: "Жанна", daysAgo: 15, rating: 4, topic: "доставка", text: "Доставили к отелю вовремя. Машина чистая, ароматизированная.", model: "Accent", tariff: "Комфорт", photo: true },
      { name: "Ернар", daysAgo: 4, rating: 5, topic: "состояние авто", text: "Брал SUV — супер, двигатель тянет, салон чистый.", model: "Sportage", tariff: "Кроссовер", photo: false },
      { name: "Нурай", daysAgo: 30, rating: 3, topic: "цена", text: "Цены чуть выше среднего, но машины отличные.", model: "Rio", tariff: "Эконом", photo: false },
      { name: "Сабина", daysAgo: 18, rating: 4, topic: "обслуживание", text: "Сотрудники вежливые, помогли выбрать.", model: "Camry", tariff: "Бизнес", photo: true },
      { name: "Мансур", daysAgo: 1, rating: 5, topic: "доставка", text: "Привезли ровно вовремя, отличный сервис!", model: "Elantra", tariff: "Комфорт", photo: true },
      { name: "Алия", daysAgo: 5, rating: 5, topic: "цена", text: "Нашла здесь самую выгодную аренду!", model: "Tucson", tariff: "Кроссовер", photo: false },
      { name: "Бекзат", daysAgo: 12, rating: 4, topic: "состояние авто", text: "Машина почти новая, очень доволен.", model: "Civic", tariff: "Эконом", photo: true }
    ];

    // === Объединяем сохранённые и встроенные ===
    const allReviews = [
      ...savedReviews.map(r => {
        // Вычисляем сколько прошло дней с момента добавления
        let daysAgo = 0;
        if (r.date) {
          const now = new Date();
          const diff = now - new Date(r.date);
          daysAgo = Math.floor(diff / (1000 * 60 * 60 * 24));
        }
        return {
          name: r.name || "Гость",
          daysAgo,
          rating: r.rating ?? 5,
          topic: "добавленные",
          text: r.text ?? "",
          model: r.car ?? "—",
          tariff: r.tariff ?? "—",
          photo: false
        };
      }),
      ...baseReviews
    ];

    // === Состояние ===
    let currentList = [...allReviews];
    let shownCount = 3;

    // === Рендер отзывов ===
    function renderReviews(list) {
      reviewList.innerHTML = "";
      list.slice(0, shownCount).forEach((r, i) => {
        const stars = "★".repeat(r.rating) + "☆".repeat(5 - r.rating);
        const avatar = r.photo
          ? `<img src="https://picsum.photos/seed/user${i}/48/48" class="rounded-circle" width="36" height="36" alt="avatar">`
          : `<div class="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center"
              style="width:36px;height:36px;font-size:14px;">${r.name[0]?.toUpperCase() || "U"}</div>`;

        const article = document.createElement("article");
        article.className = "p-3 border rounded bg-white shadow-sm fade-in";
        article.innerHTML = `
          <div class="d-flex align-items-center gap-2 mb-1">
            ${avatar}
            <strong>${r.name}</strong>
            <span class="text-muted small ms-2">${r.daysAgo === 0 ? "только что" : r.daysAgo + " дн. назад"}</span>
          </div>
          <div class="text-warning mb-2">${stars}</div>
          <p class="mb-2">${r.text}</p>
          <div class="small text-muted">Модель: ${r.model} • Тариф: ${r.tariff}</div>
        `;
        reviewList.appendChild(article);
      });

      loadMoreBtn.style.display = shownCount >= list.length ? "none" : "";
    }

    renderReviews(currentList);

    // === Показать больше ===
    loadMoreBtn.addEventListener("click", () => {
      shownCount += 3;
      renderReviews(currentList);
    });

    // === Фильтры ===
    filterLinks.forEach(link => {
      link.addEventListener("click", e => {
        e.preventDefault();
        const keyword = link.textContent.trim().toLowerCase();
        currentList = allReviews.filter(r => r.topic.includes(keyword));
        shownCount = 3;
        renderReviews(currentList);
        filterLinks.forEach(l => l.classList.remove("fw-bold"));
        link.classList.add("fw-bold");
      });
    });

    // === Сброс ===
    if (resetBtn) {
      resetBtn.addEventListener("click", () => {
        currentList = [...allReviews];
        shownCount = 3;
        renderReviews(currentList);
        filterLinks.forEach(l => l.classList.remove("fw-bold"));
      });
    }

    // === Сортировки ===
    if (sortBtns.length >= 2) {
      const [sortNewBtn, sortPhotoBtn] = sortBtns;

      // Сначала новые
      sortNewBtn.addEventListener("click", () => {
        currentList = [...currentList].sort((a, b) => a.daysAgo - b.daysAgo);
        shownCount = 3;
        renderReviews(currentList);
      });

      // Сначала с фото
      sortPhotoBtn.addEventListener("click", () => {
        currentList = allReviews.filter(r => r.photo);
        shownCount = 3;
        renderReviews(currentList);
      });
    }
  });
})();



// === REVIEW POPUP (Оставить отзыв) ===
// === REVIEW POPUP (с рейтингом, звуком и localStorage) ===
(function initReviewPopup() {
  document.addEventListener('DOMContentLoaded', () => {
    const leaveBtn = document.getElementById('leaveReviewBtn');
    if (!leaveBtn) return;

    let overlay = document.getElementById('reviewPopup');
    if (!overlay) {
      overlay = document.createElement('div');
      overlay.id = 'reviewPopup';
      overlay.style.cssText = `
        position: fixed; inset: 0;
        display: none; justify-content: center; align-items: center;
        background: rgba(0,0,0,0.6);
        z-index: 1050;
      `;
      overlay.innerHTML = `
        <div class="bg-white rounded shadow p-4" style="width: min(500px, 90vw); position: relative;">
          <button type="button" class="btn-close position-absolute top-0 end-0 m-2" aria-label="Close"></button>
          <h5 class="mb-3">Оставить отзыв</h5>
          <form id="reviewForm" class="vstack gap-2">
            <input type="text" id="rName" class="form-control" placeholder="Ваше имя" required>
            <input type="text" id="rCar" class="form-control" placeholder="Модель авто (например, Elantra)">
            <div id="rStars" class="d-flex gap-1 mb-2"></div>
            <textarea id="rText" class="form-control" placeholder="Ваш отзыв" rows="3" required></textarea>
            <button type="submit" class="btn btn-primary">Отправить</button>
          </form>
        </div>
      `;
      document.body.appendChild(overlay);
    }

    const closePopup = () => (overlay.style.display = 'none');
    leaveBtn.addEventListener('click', e => {
      e.preventDefault();
      overlay.style.display = 'flex';
    });

    overlay.addEventListener('click', e => {
      if (e.target === overlay || e.target.classList.contains('btn-close')) closePopup();
    });

    // === Рейтинг звёздами ===
    const starsBox = overlay.querySelector('#rStars');
    let rating = 0;
    for (let i = 1; i <= 5; i++) {
      const s = document.createElement('i');
      s.className = 'bi bi-star fs-4 text-secondary';
      s.dataset.value = i;
      s.style.cursor = 'pointer';
      s.addEventListener('click', () => {
        rating = i;
        updateStars();
        beep(120, 1000 + i * 100, 0.15);
        microPulse(s);
      });
      starsBox.appendChild(s);
    }
    function updateStars() {
      starsBox.querySelectorAll('i').forEach(star => {
        const val = Number(star.dataset.value);
        star.className = val <= rating ? 'bi bi-star-fill fs-4 text-warning' : 'bi bi-star fs-4 text-secondary';
      });
    }

    // === Обработка формы ===
    const form = overlay.querySelector('#reviewForm');
    form.addEventListener('submit', e => {
      e.preventDefault();
      const name = form.querySelector('#rName').value.trim();
      const car = form.querySelector('#rCar').value.trim();
      const text = form.querySelector('#rText').value.trim();

      if (!name || !text || rating === 0) {
        showFullToast('❗ Заполните все поля и поставьте оценку!', 'warning');
        return;
      }

      const review = {
        name,
        car: car || '—',
        tariff: '—',
        text,
        rating,
        daysAgo: 0,
        date: new Date().toISOString()
      };


      // сохраняем в localStorage
      const stored = JSON.parse(localStorage.getItem('userReviews') || '[]');
      stored.unshift(review);
      localStorage.setItem('userReviews', JSON.stringify(stored));

      // показать сообщение
      showFullToast(`✅ Спасибо, ${name}! Ваш отзыв сохранён.`, 'success');

      // добавить отзыв сразу в список
      const list = document.getElementById('reviewList');
      if (list) {
        const stars = '★'.repeat(review.rating) + '☆'.repeat(5 - review.rating);
        const art = document.createElement('article');
        art.className = 'p-3 border rounded bg-white shadow-sm fade-in';
        art.innerHTML = `
          <div class="d-flex align-items-center gap-2 mb-1">
            <div class="rounded-circle bg-secondary text-white d-flex align-items-center justify-content-center"
                 style="width:36px;height:36px;">${name[0].toUpperCase()}</div>
            <strong>${name}</strong>
            <span class="text-muted small ms-2">только что</span>
          </div>
          <div class="text-warning mb-2">${stars}</div>
          <p class="mb-2">${text}</p>
          <div class="small text-muted">Модель: ${car || '—'}</div>
        `;
        list.prepend(art);
      }

      form.reset();
      rating = 0;
      updateStars();
      closePopup();
    });
  });
})();

// === LIVE SEARCH по автопарку ===
(function initLiveSearch() {
  function start() {
    const input = document.getElementById("liveSearch");
    const suggestions = document.getElementById("suggestions");
    const list = document.getElementById("searchList");

    
    console.log("✅ initLiveSearch готов, машин:", window.CARS.length);

    input.addEventListener("input", () => {
      const query = input.value.trim().toLowerCase();
      suggestions.innerHTML = "";
      list.innerHTML = "";

      if (!query) return;

      const matches = window.CARS.filter(c => c.name.toLowerCase().includes(query));

      matches.slice(0, 5).forEach(car => {
        const item = document.createElement("button");
        item.className = "list-group-item list-group-item-action text-start suggestion-item";
        item.innerHTML = `
          <div class="d-flex align-items-center gap-3">
            <img src="${car.img}" width="64" height="42" class="rounded shadow-sm">
            <div>
              <strong>${car.name}</strong><br>
              <small class="text-muted">${car.type} — ${car.price}</small>
            </div>
          </div>`;
        item.addEventListener("click", () => {
          input.value = car.name;
          suggestions.innerHTML = "";
          showCarDetails(car);
        });
        suggestions.appendChild(item);
      });
    });

    function showCarDetails(car) {
      list.innerHTML = `
        <li class="list-group-item">
          <div class="d-flex align-items-center gap-3">
            <img src="${car.img}" width="120" class="rounded shadow-sm">
            <div>
              <h5>${car.name}</h5>
              <p class="m-0 text-muted">${car.type}</p>
              <p class="fw-bold">${car.price}</p>
            </div>
          </div>
        </li>
      `;
    }
  }

  start();
})();


function openCarModal(car) {
  const modal = new bootstrap.Modal(document.getElementById('carModal'));
  document.getElementById('carModalTitle').textContent = car.name;
  document.getElementById('carModalImg').src = car.img;
  document.getElementById('carModalType').textContent = car.type;
  document.getElementById('carModalPrice').textContent = car.price;
  document.getElementById('carModalDesc').innerHTML = `
    🚗 Тип: ${car.type}<br>
    💸 Стоимость: ${car.price}<br>
    🏷️ Модель: ${car.name}
  `;
  modal.show();
  console.log("Открываю модалку:", car.name);

}





async function loadWeather(lat = 51.16, lon = 71.45) {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relative_humidity_2m&timezone=auto`;

  try {
    const res = await fetch(url);
    const data = await res.json();
    const w = data.current_weather;
    if (!w) throw new Error("Нет данных");

    // === Описание по weathercode ===
    const weatherMap = {
      0: "☀️ Ясно",
      1: "🌤 Почти ясно",
      2: "⛅ Переменная облачность",
      3: "☁️ Пасмурно",
      45: "🌫 Туман",
      48: "🌫 Морозный туман",
      51: "🌦 Слабая морось",
      61: "🌧 Лёгкий дождь",
      63: "🌧 Умеренный дождь",
      65: "🌧 Сильный дождь",
      71: "🌨 Лёгкий снег",
      73: "🌨 Умеренный снег",
      75: "❄️ Сильный снег",
      95: "⛈ Гроза",
    };
    const desc = weatherMap[w.weathercode] || `Код: ${w.weathercode}`;

    // === Получаем влажность (первое значение из hourly) ===
    const humidity = data.hourly?.relative_humidity_2m?.[0] ?? "—";

    // === Отображаем ===
    document.getElementById("weatherCity").textContent = "Astana";
    document.getElementById("weatherTemp").textContent = `${Math.round(w.temperature)}°C`;
    document.getElementById("weatherDesc").textContent = desc;

    document.getElementById("weatherInfo").innerHTML = `
      <div class="d-flex flex-column align-items-center">
        <div class="fs-5 mb-2">${desc}</div>
        <div class="fw-bold fs-2">${Math.round(w.temperature)}°C</div>
        <div class="small text-muted">Ветер: ${w.windspeed} км/ч</div>
        <div class="small text-muted">Влажность: ${humidity}%</div>
      </div>
    `;
  } catch (err) {
    console.error("Ошибка погоды:", err);
    document.getElementById("weatherBox").innerHTML =
      `<div class="text-danger small">Не удалось загрузить погоду 😔</div>`;
  }
}

document.addEventListener("DOMContentLoaded", () => loadWeather());

