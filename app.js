const motion = matchMedia('(prefers-reduced-motion: reduce)');
const hero = document.querySelector('.hero');
const lightToggle = document.querySelector('.light-toggle');

lightToggle.hidden = false;
lightToggle.addEventListener('click', () => {
  const isDim = hero.classList.toggle('is-dim');
  lightToggle.setAttribute('aria-pressed', isDim);
});

let pointerFrame = 0;
function resetHeroShift() {
  cancelAnimationFrame(pointerFrame);
  pointerFrame = 0;
  hero.style.removeProperty('--shift-x');
  hero.style.removeProperty('--shift-y');
}
hero.addEventListener('pointermove', (event) => {
  if (motion.matches || event.pointerType !== 'mouse' || pointerFrame) return;

  pointerFrame = requestAnimationFrame(() => {
    const bounds = hero.getBoundingClientRect();
    hero.style.setProperty('--shift-x', ((event.clientX - bounds.left) / bounds.width - 0.5) * 12 + 'px');
    hero.style.setProperty('--shift-y', ((event.clientY - bounds.top) / bounds.height - 0.5) * 9 + 'px');
    pointerFrame = 0;
  });
}, { passive: true });
hero.addEventListener('pointerleave', resetHeroShift);
motion.addEventListener('change', resetHeroShift);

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

const schedule = document.querySelector('.schedule');
const dayButtons = [...schedule.querySelectorAll('[data-day]')];
const zoneFilter = schedule.querySelector('#zone-filter');
const sessions = [...schedule.querySelectorAll('.schedule-row')];
const scheduleList = schedule.querySelector('.schedule-list');
const scheduleStatus = schedule.querySelector('#schedule-status');
const scheduleEmpty = schedule.querySelector('.schedule-empty');
let selectedDay = dayButtons[0];

function updateSchedule(animate) {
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

  if (!animate || motion.matches) return;
  scheduleList.classList.remove('is-updating');
  requestAnimationFrame(() => scheduleList.classList.add('is-updating'));
}

for (const button of dayButtons) {
  button.addEventListener('click', () => {
    if (selectedDay === button) return;

    selectedDay = button;
    updateSchedule(true);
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
