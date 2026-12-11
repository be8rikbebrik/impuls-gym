const motion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const lightToggle = document.querySelector('.light-toggle');

lightToggle.hidden = false;
lightToggle.addEventListener('click', () => {
  const isDim = hero.classList.toggle('is-dim');
  lightToggle.setAttribute('aria-pressed', isDim);
});

const assemblyToggle = hero.querySelector('.assembly-toggle');
const glyphs = [...hero.querySelectorAll('.hero-assembly .dot-type')];
const glyphTrajectories = [
  [-.53, .56, -31, 70, 1810],
  [-.19, -1.11, 29, 120, 2070],
  [.68, .79, 24, 20, 1880],
  [1.15, -1.04, -31, 30, 2220],
  [-.47, .95, -28, 240, 1800],
  [.65, -.89, 30, 260, 1920],
  [.79, .47, -21, 120, 2100],
  [1.21, -.55, 47, 400, 1740],
];
let glyphAnimations = [];

function stopAssembly() {
  for (const animation of glyphAnimations) animation.cancel();
  glyphAnimations = [];
  assemblyToggle.removeAttribute('data-playing');
  assemblyToggle.setAttribute('aria-label', 'Повторить анимацию заголовка');
}

function playAssembly() {
  stopAssembly();
  if (motion.matches) return;

  assemblyToggle.dataset.playing = '';
  assemblyToggle.setAttribute('aria-label', 'Пропустить анимацию заголовка');
  const active = glyphs.map((glyph, index) => {
    const [x, y, angle, delay, duration] = glyphTrajectories[index];
    return glyph.animate([
      {
        transform: 'translate(' + x + 'em,' + y + 'em) rotate(' + angle + 'deg) scale(.72)',
        opacity: .64, filter: 'blur(1.2px)',
        easing: 'cubic-bezier(.23,.16,.21,1)',
      },
      {
        transform: 'translate(' + x * -.034 + 'em,' + y * -.034 + 'em) rotate(' + angle * -.035 + 'deg)',
        opacity: 1, filter: 'blur(0)', offset: .86,
      },
      { transform: 'none', opacity: 1, filter: 'blur(0)' },
    ], { delay, duration, fill: 'both' });
  });
  glyphAnimations = active;
  Promise.allSettled(active.map((animation) => animation.finished)).then(() => {
    if (glyphAnimations === active) stopAssembly();
  });
}

if (Element.prototype.animate) {
  assemblyToggle.hidden = motion.matches;
  assemblyToggle.addEventListener('click', () => {
    if (glyphAnimations.length) {
      stopAssembly();
    } else {
      playAssembly();
    }
  });
  motion.addEventListener('change', () => {
    stopAssembly();
    assemblyToggle.hidden = motion.matches;
  });
  if (!motion.matches && (!location.hash || location.hash === '#top')) playAssembly();
}

let pointerFrame = 0;
function resetHeroShift() {
  cancelAnimationFrame(pointerFrame);
  pointerFrame = 0;
  hero.style.removeProperty('--shift-x');
  hero.style.removeProperty('--shift-y');
}
const stage = hero.querySelector('.hero-stage');
stage.addEventListener('pointermove', (event) => {
  if (motion.matches || event.pointerType !== 'mouse' || pointerFrame) return;

  pointerFrame = requestAnimationFrame(() => {
    const bounds = stage.getBoundingClientRect();
    hero.style.setProperty('--shift-x', ((event.clientX - bounds.left) / bounds.width - 0.5) * 26 + 'px');
    hero.style.setProperty('--shift-y', ((event.clientY - bounds.top) / bounds.height - 0.5) * 18 + 'px');
    pointerFrame = 0;
  });
}, { passive: true });
stage.addEventListener('pointerleave', resetHeroShift);
motion.addEventListener('change', resetHeroShift);

if ('IntersectionObserver' in window) {
  const heroObserver = new IntersectionObserver(([entry]) => {
    document.documentElement.classList.toggle('hero-out-of-view', !entry.isIntersecting);
  });
  heroObserver.observe(hero);
}

if ('IntersectionObserver' in window && !motion.matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;

      entry.target.classList.remove('reveal-pending');
      entry.target.classList.add('revealed');
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -18px' });

  for (const section of document.querySelectorAll('[data-reveal]')) {
    if (section.getBoundingClientRect().top < innerHeight) continue;

    section.classList.add('reveal-pending');
    observer.observe(section);
  }
}

const nav = document.querySelector('.nav');
const navSections = [...nav.querySelectorAll('a')].map((link) => ({
  link,
  section: document.querySelector(link.hash),
}));
let currentNavLink;
let hoveredNavLink;
let navFrame;

const markerLeft = { value: 0, target: 0, speed: 0 };
const markerWidth = { value: 0, target: 0, speed: 0 };
let markerFrame;
let markerTime;

function drawNavMarker() {
  nav.style.setProperty('--marker-x', markerLeft.value + 'px');
  nav.style.setProperty('--marker-width', markerWidth.value + 'px');
}

function animateNavMarker(time) {
  const elapsed = Math.min((time - markerTime) / 1000, 1 / 30);
  markerTime = time;
  const iterations = Math.max(1, Math.ceil(elapsed * 120));
  const step = elapsed / iterations;
  let resting = true;
  for (const axis of [markerLeft, markerWidth]) {
    for (let iteration = 0; iteration < iterations; iteration += 1) {
      axis.speed += ((axis.target - axis.value) * 272 - axis.speed * 26) * step;
      axis.value += axis.speed * step;
    }
    if (Math.abs(axis.target - axis.value) > .12 || Math.abs(axis.speed) > 1) resting = false;
  }

  if (resting) {
    for (const axis of [markerLeft, markerWidth]) {
      axis.value = axis.target;
      axis.speed = 0;
    }
  }
  drawNavMarker();
  markerFrame = resting ? null : requestAnimationFrame(animateNavMarker);
}

function positionNavMarker() {
  const link = hoveredNavLink || currentNavLink;
  const wasVisible = nav.classList.contains('has-marker');
  nav.classList.toggle('has-marker', Boolean(link));
  if (!link) return;

  markerLeft.target = link.offsetLeft;
  markerWidth.target = link.offsetWidth;
  if (!wasVisible || motion.matches) {
    cancelAnimationFrame(markerFrame);
    markerFrame = null;
    for (const axis of [markerLeft, markerWidth]) {
      axis.value = axis.target;
      axis.speed = 0;
    }
    drawNavMarker();
    return;
  }

  if (!markerFrame) {
    markerTime = performance.now();
    markerFrame = requestAnimationFrame(animateNavMarker);
  }
}

function updateNavigation() {
  navFrame = null;
  const headerBottom = nav.closest('header').getBoundingClientRect().bottom;
  const activeSection = navSections.findLast(({ section }) => section.getBoundingClientRect().top <= headerBottom + 48);
  if (currentNavLink === activeSection?.link) return;

  currentNavLink?.removeAttribute('aria-current');
  currentNavLink = activeSection?.link;
  currentNavLink?.setAttribute('aria-current', 'location');
  positionNavMarker();
}

for (const { link } of navSections) {
  link.addEventListener('pointerenter', (event) => {
    if (event.pointerType !== 'mouse') return;

    hoveredNavLink = link;
    positionNavMarker();
  });
}
nav.addEventListener('pointerleave', () => {
  hoveredNavLink = undefined;
  positionNavMarker();
});
window.addEventListener('scroll', () => {
  if (!navFrame) navFrame = requestAnimationFrame(updateNavigation);
}, { passive: true });
window.addEventListener('resize', () => {
  positionNavMarker();
  updateNavigation();
});
motion.addEventListener('change', positionNavMarker);
updateNavigation();

const zoneGrid = document.querySelector('.zone-grid');
const zoneChoices = [...zoneGrid.querySelectorAll('.zone-choice')];
let activeZone = zoneChoices[0];
let gestureStart;
let lastSwipe = -Infinity;

function selectZone(choice, touch = false) {
  if (!choice || activeZone === choice) return;

  activeZone.setAttribute('aria-pressed', 'false');
  activeZone.closest('.zone-card').classList.remove('is-active');
  activeZone = choice;
  choice.setAttribute('aria-pressed', 'true');
  choice.closest('.zone-card').classList.add('is-active');
  if (touch && !motion.matches) navigator.vibrate?.(9);
}

for (const choice of zoneChoices) {
  choice.hidden = false;
  choice.addEventListener('click', (event) => {
    if (event.detail && performance.now() - lastSwipe < 350) return;

    selectZone(choice, event.pointerType === 'touch');
  });
}
zoneGrid.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch' || event.target.closest('.zone-link')) return;

  gestureStart = { x: event.clientX, y: event.clientY, id: event.pointerId };
});
zoneGrid.addEventListener('pointerup', (event) => {
  if (event.pointerId !== gestureStart?.id) return;

  const { x, y } = gestureStart;
  gestureStart = undefined;
  const distance = event.clientX - x;
  if (Math.abs(distance) < 48 || Math.abs(distance) < Math.abs(event.clientY - y) * 1.5) return;

  lastSwipe = performance.now();
  selectZone(zoneChoices[zoneChoices.indexOf(activeZone) - Math.sign(distance)], true);
});
zoneGrid.addEventListener('pointercancel', () => { gestureStart = undefined; });
zoneGrid.classList.add('is-interactive');

const schedule = document.querySelector('.schedule');
const dayButtons = [...schedule.querySelectorAll('[data-day]')];
const zoneFilter = schedule.querySelector('#zone-filter');
const sessions = [...schedule.querySelectorAll('.schedule-row')];
const days = schedule.querySelector('.days');
const scheduleStatus = schedule.querySelector('#schedule-status');
const scheduleEmpty = schedule.querySelector('.schedule-empty');
let selectedDay = dayButtons[0];
let scheduleAnimations = [];

function updateSchedule(animate, direction = 1) {
  days.style.setProperty('--current-day', selectedDay.dataset.day);
  for (const animation of scheduleAnimations) animation.cancel();
  scheduleAnimations = [];

  for (const button of dayButtons) {
    button.setAttribute('aria-pressed', button === selectedDay);
  }

  let count = 0;
  for (const session of sessions) {
    const dayMatches = session.dataset.sessionDay === selectedDay.dataset.day;
    const zoneMatches = !zoneFilter.value || session.dataset.sessionZone === zoneFilter.value;
    session.hidden = !(dayMatches && zoneMatches);
    if (!session.hidden) count += 1;
  }

  scheduleEmpty.hidden = count > 0;
  const dayName = selectedDay.getAttribute('aria-label');
  scheduleStatus.textContent = dayName + '. Занятий по выбранным параметрам: ' + count + '.';

  if (!animate || motion.matches || !Element.prototype.animate) return;

  const visibleItems = sessions.filter((session) => !session.hidden);
  if (!visibleItems.length) visibleItems.push(scheduleEmpty);
  scheduleAnimations = visibleItems.map((item, index) => item.animate([
    { opacity: 0, transform: 'translateX(' + direction * 22 + 'px)', filter: 'blur(2px)' },
    { opacity: 1, transform: 'translateX(0)', filter: 'blur(0)' },
  ], {
    duration: 430,
    delay: index * 55,
    easing: 'cubic-bezier(.2,.75,.23,1)',
    fill: 'backwards',
  }));
}

for (const button of dayButtons) {
  button.addEventListener('click', () => {
    if (selectedDay === button) return;

    const direction = button.dataset.day > selectedDay.dataset.day ? 1 : -1;
    selectedDay = button;
    updateSchedule(true, direction);
  });
}
zoneFilter.addEventListener('change', () => updateSchedule(true));

for (const link of document.querySelectorAll('[data-zone]')) {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;

    zoneFilter.value = link.dataset.zone;
    const matchingSessions = sessions.filter((session) => session.dataset.sessionZone === zoneFilter.value);
    const dayIsAvailable = matchingSessions.some((session) => session.dataset.sessionDay === selectedDay.dataset.day);
    if (!dayIsAvailable && matchingSessions.length) {
      selectedDay = dayButtons.find((button) => button.dataset.day === matchingSessions[0].dataset.sessionDay);
    }
    updateSchedule(false);
  });
}

schedule.querySelector('.schedule-controls').hidden = false;
schedule.dataset.ready = '';
updateSchedule(false);

const booking = document.querySelector('.booking');
const visitButton = document.querySelector('.visit button[data-book]');

if (typeof booking.showModal === 'function') {
  const bookingForm = booking.querySelector('form');
  const zoneSelect = booking.querySelector('#booking-zone');
  const formPanel = booking.querySelector('.booking-form');
  const context = booking.querySelector('.booking-context');
  const success = booking.querySelector('.booking-success');
  const successTitle = success.querySelector('h2');
  const result = booking.querySelector('.booking-result');
  let opener;
  let sessionLabel;
  let sessionZone;

  function updateBookingContext() {
    if (sessionLabel && zoneSelect.value === sessionZone) {
      context.textContent = sessionLabel + ' · МСК';
      return;
    }
    context.textContent = opener.dataset.plan
      ? 'Пробный визит по тарифу «' + opener.dataset.plan + '».'
      : 'Познакомься с одной из зон клуба.';
  }

  for (const trigger of document.querySelectorAll('[data-book]')) {
    trigger.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;

      event.preventDefault();
      opener = trigger;
      const row = trigger.closest('.schedule-row');
      sessionZone = row?.dataset.sessionZone;
      sessionLabel = row
        ? [row.querySelector('h3').textContent, row.querySelector('.schedule-weekday').textContent, row.querySelector('time').textContent].join(' · ')
        : '';
      zoneSelect.value = sessionZone || zoneSelect.options[0].value;
      booking.setAttribute('aria-labelledby', 'booking-title');
      formPanel.hidden = false;
      success.hidden = true;
      updateBookingContext();
      booking.showModal();
      zoneSelect.focus();
    });
  }

  zoneSelect.addEventListener('change', updateBookingContext);
  bookingForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const choice = sessionLabel && zoneSelect.value === sessionZone
      ? sessionLabel + ' · МСК'
      : zoneSelect.selectedOptions[0].textContent;
    result.textContent = choice + '. Твой выбор остался в этом окне.';
    formPanel.hidden = true;
    success.hidden = false;
    booking.setAttribute('aria-labelledby', 'booking-success-title');
    successTitle.focus();
  });
  booking.querySelector('.close-dialog').addEventListener('click', () => booking.close());
  booking.querySelector('.finish-dialog').addEventListener('click', () => booking.close());
  booking.addEventListener('close', () => opener?.focus({ preventScroll: true }));
  visitButton.hidden = false;
}
