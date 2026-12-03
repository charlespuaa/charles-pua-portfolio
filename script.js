/* Vanilla JavaScript. No dependencies, build step, tracking, or backend. */
(() => {
  'use strict';
  const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');

  const menuButton = document.querySelector('.menu-toggle');
  const navigation = document.getElementById('site-nav');
  const pages = [...document.querySelectorAll('[data-page]')];
  const sectionLinks = [...document.querySelectorAll('nav [data-section]')];
  const pageTitles = {
    home: 'Charles Pua — Web, Mobile & Hardware',
    pickape: 'PicKape — Charles Pua',
    etier: 'ETIER — Charles Pua'
  };
  let activePage = 'home';

  function closeMenu(returnFocus = false) {
    menuButton.setAttribute('aria-expanded', 'false');
    navigation.removeAttribute('data-open');
    if (returnFocus) menuButton.focus();
  }

  menuButton.addEventListener('click', () => {
    const opening = menuButton.getAttribute('aria-expanded') !== 'true';
    menuButton.setAttribute('aria-expanded', String(opening));
    navigation.toggleAttribute('data-open', opening);
    if (opening) navigation.setAttribute('data-open', 'true');
  });
  navigation.addEventListener('click', event => {
    if (event.target.closest('a')) closeMenu();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menuButton.getAttribute('aria-expanded') === 'true') closeMenu(true);
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.site-header')) closeMenu();
  });
  const desktop = window.matchMedia('(min-width: 681px)');
  desktop.addEventListener('change', event => { if (event.matches) closeMenu(); });

  function animatePage(view) {
    if (motionPreference.matches) return;
    view.classList.remove('page-enter');
    void view.offsetWidth;
    view.classList.add('page-enter');
    view.addEventListener('animationend', () => view.classList.remove('page-enter'), { once: true });
  }
  const progress = document.querySelector('.reading-progress span');
  let progressScheduled = false;
  function updateProgress() {
    if (progressScheduled) return;
    progressScheduled = true;
    requestAnimationFrame(() => {
      const range = document.documentElement.scrollHeight - innerHeight;
      const ratio = range > 0 ? Math.min(1, Math.max(0, scrollY / range)) : 0;
      progress.style.transform = `scaleX(${ratio})`;
      progressScheduled = false;
    });
  }
  window.addEventListener('scroll', updateProgress, { passive: true });
  window.addEventListener('resize', updateProgress, { passive: true });
  window.addEventListener('load', updateProgress, { once: true });

  function syncRoute(initial = false) {
    const originalHash = window.location.hash.slice(1);
    const hash = originalHash === 'credentials' ? 'recognition' : originalHash;
    const project = hash.startsWith('project/') ? hash.slice(8) : '';
    const page = ['pickape', 'etier'].includes(project) ? project : 'home';
    const previousPage = activePage;
    activePage = page;
    document.querySelectorAll('video').forEach(video => video.pause());
    pages.forEach(view => { view.hidden = view.dataset.page !== page; });
    document.title = pageTitles[page];
    document.body.dataset.currentPage = page;
    closeMenu();
    if (page !== 'home') {
      sectionLinks.forEach(link => link.removeAttribute('aria-current'));
      document.querySelector('nav [data-section="work"]').setAttribute('aria-current', 'location');
      window.scrollTo({ top: 0, behavior: 'instant' });
      document.getElementById(`${page}-heading`).focus({ preventScroll: true });
    } else if (previousPage !== 'home' || initial || originalHash === 'credentials') {
      const target = document.getElementById(hash || 'home');
      if (target && !hash.startsWith('project/')) {
        requestAnimationFrame(() => target.scrollIntoView({ behavior: 'instant', block: 'start' }));
      } else window.scrollTo({ top: 0, behavior: 'instant' });
      if (!initial) {
        const focusTarget = target?.querySelector('h2,h1') || target || document.getElementById('hero-heading');
        focusTarget.setAttribute('tabindex', '-1');
        focusTarget.focus({ preventScroll: true });
      }
    }
    if (page === 'home' && (!hash || hash === 'home')) sectionLinks.forEach(link => link.removeAttribute('aria-current'));
    if (previousPage !== page) animatePage(document.querySelector(`[data-page="${page}"]`));
    updateProgress();
  }
  window.addEventListener('hashchange', () => syncRoute());
  document.addEventListener('click', event => {
    const link = event.target.closest('a[href^="#"]');
    if (link && link.hash === window.location.hash && link.hash.startsWith('#project/')) {
      event.preventDefault();
      syncRoute();
    }
  });

  /* Progressive section indicator; it does not change browser history. */
  if ('IntersectionObserver' in window) {
    const sectionObserver = new IntersectionObserver(entries => {
      if (activePage !== 'home') return;
      const visible = entries.filter(entry => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio);
      if (visible.length) sectionLinks.forEach(link => {
        if (link.dataset.section === visible[0].target.id) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    }, { rootMargin: '-15% 0px -50% 0px', threshold: [0, .15, .35] });
    ['work', 'about', 'recognition', 'certifications', 'contact'].forEach(id => sectionObserver.observe(document.getElementById(id)));
  }

  const email = 'charlespuasdf@gmail.com';
  const status = document.getElementById('copy-status');
  let statusTimeout;
  document.querySelector('[data-copy-email]').addEventListener('click', async () => {
    let copied = false;
    try {
      await navigator.clipboard.writeText(email);
      copied = true;
    } catch (_) {
      const field = document.createElement('textarea');
      field.value = email;
      field.setAttribute('readonly', '');
      field.style.cssText = 'position:fixed;top:0;left:-9999px;';
      document.body.append(field);
      field.select();
      try { copied = document.execCommand('copy'); } catch (_) { /* Manual selection remains available. */ }
      field.remove();
    }
    clearTimeout(statusTimeout);
    status.textContent = copied ? 'Email address copied.' : 'Select and copy the email address above.';
    status.hidden = false;
    statusTimeout = setTimeout(() => { status.hidden = true; }, 3500);
  });

  /* Native image dialog: full-resolution images, keyboard navigation, and focus restoration. */
  const imageDialog = document.getElementById('media-dialog');
  const expandedImage = document.getElementById('media-dialog-image');
  const imageCaption = document.getElementById('media-dialog-caption');
  const previousImage = imageDialog.querySelector('.media-previous');
  const nextImage = imageDialog.querySelector('.media-next');
  let gallery = [];
  let galleryIndex = 0;
  let imageOpener;

  function showGalleryImage(index) {
    galleryIndex = (index + gallery.length) % gallery.length;
    const link = gallery[galleryIndex];
    expandedImage.src = link.href;
    expandedImage.alt = link.querySelector('img').alt;
    imageCaption.textContent = link.dataset.caption || expandedImage.alt;
    const viewerTitle = link.dataset.viewerTitle || (link.dataset.gallery === 'system' ? 'System capture' : 'PicKape / Recognition');
    imageDialog.dataset.gallery = link.dataset.gallery || '';
    document.getElementById('media-dialog-label').textContent = gallery.length > 1 ? `${viewerTitle} · ${galleryIndex + 1} / ${gallery.length}` : viewerTitle;
    previousImage.disabled = nextImage.disabled = gallery.length < 2;
  }
  document.querySelectorAll('[data-lightbox]').forEach(link => {
    link.addEventListener('click', event => {
      if (typeof imageDialog.showModal !== 'function' || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      imageOpener = link;
      gallery = [...document.querySelectorAll('[data-lightbox]')].filter(item => item.dataset.gallery === link.dataset.gallery);
      showGalleryImage(gallery.indexOf(link));
      imageDialog.showModal();
      document.body.classList.add('media-open');
      imageDialog.querySelector('.media-close').focus();
    });
  });
  imageDialog.querySelector('.media-close').addEventListener('click', () => imageDialog.close());
  previousImage.addEventListener('click', () => showGalleryImage(galleryIndex - 1));
  nextImage.addEventListener('click', () => showGalleryImage(galleryIndex + 1));
  imageDialog.addEventListener('keydown', event => {
    if (gallery.length > 1 && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      showGalleryImage(galleryIndex + (event.key === 'ArrowRight' ? 1 : -1));
    }
  });
  imageDialog.addEventListener('click', event => {
    if (event.target !== imageDialog) return;
    const bounds = imageDialog.getBoundingClientRect();
    if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) imageDialog.close();
  });
  imageDialog.addEventListener('close', () => {
    document.body.classList.remove('media-open');
    expandedImage.removeAttribute('src');
    if (imageOpener && !imageOpener.closest('[data-page][hidden]')) imageOpener.focus({ preventScroll: true });
  });
  window.addEventListener('hashchange', () => { if (imageDialog.open) imageDialog.close(); });
  document.querySelectorAll('.demo-details').forEach(details => {
    details.addEventListener('toggle', () => {
      if (!details.open) details.querySelector('video').pause();
      updateProgress();
    });
  });

  /* Content remains visible if motion APIs or JavaScript are unavailable. */
  const revealTargets = [...document.querySelectorAll('[data-reveal]')];
  let revealObserver;
  if (!motionPreference.matches && 'IntersectionObserver' in window) {
    revealObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('is-revealed');
        revealObserver.unobserve(entry.target);
      });
    }, { threshold: .06, rootMargin: '0px 0px -24px 0px' });
    revealTargets.forEach(target => revealObserver.observe(target));
    document.documentElement.classList.add('has-motion');
  }
  motionPreference.addEventListener('change', event => {
    if (event.matches) {
      document.documentElement.classList.remove('has-motion');
      revealObserver?.disconnect();
      revealTargets.forEach(target => target.classList.add('is-revealed'));
    }
  });
  document.querySelectorAll('.learning-credentials, .credential-id-details').forEach(details => {
    details.addEventListener('toggle', updateProgress);
  });
  syncRoute(true);
})();
