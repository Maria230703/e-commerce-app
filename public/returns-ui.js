import { CUSTOM_FRAME_MESSAGE } from './returns-logic.js';

// §REQ:RESI-E-RCSS-4AZRKU, §REQ:RESI-E-RCSS-8BKJZ7, §REQ:RESI-E-RCSS-8WN4V9 — testi e pagine dei resi (simulati)

export const RETURN_FREE_NOTE = 'Reso gratuito entro 14 giorni';
export const FRAME_NOT_RETURNABLE_NOTE = 'Le cornici personalizzate non sono rendibili';
export const RETURN_PROTOTYPE_NOTICE = 'Prototipo di tirocinio: nessun reso reale';

/** La pagina "Resi e recesso": il titolo (h1) è quello della pagina, qui ci sono solo le sezioni. */
export function renderReturnsInfoMarkup() {
  return `
    <article class="returns-info" aria-labelledby="page-title">
      <section class="returns-section">
        <h2>Termine per il reso</h2>
        <p>Puoi richiedere il reso entro 14 giorni dalla data dell'ordine confermato.</p>
        <p>Nel prototipo la consegna è simulata, mentre per legge il termine conta dalla consegna.</p>
      </section>
      <section class="returns-section">
        <h2>Come richiedere il reso</h2>
        <p>Compila il modulo con il numero d'ordine e l'email usata per l'acquisto, scegli gli articoli e il motivo, poi conferma.</p>
        <a class="returns-cta" href="/reso">Richiedi un reso</a>
      </section>
      <section class="returns-section">
        <h2>Cornici personalizzate</h2>
        <p>${CUSTOM_FRAME_MESSAGE}</p>
      </section>
      <section class="returns-section">
        <h2>Spese di restituzione</h2>
        <p>Le spese di restituzione sono a carico del negozio: riceverai un'etichetta di reso gratuita (simulata).</p>
      </section>
      <section class="returns-section">
        <h2>Rimborso</h2>
        <p>Il rimborso avviene entro 14 giorni dalla comunicazione del reso (simulato).</p>
      </section>
      <p class="returns-notice" role="note">${RETURN_PROTOTYPE_NOTICE}</p>
    </article>
  `;
}
