import {showReading,returnToView} from '../view-state.mjs';

// The conclusion comes from the page. Captions, permissions and model
// records stay attached to their original nodes so live figure changes
// continue to update the source a reader sees.
export function attachReading(o, jumpTo, menu, dialog, trigger, stop) {
  const template = document.querySelector('#guide-notes');
  if (!template) return null;
  const reading = document.createElement('section');
  reading.className = 'guide-reading';
  reading.setAttribute('aria-labelledby','summary');
  reading.append(template.content.cloneNode(true));
  const title = reading.querySelector('h2');
  title.id = 'summary'; title.className = 'guide-background'; title.tabIndex = -1;
  const sourceRow = reading.querySelector(':scope > details:last-of-type');
  for (const slot of reading.querySelectorAll('[data-include]')) {
    slot.append(...document.querySelectorAll(slot.dataset.include));
  }
  const originals = document.querySelectorAll('.fig-intro,.primer,.paper-context,.source-words,section.notes,.model-notes');
  for (const part of originals) {
    // Keep named destinations on the disclosure that now owns their content.
    const anchor = part.querySelector('#model-details,#words-title') || part;
    if (anchor.id) { sourceRow.id = anchor.id; anchor.removeAttribute('id'); }
    part.hidden = true;
    part.classList.add('reading-original');
  }
  // Reserve a full reading view even on a tall desktop. A partial model or
  // a row of controls above the heading would look like part of the answer.
  const end = document.createElement('div');
  end.className = 'reading-end';
  o.explorer.after(end); end.append(reading);
  const nearby = document.querySelector('.nearby');
  if (nearby) {
    nearby.querySelector('h2').textContent = 'Keep exploring';
    end.append(nearby);
  }
  for (const br of reading.querySelectorAll('.notes-grid h2 br')) br.replaceWith(' ');
  const behavior = o.reduced ? 'instant' : 'smooth';
  const stepHash = () => '#' + o.explorer.querySelector('.v2-step.is-current').dataset.sec;
  function finish(instant = false) {
    showReading('#summary',stepHash());
    title.focus({preventScroll:true});
    title.scrollIntoView({block:'start',behavior:instant ? 'instant' : behavior});
  }
  const summaryButton = document.createElement('button');
  summaryButton.type = 'button'; summaryButton.className = 'guide-summary-link';
  summaryButton.textContent = 'Summary and sources';
  summaryButton.addEventListener('click', () => { dialog.close(); stop(); finish(); });
  menu.append(summaryButton);
  const resume = document.createElement('button');
  resume.type = 'button'; resume.className = 'guide-resume';
  resume.textContent = '↑ Resume';
  resume.setAttribute('aria-label','Return to the current step');
  trigger.after(resume);
  resume.addEventListener('click', () => {
    returnToView();
    trigger.focus({preventScroll:true});
    o.explorer.scrollIntoView({block:'start',behavior});
  });
  // Keep the outline accessible while the walkthrough is off screen. Avoid
  // layout reads in the animation loop and preserve the current camera.
  const visible = new IntersectionObserver(([e]) => {
    if (e.isIntersecting && o.bar.classList.contains('reading-now')) returnToView();
    o.bar.classList.toggle('reading-now', !e.isIntersecting && e.boundingClientRect.bottom <= o.bar.offsetHeight);
  }, {rootMargin:'-'+o.bar.offsetHeight+'px 0px 0px'});
  visible.observe(o.explorer);
  for (const button of reading.querySelectorAll('[data-revisit]')) {
    const k = o.sections.findIndex(s => s.id === button.dataset.revisit);
    button.addEventListener('click', () => {
      trigger.focus({preventScroll:true});
      jumpTo(k);
    });
  }
  const modelNotes = reading.querySelector('[data-model-notes]');
  modelNotes?.addEventListener('click', () => document.querySelector('#model-dialog').showModal());
  const rows = [...reading.querySelectorAll(':scope > details')];
  // Keep the summary just clicked in place when a long earlier answer closes.
  // Native details still provides keyboard activation and find-in-page.
  for (const item of rows) {
    const heading = item.querySelector('summary');
    heading.addEventListener('click', event => {
      if (item.open || event.defaultPrevented) return;
      event.preventDefault();
      const y = heading.getBoundingClientRect().top;
      // Expand before closing the old row so there is still enough page
      // below the reader to keep the heading on screen.
      item.open = true;
      for (const other of rows) if (other !== item) other.open = false;
      const dy = heading.getBoundingClientRect().top - y;
      if (dy) window.scrollBy({top:dy,behavior:'instant'});
    });
    item.addEventListener('toggle', () => {
      if (!item.open) return;
      const y = heading.getBoundingClientRect().top;
      if (y + item.offsetHeight > innerHeight - 12 || y < o.bar.offsetHeight) heading.scrollIntoView({block:'start',behavior});
    });
  }
  const map = reading.querySelector('.row-map');
  if (map) {
    const buttons = [...map.querySelectorAll('.row-selector button')];
    const descriptions = [...map.querySelectorAll('figcaption > div')];
    // Boundaries between rows in Hau et al. Figure 1, 1500 × 850 pixels.
    const edges = [0,317,559,850];
    function highlight(index) {
      buttons.forEach((b,i) => {
        b.setAttribute('aria-pressed', String(index === i));
        descriptions[i].hidden = index !== i;
      });
      map.style.setProperty('--row-top', (edges[index]/850*100)+'%');
      map.style.setProperty('--row-height', ((edges[index+1]-edges[index])/850*100)+'%');
    }
    buttons.forEach((b,i) => b.addEventListener('click', () => highlight(i)));
    map.querySelector('.row-sheet').addEventListener('click', e => {
      const rect = e.currentTarget.getBoundingClientRect();
      const y = (e.clientY-rect.top)*850/rect.height;
      highlight(y < edges[1] ? 0 : y < edges[2] ? 1 : 2);
    });
    highlight(0);
  }
  const hash = location.hash;
  function route(id) {
    if (id === '#summary') finish(true);
    if (sourceRow.id && id === '#' + sourceRow.id) {
      showReading(id,stepHash());
      sourceRow.open = true;
      sourceRow.querySelector('summary').focus({preventScroll:true});
      sourceRow.scrollIntoView({block:'start',behavior:'instant'});
    }
  }
  addEventListener('hashchange', () => route(location.hash));
  if (hash === '#summary' || (sourceRow.id && hash === '#' + sourceRow.id)) {
    document.fonts.ready.then(() => requestAnimationFrame(() => { stop(); route(hash); }));
  }
  return {finish,returnToView};
}
