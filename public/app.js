(function () {
  const state = {
    category: 'All',
    pace: 'All',
    query: '',
    destinations: [],
  };

  const gridEl = document.getElementById('destinations-grid');
  const statusEl = document.getElementById('destinations-status');
  const categoryTabs = document.querySelectorAll('.category-tab');
  const searchInput = document.getElementById('search-input');
  const heroSearchForm = document.getElementById('hero-search-form');
  const heroSearchInput = document.getElementById('hero-search-input');
  const paceSelect = document.getElementById('pace-select');
  const destinationSelect = document.getElementById('inq-destination');

  const menuToggle = document.getElementById('menu-toggle');
  const mobileNav = document.getElementById('mobile-nav');

  const modal = document.getElementById('destination-modal');
  const modalBody = document.getElementById('modal-body');
  const modalClose = document.getElementById('modal-close');

  const inquiryForm = document.getElementById('inquiry-form');
  const inquirySuccess = document.getElementById('inquiry-success');
  const successMessage = document.getElementById('success-message');
  const successRef = document.getElementById('success-ref');
  const resetInquiryBtn = document.getElementById('reset-inquiry-btn');
  const formBanner = document.getElementById('form-banner');
  const submitBtn = document.getElementById('submit-btn');

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function debounce(fn, delay) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      timer = setTimeout(() => fn.apply(this, args), delay);
    };
  }

  async function fetchDestinations() {
    const params = new URLSearchParams();
    if (state.category !== 'All') params.set('category', state.category);
    if (state.pace !== 'All') params.set('pace', state.pace);
    if (state.query.trim()) params.set('q', state.query.trim());

    statusEl.textContent = 'Updating destinations...';

    try {
      const res = await fetch(`/api/destinations?${params.toString()}`);
      if (!res.ok) throw new Error('Failed to load destinations');
      const data = await res.json();
      state.destinations = data.destinations || [];
      renderDestinations(state.destinations);
    } catch (err) {
      statusEl.textContent = '';
      gridEl.innerHTML = `
        <div class="empty-state">
          <p>Unable to load destinations right now. Please refresh or try again shortly.</p>
        </div>
      `;
    }
  }

  async function populateDestinationOptions() {
    try {
      const res = await fetch('/api/destinations');
      if (!res.ok) return;
      const data = await res.json();
      const destinations = data.destinations || [];
      destinations.forEach((dest) => {
        const option = document.createElement('option');
        option.value = dest.name;
        option.textContent = `${dest.name} (${dest.country})`;
        destinationSelect.appendChild(option);
      });
    } catch (_err) {
      // Fallback: Custom / Undecided remains available
    }
  }

  function renderDestinations(items) {
    const count = items.length;
    statusEl.textContent =
      count === 1
        ? 'Showing 1 curated destination'
        : `Showing ${count} curated destinations`;

    if (count === 0) {
      gridEl.innerHTML = `
        <div class="empty-state">
          <p>No destinations match those filters. Try clearing your search or choosing All Places.</p>
        </div>
      `;
      return;
    }

    gridEl.innerHTML = items
      .map(
        (dest) => `
        <article class="dest-card">
          <div class="dest-media">
            <img src="${escapeHtml(dest.image)}" alt="${escapeHtml(dest.imageAlt)}" loading="lazy" />
            <span class="dest-badge">${escapeHtml(dest.category)}</span>
          </div>
          <div class="dest-body">
            <div class="dest-meta">
              <span>${escapeHtml(dest.country)} &middot; ${escapeHtml(dest.duration)}</span>
              <span>${escapeHtml(dest.pace)}</span>
            </div>
            <h3 class="dest-title">${escapeHtml(dest.name)}</h3>
            <p class="dest-tagline">${escapeHtml(dest.tagline)}</p>
            <div class="dest-crowd">
              <strong>Rhythm:</strong> ${escapeHtml(dest.crowdIndex)}
            </div>
            <div class="dest-actions">
              <button type="button" class="btn btn-secondary" data-view-slug="${escapeHtml(dest.slug)}">
                View Details
              </button>
              <button type="button" class="btn btn-primary" data-inquire-name="${escapeHtml(dest.name)}">
                Inquire
              </button>
            </div>
          </div>
        </article>
      `
      )
      .join('');
  }

  function openDestinationModal(slug) {
    const dest = state.destinations.find((d) => d.slug === slug);
    if (!dest) return;

    const highlightsHtml = (dest.highlights || [])
      .map((item) => `<li>${escapeHtml(item)}</li>`)
      .join('');

    modalBody.innerHTML = `
      <img src="${escapeHtml(dest.image)}" alt="${escapeHtml(dest.imageAlt)}" class="modal-hero-img" />
      <div class="modal-content">
        <div class="modal-meta">
          <span>${escapeHtml(dest.category)}</span>
          <span>&bull;</span>
          <span>${escapeHtml(dest.country)}, ${escapeHtml(dest.region)}</span>
        </div>
        <h2 id="modal-title" class="modal-title">${escapeHtml(dest.name)}</h2>
        <p class="modal-desc">${escapeHtml(dest.description)}</p>

        <div class="modal-facts">
          <div class="modal-fact">
            <span>Best Season</span>
            <strong>${escapeHtml(dest.bestSeason)}</strong>
          </div>
          <div class="modal-fact">
            <span>Suggested Stay</span>
            <strong>${escapeHtml(dest.duration)}</strong>
          </div>
          <div class="modal-fact">
            <span>Pace</span>
            <strong>${escapeHtml(dest.pace)}</strong>
          </div>
        </div>

        <h3 style="margin: 0 0 0.5rem; font-size: 1rem; color: var(--text-forest);">Curated Highlights</h3>
        <ul class="modal-highlights">${highlightsHtml}</ul>

        <button type="button" class="btn btn-primary btn-full" id="modal-inquire-btn">
          Inquire About ${escapeHtml(dest.name)}
        </button>
      </div>
    `;

    modal.hidden = false;
    document.body.style.overflow = 'hidden';

    const modalInquireBtn = document.getElementById('modal-inquire-btn');
    modalInquireBtn.addEventListener('click', () => {
      closeDestinationModal();
      selectDestinationAndScroll(dest.name);
    });

    modalClose.focus();
  }

  function closeDestinationModal() {
    modal.hidden = true;
    document.body.style.overflow = '';
  }

  function selectDestinationAndScroll(destName) {
    const matchingOption = Array.from(destinationSelect.options).find(
      (opt) => opt.value === destName
    );
    if (matchingOption) {
      destinationSelect.value = destName;
    }
    const inquireSection = document.getElementById('inquire');
    inquireSection.scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => {
      document.getElementById('inq-name').focus();
    }, 350);
  }

  // Event Listeners: Filters
  categoryTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      categoryTabs.forEach((t) => {
        t.classList.remove('is-active');
        t.setAttribute('aria-selected', 'false');
      });
      tab.classList.add('is-active');
      tab.setAttribute('aria-selected', 'true');
      state.category = tab.dataset.category || 'All';
      fetchDestinations();
    });
  });

  searchInput.addEventListener(
    'input',
    debounce((e) => {
      state.query = e.target.value;
      fetchDestinations();
    }, 220)
  );

  if (heroSearchForm && heroSearchInput) {
    heroSearchForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const q = heroSearchInput.value.trim();
      state.query = q;
      searchInput.value = q;
      fetchDestinations();
      const destSection = document.getElementById('destinations');
      if (destSection) {
        destSection.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  paceSelect.addEventListener('change', (e) => {
    state.pace = e.target.value;
    fetchDestinations();
  });

  // Grid delegation for View Details & Inquire
  gridEl.addEventListener('click', (e) => {
    const viewBtn = e.target.closest('[data-view-slug]');
    if (viewBtn) {
      openDestinationModal(viewBtn.dataset.viewSlug);
      return;
    }

    const inquireBtn = e.target.closest('[data-inquire-name]');
    if (inquireBtn) {
      selectDestinationAndScroll(inquireBtn.dataset.inquireName);
    }
  });

  // Modal close handlers
  modalClose.addEventListener('click', closeDestinationModal);
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeDestinationModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden) {
      closeDestinationModal();
    }
  });

  // Mobile nav toggle
  const iconMenu = menuToggle.querySelector('.icon-menu');
  const iconClose = menuToggle.querySelector('.icon-close');

  function setMobileNavOpen(isOpen) {
    menuToggle.setAttribute('aria-expanded', String(isOpen));
    menuToggle.setAttribute(
      'aria-label',
      isOpen ? 'Close navigation menu' : 'Open navigation menu'
    );
    mobileNav.hidden = !isOpen;
    if (iconMenu && iconClose) {
      iconMenu.hidden = isOpen;
      iconClose.hidden = !isOpen;
    }
  }

  menuToggle.addEventListener('click', () => {
    const isCurrentlyOpen = menuToggle.getAttribute('aria-expanded') === 'true';
    setMobileNavOpen(!isCurrentlyOpen);
  });

  mobileNav.addEventListener('click', (e) => {
    if (e.target.matches('a')) {
      setMobileNavOpen(false);
    }
  });

  document.addEventListener('keydown', (e) => {
    if (
      e.key === 'Escape' &&
      menuToggle.getAttribute('aria-expanded') === 'true'
    ) {
      setMobileNavOpen(false);
      menuToggle.focus();
    }
  });

  // Inquiry Form Validation & Submission
  const fieldElements = {
    name: document.getElementById('inq-name'),
    email: document.getElementById('inq-email'),
    destination: destinationSelect,
    travelDates: document.getElementById('inq-dates'),
    partySize: document.getElementById('inq-party'),
    message: document.getElementById('inq-message'),
  };

  function setFieldError(field, msg) {
    const errEl = document.getElementById(`err-${field}`);
    const inputEl = fieldElements[field];
    if (errEl) errEl.textContent = msg;
    if (inputEl) {
      inputEl.classList.add('is-invalid');
      inputEl.setAttribute('aria-invalid', 'true');
    }
  }

  function clearFormErrors() {
    Object.keys(fieldElements).forEach((field) => {
      const errEl = document.getElementById(`err-${field}`);
      const inputEl = fieldElements[field];
      if (errEl) errEl.textContent = '';
      if (inputEl) {
        inputEl.classList.remove('is-invalid');
        inputEl.removeAttribute('aria-invalid');
      }
    });
    formBanner.hidden = true;
    formBanner.textContent = '';
  }

  inquiryForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    clearFormErrors();

    const payload = {
      name: fieldElements.name.value.trim(),
      email: fieldElements.email.value.trim(),
      destination: fieldElements.destination.value.trim(),
      travelDates: fieldElements.travelDates.value.trim(),
      partySize: Number(fieldElements.partySize.value),
      travelPace: document.getElementById('inq-pace').value,
      message: fieldElements.message.value.trim(),
    };

    const invalidFields = [];
    if (payload.name.length < 2) {
      setFieldError('name', 'Please enter your name (at least 2 characters).');
      invalidFields.push(fieldElements.name);
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(payload.email)) {
      setFieldError('email', 'Please enter a valid email address.');
      invalidFields.push(fieldElements.email);
    }
    if (!payload.destination) {
      setFieldError('destination', 'Please select a destination.');
      invalidFields.push(fieldElements.destination);
    }
    if (payload.travelDates.length < 3) {
      setFieldError('travelDates', 'Please enter your preferred travel dates.');
      invalidFields.push(fieldElements.travelDates);
    }
    if (!Number.isInteger(payload.partySize) || payload.partySize < 1 || payload.partySize > 20) {
      setFieldError('partySize', 'Party size must be between 1 and 20 travelers.');
      invalidFields.push(fieldElements.partySize);
    }
    if (payload.message.length < 10) {
      setFieldError('message', 'Please include a short message (at least 10 characters).');
      invalidFields.push(fieldElements.message);
    }

    if (invalidFields.length > 0) {
      invalidFields[0].focus();
      return;
    }

    submitBtn.disabled = true;
    submitBtn.textContent = 'Sending Inquiry...';

    try {
      const res = await fetch('/api/inquiries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || data.received !== true || !data.inquiry || !data.inquiry.referenceId) {
        if (data && data.errors) {
          Object.entries(data.errors).forEach(([key, msg]) => {
            setFieldError(key, msg);
          });
        } else {
          formBanner.textContent =
            (data && data.error) || 'The server could not confirm your inquiry. Please try again.';
          formBanner.hidden = false;
        }
        return;
      }

      inquiryForm.hidden = true;
      inquirySuccess.hidden = false;
      successMessage.textContent = `Thank you, ${payload.name}. Our route specialist has received your inquiry for ${data.inquiry.destination}.`;
      successRef.textContent = data.inquiry.referenceId;
    } catch (_err) {
      formBanner.textContent =
        'Network error while sending your inquiry. Please try again.';
      formBanner.hidden = false;
    } finally {
      submitBtn.disabled = false;
      submitBtn.textContent = 'Send Trip Inquiry';
    }
  });

  resetInquiryBtn.addEventListener('click', () => {
    inquiryForm.reset();
    clearFormErrors();
    inquirySuccess.hidden = true;
    inquiryForm.hidden = false;
  });

  // Hero 4-image carousel with smooth crossfade
  function initHeroSlideshow() {
    const slides = document.querySelectorAll('.hero-bg-image');
    const dots = document.querySelectorAll('.hero-dot');
    const labelEl = document.getElementById('hero-slide-label');
    if (slides.length < 2) return;

    let currentIndex = 0;
    let timerId = null;
    const prefersReducedMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    function showSlide(nextIndex) {
      slides[currentIndex].classList.remove('is-active');
      if (dots[currentIndex]) {
        dots[currentIndex].classList.remove('is-active');
        dots[currentIndex].setAttribute('aria-selected', 'false');
      }

      currentIndex = (nextIndex + slides.length) % slides.length;
      slides[currentIndex].classList.add('is-active');
      if (dots[currentIndex]) {
        dots[currentIndex].classList.add('is-active');
        dots[currentIndex].setAttribute('aria-selected', 'true');
      }
      if (labelEl) {
        labelEl.textContent = slides[currentIndex].dataset.place || '';
      }
    }

    function startAutoCycle() {
      if (prefersReducedMotion) return;
      clearInterval(timerId);
      timerId = setInterval(() => showSlide(currentIndex + 1), 5500);
    }

    dots.forEach((dot) => {
      dot.addEventListener('click', () => {
        const idx = Number(dot.dataset.slide);
        if (!Number.isNaN(idx)) {
          showSlide(idx);
          startAutoCycle();
        }
      });
    });

    startAutoCycle();
  }

  // Initial load
  initHeroSlideshow();
  populateDestinationOptions();
  fetchDestinations();
})();
