(function(){
  'use strict';
  var lb=document.getElementById('lb'),imgs=document.getElementById('lbImgs');
  var panel=document.getElementById('panel'),pBody=document.getElementById('panelBody'),
      pTitle=document.getElementById('panelTitle'),pBack=document.getElementById('panelBack'),
      pBg=document.getElementById('panelBg'),pSheet=document.getElementById('panelSheet');
  var cartEl=document.getElementById('cart'),cartBack=document.getElementById('cartBack'),
      cartBg=document.getElementById('cartBg'),cartSheet=document.getElementById('cartSheet');
  var fab=document.getElementById('cartBar'),fabN=document.getElementById('cartN'),fabT=document.getElementById('cartT');
  var linesEl=document.getElementById('cartLines'),totalEl=document.getElementById('cartTotal'),
      weightsNote=document.getElementById('weightsNote'),
      weightFinalNote=document.getElementById('weightFinalNote');
  var step1=document.getElementById('step1'),step2=document.getElementById('step2'),
      stepper=document.getElementById('stepper'),primary=document.getElementById('primaryBtn'),
      cartTitle=document.getElementById('cartTitle');
  var curStep=1;

  var DATA=JSON.parse(document.getElementById('menuData').textContent);
  var ITEMS={};
  DATA.sections.forEach(function(s){
    s.items.forEach(function(it,i){
      ITEMS[s.id+':'+i]={name:it.n,price:Number(it.p),unit:it.u,section:s.name,secId:s.id,options:it.o||null,ph:it.ph||'',ds:it.d||''};
    });
  });
  var cart=[];
  /* ── the ticker line ─────────────────────────────────────────────────────────
     Change the wording here and nowhere else: this string fills every segment of
     the strip at the top of the page. Keep it short, and keep it to things that
     are true (no offers or discounts unless he has one). */
  var TICKER_TEXT='متنساش تسألنا عن العروض ، ادخل لأقرب فرع لحضرتك واسأل عن العروض';
  /* ──────────────────────────────────────────────────────────────────────────── */

  var offersBand=document.querySelector('.offers-band'),
      offersViewport=offersBand&&offersBand.querySelector('.offers-viewport'),
      offersTrack=offersBand&&offersBand.querySelector('.offers-track'),
      offersSegment=offersTrack&&offersTrack.querySelector('.offers-segment');

  function fillTicker(){
    if(!offersBand)return;
    [].forEach.call(offersBand.querySelectorAll('.offers-segment'),function(el){el.textContent=TICKER_TEXT;});
    var sr=offersBand.querySelector('.offers-sr');
    if(sr)sr.textContent=TICKER_TEXT;
  }
  function configureOffers(){
    if(!offersBand||!offersViewport||!offersTrack||!offersSegment)return;
    var segmentWidth=offersSegment.getBoundingClientRect().width,
        viewportWidth=offersViewport.clientWidth,
        gap=parseFloat(getComputedStyle(offersTrack).columnGap)||0,
        cycleWidth=segmentWidth+gap;
    if(!segmentWidth||!viewportWidth)return;
    var start=-cycleWidth;
    offersTrack.style.setProperty('--offers-start-x',start+'px');
    offersTrack.style.setProperty('--offers-end-x','0px');
    offersTrack.style.setProperty('--offers-duration',(cycleWidth/34)+'s');
  }
  function syncOffers(){
    if(!offersBand)return;
    var sentBar=document.getElementById('sentBar');
    var hidden=!!document.querySelector('.panel.on, .opts.on, .drawer.on, .search.on')
      ||lb.classList.contains('on')
      ||!!(sentBar&&!sentBar.hidden);
    offersBand.classList.toggle('is-hidden',hidden);
    offersBand.setAttribute('aria-hidden',hidden?'true':'false');
  }

  function esc(t){return String(t).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
  function syncLock(){
    var any=document.querySelector('.panel.on, .opts.on, .drawer.on, .search.on')||lb.classList.contains('on');
    document.body.style.overflow=any?'hidden':'';
    syncOffers();
  }
  function qtyOf(k){for(var i=0;i<cart.length;i++){if(cart[i].k===k)return cart[i].qty;}return 0;}
  function total(){var t=0;cart.forEach(function(l){t+=ITEMS[l.k].price*l.qty;});return t;}
  function count(){var n=0;cart.forEach(function(l){n+=l.qty;});return n;}

  /* lightbox for the printed pages */
  function openLb(srcs,alt){
    imgs.innerHTML='';
    srcs.forEach(function(s){
      var i=document.createElement('img');
      i.src=s;i.alt=alt||'';i.decoding='async';
      imgs.appendChild(i);
    });
    lb.classList.add('on');syncLock();
  }
  function closeLb(){lb.classList.remove('on');imgs.innerHTML='';syncLock();}
  var printed=document.getElementById('printedLink');
  if(printed){
    printed.addEventListener('click',function(e){
      e.preventDefault();
      openLb(['img/menu-1-full.jpg?v=2','img/menu-2-full.jpg?v=2'],'المنيو المطبوع - مخبوزات النادي');
    });
  }
  document.getElementById('lbClose').addEventListener('click',closeLb);
  lb.addEventListener('click',function(e){if(e.target===lb)closeLb();});

  /* section panel */
  var currentSec=null;
  function openPanel(id,name){
    var target=document.getElementById('p-'+id);
    if(!target)return;
    [].forEach.call(document.querySelectorAll('.panel-sec'),function(s){s.hidden=(s!==target);});
    pTitle.textContent=name;
    var fl=document.querySelector('.tile[data-target="p-'+id+'"] .tile-nm .flame');
    if(fl)pTitle.appendChild(fl.cloneNode(true));
    panel.classList.add('on');
    panel.setAttribute('aria-hidden','false');
    pBody.scrollTop=0;
    currentSec=id;
    syncLock();
    pSheet.focus({preventScroll:true});
  }
  function closePanel(){
    if(!panel.classList.contains('on'))return;
    panel.classList.remove('on');
    panel.setAttribute('aria-hidden','true');
    var t=currentSec?document.querySelector('.tile[data-target="p-'+currentSec+'"]'):null;
    currentSec=null;
    syncLock();
    if(t)t.focus({preventScroll:true});
  }
  [].forEach.call(document.querySelectorAll('.tile'),function(t){
    t.addEventListener('click',function(){
      openPanel(t.getAttribute('data-target').slice(2),t.querySelector('.tile-nm').textContent);
    });
  });
  pBack.addEventListener('click',closePanel);
  pBg.addEventListener('click',closePanel);

  /* side menu */
  var drawerEl=document.getElementById('drawer'),dSheet=document.getElementById('drawerSheet'),
      dBtn=document.getElementById('navBtn'),dBg=document.getElementById('drawerBg'),
      dClose=document.getElementById('drawerClose');
  function openDrawer(){
    drawerEl.classList.add('on');
    drawerEl.setAttribute('aria-hidden','false');
    if(dBtn)dBtn.setAttribute('aria-expanded','true');
    syncLock();
    if(dSheet)dSheet.focus({preventScroll:true});
  }
  function closeDrawer(){
    if(!drawerEl.classList.contains('on'))return;
    drawerEl.classList.remove('on');
    drawerEl.setAttribute('aria-hidden','true');
    if(dBtn)dBtn.setAttribute('aria-expanded','false');
    syncLock();
    if(dBtn)dBtn.focus({preventScroll:true});
  }

  /* search */
  var searchEl=document.getElementById('search'),sSheet=document.getElementById('searchSheet'),
      sBtn=document.getElementById('searchBtn'),sBg=document.getElementById('searchBg'),
      sBack=document.getElementById('searchBack'),sInput=document.getElementById('searchInput'),
      sClear=document.getElementById('searchClear'),sGo=document.getElementById('searchGo'),
      sBody=document.getElementById('searchBody');
  var UNIT_MARK={'قطعة':'/قطعة','بوكس':'/بوكس','كيلو':'/كجم','باكيت':'/باكيت'};

  /* people type the same Arabic word four different ways; fold them together */
  function norm(x){
    return String(x||'')
      .replace(/[\u064B-\u0652\u0670\u0640]/g,'')
      .replace(/[\u0623\u0625\u0622\u0671]/g,'\u0627')
      .replace(/\u0649/g,'\u064A')
      .replace(/\u0626/g,'\u064A')
      .replace(/\u0624/g,'\u0648')
      .replace(/\u0629/g,'\u0647')
      .replace(/[\u200C-\u200F]/g,'')
      .replace(/\s+/g,' ')
      .trim()
      .toLowerCase();
  }
  var SIDX=[];
  DATA.sections.forEach(function(s){
    s.items.forEach(function(it,i){
      SIDX.push({k:s.id+':'+i,secId:s.id,ns:norm(s.name),n:norm(it.n)});
    });
  });
  /* search: every word he types has to match, in any order */
  function tokensOf(q){return q?q.split(' ').filter(function(x){return !!x;}):[];}
  /* a typed word counts if the name has it as typed, or without a leading ال,
     so «البقسماط» finds بقسماط. Only the start of the word is touched. */
  function hasWord(name,t){
    if(name.indexOf(t)>-1)return true;
    if(t.length>2&&t.slice(0,2)==='\u0627\u0644')return name.indexOf(t.slice(2))>-1;
    return false;
  }
  function hitRank(row,tk){
    var i;
    /* the item's own name is the only thing that counts: every word he typed has to be in it,
       in any order. Section names and descriptions are never searched. */
    for(i=0;i<tk.length;i++){if(!hasWord(row.n,tk[i]))return -1;}
    if(row.n.indexOf(tk.join(' '))>-1)return 0;   /* the name carries the phrase */
    if(row.n.indexOf(tk[0])===0)return 1;          /* the name starts with it */
    return 2;
  }
  function srow(k){
    var it=ITEMS[k],mark=UNIT_MARK[it.unit]||'',off=isOff(k),n=qtyAll(k);
    var ph=it.ph
      ? '<span class="ph"><img src="'+it.ph+'" alt="'+esc(it.name)+'" loading="lazy" decoding="async" width="144" height="144"></span>'
      : '<span class="ph ph-empty" aria-hidden="true"></span>';
    return '<li class="it'+(off?' is-off':'')+'" data-k="'+k+'">'
      +ph
      +'<span class="body"><span class="nw"><span class="nm">'+esc(it.name)+'</span><span class="sold">غير متوفر</span></span>'
      +'<span class="sr-sec">'+esc(it.section)+'</span>'
      +'<span class="row2"><span class="prg"><span class="pr">'+it.price+'</span><span class="cur">ج.م</span><span class="un">'+mark+'</span></span>'
      +'<span class="addw"><span class="cnt"'+(n?'':' hidden')+'>'+n+'</span>'
      +'<button type="button" class="addbtn" aria-label="أضف '+esc(it.name)+' إلى السلة"'+(off?' disabled':'')+'>'
      +'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
      +'<span>أضف للسلة</span></button></span></span></span></li>';
  }
  function renderSearch(raw){
    if(!sBody)return;
    var tk=tokensOf(norm(raw)),q=String(raw||'').trim(),hits=[],i,r;
    for(i=0;i<SIDX.length;i++){
      if(!tk.length){hits.push({k:SIDX[i].k,rank:0,ord:i});continue;}
      r=hitRank(SIDX[i],tk);
      if(r>=0)hits.push({k:SIDX[i].k,rank:r,ord:i});
    }
    if(!hits.length){
      sBody.innerHTML='<div class="sr-empty"><b>مفيش نتائج لـ «'+esc(q)+'»</b>'
        +'<span>جرّب كلمة تانية، أو ادخل على القسم من هنا:</span></div>'
        +'<div class="sr-chips">'+DATA.sections.map(function(s){
          return '<button type="button" class="sr-chip" data-sec="'+s.id+'">'+esc(s.name)+'</button>';
        }).join('')+'</div>';
      return;
    }
    hits.sort(function(a,b){return (a.rank-b.rank)||(a.ord-b.ord);});
    var out='<p class="sr-count">'+hits.length+' نتيجة</p><ul class="items">';
    for(i=0;i<hits.length;i++)out+=srow(hits[i].k);
    out+='</ul>';
    sBody.innerHTML=out;
    sBody.scrollTop=0;
  }
  function openSearch(){
    if(!searchEl||!availabilityReady||!browsingBranch)return;
    searchEl.classList.add('on');
    searchEl.setAttribute('aria-hidden','false');
    sInput.value='';
    if(sClear)sClear.hidden=true;
    renderSearch('');
    syncLock();
    setTimeout(function(){try{sInput.focus();}catch(e){}},80);
  }
  function closeSearch(){
    if(!searchEl||!searchEl.classList.contains('on'))return;
    searchEl.classList.remove('on');
    searchEl.setAttribute('aria-hidden','true');
    syncLock();
    if(sBtn)sBtn.focus({preventScroll:true});
  }
  if(sBtn)sBtn.addEventListener('click',openSearch);
  var mtBtn=document.getElementById('menuSearchBtn');
  if(mtBtn)mtBtn.addEventListener('click',openSearch);
  if(sBack)sBack.addEventListener('click',closeSearch);
  if(sBg)sBg.addEventListener('click',closeSearch);
  /* the search runs when he taps the magnifier or uses the keyboard's search key,
     not on every letter he types */
  function runSearch(){
    renderSearch(sInput?sInput.value:'');
    if(sInput&&sInput.blur)sInput.blur();
  }
  if(sGo)sGo.addEventListener('click',runSearch);
  if(sClear)sClear.addEventListener('click',function(){
    sInput.value='';sClear.hidden=true;runSearch();sInput.focus();
  });
  if(sInput)sInput.addEventListener('input',function(){
    if(sClear)sClear.hidden=!sInput.value;
  });
  if(sInput)sInput.addEventListener('keydown',function(e){
    if(e.key==='Enter'||e.keyCode===13){e.preventDefault();runSearch();}
  });
  if(sBody)sBody.addEventListener('click',function(e){
    var c=e.target.closest?e.target.closest('.sr-chip'):null;
    if(!c)return;
    var id=c.getAttribute('data-sec');
    var tile=document.querySelector('.tile[data-target="p-'+id+'"]');
    closeSearch();
    if(tile)tile.click();
  });
  if(dBtn)dBtn.addEventListener('click',openDrawer);
  if(dClose)dClose.addEventListener('click',closeDrawer);
  if(dBg)dBg.addEventListener('click',closeDrawer);

  /* cart */
  function lineOf(k,o){
    for(var i=0;i<cart.length;i++){if(cart[i].k===k&&cart[i].o===o)return cart[i];}
    return null;
  }
  function qtyOf(k,o){var l=lineOf(k,o);return l?l.qty:0;}
  function qtyAll(k){var n=0;cart.forEach(function(l){if(l.k===k)n+=l.qty;});return n;}
  function optPrice(it,o){
    if(o>=0&&it.options)return Number(it.options[o].p);
    return it.price;
  }
  function linePrice(l){return optPrice(ITEMS[l.k],l.o)*l.qty;}
  function lineLabel(l){
    var it=ITEMS[l.k];
    if(l.o>=0&&it.options)return it.name+' \u2014 '+it.options[l.o].l;
    return it.name;
  }
  function total(){var t=0;cart.forEach(function(l){t+=linePrice(l);});return t;}
  function count(){var n=0;cart.forEach(function(l){n+=l.qty;});return n;}
  function addItem(k,o){
    if(!ITEMS[k])return;
    if(isOff(k))return;
    var l=lineOf(k,o);
    if(l)l.qty++;else cart.push({k:k,o:o,qty:1});
    renderAll();
  }
  function setQty(k,o,q){
    var l=lineOf(k,o);
    if(!l)return;
    if(q<=0)cart.splice(cart.indexOf(l),1);else l.qty=q;
    renderAll();
  }
  function renderRow(k){
    /* one item can be shown in more than one place (its own section and الأكثر مبيعاً),
       so every row carrying this key gets the same count */
    var nodes=document.querySelectorAll('.it[data-k="'+k+'"]');
    if(!nodes.length)return;
    var n=qtyAll(k);
    [].forEach.call(nodes,function(li){
      var cnt=li.querySelector('.cnt');
      if(cnt){cnt.textContent=n;cnt.hidden=(n===0);}
    });
  }
  function renderCart(){
    if(!cart.length){
      linesEl.innerHTML='<p class="cart-empty">السلة فاضية. اضغط على + عند أي صنف لإضافته.</p>';
    }else{
      var h='';
      cart.forEach(function(l){
        h+='<div class="cart-line" data-k="'+l.k+'" data-o="'+l.o+'">'
          +'<span class="ln">'+esc(lineLabel(l))+'</span>'
          +'<span class="qty">'
          +'<button type="button" class="qbtn dec" aria-label="إنقاص">\u2212</button>'
          +'<span class="qn">'+l.qty+'</span>'
          +'<button type="button" class="qbtn plus" aria-label="زيادة">+</button>'
          +'</span>'
          +'<span class="lp">'+linePrice(l)+' \u062c.\u0645</span>'
          +'<button type="button" class="rm" aria-label="حذف">\u00d7</button>'
          +'</div>';
      });
      linesEl.innerHTML=h;
    }
    totalEl.textContent=total()+' \u062c.\u0645';
    /* the weight note only belongs in a cart that actually holds something sold by weight */
    var weighed=false;
    cart.forEach(function(l){if(ITEMS[l.k]&&ITEMS[l.k].unit==='\u0643\u064a\u0644\u0648')weighed=true;});
    if(weightsNote)weightsNote.hidden=!weighed;
    if(weightFinalNote)weightFinalNote.hidden=!weighed;
    syncPrimaryAvailability();
  }
  var lastN=0;
  function renderFab(){
    var n=count(),t=total();
    fabN.textContent=n;
    fabT.textContent=n?(t+' \u062c.\u0645'):'';
    if(n>lastN){
      var w=fab.querySelector('.cw');
      w.classList.remove('pop');void w.offsetWidth;w.classList.add('pop');
      fabN.classList.remove('pop');void fabN.offsetWidth;fabN.classList.add('pop');
    }
    lastN=n;
    fab.classList.toggle('on',n>0);
  }
  function renderAll(){
    [].forEach.call(document.querySelectorAll('.it[data-k]'),function(li){
      renderRow(li.getAttribute('data-k'));
    });
    renderCart();renderFab();saveCart();
  }

  /* the cart and the chosen branch outlive a reload, so a customer who comes back
     from WhatsApp finds the order where he left it instead of a fresh page */
  var CART_KEY='cb_cart_v1',BRANCH_KEY='cb_branch_v1',CART_TTL=12*60*60*1000;
  function saveCart(){
    try{
      localStorage.setItem(CART_KEY,JSON.stringify({
        t:Date.now(),
        lines:cart.map(function(l){return [l.k,l.o,l.qty];})
      }));
    }catch(e){}
  }
  function saveBranch(b){
    try{localStorage.setItem(BRANCH_KEY,b||'');}catch(e){}
  }
  function restoreState(){
    var b='';
    try{b=localStorage.getItem(BRANCH_KEY)||'';}catch(e){}
    if(b&&MENU_BRANCHES.indexOf(b)>=0)setBrowsingBranch(b,true);
    var saved=null;
    try{saved=JSON.parse(localStorage.getItem(CART_KEY)||'null');}catch(e){}
    if(saved&&saved.lines&&(Date.now()-(saved.t||0))<CART_TTL){
      saved.lines.forEach(function(x){
        if(!x||!ITEMS[x[0]])return;
        var o=(typeof x[1]==='number'?x[1]:-1);
        if(o>=0&&!(ITEMS[x[0]].options&&ITEMS[x[0]].options[o]))o=-1;
        cart.push({k:x[0],o:o,qty:Math.max(1,parseInt(x[2],10)||1)});
      });
    }
    renderAll();
  }
  document.addEventListener('click',function(e){
    var rm=e.target.closest?e.target.closest('.rm'):null;
    if(rm){
      var hr=rm.closest('[data-k]');
      setQty(hr.getAttribute('data-k'),Number(hr.getAttribute('data-o')),0);
      return;
    }
    var b=e.target.closest?e.target.closest('.qbtn, .addbtn'):null;
    if(!b)return;
    var host=b.closest('[data-k]');
    if(!host)return;
    var k=host.getAttribute('data-k'),oa=host.getAttribute('data-o'),
        o=(oa===null?-1:Number(oa));
    if(b.classList.contains('plus')||b.classList.contains('addbtn')){
      if(oa===null&&ITEMS[k]&&ITEMS[k].options){openOpts(k);return;}
      addItem(k,o);
    }else{
      setQty(k,o,qtyOf(k,o)-1);
    }
  });

  /* weight chooser */
  var optsEl=document.getElementById('opts'),optsTitle=document.getElementById('optsTitle'),
      optsList=document.getElementById('optsList'),optsSheet=document.getElementById('optsSheet'),
      optsCancel=document.getElementById('optsCancel'),optsBg=document.getElementById('optsBg'),
      optsFor=null;
  function openOpts(k){
    var it=ITEMS[k];
    if(!it||!it.options)return;
    optsFor=k;
    optsTitle.textContent=it.name;
    optsList.innerHTML=it.options.map(function(o,i){
      return '<button type="button" class="opt-row" data-i="'+i+'"><span>'+esc(o.l)+'</span><b>'+o.p+'</b></button>';
    }).join('');
    optsEl.classList.add('on');
    optsEl.setAttribute('aria-hidden','false');
    syncLock();
    optsSheet.focus({preventScroll:true});
  }
  function closeOpts(){
    if(!optsEl.classList.contains('on'))return;
    optsEl.classList.remove('on');
    optsEl.setAttribute('aria-hidden','true');
    optsFor=null;
    syncLock();
  }
  optsList.addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('.opt-row'):null;
    if(!b||!optsFor)return;
    var k=optsFor;
    addItem(k,Number(b.getAttribute('data-i')));
    closeOpts();
    renderRow(k);
  });
  var optsBack=document.getElementById('optsBack');
  if(optsBack)optsBack.addEventListener('click',closeOpts);
  optsCancel.addEventListener('click',closeOpts);
  optsBg.addEventListener('click',closeOpts);

  var STEP_TITLES={'1':'\u0627\u0644\u0633\u0644\u0629','2':'\u0628\u064a\u0627\u0646\u0627\u062a\u0643','3':'\u0625\u062a\u0645\u0627\u0645 \u0627\u0644\u0637\u0644\u0628'};
  var BTN_LABEL={'1':'\u0645\u062a\u0627\u0628\u0639\u0629 \u0627\u0644\u0637\u0644\u0628','2':'\u0625\u062a\u0645\u0627\u0645 \u0627\u0644\u0637\u0644\u0628'};
  function markStep(n){
    [].forEach.call(stepper.querySelectorAll('.stp'),function(el){
      var i=Number(el.getAttribute('data-s'));
      el.classList.toggle('on',i===n);
      el.classList.toggle('done',i<n);
    });
  }
  function showStep(n){
    curStep=n;
    step1.hidden=(n!==1);
    step2.hidden=(n!==2);
    cartTitle.textContent=STEP_TITLES[String(n)]||STEP_TITLES['1'];
    markStep(n);
    if(n<3)primary.textContent=BTN_LABEL[String(n)];
    syncPrimaryAvailability();
    var v=(n===2)?step2:step1;
    v.classList.remove('anim');void v.offsetWidth;v.classList.add('anim');
    document.getElementById('cartBody').scrollTop=0;
  }
  function openCart(){
    loadAvail(true);
    renderCart();
    showStep(1);
    cartEl.classList.add('on');
    cartEl.setAttribute('aria-hidden','false');
    document.getElementById('cartBody').scrollTop=0;
    syncLock();
    cartSheet.focus({preventScroll:true});
  }
  function closeCart(){
    pendingOrd=null;
    if(!cartEl.classList.contains('on'))return;
    cartEl.classList.remove('on');
    cartEl.setAttribute('aria-hidden','true');
    syncLock();
    fab.focus({preventScroll:true});
  }
  /* previous orders: this device only */
  var ORD_KEY='cb_orders_v1',ORD_DAY='cb_orders_day',ORD_MAX=20;
  function ordLoad(){
    try{var a=JSON.parse(localStorage.getItem(ORD_KEY)||'[]');return Object.prototype.toString.call(a)==='[object Array]'?a:[];}catch(e){return [];}
  }
  function ordPut(a){try{localStorage.setItem(ORD_KEY,JSON.stringify(a));}catch(e){}}
  var pendingOrd=null;
  /* order reference: day+month, then the count for that day on this device.
     e.g. 2312-01 = 23 December, first order that day. Short enough to say out loud. */
  function ordNo(){
    var d=new Date(),dd=('0'+d.getDate()).slice(-2),mm=('0'+(d.getMonth()+1)).slice(-2),day=dd+mm,n=0;
    try{var st=JSON.parse(localStorage.getItem(ORD_DAY)||'{}');if(st&&st.d===day)n=parseInt(st.n,10)||0;}catch(e){}
    n++;
    try{localStorage.setItem(ORD_DAY,JSON.stringify({d:day,n:n}));}catch(e){}
    return day+'-'+('0'+n).slice(-2);
  }
  function ordWhen(ts){
    try{
      var d=new Date(ts),L='ar-EG-u-nu-latn';
      return d.toLocaleDateString(L,{day:'numeric',month:'long',year:'numeric'})+' \u2014 '+d.toLocaleTimeString(L,{hour:'numeric',minute:'2-digit'});
    }catch(e){return '';}
  }
  function saveOrder(d){
    var a=ordLoad();
    var no=d.no||ordNo();
    var items=cart.map(function(l){return {k:l.k,o:l.o,q:l.qty,l:lineLabel(l)};});
    var rec={no:no,ts:Date.now(),branch:'\u0641\u0631\u0639 '+d.branch,mode:d.mode,total:total(),items:items};
    /* re-opening WhatsApp for the same order keeps its number and its one card */
    if(a.length&&a[0].no===no)a[0]=rec;else a.unshift(rec);
    if(a.length>ORD_MAX)a=a.slice(0,ORD_MAX);
    ordPut(a);renderOrders(false);
    return no;
  }
  var moreBtn=document.getElementById('sentBarMore');
  function renderOrders(keepOpen){
    var acc=document.getElementById('ordersAcc'),list=document.getElementById('ordersList');
    if(!acc||!list)return;
    var a=ordLoad();
    if(!a.length){
      list.innerHTML=keepOpen?'<p class="ord-empty">\u0645\u0641\u064a\u0634 \u0637\u0644\u0628\u0627\u062a \u0645\u062d\u0641\u0648\u0638\u0629 \u0639\u0644\u0649 \u0627\u0644\u062c\u0647\u0627\u0632.</p>':'';
      if(!keepOpen)acc.hidden=true;
      if(moreBtn)moreBtn.hidden=true;
      return;
    }
    acc.hidden=false;
    if(moreBtn)moreBtn.hidden=false;
    var h='';
    a.forEach(function(o,i){
      h+='<div class="ord">'
        +'<div class="ord-h"><b>#'+esc(o.no||String(o.n))+'</b><span>'+esc(ordWhen(o.ts))+'</span></div>'
        +'<div class="ord-m">'+esc(o.branch||'')+' \u00b7 '+esc(o.mode||'')+'</div>'
        +'<div class="ord-t">\u0627\u0644\u0625\u062c\u0645\u0627\u0644\u064a '+o.total+' \u062c.\u0645</div>'
        +'<div class="ord-i">'+esc((o.items||[]).map(function(it){return it.l+' \u00d7 '+it.q;}).join(' \u00b7 '))+'</div>'
        +'<div class="ord-btns"><button type="button" class="ord-re" data-i="'+i+'">\u0627\u0637\u0644\u0628 \u062a\u0627\u0646\u064a</button></div>'
        +'</div>';
    });
    list.innerHTML=h;
  }
  function fillFromOrder(idx,btn){
    var a=ordLoad(),o=a[idx];
    if(!o)return;
    var lines=[],miss=0;
    (o.items||[]).forEach(function(it){
      if(!it||!it.k||!ITEMS[it.k]||isOff(it.k)){miss++;return;}
      var opt=-1;
      if(typeof it.o==='number'&&it.o>=0&&ITEMS[it.k].options&&ITEMS[it.k].options[it.o])opt=it.o;
      lines.push({k:it.k,o:opt,qty:Math.max(1,parseInt(it.q,10)||1)});
    });
    if(!lines.length){
      btn.textContent='\u0627\u0644\u0623\u0635\u0646\u0627\u0641 \u0645\u0634 \u0645\u062a\u0627\u062d\u0629 \u062f\u0644\u0648\u0642\u062a\u064a';
      btn.disabled=true;
      return;
    }
    cart.length=0;
    lines.forEach(function(l){cart.push(l);});
    renderAll();
    closeDrawer();
    hideSent(true);
    setTimeout(openCart,120);
  }
  if(moreBtn){
    moreBtn.addEventListener('click',function(){
      hideSent(true);
      if(drawerEl&&!drawerEl.classList.contains('on'))openDrawer();
      setTimeout(function(){
        var acc=document.getElementById('ordersAcc');
        if(acc){acc.hidden=false;acc.open=true;acc.scrollIntoView({block:'center'});}
      },240);
    });
  }
  (function(){
    var list=document.getElementById('ordersList'),clearBtn=document.getElementById('ordersClear');
    if(list){
      list.addEventListener('click',function(e){
        var b=e.target.closest?e.target.closest('.ord-re'):null;
        if(!b||b.disabled)return;
        var idx=parseInt(b.getAttribute('data-i'),10);
        if(cart.length&&!b.classList.contains('arm')){
          b.classList.add('arm');
          b.textContent='\u0627\u0633\u062a\u0628\u062f\u0627\u0644 \u0627\u0644\u0633\u0644\u0629\u061f';
          setTimeout(function(){b.classList.remove('arm');b.textContent='\u0627\u0637\u0644\u0628 \u062a\u0627\u0646\u064a';},4000);
          return;
        }
        fillFromOrder(idx,b);
      });
    }
    if(clearBtn){
      var armed=false,tmr=null;
      clearBtn.addEventListener('click',function(){
        if(!armed){
          armed=true;clearBtn.classList.add('arm');clearBtn.textContent='\u0627\u0636\u063a\u0637 \u0645\u0631\u0629 \u062a\u0627\u0646\u064a\u0629 \u0644\u0644\u0645\u0633\u062d';
          tmr=setTimeout(function(){armed=false;clearBtn.classList.remove('arm');clearBtn.textContent='\u0627\u0645\u0633\u062d \u0627\u0644\u0633\u062c\u0644';},4000);
        }else{
          clearTimeout(tmr);armed=false;clearBtn.classList.remove('arm');clearBtn.textContent='\u0627\u0645\u0633\u062d \u0627\u0644\u0633\u062c\u0644';
          ordPut([]);try{localStorage.removeItem(ORD_SEQ);}catch(e){}
          renderOrders(true);
        }
      });
    }
  })();
  renderOrders(false);

  /* order handed to WhatsApp */
  var sentBar=document.getElementById('sentBar'),sentTimer=null,sentAt=0,sentBlocked=false,sentDismissed=false;
  function paintSent(){
    if(!sentBar)return;
    var t=sentBar.querySelector('.sb-tx b'),m=sentBar.querySelector('.sb-tx span');
    if(sentBlocked){
      t.textContent='\u0637\u0644\u0628\u0643 \u062c\u0627\u0647\u0632';
      m.textContent='\u0627\u0641\u062a\u062d \u0648\u0627\u062a\u0633\u0627\u0628 \u0645\u0646 \u0627\u0644\u0632\u0631\u0627\u0631 \u0648\u0627\u0628\u0639\u062a \u0627\u0644\u0631\u0633\u0627\u0644\u0629\u060c \u0648\u0627\u0644\u0641\u0631\u0639 \u0647\u064a\u0623\u0643\u062f \u0627\u0644\u0637\u0644\u0628 \u0648\u0627\u0644\u0633\u0639\u0631 \u0645\u0639\u0627\u0643.';
    }else{
      t.textContent='\u062a\u0645 \u062a\u062c\u0647\u064a\u0632 \u0637\u0644\u0628\u0643';
      m.textContent='\u0641\u0627\u062a\u062d \u0644\u0643 \u0648\u0627\u062a\u0633\u0627\u0628 \u0628\u0631\u0633\u0627\u0644\u0629 \u0627\u0644\u0637\u0644\u0628 \u2014 \u0627\u0628\u0639\u062a \u0627\u0644\u0631\u0633\u0627\u0644\u0629\u060c \u0648\u0627\u0644\u0641\u0631\u0639 \u0647\u064a\u0623\u0643\u062f \u0627\u0644\u0637\u0644\u0628 \u0648\u0627\u0644\u0633\u0639\u0631 \u0645\u0639\u0627\u0643.';
    }
  }
  function hideSent(byUser){
    if(!sentBar)return;
    if(byUser)sentDismissed=true;
    clearTimeout(sentTimer);
    sentBar.classList.remove('on');
    syncOffers();
    setTimeout(function(){
      if(!sentBar.classList.contains('on')){sentBar.hidden=true;syncOffers();}
    },260);
  }
  function notifySent(blocked){
    if(!sentBar)return;
    sentAt=Date.now();sentBlocked=!!blocked;sentDismissed=false;
    paintSent();
    sentBar.hidden=false;
    syncOffers();
    requestAnimationFrame(function(){sentBar.classList.add('on');syncOffers();});
    clearTimeout(sentTimer);
    sentTimer=setTimeout(function(){hideSent(false);},15000);
  }
  if(sentBar){
    var sbx=document.getElementById('sentBarX');
    if(sbx)sbx.addEventListener('click',function(){hideSent(true);});
    document.addEventListener('visibilitychange',function(){
      if(document.visibilityState==='visible'&&sentAt&&!sentDismissed&&Date.now()-sentAt<180000&&sentBar.hidden){
        paintSent();sentBar.hidden=false;
        requestAnimationFrame(function(){sentBar.classList.add('on');});
        clearTimeout(sentTimer);
        sentTimer=setTimeout(function(){hideSent(false);},15000);
      }
    });
  }

  fab.addEventListener('click',openCart);
  cartBack.addEventListener('click',function(){if(curStep===2){showStep(1);}else{closeCart();}});
  cartBg.addEventListener('click',closeCart);


  /* checkout */
  var form=document.getElementById('orderForm');
  var addrBlock=document.getElementById('addrBlock');
  var PHONES={'العبور':'201123042179','حلمية الزيتون':'201105416152'};

  function val(name){var el=form.querySelector('input[name="'+name+'"]:checked');return el?el.value:'';}
  function fv(id){return (document.getElementById(id).value||'').trim();}
  function setErr(fid,msg){
    var box=form.querySelector('.fld[data-f="'+fid+'"]');
    if(!box)return;
    if(msg){box.classList.add('bad');box.querySelector('.msg').textContent=msg;}
    else{box.classList.remove('bad');box.querySelector('.msg').textContent='';}
  }
  function clearAddrErr(){['fArea','fBldg','fFloor','fFlat'].forEach(function(f){setErr(f,'');});}
  function segInit(id){
    var seg=document.getElementById(id);
    [].forEach.call(seg.querySelectorAll('input'),function(inp){
      inp.addEventListener('change',function(){
        [].forEach.call(seg.querySelectorAll('label'),function(l){
          l.classList.toggle('on',l.querySelector('input').checked);
        });
        if(id==='segMode'){
          var delivery=(val('mode')==='توصيل');
          addrBlock.hidden=!delivery;
          setErr('fMode','');
          if(!delivery)clearAddrErr();
          deliveryNote();
        }else{
          setErr('fBranch','');
          var picked=val('branch');
          if(picked)setBrowsingBranch(picked,false);
          else{browsingBranch='';renderMenuBranchUI();applyAvail();}
        }
      });
    });
  }
  function collect(){
    return {name:fv('fName'),phone:fv('fPhone'),branch:val('branch'),mode:val('mode'),
      area:fv('fArea'),bldg:fv('fBldg'),floor:fv('fFloor'),flat:fv('fFlat'),notes:fv('fNotes')};
  }
  function validate(d){
    var ok=true,first=null;
    ['fName','fPhone','fBranch','fMode','fLoc','fArea','fBldg','fFloor','fFlat'].forEach(function(f){setErr(f,'');});
    function bad(fid,msg){ok=false;setErr(fid,msg);if(!first)first=fid;}
    if(d.name.length<2)bad('fName','اكتب الاسم');
    var ph=d.phone.replace(/[\s-]/g,'');
    if(!ph)bad('fPhone','اكتب رقم الموبايل');
    else if(!/^(?:\+?20|0)?1[0-9]{9}$/.test(ph))bad('fPhone','رقم غير صحيح، مثال 01012345678');
    if(!d.branch)bad('fBranch','اختر الفرع');
    var canDeliver=branchOpen(d.branch),canPickup=pickupOpen(d.branch);
    if(d.branch&&!canDeliver&&!canPickup)bad('fMode','فرع '+d.branch+' مش بيستقبل طلبات دلوقتي.');
    else if(!d.mode)bad('fMode','اختر طريقة الاستلام');
    else if(d.mode==='توصيل'&&!canDeliver)bad('fMode','الدليفري مقفول دلوقتي.');
    else if(d.mode==='استلام من الفرع'&&!canPickup)bad('fMode','الاستلام من الفرع مش متاح دلوقتي.');
    if(d.mode==='توصيل'){
      if(!loc&&!locGivenUp)bad('fLoc','حدد موقعك للتوصيل — اضغط على «حدد موقعك»');
      if(!d.area)bad('fArea','اكتب الحي أو الشارع أو الكمبوند');
      if(!d.bldg)bad('fBldg','اكتب رقم العمارة أو الفيلا');
    }
    return {ok:ok,first:first};
  }
  /* optional location pin */
  var loc=null,locTries=0,locGivenUp=false;
  var locBtn=document.getElementById('locBtn'),locBox=document.getElementById('locBox'),
      locCoords=document.getElementById('locCoords'),locOpen=document.getElementById('locOpen'),
      locNote=document.getElementById('locNote'),locRm=document.getElementById('locRm');
  function locMsg(t,bad){if(!locNote)return;locNote.textContent=t;locNote.hidden=!t;locNote.classList.toggle('bad',!!bad);}
  function renderLoc(){
    if(!locBtn||!locBox)return;
    if(!loc){locBox.hidden=true;locBtn.hidden=false;locCoords.textContent='';if(locOpen)locOpen.removeAttribute('href');return;}
    locBox.hidden=false;locBtn.hidden=true;
    locCoords.textContent=loc.lat.toFixed(6)+', '+loc.lng.toFixed(6);
    if(locOpen)locOpen.href='https://maps.google.com/?q='+loc.lat.toFixed(6)+','+loc.lng.toFixed(6);
  }
  if(locBtn){
    locBtn.addEventListener('click',function(){
      if(!navigator.geolocation){locMsg('\u0627\u0644\u0645\u062a\u0635\u0641\u062d \u0645\u0634 \u0628\u064a\u062f\u0639\u0645 \u062a\u062d\u062f\u064a\u062f \u0627\u0644\u0645\u0648\u0642\u0639\u060c \u0643\u0645\u0651\u0644 \u0639\u0627\u062f\u064a.',true);return;}
      locMsg('\u0628\u0646\u062c\u064a\u0628 \u0645\u0648\u0642\u0639\u0643\u2026');
      navigator.geolocation.getCurrentPosition(function(p){
        loc={lat:p.coords.latitude,lng:p.coords.longitude};locGivenUp=false;
        locMsg('\u062a\u0645 \u062a\u062d\u062f\u064a\u062f \u0645\u0648\u0642\u0639\u0643. \u0627\u0644\u0641\u0631\u0639 \u0647\u064a\u0634\u0648\u0641\u0647 \u0645\u0639 \u0627\u0644\u0637\u0644\u0628.');
        renderLoc();
      },function(){
        loc=null;renderLoc();locTries++;
        if(locTries<2){
          locMsg('لازم تسمح بالوصول لموقعك عشان الدليفري. دوس على «حدد موقعك» وجرّب تاني.',true);
        }else{
          locGivenUp=true;
          locMsg('مش قادرين نحدد موقعك. هنكمّل بالعنوان المكتوب، والفرع هيتصل بيك.',true);
        }
      },{enableHighAccuracy:true,timeout:12000,maximumAge:60000});
    });
    locRm.addEventListener('click',function(){loc=null;renderLoc();locMsg('\u062a\u0645 \u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u0645\u0648\u0642\u0639.');});
  }
  function orderText(d){
    var L=[];
    L.push('طلب جديد من منيو مخبوزات النادي — رقم '+d.no);
    L.push('');
    cart.forEach(function(l){
      L.push('\u2022 '+lineLabel(l)+' \u00d7 '+l.qty+' = '+linePrice(l));
    });
    L.push('');
    L.push('الإجمالي: '+total());
    L.push('');
    L.push('الاسم: '+d.name);
    L.push('الموبايل: '+d.phone);
    L.push('الفرع: فرع '+d.branch);
    L.push('طريقة الاستلام: '+d.mode);
    if(d.mode==='توصيل'){
      L.push('العنوان:');
      L.push('الحي / الشارع / الكمبوند: '+(d.area||'-'));
      L.push('رقم العمارة أو الفيلا: '+(d.bldg||'-'));
      L.push('الدور: '+(d.floor||'-'));
      L.push('رقم الشقة: '+(d.flat||'-'));
      if(loc)L.push('الموقع: https://maps.google.com/?q='+loc.lat.toFixed(6)+','+loc.lng.toFixed(6));
      else L.push('الموقع: مش متاح — اتصل بالعميل');
    }
    if(d.notes)L.push('ملاحظات: '+d.notes);
    return L.join('\n');
  }
  /* سجل الطلبات: كل طلب جديد بيتبعت مرة واحدة في الخلفية (من غير بيانات العميل).
     لو الإرسال فشل، الطلب بيكمل على واتساب عادي زي ما هو. */
  var ORD_CFG='data/orders-config.json',ORD_EP='',ORD_EP_AT=0,ORD_EP_WAIT=null;
  function orderEndpoint(){
    if(ORD_EP&&Date.now()-ORD_EP_AT<600000)return Promise.resolve(ORD_EP);
    if(ORD_EP_WAIT)return ORD_EP_WAIT;
    ORD_EP_WAIT=fetch(ORD_CFG+'?cb='+Date.now(),{cache:'no-store'})
      .then(function(r){return r.ok?r.json():null;})
      .then(function(d){
        var u=(d&&typeof d.url==='string')?d.url.trim():'';
        if(/^https:\/\/[^\s"<>]{10,300}\/exec$/.test(u)){
          ORD_EP=u;ORD_EP_AT=Date.now();
        }
        ORD_EP_WAIT=null;
        return ORD_EP;
      })
      .catch(function(){ORD_EP_WAIT=null;return ORD_EP;});
    return ORD_EP_WAIT;
  }
  function ordUid(){
    try{if(window.crypto&&crypto.randomUUID)return crypto.randomUUID();}catch(e){}
    return 'o'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
  }
  function logOrder(d){
    try{
      var payload={
        a:'add',id:ordUid(),no:d.no,ts:new Date().toISOString(),
        b:d.branch,m:d.mode,t:total(),n:count(),
        it:cart.map(function(l){return [ITEMS[l.k].name,l.qty,linePrice(l)];})
      };
      var body=JSON.stringify(payload);
      orderEndpoint().then(function(url){
        if(!url)return;
        var sent=false;
        try{if(navigator.sendBeacon)sent=navigator.sendBeacon(url,new Blob([body],{type:'text/plain;charset=utf-8'}));}catch(e){sent=false;}
        if(!sent){
          try{
            fetch(url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:body,keepalive:true}).catch(function(){});
          }catch(e){}
        }
      });
    }catch(e){}
  }

  /* a plain touch check: coarse pointer plus touch support means a phone or a tablet */
  function isPhone(){
    try{
      var coarse=window.matchMedia&&window.matchMedia('(pointer:coarse)').matches;
      return !!coarse&&(('ontouchstart' in window)||(navigator.maxTouchPoints||0)>0);
    }catch(e){return false;}
  }
  function finishOrder(){
    for(var si=cart.length-1;si>=0;si--){if(isOff(cart[si].k))cart.splice(si,1);}
    if(!cart.length){renderAll();showStep(1);return;}
    var d=collect();
    if(d.branch&&!branchHasService(d.branch)){
      setErr('fMode','فرع '+d.branch+' مش بيستقبل طلبات دلوقتي.');
      var closedBox=form.querySelector('.fld[data-f="fMode"]');
      if(closedBox)closedBox.scrollIntoView({block:'center'});
      return;
    }
    var v=validate(d);
    if(!v.ok){
      var box=form.querySelector('.fld[data-f="'+v.first+'"]');
      if(box)box.scrollIntoView({block:'center'});
      return;
    }
    markStep(3);
    cartTitle.textContent=STEP_TITLES['3'];
    primary.textContent='\u0641\u062a\u062d \u0648\u0627\u062a\u0633\u0627\u0628 \u0645\u0631\u0629 \u0623\u062e\u0631\u0649';
    var sig=JSON.stringify(cart.map(function(l){return [l.k,l.o,l.qty];}).concat([d.branch,d.mode,d.name,d.phone]));
    var fresh=!(pendingOrd&&pendingOrd.sig===sig);
    if(!fresh){d.no=pendingOrd.no;}
    else{d.no=ordNo();pendingOrd={no:d.no,sig:sig};}
    var url='https://wa.me/'+PHONES[d.branch]+'?text='+encodeURIComponent(orderText(d));
    saveOrder(d);
    if(fresh)logOrder(d);
    /* a phone keeps the bakery in the tab it is already in, so leaving WhatsApp comes
       straight back here. A desktop gets a new tab, where the old fallback still applies. */
    if(isPhone()){
      notifySent(false);
      var left=false;
      var onHide=function(){if(document.hidden)left=true;};
      document.addEventListener('visibilitychange',onHide);
      setTimeout(function(){
        document.removeEventListener('visibilitychange',onHide);
        /* still here after the handoff was tried: it did not happen, so offer the button */
        if(!left&&!document.hidden)notifySent(true);
      },2500);
      window.location.href=url;
      return;
    }
    var win=window.open(url,'_blank');
    if(win){closeCart();notifySent(false);}else{notifySent(true);}
  }
  primary.addEventListener('click',function(){
    if(curStep===1){if(!cart.length)return;showStep(2);return;}
    finishOrder();
  });
  form.addEventListener('submit',function(e){
    e.preventDefault();
    finishOrder();
  });
  segInit('segBranch');segInit('segMode');

  /* availability */
  var AVAIL={},AVAIL_DATA=null,availabilityReady=false,browsingBranch='';
  var MENU_BRANCHES=['العبور','حلمية الزيتون'];
  function avKey(k){var it=ITEMS[k];return it?it.secId+'|'+it.name:'';}
  function isOff(k){return AVAIL[avKey(k)]===true;}
  function applyAvail(){
    var branch=selectedBranch()||browsingBranch,offList=[],dropped=false,i;
    if(availabilityReady&&AVAIL_DATA&&branch){
      var perBranch=AVAIL_DATA.offByBranch;
      offList=(perBranch&&Array.isArray(perBranch[branch]))?perBranch[branch]:(AVAIL_DATA.off||[]);
    }
    AVAIL={};
    offList.forEach(function(k){AVAIL[k]=true;});
    for(i=cart.length-1;i>=0;i--){if(isOff(cart[i].k)){cart.splice(i,1);dropped=true;}}
    [].forEach.call(document.querySelectorAll('.it[data-k]'),function(li){
      var k=li.getAttribute('data-k'),off=isOff(k);
      li.classList.toggle('is-off',off);
      li.setAttribute('aria-disabled',off?'true':'false');
      var btn=li.querySelector('.addbtn');
      if(btn)btn.disabled=off;
    });
    if(dropped)renderAll();
    renderMenuBranchUI();
    deliveryNote();
  }
  /* per-branch order modes and delivery hours */
  var DELIVERY=null,PICKUP=null;
  var DLV_HOURS={from:'12:15',to:'23:45'};
  function defaultPickup(){
    var branches={};
    MENU_BRANCHES.forEach(function(b){branches[b]=true;});
    return {branches:branches};
  }
  function hm(t){var p=String(t||'').split(':');return {h:parseInt(p[0],10)||0,m:parseInt(p[1],10)||0};}
  function fmtTime(t){
    var x=hm(t),h=x.h%12;if(h===0)h=12;
    return (x.m?(h+':'+('0'+x.m).slice(-2)):String(h))+(x.h<12?'ص':'م');
  }
  function dlvCfg(branch){
    var d=DELIVERY||{},h=(d.hoursByBranch&&d.hoursByBranch[branch])||d.hours||{};
    return {master:d.on!==false,from:h.from||DLV_HOURS.from,to:h.to||DLV_HOURS.to,branches:d.branches||{}};
  }
  function nowMins(){var n=new Date();return n.getHours()*60+n.getMinutes();}
  function inHours(c){
    var f=hm(c.from),t=hm(c.to),a=f.h*60+f.m,b=t.h*60+t.m,x=nowMins();
    if(b<=a)return x>=a||x<b;
    return x>=a&&x<b;
  }
  function branchOpen(branch){
    var c=dlvCfg(branch);
    if(!c.master||!branch)return false;
    if(c.branches[branch]===false)return false;
    return inHours(c);
  }
  function pickupOpen(branch){
    if(!branch||MENU_BRANCHES.indexOf(branch)<0)return false;
    var p=PICKUP||defaultPickup();
    return !p.branches||p.branches[branch]!==false;
  }
  function branchHasService(branch){return branchOpen(branch)||pickupOpen(branch);}
  function syncPrimaryAvailability(){
    if(!primary)return;
    var branch=selectedBranch();
    primary.disabled=(curStep===1&&!cart.length)||(curStep===2&&!!branch&&!branchHasService(branch));
  }
  function selectedBranch(){
    var el=document.querySelector('input[name="branch"]:checked');
    return el?el.value:'';
  }
  var menuBranchPicker=document.getElementById('menuBranchPicker'),
      menuTiles=document.getElementById('menuTiles'),printedMenu=document.getElementById('printedMenu'),
      menuTools=document.getElementById('menuTools');
  function renderMenuBranchUI(){
    var branch=selectedBranch()||browsingBranch;
    if(menuBranchPicker){
      [].forEach.call(menuBranchPicker.querySelectorAll('.branch-choice'),function(b){
        b.setAttribute('aria-pressed',b.getAttribute('data-branch')===branch?'true':'false');
      });
    }
    var canBrowse=availabilityReady&&!!branch;
    if(menuTiles)menuTiles.hidden=!canBrowse;
    if(menuTools)menuTools.hidden=!canBrowse;
    if(printedMenu)printedMenu.hidden=!canBrowse;
    if(sBtn)sBtn.disabled=!canBrowse;
  }
  function setBrowsingBranch(branch,syncOrder){
    if(MENU_BRANCHES.indexOf(branch)<0)return;
    browsingBranch=branch;saveBranch(branch);
    if(syncOrder&&selectedBranch()){
      [].forEach.call(form.querySelectorAll('input[name="branch"]'),function(inp){inp.checked=(inp.value===branch);});
      [].forEach.call(document.querySelectorAll('#segBranch label'),function(l){
        l.classList.toggle('on',l.querySelector('input').checked);
      });
      setErr('fBranch','');
    }
    renderMenuBranchUI();
    applyAvail();
  }
  if(menuBranchPicker)menuBranchPicker.addEventListener('click',function(e){
    var b=e.target.closest?e.target.closest('.branch-choice'):null;
    if(!b)return;
    setBrowsingBranch(b.getAttribute('data-branch'),true);
  });
  function deliveryNote(){
    var el=document.getElementById('dlvNote');
    if(!el)return;
    var branch=selectedBranch(),c=dlvCfg(branch),dOpen=branchOpen(branch),pOpen=pickupOpen(branch),txt;
    var win='من '+fmtTime(c.from)+' لـ '+fmtTime(c.to);
    if(!branch)txt='اختار الفرع الأول عشان نعرف طرق الاستلام المتاحة.';
    else if(!dOpen&&!pOpen)txt='فرع '+branch+' مش بيستقبل طلبات دلوقتي.';
    else if(!pOpen)txt='الدليفري في فرع '+branch+' '+win+'.';
    else if(!dOpen)txt='الدليفري '+win+' — مقفول دلوقتي، اختار استلام من الفرع.';
    else txt='الدليفري في فرع '+branch+' '+win+'.';
    el.textContent=txt;
    el.hidden=false;
    el.classList.toggle('shut',!branch||!dOpen);
    syncPrimaryAvailability();
    var delInp=document.querySelector('input[name="mode"][value="توصيل"]'),
        pickInp=document.querySelector('input[name="mode"][value="استلام من الفرع"]');
    if(!delInp||!pickInp)return;
    var delLab=delInp.closest?delInp.closest('label'):null,
        pickLab=pickInp.closest?pickInp.closest('label'):null;
    delInp.disabled=!dOpen;
    pickInp.disabled=!pOpen;
    if(delLab)delLab.classList.toggle('dis',!dOpen);
    if(pickLab)pickLab.classList.toggle('dis',!pOpen);
    if((delInp.checked&&!dOpen)||(pickInp.checked&&!pOpen)){
      delInp.checked=false;
      pickInp.checked=false;
      [].forEach.call(document.querySelectorAll('#segMode label'),function(l){
        l.classList.toggle('on',l.querySelector('input').checked);
      });
      addrBlock.hidden=true;
      clearAddrErr();
      setErr('fMode','');
    }
  }
  function b64json(s){
    var bin=atob(String(s).replace(/\s/g,'')),u=new Uint8Array(bin.length),i;
    for(i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    return JSON.parse(new TextDecoder().decode(u));
  }
  var AVAIL_AT=0;
  function applyAvailData(d){
    if(!d||(!Array.isArray(d.off)&&!d.offByBranch))return false;
    AVAIL_DATA=d;
    availabilityReady=true;
    if(d.delivery)DELIVERY=d.delivery;
    PICKUP=defaultPickup();
    if(d.pickup&&d.pickup.branches){
      MENU_BRANCHES.forEach(function(b){PICKUP.branches[b]=d.pickup.branches[b]!==false;});
    }
    applyAvail();
    return true;
  }
  function loadAvail(force){
    var now=Date.now();
    if(!force&&now-AVAIL_AT<30000)return;
    AVAIL_AT=now;
    var t=now;
    function apiRefresh(){
      fetch('https://api.github.com/repos/Club-bakery/Club-bakery.github.io/contents/data/availability.json?ref=main&cb='+t,{cache:'no-store'})
        .then(function(r){return r.ok?r.json():null;})
        .then(function(d){
          if(!d||!d.content)return;
          try{applyAvailData(b64json(d.content));}catch(e){}
        }).catch(function(){});
    }
    fetch('data/availability.json?cb='+t,{cache:'no-store'})
      .then(function(r){return r.ok?r.json():null;})
      .then(function(d){
        if(applyAvailData(d)){apiRefresh();return;}
        fetch('https://raw.githubusercontent.com/Club-bakery/Club-bakery.github.io/main/data/availability.json?cb='+t,{cache:'no-store'})
          .then(function(r){return r.ok?r.json():null;})
          .then(function(x){applyAvailData(x);apiRefresh();})
          .catch(function(){apiRefresh();});
      })
      .catch(function(){apiRefresh();});
  }
  fillTicker();
  configureOffers();
  syncOffers();
  document.body.classList.toggle('tab-hidden',document.hidden);
  if(document.fonts&&document.fonts.ready)document.fonts.ready.then(configureOffers);
  window.addEventListener('resize',configureOffers,{passive:true});
  restoreState();
  renderMenuBranchUI();
  loadAvail(true);
  document.addEventListener('visibilitychange',function(){
    document.body.classList.toggle('tab-hidden',document.hidden);
    if(!document.hidden)loadAvail(true);
  });

  document.addEventListener('keydown',function(e){
    if(e.key!=='Escape')return;
    if(lb.classList.contains('on')){closeLb();return;}
    if(cartEl.classList.contains('on')){closeCart();return;}
    if(optsEl.classList.contains('on')){closeOpts();return;}
    if(searchEl&&searchEl.classList.contains('on')){closeSearch();return;}
    if(drawerEl.classList.contains('on')){closeDrawer();return;}
    closePanel();
  });

  /* one visit per device per day: a single fire-and-forget ping, and nothing stored about the visitor */
  function countVisit(){
    try{
      var d=new Date(),key='cb_v_'+d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate();
      try{if(localStorage.getItem(key))return;}catch(e){}
      orderEndpoint().then(function(url){
        if(!url)return;
        try{
          fetch(url,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({a:'visit'}),keepalive:true})
            .then(function(){try{localStorage.setItem(key,'1');}catch(e){}})
            .catch(function(){});
        }catch(e){}
      }).catch(function(){});
    }catch(e){}
  }
  countVisit();
})();
