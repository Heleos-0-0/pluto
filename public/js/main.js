const navToggle = document.getElementById('navToggle');
const navDrawer = document.getElementById('navDrawer');
const navBackdrop = document.getElementById('navBackdrop');
const navClose = document.getElementById('navClose');

function openNav() {
  navDrawer?.removeAttribute('hidden');
  navDrawer?.classList.add('nav-drawer--open');
  navDrawer?.setAttribute('aria-hidden', 'false');
  navToggle?.setAttribute('aria-expanded', 'true');
  document.body.classList.add('nav-open');
}

function closeNav() {
  navDrawer?.classList.remove('nav-drawer--open');
  navDrawer?.setAttribute('aria-hidden', 'true');
  navToggle?.setAttribute('aria-expanded', 'false');
  document.body.classList.remove('nav-open');
  navDrawer?.setAttribute('hidden', '');
}

navToggle?.addEventListener('click', openNav);
navClose?.addEventListener('click', closeNav);
navBackdrop?.addEventListener('click', closeNav);

navDrawer?.querySelectorAll('.nav-drawer__links a').forEach(link => {
  link.addEventListener('click', closeNav);
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeNav();
});

const revealObserver = new IntersectionObserver(
  entries => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
        revealObserver.unobserve(entry.target);
      }
    });
  },
  { threshold: 0.12, rootMargin: '0px 0px -32px 0px' }
);

document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

const contactForm = document.getElementById('contactForm');
if (contactForm) {
  contactForm.addEventListener('submit', e => {
    e.preventDefault();
    const btn = contactForm.querySelector('button[type="submit"]');
    const originalText = btn.textContent;
    btn.textContent = 'Enquiry sent — we\'ll be in touch';
    btn.disabled = true;
    contactForm.reset();
    setTimeout(() => {
      btn.textContent = originalText;
      btn.disabled = false;
    }, 4000);
  });
}
