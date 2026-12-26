// Keep the same buttons in tab order as progress changes. Updating
// their labels in place also keeps focus and scroll on a live entry.
function colonyJournal({enabled,jump,switchSide,initial,toggleDig,prioritize,order}){
  if(!enabled)return {open(){},update(){},alert(){},scouting(){}};
  const panel=$('journal'),toggle=$('journalToggle'),swap=$('journalSwitch');
  toggle.hidden=$('journalHelp').hidden=$('journalKey').hidden=false;
  const search=document.createElement('button');
  search.type='button';
  search.dataset.entry='search';
  search.hidden=true;
  search.innerHTML=`<svg viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#668958" stroke="#c4dd94" d="M5 32 14 10l11 3 11-5 6 24-11 5-12-4-10 5Z"/>
    <path stroke="#334e36" d="m14 11 5 21m6-19 6 23"/>
    <path stroke="#fff2bc" stroke-width="2" stroke-dasharray="2 4" d="M12 31q18-5 9-10t11-4"/>
    <circle cx="33" cy="17" r="3.5" stroke="#ffebbb" fill="#d88649"/>
  </svg>`;
  $('journalEntries').prepend(search);
  const entries={};
  for(const button of panel.querySelectorAll('[data-entry]')){
    const id=button.dataset.entry;
    const title=document.createElement('strong');
    const detail=document.createElement('span');
    const link=document.createElement('span');
    link.className='journalLink';
    button.append(title,detail,link);
    button.onclick=()=>jump(id);
    button.onfocus=()=>button.scrollIntoView({block:'nearest'});
    entries[id]={button,title,detail,link};
  }
  const sites=$('journalSites'),showFood=foodPage({jump,order});
  const pages={milestones:$('journalEntries'),diggers:sites,food:$('journalSupply')};
  let current;
  function page(value){
    current=value;
    for(const [name,section] of Object.entries(pages)){
      section.hidden=name!==current;
      panel.querySelector('[aria-controls="'+section.id+'"]').setAttribute('aria-pressed',String(!section.hidden));
    }
    pages[current].scrollTop=0;
    if(current==='food')$('foodDetails').scrollTop=0;
  }
  $('journalMilestones').onclick=()=>page('milestones');
  $('journalDiggers').onclick=()=>page('diggers');
  $('journalFood').onclick=()=>page('food');
  page(initial==='food'||initial==='diggers'?initial:'milestones');
  $('journalDigPause').onclick=toggleDig;
  const projects=Array.from(sites.querySelectorAll('[data-project]'),(el,i)=>{
    el.append($('digRow').content.cloneNode(true));
    const visit=el.querySelector('.visitSite'),first=el.querySelector('.digFirst');
    visit.prepend(el.querySelector('svg'));
    visit.onclick=()=>jump(i);
    first.onclick=()=>{if(first.getAttribute('aria-pressed')!=='true')prioritize(i)};
    const follow=el.querySelector('.visitCutting');
    follow.onclick=()=>jump('shelf');
    return {el,visit,first,follow,title:visit.querySelector('strong'),detail:visit.querySelector('span'),
      meter:el.querySelector('progress'),count:el.querySelector('.digProgress span')};
  });
  function showDiggers({sites,shelf,allowed,crew,order,first}){
    text($('journalOrder'),order.join(' › ')||(sites[3].open?'All rooms open':'Waste bay'));
    text($('journalCrew'),allowed?crew+' of 2 digging':'Digging paused');
    text($('journalDigPause'),allowed?'Pause digging':'Resume digging');
    for(const [i,s] of sites.entries()){
      const p=projects[i],chosen=s.key===first;
      const caption=s.detail+' · '+s.status;
      const progress=s.work+' / '+s.cost;
      text(p.title,s.title);
      text(p.detail,caption);
      text(p.count,progress);
      p.visit.setAttribute('aria-label','Visit '+s.title+'. '+caption+'. '+progress+' worker-seconds');
      p.meter.max=s.cost;
      p.meter.value=s.work;
      p.meter.setAttribute('aria-label',s.title+' excavation in worker-seconds');
      p.el.classList.toggle('working',s.crew>0);
      p.el.classList.toggle('finished',s.open);
      const hide=s.key==='waste'||s.open||order.length<2;
      if(hide&&p.first===document.activeElement)p.visit.focus({preventScroll:true});
      p.first.hidden=hide;
      if(s.key==='store'){
        if(!shelf&&p.follow===document.activeElement)p.visit.focus({preventScroll:true});
        p.follow.hidden=!shelf;
        if(shelf)p.follow.setAttribute('aria-label','Follow cutting #'+shelf.id+' on the upper shelf');
      }
      if(!hide){
        p.first.setAttribute('aria-label','Dig '+s.title+' first');
        p.first.setAttribute('aria-pressed',String(chosen));
        text(p.first,chosen?'✓ First':'Dig first');
      }
    }
  }
  function open(visible){
    if(visible===!panel.hidden)return;
    const returnFocus=panel.contains(document.activeElement);
    panel.hidden=!visible;
    toggle.setAttribute('aria-expanded',String(visible));
    if(visible){
      page(current);
      $('journalTitle').focus({preventScroll:true});
    }else if(returnFocus){
      toggle.focus({preventScroll:true});
    }
  }
  $('journalClose').onclick=()=>open(false);
  swap.onclick=()=>switchSide();
  // Space activates the focused entry instead of also pausing the game.
  toggle.onkeydown=panel.onkeydown=e=>{
    if(e.key===' '&&e.target.tagName==='BUTTON')e.stopPropagation();
  };
  const text=(node,value)=>{if(node.textContent!==value)node.textContent=value};
  function alert({gap,reserve}){
    const warning=gap||!reserve;
    if(toggle.classList.contains('foodAlert')===warning)return;
    const name=warning?'Colony journal · Check food reserve':'Colony journal';
    toggle.classList.toggle('foodAlert',warning);
    toggle.title=name+' (E)';
    toggle.setAttribute('aria-label',name);
    $('journalFood').classList.toggle('foodAlert',warning);
    $('journalFood').setAttribute('aria-label',warning?'Food · Check reserve':'Food');
  }
  // Keep the field note visible when following a scout closes the book.
  const cue=document.createElement('button');
  cue.id='scoutCue';
  cue.type='button';
  cue.hidden=true;
  cue.className='hud';
  toggle.closest('header').after(cue);
  cue.onclick=()=>jump('search');
  cue.onkeydown=toggle.onkeydown;
  function scouting(frame,side){
    const row=scoutSearch(frame,side);
    cue.hidden=!row||frame[1]>=row.until;
    if(cue.hidden)return;
    cue.disabled=!row.link;
    text(cue,row.cue+(row.link?' · '+row.link+' ›':''));
  }
  let previous;
  function update(model){
    if(!model||previous===model)return;
    const {side,rows}=model;
    if(previous?.side!==side){
      text(swap.firstElementChild,side?'East':'West');
      swap.setAttribute('aria-label',side?'East colony. Switch to West':'West colony. Switch to East');
    }
    search.hidden=!rows.some(row=>row.id==='search');
    // The survey already links to Piper until a later find takes its place.
    entries.report.button.hidden=rows.some(row=>row.id==='search'&&row.done)&&
      rows.some(row=>row.id==='report'&&row.target?.id===5);
    for(const row of rows){
      const {button,title,detail,link}=entries[row.id];
      text(title,row.title);
      text(detail,row.detail);
      text(link,row.link);
      button.disabled=!row.link;
      button.classList.toggle('done',!!row.done);
      button.classList.toggle('active',!!row.active);
      const state=row.done?'Complete':row.active?'In progress':'Waiting';
      const name=[row.title,state,row.detail,row.link].filter(Boolean).join('. ');
      if(button.getAttribute('aria-label')!==name)button.setAttribute('aria-label',name);
    }
    showDiggers(model.digging);
    showFood(model.food,model.now);
    previous=model;
  }
  return {open,update,alert,scouting};
}
