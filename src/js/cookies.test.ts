import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { initCookieBanner, loadGoogleAnalytics, COOKIE_CONSENT_KEY, GA_ID } from './cookies.js'

const GA_SRC = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`

function renderBanner(): void {
    document.head.innerHTML = ''
    document.body.innerHTML = `
        <a href="#" id="cookieSettingsLink">Gérer les cookies</a>
        <div id="cookieBanner" class="cookie-banner">
            <button id="cookieAccept">Accepter</button>
            <button id="cookieDecline">Refuser</button>
        </div>
    `
}

const banner = () => document.getElementById('cookieBanner')!
const gaScripts = () => document.querySelectorAll(`script[src="${GA_SRC}"]`)
const dataLayerCommands = () => (window.dataLayer ?? []).map(entry => Array.from(entry as ArrayLike<unknown>))

// Stockage en mémoire : le localStorage de l'environnement de test n'est pas toujours disponible.
function createMemoryStorage(): Storage {
    const store = new Map<string, string>()
    return {
        get length() { return store.size },
        clear: () => store.clear(),
        getItem: (key: string) => store.get(key) ?? null,
        key: (index: number) => Array.from(store.keys())[index] ?? null,
        removeItem: (key: string) => { store.delete(key) },
        setItem: (key: string, value: string) => { store.set(key, String(value)) },
    }
}

describe('Cookie banner & Google Analytics', () => {
    beforeEach(() => {
        vi.useFakeTimers()
        vi.stubGlobal('localStorage', createMemoryStorage())
        window.dataLayer = []
        delete window.gtag
        renderBanner()
    })

    afterEach(() => {
        vi.useRealTimers()
        vi.unstubAllGlobals()
    })

    it('shows the banner without loading GA when no choice was made', () => {
        initCookieBanner()
        expect(banner().classList.contains('is-visible')).toBe(false)
        vi.advanceTimersByTime(1000)
        expect(banner().classList.contains('is-visible')).toBe(true)
        expect(gaScripts()).toHaveLength(0)
    })

    it('loads GA only after accepting, with an external script and no inline script', () => {
        initCookieBanner()
        document.getElementById('cookieAccept')!.click()

        expect(localStorage.getItem(COOKIE_CONSENT_KEY)).toBe('accepted')
        expect(banner().classList.contains('is-visible')).toBe(false)
        expect(gaScripts()).toHaveLength(1)
        expect(document.querySelectorAll('script:not([src])')).toHaveLength(0)

        const commands = dataLayerCommands()
        expect(commands).toContainEqual(['config', GA_ID])
        expect(commands.find(c => c[0] === 'consent' && c[1] === 'default')?.[2]).toMatchObject({
            analytics_storage: 'granted',
            ad_storage: 'denied',
        })
        // Pas d'événement page_view manuel (config l'envoie déjà).
        expect(commands.some(c => c[0] === 'event' && c[1] === 'page_view')).toBe(false)
    })

    it('loads GA directly on a later visit when consent was given', () => {
        localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted')
        initCookieBanner()
        vi.advanceTimersByTime(2000)
        expect(gaScripts()).toHaveLength(1)
        expect(banner().classList.contains('is-visible')).toBe(false)
    })

    it('never loads GA when declined, now or on a later visit', () => {
        initCookieBanner()
        document.getElementById('cookieDecline')!.click()
        expect(localStorage.getItem(COOKIE_CONSENT_KEY)).toBe('declined')
        expect(gaScripts()).toHaveLength(0)

        renderBanner()
        initCookieBanner()
        vi.advanceTimersByTime(2000)
        expect(gaScripts()).toHaveLength(0)
        expect(banner().classList.contains('is-visible')).toBe(false)
    })

    it('reopens the banner from the "Gérer les cookies" link', () => {
        localStorage.setItem(COOKIE_CONSENT_KEY, 'declined')
        initCookieBanner()
        document.getElementById('cookieSettingsLink')!.click()
        expect(banner().classList.contains('is-visible')).toBe(true)
    })

    it('revokes analytics consent when declining after having accepted', () => {
        localStorage.setItem(COOKIE_CONSENT_KEY, 'accepted')
        initCookieBanner()
        document.getElementById('cookieSettingsLink')!.click()
        document.getElementById('cookieDecline')!.click()

        expect(localStorage.getItem(COOKIE_CONSENT_KEY)).toBe('declined')
        expect(dataLayerCommands()).toContainEqual(['consent', 'update', { analytics_storage: 'denied' }])
    })

    it('does not inject the GA script twice', () => {
        loadGoogleAnalytics()
        loadGoogleAnalytics()
        expect(gaScripts()).toHaveLength(1)
    })
})
