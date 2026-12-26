// Keep the same four buttons in tab order as progress changes. Updating
// their labels in place also keeps focus and scroll on a live entry.
function colonyJournal({enabled,jump,switchSide}){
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
  function open(visible){
    if(visible===!panel.hidden)return;
    const returnFocus=panel.contains(document.activeElement);
    panel.hidden=!visible;
    toggle.setAttribute('aria-expanded',String(visible));
    if(visible){
      $('journalEntries').scrollTop=0;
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
    previous=model;
  }
  return {open,update};
}
