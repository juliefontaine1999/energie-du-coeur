import { describe, it, expect, beforeEach } from 'vitest'
import { ConfirmationModal } from './modal.js'

function renderModalMarkup(): void {
    document.body.innerHTML = `
        <div id="modalOverlay" class="modal-overlay" aria-hidden="true">
            <div class="modal" role="dialog" aria-modal="true" aria-labelledby="modalTitle">
                <h2 id="modalTitle" class="modal-title"></h2>
                <p id="modalMessage"></p>
                <button id="modalCloseBtn">Fermer</button>
            </div>
        </div>
    `
}

describe('ConfirmationModal', () => {
    let modal: ConfirmationModal
    let overlay: HTMLElement
    let message: HTMLElement

    beforeEach(() => {
        renderModalMarkup()
        modal = new ConfirmationModal()
        overlay = document.getElementById('modalOverlay')!
        message = document.getElementById('modalMessage')!
    })

    it('should show the success message with only a <br> element', () => {
        modal.open('success')

        expect(document.getElementById('modalTitle')!.textContent).toBe('Message envoyé !')
        expect(message.textContent).toBe('Merci pour votre message.Je vous répondrai dans les plus brefs délais.')
        expect(message.children).toHaveLength(1)
        expect(message.children[0].tagName).toBe('BR')
        expect(overlay.classList.contains('is-open')).toBe(true)
        expect(overlay.getAttribute('aria-hidden')).toBe('false')
    })

    it('should show the error message as plain text', () => {
        modal.open('error')

        expect(document.getElementById('modalTitle')!.textContent).toBe('Une erreur est survenue')
        expect(message.textContent).toContain('Votre message n’a pas pu être envoyé')
        expect(message.children).toHaveLength(0)
    })

    it('should replace the previous message when reopened', () => {
        modal.open('error')
        modal.open('success')
        expect(message.children).toHaveLength(1)
        expect(message.textContent).not.toContain('erreur')
    })

    it('should close with the close button', () => {
        modal.open('success')
        document.getElementById('modalCloseBtn')!.click()
        expect(overlay.classList.contains('is-open')).toBe(false)
        expect(overlay.getAttribute('aria-hidden')).toBe('true')
    })

    it('should close with the Escape key', () => {
        modal.open('success')
        document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
        expect(overlay.getAttribute('aria-hidden')).toBe('true')
    })
})
