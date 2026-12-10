const titles = {
  en: 'CF NEXT',
  es: 'CF NEXT',
  'zh-Hans': 'CF NEXT',
  'zh-Hant': 'CF NEXT',
  ja: 'CF NEXT',
  ko: 'CF NEXT',
};
const readinessMessage = 'cfnext:cache-readiness';
const readinessStates = ['ready', 'pending', 'unavailable'];

function unknownReadiness(status) {
  return { revision: null, shell: status, courses: status, ocr: { eng: status, jpn: status } };
}

function readCacheReadiness(controller) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    const finish = (result) => {
      clearTimeout(timeout);
      port1.close();
      resolve(result);
    };
    const unavailable = () => finish(unknownReadiness('unavailable'));
    const timeout = setTimeout(unavailable, 3000);
    port1.onmessage = ({ data }) => {
      const { type, revision, shell, courses, ocr } = data ?? {};
      if (type !== readinessMessage || typeof revision !== 'string' || !/^[a-f0-9]{16}$/.test(revision) ||
          ![shell, courses, ocr?.eng, ocr?.jpn].every((status) => readinessStates.includes(status))) {
        unavailable();
        return;
      }
      finish({ revision, shell, courses, ocr: { eng: ocr.eng, jpn: ocr.jpn } });
    };
    port1.onmessageerror = unavailable;
    try {
      controller.postMessage({ type: readinessMessage }, [port2]);
    } catch {
      port2.close();
      unavailable();
    }
  });
}

export function setPwaLocale(locale) {
  const language = Object.hasOwn(titles, locale) ? locale : 'en';
  const link = document.querySelector('link[rel="manifest"]');
  const path = language === 'en' ? '/manifest.webmanifest' : '/manifest.' + language + '.webmanifest';
  if (link && link.getAttribute('href') !== path) link.setAttribute('href', path);
  const title = document.querySelector('meta[name="apple-mobile-web-app-title"]');
  if (title) title.content = titles[language];
}

function platform() {
  const agent = navigator.userAgent;
  // An iPad can request a macOS user agent while still using iOS installation.
  if (/iPhone|iPad|iPod/.test(agent) || (/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)) return 'ios';
  return /Android/.test(agent) ? 'android' : 'desktop';
}

export function startPwa(onChange) {
  const media = matchMedia('(display-mode: standalone)');
  const supported = isSecureContext && 'serviceWorker' in navigator;
  const device = platform();
  let registration;
  let registrationFailed = false;
  let installPrompt;
  let lastCheck = 0;
  let requestSequence = 0;
  let readiness = unknownReadiness(supported ? 'pending' : 'unavailable');
  const watched = new WeakSet();

  function standalone() {
    return media.matches || navigator.standalone === true;
  }

  function updateStatus() {
    onChange({
      ...readiness,
      standalone: standalone(),
      ready: readiness.shell === 'ready',
      updateReady: supported && Boolean(navigator.serviceWorker.controller && registration?.waiting),
      canPromptInstall: !standalone() && Boolean(installPrompt),
      online: navigator.onLine,
      supported,
      platform: device,
    });
  }

  async function refreshReadiness() {
    const request = ++requestSequence;
    const controller = supported ? navigator.serviceWorker.controller : null;
    if (controller) {
      const result = await readCacheReadiness(controller).catch(() => unknownReadiness('unavailable'));
      if (request !== requestSequence || navigator.serviceWorker.controller !== controller) return;
      readiness = result;
    } else {
      readiness = unknownReadiness(supported && !registrationFailed ? 'pending' : 'unavailable');
    }
    updateStatus();
  }

  function checkUpdate() {
    if (!navigator.onLine || !registration?.active || Date.now() - lastCheck < 60000) return;
    lastCheck = Date.now();
    registration.update().catch(() => {
      // Network errors leave the current release usable.
    });
  }

  function watchInstallation() {
    const worker = registration.installing;
    if (worker && !watched.has(worker)) {
      watched.add(worker);
      worker.addEventListener('statechange', updateStatus);
    }
    updateStatus();
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installPrompt = event;
    updateStatus();
  });
  window.addEventListener('appinstalled', () => {
    installPrompt = undefined;
    updateStatus();
  });
  window.addEventListener('online', () => {
    updateStatus();
    void refreshReadiness();
    checkUpdate();
  });
  window.addEventListener('offline', () => {
    updateStatus();
    void refreshReadiness();
  });
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) void refreshReadiness();
  });
  media.addEventListener('change', updateStatus);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    void refreshReadiness();
    checkUpdate();
  });

  updateStatus();
  if (supported) {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      readiness = unknownReadiness('pending');
      updateStatus();
      void refreshReadiness();
    });
    navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).then((result) => {
      registration = result;
      registration.addEventListener('updatefound', watchInstallation);
      watchInstallation();
      checkUpdate();
    }).catch(() => {
      registrationFailed = true;
      void refreshReadiness();
    });
    if (navigator.serviceWorker.controller) void refreshReadiness();
  }

  return {
    refreshReadiness,
    async install() {
      if (!installPrompt || standalone()) return 'unavailable';
      const prompt = installPrompt;
      installPrompt = undefined;
      updateStatus();
      try {
        await prompt.prompt();
        return (await prompt.userChoice).outcome;
      } catch {
        return 'unavailable';
      }
    },
  };
}
