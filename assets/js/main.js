(() => {
  'use strict';

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));

  const setAll = (selector, text) => {
    $$(selector).forEach((el) => {
      el.textContent = text;
    });
  };

  const formatBytes = (bytes) => {
    const value = Number(bytes);
    if (!Number.isFinite(value) || value <= 0) return '';
    const mb = value / 1_000_000;
    return `${new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 }).format(mb)} MB`;
  };

  const formatDate = (value) => {
    if (!value) return '';
    const date = new Date(value.length === 10 ? `${value}T00:00:00` : value);
    if (Number.isNaN(date.getTime())) return value;
    return new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }).format(date);
  };

  const shortHash = (hash) => {
    if (!hash || hash.length < 16) return hash || '';
    return `${hash.slice(0, 8)}…${hash.slice(-4)}`;
  };

  const formatCount = (value) => {
    const count = Number(value);
    if (!Number.isFinite(count) || count < 0) return '0';
    return new Intl.NumberFormat('en-GB').format(count);
  };

  const applyDownloadCounts = (counts) => {
    if (!counts || typeof counts !== 'object') return;
    Object.entries(counts).forEach(([version, value]) => {
      const count = Number(value);
      if (!Number.isFinite(count) || count < 0) return;
      setAll(`[data-download-count="${version}"]`, formatCount(count));
      setAll(`[data-download-label="${version}"]`, count === 1 ? 'download' : 'downloads');
    });
  };

  const applyRelease = (data) => {
    if (!data || typeof data !== 'object') return;

    if (data.version) setAll('[data-release-version]', `v${data.version}`);
    if (data.sizeBytes) setAll('[data-release-size]', formatBytes(data.sizeBytes));
    if (data.installedSizeLabel) setAll('[data-installed-size]', data.installedSizeLabel);
    if (data.releasedAt) setAll('[data-release-date]', formatDate(data.releasedAt));

    if (data.sha256) {
      setAll('[data-release-sha-short]', shortHash(data.sha256));
      setAll('[data-release-sha]', data.sha256);
      $$('[data-copy-sha]').forEach((button) => {
        button.dataset.fullSha = data.sha256;
      });
    }

    if (data.certSha1) setAll('[data-release-cert]', data.certSha1);

    if (data.apkUrl) {
      $$('[data-download-link]').forEach((link) => {
        link.setAttribute('href', data.apkUrl);
      });
    }

    if (data.notesUrl) {
      $$('[data-notes-link]').forEach((link) => {
        link.setAttribute('href', data.notesUrl);
      });
    }

    if (data.downloads) applyDownloadCounts(data.downloads);
  };

  const applyWindowsRelease = (data) => {
    if (!data || typeof data !== 'object') return;

    if (data.version) setAll('[data-win-version]', `v${data.version}`);
    if (data.sizeBytes) setAll('[data-win-size]', formatBytes(data.sizeBytes));
    if (data.releasedAt) setAll('[data-win-date]', formatDate(data.releasedAt));

    if (data.sha256) {
      setAll('[data-win-sha-short]', shortHash(data.sha256));
      setAll('[data-win-sha]', data.sha256);
      $$('[data-copy-win-sha]').forEach((button) => {
        button.dataset.fullSha = data.sha256;
      });
    }

    if (data.installerUrl) {
      $$('[data-win-download]').forEach((link) => {
        link.setAttribute('href', data.installerUrl);
      });
    }

    if (data.notesUrl) {
      $$('[data-win-notes]').forEach((link) => {
        link.setAttribute('href', data.notesUrl);
      });
    }
  };

  const refreshDownloadCounts = async () => {
    try {
      const response = await fetch('https://api.github.com/repos/isygold1/nimelssa-vault/releases?per_page=10', {
        cache: 'no-store',
        headers: { Accept: 'application/vnd.github+json' },
      });
      if (!response.ok) return;
      const releases = await response.json();
      const counts = {};
      releases.forEach((release) => {
        const tag = String(release.tag_name || '');

        if (tag.startsWith('desktop-v')) {
          const desktopVersion = tag.replace(/^desktop-v/, '');
          const desktopAsset = (release.assets || []).find(
            (item) => item.name === `NIMELSSA-Vault-${desktopVersion}.exe`
          );
          if (desktopAsset && Number.isFinite(desktopAsset.download_count)) {
            counts[`desktop-${desktopVersion}`] = desktopAsset.download_count;
          }
          return;
        }

        const version = tag.replace(/^v/, '');
        const asset = (release.assets || []).find((item) => item.name === `NIMELSSA-Vault-v${version}.apk`);
        if (asset && Number.isFinite(asset.download_count)) counts[version] = asset.download_count;
      });
      if (Object.keys(counts).length) applyDownloadCounts(counts);
    } catch {
      // Keep the cached counts from release.json.
    }
  };

  if (!document.documentElement.dataset.archive) {
    fetch('release.json', { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('release manifest unavailable');
        return response.json();
      })
      .then(applyRelease)
      .catch(() => {
        // The page keeps the last-known values embedded in the HTML.
      });

    fetch('windows-release.json', { cache: 'no-store' })
      .then((response) => {
        if (!response.ok) throw new Error('Windows release manifest unavailable');
        return response.json();
      })
      .then(applyWindowsRelease)
      .catch(() => {
        // The Windows card keeps the last-known values embedded in the HTML.
      });
  }

  refreshDownloadCounts();

  const platformTabs = $$('[data-platform-tab]');
  const platformPanels = $$('[data-platform-panel]');
  if (platformTabs.length && platformPanels.length) {
    const selectPlatform = (platform, focus = false) => {
      platformTabs.forEach((tab) => {
        const active = tab.dataset.platformTab === platform;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
        tab.tabIndex = active ? 0 : -1;
        if (active && focus) tab.focus();
      });
      platformPanels.forEach((panel) => {
        panel.hidden = panel.dataset.platformPanel !== platform;
      });
      $$('[data-platform-show]').forEach((section) => {
        section.hidden = section.dataset.platformShow !== platform;
      });
    };

    platformTabs.forEach((tab) => {
      tab.addEventListener('click', () => selectPlatform(tab.dataset.platformTab));
      tab.addEventListener('keydown', (event) => {
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
        event.preventDefault();
        const current = platformTabs.findIndex((item) => item.classList.contains('is-active'));
        const step = event.key === 'ArrowRight' ? 1 : -1;
        const next = (current + step + platformTabs.length) % platformTabs.length;
        selectPlatform(platformTabs[next].dataset.platformTab, true);
      });
    });

    $$('[data-select-platform]').forEach((link) => {
      link.addEventListener('click', () => selectPlatform(link.dataset.selectPlatform));
    });

    const requestedPlatform = new URLSearchParams(window.location.search).get('platform');
    if (requestedPlatform === 'android' || requestedPlatform === 'windows') {
      selectPlatform(requestedPlatform);
    }
  }

  const header = $('#site-header');
  if (header) {
    const syncHeader = () => header.classList.toggle('is-scrolled', window.scrollY > 24);
    syncHeader();
    window.addEventListener('scroll', syncHeader, { passive: true });
  }

  const menu = $('#mobile-menu');
  const menuToggle = $('.menu-toggle');
  if (menu && menuToggle && typeof menu.showModal === 'function') {
    menuToggle.addEventListener('click', () => {
      if (menu.open) return;
      menu.showModal();
      menuToggle.setAttribute('aria-expanded', 'true');
    });

    $$('[data-close-menu], .mobile-nav a', menu).forEach((el) => {
      el.addEventListener('click', () => menu.close());
    });

    menu.addEventListener('close', () => {
      menuToggle.setAttribute('aria-expanded', 'false');
      menuToggle.focus();
    });
  }

  const activeLinks = $$('.site-nav a[href^="#"]');
  if (activeLinks.length && 'IntersectionObserver' in window) {
    const sections = activeLinks
      .map((link) => document.querySelector(link.getAttribute('href')))
      .filter(Boolean);

    if (sections.length) {
      const sectionObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            activeLinks.forEach((link) => {
              link.classList.toggle(
                'is-active',
                link.getAttribute('href') === `#${entry.target.id}`
              );
            });
          });
        },
        { rootMargin: '-35% 0px -55% 0px', threshold: 0 }
      );

      sections.forEach((section) => sectionObserver.observe(section));
    }
  }

  const faqItems = $$('.faq-item');
  faqItems.forEach((item) => {
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      faqItems.forEach((other) => {
        if (other !== item) other.open = false;
      });
    });
  });

  const copyText = async (text) => {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (error) {
      // Fall through to the legacy path.
    }

    try {
      const field = document.createElement('textarea');
      field.value = text;
      field.setAttribute('readonly', '');
      field.style.position = 'fixed';
      field.style.opacity = '0';
      document.body.appendChild(field);
      field.select();
      const copied = document.execCommand('copy');
      field.remove();
      return copied;
    } catch (error) {
      return false;
    }
  };

  $$('[data-copy-sha], [data-copy-win-sha]').forEach((button) => {
    const isWindows = button.hasAttribute('data-copy-win-sha');
    const copyLabel = isWindows ? 'Copy Windows SHA-256' : 'Copy SHA-256';
    const copiedLabel = isWindows ? 'Windows SHA-256 copied' : 'SHA-256 copied';

    button.addEventListener('click', async () => {
      const value = button.dataset.fullSha || '';
      if (!value) return;
      const copied = await copyText(value);
      if (!copied) return;

      button.dataset.copied = 'true';
      button.setAttribute('aria-label', copiedLabel);

      window.clearTimeout(button.copyTimer);
      button.copyTimer = window.setTimeout(() => {
        button.dataset.copied = 'false';
        button.setAttribute('aria-label', copyLabel);
      }, 2000);
    });
  });

  const lightbox = $('#lightbox');
  const lightboxImage = $('#lightbox-img');
  const lightboxCaption = $('#lightbox-caption');
  const shots = $$('[data-shot]');

  if (lightbox && lightboxImage && lightboxCaption && shots.length) {
    let index = 0;
    let trigger = null;

    const syncLightbox = () => {
      const shot = shots[index];
      if (!shot) return;
      lightboxImage.src = shot.dataset.full || $('img', shot)?.src || '';
      lightboxImage.alt = shot.dataset.alt || '';
      lightboxCaption.textContent = shot.dataset.caption || '';
    };

    const openLightbox = (nextIndex, nextTrigger) => {
      index = nextIndex;
      trigger = nextTrigger || null;
      syncLightbox();
      if (typeof lightbox.showModal === 'function' && !lightbox.open) {
        lightbox.showModal();
      }
      $('[data-lightbox-close]', lightbox)?.focus();
    };

    const closeLightbox = () => {
      if (lightbox.open) lightbox.close();
    };

    const stepLightbox = (direction) => {
      index = (index + direction + shots.length) % shots.length;
      syncLightbox();
    };

    shots.forEach((shot, shotIndex) => {
      shot.addEventListener('click', () => openLightbox(shotIndex, shot));
    });

    $('[data-lightbox-close]', lightbox)?.addEventListener('click', closeLightbox);
    $('[data-lightbox-prev]', lightbox)?.addEventListener('click', () => stepLightbox(-1));
    $('[data-lightbox-next]', lightbox)?.addEventListener('click', () => stepLightbox(1));

    lightbox.addEventListener('click', (event) => {
      if (event.target === lightbox) closeLightbox();
    });

    lightbox.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepLightbox(-1);
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepLightbox(1);
      }
    });

    lightbox.addEventListener('close', () => {
      if (trigger) trigger.focus();
      trigger = null;
    });
  }

  // The publisher rewrites index.html on every release, so the history cap
  // lives here instead of in the markup. Publicly the list keeps the newest
  // ten Android builds from v1.4.0 up and the newest ten Windows previews;
  // the developer code reveals the full archive for the browser session.
  const releaseHistory = $('.release-history');

  if (releaseHistory) {
    const DEVELOPER_CODE_HASH =
      '158a323a7ba44870f23d96f1516dd70aa48e9a72db4ebb026b0a89e212a208ab';
    const UNLOCK_KEY = 'nimelssa.devUnlocked';
    const MIN_ANDROID = [1, 4, 0];
    const HISTORY_LIMIT = 10;

    const readVersion = (card) => {
      const heading = $('h3', card);
      const text = heading ? heading.textContent : '';
      const match = text.match(/v?(\d+)\.(\d+)\.(\d+)/);
      return match
        ? [Number(match[1]), Number(match[2]), Number(match[3])]
        : null;
    };

    const compareVersions = (a, b) => {
      if (!a && !b) return 0;
      if (!a) return 1;
      if (!b) return -1;
      return a[0] - b[0] || a[1] - b[1] || a[2] - b[2];
    };

    const historyCards = $$('.release-history-card', releaseHistory);
    const isWindowsCard = (card) =>
      Boolean($('[data-download-label^="desktop-"]', card));
    const newestFirst = (a, b) => compareVersions(readVersion(b), readVersion(a));

    const androidCards = historyCards
      .filter((card) => !isWindowsCard(card))
      .sort(newestFirst);
    const windowsCards = historyCards.filter(isWindowsCard).sort(newestFirst);

    const keep = new Set([
      ...androidCards
        .filter((card) => compareVersions(readVersion(card), MIN_ANDROID) >= 0)
        .slice(0, HISTORY_LIMIT),
      ...windowsCards.slice(0, HISTORY_LIMIT),
    ]);

    let unlocked = false;
    try {
      unlocked = sessionStorage.getItem(UNLOCK_KEY) === '1';
    } catch {
      // Storage can be blocked; the unlock then lasts for this page only.
    }

    const applyHistoryCap = (showAll) => {
      historyCards.forEach((card) => {
        card.style.display = showAll || keep.has(card) ? '' : 'none';
      });
    };

    applyHistoryCap(unlocked);

    const gate = document.createElement('div');
    gate.className = 'release-history-gate';
    gate.style.cssText =
      'display:flex;flex-wrap:wrap;align-items:center;gap:12px;margin-top:24px;';
    gate.innerHTML =
      '<button type="button" class="text-link" data-dev-toggle aria-expanded="false">Developer</button>' +
      '<form data-dev-form style="display:none;flex-wrap:wrap;align-items:center;gap:8px;">' +
      '<label for="release-dev-code" style="font-size:0.85rem;">code:</label>' +
      '<input id="release-dev-code" data-dev-code type="password" inputmode="numeric" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="12" aria-label="Developer code" style="width:9rem;padding:0.45rem 0.6rem;border:1px solid currentColor;border-radius:8px;background:transparent;color:inherit;font:inherit;">' +
      '<button type="submit" class="btn btn-ghost">Unlock</button>' +
      '<span data-dev-error role="alert" style="font-size:0.85rem;color:#dc2626;"></span>' +
      '</form>' +
      '<button type="button" class="text-link" data-dev-lock style="display:none;">Lock full history</button>';

    releaseHistory.after(gate);

    const toggle = $('[data-dev-toggle]', gate);
    const form = $('[data-dev-form]', gate);
    const input = $('[data-dev-code]', gate);
    const error = $('[data-dev-error]', gate);
    const lock = $('[data-dev-lock]', gate);

    const setGateState = (open) => {
      toggle.style.display = unlocked ? 'none' : '';
      form.style.display = open && !unlocked ? 'flex' : 'none';
      lock.style.display = unlocked ? '' : 'none';
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    };

    setGateState(false);

    toggle.addEventListener('click', () => {
      const opening = form.style.display === 'none';
      setGateState(opening);
      if (opening) input.focus();
    });

    lock.addEventListener('click', () => {
      unlocked = false;
      try {
        sessionStorage.removeItem(UNLOCK_KEY);
      } catch {
        // Nothing stored to clear.
      }
      applyHistoryCap(false);
      error.textContent = '';
      setGateState(false);
    });

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      error.textContent = '';
      const value = input.value.trim();
      if (!value) return;

      try {
        const digest = await crypto.subtle.digest(
          'SHA-256',
          new TextEncoder().encode(value)
        );
        const hash = Array.from(new Uint8Array(digest))
          .map((byte) => byte.toString(16).padStart(2, '0'))
          .join('');

        if (hash !== DEVELOPER_CODE_HASH) {
          error.textContent = 'Wrong code.';
          input.select();
          return;
        }

        unlocked = true;
        try {
          sessionStorage.setItem(UNLOCK_KEY, '1');
        } catch {
          // Session-only unlock.
        }
        input.value = '';
        applyHistoryCap(true);
        setGateState(false);
      } catch {
        error.textContent = 'Unlock is unavailable in this browser.';
      }
    });
  }
})();
