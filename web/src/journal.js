// Keep the same four buttons in tab order as progress changes. Updating
// their labels in place also keeps focus and scroll on a live entry.
function colonyJournal({enabled,jump,switchSide,diggers,toggleDig,prioritize}){
  if(!enabled)return {open(){},update(){}};
  const panel=$('journal'),toggle=$('journalToggle'),swap=$('journalSwitch');
  toggle.hidden=$('journalHelp').hidden=$('journalKey').hidden=false;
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
  const list=$('journalEntries'),sites=$('journalSites');
  function page(value){
    diggers=value;
    list.hidden=value;
    sites.hidden=!value;
    $('journalDiggers').setAttribute('aria-pressed',String(value));
    $('journalMilestones').setAttribute('aria-pressed',String(!value));
    (value?sites:list).scrollTop=0;
  }
  $('journalMilestones').onclick=()=>page(false);
  $('journalDiggers').onclick=()=>page(true);
  page(diggers);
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
      page(diggers);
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
  let previous;
  function update(model){
    if(!model||previous===model)return;
    const {side,rows}=model;
    if(previous?.side!==side){
      text(swap.firstElementChild,side?'East':'West');
      swap.setAttribute('aria-label',side?'East colony. Switch to West':'West colony. Switch to East');
    }
    for(const row of rows){
      const {button,title,detail,link}=entries[row.id];
      text(title,row.title);
      text(detail,row.detail);
      text(link,row.link);
      button.disabled=!row.link;
      button.classList.toggle('done',row.done);
      button.classList.toggle('active',row.active);
      const state=row.done?'Complete':row.active?'In progress':'Waiting';
      const name=[row.title,state,row.detail,row.link].filter(Boolean).join('. ');
      if(button.getAttribute('aria-label')!==name)button.setAttribute('aria-label',name);
    }
    showDiggers(model.digging);
    previous=model;
  }
  return {open,update};
}
