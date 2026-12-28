import { describe, it, expect, beforeAll } from 'vitest'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

// Garde-fous SEO : le <head>, le JSON-LD et le contenu visible doivent rester cohérents.
const rawHtml = readFileSync(resolve(__dirname, 'index.html'), 'utf-8')
// Les expressions html-webpack-plugin (<%= require(...) %>) sont remplacées par un chemin factice.
const html = rawHtml.replace(/<%=[\s\S]*?%>/g, 'images/placeholder.jpg')

let doc: Document
let jsonLd: Record<string, any>

beforeAll(() => {
    doc = new DOMParser().parseFromString(html, 'text/html')
    const script = doc.querySelector('script[type="application/ld+json"]')
    jsonLd = JSON.parse(script!.textContent!)
})

const meta = (selector: string) => doc.querySelector(selector)?.getAttribute('content')

describe('SEO', () => {
    it('has a valid LocalBusiness JSON-LD without a phone number', () => {
        expect(jsonLd['@type']).toBe('LocalBusiness')
        expect(jsonLd).not.toHaveProperty('telephone')
        expect(jsonLd.address).toMatchObject({ addressLocality: 'Villarimboud', postalCode: '1691', addressCountry: 'CH' })
    })

    it('announces the real opening hours (Wed & Fri 8-18, Sat 9-16)', () => {
        expect(jsonLd).not.toHaveProperty('openingHours')
        expect(jsonLd.openingHoursSpecification).toEqual([
            {
                '@type': 'OpeningHoursSpecification',
                dayOfWeek: ['https://schema.org/Wednesday', 'https://schema.org/Friday'],
                opens: '08:00',
                closes: '18:00',
            },
            {
                '@type': 'OpeningHoursSpecification',
                dayOfWeek: 'https://schema.org/Saturday',
                opens: '09:00',
                closes: '16:00',
            },
        ])
    })

    it('uses the same canonical URL everywhere', () => {
        const canonical = doc.querySelector('link[rel="canonical"]')!.getAttribute('href')
        expect(canonical).toBe('https://energie-du-coeur.ch/')
        expect(meta('meta[property="og:url"]')).toBe(canonical)
        expect(meta('meta[name="twitter:url"]')).toBe(canonical)
        expect(jsonLd.url).toBe(canonical)
    })

    it('lists in the JSON-LD the same services and prices as the visible cards', () => {
        const cards = Array.from(doc.querySelectorAll('.prestation-card'))
        const offers = jsonLd.hasOfferCatalog.itemListElement as Array<{ price: string }>
        expect(offers).toHaveLength(cards.length)

        const visiblePrices = cards.map(card => card.querySelector('.original-price')!.textContent!.trim())
        offers.forEach(offer => {
            expect(visiblePrices.some(price => price.startsWith(`CHF ${offer.price}.-`))).toBe(true)
        })
    })

    it('shows the same address in the privacy policy', () => {
        expect(doc.querySelector('#privacyModalOverlay address')!.textContent).toContain('1691 Villarimboud')
    })

    it('has essential meta tags and no obsolete ones', () => {
        expect(doc.documentElement.getAttribute('lang')).toBe('fr-CH')
        expect(doc.querySelector('title')!.textContent!.length).toBeGreaterThan(10)
        const description = meta('meta[name="description"]')!
        expect(description.length).toBeGreaterThan(50)
        expect(description.length).toBeLessThanOrEqual(160)
        expect(doc.querySelector('meta[name="keywords"]')).toBeNull()
        expect(doc.querySelector('meta[http-equiv="X-UA-Compatible"]')).toBeNull()
    })

    it('has exactly one h1 and an alt attribute on every image', () => {
        expect(doc.querySelectorAll('h1')).toHaveLength(1)
        doc.querySelectorAll('img').forEach(img => {
            expect(img.hasAttribute('alt')).toBe(true)
        })
    })
})

describe('Forms markup', () => {
    it('lets the custom validation handle errors (novalidate)', () => {
        expect(doc.querySelector('#appointmentForm')!.hasAttribute('novalidate')).toBe(true)
        expect(doc.querySelector('#giftCardForm')!.hasAttribute('novalidate')).toBe(true)
    })

    it('gives every floating-label field a blank placeholder (needed by the CSS)', () => {
        doc.querySelectorAll('.input-float-label input, .input-float-label textarea').forEach(field => {
            expect(field.getAttribute('placeholder')).toBe(' ')
        })
    })

    it.each([
        ['#firstname', 'text', 'given-name'],
        ['#lastname', 'text', 'family-name'],
        ['#mail', 'email', 'email'],
        ['#gc-firstname', 'text', 'given-name'],
        ['#gc-lastname', 'text', 'family-name'],
        ['#gc-mail', 'email', 'email'],
    ])('%s has type="%s" and autocomplete="%s"', (selector, type, autocomplete) => {
        const input = doc.querySelector(selector)!
        expect(input.getAttribute('type')).toBe(type)
        expect(input.getAttribute('autocomplete')).toBe(autocomplete)
    })

    it('shows a numeric keyboard for the gift card amount', () => {
        expect(doc.querySelector('#amount')!.getAttribute('inputmode')).toBe('decimal')
    })
})

describe('Images performance', () => {
    // On lit le HTML source : les chemins <%= require(...) %> y sont encore visibles.
    // Une balise <img> se termine au premier ">" qui n'appartient pas à un "%>".
    const imgTags = rawHtml.match(/<img\b[\s\S]*?(?<!%)>/g) ?? []
    const rasterImgTags = imgTags.filter(tag => /\.(?:jpe?g|png|webp)'\)/.test(tag))

    it('serves every photo in WebP with explicit dimensions', () => {
        expect(rasterImgTags.length).toBeGreaterThan(0)
        rasterImgTags.forEach(tag => {
            expect(tag).toMatch(/\.webp'\)/)
            expect(tag).toMatch(/\swidth="\d+"/)
            expect(tag).toMatch(/\sheight="\d+"/)
        })
    })

    it('loads the profile picture (LCP) eagerly with high priority and the others lazily', () => {
        const profile = rasterImgTags.find(tag => tag.includes('id="profilePicture"'))!
        expect(profile).toContain('fetchpriority="high"')
        expect(profile).not.toContain('loading="lazy"')

        rasterImgTags.filter(tag => tag !== profile).forEach(tag => {
            expect(tag).toContain('loading="lazy"')
        })
    })
})

describe('robots.txt & sitemap.xml', () => {
    it('references the sitemap and lists the canonical URL', () => {
        const robots = readFileSync(resolve(__dirname, 'public/robots.txt'), 'utf-8')
        expect(robots).toContain('Sitemap: https://energie-du-coeur.ch/sitemap.xml')

        const sitemap = readFileSync(resolve(__dirname, 'public/sitemap.xml'), 'utf-8')
        expect(sitemap).toContain('<loc>https://energie-du-coeur.ch/</loc>')
    })
})
