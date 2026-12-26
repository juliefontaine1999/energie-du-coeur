// Bannière de consentement + Google Analytics 4.
// GA n'est chargé qu'après un consentement explicite, sans aucun script inline (compatible CSP).

export const COOKIE_CONSENT_KEY = 'cookie-consent';
export const GA_ID = 'G-ZEXNQ57BGP';
const GA_SCRIPT_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;

type Consent = 'accepted' | 'declined';

declare global {
    interface Window {
        dataLayer: unknown[];
        gtag?: (...args: unknown[]) => void;
    }
}

function readConsent(): Consent | null {
    try {
        const value = localStorage.getItem(COOKIE_CONSENT_KEY);
        return value === 'accepted' || value === 'declined' ? value : null;
    } catch {
        return null;
    }
}

function storeConsent(consent: Consent): void {
    try {
        localStorage.setItem(COOKIE_CONSENT_KEY, consent);
    } catch {
        // Stockage indisponible (navigation privée…) : le choix vaut pour la page en cours.
    }
}

// gtag.js attend l'objet `arguments` (et non un tableau) dans dataLayer.
function gtag(..._args: unknown[]): void {
    // eslint-disable-next-line prefer-rest-params
    window.dataLayer.push(arguments);
}

export function loadGoogleAnalytics(): void {
    if (document.querySelector(`script[src="${GA_SCRIPT_SRC}"]`)) return;

    window.dataLayer = window.dataLayer || [];
    window.gtag = gtag;

    // Consent Mode v2 : mesure d'audience autorisée, publicité toujours refusée.
    gtag('consent', 'default', {
        analytics_storage: 'granted',
        ad_storage: 'denied',
        ad_user_data: 'denied',
        ad_personalization: 'denied',
    });
    gtag('js', new Date());
    // `config` envoie déjà le page_view : pas d'événement manuel (sinon double comptage).
    gtag('config', GA_ID);

    const script = document.createElement('script');
    script.async = true;
    script.src = GA_SCRIPT_SRC;
    document.head.appendChild(script);
}

function deleteGaCookies(): void {
    const host = window.location.hostname;
    const domains = ['', host, `.${host.replace(/^www\./, '')}`];
    document.cookie.split(';')
        .map(cookie => cookie.split('=')[0].trim())
        .filter(name => name.startsWith('_ga'))
        .forEach(name => {
            domains.forEach(domain => {
                const domainPart = domain ? `; domain=${domain}` : '';
                document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${domainPart}`;
            });
        });
}

function revokeGoogleAnalytics(): void {
    if (window.gtag) {
        window.gtag('consent', 'update', { analytics_storage: 'denied' });
    }
    deleteGaCookies();
}

export function initCookieBanner(): void {
    const banner = document.getElementById('cookieBanner');
    const acceptBtn = document.getElementById('cookieAccept');
    const declineBtn = document.getElementById('cookieDecline');
    const settingsLink = document.getElementById('cookieSettingsLink');

    if (!banner || !acceptBtn || !declineBtn) return;

    const show = () => banner.classList.add('is-visible');
    const hide = () => banner.classList.remove('is-visible');

    const consent = readConsent();
    if (consent === 'accepted') {
        loadGoogleAnalytics();
    } else if (consent === null) {
        setTimeout(show, 1000);
    }

    acceptBtn.addEventListener('click', () => {
        storeConsent('accepted');
        hide();
        loadGoogleAnalytics();
        if (window.gtag) {
            window.gtag('consent', 'update', { analytics_storage: 'granted' });
        }
    });

    declineBtn.addEventListener('click', () => {
        storeConsent('declined');
        hide();
        revokeGoogleAnalytics();
    });

    settingsLink?.addEventListener('click', (event) => {
        event.preventDefault();
        show();
        acceptBtn.focus();
    });
}
