(()=>{
  const guide=document.querySelector('#pitch-guide')
  if(!guide)return
  const tabs=[...guide.querySelectorAll('[role=tab]')]
  function select(index){
    tabs.forEach((tab,i)=>{
      const active=i===index
      tab.tabIndex=active?0:-1
      tab.setAttribute('aria-selected',active)
      document.getElementById(tab.getAttribute('aria-controls')).hidden=!active
    })
    tabs[index].focus({preventScroll:true})
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>select(i)
    tab.onkeydown=e=>{
      const to={ArrowRight:(i+1)%tabs.length,ArrowLeft:(i+tabs.length-1)%tabs.length,Home:0,End:tabs.length-1}[e.key]
      if(to!==undefined){e.preventDefault();select(to)}
    }
  })
  const open=guide.querySelector('.pg-open')
  open.onclick=()=>{
    const modal=document.getElementById('mobius-case-0')
    document.querySelector('.mobius-case-link[aria-controls="mobius-case-0"]').click()
    modal.addEventListener('close',()=>requestAnimationFrame(()=>open.focus({preventScroll:true})),{once:true})
  }
  const form=document.querySelector('#brief form')
  if(!form)return
  const due=form.elements.due
  const now=new Date()
  due.min=new Date(now-now.getTimezoneOffset()*60000).toISOString().slice(0,10)
  form.addEventListener('submit',e=>{
    e.preventDefault()
    const date=due.value?due.value.split('-').reverse().join('.'):'срок обсудим'
    const trigger=document.querySelector('.pitch-footer-cta[data-contact-trigger]')
    const old=trigger.dataset.contactStage
    trigger.dataset.contactStage=form.elements.audience.value+' · '+date
    trigger.click()
    if(old===undefined)delete trigger.dataset.contactStage
    else trigger.dataset.contactStage=old
  })
})()
