/* ============================================================
   LUMINA GALLERY — script.js
   Handles: data, rendering, filtering, lightbox navigation
   ============================================================ */

/* ── 1. IMAGE DATA ──────────────────────────────────────────
   Using Picsum Photos (https://picsum.photos) for reliable
   placeholder images. Each object carries:
     id       → Picsum seed (deterministic image)
     title    → display name shown in overlay + lightbox
     category → used by the filter bar
     w / h    → dimensions to control aspect ratio in the grid
   ─────────────────────────────────────────────────────────── */
const IMAGES = [
  // ── Nature ──
  { id: 15,  title: 'Mountain at Dawn',       category: 'nature',   w: 800, h: 1100 },
  { id: 29,  title: 'Forest Light',           category: 'nature',   w: 800, h: 600  },
  { id: 37,  title: 'Desert Horizon',         category: 'nature',   w: 800, h: 900  },
  { id: 74,  title: 'Ocean at Dusk',          category: 'nature',   w: 800, h: 600  },
  { id: 76,  title: 'River Bend',             category: 'nature',   w: 800, h: 1000 },
  { id: 163, title: 'Foggy Valley',           category: 'nature',   w: 800, h: 700  },

  // ── City ──
  { id: 164, title: 'Night Boulevard',        category: 'city',     w: 800, h: 600  },
  { id: 165, title: 'Glass Tower',            category: 'city',     w: 800, h: 1100 },
  { id: 166, title: 'Harbour Morning',        category: 'city',     w: 800, h: 650  },
  { id: 167, title: 'Rooftop Garden',         category: 'city',     w: 800, h: 900  },
  { id: 168, title: 'Metro Station',          category: 'city',     w: 800, h: 700  },

  // ── Animals ──
  { id: 169, title: 'Golden Gaze',            category: 'animals',  w: 800, h: 1000 },
  { id: 170, title: 'Quiet Deer',             category: 'animals',  w: 800, h: 650  },
  { id: 171, title: 'Arctic Fox',             category: 'animals',  w: 800, h: 800  },
  { id: 172, title: 'Hummingbird Hover',      category: 'animals',  w: 800, h: 900  },
  { id: 173, title: 'Sea Turtle Drift',       category: 'animals',  w: 800, h: 700  },

  // ── Abstract ──
  { id: 10,  title: 'Colour Study I',         category: 'abstract', w: 800, h: 800  },
  { id: 11,  title: 'Texture No. 7',          category: 'abstract', w: 800, h: 1100 },
  { id: 13,  title: 'Refraction',             category: 'abstract', w: 800, h: 650  },
  { id: 40,  title: 'Gradient Meditation',    category: 'abstract', w: 800, h: 950  },
  { id: 58,  title: 'Monochrome Drift',       category: 'abstract', w: 800, h: 700  },
];


/* ── 2. STATE ──────────────────────────────────────────────── */
let activeFilter    = 'all';   // current category filter
let visibleImages   = [];      // subset of IMAGES currently shown
let lightboxIndex   = 0;       // index within visibleImages


/* ── 3. DOM REFERENCES ─────────────────────────────────────── */
const grid         = document.getElementById('galleryGrid');
const emptyState   = document.getElementById('emptyState');
const lightbox     = document.getElementById('lightbox');
const lbImage      = document.getElementById('lbImage');
const lbTitle      = document.getElementById('lbTitle');
const lbCategory   = document.getElementById('lbCategory');
const lbCounter    = document.getElementById('lbCounter');
const lbSpinner    = document.getElementById('lbSpinner');
const lbClose      = document.getElementById('lbClose');
const lbPrev       = document.getElementById('lbPrev');
const lbNext       = document.getElementById('lbNext');
const lbBackdrop   = document.getElementById('lightboxBackdrop');
const filterBtns   = document.querySelectorAll('.filter-btn');
const filterBar    = document.querySelector('.filter-bar');
const indicator    = document.querySelector('.filter-indicator');


/* ── 4. BUILD PICSUM URL ────────────────────────────────────── */
/**
 * Returns a Picsum Photos URL for a given image entry.
 * We request slightly larger than we display for sharpness on
 * high-DPI screens, and append ?v=<id> to bust CDN caches.
 */
function picsumUrl(img, size = 'thumb') {
  const W = size === 'full' ? img.w : 480;
  const H = size === 'full' ? img.h : Math.round((img.h / img.w) * 480);
  return `https://picsum.photos/seed/${img.id}/${W}/${H}`;
}


/* ── 5. RENDER GALLERY ──────────────────────────────────────── */
/**
 * Clears the grid and re-renders cards for visibleImages[].
 * Each card uses a <figure> element for semantic correctness.
 */
function renderGallery() {
  // Remove old cards
  grid.innerHTML = '';

  if (visibleImages.length === 0) {
    emptyState.hidden = false;
    return;
  }
  emptyState.hidden = true;

  visibleImages.forEach((img, index) => {
    const card = document.createElement('figure');
    card.className = 'gallery-card';
    card.setAttribute('tabindex', '0');
    card.setAttribute('role', 'button');
    card.setAttribute('aria-label', `Open ${img.title}`);
    card.dataset.index = index;

    // Calculate percentage height for natural aspect ratio
    const paddingPercent = ((img.h / img.w) * 100).toFixed(2);

    card.innerHTML = `
      <img
        class="card-img"
        src="${picsumUrl(img)}"
        alt="${img.title}"
        loading="lazy"
        decoding="async"
        width="${img.w}"
        height="${img.h}"
      />
      <div class="card-overlay" aria-hidden="true">
        <p class="card-title">${img.title}</p>
        <span class="card-cat">${img.category}</span>
      </div>
      <div class="card-expand" aria-hidden="true">⤢</div>
    `;

    // Click → open lightbox
    card.addEventListener('click', () => openLightbox(index));

    // Keyboard: Enter / Space → open lightbox
    card.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openLightbox(index);
      }
    });

    grid.appendChild(card);
  });
}


/* ── 6. FILTER LOGIC ────────────────────────────────────────── */
/**
 * Updates visibleImages based on the chosen category,
 * then re-renders the gallery.
 */
function applyFilter(category) {
  activeFilter = category;
  visibleImages = category === 'all'
    ? [...IMAGES]
    : IMAGES.filter(img => img.category === category);
  renderGallery();
}

/** Moves the sliding pill indicator under the active filter button. */
function moveIndicator(btn) {
  const barRect = filterBar.getBoundingClientRect();
  const btnRect = btn.getBoundingClientRect();
  indicator.style.left  = `${btnRect.left - barRect.left}px`;
  indicator.style.width = `${btnRect.width}px`;
}

// Wire up filter buttons
filterBtns.forEach(btn => {
  btn.addEventListener('click', () => {
    // Update active class
    filterBtns.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    // Slide indicator
    moveIndicator(btn);

    // Re-render
    applyFilter(btn.dataset.filter);
  });
});

// Position indicator on load (after fonts have loaded to get correct widths)
window.addEventListener('load', () => {
  const activeBtn = document.querySelector('.filter-btn.active');
  if (activeBtn) moveIndicator(activeBtn);
});

// Also reposition on window resize (pill might drift)
window.addEventListener('resize', () => {
  const activeBtn = document.querySelector('.filter-btn.active');
  if (activeBtn) moveIndicator(activeBtn);
});


/* ── 7. LIGHTBOX ────────────────────────────────────────────── */

/** Opens the lightbox at a given index within visibleImages. */
function openLightbox(index) {
  lightboxIndex = index;
  lightbox.hidden = false;
  lightbox.classList.add('is-open');
  document.body.style.overflow = 'hidden'; // prevent background scroll
  loadLightboxImage();
  lbImage.focus();
}

/** Closes and resets the lightbox. */
function closeLightbox() {
  lightbox.classList.remove('is-open');
  // Wait for fade-out before hiding (so animation plays)
  setTimeout(() => {
    lightbox.hidden = true;
    document.body.style.overflow = '';
    lbImage.src = '';
  }, 200);
}

/** Loads the image for lightboxIndex into the lightbox. */
function loadLightboxImage() {
  const img = visibleImages[lightboxIndex];
  if (!img) return;

  // Show spinner, hide old image
  lbImage.classList.add('is-loading');
  lbSpinner.classList.remove('is-hidden');

  // Update caption
  lbTitle.textContent    = img.title;
  lbCategory.textContent = img.category;
  lbCounter.textContent  = `${lightboxIndex + 1} / ${visibleImages.length}`;

  // Update nav button disabled states
  lbPrev.disabled = lightboxIndex === 0;
  lbNext.disabled = lightboxIndex === visibleImages.length - 1;

  // Load full-res image
  const src = picsumUrl(img, 'full');
  lbImage.alt = img.title;

  const tempImg = new Image();
  tempImg.onload = () => {
    lbImage.src = src;
    lbImage.classList.remove('is-loading');
    lbSpinner.classList.add('is-hidden');
  };
  tempImg.onerror = () => {
    // Fallback: show anyway
    lbImage.src = src;
    lbImage.classList.remove('is-loading');
    lbSpinner.classList.add('is-hidden');
  };
  tempImg.src = src;
}

/** Navigates to the previous image in the lightbox. */
function prevImage() {
  if (lightboxIndex > 0) {
    lightboxIndex--;
    loadLightboxImage();
  }
}

/** Navigates to the next image in the lightbox. */
function nextImage() {
  if (lightboxIndex < visibleImages.length - 1) {
    lightboxIndex++;
    loadLightboxImage();
  }
}

// Lightbox button events
lbClose.addEventListener('click', closeLightbox);
lbBackdrop.addEventListener('click', closeLightbox);
lbPrev.addEventListener('click', prevImage);
lbNext.addEventListener('click', nextImage);


/* ── 8. KEYBOARD NAVIGATION ─────────────────────────────────── */
document.addEventListener('keydown', e => {
  if (lightbox.hidden) return;   // only when lightbox is open

  switch (e.key) {
    case 'Escape':     closeLightbox(); break;
    case 'ArrowLeft':  prevImage();     break;
    case 'ArrowRight': nextImage();     break;
  }
});


/* ── 9. TOUCH / SWIPE SUPPORT ───────────────────────────────── */
let touchStartX = 0;

lightbox.addEventListener('touchstart', e => {
  touchStartX = e.changedTouches[0].screenX;
}, { passive: true });

lightbox.addEventListener('touchend', e => {
  const delta = e.changedTouches[0].screenX - touchStartX;
  if (Math.abs(delta) > 50) {          // 50px swipe threshold
    delta < 0 ? nextImage() : prevImage();
  }
}, { passive: true });


/* ── 10. INIT ────────────────────────────────────────────────── */
// Show all images on first load
applyFilter('all');