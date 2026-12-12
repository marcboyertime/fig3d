import {attachReading} from './reading.mjs';

// The pager, outline and model all use the adapter's section index. Reading the
// references, dragging the camera or changing the figure never advances a step.
export function createGuide(o, v, jumpTo, opening) {
  const root = document.documentElement, bar = o.bar, ex = o.explorer;
  const steps = o.sections;
  const pager = ex.querySelector('.v2-pager');
  const prev = pager.querySelector('.v2-prev'), next = pager.querySelector('.v2-next');
  const pos = pager.querySelector('.v2-pos');
  const button = (name, label) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = name; b.textContent = label;
    return b;
  };
  const trigger = button('guide-trigger', '');
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', 'guide-index');
  trigger.append(pos, document.createElement('span'));
  trigger.lastChild.className = 'guide-chapter';
  prev.textContent = '←'; prev.setAttribute('aria-label','Previous step');
  prev.setAttribute('aria-keyshortcuts','ArrowLeft');
  next.setAttribute('aria-keyshortcuts','ArrowRight');
  next.toggleAttribute('data-glow', !o.reduced);
  pager.prepend(trigger);
  bar.append(pager);
  const skip = button('guide-skip', 'Skip intro');
  skip.hidden = true; pager.before(skip);
  const dialog = document.createElement('dialog');
  dialog.id = 'guide-index'; dialog.setAttribute('aria-labelledby','guide-heading');
  const title = document.createElement('h2'); title.id = 'guide-heading'; title.textContent = o.title;
  const close = button('guide-close','×'); close.setAttribute('aria-label','Close steps');
  const top = document.createElement('header'); top.append(title,close); dialog.append(top);
  const list = document.createElement('nav'); list.setAttribute('aria-label','Walkthrough steps'); dialog.append(list);
  const links = steps.map((s,k) => {
    if (!k || s.ch !== steps[k-1].ch) {
      const h = document.createElement('h3'); h.textContent = o.chapters[s.ch]; list.append(h);
    }
    const b = button('guide-jump',s.short);
    const num = document.createElement('span'); num.textContent = String(k+1).padStart(2,'0'); b.prepend(num);
    b.dataset.step = s.id;
    b.addEventListener('click', () => { dialog.close(); jumpTo(k); });
    list.append(b); return b;
  });
  if (o.back) {
    const home = document.createElement('a'); home.href = o.back.href;
    home.textContent = 'All visualizations ↗'; dialog.append(home);
  }
  document.body.append(dialog);
  trigger.addEventListener('click', () => {
    dialog.showModal(); links[v.cur].focus({preventScroll:true});
    links[v.cur].scrollIntoView({block:'nearest',behavior:'instant'});
  });
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) {
    const r = dialog.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close();
  }});
  const status = document.createElement('span'); status.className = 'guide-status';
  status.setAttribute('role','status'); pager.append(status);
  const dock = ex.querySelector('.v2-dock'), stageColumn = o.stage.closest('.stage-column');
  const stack = matchMedia('(max-width:860px)');
  // Keep the dock in the caption row, outside the model's sticky area.
  // Older desktop layouts without subgrid still use a single flex column.
  if (!CSS.supports('grid-template-rows', 'subgrid')) {
    const positionDock = () => stack.matches ? stageColumn.after(dock) : stageColumn.append(dock);
    positionDock(); stack.addEventListener('change', positionDock);
  } else stageColumn.after(dock);
  const tabs = document.createElement('div'); tabs.className = 'guide-switch';
  const chart = o.paper.matches('.v2-chart,.v2-dview');
  const model = button('guide-view',o.paper.matches('.v2-dview') ? 'Animation' : '3D model');
  const source = button('guide-view',chart ? 'Chart' : 'Paper figure');
  tabs.append(model, source); ex.prepend(tabs);
  function view(paper) {
    root.classList.toggle('guide-paper',paper);
    source.setAttribute('aria-pressed',String(paper)); model.setAttribute('aria-pressed',String(!paper));
  }
  view(false);
  model.onclick = () => view(false); source.onclick = () => view(true);
  const stop = () => { window.Fig3DOpening?.finish(); if (opening.on()) opening.end(); };
  skip.onclick = () => { stop(); trigger.focus({preventScroll:true}); };
  // The extra controls use each page's existing nodes. Keep them separate
  // from the short source note so the evidence is easy to scan on its own.
  const extras = new Map();
  const heading = document.querySelector('h1').closest('.page-head,.intro,.lesson-title,.heading,.module-head');
  heading?.classList.add('guide-cover');
  const reading = attachReading(o, jumpTo, list, dialog, trigger, stop);
  for (const section of v.secs) {
    const more = section.querySelector('.v2-morebtn');
    more.firstChild.textContent = 'Details & sources ';
  }
  return {
    update(k) {
      reading?.returnToView();
      for (const [panel,extra] of extras) {
        if (panel.parentNode === extra) extra.before(panel);
        extra.remove();
      }
      ex.dataset.reading = steps[k].id;
      if (o.stage.id === 'stage') model.textContent = steps[k].id.startsWith('barrier') ? '1D model' : '3D model';
      const s = steps[k], end = k === steps.length - 1;
      links.forEach((b,i) => i === k ? b.setAttribute('aria-current','step') : b.removeAttribute('aria-current'));
      trigger.lastChild.textContent = s.short;
      trigger.setAttribute('aria-label', 'All steps, step '+(k+1)+' of '+steps.length+', '+s.short);
      next.replaceChildren();
      const label = document.createElement('span'); label.className = 'next-label';
      label.textContent = end ? 'Finish' : 'Next';
      if (!end) {
        const word = document.createElement('span'); word.className = 'next-word';
        word.textContent = ' step'; label.append(word);
      }
      const symbol = document.createElement('span'); symbol.setAttribute('aria-hidden','true');
      symbol.textContent = end ? '✓' : '→'; next.append(label,symbol);
      next.setAttribute('aria-label',end ? 'Finish and read the summary' : 'Next step, '+steps[k+1].short);
      status.textContent = 'Step '+(k+1)+' of '+steps.length+'. '+v.secs[k].querySelector('h2').textContent;
      bar.style.setProperty('--read-progress', (k+1)/steps.length*100+'%');
      if (o.stage.classList.contains('v2-key-on')) v.kb?.click();
    },
    reveal(instant) {
      // Keep the two pictures stationary when stepping. Return from a long
      // technical note only when the start of the workspace has left view.
      if (ex.getBoundingClientRect().top < v.mast - 1)
        ex.scrollIntoView({block:'start',behavior:instant || o.reduced ? 'instant' : 'smooth'});
    },
    intro(on) {
      if (skip.hidden === on) { skip.hidden = !on; root.classList.toggle('guide-opening',on); }
    },
    details(body,open) {
      const panel = body.querySelector(':scope > .v2-pane, :scope > .pane');
      if (panel) {
        let extra = extras.get(panel);
        if (!extra) {
          extra = document.createElement('details'); extra.className = 'guide-extra';
          const summary = document.createElement('summary');
          summary.textContent = 'Full explanation and controls';
          extra.append(summary); extras.set(panel, extra);
        }
        extra.open = false; body.append(extra); extra.append(panel);
      }
      if (!open) return;
      requestAnimationFrame(() => {
        if (!body.hidden && body.getBoundingClientRect().top > innerHeight - 110)
          body.scrollIntoView({block:'center',behavior:o.reduced ? 'instant' : 'smooth'});
      });
    },
    finish() { reading?.finish(); }
  };
}
