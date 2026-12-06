// ============================================================
// ui/extraDownload.js — Asking before an optional component is downloaded
// (backend: install_extra, e.g. the offline translator), then its
// progress (import_progress). askAndDownload resolves true once it is
// there, false when the user cancels.
// ============================================================

import { progressBar } from './busy.js';

/** A small dialog: `message`, Download / Cancel, then the download's progress; true once installed. */
export function askAndDownload(api, { name, title, message }) {
    return new Promise(resolve => {
        const backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop show';
        backdrop.id = 'extra-download-modal';
        backdrop.innerHTML = `
            <div class="modal" style="max-width: 460px;">
                <h3 class="extra-title"></h3>
                <p class="extra-text"></p>
                <div class="prop-hint extra-status"></div>
                <div class="modal-error extra-error"></div>
                <div class="modal-actions">
                    <button class="btn btn-secondary" data-extra="no">Cancel</button>
                    <button class="btn btn-primary" data-extra="yes">Download</button>
                </div>
            </div>`;
        backdrop.querySelector('.extra-title').textContent = title || 'Download';
        backdrop.querySelector('.extra-text').textContent = message;
        document.body.appendChild(backdrop);
        const done = (ok) => { backdrop.remove(); resolve(ok); };
        const yes = backdrop.querySelector('[data-extra="yes"]');
        backdrop.querySelector('[data-extra="no"]').onclick = () => done(false);
        yes.onclick = async () => {
            yes.disabled = true;
            const status = backdrop.querySelector('.extra-status');
            progressBar(status, { stage: 'Downloading' });
            const poll = setInterval(async () => {
                try {
                    const p = await api.import_progress();
                    if (p && p.success && p.stage) progressBar(status, p);
                } catch (e) { /* the bar just stays */ }
            }, 250);
            let got;
            try {
                got = await api.install_extra(name);
            } catch (e) {
                got = { success: false, error: e.message };
            } finally {
                clearInterval(poll);
            }
            if (got && got.success) return done(true);
            status.textContent = '';
            backdrop.querySelector('.extra-error').textContent = (got && got.error) || 'Download failed';
            yes.disabled = false;
            yes.textContent = 'Try again';
        };
    });
}
